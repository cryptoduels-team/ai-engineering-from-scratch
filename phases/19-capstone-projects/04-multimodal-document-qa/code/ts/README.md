# Capstone 04 - QA de documentos multimodal (TypeScript)

Esqueleto de visor que devuelve la URL de la imagen de una página más una lista
JSON de cajas delimitadoras citadas para un documento. La respuesta HTML incluye
un pequeño script de superposición sobre canvas que dibuja las regiones citadas
encima de la imagen de la página. Se combina con la tubería de Python en
`../main.py`.

## Estructura

```text
ts/
  package.json
  tsconfig.json
  src/
    index.ts        # entrypoint, demo + HTTP server
    server.ts       # hono app, /health, /, /document/:id
    fixtures.ts     # 10-K table + Nature figure fixtures
    render.ts       # HTML index + per-document overlay renderer
    types.ts        # DocumentFixture, EvidenceRegion, BoundingBox
  tests/
    fixtures.test.ts
    render.test.ts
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

El servidor interactivo elige un puerto libre cuando `PORT` no está definido e
imprime en stdout la URL elegida. Visita `/` para el índice,
`/document/10k-acme-2025` para la superposición de demostración, o envía
`accept: application/json` para obtener la respuesta estructurada.

## Pruebas

Ejecutor `node --test` mediante tsx. Las pruebas cubren la búsqueda de fixtures
(positiva y negativa), el escape de HTML para los cinco caracteres hostiles, la
estructura del payload HTML del documento y las rutas de hono (200, 404,
negociación de contenido).
