# Capstone 08 - Chatbot RAG de producción (TypeScript)

Esqueleto de interfaz de chat que transmite una respuesta anclada en citas
mediante Server-Sent Events. Se combina con la tubería de Python en `../main.py`.
El estado de la conversación vive en un Map en proceso indexado por `sessionId`,
así que el mismo identificador de sesión puede sostener diálogos multiturno.

## Estructura

```text
ts/
  package.json
  tsconfig.json
  src/
    index.ts        # entrypoint, demo + HTTP server
    server.ts      # hono app, /, /chat/stream (SSE), /sessions, /health
    session.ts     # SessionStore (Map<sessionId, Session>)
    stream.ts      # SSE frame encoder + parser + mock retrieval + tokenizer
    types.ts        # Session, Turn, Citation, KbEntry, SseEvent
  tests/
    session.test.ts
    stream.test.ts
    server.test.ts
```

## Ejecución

```bash
npm install
npm run typecheck
npm test
npm start          # one self-check pass, exits 0
npm run serve      # interactive HTTP server on 127.0.0.1:<port>
```

El servidor interactivo elige un puerto libre cuando `PORT` no está definido,
monta el cliente HTML de chat en `/` y transmite mediante
`GET /chat/stream?sessionId=...&q=...`. El cliente de demostración usa
`EventSource` y escucha los eventos `session`, `citations`, `token` y `done`.

## Pruebas

Ejecutor `node --test` mediante tsx. Cobertura:

- SessionStore: crear, buscar, añadir, listar, sin operación cuando falta el id.
- Viaje de ida y vuelta del codificador y analizador SSE; refuerzo de la
  recuperación por etiqueta de jurisdicción; reserva del tokenizador y cola
  «See also».
- Servidor: `/`, `/health`, ruta feliz de `/chat/stream` (sesión + citas + token
  + done), 400 cuando falta `q`, persistencia de sesión multiturno, listado de
  `/sessions`.
