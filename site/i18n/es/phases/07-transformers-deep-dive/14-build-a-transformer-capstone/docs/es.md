# Construye un Transformer desde cero — El proyecto final

> Trece lecciones. Un modelo. Sin atajos.

**Tipo:** Construir
**Lenguajes:** Python
**Prerrequisitos:** Fase 7 · de la 01 a la 13. No te saltes ninguna.
**Tiempo:** ~120 minutos

## El problema

Has implementado la atención, el reparto multi-cabeza, las codificaciones posicionales, los bloques de encoder y decoder, las pérdidas de BERT y GPT, MoE y la caché KV. Ahora haz que funcionen en conjunto en una tarea real.

El proyecto final: entrenar un transformer decoder-only pequeño de extremo a extremo en una tarea de modelado de lenguaje a nivel de caracteres. Lee Shakespeare. Genera Shakespeare nuevo. Es lo bastante pequeño para entrenarse en un portátil en menos de 10 minutos. Y es lo bastante correcto: si cambias el dataset por uno más grande y entrenas más tiempo, obtienes un LM real.

Este es el "nanoGPT" del curso. No es original — el tutorial nanoGPT de Karpathy de 2023 es la implementación de referencia que todo estudiante escribe al menos una vez. Tomamos su forma y la readaptamos en torno a lo que ya hemos cubierto.

## El concepto

![Diagrama de bloques de un transformer construido desde cero](../assets/capstone.svg)

La arquitectura, anotada:

```
tokens de entrada (B, N)
   │
   ▼
token embedding + embedding posicional  ◀── Lección 04 (opción RoPE)
   │
   ▼
┌──── block × L ────────────────────┐
│  RMSNorm                          │  ◀── Lección 05
│  MultiHeadAttention (causal)      │  ◀── Lección 03 + 07 (máscara causal)
│  residual                         │
│  RMSNorm                          │
│  SwiGLU FFN                       │  ◀── Lección 05
│  residual                         │
└────────────────────────────────── ┘
   │
   ▼
final RMSNorm
   │
   ▼
lm_head (comparte pesos con el token embedding)
   │
   ▼
logits (B, N, V)
   │
   ▼
entropía cruzada desplazada en uno   ◀── Lección 07
```

### Lo que incluimos

- `GPTConfig` — un único lugar para configurar todos los hiperparámetros.
- `MultiHeadAttention` — causal, por lotes, con una ruta opcional estilo Flash (el `scaled_dot_product_attention` de PyTorch).
- `SwiGLUFFN` — FFN moderna.
- `Block` — pre-norm, atención + FFN envueltos en conexiones residuales.
- `GPT` — embeddings, bloques apilados, LM head, generate().
- Bucle de entrenamiento con AdamW, LR coseno y recorte de gradientes.
- Tokenizador a nivel de caracteres sobre el texto de Shakespeare.

### Lo que no incluimos

- RoPE — implementado conceptualmente en la Lección 04. Aquí usamos embeddings posicionales aprendidos por simplicidad. Los ejercicios te piden sustituirlos por RoPE.
- Caché KV durante la generación — cada paso de generación recalcula la atención sobre todo el prefijo. Más lento, pero más simple. Los ejercicios te piden añadir una caché KV.
- Flash Attention — PyTorch 2.0+ lo despacha automáticamente si las entradas cumplen las condiciones; usamos `F.scaled_dot_product_attention`.
- MoE — una única FFN por bloque. Ya viste MoE en la Lección 11.

### Métricas objetivo

En un portátil Mac M2, un GPT de 4 capas, 4 cabezas y d_model=128 entrenado durante 2,000 pasos sobre `tinyshakespeare.txt`:

- La pérdida de entrenamiento converge de ~4.2 (aleatoria) a ~1.5 en unos 6 minutos.
- La salida muestreada tiene forma de Shakespeare: aparecen palabras arcaicas, saltos de línea y nombres propios como "ROMEO:".
- La pérdida de validación (último 10% del texto, reservado) sigue de cerca la pérdida de entrenamiento; sin sobreajuste con este tamaño/presupuesto.

```figure
n5-block-stack
```

## Constrúyelo

Esta lección usa PyTorch. Instala `torch` (la versión de CPU es suficiente). Consulta `code/main.py`. El script se encarga de:

- Descargar `tinyshakespeare.txt` si falta (o leer una copia local).
- Tokenizador de caracteres a nivel de bytes.
- División train/val al 90/10.
- Bucle de entrenamiento con bf16 autocast en hardware compatible.
- Muestreo una vez terminado el entrenamiento.

### Paso 1: datos

```python
text = open("tinyshakespeare.txt").read()
chars = sorted(set(text))
stoi = {c: i for i, c in enumerate(chars)}
itos = {i: c for c, i in stoi.items()}
encode = lambda s: [stoi[c] for c in s]
decode = lambda xs: "".join(itos[x] for x in xs)
```

65 caracteres únicos. Vocabulario minúsculo. Cabe en un vocab_size de 4 bytes. Sin BPE, sin dramas de tokenizador.

### Paso 2: modelo

Ver `code/main.py`. El bloque es el de manual de la Lección 05 — pre-norm, RMSNorm, SwiGLU, MHA causal. Número de parámetros para 4/4/128: ~800K.

### Paso 3: bucle de entrenamiento

Toma un batch aleatorio de ventanas de tokens de longitud 256. Forward. Entropía cruzada desplazada en uno. Backward. Paso de AdamW. Registra. Repite.

```python
for step in range(max_steps):
    x, y = get_batch("train")
    logits = model(x)
    loss = F.cross_entropy(logits.view(-1, vocab_size), y.view(-1))
    loss.backward()
    torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
    opt.step()
    opt.zero_grad()
```

### Paso 4: muestreo

Dado un prompt, haz forward repetidamente, muestrea a partir de los logits con top-p, añade el token y continúa. Detente tras 500 tokens.

### Paso 5: lee la salida

Tras 2,000 pasos:

```
ROMEO:
Away and mild will not thy friend, that thou shalt wit:
The chief that well shame and hath been his friends,
...
```

No es Shakespeare. Pero tiene forma de Shakespeare. Una victoria clara para ~800K parámetros y 6 minutos en un portátil.

## Úsalo

Este proyecto final es una arquitectura de referencia. Tres extensiones para convertirlo en algo real:

1. **Cambia el tokenizador.** Usa BPE (por ejemplo, `tiktoken.get_encoding("cl100k_base")`). El tamaño del vocabulario salta de 65 a ~50,000. La capacidad del modelo debe escalar para compensar.
2. **Entrena con un corpus más grande.** Usa `OpenWebText` o `fineweb-edu` (HuggingFace). 10B tokens en una sola A100 tardan ~24 horas para un GPT de 125M de parámetros.
3. **Añade RoPE + caché KV + Flash Attention.** Los ejercicios de abajo te guían en cada uno.

El resultado es un GPT de 125M de parámetros que genera inglés fluido. No es un modelo frontera. Pero la misma ruta de código — solo que más grande — es la que Karpathy, EleutherAI y el Allen Institute usan para entrenar checkpoints de investigación en 2026.

## Lánzalo

Consulta `outputs/skill-transformer-review.md`. La skill revisa una implementación de transformer desde cero y verifica su corrección a lo largo de las 13 lecciones anteriores.

## Ejercicios

1. **Fácil.** Ejecuta `code/main.py`. Verifica que la pérdida de validación en el paso final de tu modelo entrenado esté por debajo de 2.0. Cambia `max_steps` de 2,000 a 5,000 — ¿la pérdida de validación sigue mejorando?
2. **Medio.** Sustituye los embeddings posicionales aprendidos por RoPE. Aplica la rotación a Q y K dentro de `MultiHeadAttention`. Entrena y verifica que la pérdida de validación sea al menos igual de baja.
3. **Medio.** Implementa una caché KV en el bucle de muestreo. Genera 500 tokens con y sin caché. El tiempo de ejecución real (wall-clock) debería mejorar entre 5 y 20× en un portátil.
4. **Difícil.** Añade una segunda cabeza al modelo que prediga el token siguiente al siguiente (MTP — Multi-Token Prediction de DeepSeek-V3). Entrena de forma conjunta. ¿Ayuda?
5. **Difícil.** Sustituye la única FFN por bloque por un MoE de 4 expertos. Router + enrutamiento top-2. Observa cómo cambia la pérdida de validación con el mismo número de parámetros activos.

## Términos clave

| Término | Lo que dice la gente | Qué significa en realidad |
|------|-----------------|-----------------------|
| nanoGPT | "El repo del tutorial de Karpathy" | Código de entrenamiento mínimo de un transformer decoder-only, ~300 líneas de código; la referencia canónica. |
| tinyshakespeare | "El corpus de juguete estándar" | ~1.1 MB de texto; todos los tutoriales de LM a nivel de caracteres desde 2015 lo usan. |
| Tied embeddings | "Compartir la matriz de entrada/salida" | El peso del LM head = la traspuesta de la matriz de embeddings de tokens; ahorra parámetros y mejora la calidad. |
| bf16 autocast | "Truco de precisión de entrenamiento" | Haz forward y backward en bf16, mantén el estado del optimizador en fp32; estándar desde 2021. |
| Gradient clipping | "Corta los picos" | Limita la norma global del gradiente a 1.0; evita que el entrenamiento explote. |
| Cosine LR schedule | "El estándar desde 2020" | El LR sube linealmente (warmup) y luego decae en forma de coseno hasta el 10% del pico. |
| MFU | "Model FLOP Utilization" | FLOPs logrados / pico teórico; 40% en denso y 30% en MoE es fuerte en 2026. |
| Val loss | "La pérdida en datos reservados" | Entropía cruzada sobre datos que el modelo nunca vio; detector de sobreajuste. |

## Lecturas adicionales

- [The Annotated Transformer (Harvard NLP)](https://nlp.seas.harvard.edu/annotated-transformer/) — la implementación anotada clásica.