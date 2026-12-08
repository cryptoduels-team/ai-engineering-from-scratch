---
id: mcp-tasks-elicitation-apps
title: MCP Tasks, Elicitation and Apps
code: MT
subtitle: Explicit scope, MRTR elicitation, durable Tasks, Apps UI resources and safe cancellation on MCP 2026-07-28.
hue: 280
sources: phases/13-tools-and-protocols/12-mcp-roots-and-elicitation, phases/13-tools-and-protocols/13-mcp-async-tasks, phases/13-tools-and-protocols/14-mcp-apps, phases/13-tools-and-protocols/29-mcp-reliability-cancellation-and-flow-control
source_hash: 79e5ebd870162891
---

## Ida y vuelta de MRTR elicitation
type: flow
from: phases/13-tools-and-protocols/12-mcp-roots-and-elicitation/docs/en.md, phases/13-tools-and-protocols/12-mcp-roots-and-elicitation/code/main.py

1. **Cliente**: envía `tools/call` id 1 con `elicitation: {"form": {}}` en las capabilities de `_meta`.
2. **Servidor**: devuelve `resultType: "input_required"` con `inputRequests.delete_choice`.
3. **Servidor**: firma `requestState` con principal, method, `argumentsDigest`, `candidateIds`, nonce, expiración.
4. **Host**: renderiza el form. El usuario elige accept, decline o cancel.
5. **Cliente**: reintenta `tools/call` con un id 2 nuevo, `inputResponses` y el mismo `requestState`.
6. **Servidor**: verifica el estado, reautoriza el workspace y re-chequea la contención.
7. **Servidor**: reclama el nonce una vez, borra, devuelve `resultType: "complete"`.

## Ciclo de vida de un Task en un core sin estado
type: architecture
from: phases/13-tools-and-protocols/13-mcp-async-tasks/docs/en.md, phases/13-tools-and-protocols/13-mcp-async-tasks/code/main.py

```arch
node | client | 1,1 | Client | declares tasks extension | client
node | call | 2,1 | tools/call | resultType task | process
node | store | 3,1 | Durable store | persist before return | store
node | worker | 4,1 | Worker | advance_worker | process
node | working | 1,2 | working | statusMessage |
node | input | 2,2 | input_required | inputRequests |
node | done | 3,2 | completed | nested result |
node | stop | 4,2 | cancelled or failed | error on failed |
edge | client | call | _meta
edge | call | store | taskId
edge | store | worker | lease
edge | working | input | worker
edge | input | working | tasks/update
edge | working | done | worker
edge | working | stop | tasks/cancel
```

## Métodos y señales de Task
type: command-table
from: phases/13-tools-and-protocols/13-mcp-async-tasks/docs/en.md, phases/13-tools-and-protocols/29-mcp-reliability-cancellation-and-flow-control/docs/en.md

| Comando | Qué hace |
|---|---|
| `tasks/get` | Snapshot completo. El `resultType` externo siempre es complete |
| `tasks/update` | Envía `inputResponses`. Devuelve un ack vacío |
| `tasks/cancel` | Registra la intención de cancel. El ack no es un status final |
| `subscriptions/listen` | POST con un SSE stream de respuesta de snapshots de task |
| `notifications/tasks` | Snapshot completo etiquetado con el id de la request de listen |
| `notifications/cancelled` | Request cancel solo en stdio. Nunca para un Task |
| Cerrar el response stream | Request cancel en Streamable HTTP |
| `tasks/status`, `tasks/result`, `tasks/list` | Eliminados. Method not found |

## Maneja un task durable
type: annotated-code
lang: python
from: phases/13-tools-and-protocols/13-mcp-async-tasks/code/main.py

```python
service = TaskService(directory)                # file-backed TaskStore
created = service.dispatch(make_request(1, "tools/call",
    {"name": "generate_report", "arguments": {"size": "large"}}))
task_id = created["result"]["taskId"]           # resultType task, working
service = TaskService(directory)                # new instance reloads it
service.advance_worker(task_id)                 # working to input_required
service.dispatch(make_request(3, "tasks/get", {"taskId": task_id}))
service.dispatch(make_request(4, "tasks/update", {"taskId": task_id,
    "inputResponses": {"approve_outline": {"action": "accept",
                                           "content": {"approved": True}}}}))
service.advance_worker(task_id)                 # stage 2 to completed
body, headers = make_http_request(5, "tasks/get", {"taskId": task_id})
headers["Mcp-Name"]                             # equals params.taskId
```

## Idempotencia, buffers y reconexión
type: annotated-code
lang: python
from: phases/13-tools-and-protocols/29-mcp-reliability-cancellation-and-flow-control/code/main.py

```python
ledger = MutationLedger(Path(directory) / "mutations.sqlite3")
ledger.charge("acct-7", 1200, rpc_id=41, idempotency_key="checkout-7")
ledger.charge("acct-7", 1200, rpc_id=42, idempotency_key="checkout-7")
ledger.executions                               # one execution, same receipt
classify_retry(side_effect=True, idempotency_key=None)  # unsafe
buffer = BoundedSseBuffer(3)                    # capacity at least two
buffer.push_final(response)                     # final response never dropped
reconnect_plan(previous_subscription_id, affected_resources,
               unsafe_mutation_was_in_flight=True)  # sendLastEventId False
retry_delay_ms("<client>", attempt)             # capped at 8000 ms
```

## Respuestas de elicitation
type: comparison
from: phases/13-tools-and-protocols/12-mcp-roots-and-elicitation/docs/en.md, phases/13-tools-and-protocols/12-mcp-roots-and-elicitation/code/main.py

| Factor | accept | decline | cancel |
|---|---|---|---|
| Significado | El usuario envió | El usuario rechazó | El usuario lo descartó |
| Acción del servidor | Valida el contenido, continúa | Resultado de rechazo completo | Para de forma segura |
| Nonce | Consumido con el delete | Consumido, sin delete | No consumido |
| Reintenta luego | No | No | Sí, hasta la expiración |
| Resultado | `deleted: True` | `deleted: False` | `deleted: False` |

## Números y valores por defecto
type: defaults
from: phases/13-tools-and-protocols/13-mcp-async-tasks/code/main.py, phases/13-tools-and-protocols/12-mcp-roots-and-elicitation/code/main.py, phases/13-tools-and-protocols/14-mcp-apps/code/main.py, phases/13-tools-and-protocols/29-mcp-reliability-cancellation-and-flow-control/code/main.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| Versión de protocolo | 2026-07-28 | En `_meta` en cada request |
| `ttl_ms` del Task | 900_000 | Medido desde la creación |
| `poll_interval_ms` del Task | 1_000 | Delay mínimo de poll sugerido |
| `ttlMs` de `server/discover` | 300_000 | `cacheScope` public |
| `ttlMs` de `tools/list` | 60_000 | Ordenado por nombre de tool |
| Expiración de `requestState` | 300 | Segundos tras el form |
| `max_entries` de `ReplayStore` | 1_000 | Un store lleno da -32023 |
| Cap del backoff | 8_000 | 250 ms por 2 por intento |

## Errores y fallos
type: troubleshooting
from: phases/13-tools-and-protocols/12-mcp-roots-and-elicitation/docs/en.md, phases/13-tools-and-protocols/13-mcp-async-tasks/docs/en.md, phases/13-tools-and-protocols/14-mcp-apps/docs/en.md, phases/13-tools-and-protocols/29-mcp-reliability-cancellation-and-flow-control/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| `-32602` | Versión de protocolo faltante o no-string | Envía la versión en `_meta` |
| `-32022` | String de versión no soportado | Lee los datos `supported` y `requested` |
| `-32021` | Falta capability form, tasks o ui | Declárala en esta request |
| `-32020` | Header y body no coinciden | Empara `Mcp-Method` y `Mcp-Name` |
| El task id da not found | El handle se envió antes de que el store pudiera leerlo | Persiste antes de devolver |
| La mutación corre dos veces | Un id JSON-RPC nuevo usado como dedupe | Agrega una idempotency key durable |
| El trabajo colgado nunca termina | El progreso resetea cada deadline | Mantén un timeout máximo absoluto |
| La UI dice detenido, el worker corre | El ack de cancel leído como final | Haz poll del Task hasta un status terminal |

## Reglas de Apps
type: concepts
from: phases/13-tools-and-protocols/14-mcp-apps/docs/en.md, phases/13-tools-and-protocols/14-mcp-apps/code/main.py

- **Extensión**: `io.modelcontextprotocol/ui`, declarada por ambos peers en cada request.
- **Binding**: `_meta.ui.resourceUri` en la tool en `tools/list`, antes de cualquier llamada.
- **Resource**: `ui://notes/timeline.html` con MIME `text/html;profile=mcp-app`.
- **CSP**: `connectDomains`, `resourceDomains`, `frameDomains`, `baseUriDomains` vacíos por defecto.
- **Bridge**: View envía `ui/initialize`, luego `ui/notifications/initialized` tras responder el host.
- **Fallback**: sin capability ui se da la tool sin `_meta.ui` y un resultado de texto.
- **Cache key**: URI `ui://`, identidad y versión del servidor, digest del contenido, principal si es private.

## Reglas de scope
type: tips
from: phases/13-tools-and-protocols/12-mcp-roots-and-elicitation/docs/en.md

- Los roots están deprecados. Pon el scope en un argumento `workspaceUri` o una URI de resource.
- Aplica tres capas: autorización, contención y un sandbox de SO.
- Normaliza la URI primero. Luego compara componentes de path, no prefijos de string.
- Nunca uses modo form para passwords, API keys, tokens o datos de pago.
- `accept` en modo URL significa que el usuario aceptó abrir la URL. No es prueba de finalización.
- Un `"elicitation": {}` vacío significa soporte de form. URL-only no.

## Preguntas
type: qa
from: phases/13-tools-and-protocols/13-mcp-async-tasks/docs/en.md, phases/13-tools-and-protocols/14-mcp-apps/docs/en.md, phases/13-tools-and-protocols/29-mcp-reliability-cancellation-and-flow-control/docs/en.md

- **¿Quién decide que una llamada se vuelve un Task?** El servidor. El cliente solo declara la extensión.
- **¿Dónde está el resultado final del task?** Bajo `result` en el siguiente snapshot de `tasks/get`.
- **¿Input antes o después de crear el task?** Antes: retry MRTR. Después: `tasks/update`.
- **¿`ui/initialize` inicia una sesión MCP?** No. Es solo el handshake del bridge del iframe.
- **¿Un resultado de tool `isError: true` es un Task fallido?** No. El Task está `completed`.
- **¿Reanudas un stream caído con `Last-Event-ID`?** No. Abre una nueva request de listen y refetch.