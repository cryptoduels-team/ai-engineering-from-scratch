# Por qué el modo true on-policy es un contrato

> La concordancia bit-exact necesita los mismos kernels en ambos lados, así que el modo true on-policy funciona solo para los modelos y GPU que lista.

GRPO asume que la probabilidad que el motor dio a un token es la probabilidad que el entrenador computa para él. En cada ejecución correcta de Qwen3-0.6B en nuestro GB10, los dos lados discreparon en promedio por 0.013 a 0.016 por token. Esta página explica de dónde viene esa brecha, y por qué cerrarla requiere un contrato y no una flag.

Al terminar esta sección puedes explicar por qué el modo true on-policy cubre solo algunos modelos y GPU.

## Dos programas computan el mismo modelo

El motor y el entrenador tienen los mismos pesos después de cada actualización. Aún corren programas distintos. El motor está construido para velocidad: agrupa muchas peticiones, elige kernels por tamaño de batch y fusiona operaciones. El entrenador está construido para gradientes: corre un kernel de atención distinto y un orden distinto de operaciones.

La suma de punto flotante da resultados ligeramente distintos en distinto orden. La misma suma larga, sumada en dos órdenes, puede diferir en sus últimos bits. A través de 28 capas y un vocabulario de 151,936 tokens, esos bits se acumulan. Creemos que esta es la brecha que medimos.

Así que la brecha no es un bug en ningún lado. Es el costo de dos programas que cada uno hace bien su trabajo.

## La inferencia determinista arregla la mitad equivocada

La inferencia determinista hace que el motor dé el mismo resultado para una petición, cualquiera sea el batch alrededor. Eso hace que el motor se repita. No hace que el motor compute como el entrenador.

Nuestras ejecuciones muestran esto directamente. Con inferencia determinista activada, dos ejecuciones dieron la misma brecha en el paso 0, a seis decimales, y la brecha se quedó en 0.015. [La sección 4.5](#s-use-deterministic-inference) tiene los números.

```figure
id: fig-8-3
kind: comparison
title: Dos arreglos para dos mitades distintas
claim: La inferencia determinista arregla la mitad del motor, y solo el contrato true on-policy hace que ambas mitades sean la misma.
caption: El entrenador está a la izquierda y el motor a la derecha.
```

## Qué fija el contrato

Para obtener una brecha de exactamente 0, ambos lados deben correr la misma aritmética en el mismo orden. El contrato en Miles lo fija para una familia de modelos:

- El mismo kernel de atención en ambos lados, FlashAttention 3.
- Operaciones que dan el mismo resultado a cualquier tamaño de batch.
- Log probabilidades computadas de la forma en que el motor computa su prefill.
- Un perfil por modelo, porque cada modelo tiene sus propias capas que hacer concordar.

Cada ítem elimina una fuente de ordenamiento distinto. Juntos hacen que los dos programas concuerden bit por bit.

## Por qué se detiene en Hopper y en Qwen3

Cada ítem fijado es un pedazo de código que alguien revisó en hardware específico. FlashAttention 3 está construido para GPU Hopper. Las operaciones batch-invariant y el perfil de modelo fueron revisados para modelos Qwen3 densos. Una GPU nueva o un modelo nuevo necesita sus propios kernels, revisados de la misma forma.

Por eso lo llamamos un contrato y no una configuración. Una configuración le pide al código que intente. Un contrato lista los casos donde el código ha sido probado, y rechaza el resto.

## Nuestra brecha es el piso de nuestra configuración

Nuestra brecha de unos 0.015 es el piso de una configuración. Esa configuración es BF16 en ambos lados, kernels de SGLang en el motor y kernels de FSDP en el entrenador. No es una ley de RL. Otras configuraciones la mueven. Los cambios de abajo vienen de trabajo publicado, y solo revisamos el primero, en pequeña escala:

- **Precisión.** Un estudio de 2025 corrió el entrenador y el motor en FP16 y reportó que la brecha casi desapareció. FP16 conserva más bits de cada número que BF16, así que cada redondeo es más pequeño.
- **Tamaño de tensor parallel.** Un paper de 2025 mostró que un motor dividido entre varias GPU suma en un orden distinto que un entrenador en una GPU. Esa brecha se queda incluso con kernels batch-invariant, así que el tamaño de tensor parallel del motor es una fuente propia.
- **Kernels bitwise.** El mismo paper hizo que un motor vLLM y un entrenador FSDP concuerdaran bit por bit con kernels de orden de árbol fijo. En su prueba con Qwen3-8B, la inferencia tomó 22 a 63 por ciento más tiempo.

Revisamos la afirmación de precisión fuera de Miles, en la segunda GPU de nuestro nodo L4 el 2026-10-23. SGLang 0.5.22 sirvió `Qwen/Qwen3-0.6B` en BF16 o FP16. Muestreó hasta 64 tokens para cada uno de 32 prompts con top-p 1, así que ninguna máscara de sampling aplicó. La comparación cubrió 1,961 tokens muestreados de 32 prompts, porque 3 respuestas terminaron en el end token antes de 64 tokens. Una pasada hacia adelante de Transformers sobre los mismos tokens hizo de entrenador.

```listing
title: brecha absoluta mediana de logprob por token, motor contra entrenador
source: capture/gpu/out-l4/logprob-gap-by-dtype.txt
lang: text
note: La tabla completa. El dtype del motor va primero, luego el dtype del entrenador.
---
engine   trainer   median    p90      mean     max
BF16     BF16      0.0073    0.087    0.027    0.355
BF16     FP16      0.0079    0.053    0.019    0.279
BF16     FP32      0.0076    0.053    0.019    0.280
FP16     BF16      0.0085    0.061    0.021    0.265
FP16     FP16      0.00094   0.010    0.0032   0.033
FP16     FP32      0.0010    0.0068   0.0024   0.023
```

- FP16 en ambos lados redujo la brecha mediana unas 7.8 veces contra BF16 en ambos lados. El peor token cayó de 0.355 a 0.033.
- FP16 en un solo lado no ayudó. La brecha se quedó en 0.0079 y 0.0085.
- Un motor BF16 se quedó en unos 0.0076 incluso contra un entrenador FP32, así que su propio redondeo fija ese piso.

Esto respalda el estudio, con límites. Es un solo modelo 0.6B. Mide una brecha de logprob, no una ejecución de entrenamiento, y no usó la imagen de Miles. La GPU era compartida y no tenía clock lock, lo que no cambia estos valores.

Otros equipos también publican las diferencias que observan cuando todo funciona bien. Usa esas cifras como referencia, no como objetivo:

| Configuración, como se reporta | Brecha por token |
|---|---|
| Qwen3-4B en A100, el framework de RL del equipo de vLLM | unos 0.011 |
| Qwen3-30B-A3B MoE en GB200, el mismo framework | unos 0.018 |
| GLM-4.5-Air en GB200, el mismo framework | 0.02 a 0.03 |
| DeepSeek-V4.1 en BF16 en GB300, con Miles | 0.019 a 0.023 |
| GLM-5.3-Flash en GB300, con Miles y routing replay | 0.0068 a 0.0106, ver [la sección 3.4](#s-train-a-moe-model) |

Nuestra opinión: en una GPU fuera del contrato, decide primero si la brecha importa para tu ejecución. Si importa, la precisión, el tamaño de tensor parallel y los kernels bitwise son las palancas, y cada una cuesta velocidad o trabajo. Si no importa, mide la brecha en el paso 0 y mantenla dentro del rango de tus ejecuciones correctas. Luego elimina la parte que agrega el sampler.

```takeaways
- La brecha viene de dos programas que suman en distinto orden, no de un bug.
- La inferencia determinista hace que el motor se repita, y el modo true on-policy hace que los dos lados concuerden.
- Nuestra brecha de unos 0.015 es el piso de nuestra configuración BF16 y sus kernels, no una ley.
```

Sources: Miles true on-policy contract, model profiles, and documentation at main 08752a12; capture/gpu/summary/miles-gb10-lab.json (runs.e6a-base, runs.e6b-det-triton, runs.e6c-det-flashinfer, runs.e6d-det-triton-repeat); Qwen3-0.6B model configuration; capture/gpu/out-l4/logprob-gap-by-dtype.txt; Defeating the Training-Inference Mismatch via FP16, arXiv 2510.26788; Deterministic Inference across Tensor Parallel Sizes, arXiv 2511.17826; vime announcement, vLLM blog, 2026-06-09; SGLang pull request 42408; Miles GLM-5.3-Flash model documentation.