# Decodificación especulativa — Borrador, verificación, repetición

> La decodificación autorregresiva es serial. Cada token espera al anterior. La decodificación especulativa rompe la cadena: un modelo barato propone N tokens y el modelo caro verifica los N en un solo pase hacia adelante. Cuando el borrador acierta, pagas un solo pase grande por N generaciones.

**Tipo:** Construir
**Lenguajes:** Python, Rust
**Prerrequisitos:** Fase 7 · 07 (GPT Causal LM), Fase 7 · 12 (KV Cache & Flash Attention)
**Tiempo:** ~60 minutos

## El problema

Un LLM de 70B que muestrea un token tarda ~30 ms en una H100. Un modelo borrador de 3B tarda ~3 ms. Si dejamos que el de 3B proponga 5 tokens por adelantado y luego ejecutamos el de 70B *una vez* para verificar los 5, el total es $5 \times 3 + 30 = 45$ ms para hasta 5 tokens aceptados, frente a `5×30 = 150 ms` para la generación directa. Esa es toda la propuesta de la decodificación especulativa: cambiar una pequeña cantidad de memoria GPU extra (el modelo borrador) por una latencia de decodificación 2–4× menor.

El truco debe preservar la distribución. El muestreo especulativo, introducido por Leviathan et al. (2023) y, de forma concurrente, por Chen et al., garantiza que la secuencia de salida esté **idénticamente distribuida** respecto a lo que el modelo grande habría producido por sí solo. Sin compromiso de calidad. Solo más rápido.

Cuatro familias de pares borrador-verificador dominan la inferencia en 2026:

1. **Especulativo vanilla (Leviathan 2023).** Modelo borrador separado (p. ej., Llama 3 1B) + verificador (p. ej., Llama 3 70B).
2. **Medusa (Cai 2024).** Varias cabezas de decodificación en el verificador predicen las posiciones `t+1..t+k` en paralelo. Sin modelo borrador separado.
3. **Familia EAGLE (Li 2024, 2025).** Borrador ligero que reutiliza los estados ocultos del verificador; tasa de aceptación más alta que vanilla; típicamente 3–4×.
4. **Decodificación lookahead (Fu 2024).** Iteración de Jacobi; no requiere ningún modelo borrador. Autoespeculación. De nicho, pero sin dependencias.

Todas las pilas de inferencia de producción en 2026 incluyen decodificación especulativa por defecto. vLLM, TensorRT-LLM, SGLang y llama.cpp soportan, como mínimo, vanilla + EAGLE-2.

## El concepto

### El algoritmo central

Dado un verificador $M_q$ y un borrador más barato $M_p$:

1. Sea $x_1 \ldots x_k$ el prefijo ya decodificado.
2. **Borrador**: usa $M_p$ para proponer autorregresivamente $d_{k+1}, d_{k+2}, \ldots, d_{k+N}$ con probabilidades del borrador $p_1 \ldots p_N$.
3. **Verificar en paralelo**: ejecuta $M_q$ una vez sobre $x_1 \ldots x_k, d_{k+1}, \ldots, d_{k+N}$, obteniendo las probabilidades del verificador $q_1 \ldots q_{N+1}$ para las posiciones $k+1 \ldots k+N+1$.
4. **Aceptar/rechazar cada token del borrador de izquierda a derecha**: para cada $i$, acepta con probabilidad $\min(1, q_i(d_i) / p_i(d_i))$.
5. Ante el primer rechazo en la posición $j$: muestrea $t_j$ de la distribución "residual" $(q_j - p_j)_+$ normalizada. Todos los borradores posteriores a $j$ se descartan.
6. Al aceptar todos los $N$: muestrea un token extra $t_{N+1}$ de $q_{N+1}$ (el token de bonificación gratuito).

El truco de la distribución residual es la idea matemática que mantiene la salida distribuida exactamente como si $M_q$ hubiera muestreado desde cero.

### Qué determina la aceleración

Sea $\alpha$ = tasa de aceptación esperada por token borrador. Sea $c$ = relación de costos borrador/verificador. Por paso:

- La generación ingenua hace 1 llamada al modelo grande por token.
- La especulativa hace 1 llamada al modelo grande por cada $(1 - \alpha^{N+1}) / (1 - \alpha) \approx 1/(1-\alpha)$ tokens cuando $\alpha$ es alto.

Regla práctica típica con $\alpha = 0.75$ y $N = 5$: 3× menos llamadas al modelo grande. El costo del borrador es 5× más barato. El tiempo de reloj total baja ~2.5×.

**$\alpha$ depende de:**

- Qué tan bien el borrador aproxima al verificador. La misma familia / los mismos datos de entrenamiento elevan $\alpha$ significativamente.
- Estrategia de decodificación. Borrador greedy contra verificador greedy: $\alpha$ alto. Muestreo con temperatura: más difícil de igualar; la aceptación cae.
- Tipo de tarea. El código y las salidas estructuradas se aceptan más (predecibles); la escritura creativa libre se acepta menos.

### Medusa — borradores sin modelo borrador

Medusa reemplaza el modelo borrador por cabezas de salida extra en el verificador. En la posición `t`:

```
shared trunk → hidden h_t
    ├── head_0: predict token at t+1  (standard LM head)
    ├── head_1: predict token at t+2
    ├── head_2: predict token at t+3
    ├── head_3: predict token at t+4
```

Cada cabeza produce sus propios logits. En la inferencia, muestreas de cada cabeza para obtener una secuencia candidata y luego verificas con un solo pase hacia adelante, usando un esquema de atención en árbol que considera todas las continuaciones candidatas a la vez.

Ventajas: no hay segundo modelo. Inconvenientes: añade parámetros entrenables; requiere una etapa de ajuste fino supervisado (~1B de tokens); la tasa de aceptación es algo menor que la del especulativo vanilla con un buen borrador.

### EAGLE — un mejor borrador reutilizando estados ocultos

EAGLE-1/2/3 (Li et al., 2024–2025) convierte el modelo borrador en un transformer diminuto (típicamente de 1 capa) que ingiere los estados ocultos de la última capa del verificador. Como el borrador ve la representación de características del verificador, sus predicciones correlacionan fuertemente con la distribución de salida del verificador. Las tasas de aceptación suben de ~0.6 (vanilla) a 0.85+. Estas son tasas por token en benchmarks de chat, con un borrador entrenado con datos de chat coincidentes. Con tráfico mixto de producción, la Fase 17 · 05 planifica con 0.6 a 0.8 para EAGLE-3, y con tráfico de dominio puede ser menor.

EAGLE-3 (2025) añadió búsqueda en árbol sobre continuaciones candidatas. vLLM y SGLang incluyen EAGLE-2/3 como la vía especulativa por defecto para Llama 3/4 y Qwen 3.

### El baile de la caché KV

La verificación alimenta al verificador con $N$ tokens borrador en un solo pase hacia adelante. Esto extiende la caché KV del verificador en $N$ entradas. Si algunos borradores se rechazan, debes revertir la caché a la longitud del prefijo aceptado.

Las implementaciones de producción (el `--speculative-config` de vLLM, el LookaheadDecoder de TensorRT-LLM) lo manejan con búferes de trabajo (scratch) para la KV. Primero se escribe; se confirma al aceptar. No es conceptualmente difícil, pero sí delicado.

```figure
draft-verify-tokens
```

## Constrúyelo

Véase `code/main.py`. Implementamos el algoritmo central de muestreo especulativo (paso de rechazo + distribución residual) con:

- Un "modelo grande" que es un softmax determinista sobre una distribución codificada a mano (de modo que podamos verificar analíticamente la matemática de la aceptación).
- Un "modelo borrador" que es una perturbación del modelo grande.
- Un bucle de aceptación/rechazo que produce la misma distribución marginal que el muestreo directo.

`code/main.rs` es un port a Rust con las mismas funciones y demos. Usa solo la biblioteca estándar. Los números aleatorios difieren de los de Python, pero las conclusiones impresas son las mismas.

```bash
python3 code/main.py
rustc --edition 2021 -O code/main.rs -o /tmp/lesson && /tmp/lesson
```

### Paso 1: el paso de rechazo

```python
def accept_or_reject(q_prob, p_prob, draft_token, u):
    ratio = q_prob / p_prob if p_prob > 0 else float("inf")
    return u < min(1.0, ratio)
```

`u` es un número aleatorio uniforme. `q_prob` es la probabilidad del verificador para el token propuesto. `p_prob` es la probabilidad del modelo borrador. El teorema de Leviathan establece que esta decisión de Bernoulli, seguida del muestreo de la residual al rechazar, preserva exactamente la distribución del verificador.

### Paso 2: distribución residual

```python
def residual_dist(q, p):
    raw = [max(0.0, qi - pi) for qi, pi in zip(q, p)]
    s = sum(raw)
    return [r / s for r in raw]
```

Resta `p` de `q` elemento a elemento, acota los valores negativos a cero y renormaliza. Muestrea de esta distribución ante cualquier rechazo.

### Paso 3: un paso especulativo

```python
def spec_step(prefix, q_model, p_model, N, rng):
    drafts = []
    p_probs = []
    ctx = list(prefix)
    for _ in range(N):
        p_dist = p_model(ctx)
        d = sample(p_dist, rng)
        drafts.append(d)
        p_probs.append(p_dist[d])
        ctx.append(d)

    q_dists = [q_model(prefix + drafts[:i]) for i in range(N + 1)]

    for i, d in enumerate(drafts):
        u = rng.random()
        q_prob = q_dists[i][d]
        p_prob = p_probs[i]
        if u < min(1.0, q_prob / p_prob if p_prob > 0 else float("inf")):
            prefix = prefix + [d]
        else:
            res = residual_dist(q_dists[i], p_model(prefix))
            prefix = prefix + [sample(res, rng)]
            return prefix
    prefix = prefix + [sample(q_dists[N], rng)]
    return prefix
```

Cinco aceptados → un token de bonificación → seis tokens producidos en un solo pase del verificador.

### Paso 4: medir la tasa de aceptación

Ejecuta 10 000 pasos especulativos con distintos niveles de calidad del borrador. Grafica la tasa de aceptación frente a la divergencia KL entre las distribuciones del borrador y del verificador. Deberías ver una relación monótona limpia.

### Paso 5: verificar la equivalencia de distribuciones

Empíricamente: el histograma de tokens producidos por el bucle especulativo debe coincidir con el histograma producido al muestrear directamente del verificador. Este es el teorema de Leviathan en la práctica. Una prueba de chi-cuadrado lo confirma dentro del error de muestreo.

## Úsalo

Producción:

```bash
# vLLM con EAGLE
vllm serve meta-llama/Llama-3.1-70B-Instruct \
    --speculative-config '{"method": "eagle", "model": "/models/llama-3.1-eagle-70b", "draft_tensor_parallel_size": 1, "num_speculative_tokens": 5}'

# vLLM con un modelo proponente estándar
vllm serve meta-llama/Llama-3.1-70B-Instruct \
    --speculative-config '{"method": "draft_model", "model": "meta-llama/Llama-3.2-1B-Instruct", "num_speculative_tokens": 5}'
```

TensorRT-LLM tiene la ruta Medusa más rápida a mediados de 2026. `faster-whisper` encapsula la decodificación especulativa para Whisper-large con un borrador pequeño.

**Cómo elegir un borrador:**

| Estrategia | Cuándo elegirla | Aceleración |
|----------|--------------|---------|
| Borrador vanilla (familia Llama 1B/3B) | Prototipo rápido, sin entrenamiento | 1.8–2.3× |
| Cabezas Medusa | Puedes hacer un ajuste fino del verificador | 2–3× |
| EAGLE-2 / 3 | Producción, velocidad máxima | 3–4× |
| Lookahead | Sin borrador, sin entrenamiento, sin parámetros extra | 1.3–1.6× |

**Cuándo NO decodificar especulativamente:**

- Generación de una sola secuencia de 1–5 tokens. La sobrecarga domina.
- Muestreo muy creativo / de alta temperatura ($\alpha$ cae).
- Despliegues con memoria limitada (el modelo borrador añade VRAM).

## Despliégalo

Véase `outputs/skill-spec-decode-picker.md`. La skill elige una estrategia de decodificación especulativa (vanilla / Medusa / EAGLE / lookahead) y los parámetros de ajuste (N, temperatura del borrador) para una nueva carga de trabajo de inferencia.

## Ejercicios

1. **Fácil.** Ejecuta `code/main.py`. Confirma que la distribución de tokens especulativa coincide con la distribución de muestreo directo del verificador sobre 50 000 tokens, con chi-cuadrado p > 0.05.
2. **Intermedio.** Grafica la aceleración (tokens por pase del modelo grande) en función de $N$ para $\alpha = 0.5, 0.7, 0.85$. Identifica el $N$ óptimo para cada $\alpha$. (Pista: tokens esperados por llamada de verificación = $(1 - \alpha^{N+1}) / (1 - \alpha)$.)
3. **Difícil.** Implementa una Medusa en miniatura: toma el GPT del proyecto final de la Lección 14 y añade 3 cabezas LM extra que predigan las posiciones t+2, t+3, t+4. Entrena sobre tinyshakespeare con una pérdida conjunta multi-cabeza. Compara las tasas de aceptación contra un borrador vanilla hecho truncando el mismo modelo.
4. **Difícil.** Implementa el rollback: parte de una caché KV de prefijo de 10 tokens, introduce 5 tokens borrador y simula un rechazo en la posición 3. Verifica que las lecturas de tu caché coinciden correctamente con "prefijo + los primeros 2 borradores aceptados" en la siguiente iteración.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|-----------------|-----------------------|
| Modelo borrador | "El barato" | Un modelo más pequeño que propone tokens candidatos; normalmente 10–50× más barato que el verificador. |
| Verificador | "El grande" | El modelo objetivo cuya distribución preservamos; se ejecuta una vez por paso especulativo. |
| Tasa de aceptación ($\alpha$) | "Con qué frecuencia acierta el borrador" | Probabilidad por token de que el verificador acepte el borrador. 0.7–0.9 típico. |
| Distribución residual | "El respaldo ante rechazo" | `(q - p)_+` normalizada; muestrear de esta al rechazar preserva la distribución del verificador. |
| Token de bonificación | "El gratis" | Cuando se aceptan todos los N borradores, se muestrea uno más de la distribución del siguiente paso del verificador. |
| Medusa | "Especulativo sin borrador" | Varias cabezas LM en el verificador predicen las posiciones t+1..t+k en paralelo. |
| EAGLE | "Borrador por estados ocultos" | Borrador transformer diminuto condicionado a los estados ocultos de la última capa del verificador. |
| Decodificación lookahead | "Iteración de Jacobi" | Autoespeculación mediante una iteración de punto fijo; sin modelo borrador. |
| Atención en árbol | "Verificar muchos candidatos a la vez" | Verificación ramificada que considera varias continuaciones del borrador simultáneamente. |
| Rollback de KV | "Deshacer los borradores rechazados" | Búfer KV de trabajo (scratch); se confirma al aceptar, se descarta al rechazar. |

## Lecturas recomendadas

- [Leviathan, Kalman, Matias (2023). Fast Inference from Transformers via Speculative Decoding](https://arxiv.org/abs/2211.17192) — el algoritmo central y el teorema de equivalencia.
- [Chen et al. (2023). Accelerating Large Language Model Decoding with Speculative Sampling](https://arxiv.org/abs/2302.01318) — introducción concurrente; prueba limpia del rechazo de Bernoulli.
- [Cai et al. (2024). Medusa: Simple LLM Inference Acceleration Framework with Multiple Decoding Heads](https://arxiv.org/abs/2401.10774) — el artículo de Medusa; verificación con atención en árbol.
- [Li et al. (2024). EAGLE: Speculative Sampling Requires Rethinking Feature Uncertainty](https://arxiv.org/abs/2401.15077) — EAGLE-1; borrador condicionado a los estados ocultos.
- [Li et al. (2024). EAGLE-2: Faster Inference of Language Models with Dynamic Draft Trees](https://arxiv.org/abs/2406.16858) — EAGLE-2; profundidad dinámica del árbol.
- [Li et al. (2025). EAGLE-3: Scaling up Inference Acceleration of Large Language Models via Training-Time Test](https://arxiv.org/abs/2503.01840) — EAGLE-3.
- [Fu et al. (2024). Break the Sequential Dependency of LLM Inference Using Lookahead Decoding](https://arxiv.org/abs/2402.02057) — lookahead; enfoque sin borrador.
- [Documentación de vLLM — Decodificación especulativa](https://docs.vllm.ai/en/latest/features/spec_decode.html) — la referencia canónica de producción con las cuatro estrategias integradas.
- [Implementación de referencia de SafeAILab / EAGLE](https://github.com/SafeAILab/EAGLE) — el código de referencia de EAGLE-1/2/3.