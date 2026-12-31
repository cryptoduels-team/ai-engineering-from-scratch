---
id: effective-context-spec-sheet
title: A long context battery for every model upgrade
card: evaluation
kind: design
level: 4
roles: [ai-evaluation-reliability-engineer, applied-ai-engineer, forward-deployed-ai-engineer]
rounds: [system-design, design-review]
tags: [long-context, niah, multi-hop, regression, spec-sheet]
minutes: 12
lessons: [phases/05-nlp-foundations-to-advanced/28-long-context-evaluation]
manuals: []
practice: []
cheatsheet: [llm-evaluation]
related: [evaluation/niah-is-not-enough]
updated: 2026-11-03
---

Tu equipo adoptará un modelo nuevo el próximo trimestre y necesita una evaluación de contexto largo que vuelva a correr en cada upgrade futuro. Diseña la batería para un producto que responde preguntas sobre documentos largos y a veces tiene que combinar hechos de varios lugares: los tests, la grilla de muestreo, las métricas, los cortes y el procedimiento de regresión.

## Respuesta corta

Construye un harness fijo in house con tres partes: una grilla de agujas sobre profundidad y longitud en tus propios documentos, una tarea multi hop de trazado de variables a las mismas longitudes, y un slice de preguntas reales sobre documentos largos. Muestrea cinco profundidades en cada longitud y registra tasas de pase, tiempo de primer token y costo por consulta. Publica dos cortes, la longitud efectiva de recuperación al 90 por ciento de pase y la longitud efectiva de razonamiento al 70 por ciento, y re-corre el mismo harness en cada upgrade.

## Respuesta completa

### Los tests

1. **Aguja de dominio.** Planta un hecho de tu dominio en relleno construido con tus documentos en una proporción de profundidad y una longitud total elegidas. Usa agujas que no compartan palabras con el relleno, para que la recuperación necesite un paso de razonamiento en vez de match de palabras clave.
2. **Multi aguja.** Planta tres hechos a distintas profundidades y pide los tres. El éxito con una aguja sola no predice esto.
3. **Trazado de variables.** Planta una cadena como un primer valor, un segundo definido desde el primero y un tercero definido desde el segundo, y pide el último. Este es el test que falla primero, y es el que hace tu producto cuando combina hechos.
4. **Preguntas reales.** Un subconjunto fijo de tus documentos largos con respuestas, calificadas por categoría.

### La grilla

Profundidades 0, 0.25, 0.5, 0.75 y 1.0 en cada longitud, porque los modelos atienden menos el medio. Longitudes 1k, 4k, 16k, 64k y tu objetivo. Grafica la tasa de pase como un heatmap por tipo de tarea.

### Las métricas

Tasa de pase de recuperación, tasa de pase de razonamiento, tiempo de primer token y costo por consulta en cada longitud. Un prompt de un millón de tokens puede tardar 30 a 120 segundos en prefildearse, así que el presupuesto de longitud del producto viene de la latencia tanto como de la precisión.

### Los cortes

La longitud efectiva de recuperación es la longitud más larga donde la grilla de agujas pasa al 90 por ciento. La longitud efectiva de razonamiento es la longitud más larga donde el trazado pasa al 70 por ciento. Espera que la segunda sea el 25 a 50 por ciento de la ventana anunciada, y pon ambas en la spec sheet.

### La regla de regresión

Mantén el harness fijo y versionéalo. Correrlo en cada modelo candidato y publica las deltas por tipo de tarea. Rechaza la model card como evidencia, rechaza los scores autorreportados del proveedor, y rechaza un resultado solo de aguja para un workload multi hop.

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué un harness fijo en vez del benchmark público más nuevo cada vez? Esperado: una regresión necesita el mismo test en ambos modelos; un benchmark que cambia confunde el cambio de modelo con el cambio de test.
- **Nivel 3:** El modelo nuevo pasa la grilla de agujas en la longitud objetivo pero falla el trazado en una cuarta parte de ella. ¿Qué lanzas? Esperado: la longitud efectiva de razonamiento como límite del producto; trocea o recupera más allá de ella y dilo en la spec sheet.
- **Nivel 4:** El prefill en la longitud objetivo toma dos minutos. ¿Cambia el diseño? Esperado: sí; el presupuesto de longitud es lo que el producto puede pagar en latencia y costo, no lo que el modelo puede leer.

## Respuestas equivocadas

- "Corre el test de aguja en la longitud anunciada y termina." La aguja sola no dice nada sobre multi hop; la lección la rechaza para cualquier workload multi hop.
- "Usa los scores de contexto largo publicados por el proveedor." Son autorreportados; re-córrelos de forma independiente sobre tu caso de uso.
- "Testea la profundidad media en una longitud." Los modelos atienden menos el medio y se degradan con la longitud; un punto esconde ambos efectos.

## Enseñado en

La [lección de evaluación de contexto largo](../../../phases/05-nlp-foundations-to-advanced/28-long-context-evaluation/) da la batería, la grilla de muestreo, los dos cortes y la regla de regresión.