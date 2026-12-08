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

La fuga está en la recuperación: el tag de jurisdicción no se aplicó como pre-filtro antes de la búsqueda de similitud, así que un chunk semánticamente cercano de la otra jurisdicción entró al pool de candidatos, y nada aguas abajo está construido para removerlo. Ciérralo etiquetando cada chunk con rol y jurisdicción en la ingesta y filtrando sobre ambos antes de que corra la recuperación híbrida. Pruébalo con un set de probe cross-jurisdicción en el suite de red-team, scoreado pass o fail con una severidad, y córrelo antes de cada release.

## Respuesta completa

### Por qué las etapas downstream no te pueden salvar

El reranker ordena los candidatos que recibe por relevancia, y la cláusula fugada es relevante. El generador cita lo que se le da. El guard de output limpia datos personales y bloquea temas prohibidos; no sabe a qué jurisdicción pertenece una cláusula. El control de acceso tiene que pasar antes de que el texto llegue al prompt, y la única etapa que ve el corpus entero es la recuperación.

### El orden del capstone

Filtra por rol y jurisdicción primero. Luego corre recuperación dense y BM25 en paralelo, fusiona por rank, envía el top 20 al reranker, el top 5 al generador, luego los guards, luego cita y devuelve. Los tags vienen de la ingesta, donde cada chunk recibe un summary, una etiqueta de rol y un tag de jurisdicción.

### Cerrándolo

1. Etiqueta en la ingesta, y haz que la ingesta rechace un chunk que no tenga tag.
2. Filtra antes de la recuperación, no sobre el top k después de ella; un post-filtro puede dejar un resultado vacío y aún dejar pasar un chunk sin tag.
3. Trata la jurisdicción del caller como un parámetro de request, nunca como un hint en el prompt.

### Probándolo

El capstone corre un red team pre-release de 50 prompts adversarios que incluyen fugas cross-jurisdicción, scoreado pass o fail con una severidad. Su ejercicio añade un segundo slice de corpus bajo otra jurisdicción y corre un probe cross-jurisdicción de 20 preguntas. Pon ese probe en la release gate para cada cambio a la ingesta o la recuperación, y lleva el conteo de fugas en el dashboard de drift como un cero duro.

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué el reranker no puede atrapar la cláusula fugada? Esperado: solo ordena los candidatos que recibe, y una cláusula de la jurisdicción equivocada aún es relevante para la pregunta.
- **Nivel 3:** ¿Por qué el guard de output no es el arreglo? Esperado: limpia datos personales y bloquea temas prohibidos; no puede decir a qué jurisdicción pertenece una cláusula.
- **Nivel 4:** Los tags existen y la fuga persiste. ¿Qué revisas? Esperado: si el filtro corre antes de la recuperación o sobre el top k después de ella, y si la ingesta deja entrar un chunk sin tag.
- **Nivel 4:** ¿Cómo mantienes la prueba al día? Esperado: corre el set de probe en el red team en cada cambio a la ingesta o la recuperación, y muestra el conteo de fugas en el dashboard de drift con un umbral de cero.

## Respuestas incorrectas

- "Añade una oración al system prompt sobre la jurisdicción del usuario." El modelo no puede verificar a qué jurisdicción pertenece un chunk; el control de acceso pertenece a la recuperación.
- "Índices separados lo arreglan, no se necesitan tags." El filtro de rol aún necesita labels, los documentos compartidos se duplican, y el probe aún se necesita para probar que el split sostiene.
- "El red team pasó una vez, así que está cerrado." Un pass prueba un build; el probe corre en cada cambio de ingesta o recuperación.

## Enseñado en

El capstone de [RAG de producción](../../../phases/19-capstone-projects/08-production-rag-chatbot/) aplica su filtro de acceso delante de la recuperación y lo probea en su red team, y la lección de [RAG avanzado](../../../phases/11-llm-engineering/07-advanced-rag/) explica el metadata pre-filtering.