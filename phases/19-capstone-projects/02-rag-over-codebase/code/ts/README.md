# Capstone 19/02 — RAG sobre una base de código (TypeScript)

API de búsqueda de código en TypeScript multiarchivo para la tubería de
recuperación híbrida descrita en `../docs/en.md`. Sin conexión, determinista,
corpus de muestra de seis fragmentos, node:http detrás de un gestor de
peticiones de hono.

## Estructura

```text
src/
  index.ts        entry point; boots node:http + self-probe + exits 0
  server.ts       hono routes (/healthz, /query) with zod-validated POST body
  retrieval.ts    runQuery + RRF merge over dense and BM25
  index_store.ts  FNV-1a hash embedder, cosine, field-weighted BM25
  corpus.ts       six-chunk sample (uploader / auth / client / catalog)
  types.ts        Chunk, RankedChunk, QueryResponse, anchor()
tests/
  index_store.test.ts
  retrieval.test.ts
  server.test.ts
```

## Ejecución

```bash
npm install
npm start                # boots api, probes three queries, exits 0
npm start -- --serve     # keep server up; ctrl-c to stop
npm test                 # node --test runner via tsx
npm run typecheck        # tsc --noEmit
```

La ruta no interactiva de `npm start` comprueba que `/healthz` devuelve 200 y que
cada consulta de sondeo devuelve al menos una cita. Rutas:

- `GET /healthz` — devuelve `{ok, corpus}`.
- `GET /query?q=...` — ejecuta una consulta híbrida.
- `POST /query` — JSON `{q, topK?}`, validado con zod (`topK` limitado a 50).
