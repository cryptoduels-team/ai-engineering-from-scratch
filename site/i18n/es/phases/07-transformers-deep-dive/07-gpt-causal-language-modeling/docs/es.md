# GPT — Modelado de lenguaje causal

> BERT ve a ambos lados. GPT ve solo el pasado. La máscara triangular es la línea de código con mayores consecuencias de toda la IA moderna.

**Tipo:** Construir
**Lenguajes:** Python, Rust
**Prerrequisitos:** Fase 7 · 02 (Autoatención), Fase 7 · 05 (Transformer completo), Fase 7 · 06 (BERT)
**Tiempo:** ~75 minutos

## El problema

Un modelo de lenguaje responde a una sola pregunta: dados los primeros `t-1` tokens, ¿cuál es la distribución de probabilidad sobre el token `t`? Entrena con esa señal — la predicción del siguiente token — y obtienes un modelo capaz de generar texto arbitrario un token a la vez.

Para entrenarlo de extremo a extremo sobre una secuencia completa en paralelo, necesitas que la predicción de cada posición dependa solo de las posiciones anteriores. Si no, el modelo hace trampa trivialmente mirando la respuesta.

La máscara causal hace esto. Es una única matriz triangular superior de valores `-inf` que se suma a los puntajes de atención antes del softmax. Después del softmax, esas posiciones se convierten en 0. Cada posición solo puede atender a sí misma y a las posiciones anteriores. Y como la aplicas una sola vez a toda la secuencia, obtienes N predicciones del siguiente token en paralelo en un solo pase hacia adelante.

GPT-1 (2018), GPT-2 (2019), GPT-3 (2020), GPT-4 (2023), GPT-5 (2025), Claude, Llama, Qwen, Mistral, DeepSeek, Kimi — todos son transformers causales decoder-only con el mismo bucle central. Lo que los separa es la calidad de los datos, la escala y los refinamientos arquitectónicos, y el post-entrenamiento (SFT, RLHF, DPO y sus sucesores).

## El concepto

![La máscara causal produce una matriz triangular de atención](../assets/causal-attention.svg)

### La máscara

Dada una secuencia de longitud $N$, construye una matriz $N \times N$:

```math
M_{ij} = \begin{cases} 0 & \text{si } j \le i \\ -\infty & \text{si } j > i \end{cases}
```

Suma `M` a los puntajes de atención crudos antes del softmax. $\exp(-\infty) = 0$, así que las posiciones enmascaradas contribuyen con peso cero. Cada fila de la matriz de atención es una distribución de probabilidad solo sobre las posiciones anteriores.

Costo de implementación: una llamada a `torch.tril()`. Tiempo de cómputo: nanosegundos. Impacto en el campo: todo.

### De dónde viene el triángulo

La máscara suele presentarse como un parche atornillado a la atención. Haz la derivación en la dirección contraria y deja de ser misteriosa: la atención es el tercer refinamiento de un promedio de prefijo, y el triángulo son los límites del bucle de ese promedio, escritos como una matriz.

**Etapa 1 — promedio de prefijo.** El resumen causal más rudimentario de una secuencia: la posición $i$ se convierte en la media de las posiciones $0 \ldots i$. Como bucle, eso es `out[i] = X[:i+1].mean(0)`. El mismo cálculo es una sola multiplicación de matrices. Toma una matriz triangular inferior de unos, divide cada fila por su conteo, multiplica:

```python
import numpy as np

A = np.tril(np.ones((n, n)))
A = A / A.sum(axis=1, keepdims=True)
out = A @ X
```

La fila $i$ de $A$ es $[1/(i+1), \ldots, 1/(i+1), 0, \ldots, 0]$. Los ceros sobre la diagonal son la causalidad. No se enmascaró nada del futuro; el futuro nunca estuvo en la suma.

**Etapa 2 — pesos aprendidos.** Un promedio uniforme trata cada token pasado como igual de relevante. Reemplaza los unos con una matriz de puntajes aprendida `S`. Ahora las filas ya no suman uno por construcción, así que normaliza cada fila con softmax en lugar de dividir por el conteo. Softmax nunca produce un cero exacto, lo cual rompe la causalidad — a menos que los puntajes del futuro entren como `-inf`, porque `exp(-inf) = 0`:

```python
def softmax(x, axis):
    e = np.exp(x - np.max(x, axis=axis, keepdims=True))
    return e / e.sum(axis=axis, keepdims=True)

S = S + np.triu(np.full((n, n), -np.inf), k=1)
A = softmax(S, axis=1)
out = A @ X
```

Mismo triángulo, misma matriz estocástica por filas, mismo único matmul. La máscara `-inf` no es maquinaria nueva. Son los ceros de la etapa 1, trasladados al dominio de entrada del softmax.

**Etapa 3 — pesos dependientes del contenido.** En la etapa 2, `S` queda fijo después del entrenamiento: la posición 7 siempre pondera a la posición 3 igual, digan lo que digan los tokens. Haz que los puntajes dependan de los propios tokens: `S = Q @ K.T / sqrt(d_k)`. Nada más cambia. Máscara, softmax, matmul — idéntico.

Tres etapas, un invariante: una matriz estocástica por filas, triangular inferior, multiplicada por la secuencia. Promedio uniforme, pesos estáticos aprendidos, pesos dependientes del contenido. La máscara nunca se añadió a la atención. Sobrevivió desde el promedio.

```figure
mask-derivation
```

### Entrenamiento paralelo, inferencia en serie

Entrenamiento: pasa hacia adelante toda la secuencia `(N, d_model)` una vez, calcula N pérdidas de entropía cruzada (una por posición), suma, backprop. Paralelo a lo largo de la secuencia. Por eso el entrenamiento de GPT escala — procesas 1M tokens en un lote en un solo pase de GPU.

Inferencia: generas token por token. Le das `[t1, t2, t3]`, obtienes `t4`. Le das `[t1, t2, t3, t4]`, obtienes `t5`. Le das `[t1, t2, t3, t4, t5]`, obtienes `t6`. La caché KV (Lección 12) guarda los estados ocultos de `t1…tn` para no recalcularlos en cada paso. Pero la profundidad en serie de la inferencia = longitud de la salida. Ese es el impuesto autoregresivo, y la razón por la que la decodificación es el cuello de botella de latencia de todo LLM.

### La pérdida — desplazamiento en uno

Dados los tokens `[t1, t2, t3, t4]`:

- Entrada: `[t1, t2, t3]`
- Objetivos: `[t2, t3, t4]`

Para cada posición `i`, calcula `-log P(target_i | inputs[:i+1])`. Suma. Esa es la entropía cruzada de toda la secuencia.

Cada LM transformer que hayas oído nombrar entrena con esta pérdida. Preentrenamiento, ajuste fino, SFT — la misma pérdida, datos distintos.

### Estrategias de decodificación

Después del entrenamiento, las decisiones de muestreo importan más de lo que la gente cree.

| Método | Qué hace | Cuándo usarlo |
|--------|--------------|-------------|
| Greedy | Argmax en cada paso | Tareas deterministas, completado de código |
| Temperatura | Divide los logits entre T y muestrea | Tareas creativas, T más alta = más diversidad |
| Top-k | Muestrea solo entre los top-k tokens | Elimina las colas de baja probabilidad |
| Top-p (nucleus) | Muestrea del conjunto más pequeño con probabilidad acumulada ≥ p | Predeterminado desde 2020; se adapta a la forma de la distribución |
| Min-p | Conserva los tokens con `p > min_p * max_p` | Desde 2024; mejor que top-p para rechazar colas largas |
| Decodificación especulativa | Un modelo borrador propone N tokens, el modelo grande los verifica | Reducción de latencia de 2–3× con la misma calidad |

En 2026, min-p + temperatura 0.7 es un valor por defecto razonable para modelos de pesos abiertos. La decodificación especulativa es el mínimo indispensable en cualquier pila de inferencia de producción.

### Qué hizo funcionar la "receta GPT"

1. **Decoder-only.** Sin sobrecarga de encoder. Un pase de atención + FFN por capa.
2. **Escalado.** 124M → 1.5B → 175B → billones. Las leyes de escalado de Chinchilla (Lección 13) te dicen cómo gastar el cómputo.
3. **Aprendizaje en contexto.** Surgió alrededor de los 6B–13B. El modelo puede seguir ejemplos few-shot sin ajuste fino.
4. **RLHF.** El post-entrenamiento con preferencias humanas convirtió el texto crudo preentrenado en asistentes de chat.
5. **Pre-norm + RoPE + SwiGLU.** Entrenamiento estable a escala.

La arquitectura central no ha cambiado mucho desde GPT-2. Todo lo interesante ha ocurrido en los datos, la escala y el post-entrenamiento.

```figure
causal-mask
```

## Constrúyelo

### Paso 1: la máscara causal

Ver `code/main.py`. Una sola línea:

```python
def causal_mask(n):
    return [[0.0 if j <= i else float("-inf") for j in range(n)] for i in range(n)]
```

Súmala a los puntajes de atención antes del softmax. Ese es todo el mecanismo.

### Paso 2: un modelo tipo GPT de 2 capas

Apila dos bloques decoder (autoatención enmascarada + FFN, sin atención cruzada). Añade un embedding de token, una codificación posicional y un unembedding (compartido con la matriz de embeddings de token — un truco estándar desde GPT-2).

### Paso 3: predicción del siguiente token, de extremo a extremo

Sobre un vocabulario de juguete de 20 tokens, produce logits en cada posición. Calcula la pérdida de entropía cruzada contra el objetivo desplazado en uno. Sin gradientes — es una verificación de sanidad del pase hacia adelante.

### Paso 4: muestreo

Implementa greedy, temperatura, top-k, top-p, min-p. Ejecuta cada una sobre un prompt fijo y compara las salidas. Una función de muestreo son 10 líneas.

## Úsalo

PyTorch, forma idiomática de 2026:

```python
from transformers import AutoModelForCausalLM, AutoTokenizer
model = AutoModelForCausalLM.from_pretrained("meta-llama/Llama-3.2-3B-Instruct")
tok = AutoTokenizer.from_pretrained("meta-llama/Llama-3.2-3B-Instruct")

prompt = "Attention is all you need because"
inputs = tok(prompt, return_tensors="pt")
out = model.generate(
    **inputs,
    max_new_tokens=64,
    temperature=0.7,
    top_p=0.9,
    do_sample=True,
)
print(tok.decode(out[0]))
```

Bajo el capó, `generate()` ejecuta el pase hacia adelante, extrae los logits de la posición final, muestrea el siguiente token, lo agrega y repite. Todas las pilas de inferencia LLM de producción (vLLM, TensorRT-LLM, llama.cpp, Ollama, MLX) implementan el mismo bucle con optimización intensiva — prefill por lotes, batching continuo, paginación de la caché KV, decodificación especulativa.

**GPT vs BERT, una línea cada uno:** GPT predice $P(x_t \mid x_{<t})$. BERT predice $P(x_{\text{enmascarado}} \mid x_{\text{sin máscara}})$. La pérdida determina si el modelo puede generar.

## Ponlo en producción

Ver `outputs/skill-sampling-tuner.md`. La skill elige los parámetros de muestreo para una nueva tarea de generación y señala cuándo se requiere decodificación determinista.

## Ejercicios

1. **Fácil.** Ejecuta `code/main.py` y verifica que la matriz de atención causal es triangular inferior después del softmax. Comprobación rápida: la fila 3 debe tener pesos solo en las columnas 0–3.
2. **Medio.** Implementa beam search con ancho 4. Compara la perplejidad de beam-4 frente a greedy en 10 prompts cortos. ¿Gana siempre el beam? (Pista: por lo general en traducción, no en chat abierto.)
3. **Difícil.** Implementa decodificación especulativa: usa un modelo diminuto de 2 capas como borrador y un modelo de 6 capas como verificador. Mide la aceleración en tiempo de reloj en 100 completaciones de longitud 64. Confirma que las salidas coinciden con el greedy del verificador.

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|-----------------|-----------------------|
| Máscara causal | "El triángulo" | Matriz triangular superior `-inf` sumada a los puntajes de atención para que la posición `i` solo vea las posiciones `≤ i`. |
| Predicción del siguiente token | "La pérdida" | Entropía cruzada de la distribución del modelo contra el verdadero siguiente token en cada posición. |
| Autoregresivo | "Generar de uno a la vez" | La salida se realimenta como entrada; paralelismo solo durante el entrenamiento, no durante la generación. |
| Logits | "Puntajes pre-softmax" | Salida cruda de la cabeza del LM antes del softmax; el muestreo se hace sobre ellos. |
| Temperatura | "Control de creatividad" | Divide los logits entre $T$; $T \to 0$ = greedy, $T \to \infty$ = uniforme. |
| Top-p | "Nucleus sampling" | Trunca la distribución al conjunto más pequeño que suma $\ge p$; muestrea de lo que queda. |
| Min-p | "Mejor que top-p" | Conserva los tokens donde `p ≥ min_p × max_p`; adapta el corte a la nitidez de la distribución. |
| Decodificación especulativa | "Borrador + verificar" | Un modelo barato propone N tokens; el modelo grande los verifica en paralelo. |
| Teacher forcing | "Truco de entrenamiento" | Durante el entrenamiento, se alimenta el token anterior verdadero, no la predicción del modelo. Estándar en todo LM seq2seq. |

## Lecturas adicionales

- [Radford et al. (2018). Improving Language Understanding by Generative Pre-Training](https://cdn.openai.com/research-covers/language-unsupervised/language_understanding_paper.pdf) — GPT-1.
- [Radford et al. (2019). Language Models are Unsupervised Multitask Learners](https://cdn.openai.com/better-language-models/language_models_are_unsupervised_multitask_learners.pdf) — GPT-2.
- [Brown et al. (2020). Language Models are Few-Shot Learners](https://arxiv.org/abs/2005.14165) — GPT-3 y aprendizaje en contexto.
- [Leviathan, Kalman, Matias (2023). Fast Inference from Transformers via Speculative Decoding](https://arxiv.org/abs/2211.17192) — el artículo de decodificación especulativa.
- [HuggingFace `modeling_llama.py`](https://github.com/huggingface/transformers/blob/main/src/transformers/models/llama/modeling_llama.py) — código de referencia canónico para LM causal.