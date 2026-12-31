# Capstone 19/03 — Asistente de voz en tiempo real (TypeScript)

Arnés de cliente web en TypeScript multiarchivo para la tubería de voz en
streaming descrita en `../docs/en.md`. Simulación de máquina de estados sin
conexión más un servidor WebSocket en vivo respaldado por el paquete `ws`.

## Estructura

```text
src/
  index.ts        entry point; runs two offline sessions, probes the live ws, exits 0
  server.ts       hono /healthz + ws upgrade via WebSocketServer
  orchestrator.ts IDLE -> LISTENING -> WAITING -> THINKING -> SPEAKING with barge-in
  vad.ts          turn-completion scorer + synthetic 20ms-frame generator
  protocol.ts     zod-validated frame envelope (event / summary)
  types.ts        AudioChunk, Metrics, SessionOptions, SessionSummary
tests/
  vad.test.ts
  orchestrator.test.ts
  protocol.test.ts
```

## Ejecución

```bash
npm install
npm start                # runs two offline sessions + ws self-probe, exits 0
npm start -- --serve     # keep ws server up; ctrl-c to stop
npm test                 # node --test runner via tsx
npm run typecheck        # tsc --noEmit
```

La ruta no interactiva de `npm start` comprueba que la sesión limpia alcanza
`first_audio_out`, que la sesión con interrupción registra al menos un evento de
interrupción y que la sonda WebSocket en vivo recibe un marco `summary` antes del
cierre.
