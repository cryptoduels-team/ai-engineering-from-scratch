---
id: filter-before-search
title: Filter on metadata ahead of the vector search
card: rag
kind: design
level: 2
roles: [applied-ai-engineer, forward-deployed-ai-engineer, ai-data-engineer]
rounds: [system-design, design-review]
tags: [metadata-filtering, access-control, hybrid-search, pre-filter]
minutes: 8
lessons: [phases/11-llm-engineering/07-advanced-rag, phases/19-capstone-projects/08-production-rag-chatbot]
manuals: []
practice: []
cheatsheet: [rag-production]
related: [rag/jurisdiction-leak-in-shared-index, rag/design-rag-over-company-docs]
updated: 2026-11-03
---

Una pregunta pide qué cambió en la política de seguridad el mes pasado. Tu búsqueda vectorial devuelve un documento de seguridad de dos años porque es semánticamente cercano. Diseña el paso de recuperación para que esto no pueda pasar, y di qué más te compra el mismo mecanismo en un despliegue regulado.

## Respuesta corta

Almacena metadata con cada chunk, como la fuente, la fecha de creación, la categoría, el autor y la versión, y filtra sobre ella antes de que corra la búsqueda de similitud. Para esta pregunta el filtro es la categoría de seguridad y los últimos 30 días, así que el documento viejo nunca es candidato. Bajo regulación el mismo pre-filtro lleva etiquetas de rol y tags de jurisdicción, para que un usuario solo recupere los chunks que se le permite ver.

## Respuesta completa

### Pre-filtro, no post-filtro

Un filtro después de que el top k regresa puede dejar nada: si cada slot en el top k se fue a documentos viejos, el correcto nunca tuvo oportunidad. Un filtro aplicado delante de la búsqueda encoge el espacio sobre el que corre la búsqueda de similitud, lo que la lección de RAG avanzado llama crítico para performance a escala, y un documento excluido no puede llenar un slot. Los vector stores lo soportan como metadata pre-filtering.

### Qué almacenar

| Campo | Usado para |
|---|---|
| Documento fuente | citaciones y deduplicación por documento |
| Fecha de creación y versión | ventanas de tiempo y control de documentos stale |
| Categoría | scope, como seguridad o facturación |
| Autor | provenance |
| Etiqueta de rol | quién puede ver el chunk |
| Tag de jurisdicción | a qué scope regulatorio pertenece el chunk |

### El pipeline regulado

El capstone de producción ordena el lado de query como: filtra por rol y jurisdicción primero, luego recuperación dense y BM25 en paralelo, luego rank fusion, luego el top 20 al reranker, luego el top 5 al generador. Las etiquetas se producen en la ingesta, junto a los summaries de chunk, para que nada aguas abajo tenga que adivinarlas.

### Pruébalo

Un control de acceso que no está testeado es una esperanza. El capstone corre un red team pre-release con probes de fuga cross-jurisdicción, y su ejercicio construye un segundo slice de corpus bajo otra jurisdicción y corre un probe cross-jurisdicción de 20 preguntas, scoreado pass o fail.

## Preguntas de seguimiento

- **Nivel 2:** ¿Por qué filtrar antes de la búsqueda y no después? Esperado: el espacio de búsqueda se encoge, lo que ayuda a escala, y un documento excluido nunca puede tomar un slot en el top k.
- **Nivel 2:** ¿Qué campos almacenas con cada chunk? Esperado: fuente, fecha, categoría, autor y versión, más etiquetas de rol y jurisdicción en un entorno regulado.
- **Nivel 3:** ¿Cómo testean que el filtro de rol sostiene? Esperado: un set de probe de preguntas cross-jurisdicción, que el capstone corre como un chequeo de 20 preguntas scoreado pass o fail.
- **Nivel 3:** ¿Dónde se sitúa el filtro respecto al reranker y al generador? Esperado: antes de la recuperación; el capstone filtra, luego corre recuperación híbrida, luego el reranker recibe el top 20 y el generador recibe el top 5.

## Respuestas incorrectas

- "Pon la fecha en el texto de la query para que el embedding la refleje." Un embedding no enforcement una fecha; un documento viejo semánticamente cercano aún scorea alto.
- "Filtra los resultados después de que el top k regresa." Si el top k son todos documentos viejos el filtro deja nada, y el correcto nunca tuvo oportunidad.
- "Dile al modelo que no use documentos de otra jurisdicción." El control de acceso pertenece a la recuperación, antes de que el texto llegue al prompt.

## Enseñado en

La lección de [RAG avanzado](../../../phases/11-llm-engineering/07-advanced-rag/) explica el metadata pre-filtering, y el capstone de [RAG de producción](../../../phases/19-capstone-projects/08-production-rag-chatbot/) aplica los filtros de acceso delante de la recuperación y los probea en el red team.