# Cómo speculative decoding revisa los drafts

> Esta página explica la propuesta de drafts, la verificación, y la aceptación.

Speculative decoding promete más tokens por cada paso sin cambiar la salida. Al terminar esta sección puedes explicar cómo vLLM cumple esa promesa. También puedes explicar por qué la ganancia se encoge a medida que crece el lote.

## Adivina, luego revisa

Un paso de decode en un lote pequeño lee todos los pesos para producir un token por cada petición. La mayor parte de la GPU está ociosa mientras espera memoria. Speculative decoding usa ese tiempo ocioso.

Un proposer barato adivina los siguientes tokens. El target model luego corre una vez sobre las adivinaciones y calcula su propia distribución en cada posición. Un rejection sampler recorre las adivinaciones en orden. Conserva cada adivinación que la distribución del target model respalda. En el primer rechazo muestrea un token correcto del target y se detiene. Un paso da por lo tanto al menos un token y como máximo el número de adivinaciones más uno.

La revisión es lo que mantiene la salida igual. Con muestreo greedy, una adivinación se queda solo si iguala el token principal del target. Con muestreo random, la regla de rechazo mantiene la distribución de salida igual a la distribución del target.

```figure
id: fig-8-7
kind: sequence
title: un pase de verify
claim: Un pase del target conserva los drafts hasta el primer rechazo y agrega un token, así que una petición real obtuvo unos 1.8 tokens por pase.
caption: La mitad de arriba muestra la regla por posición. La mitad de abajo es una petición real de Qwen3-8B en nuestra L4, atendida por SGLang con EAGLE3, la misma regla que usa vLLM. Los tokens verdes vinieron de pases de verify. De manuals/sglang-101/capture/gpu/out-l4/eagle3-generate.txt.
```

## Los proposers

vLLM 0.31.0 tiene varias clases de proposer, fijadas con `--speculative-config`:

| Método | De dónde vienen las adivinaciones |
|---|---|
| `ngram` | texto anterior en el mismo prompt que coincide con los últimos tokens |
| `suffix` | un árbol de sufijos sobre prompts y respuestas anteriores |
| `eagle`, `eagle3` | una pequeña draft head que lee los hidden states del target model |
| `*_mtp` | cabezales de predicción extra que vienen con algunos modelos, como DeepSeek |
| `draft_model` | un modelo pequeño aparte |

Los métodos n-gram y suffix cuestan casi nada, y ayudan cuando la respuesta copia el prompt, como en ediciones de código. Una draft head como EAGLE3 necesita una head entrenada para tu modelo, y ayuda en texto abierto. Para `Qwen/Qwen3-8B`, existe una head EAGLE3 pública con una capa y un vocabulario de draft de 32,000 tokens.

## Por qué la ganancia baja con la carga

El tiempo ocioso que usa la especulación existe solo mientras el paso lee más memoria de la que calcula. A medida que crece el lote, el paso hace más cómputo por cada byte, y el tiempo ocioso desaparece. Las revisiones de las adivinaciones rechazadas entonces cuestan cómputo real. La documentación de vLLM califica la ganancia de EAGLE como alta con una rate de peticiones baja y más baja con una alta.

El modo dinámico se sigue de esto. Fija el número de adivinaciones desde el tamaño del lote y deja de adivinar para lotes grandes. En 0.31.0, su ejemplo online corre en el model runner anterior.

## Qué vigilar

El engine exporta los tokens propuestos y los aceptados. La acceptance rate y el número medio de tokens por cada paso te dicen si el proposer adivina bien en tu texto. Una acceptance rate alta sin ganancia en el tiempo por token significa que el lote ya está limitado por cómputo.

```takeaways
- Un proposer adivina tokens, y un pase del target model los conserva o los rechaza.
- La regla de rechazo mantiene la distribución de salida igual a la del target.
- La ganancia viene del tiempo GPU ocioso, así que baja a medida que crece el lote.
```

Sources: the vLLM source at v0.31.0 (vllm/config/speculative.py, vllm/v1/spec_decode/, vllm/v1/sample/rejection_sampler.py), vLLM documentation at v0.31.0 (docs/features/speculative_decoding/), the model config of Tengyunw/qwen3_8b_eagle3.
