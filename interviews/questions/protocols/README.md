# Protocolos: MCP, A2A y habilidades

Archivo generado por `node scripts/interviews/validate.js --write`. No lo edites a mano.

Cómo los agentes invocan herramientas y a otros agentes, y cómo esas llamadas se mantienen seguras.

| Pregunta | Tipo | Nivel | Minutos |
|---|---|---|---|
| [Lo que un cliente A2A lee antes de su primer mensaje](a2a-card-before-the-call.md) | Concepto | 1 Inicial | 7 |
| [Elige la primitiva MCP según quién la elige](tool-resource-or-prompt.md) | Concepto | 1 Inicial | 6 |
| [Un error de protocolo no es un error de herramienta](two-error-layers.md) | Concepto | 1 Inicial | 6 |
| [El bucle de sondeo que nunca termina y el despliegue que no debería](a2a-rejected-task-loop.md) | Depuración | 2 Intermedio | 8 |
| [Dos errores de un cliente que olvidó la versión](a2a-version-header-missing.md) | Depuración | 2 Intermedio | 8 |
| [Una caché compartida frente a notas privadas](cache-scope-private.md) | Compromiso | 2 Intermedio | 8 |
| [Tres cancelaciones que parecen una](cancel-signal-per-transport.md) | Concepto | 2 Intermedio | 8 |
| [El pin que pasó una herramienta cambiada](descriptor-pin-rug-pull.md) | Depuración | 2 Intermedio | 9 |
| [El bucle de paginación que termina dos páginas antes del final](empty-cursor-stops-early.md) | Lectura de código | 2 Intermedio | 7 |
| [Sticky sessions, flujos GET y reanudación en el cable moderno](post-only-streamable-http.md) | Concepto | 2 Intermedio | 9 |
| [Una raíz es una pista, no un permiso](roots-are-not-a-sandbox.md) | Concepto | 2 Intermedio | 8 |
| [Por qué cada solicitud MCP repite sus metadatos](stateless-request-metadata.md) | Concepto | 2 Intermedio | 8 |
| [Recupera un stream de A2A caído sin replay](a2a-stream-drop-resubscribe.md) | Diseño | 3 Avanzado | 10 |
| [Un webhook que puede dispararse dos veces o no hacerlo nunca](a2a-webhook-at-least-once.md) | Compromiso | 3 Avanzado | 10 |
| [El borrador que desapareció en la segunda réplica](draft-lost-across-replicas.md) | Depuración | 3 Avanzado | 10 |
| [El gateway que autorizó una lectura y ejecutó un borrado](header-body-mismatch-order.md) | Depuración | 3 Avanzado | 10 |
| [Cuando un servidor antiguo es realmente antiguo](legacy-probe-fail-closed.md) | Diseño | 3 Avanzado | 12 |
| [Confirma un borrado sin sesión](mrtr-confirmation-state.md) | Diseño | 3 Avanzado | 12 |
| [El cobro que se ejecutó dos veces tras un timeout](retry-is-not-idempotency.md) | Diseño | 3 Avanzado | 12 |
| [¿Cuán conforme es un servidor que obtiene una puntuación de 66.7 por ciento?](a2a-tck-score-reading.md) | Estimación | 4 Principal | 12 |
| [Construye la puerta de admisión de un gateway MCP](gateway-admission-take-home.md) | Tarea para casa | 4 Principal | 60 |
| [Dos emisores, un servidor de recursos, sin cortes](issuer-bound-tokens-and-jwks.md) | Diseño | 4 Principal | 15 |

[Todas las fichas](../../README.md)
