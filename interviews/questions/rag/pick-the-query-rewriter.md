---
id: pick-the-query-rewriter
title: Which query rewriter fits a two-topic question
card: rag
kind: tradeoff
level: 2
roles: [applied-ai-engineer, forward-deployed-ai-engineer]
rounds: [ml-depth, system-design]
tags: [query-rewriting, hyde, multi-query, decomposition]
minutes: 9
lessons: [phases/19-capstone-projects/67-query-rewriting-hyde, phases/11-llm-engineering/07-advanced-rag]
manuals: []
practice: []
cheatsheet: [rag-production]
related: [rag/hyde-invents-a-symbol]
updated: 2026-11-03
---

Tu pipeline ofrece tres query rewriters: escribir una respuesta hipotética y buscar con ella, escribir varias paráfrasis y unirlas, o descomponerla en sub-preguntas y unirlas. Un usuario pregunta "¿qué hace nuestro equipo cuando los uploads fallan y el presupuesto se agotó?" ¿Qué rewriter calza, y cuándo sería la elección correcta cada uno de los otros dos?

## Respuesta corta

Divídela, porque la pregunta une dos temas con una conjunción, una falla de carga y un presupuesto agotado, y ningún fragmento solo sostiene ambos. La respuesta hipotética encaja con una pregunta cargada de jerga cuyas palabras no coinciden con el vocabulario del corpus. Las paráfrasis encajan con una pregunta corta que podría hacerse de muchas maneras igualmente buenas.

## Respuesta completa

### Los tres, lado a lado

| Reescritor | Qué hace | Gana cuando | Pierde cuando |
|---|---|---|---|
| Respuesta hipotética | el modelo escribe un pasaje en la voz del corpus; su embedding reemplaza el vector de la consulta | la consulta y el corpus usan palabras distintas | el modelo inventa un identificador que no está en el índice |
| Paráfrasis | el modelo escribe N reescrituras; recupera cada una; une las listas por fusión de posiciones | cualquiera de varias formulaciones la habría preguntado mejor | las reescrituras convergen todas, así que la unión iguala a una recuperación |
| Subpreguntas | el modelo parte la pregunta; recupera cada parte; une | la pregunta tiene conjunciones o dos temas no relacionados | la pregunta es atómica y se parte igual |

### Los costos

Cada reescritor añade una llamada de modelo antes de la recuperación, y la lección de RAG avanzado pone la respuesta hipotética en 500 a 2000 ms extra. Las recuperaciones después de la llamada corren en paralelo, así que la llamada de modelo es el piso. Cachéa la salida del reescritor por un hash de la consulta, porque muchas consultas se repiten.

### Guardas

- Limita el hipotético a dos o tres oraciones; los más largos reúnen ruido, los más cortos pierden la señal léxica.
- Añade una instrucción explícita de diversidad al prompt de paráfrasis, y descarta los casi duplicados por solapamiento de Jaccard.
- Revisa que las subpreguntas sean distintas antes de la expansión, para que una pregunta atómica regrese sin cambio.

### Escogiendo por consulta

La lección end-to-end escoge una estrategia desde heurísticas sobre longitud de consulta, conjunciones y proporción de jerga. La otra opción es correr los tres en paralelo y fusionar los tres conjuntos de resultados; el costo es tres llamadas de modelo y una fusión.

## Preguntas de seguimiento

- **Nivel 2:** ¿Cuánto cuesta un reescritor en latencia? Esperado: una llamada de modelo antes de la recuperación, 500 a 2000 ms para una respuesta hipotética en la lección de RAG avanzado, con las recuperaciones después en paralelo.
- **Nivel 2:** Las paráfrasis vuelven casi idénticas. ¿Qué pasa y qué cambias? Esperado: la lista unida iguala a una recuperación; añade una instrucción de diversidad y descarta los casi duplicados por solapamiento de Jaccard.
- **Nivel 3:** El divisor convierte una pregunta atómica en tres partes. ¿Cuál es el daño y la guarda? Esperado: el mismo documento vuelve tres veces a una posición más baja y la unión es peor; comprueba que las partes sean distintas antes de la expansión.
- **Nivel 3:** ¿Cómo escoge el sistema end-to-end sin un humano? Esperado: heurísticas sobre longitud, conjunciones y proporción de jerga, o corre los tres y fusiona.

## Respuestas incorrectas

- "Escribe siempre la respuesta hipotética, es la más fuerte." Tiende un puente sobre una brecha de vocabulario y no hace nada para una pregunta de dos temas; un identificador inventado también puede dañar el lado léxico.
- "Un reescritor arregla un recuperador débil." Solo mueve la consulta más cerca de la voz del corpus; un troceador que cortó la respuesta aún pierde.
- "Parte cada consulta en subpreguntas." Las preguntas atómicas se sobre-parten y vuelven peor que la original.

## Enseñado en

La lección de [query rewriting](../../../phases/19-capstone-projects/67-query-rewriting-hyde/) construye los tres reescritores y sus modos de falla, y la lección de [RAG avanzado](../../../phases/11-llm-engineering/07-advanced-rag/) da el costo de latencia.