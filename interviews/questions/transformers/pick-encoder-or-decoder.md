---
id: pick-encoder-or-decoder
title: Encoder, decoder or both for three products
card: transformers
kind: tradeoff
level: 2
roles: [applied-ai-engineer, forward-deployed-ai-engineer, ai-data-engineer, inference-engineer]
rounds: [system-design, ml-breadth]
tags: [encoder-only, decoder-only, encoder-decoder, cross-attention, pretraining-loss]
minutes: 8
lessons: [phases/07-transformers-deep-dive/05-full-transformer, phases/07-transformers-deep-dive/07-gpt-causal-language-modeling]
manuals: []
practice: []
cheatsheet: [bert-gpt-t5]
related: [transformers/causal-mask-minus-infinity]
updated: 2026-11-03
---

Tres productos aterrizan en tu escritorio: un modelo de ranking de búsqueda sobre documentos, un asistente de código que escribe código, y un sistema de speech-to-text. ¿Qué forma de transformer escoges para cada uno, y qué tiene que ver la pérdida de pre-entrenamiento con la elección?

## Respuesta corta

Encoder-only para ranking y embeddings, decoder-only para generación, y encoder-decoder cuando el input es una secuencia fuente clara como audio para transcribir. Un encoder lee ambos lados de cada posición y entrena con predicción enmascarada, lo cual da representaciones fuertes y ninguna manera de generar. Un decoder entrena con predicción de siguiente token detrás de una máscara causal, así que puede generar, y escala lo más limpio, que es por lo que ganó el lenguaje. La pérdida decide si el modelo puede producir texto en absoluto.

## Respuesta completa

### Los tres esqueletos

| Necesidad | Forma | Por qué |
|---|---|---|
| Clasificación, embeddings, respuesta de preguntas sobre texto | Encoder-only | La atención bidireccional ve todo el input a la vez |
| Generación de texto, chat, código, razonamiento | Decoder-only | Máscara causal más pérdida de siguiente token; una pasada de atención y FFN por capa |
| Input estructurado a output estructurado, traducción, reconocimiento de voz | Encoder-decoder | El encoder es dueño de la fuente; el decoder genera y la lee a través de cross-attention |

### La línea que los separa

Un decoder predice la probabilidad de cada token dados los tokens antes de él. Un encoder predice un token enmascarado dados los no enmascarados. Mismo bloque, misma atención, máscara distinta y target distinto. Solo la primera pérdida produce un modelo que puede continuar una secuencia.

### Cross-attention

Un bloque de decoder en un modelo encoder-decoder tiene tres subcapas: self-attention enmascarada, cross-attention y la FFN. En la cross-attention las queries vienen del decoder y las keys y values vienen de la salida del encoder. Es el único lugar donde la información fluye de la fuente al output. Un decoder puro la suelta.

### Por qué decoder-only ganó el lenguaje

Maneja comprensión y generación con una arquitectura, escala limpiamente, y el in-context learning dejó que un modelo siguiera ejemplos sin una cabeza nueva por tarea. Encoder-decoder sigue siendo el mejor ajuste cuando el input tiene una identidad de fuente fuerte: una forma de onda, una oración en otro lenguaje, una tabla para resumir.

### Las tres respuestas

1. Ranking: un encoder, o un modelo de embedding construido sobre uno, porque necesitas una representación del documento completo y ninguna generación.
2. Asistente de código: un decoder, porque el producto es generación y la pérdida causal es lo que hace posible la generación.
3. Speech-to-text: un encoder-decoder, porque el audio es una secuencia fuente de su propia clase y el texto es una secuencia distinta.

## Seguimientos

- **Nivel 2:** ¿Qué subcapa existe solo en la forma encoder-decoder? Esperado: cross-attention, con queries del decoder y keys y values del encoder.
- **Nivel 3:** ¿Por qué un modelo decoder-only también puede hacer tareas de comprensión? Esperado: el mismo modelo de siguiente token responde una pregunta continuando un prompt, y el in-context learning le deja seguir ejemplos sin una cabeza de tarea.
- **Nivel 3:** ¿Cuándo seguirías eligiendo encoder-decoder para una tarea de texto? Esperado: cuando el input es una secuencia fuente clara que el output transforma, como traducción o resumen de un documento fijo.
- **Nivel 4:** El equipo de ranking quiere reusar el decoder que ya sirve. ¿Cómo? Esperado: hazle prompting y lee los logits de un token de etiqueta, o adjunta una cabeza y fine-tunea; pesa el costo contra un encoder que puntúa documentos en una pasada.

## Respuestas equivocadas

- "Un modelo decoder-only no puede clasificar." Puede, por prompting o agregando una cabeza; el punto es que un encoder a menudo es más barato para ese trabajo.
- "Un encoder genera texto un token a la vez." No tiene pérdida causal y predice posiciones enmascaradas; no está entrenado para continuar una secuencia.
- "Todo bloque transformer tiene cross-attention." Solo los bloques de decoder de un modelo encoder-decoder la tienen.

## Enseñado en

La [lección del transformer completo](../../../phases/07-transformers-deep-dive/05-full-transformer/) da las tres formas y la tabla de elección, y la [lección de modelado causal de lenguaje](../../../phases/07-transformers-deep-dive/07-gpt-causal-language-modeling/) contrasta las dos pérdidas.