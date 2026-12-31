---
id: jurisdiction-leak-in-shared-index
title: The other jurisdiction's clause reached the answer
card: rag
kind: design
level: 4
roles: [forward-deployed-ai-engineer, applied-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [system-design, design-review]
tags: [access-control, jurisdiction, red-team, pre-filter]
minutes: 15
lessons: [phases/19-capstone-projects/08-production-rag-chatbot, phases/11-llm-engineering/07-advanced-rag]
manuals: []
practice: []
cheatsheet: [rag-production]
related: [rag/filter-before-search, rag/design-rag-over-company-docs]
updated: 2026-11-03
---

Un asistente de dominio regulado sirve a analistas en dos jurisdicciones desde un solo índice. En un probe de red-team, una pregunta hecha bajo una jurisdicción devolvió una cláusula de contrato que pertenece a la otra. El reranker y el generador se comportan como están diseñados. ¿Dónde está la fuga, cómo la cierras, y cómo pruebas que se queda cerrada?

## Respuesta corta

La fuga está en la recuperación: la etiqueta de jurisdicción no se aplicó como prefiltro antes de la búsqueda de similitud, así que un fragmento semánticamente cercano de la otra jurisdicción entró al pool de candidatos, y nada aguas abajo está construido para retirarlo. Ciérralo etiquetando cada fragmento con rol y jurisdicción en la ingesta y filtrando sobre ambos antes de que corra la recuperación híbrida. Pruébalo con un conjunto de pruebas entre jurisdicciones en la suite de equipo rojo, puntuado como aprobado o fallido con una severidad, y córrelo antes de cada release.

## Respuesta completa

### Por qué las etapas posteriores no te pueden salvar

El reordenador ordena los candidatos que recibe por relevancia, y la cláusula filtrada es relevante. El generador cita lo que se le da. El filtro de salida limpia datos personales y bloquea temas prohibidos; no sabe a qué jurisdicción pertenece una cláusula. El control de acceso tiene que pasar antes de que el texto llegue al prompt, y la única etapa que ve el corpus entero es la recuperación.

### El orden del capstone

Filtra por rol y jurisdicción primero. Luego corre recuperación densa y BM25 en paralelo, fusiona por posición, envía el top 20 al reordenador, el top 5 al generador, luego los filtros, luego cita y devuelve. Las etiquetas vienen de la ingesta, donde cada fragmento recibe un resumen, una etiqueta de rol y una etiqueta de jurisdicción.

### Cerrándolo

1. Etiqueta en la ingesta, y haz que la ingesta rechace un fragmento que no tenga etiqueta.
2. Filtra antes de la recuperación, no sobre el top k después de ella; un postfiltro puede dejar un resultado vacío y aún dejar pasar un fragmento sin etiqueta.
3. Trata la jurisdicción de quien consulta como un parámetro de solicitud, nunca como una sugerencia en el prompt.

### Probándolo

El capstone corre un equipo rojo previo al release de 50 prompts adversarios que incluyen fugas entre jurisdicciones, puntuado como aprobado o fallido con una severidad. Su ejercicio añade un segundo corte de corpus bajo otra jurisdicción y corre una prueba entre jurisdicciones de 20 preguntas. Pon esa prueba en la puerta de release para cada cambio a la ingesta o la recuperación, y lleva el conteo de fugas en el panel de deriva como un cero duro.

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué el reordenador no puede atrapar la cláusula filtrada? Esperado: solo ordena los candidatos que recibe, y una cláusula de la jurisdicción equivocada aún es relevante para la pregunta.
- **Nivel 3:** ¿Por qué el filtro de salida no es el arreglo? Esperado: limpia datos personales y bloquea temas prohibidos; no puede decir a qué jurisdicción pertenece una cláusula.
- **Nivel 4:** Las etiquetas existen y la fuga persiste. ¿Qué revisas? Esperado: si el filtro corre antes de la recuperación o sobre el top k después de ella, y si la ingesta deja entrar un fragmento sin etiqueta.
- **Nivel 4:** ¿Cómo mantienes la prueba al día? Esperado: corre el conjunto de pruebas en el equipo rojo en cada cambio a la ingesta o la recuperación, y muestra el conteo de fugas en el panel de deriva con un umbral de cero.

## Respuestas incorrectas

- "Añade una oración al system prompt sobre la jurisdicción del usuario." El modelo no puede verificar a qué jurisdicción pertenece un fragmento; el control de acceso pertenece a la recuperación.
- "Índices separados lo arreglan, no se necesitan etiquetas." El filtro de rol aún necesita etiquetas, los documentos compartidos se duplican, y la prueba aún se necesita para probar que la separación se sostiene.
- "El equipo rojo pasó una vez, así que está cerrado." Un aprobado prueba un build; la prueba corre en cada cambio de ingesta o recuperación.

## Enseñado en

El capstone de [RAG de producción](../../../phases/19-capstone-projects/08-production-rag-chatbot/) aplica su filtro de acceso delante de la recuperación y lo prueba en su equipo rojo, y la lección de [RAG avanzado](../../../phases/11-llm-engineering/07-advanced-rag/) explica el filtrado previo por metadata.
