# Lección 12 - Tubería de comprensión de vídeo (interfaz TypeScript)

Mitad TypeScript del capstone. El lado de Python (`code/main.py`) posee el índice
multivector y el anclaje temporal. Este proyecto entrega la mitad del panel: una
aplicación Hono sobre las cuatro etapas de la tubería (chunk, embed, index, qa).

## Estructura

```text
src/
  index.ts     entry: demo (default) or HTTP server (--serve)
  server.ts    Hono routes (/, /jobs, /job/:id) + HTML index
  jobs.ts     JobStore + fixture seeder
  stages.ts    stage advance + overall status
  types.ts     Stage, StageState, Job
tests/
  stages.test.ts  job state transitions + store
```

## Ejecución

```bash
npm install
npm run typecheck
npm test
npm start              # self-terminating demo
npm run serve          # HTTP server on :8123
```
