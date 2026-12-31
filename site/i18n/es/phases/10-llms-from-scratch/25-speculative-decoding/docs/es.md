# Decodificación Especulativa y EAGLE

> Un LLM de frontera que genera un token requiere un pase hacia adelante completo sobre miles de millones de parámetros. Ese pase está masivamente sobredimensionado: la mayor parte del tiempo un modelo mucho más pequeño puede adivinar correctamente los siguientes 3-5 tokens, y el modelo grande solo necesita *verificar* la conjetura. Cuando la conjetura acierta, obtienes 5 tokens por el precio de uno. La decodificación especulativa (Leviathan et al. 2023) hizo esta idea exacta, y EAGLE-3 (2025) llevó las tasas de aceptación a ~4.5 tokens por verificación — una aceleración de 4-5x con la misma distribución de salida.

**Tipo:** Construir
**Lenguajes:** Python (con numpy)
**Prerrequisitos:** Fase 10 Lección 12 (Optimización de Inferencia), Fase 10 Lección 04 (Pre-entrenamiento de Mini-GPT)
**Tiempo:** ~75 minutos

## El Problema

El rendimiento de decodificación para un modelo de clase 70B en H100 es típicamente de 40-80 tokens/segundo. Cada token requiere un pase hacia adelante completo que lee todos los pesos del modelo desde el HBM. No puedes hacer el modelo más pequeño sin cambiar su salida. No puedes aumentar el tamaño de batch más allá de la memoria. Estás atascado — a menos que puedas lograr que el modelo emita más de un token por pase hacia adelante.

La generación autorregresiva parece inherentemente serial: `x_{t+1} = sample(p(· | x_{1:t}))`. Pero hay una oportunidad de concurrencia. Si tuvieras un predictor barato que dijera "los siguientes 4 tokens son probablemente [a, b, c, d]" podrías verificar las 5 posiciones en **un único pase hacia adelante del modelo grande** y aceptar el prefijo coincidente más largo.

Leviathan, Kalai, Matias (2023, "Fast Inference from Transformers via Speculative Decoding") hicieron esta idea exacta mediante una regla de aceptación/rechazo ingeniosa que preserva la distribución de muestreo del modelo objetivo. La misma distribución de salida, 2-4× más rápido.

## El Concepto

### La Configuración de Dos Modelos

- **Modelo objetivo** `M_p`: el modelo grande, lento y de alta calidad del que realmente quieres obtener muestras. Distribución: `p(x)`.
- **Modelo borrador** `M_q`: un modelo pequeño, rápido y de menor calidad. Distribución: `q(x)`. 5-30× más pequeño.

Por paso:

1. El modelo borrador propone `K` tokens autorregresivamente: `x_1, x_2, ..., x_K ~ q`.
2. El modelo objetivo ejecuta UN pase hacia adelante sobre todas las `K+1` posiciones en paralelo, produciendo `p(x_k)` para cada token propuesto.
3. Acepta/rechaza cada token de izquierda a derecha mediante la regla de muestreo por rechazo modificada de abajo. Acepta el prefijo coincidente más largo.
4. Si algún token se rechaza, muestrea el reemplazo de la distribución corregida y detente. De lo contrario, muestrea un token extra de `p(· | x_1...x_K)`.

Si el borrador coincide perfectamente con el objetivo, obtienes K+1 tokens por pase del objetivo. Si el borrador falla en la posición 1, obtienes solo 1 token.

### La Regla de Exactitud

La decodificación especulativa es **demostrablemente equivalente en distribución a muestrear de p**. La regla de rechazo:

```
Para cada token redactado x_t:
    r ~ Uniform(0, 1)
    if r < p(x_t) / q(x_t):
        acepta x_t
    else:
        muestrea un reemplazo del residuo: (p - q)+ / ||(p - q)+||_1
        stop
```

donde `(p - q)+` denota la parte positiva de la diferencia punto a punto. Cuando el borrador y el objetivo coinciden (`p ≈ q`), la aceptación es casi 1. Cuando no coinciden, la distribución residual se construye de modo que la muestra global siga siendo exactamente `p`.

**Caso greedy.** Para muestreo con temperature=0 basta verificar `argmax(p) == x_t`. Si se cumple, acepta; si no, produce `argmax(p)` y detente.

### Aceleración Esperada

Si la tasa de aceptación a nivel de token del modelo borrador es `α`, el número esperado de tokens producidos por pase hacia adelante del objetivo es:

```math
\mathbb{E}[\text{tokens}] = \frac{1 - \alpha^{K+1}}{1 - \alpha} \qquad K = \text{longitud del borrador}, \ \alpha \in [0, 1]
```

Con `α = 0.8, K = 4`: `(1 - 0.8^5)/(1 - 0.8) = 3.36` tokens por pase. Un único pase del objetivo cuesta aproximadamente `cost_q * K + cost_p` (K pasos del borrador más una verificación del objetivo). Si `cost_p >> cost_q * K` la relación de aceleración es `3.36× / 1 = 3.36×` en rendimiento.

El único parámetro real es `α`, que depende por completo de la alineación entre borrador y objetivo. Un buen borrador lo es todo.

### Entrenamiento del Borrador: Destilación

Un modelo pequeño aleatorio es un mal borrador. La receta estándar es destilar del objetivo:

1. Elige una arquitectura pequeña (~1B para un objetivo de 70B, ~500M para un objetivo de 7B).
2. Ejecuta el modelo objetivo sobre un corpus de texto grande; almacena sus distribuciones de siguiente token.
3. Entrena el borrador con divergencia KL contra la distribución del objetivo (no contra tokens ground-truth).

El resultado: `α` típicamente 0.6-0.8 en código, 0.7-0.85 en chat de lenguaje natural. Aceleraciones de 2-3× en producción.

### EAGLE: Borradores en Árbol + Reutilización de Características

Li, Wei, Zhang, Zhang (2024, "EAGLE: Speculative Sampling Requires Rethinking Feature Uncertainty") observaron dos ineficiencias en la decodificación especulativa estándar:

1. El borrador realiza K pasos seriales, cada uno con la pila completa. Pero el borrador podría reutilizar las características (estados ocultos) del objetivo de la verificación más reciente — el objetivo ya computó representaciones ricas que el borrador está re-derivando desde cero.
2. El borrador produce una cadena lineal. Si el borrador pudiera producir un *árbol* de candidatos (cada nodo con múltiples conjeturas), el único pase hacia adelante del objetivo podría verificar múltiples rutas candidatas en paralelo mediante una máscara de atención de árbol, y elegir la rama aceptada más larga.

EAGLE-1 cambia:
- Entrada del borrador = estado oculto final del objetivo en la posición t, no tokens crudos.
- Arquitectura del borrador = 1 capa de decodificador transformer (no un modelo pequeño separado).
- Salida = árbol de K = 4-8 candidatos por profundidad, profundidad 4-6.

EAGLE-2 (2024) añade topología de árbol dinámica: el árbol se ensancha donde el borrador es incierto y se mantiene estrecho donde está seguro. Eleva `α_effective` sin aumentar el costo de verificación.

EAGLE-3 (Li et al. 2025, "EAGLE-3: Scaling up Inference Acceleration of Large Language Models via Training-Time Test") elimina la dependencia fija de las características de la capa superior y entrena el borrador con una nueva pérdida de "simulación en tiempo de test" — el borrador se entrena sobre salidas que coinciden con la distribución test-time del objetivo en lugar de la distribución de entrenamiento por teacher forcing. La tasa de aceptación sube de 0.75 (EAGLE-2) a 0.82 (EAGLE-3), y los tokens promedio por verificación de 3.0 a 4.5. Estas cifras provienen de una única configuración de referencia. La aceptación depende del par de modelos, del árbol del borrador y del tráfico: Fase 10 · 15 cita 0.88 a 0.92 por token de ruta aceptada en benchmarks de chat, y Fase 17 · 05 planifica con 0.6 a 0.8 en chat general de producción.

### Verificación con Atención de Árbol

Cuando el borrador produce un árbol, el modelo objetivo lo verifica en un único pase hacia adelante usando una **máscara de atención de árbol** — una máscara causal que codifica la topología del árbol en lugar de una línea pura. Cada token atiende solo a sus ancestros en el árbol. El pase de verificación sigue siendo un pase hacia adelante, una multiplicación de matrices; la máscara topológica cuesta solo unas pocas entradas KV extra.

```
        root
       /    \
      a      b
     / \    / \
    c  d   e   f
```

Si `a, b` son candidatos competidores para el primer token y `c, d, e, f` candidatos para el segundo token, las seis posiciones se verifican en un solo pase hacia adelante. La salida es el prefijo más largo a lo largo de cualquier ruta aceptada.

### Cuándo Gana, Cuándo No

**Gana:**
- Chat / completado con texto predecible (código, inglés común, salida estructurada). `α` es alto.
- Escenarios con cómputo de GPU sin usar durante la decodificación (fase limitada por memoria). El borrador en árbol aprovecha los FLOPs disponibles.

**Pierde / sin ganancia:**
- Salidas altamente estocásticas (escritura creativa a temperature alta). `α` cae hacia `1/|vocab|`.
- Servicio por lotes con concurrencia muy alta — el batching ya llena los FLOPs, poco margen para la verificación en árbol.
- Modelos objetivo muy pequeños donde el borrador no es mucho más pequeño.

Los equipos de producción suelen reportar aceleraciones de 2-3× en tiempo de reloj en chat, 3-5× en generación de código y casi cero en escritura creativa.

```figure
speculative-decoding
```

## Constrúyelo

`code/main.py`:

- Una `speculative_decode(target, draft, prompt, K, temperature)` de referencia que implementa la regla de rechazo exacta y verifica que preserva la distribución del objetivo (KL empírico < 0.01 frente al muestreo directo del objetivo).
- Un generador de borradores en árbol estilo EAGLE que construye un árbol de profundidad K con ramificación top-p.
- Un constructor de máscaras de atención de árbol que produce el patrón causal correcto para un verificador.
- Un banco de pruebas de tasa de aceptación que ejecuta ambos sobre un LM diminuto (destila un GPT-2-small desde un objetivo GPT-2-medium).

```python
def speculative_step(p_target, q_draft, K, temperature=1.0):
    """One round of speculative decoding. Returns list of accepted tokens."""
    # 1. Draft K tokens
    draft_tokens = []
    q_dists = []
    state = draft_state_init()
    for _ in range(K):
        probs = softmax(q_draft(state) / temperature)
        t = np.random.choice(len(probs), p=probs)
        draft_tokens.append(t)
        q_dists.append(probs)
        state = draft_step(state, t)

    # 2. Target computes p at every drafted position + 1 extra
    p_probs_all = target_forward_batched(p_target, draft_tokens, temperature)

    # 3. Acepta o rechaza de izquierda a derecha
    accepted = []
    for k, tok in enumerate(draft_tokens):
        r = np.random.uniform()
        if r < p_probs_all[k][tok] / q_dists[k][tok]:
            accepted.append(tok)
        else:
            residual = np.maximum(p_probs_all[k] - q_dists[k], 0)
            residual /= residual.sum()
            accepted.append(np.random.choice(len(residual), p=residual))
            return accepted
    # 4. Si se aceptan los K tokens, muestrea un token adicional del modelo objetivo
    accepted.append(np.random.choice(len(p_probs_all[-1]), p=p_probs_all[-1]))
    return accepted
```

## Úsalo

- **vLLM** y **SGLang** incluyen decodificación especulativa de primera clase. En vLLM, pasa a `--speculative-config` un objeto JSON con `method`, `model` y `num_speculative_tokens`; EAGLE-3 es `"method": "eagle3"`.
- **NVIDIA TensorRT-LLM** soporta árboles Medusa y EAGLE de forma nativa.
- **Modelos borrador de referencia**: `Qwen/Qwen3-0.6B` (borradores para Qwen3-32B), `meta-llama/Llama-3.2-1B-Instruct` (borradores para Llama 3.x 70B).
- **Cabezas Medusa** (Cai et al. 2024, "Medusa: Simple LLM Inference Acceleration Framework with Multiple Decoding Heads"): en lugar de un modelo borrador, añade K cabezas de predicción en paralelo al propio objetivo. Más simple de desplegar, aceptación ligeramente menor que EAGLE.

## Envíalo

Esta lección produce `outputs/skill-speculative-tuning.md` — una skill que perfila la carga de trabajo de un modelo objetivo y elige: modelo borrador, K (longitud del borrador), ancho del árbol, temperature y cuándo volver a la decodificación simple.

## Ejercicios

1. Implementa la regla de rechazo exacta y verifícala empíricamente. Ejecuta 10K muestras vía `speculative_decode` y vía muestreo directo del objetivo; calcula la distancia TV entre las dos distribuciones de salida. Debería ser < 0.01.

2. Calcula la fórmula de aceleración. Dados `α` y `K` fijos, grafica los tokens esperados por pase del objetivo. Encuentra el $K$ óptimo para $\alpha \in \lbrace 0.5, 0.7, 0.9 \rbrace$.

3. Entrena un borrador diminuto. Toma un objetivo GPT-2 de 124M y destila un borrador GPT-2 de 30M sobre 100M tokens con pérdida KL. Mide `α` en texto de validación (held-out). Esperado: 0.6-0.7.

4. Implementa borradores en árbol estilo EAGLE. En lugar de una cadena, haz que el borrador produzca las 3 mejores ramas en cada profundidad. Construye la máscara de atención de árbol. Verifica que el objetivo acepta la rama correcta más larga.

5. Mide los modos de fallo. Ejecuta la decodificación especulativa a temperature=1.5 (alta estocasticidad). Muestra que α colapsa y que el algoritmo es más lento que la decodificación simple debido al overhead del borrador.

## Términos Clave

| Término | Lo que dice la gente | Qué significa realmente |
|------|-----------------|------------------------|
| Modelo objetivo | "El modelo grande" | El modelo lento y de alta calidad del que quieres obtener muestras (distribución p) |
| Modelo borrador | "El especulador" | El predictor pequeño y rápido (distribución q); 5-30x más pequeño |
| K / longitud del borrador | "Look-ahead" | Número de tokens especulados por pase de verificación |
| α / tasa de aceptación | "Tasa de aciertos" | Probabilidad por token de que la propuesta del borrador sea aceptada |
| Regla de rechazo exacta | "El test de aceptación" | La comparación r < p/q que preserva la distribución del objetivo |
| Distribución residual | "El p-q corregido" | (p - q)+ / ||(p - q)+||_1, la distribución de la que muestrear al rechazar |
| Borradores en árbol | "Speculación ramificada" | El borrador produce un árbol de candidatos, verificado en un solo pase con una máscara de atención en árbol |
| Máscara de atención de árbol | "Máscara topológica" | Máscara causal que codifica la topología del árbol de modo que cada nodo atiende solo a sus ancestros |
| Cabezas Medusa | "Cabezas en paralelo" | K cabezas de predicción extra en el propio objetivo; sin modelo borrador separado |
| Reutilización de características de EAGLE | "Borrador por estados ocultos" | La entrada del borrador es el último estado oculto del objetivo, no tokens crudos, reduciendo el borrador |
| Pérdida de simulación en tiempo de test | "Entrenamiento EAGLE-3" | Entrenar el borrador sobre salidas que coinciden con la distribución test-time del objetivo, no con teacher forcing |

## Lecturas Adicionales

- [Leviathan, Kalai, Matias, 2023 — "Fast Inference from Transformers via Speculative Decoding"](https://arxiv.org/abs/2211.17192) — la regla de rechazo exacta y el análisis teórico de la aceleración
- [Chen, Borgeaud, Irving et al., 2023 — "Accelerating Large Language Model Decoding with Speculative Sampling"](https://arxiv.org/abs/2302.01318) — el artículo contemporáneo de muestreo especulativo en DeepMind
- [Cai, Li, Geng, Wang, Wang, Zhu, Dao, 2024 — "Medusa: Simple LLM Inference Acceleration Framework with Multiple Decoding Heads"](https://arxiv.org/abs/2401.10774) — una alternativa de cabezas en paralelo al modelo borrador
- [Li, Wei, Zhang, Zhang, 2024 — "EAGLE: Speculative Sampling Requires Rethinking Feature Uncertainty"](https://arxiv.org/abs/2401.15077) — reutilización de características y borradores en árbol
- [Li et al., 2024 — "EAGLE-2: Faster Inference of Language Models with Dynamic Draft Trees"](https://arxiv.org/abs/2406.16858) — topología de árbol dinámica
- [Li et al., 2025 — "EAGLE-3: Scaling up Inference Acceleration of Large Language Models via Training-Time Test"](https://arxiv.org/abs/2503.01840) — emparejamiento train-time test-time
- [Fu, Haotian, Peng et al., 2024 — "Break the Sequential Dependency of LLM Inference Using Lookahead Decoding"](https://arxiv.org/abs/2402.02057) — decodificación Jacobi/lookahead, una alternativa sin especulador