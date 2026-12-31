---
name: skill-hybrid-memory
description: Genera un sistema de memoria de tres almacenes con forma de Mem0 (vector + KV + grafo) con puntuador de fusión, taxonomía de alcances e invalidación temporal.
---

Dado un runtime objetivo, un backend vectorial (Qdrant, pgvector, Chroma, sqlite-vec), un backend KV (Postgres, Redis, dict) y un backend de grafo (Neo4j, aristas en memoria), produce un sistema de memoria fusionado.
