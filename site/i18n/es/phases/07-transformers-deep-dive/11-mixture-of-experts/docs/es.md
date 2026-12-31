# Mixture of Experts (MoE)

> Un transformer denso de 70B activa todos los parámetros para cada token. Un MoE de 671B activa solo 37B por token y lo supera en todos los benchmarks. La dispersión es la idea de escalado más importante de la década.

**Tipo:** Construir
**Lenguajes:** Python, Rust
**Prerrequisitos:** Fase 7 · 05 (Transformer completo), Fase 7 · 07 (GPT)
**Tiempo:** ~45 minutos

## El problema

Los FLOPs de un transformer denso en inferencia equivalen a su número de parámetros (por 2 en la pasada hacia adelante). Escala un modelo denso y cada token paga la factura completa. Para 2024, la frontera se estaba topando con un muro de cómputo: para ser sustancialmente más inteligente, hacían falta exponencialmente más FLOPs por token.

Mixture of Experts rompe este vínculo. Reemplaza cada FFN por $E$ expertos independientes + un router que elige $k$ expertos por token. Parámetros totales = $E \times \text{tamaño de la FFN}$. Parámetros activos por token = $k \times \text{tamaño de la FFN}$. Configuración típica en 2026: $E=256$, $k=8$. El almacenamiento escala con $E$, el cómputo escala con $k$.

La frontera de 2026 es casi por completo MoE: DeepSeek-V3 (671B totales / 37B activos), Mixtral 8×22B, Qwen2.5-MoE, Llama 4, Kimi K2, gpt-oss. En el leaderboard independiente de Artificial Analysis, los 10 principales modelos de código abierto son todos MoE.

## El concepto

![Capa MoE: el enrutador elige k de los E expertos para cada token](../assets/moe.svg)

### El reemplazo del FFN

Bloque de transformer denso:

```
h = x + attn(norm(x))
h = h + FFN(norm(h))
```

Bloque MoE:

```
h = x + attn(norm(x))
scores = router(norm(h))              # (N_tokens, E)
top_k = argmax_k(scores)              # pick k of E per token
h = h + sum_{e in top_k}(
        gate(scores[e]) * Expert_e(norm(h))
    )
```

Cada experto es una FFN independiente (típicamente SwiGLU). El router es una única capa lineal. Cada token elige sus propios `k` expertos y recibe una mezcla ponderada (gated) de sus salidas.

### El problema de balanceo de carga

Si el router manda el 90% de los tokens al experto 3, los demás expertos se quedan sin trabajo. Se han probado tres soluciones:

1. **Pérdida auxiliar de balanceo de carga** (Switch Transformer, Mixtral). Añade una penalización proporcional a la varianza en el uso de los expertos. Funciona, pero añade un hiperparámetro y una segunda señal de gradiente.
2. **Capacidad por experto + descarte de tokens** (Switch temprano). Cada experto procesa como máximo $C \times N/E$ tokens; los tokens excedentes se saltan la capa. Perjudica la calidad.
3. **Balanceo auxiliary-loss-free** (DeepSeek-V3). Añade un sesgo aprendido por experto que desplaza la selección top-k del router. El sesgo se actualiza fuera de la pérdida de entrenamiento. Sin penalización sobre el objetivo principal. El gran avance de 2024.

El enfoque de DeepSeek-V3: después de cada paso de entrenamiento, para cada experto, comprobar si su uso está por encima o por debajo del objetivo. Ajustar el sesgo en `±γ`. La selección usa `scores + bias`. Las probabilidades de los expertos usadas para el gateo son los `scores` en bruto, sin modificar. Desacopla el enrutamiento de la expresión.

### Expertos compartidos

DeepSeek-V2/V3 también divide los expertos en *compartidos* y *enrutados*. Cada token pasa por todos los expertos compartidos. Los expertos enrutados se eligen vía top-k. Los expertos compartidos capturan conocimiento común; los enrutados se especializan. V3 usa 1 experto compartido más un top-8 de 256 enrutados.

### Expertos de grano fino

El MoE clásico (GShard, Switch): cada experto es tan ancho como una FFN completa. `E` es pequeño (8–64), `k` es pequeño (1–2).

El MoE moderno de grano fino (DeepSeek-V3, Qwen-MoE): cada experto es más estrecho (1/8 del tamaño de la FFN). $E$ es grande (256+), $k$ es mayor (8+). Mismos parámetros totales, pero las combinaciones escalan mucho más rápido. $\binom{256}{8} \approx 400$ billones de "expertos" posibles por token. La calidad sube, la latencia se mantiene igual.

### El perfil de costos

Por token, por capa:

| Configuración | Parámetros activos / token | Parámetros totales |
|--------|-----------------------|--------------|
| Mixtral 8×22B | ~39B | 141B |
| Llama 3 70B (denso) | 70B | 70B |
| DeepSeek-V3 | 37B | 671B |
| Kimi K2 (MoE) | ~32B | 1T |

DeepSeek-V3 supera a Llama 3 70B (denso) en casi todos los benchmarks mientras ejecuta **menos FLOPs activos por token**. Más parámetros = más conocimiento. Más FLOPs activos = más cómputo por token. MoE los desacopla.

### La contrapartida: memoria

Todos los expertos residen en la GPU independientemente de cuáles se activen. Un modelo de 671B necesita ~1.3 TB de VRAM para los pesos en fp16. El despliegue de MoE de frontera requiere paralelismo por expertos — fragmentar los expertos entre GPUs y enrutar tokens por la red. La latencia está dominada por la comunicación all-to-all, no por el matmul.

```figure
expert-routing
```

## Constrúyelo

Ver `code/main.py`. Una capa MoE compacta en stdlib puro con:

- `n_experts=8` expertos de estilo SwiGLU (una capa lineal cada uno, a modo ilustrativo)
- enrutamiento top-k=2
- pesos del gate normalizados con softmax
- balanceo auxiliary-loss-free mediante sesgo por experto

`code/main.rs` es un port a Rust con las mismas funciones y las mismas demos. Usa solo la biblioteca estándar. Los números aleatorios difieren de los de Python, pero las conclusiones impresas son las mismas.

```bash
python3 code/main.py
rustc --edition 2021 -O code/main.rs -o /tmp/lesson && /tmp/lesson
```

### Paso 1: el router

```python
def route(hidden, W_router, top_k, bias):
    scores = [sum(h * w for h, w in zip(hidden, W_router[e])) for e in range(len(W_router))]
    biased = [s + b for s, b in zip(scores, bias)]
    top_idx = sorted(range(len(biased)), key=lambda i: -biased[i])[:top_k]
    # softmax sobre las puntuaciones ORIGINALES de los expertos elegidos
    chosen = [scores[i] for i in top_idx]
    m = max(chosen)
    exps = [math.exp(c - m) for c in chosen]
    s = sum(exps)
    gates = [e / s for e in exps]
    return top_idx, gates
```

El sesgo afecta la selección, no el peso del gate. Ese es el truco de DeepSeek-V3 — el sesgo corrige el desbalance de carga sin dirigir las predicciones del modelo.

### Paso 2: pasar 100 tokens por el router

Registra qué expertos se activan y con qué frecuencia. Sin el sesgo, el uso está sesgado. Con un bucle de actualización de sesgo (`-γ` para los expertos sobreutilizados, `+γ` para los infrautilizados), el uso converge a una distribución uniforme en unas pocas iteraciones.

### Paso 3: comparación del número de parámetros

Imprime el "equivalente denso" de una configuración MoE. En forma de DeepSeek-V3: 256 enrutados + 1 compartido, 8 activos, d_model=7168. El número total de parámetros es de vértigo. El número activo es una séptima parte de un Llama 3 70B denso.

## Úsalo

Carga con HuggingFace:

```python
from transformers import AutoModelForCausalLM, AutoTokenizer
model = AutoModelForCausalLM.from_pretrained("mistralai/Mixtral-8x22B-v0.1")
```

Inferencia en producción en 2026: vLLM soporta el enrutamiento MoE de forma nativa. SGLang tiene la vía de paralelismo por expertos más rápida. Ambos gestionan automáticamente la selección top-k y el paralelismo por expertos.

**Cuándo elegir MoE:**
- Quieres calidad de frontera a menor costo de inferencia por token.
- Tienes la infraestructura de VRAM / paralelismo por expertos.
- Tu carga de trabajo es intensiva en tokens (chat, código) y no intensiva en contexto (documentos largos).

**Cuándo NO elegir MoE:**
- Despliegue en el borde (edge) — pagas el almacenamiento completo por cualquier FLOP activo.
- Servicio a un solo usuario sensible a la latencia — el enrutamiento por expertos añade sobrecarga.
- Modelos pequeños (<7B) — la ventaja de calidad de MoE solo aparece por encima de un umbral de cómputo (~6B de parámetros activos).

## Envíalo

Ver `outputs/skill-moe-configurator.md`. La skill elige E, k y la disposición de los expertos compartidos para un nuevo MoE dados un presupuesto de parámetros, los tokens de entrenamiento y el objetivo de despliegue.

## Ejercicios

1. **Fácil.** Ejecuta `code/main.py`. Observa cómo la actualización del sesgo auxiliary-loss-free uniforma el uso de los expertos a lo largo de 50 iteraciones.
2. **Medio.** Reemplaza el router aprendido por un router basado en hash (determinista, sin aprendizaje). Compara calidad y balanceo. ¿Por qué es mejor el router aprendido?
3. **Difícil.** Implementa "rollout-matched routing" al estilo GRPO (truco de DeepSeek-V3.2): registra qué expertos se activan durante la inferencia y fuerza el mismo enrutamiento en el cálculo del gradiente. Mide el efecto en una configuración toy de policy-gradient.

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|-----------------|-----------------------|
| Experto | "Una FFN entre muchas" | Una red feed-forward independiente; parámetros dedicados a una porción dispersa del cómputo de la FFN. |
| Router | "La puerta" | Una capa lineal minúscula que puntúa cada token contra cada experto; selección top-k. |
| Enrutamiento top-k | "k expertos activos por token" | El cómputo de la FFN de cada token pasa por exactamente k expertos, ponderados por el gate. |
| Pérdida auxiliar | "Penalización de balanceo" | Término de pérdida extra que penaliza un uso sesgado de los expertos. |
| Auxiliary-loss-free | "El truco de DeepSeek-V3" | Balanceo mediante sesgo por experto solo en la selección del router; sin gradiente extra. |
| Experto compartido | "Siempre activo" | Experto adicional por el que pasa cada token; captura conocimiento común. |
| Paralelismo por expertos | "Fragmentar por experto" | Distribuye expertos distintos en GPUs distintas; enruta tokens por la red. |
| Dispersión | "Parámetros activos < parámetros totales" | La razón $k \times \text{tamaño del experto} / (E \times \text{tamaño del experto})$; 37/671 ≈ 5.5% para DeepSeek-V3. |

## Lecturas adicionales

- [Shazeer et al. (2017). Outrageously Large Neural Networks: The Sparsely-Gated Mixture-of-Experts Layer](https://arxiv.org/abs/1701.06538) — la idea original.
- [Fedus, Zoph, Shazeer (2022). Switch Transformer: Scaling to Trillion Parameter Models with Simple and Efficient Sparsity](https://arxiv.org/abs/2101.03961) — Switch, el MoE clásico.
- [Jiang et al. (2024). Mixtral of Experts](https://arxiv.org/abs/2401.04088) — Mixtral 8×7B.
- [DeepSeek-AI (2024). DeepSeek-V3 Technical Report](https://arxiv.org/abs/2412.19437) — MLA + MoE auxiliary-loss-free + MTP.
- [Wang et al. (2024). Auxiliary-Loss-Free Load Balancing Strategy for Mixture-of-Experts](https://arxiv.org/abs/2408.15664) — el artículo del balanceo basado en sesgos.
- [Dai et al. (2024). DeepSeekMoE: Towards Ultimate Expert Specialization in Mixture-of-Experts Language Models](https://arxiv.org/abs/2401.06066) — la división de grano fino + expertos compartidos que usa el router de esta lección.
- [Kim et al. (2022). DeepSpeed-MoE: Advancing Mixture-of-Experts Inference and Training](https://arxiv.org/abs/2201.05596) — el artículo original sobre expertos compartidos.