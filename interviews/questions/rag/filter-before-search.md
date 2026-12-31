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

Almacena metadata con cada fragmento, como la fuente, la fecha de creación, la categoría, el autor y la versión, y filtra sobre ella antes de que corra la búsqueda de similitud. Para esta pregunta el filtro es la categoría de seguridad y los últimos 30 días, así que el documento viejo nunca es candidato. Bajo regulación el mismo prefiltro lleva etiquetas de rol y etiquetas de jurisdicción, para que un usuario solo recupere los fragmentos que se le permite ver.

## Respuesta completa

### Prefiltro, no postfiltro

Un filtro después de que regresa el top k puede dejar nada: si cada lugar del top k se fue a documentos viejos, el correcto nunca tuvo oportunidad. Un filtro aplicado delante de la búsqueda encoge el espacio sobre el que corre la búsqueda de similitud, lo que la lección de RAG avanzado llama crítico para el rendimiento a escala, y un documento excluido no puede llenar un lugar. Los almacenes vectoriales lo soportan como filtrado previo por metadata.

### Qué almacenar

| Campo | Usado para |
|---|---|
| Documento fuente | citaciones y deduplicación por documento |
| Fecha de creación y versión | ventanas de tiempo y control de documentos desactualizados |
| Categoría | alcance, como seguridad o facturación |
| Autor | procedencia |
| Etiqueta de rol | quién puede ver el fragmento |
| Etiqueta de jurisdicción | a qué alcance regulatorio pertenece el fragmento |

### El pipeline regulado

El capstone de producción ordena el lado de consulta como: filtra por rol y jurisdicción primero, luego recuperación densa y BM25 en paralelo, luego fusión por posición, luego el top 20 al reordenador, luego el top 5 al generador. Las etiquetas se producen en la ingesta, junto a los resúmenes de fragmento, para que nada aguas abajo tenga que adivinarlas.

### Pruébalo

Un control de acceso que no está probado es una esperanza. El capstone corre un equipo rojo previo al release con pruebas de fuga entre jurisdicciones, y su ejercicio construye un segundo corte de corpus bajo otra jurisdicción y corre una prueba entre jurisdicciones de 20 preguntas, puntuada como aprobado o fallido.

## Preguntas de seguimiento

- **Nivel 2:** ¿Por qué filtrar antes de la búsqueda y no después? Esperado: el espacio de búsqueda se encoge, lo que ayuda a escala, y un documento excluido nunca puede tomar un lugar en el top k.
- **Nivel 2:** ¿Qué campos almacenas con cada fragmento? Esperado: fuente, fecha, categoría, autor y versión, más etiquetas de rol y jurisdicción en un entorno regulado.
- **Nivel 3:** ¿Cómo prueban que el filtro de rol se sostiene? Esperado: un conjunto de pruebas de preguntas entre jurisdicciones, que el capstone corre como una comprobación de 20 preguntas puntuada como aprobado o fallido.
- **Nivel 3:** ¿Dónde se sitúa el filtro respecto al reordenador y al generador? Esperado: antes de la recuperación; el capstone filtra, luego corre recuperación híbrida, luego el reordenador recibe el top 20 y el generador recibe el top 5.

## Respuestas incorrectas

- "Pon la fecha en el texto de la consulta para que el embedding la refleje." Un embedding no hace cumplir una fecha; un documento viejo semánticamente cercano aún puntúa alto.
- "Filtra los resultados después de que regresa el top k." Si el top k son todos documentos viejos, el filtro no deja nada, y el correcto nunca tuvo oportunidad.
- "Dile al modelo que no use documentos de otra jurisdicción." El control de acceso pertenece a la recuperación, antes de que el texto llegue al prompt.

## Enseñado en

La lección de [RAG avanzado](../../../phases/11-llm-engineering/07-advanced-rag/) da el filtrado previo por metadata, y el capstone de [RAG de producción](../../../phases/19-capstone-projects/08-production-rag-chatbot/) ordena el pipeline regulado y su equipo rojo.
