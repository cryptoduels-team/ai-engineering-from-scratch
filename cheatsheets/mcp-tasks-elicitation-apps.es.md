---
id: mcp-tasks-elicitation-apps
title: MCP Tasks, Elicitation and Apps
code: MT
subtitle: Alcance explícito, solicitudes de información por MRTR, tareas persistentes y cancelación segura en MCP 2026-07-28.
hue: 280
sources: phases/13-tools-and-protocols/12-mcp-roots-and-elicitation, phases/13-tools-and-protocols/13-mcp-async-tasks, phases/13-tools-and-protocols/14-mcp-apps, phases/13-tools-and-protocols/29-mcp-reliability-cancellation-and-flow-control
source_hash: 79e5ebd870162891
---

## Idempotencia, buffers y reconexión
type: annotated-code
lang: python
from: phases/13-tools-and-protocols/29-mcp-reliability-cancellation-and-flow-control/code/main.py

```python
ledger = MutationLedger(Path(directory) / "mutations.sqlite3")
ledger.charge("acct-7", 1200, rpc_id=41, idempotency_key="checkout-7")
ledger.charge("acct-7", 1200, rpc_id=42, idempotency_key="checkout-7")
ledger.executions                               # una ejecución, el mismo recibo
classify_retry(side_effect=True, idempotency_key=None)  # inseguro
buffer = BoundedSseBuffer(3)                    # capacidad de al menos dos
buffer.push_final(response)                     # la respuesta final nunca se descarta
reconnect_plan(previous_subscription_id, affected_resources,
               unsafe_mutation_was_in_flight=True)  # sendLastEventId False
retry_delay_ms("<client>", attempt)             # tope de 8000 ms
```

## Ciclo de vida de un Task en un core sin estado
type: architecture
from: phases/13-tools-and-protocols/13-mcp-async-tasks/docs/en.md, phases/13-tools-and-protocols/13-mcp-async-tasks/code/main.py

```arch
node | client | 1,1 | Cliente | declara la extensión de tasks | client
node | call | 2,1 | tools/call | resultType task | process
node | store | 3,1 | Almacén durable | persiste antes de responder | store
node | worker | 4,1 | Trabajador | advance_worker | process
node | working | 1,2 | working | statusMessage |
node | input | 2,2 | input_required | inputRequests |
node | done | 3,2 | completed | resultado anidado |
node | stop | 4,2 | cancelled o failed | error si falla |
edge | client | call | _meta
edge | call | store | taskId
edge | store | worker | lease
edge | working | input | worker
edge | input | working | tasks/update
edge | working | done | worker
edge | working | stop | tasks/cancel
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

## Maneja un task durable
type: annotated-code
lang: python
from: phases/13-tools-and-protocols/13-mcp-async-tasks/code/main.py

```python
service = TaskService(directory)                # TaskStore respaldado por archivo
created = service.dispatch(make_request(1, "tools/call",
    {"name": "generate_report", "arguments": {"size": "large"}}))
task_id = created["result"]["taskId"]           # resultType task, working
service = TaskService(directory)                # una instancia nueva lo recarga
service.advance_worker(task_id)                 # de working a input_required
service.dispatch(make_request(3, "tasks/get", {"taskId": task_id}))
service.dispatch(make_request(4, "tasks/update", {"taskId": task_id,
    "inputResponses": {"approve_outline": {"action": "accept",
                                           "content": {"approved": True}}}}))
service.advance_worker(task_id)                 # de etapa 2 a completed
body, headers = make_http_request(5, "tasks/get", {"taskId": task_id})
headers["Mcp-Name"]                             # iguala params.taskId
```

## Números y valores por defecto
type: defaults
from: phases/13-tools-and-protocols/13-mcp-async-tasks/code/main.py, phases/13-tools-and-protocols/12-mcp-roots-and-elicitation/code/main.py, phases/13-tools-and-protocols/14-mcp-apps/code/main.py, phases/13-tools-and-protocols/29-mcp-reliability-cancellation-and-flow-control/code/main.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| Versión de protocolo | 2026-07-28 | En `_meta` en cada petición |
| `ttl_ms` del Task | 900_000 | Medido desde la creación |
| `poll_interval_ms` del Task | 1_000 | Retardo mínimo de poll sugerido |
| `ttlMs` de `server/discover` | 300_000 | `cacheScope` public |
| `ttlMs` de `tools/list` | 60_000 | Ordenado por nombre de herramienta |
| Expiración de `requestState` | 300 | Segundos tras el formulario |
| `max_entries` de `ReplayStore` | 1_000 | Un store lleno da -32023 |
| Tope del backoff | 8_000 | 250 ms por 2 por intento |

## Errores y fallos
type: troubleshooting
from: phases/13-tools-and-protocols/12-mcp-roots-and-elicitation/docs/en.md, phases/13-tools-and-protocols/13-mcp-async-tasks/docs/en.md, phases/13-tools-and-protocols/14-mcp-apps/docs/en.md, phases/13-tools-and-protocols/29-mcp-reliability-cancellation-and-flow-control/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| `-32602` | Versión de protocolo faltante o no-string | Envía la versión en `_meta` |
| `-32022` | String de versión no soportado | Lee los datos `supported` y `requested` |
| `-32021` | Falta la capability de formulario, tasks o ui | Declárala en esta petición |
| `-32020` | Cabecera y cuerpo no coinciden | Iguala `Mcp-Method` y `Mcp-Name` |
| El id de la Task da not found | El handle se envió antes de que el almacén pudiera leerlo | Persiste antes de devolver |
| La mutación corre dos veces | Un id JSON-RPC nuevo usado como dedupe | Agrega una idempotency key durable |
| El trabajo colgado nunca termina | El progreso resetea cada deadline | Mantén un timeout máximo absoluto |
| La UI dice detenido, el trabajador corre | El acuse de cancelación leído como final | Sondea la Task hasta un estado terminal |

## Reglas de Apps
type: concepts
from: phases/13-tools-and-protocols/14-mcp-apps/docs/en.md, phases/13-tools-and-protocols/14-mcp-apps/code/main.py

- **Extensión**: `io.modelcontextprotocol/ui`, declarada por ambos peers en cada petición.
- **Vinculación**: `_meta.ui.resourceUri` en la herramienta en `tools/list`, antes de cualquier llamada.
- **Recurso**: `ui://notes/timeline.html` con MIME `text/html;profile=mcp-app`.
- **CSP**: `connectDomains`, `resourceDomains`, `frameDomains`, `baseUriDomains` vacíos por defecto.
- **Puente**: La vista envía `ui/initialize`, luego `ui/notifications/initialized` tras responder el host.
- **Respaldo**: sin capability ui se da la herramienta sin `_meta.ui` y un resultado de texto.
- **Clave de caché**: URI `ui://`, identidad y versión del servidor, digest del contenido, principal si es private.

## Ida y vuelta de MRTR elicitation
type: flow
from: phases/13-tools-and-protocols/12-mcp-roots-and-elicitation/docs/en.md, phases/13-tools-and-protocols/12-mcp-roots-and-elicitation/code/main.py

1. **Cliente**: envía `tools/call` id 1 con `elicitation: {"form": {}}` en las capabilities de `_meta`.
2. **Servidor**: devuelve `resultType: "input_required"` con `inputRequests.delete_choice`.
3. **Servidor**: firma `requestState` con principal, method, `argumentsDigest`, `candidateIds`, nonce, expiración.
4. **Host**: renderiza el formulario. El usuario elige accept, decline o cancel.
5. **Cliente**: reintenta `tools/call` con un id 2 nuevo, `inputResponses` y el mismo `requestState`.
6. **Servidor**: verifica el estado, reautoriza el workspace y re-chequea la contención.
7. **Servidor**: reclama el nonce una vez, borra, devuelve `resultType: "complete"`.

## Métodos y señales de Task
type: command-table
from: phases/13-tools-and-protocols/13-mcp-async-tasks/docs/en.md, phases/13-tools-and-protocols/29-mcp-reliability-cancellation-and-flow-control/docs/en.md

| Comando | Qué hace |
|---|---|
| `tasks/get` | Snapshot completo. El `resultType` externo siempre es complete |
| `tasks/update` | Envía `inputResponses`. Devuelve un ack vacío |
| `tasks/cancel` | Registra la intención de cancelación. El ack no es un estado final |
| `subscriptions/listen` | POST con un flujo SSE de respuesta de snapshots de task |
| `notifications/tasks` | Snapshot completo etiquetado con el id de la petición de listen |
| `notifications/cancelled` | Cancelación de petición solo en stdio. Nunca para un Task |
| Cerrar el flujo de respuesta | Cancelación de petición en Streamable HTTP |
| `tasks/status`, `tasks/result`, `tasks/list` | Eliminados. Method not found |

## Reglas de scope
type: tips
from: phases/13-tools-and-protocols/12-mcp-roots-and-elicitation/docs/en.md

- Los roots están deprecados. Pon el scope en un argumento `workspaceUri` o una URI de recurso.
- Aplica tres capas: autorización, contención y un sandbox de SO.
- Normaliza la URI primero. Luego compara componentes de ruta, no prefijos de string.
- Nunca uses modo formulario para passwords, API keys, tokens o datos de pago.
- `accept` en modo URL significa que el usuario aceptó abrir la URL. No es prueba de finalización.
- Un `"elicitation": {}` vacío significa soporte de formulario. Solo URL no.

## Preguntas
type: qa
from: phases/13-tools-and-protocols/13-mcp-async-tasks/docs/en.md, phases/13-tools-and-protocols/14-mcp-apps/docs/en.md, phases/13-tools-and-protocols/29-mcp-reliability-cancellation-and-flow-control/docs/en.md

- **¿Quién decide que una llamada se vuelve una Task?** El servidor.
- **¿Dónde está el resultado final de la Task?** En `result` del siguiente `tasks/get`.
- **¿Entrada antes o después de crear la Task?** Antes: reintento MRTR. Después: `tasks/update`.
- **¿`ui/initialize` inicia una sesión MCP?** No; es el saludo del puente.
- **¿Un resultado de herramienta `isError: true` es una Task fallida?** No; sigue `completed`.
- **¿Reanudas un flujo caído con `Last-Event-ID`?** No; nueva petición de listen y resincronización.
