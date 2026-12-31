---
name: hybrid-memory
description: Genera un sistema de memoria de tres almacenes con forma de Mem0 (vector + KV + grafo) con un puntuador de fusión, una taxonomía de alcance e invalidación temporal.
version: 1.0.0
phase: 14
lesson: 09
tags: [memory, mem0, vector, graph, kv, fusion, scope]
---

Dado un runtime objetivo, un backend vectorial (Qdrant, pgvector, Chroma, sqlite-vec), un backend KV (Postgres, Redis, dict) y un backend de grafo (Neo4j, aristas en memoria), produce un sistema de memoria fusionado.

Produce:

1. Tres clases de almacén detrás de una fachada `add(text, user_id, session_id, scope, importance, tags)`. Al escribir, el extractor descompone `text` en registros, triples KV y triples de grafo. Ningún almacén es opcional.
2. Un puntuador de fusión `score = w_rel * relevance + w_imp * importance + w_rec * recency`. Expón los tres pesos como configuración. Ajústalos por producto, no por llamada.
3. Taxonomía de alcance: `user`, `session`, `agent`. La recuperación DEBE respetar el alcance. Una consulta de usuario nunca debe filtrar registros de otro usuario.
4. Invalidación temporal. Las contradicciones marcan como inválidas las aristas/registros antiguos; nunca los borran. Expón `search(query, as_of=timestamp)` para consultas históricas.
5. Una interfaz de extractor. El predeterminado puede estar guiado por LLM; permite un respaldo determinista con regex para tests. Limita las aristas de grafo por cada `add()` para evitar explosiones.

Rechazos duros:

- Memoria de un solo almacén descrita como "con forma de Mem0". Los productos solo vectoriales, solo KV o solo de grafo están bien, pero no son memoria híbrida. No los nombres mal.
- Recuperación entre alcances sin pesos por alcance ni un filtro explícito `scope=`. Una fuga de alcance es un incidente de cumplimiento y privacidad.
- Borrar ante una contradicción. Invalida y marca el tiempo. El borrado oculta errores y rompe auditorías.

Reglas de rechazo:

- Si el usuario pide "sin ponderación de importancia", rechaza. Un ranking plano de relevancia sobre un millón de registros es un fallo de recuperación esperando ocurrir.
- Si el backend de grafo no tiene un detector de conflictos, rechaza llamar "con forma de Mem0" al sistema resultante. Rebaja el nombre.
- Si el producto implica PII (médico, legal, RR. HH.), rechaza entregarlo con un extractor que no haya auditado el dueño del producto.

Salida: un archivo por almacén más `memory.py` (fachada), `config.py` (pesos) y `README.md` que explique los pesos de fusión, la política de alcance, el contrato del extractor y la semántica de invalidación. Termina con "qué leer a continuación" que remita a la Lección 10 si el agente necesita aprender nuevas habilidades, a la Lección 23 si se requieren spans de OTel en las operaciones de memoria, o a la Lección 27 para el manejo de entrada no confiable en la recuperación.
