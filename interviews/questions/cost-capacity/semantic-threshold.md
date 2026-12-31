---
id: semantic-threshold
title: A lower cache threshold hits more and answers wrong
card: cost-capacity
kind: tradeoff
level: 2
roles: [applied-ai-engineer, forward-deployed-ai-engineer, ai-data-engineer]
rounds: [system-design, ml-breadth]
tags: [semantic-cache, similarity-threshold, hit-rate, correctness]
minutes: 8
lessons: [phases/17-infrastructure-and-production/14-prompt-semantic-caching, phases/11-llm-engineering/11-caching-cost]
manuals: []
practice: []
cheatsheet: [llm-cost-caching]
related: [cost-capacity/two-cache-layers, cost-capacity/cache-break-even]
updated: 2026-11-03
---

Tu cache semántica sirve el 20 por ciento de las solicitudes con un umbral de similitud de 0.95. Un compañero lo bajó a 0.85 en staging. La tasa de hits subió al 50 por ciento, y unas cuantas respuestas almacenadas en caché no encajaban con la pregunta hecha. ¿Qué umbral lanzas, y cómo lo decides?

## Respuesta corta

Lanza el umbral cuyos hits incorrectos puedes costear, y mide eso en vez de adivinar. Una respuesta almacenada en caché incorrecta es una falla de corrección que ve el usuario, mientras que un miss cuesta una llamada a modelo. Mantén el umbral estricto en la ruta general, y bájalo solo donde las respuestas son intercambiables o donde un disclaimer es aceptable. La cifra de precisión de un proveedor describe con qué frecuencia un hit fue apropiado, no con qué frecuencia tu tráfico tiene hits, así que etiqueta pares de tu propio tráfico en ambos umbrales.

## Respuesta completa

### Dos números que se confunden

La tasa de hits es la porción de solicitudes servidas desde la caché. La precisión de un hit es si la respuesta almacenada encaja con la pregunta nueva. La lección advierte que la afirmación de precisión de un proveedor describe la corrección del match, y que las tasas de hits de producción son telemetría de la comunidad que va de cerca del 10 por ciento en chat abierto a cerca del 70 por ciento en soporte estructurado.

### El costo de cada error

Un miss cuesta una llamada a modelo, que conoces al centavo. Un hit incorrecto cuesta una respuesta incorrecta frente a un usuario, un ticket de soporte y algo de confianza, y solo el producto puede precio. Los dos umbrales intercambian uno por el otro.

### Decide con pares etiquetados

Muestrea pares de una pregunta nueva y la respuesta almacenada en caché que recibiría en cada umbral. Etiqueta cada par como que encaja o no. En 0.85 y en 0.95 tienes entonces una tasa de hits y una precisión de hits. El ahorro esperado es la tasa de hits por el costo de una llamada. El daño esperado es la tasa de hits incorrectos por el costo de una respuesta incorrecta. Lanza el umbral donde el segundo número sea aceptable para el dueño del producto.

### Un esquema de dos tiers

El ejercicio de la lección de caching anterior usa dos umbrales: los hits a 0.98 retornan de inmediato, y los hits a 0.90 retornan con un disclaimer de que la respuesta viene de una pregunta anterior similar. Registra el tier que sirvió cada hit, y compara la satisfacción por tier. Esto mantiene estricta la ruta estricta y aun así toma las victorias baratas.

### Por qué algunos workloads no pueden bajar

Las preguntas de código tienen hits de 20 a 30 por ciento como mejor caso, porque un cambio pequeño en una pregunta de código cambia la respuesta correcta. El texto casi duplicado no es intención casi duplicada allí. Los agents de voz sobre un conjunto fijo de prompts llegan a 50 a 80 por ciento, porque las preguntas realmente se repiten.

### Las comprobaciones alrededor del umbral

Corre primero la caché de exact-match, porque una repetición idéntica byte a byte no necesita embedding. Fija una vida útil para que las respuestas viejas expiren. El costo del embedding es pequeño, la lección cita un precio de 0.02 dólares por millón de tokens para un modelo de embedding pequeño, así que el umbral es la palanca, no la factura del embedding.

## Preguntas de seguimiento

- **Nivel 2:** ¿Por qué el número de precisión en el folleto de un proveedor no es tu tasa de hits? Esperado: la precisión dice con qué frecuencia un hit devuelto fue apropiado. La tasa de hits dice con qué frecuencia hubo hit en absoluto, y depende de tu tráfico.
- **Nivel 2:** ¿Qué cuesta un miss, y qué cuesta un hit incorrecto? Esperado: un miss cuesta una llamada a modelo. Un hit incorrecto cuesta una respuesta incorrecta frente a un usuario, que el producto tiene que precio.
- **Nivel 3:** ¿Cómo bajas el umbral sin bajar la corrección de la ruta estricta? Esperado: un esquema de dos tiers, con matches estrictos servidos tal cual y matches medios servidos con un disclaimer, y el tier registrado para que se pueda comparar la satisfacción.
- **Nivel 3:** ¿Por qué las preguntas de código tienen tan pocos hits? Esperado: una variante pequeña en una pregunta de código cambia la respuesta correcta, así que texto similar no es intención similar.

## Respuestas equivocadas

- "Baja el umbral, los ahorros son más grandes." Un hit incorrecto es una falla de corrección que ve el usuario. Su costo no es una llamada a modelo.
- "Sube el umbral hasta que ningún hit esté nunca mal." La tasa de hits entonces se acerca a la tasa de exact-match, y la caché deja de pagarse a sí misma.
- "Usa el número de precisión del proveedor como tasa de hits." La cifra describe la corrección del match, no con qué frecuencia tu tráfico tiene hits.

## Enseñado en

La [lección de economía del caching](../../../phases/17-infrastructure-and-production/14-prompt-semantic-caching/) separa la precisión del match de la tasa de hits y plantea la decisión del umbral, y la [lección de caching y costo](../../../phases/11-llm-engineering/11-caching-cost/) construye los umbrales de dos tiers.