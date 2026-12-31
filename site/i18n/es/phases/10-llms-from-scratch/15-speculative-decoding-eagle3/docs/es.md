# Decodificación especulativa y EAGLE-3

> La Fase 7 · Lección 16 demostró la matemática: la regla de rechazo de Leviathan preserva exactamente la distribución del verificador. Esta lección es la vista de la pila de entrenamiento de la decodificación especulativa en producción en 2026. EAGLE-3 convirtió el modelo borrador de una aproximación barata en una red pequeña construida a propósito, entrenada sobre los propios estados ocultos del verificador, y luego añadió un bucle de training-time test que alinea sus distribuciones de entrenamiento e inferencia. Resultado: aceleración de extremo a extremo de 3× a 6.5×, tasas de aceptación por token superiores a 0.9 en chat, sin compromiso distribucional. Toda pila de inferencia de producción en 2026 la incluye por defecto.

**Tipo:** Construir
**Lenguajes:** Python (stdlib), Rust
**Prerrequisitos:** Fase 7 · 16 (matemática de la decodificación especulativa), Fase 10 · 12 (optimización de inferencia)
**Tiempo:** ~75 minutos

## Objetivos de aprendizaje

- Enunciar el teorema de Leviathan en una frase y demostrar que el bucle especulativo produce muestras con una distribución idéntica a la del verificador.
- Recorrer la progresión de dos años desde la decodificación especulativa vanilla (Leviathan 2023) pasando por EAGLE, EAGLE-2 y EAGLE-3, y nombrar la limitación exacta que cada paso eliminó.
- Calcular la aceleración esperada a partir de la tasa de aceptación `α` y la relación de costos entre borrador y verificador `c`, y elegir la longitud de borrador óptima `N` para cada régimen.
- Implementar desde cero el bucle especulativo completo: generar el borrador, verificar, muestrear desde la residual en caso de rechazo, revertir la caché KV tras un rechazo y emitir el token bonus en una aceptación total.

## El problema

La decodificación autorregresiva en un modelo de 70B corre a unos 35 tokens por segundo en una H100. La GPU está lejos de saturarse. El ancho de banda de memoria es el techo: cada token carga 70B de pesos desde la HBM, hace un paso de aritmética y produce un float. Las unidades de cómputo permanecen mayormente inactivas.

La decodificación especulativa convierte eso en un problema de rendimiento que sí se puede resolver. Un borrador barato propone `N` tokens en `N` pases hacia adelante pequeños. El verificador se ejecuta una sola vez sobre el prefijo más todos los `N` borradores. Si la distribución del verificador en la posición `i` coincide con la del borrador (en un sentido estadístico que precisaremos), aceptamos; si no, rechazamos y muestreamos una corrección de la distribución residual. Un único pase hacia adelante del modelo grande produce hasta `N+1` tokens aceptados en lugar de uno.

El teorema que importa es el de Leviathan, Kalman y Matias (ICML 2023): la distribución de salida es idéntica a la que habría producido muestrear directamente del verificador. No aproximadamente. Idéntica. Esta es toda la razón por la que la decodificación especulativa es aceptable en producción — es una optimización pura de latencia sin ningún compromiso de calidad.

Lo que la Fase 7 · Lección 16 te dio fue la matemática. Lo que esta lección te da es la pila de entrenamiento. Un buen borrador vale 2× más de aceleración que un borrador barato. EAGLE, EAGLE-2 y EAGLE-3 (Li et al., 2024–2025) convirtieron el "borrador = versión más pequeña del mismo modelo" en una disciplina de ingeniería precisa. Los servidores de inferencia de producción de 2026 usan EAGLE-3 por defecto.

## El concepto

### El invariante: muestreo por rechazo de Leviathan

Sea `p(t)` la distribución del borrador para el siguiente token dado cierto prefijo, y `q(t)` la del verificador. Muestrea un token borrador `d ~ p`. Acéptalo con probabilidad `min(1, q(d) / p(d))`. En caso de rechazo, muestrea desde la distribución residual `(q - p)_+ / ||(q - p)_+||_1`. Las muestras resultantes se distribuyen según `q`. Esto vale sin importar qué tan mala sea `p` — cuanto peor sea, más seguido rechazas, pero la salida sigue siendo exacta.

Apila `N` de estas llamadas una tras otra usando un solo pase hacia adelante del verificador sobre `prefix + d_1 + ... + d_N`. El verificador devuelve `q_1, q_2, ..., q_{N+1}` simultáneamente. Recorre de izquierda a derecha. En el primer rechazo, en la posición `j`, muestrea desde `residual(q_j, p_j)` y detente. En una aceptación total, muestrea un token bonus desde `q_{N+1}`.

### Qué determina la aceleración

Sea `α` la tasa de aceptación esperada por token borrador. Sea `c = cost(draft) / cost(verifier)` la relación de costos. El número esperado de tokens aceptados por pase del verificador es:

```math
\mathbb{E}[\text{aceptados}] = \frac{1 - \alpha^{N+1}}{1 - \alpha}
```

El tiempo de reloj (wall time) total esperado por token aceptado es `(N * c + 1) / E[accepted]`. Minimiza eso respecto a `N` y obtienes el punto óptimo. Para `α = 0.8, c = 0.05`: el valor óptimo de `N` ronda 5–7 y la aceleración es 3.2×. Para `α = 0.95, c = 0.02`: el valor óptimo de `N` ronda 8–10 y la aceleración se acerca a 5×.

La palanca más grande es `α`. Pasar de `α = 0.6` (borrador vanilla) a `α = 0.9` (EAGLE-3) con `N = 5` fijo te lleva de 2.2 tokens aceptados esperados por pase del verificador a 4.1. Casi 2× más de rendimiento con el mismo verificador.

### La progresión de dos años

**Speculativa vanilla (Leviathan, 2023).** El modelo borrador es un LLM más pequeño de la misma familia, entrenado de forma independiente. Fácil de integrar, `α ≈ 0.6`, aceleración de alrededor de 2× en el mejor de los casos.

**EAGLE-1 (Li et al., 2024).** El borrador es un transformer diminuto — típicamente de una o dos capas — que toma como entrada el estado oculto de la última capa del verificador y predice el siguiente token directamente. Como el borrador ve la representación de características del verificador, su distribución está mucho más cerca de la del verificador. `α` sube a 0.7–0.8.

**EAGLE-2 (Li et al., 2024).** Añade un árbol de borradores dinámico: en lugar de proponer una única secuencia de `N` tokens, propone un árbol pequeño de candidatos, puntúa cada uno con el verificador en un solo pase hacia adelante (tree attention) y recorre el camino de mayor probabilidad. La longitud del borrador se vuelve adaptativa por paso. `α` por token del camino aceptado sube por encima de 0.85.

**EAGLE-3 (Li et al., 2025, NeurIPS).** Dos cambios más. Primero, elimina por completo la pérdida de predicción de características — EAGLE-1/2 entrenaba al borrador para igualar los estados ocultos del verificador, lo que limita cuánto pueden ayudar los datos. EAGLE-3 entrena directamente sobre predicción de tokens. Segundo, training-time test (TTT): durante el entrenamiento del borrador, retroalimenta sus propias predicciones anteriores como entradas a lo largo de varios pasos, de la misma forma en que opera durante la inferencia. Esto alinea las distribuciones de entrenamiento y de prueba, y detiene la acumulación de error. Aceleración medida: hasta 6.5× en chat, mejora de rendimiento del 38% a batch 64 en SGLang en H100.

### Rollback de la caché KV

La verificación extiende la caché KV del verificador en `N` entradas en un solo pase. Si el rechazo ocurre en la posición `j`, el contenido de la caché más allá de la posición `j-1` queda incorrecto. Dos implementaciones comunes: escribir en un búfer de trabajo (scratch buffer) y confirmar en la aceptación (vLLM, TensorRT-LLM), o mantener una caché KV física más una longitud lógica y truncar al rechazar. En cualquier caso, el costo del rollback es de bytes por capa por cabeza, insignificante al lado del costo del pase hacia adelante.

Para la búsqueda en árbol de EAGLE-2, el verificador ejecuta la atención con una máscara no causal que respeta la topología del árbol. La ingeniería es delicada, pero el cómputo es una llamada estándar a flash-attention con una máscara personalizada.

### Arquitecturas de borrador en 2026

| Estrategia | Tipo de borrador | `α` | Aceleración | Costo de entrenamiento |
|----------|-----------|-----|---------|---------------|
| Vanilla | LLM pequeño separado | 0.55-0.70 | 1.8-2.3× | Ninguno (reutilizar un modelo pequeño existente) |
| Medusa | Cabezas LM extra sobre el verificador | 0.65-0.75 | 2-3× | ~1B tokens SFT |
| EAGLE-1 | Transformer de 1 capa sobre estados ocultos | 0.70-0.80 | 2.5-3× | ~60B tokens |
| EAGLE-2 | EAGLE-1 + árbol de borradores dinámico | 0.80-0.88 | 3-4× | ~60B tokens |
| EAGLE-3 | Fusión de características multicapa + TTT | 0.88-0.92 | 3.5-6.5× | ~60-200B tokens |
| Lookahead | Sin borrador (iteración de Jacobi) | N/A | 1.3-1.6× | Ninguno |

La columna `α` es la tasa de aceptación por token a lo largo del camino aceptado, en benchmarks de chat, con un borrador entrenado sobre datos de chat equivalentes. Es la banda superior. La Fase 10 · 25 cita 0.82 para EAGLE-3 de una configuración distinta, y la Fase 17 · 05 planea despliegues a producción con 0.6 a 0.8 en chat general. Mide `α` en tu propio tráfico antes de elegir `N`.

En producción en 2026: vLLM y SGLang usan EAGLE-3 por defecto cuando está disponible, y EAGLE-2 en caso contrario. TensorRT-LLM tiene el camino Medusa más rápido para los modelos públicos de Meta y NVIDIA. llama.cpp incluye borrador vanilla para despliegues en CPU.

```figure
l5-spec-decode-eagle
```

## Constrúyelo

Consulta `code/main.py`. Este es el bucle especulativo de Leviathan completo con todas las piezas: borrador de N, pase paralelo del verificador, rechazo por posición, muestreo del residual, token bonus, rollback de la caché KV y verificación empírica de que la distribución de salida coincide con el muestreo directo desde `q`.

### Paso 1: la regla de rechazo

```python
def accept(q_prob, p_prob, u):
    if p_prob <= 0:
        return True
    return u < min(1.0, q_prob / p_prob)
```

### Paso 2: distribución residual

```python
def residual(q, p):
    raw = [max(0.0, qi - pi) for qi, pi in zip(q, p)]
    s = sum(raw)
    if s == 0:
        return list(q)
    return [r / s for r in raw]
```

### Paso 3: un paso especulativo completo

La función `spec_step` genera `N` tokens de borrador desde `p` y luego los verifica todos en una evaluación paralela de `q`. Para cada token borrador aplica la regla de rechazo y, en el primer rechazo, muestrea la corrección desde el residual. Si todo se acepta, emite un token bonus desde `q_{N+1}`.

### Paso 4: contabilidad del rollback de la caché KV

El simulador registra un `kv_length` lógico por worker. Al aceptarse `k` borradores, `kv_length += k`. Ante un rechazo en la posición `j`, la caché ya está escrita más allá de `j`, pero la longitud lógica se fija en `prefix_length + j + 1` — uno más allá del token de corrección. Las lecturas posteriores se truncan a la longitud lógica.

### Paso 5: la comprobación de Leviathan

Ejecuta 50,000 pasos especulativos. Cuenta la distribución empírica de tokens aceptados. Compárala con 50,000 muestras directas de `q`. El estadístico chi-cuadrado debe quedar muy por debajo del valor crítico. El teorema pasa en la práctica.

### Paso 6: aceleración frente a α

Barre la calidad del borrador perturbando `p` alejándolo de `q` con diferentes amplitudes. Mide `α` y luego grafica los tokens esperados por llamada al verificador en función de `α` y `N`. El código imprime una tabla que muestra cómo una calidad de borrador de clase EAGLE-3 (`α ≈ 0.9`) desbloquea 4–5 tokens por llamada al verificador.

## Úsalo

`vllm serve` a nivel de producción con EAGLE-3:

```bash
vllm serve meta-llama/Llama-3.3-70B-Instruct \
  --speculative-config '{
    "model": "yuhuili/EAGLE3-LLaMA3.3-Instruct-70B",
    "num_speculative_tokens": 5,
    "method": "eagle3"
  }'
```

SGLang con EAGLE-3 a batch 64 en H100: aproximadamente 1.38× más de rendimiento que la decodificación vanilla a batch 64, según el artículo de EAGLE-3.

Cuándo recurrir a la decodificación especulativa:

- Cualquier carga de trabajo de chat interactiva donde la latencia p50 importa más que el rendimiento pico.
- Generación de código y salida estructurada (JSON, SQL). `α` está por encima de 0.9 porque la distribución objetivo es altamente predecible.
- Generación larga (miles de tokens). La aceleración amortizada sigue rindiendo.

Cuándo no:

- Modelos muy pequeños (< 3B). El borrador no es mucho más barato que el verificador.
- Despliegues minúsculos en CPU con batch 1. La sobrecarga de memoria del modelo borrador puede no valer la pena.
- Muestreo creativo a temperatura muy alta, donde `α` colapsa.

## Lánzalo

Esta lección produce `outputs/skill-eagle3-tuner.md`. Dada una carga de trabajo de inferencia (modelo, tamaño de batch, latencia objetivo, perfil de tarea), recomienda una estrategia de decodificación especulativa y parámetros de ajuste (familia de borrador, `N`, profundidad de árbol, conmutación consciente de la temperatura).

## Ejercicios

1. Ejecuta `code/main.py`. Confirma que el estadístico chi-cuadrado de la comprobación de la distribución de Leviathan se mantiene por debajo del valor crítico al 95% con 50,000 muestras.

2. Barre `N` de 1 a 10 manteniendo `α` en 0.9 y `c` en 0.04. Grafica los tokens esperados por llamada al verificador y el tiempo de reloj real por token. Encuentra el `N` que minimiza el tiempo de reloj. Explica la forma de la curva.

3. Modifica el código para simular la búsqueda en árbol de EAGLE-2: en cada paso, el borrador propone un árbol de forma `[2, 2, 2]` (ocho caminos candidatos). El verificador se ejecuta una vez, y gana el camino aceptado de mayor probabilidad. Calcula `α` por hoja y el total de tokens por llamada al verificador. Compáralo con la decodificación especulativa en cadena lineal con cómputo equivalente.

4. Implementa un simulador de rollback de caché KV por lotes para dos secuencias concurrentes. La secuencia A tiene todos los borradores aceptados; la secuencia B rechaza en la posición 2. Demuestra que el `kv_length` correcto se actualiza por secuencia y que no se desperdicia trabajo.

5. Lee la Sección 4 del artículo de EAGLE-3 (Training-Time Test). Explica en dos frases por qué el entrenamiento naive del borrador sin TTT sufre sesgo de exposición (exposure bias) y por qué alimentar al borrador con sus propias predicciones durante el entrenamiento lo corrige. Conecta esto con la literatura de scheduled sampling en seq2seq.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|----------------|------------------------|
| Regla de Leviathan | "min(1, q sobre p)" | Aceptación/rechazo de Bernoulli con probabilidad `min(1, q(d)/p(d))`; preserva la distribución del verificador exactamente cuando muestreas del residual en el rechazo |
| Distribución residual | "(q menos p) en positivo, normalizada" | `(q - p)_+` acotada en cero y renormalizada — la distribución correcta de la que muestrear en un rechazo |
| Tasa de aceptación α | "cuántas veces acierta el borrador" | Probabilidad de éxito de Bernoulli esperada por token bajo la regla de rechazo; gobierna toda la matemática de la aceleración |
| EAGLE-1 | "borrador sobre estados ocultos" | Borrador transformer diminuto condicionado al estado oculto de la última capa del verificador (Li et al., 2024) |
| EAGLE-2 | "árbol de borradores dinámico" | EAGLE-1 más un árbol de continuaciones candidatas puntuadas con tree attention en un solo pase del verificador |
| EAGLE-3 | "training-time test" | Elimina la pérdida de predicción de características y entrena sobre predicción directa de tokens, alimentando al borrador con sus propias salidas durante el entrenamiento |
| Training-time test (TTT) | "arreglo del sesgo de exposición" | Ejecutar el borrador de forma autorregresiva durante el entrenamiento para que las distribuciones de entrada de entrenamiento y de prueba coincidan — el análogo directo del scheduled sampling |
| KV rollback | "deshacer los borradores rechazados" | Contabilidad que restablece la caché KV del verificador a la longitud del prefijo aceptado tras un rechazo |
| Token bonus | "el que sale gratis" | Cuando se aceptan todos los `N` borradores, se muestrea uno extra desde `q_{N+1}` sin costo adicional del verificador |
| Tree attention | "verificar muchos candidatos a la vez" | Atención con una máscara no causal que respeta la topología de un árbol de borradores; calcula `q_i` para cada nodo del árbol en un solo pase hacia adelante |

## Lecturas adicionales

- [Leviathan, Kalman, Matias — Fast Inference from Transformers via Speculative Decoding (arXiv:2211.17192, ICML 2023)](https://arxiv.org/abs/2211.17192) — el artículo fundacional y el teorema de equivalencia
- [Chen et al. — Accelerating Large Language Model Decoding with Speculative Sampling (arXiv:2302.01318)](https://arxiv.org/abs/2302.01318) — introducción concurrente e independiente, con una demostración limpia
- [Li et al. — EAGLE: Speculative Sampling Requires Rethinking Feature Uncertainty (arXiv:2401.15077)](https://arxiv.org/abs/2401.15077) — EAGLE-1, el borrador condicionado a estados ocultos
- [Li et al. — EAGLE-2: Faster Inference of Language Models with Dynamic Draft Trees (arXiv:2406.16858)](https://arxiv.org/abs/2406.16858) — búsqueda dinámica en árbol
- [Li et al. — EAGLE-3: Scaling up Inference Acceleration via Training-Time Test (arXiv:2503.01840, NeurIPS 2025)](https://arxiv.org/abs/2503.01840) — el valor por defecto en producción en 2026
- [Cai et al. — Medusa: Multiple Decoding Heads (arXiv:2401.10774)](https://arxiv.org/abs/2401.10774) — enfoque alternativo sin borrador
- [Documentación de decodificación especulativa de vLLM](https://docs.vllm.ai/en/latest/features/spec_decode.html) — referencia canónica de producción con todas las estrategias integradas