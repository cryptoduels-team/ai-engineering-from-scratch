# Lección 17 - Tutor personal con IA (aplicación web TypeScript)

Mitad TypeScript del capstone. El lado de Python entrega el modelo del aprendiz y
la política del tutor; este proyecto expone la superficie de aplicación web: un
recorredor de DAG curricular, un modelo de aprendiz de estilo BKT y un
planificador de repetición espaciada FSRS-lite detrás de dos rutas HTTP.

## Estructura

```text
src/
  index.ts       entry: demo (default) or HTTP server (--serve)
  server.ts      Hono routes (GET /lesson/next, POST /lesson/:id/submit)
  curriculum.ts  DAG fixture + Kahn topo sort + next-lesson picker
  mastery.ts     MasteryStore (per-lesson BKT-ish update)
  repetition.ts  scheduleNextDue (interval doubling / halving, clamped)
  types.ts       Lesson, Mastery, Pick
tests/
  curriculum.test.ts  topo order, BKT update, FSRS scheduling
```

## Ejecución

```bash
npm install
npm run typecheck
npm test
npm start            # self-terminating curriculum walk
npm run serve        # HTTP server on :8090
```
