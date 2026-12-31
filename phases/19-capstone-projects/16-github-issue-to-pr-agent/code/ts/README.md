# Lección 16 - Agente de issue a PR de GitHub (receptor de webhooks en TypeScript)

Mitad TypeScript del capstone. El lado de Python entrega el bucle del agente y el
despachador; el lado de YAML entrega el flujo de trabajo de Actions. Este proyecto
es el receptor de webhooks de la GitHub App: verifica con HMAC el cuerpo en bruto,
enruta por tipo de evento y despacha un agente sustituto para `issues.opened`.

## Estructura

```text
src/
  index.ts    entry: demo (default) or HTTP server (--serve)
  server.ts   Hono webhook receiver (POST /webhook)
  verify.ts   X-Hub-Signature-256 HMAC, timing-safe
  router.ts   event-type routing (ping, issues, pull_request)
  agent.ts    stub agent + audit log
  types.ts    payload + audit shapes
tests/
  verify.test.ts  signature pass, tampered, router pathing
```

## Ejecución

```bash
npm install
npm run typecheck
npm test
npm start            # self-terminating demo (in-process replays)
npm run serve        # HTTP server on :8081
```

El secreto HMAC se lee de `GH_WEBHOOK_SECRET` (por defecto
`demo-shared-secret` para la demostración).
