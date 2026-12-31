# Memoria híbrida: vector + grafo + KV

> La memoria híbrida ejecuta tres almacenes en paralelo — vector para similitud semántica, KV para búsqueda rápida de hechos, grafo para razonamiento sobre relaciones entre entidades — con una capa de puntuación que los fusiona en la recuperación. Es un patrón de producción ampliamente usado para memoria externa; Mem0 (Chhikara et al., 2025) es una implementación de referencia.

**Tipo:** Construir
**Lenguajes:** Python (stdlib), TypeScript
**Prerrequisitos:** Fase 14 · 07 (MemGPT), Fase 14 · 08 (Letta Blocks)
**Tiempo:** ~75 minutos

## Objetivos de aprendizaje

- Explicar por qué un único almacén (solo vector, solo grafo, solo KV) es insuficiente para la memoria de un agente.
- Nombrar los tres almacenes paralelos de Mem0 y para qué optimiza cada uno.
- Describir la puntuación de fusión de Mem0 — relevancia, importancia, recencia — y por qué es una suma ponderada, no una jerarquía.
- Implementar una memoria de tres almacenes juguete en stdlib con un `add()` que escribe en los tres y un `search()` que fusiona los resultados.

## El problema

Cada almacén es adecuado para una sola de las tres clases de consulta:

- **Similitud semántica** — "¿qué discutimos la semana pasada sobre el drift de agentes?" Gana el vector; KV y el grafo fallan.
- **Búsqueda de hechos** — "¿cuál es el número de teléfono del usuario?" Gana KV; el vector es un desperdicio y el grafo, excesivo.
- **Razonamiento sobre relaciones** — "¿qué clientes comparten la misma entidad de facturación?" Gana el grafo; el vector y KV no pueden responder.

Los agentes de producción emiten las tres consultas en una misma sesión. Una memoria de un solo almacén siempre falla en dos de ellas. La contribución de Mem0 es conectar los tres detrás de una única superficie `add`/`search` con una función de puntuación que los fusiona.

## El concepto

### Tres almacenes en paralelo

Mem0 (arXiv:2504.19413, abril de 2025) en `add(text, user_id, metadata)`:

1. Extraer hechos candidatos del texto (un paso dirigido por LLM).
2. Escribir cada hecho en el almacén vectorial (embedding) para búsqueda semántica.
3. Escribir cada hecho en el almacén KV con clave (user_id, fact_type, entity) para búsqueda $O(1)$.
4. Escribir cada hecho en el almacén de grafo (Mem0g) como aristas tipadas para consultas de relaciones.

En `search(query, user_id)`:

1. El almacén vectorial devuelve top-k por coseno de embeddings.
2. El almacén KV devuelve coincidencias directas con clave (user_id, type, entity) derivada de la consulta.
3. El almacén de grafo devuelve el subgrafo alcanzable desde las entidades de la consulta.
4. Una capa de puntuación fusiona los tres.

### Puntuación de fusión

```
score = w_relevance * relevance(q, record)
      + w_importance * importance(record)
      + w_recency * recency(record)
```

- **Relevancia** — coseno vectorial, coincidencia exacta en KV, peso del camino en el grafo.
- **Importancia** — etiquetada al escribir o aprendida (algunos hechos pesan más: nombres, IDs, políticas).
- **Recencia** — decaimiento exponencial del tiempo transcurrido desde la última escritura o lectura.

Los pesos se ajustan por producto. Mayor `w_recency` para agentes de chat; mayor `w_importance` para agentes de cumplimiento; mayor `w_relevance` para agentes de recuperación.

### Mem0g y razonamiento temporal

Mem0g añade un detector de conflictos. Cuando un hecho nuevo contradice una arista existente, la arista existente se marca como inválida pero no se elimina. Las consultas temporales ("¿cuál era la ciudad del usuario en marzo?") recorren el subgrafo válido en ese instante.

Este es el comportamiento de nivel de cumplimiento que generaliza el patrón de invalidación de Letta.

### Cifras de benchmark

El artículo de Mem0 reporta (2025):

- **LoCoMo** (memoria de conversaciones extensas): 91.6
- **LongMemEval** (memoria episódica de largo horizonte): 93.4
- **BEAM 1M** (benchmark de memoria de 1M de tokens): 64.1

Las líneas base de comparación (LLM con contexto completo de 128k, almacén vectorial plano, KV plano) pierden todas por más de 10 puntos. Los benchmarks por sí solos no justifican la elección — la forma operativa sí lo hace — pero los números muestran que el diseño de fusión no es un error de redondeo.

### Taxonomía de alcances

Mem0 divide la memoria por alcance:

- **Memoria de usuario** — persiste entre sesiones, con clave en `user_id`.
- **Memoria de sesión** — persiste dentro de un single hilo.
- **Memoria de agente** — estado por instancia de agente.

Cada escritura elige un alcance. La recuperación puede consultar a través de alcances con pesos por alcance. Mezclar alcances sin criterio es como terminas con incidentes del tipo "el asistente le contó a Alice sobre el proyecto de Bob".

### Dónde falla este patrón

- **Drift de embeddings.** Los resultados vectoriales que parecen correctos en las primeras cien consultas se degradan a medida que el corpus crece. Añade re-embedding periódico de los registros top-N más usados.
- **Proliferación del esquema KV.** `(user_id, type, entity)` parece simple hasta que cada equipo añade su propio `type`. Audita el conjunto de tipos trimestralmente.
- **Explosión del grafo.** Un extractor ruidoso añade 50 aristas por mensaje. Limita las escrituras de grafo por llamada a `add`; descarta las aristas de baja confianza.

```figure
ae-memory-fusion
```

## Constrúyelo

`code/main.py` implementa el patrón de tres almacenes en stdlib:

- `VectorStore` — similitud ingenua por solapamiento de tokens como sustituto de los embeddings.
- `KVStore` — dict con clave `(user_id, fact_type, entity)`.
- `GraphStore` — aristas tipadas (subject, relation, object, valid).
- `Mem0` — fachada de nivel superior con `add()`, `search()`, puntuación de fusión y recuperación consciente de alcances.
- Una traza comentada sobre una conversación multiusuario y multisesión.

Ejecútalo:

```
python3 code/main.py
npx tsx code/main.ts
```

La salida muestra tres rutas de recuperación independientes además del top-k fusionado. Cambia los pesos de puntuación al principio de `main()` y observa cómo cambia el ranking.

## Úsalo

- **Mem0 (Apache 2.0)** — listo para producción. Autohospédalo con Postgres + Qdrant + Neo4j, o usa la nube administrada.
- **Letta** — tres niveles core/recall/archival; trae tus propios backends de vectores y grafos.
- **Zep** — alternativa comercial con KG temporal y extracción de hechos.
- **Desarrollos a medida** — cuando necesitas control exacto sobre el extractor (cumplimiento) o sobre los pesos de fusión (agentes de voz donde la recencia domina).

## Lánzalo

`outputs/skill-hybrid-memory.md` genera un scaffold de memoria de tres almacenes con un puntuador de fusión, la taxonomía de alcances y la invalidación temporal ya integrados.

## Ejercicios

1. Reemplaza la similitud vectorial juguete por un modelo de embeddings real (sentence-transformers, Ollama, embeddings de OpenAI). Mide recall@10 en una conversación larga sintética. ¿Deriva el ranking tras 1000 escrituras?
2. Añade una consulta temporal: `search(query, as_of=timestamp)`. Devuelve solo los registros válidos en ese momento o antes. ¿Qué almacén necesita más trabajo?
3. Implementa un detector de conflictos: si un hecho entrante contradice una arista del grafo, invalida la arista antigua y registra ambas. Pruébalo con "el usuario vive en Berlín" -> "el usuario vive en Lisboa".
4. Amplía el puntuador de fusión para incluir una dimensión `user_feedback` (pulgar arriba en los registros recuperados). ¿Cómo evitas la manipulación (que el agente solo devuelva los registros que ya le gustaban)?
5. Lee la documentación de Mem0 (`docs.mem0.ai`). Adapta el juguete a las llamadas de cliente de `mem0`. Compara la calidad de recuperación en las mismas 20 consultas de prueba.

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|------------------------|------------------------|
| Memoria híbrida | "Vector más grafo más KV" | Tres almacenes escritos en paralelo, fusionados en la recuperación |
| Extracción de hechos | "Ingesta de memoria" | Paso de LLM que divide el texto en tuplas (entity, relation, fact) |
| Puntuación de fusión | "Ranking de relevancia" | Suma ponderada de relevancia, importancia y recencia |
| Alcance | "Namespace de memoria" | user / session / agent — determina quién ve qué |
| Mem0g | "Grafo de memoria" | Aristas tipadas con validez temporal para consultas de relaciones |
| Invalidación temporal | "Borrado suave" | Marcar las aristas contradichas como inválidas; nunca eliminar |
| Drift de embeddings | "Podredumbre de la recuperación" | La calidad vectorial se degrada al crecer el corpus; hacer re-embedding periódicamente |

## Lecturas adicionales

- [Chhikara et al., Mem0 (arXiv:2504.19413)](https://arxiv.org/abs/2504.19413) — el artículo original
- [Documentación de Mem0](https://docs.mem0.ai/platform/overview) — API de producción, SDKs, nube administrada
- [Packer et al., MemGPT (arXiv:2310.08560)](https://arxiv.org/abs/2310.08560) — el predecesor de contexto virtual
- [Letta, blog de Memory Blocks](https://www.letta.com/blog/memory-blocks) — el diseño hermano de tres niveles