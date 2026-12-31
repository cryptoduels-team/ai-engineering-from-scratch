# Capstone 06 - Agente de diagnóstico DevOps (TypeScript)

Esqueleto de integración con Slack para el agente de guardia en `../main.py`.
Expone un endpoint de comando de barra y un endpoint de interactividad (clic de
botón), ambos protegidos por la firma de petición HMAC-SHA256 de Slack y una
ventana de reproducción de 5 minutos. Las remediaciones destructivas solo se
ejecutan después de aprobar la tarjeta de Slack.

## Estructura

```text
ts/
  package.json
  tsconfig.json
  src/
    index.ts          # entrypoint, demo + HTTP server
    server.ts         # hono app, /slack/command + /slack/interactivity
    slack_verify.ts   # HMAC v0 verification + timing-safe compare
    agent.ts          # mocked hypothesis ranker
    blocks.ts         # Block Kit response builder
    types.ts          # Hypothesis, AgentReport, SlackResponse, OutboundCall
  tests/
    slack_verify.test.ts
    agent.test.ts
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

Define `SLACK_SIGNING_SECRET=...` para reemplazar el secreto de marcador. El
servidor interactivo imprime el puerto elegido (aleatorio cuando `PORT` no está
definido).

## Pruebas

Ejecutor `node --test` mediante tsx. Cobertura:

- Verificación de la firma de Slack: una firma válida pasa, una firma manipulada
  se rechaza, una marca de tiempo caducada (>5 min de desfase) se rechaza, una
  marca de tiempo no numérica se rechaza, y la ruta de desajuste de longitud se
  ejercita antes de la comparación en tiempo constante.
- Agente simulado: ruta de palabra clave OOM, ruta de palabra clave CrashLoop,
  ruta de reserva.
- Servidor: `/health`, rutas feliz, manipulada y caducada de `/slack/command`,
  acción de aprobación de `/slack/interactivity`.
