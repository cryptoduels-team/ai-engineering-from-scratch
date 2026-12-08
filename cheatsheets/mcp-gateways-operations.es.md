---
id: mcp-gateways-operations
title: MCP Gateways, Registries and Conformance
code: GR
subtitle: Route through a stateless gateway, admit registry versions, catch drift, test the wire and gate releases.
hue: 30
sources: phases/13-tools-and-protocols/17-mcp-gateways-and-registries, phases/13-tools-and-protocols/23-capstone-tool-ecosystem, phases/13-tools-and-protocols/30-mcp-registry-supply-chain-and-drift, phases/13-tools-and-protocols/31-mcp-conformance-versioning-and-operations
source_hash: 30a66413dc9dbd36
---

## Ruta de request del gateway
type: architecture
from: phases/13-tools-and-protocols/17-mcp-gateways-and-registries/docs/en.md, phases/13-tools-and-protocols/17-mcp-gateways-and-registries/code/main.py

```arch
node | client | 1,1 | Client | bearer and _meta | client
node | wire | 2,1 | validate_wire | headers equal body | process
node | policy | 3,1 | RBAC and TokenBucket | per principal | process
node | pin | 4,1 | Descriptor pin | descriptor_digest | process
node | reg | 1,2 | Registry record | publication only | store
node | adm | 2,2 | Admission state | verified publisher | store
node | notes | 3,2 | notes backend | fresh request id | process
node | issues | 4,2 | issues backend | fresh request id | process
edge | client | wire | POST
edge | wire | policy | -32020 first
edge | policy | pin | allow
edge | pin | notes | notes.search
edge | pin | issues | issues.list
edge | reg | adm | join
edge | adm | pin | admit
```

## Corre y verifica
type: command-table
from: phases/13-tools-and-protocols/17-mcp-gateways-and-registries/docs/en.md, phases/13-tools-and-protocols/23-capstone-tool-ecosystem/docs/en.md, phases/13-tools-and-protocols/30-mcp-registry-supply-chain-and-drift/docs/en.md, phases/13-tools-and-protocols/31-mcp-conformance-versioning-and-operations/docs/en.md

| Comando | Qué hace |
|---|---|
| `python3 code/main.py` | Corre la demo desde la carpeta de la lección |
| `python3 -m unittest discover code/tests -v` | Corre los tests del gateway (lección 17) |
| `python3 -m unittest discover -s code/tests -v` | Corre los suites de registry y conformance |
| `python3 -q` | Abre un shell en `code/` para los labs |
| `from main import *` | Carga las funciones del lab en ese shell |

## Tareas del gateway en el código
type: task-table
from: phases/13-tools-and-protocols/17-mcp-gateways-and-registries/code/main.py, phases/13-tools-and-protocols/23-capstone-tool-ecosystem/code/main.py

| Tarea | Código |
|---|---|
| Construye una request y headers | `make_request(method, request_id, params)` |
| Envíala como principal | `gateway.handle("bearer-alice", body, headers)` |
| Checa el wire primero | `validate_wire(body, headers)` |
| Fija un descriptor | `descriptor_digest(tool)` |
| Aplica rate limit a un principal | `TokenBucket().consume()` |
| Admite un record del registry | `registry_record_is_admissible` |
| Chequeo de scope en el capstone | `gateway_call(token, tool_name, args, ...)` |

## Admission del registry, drift, rollback
type: annotated-code
lang: python
from: phases/13-tools-and-protocols/30-mcp-registry-supply-chain-and-drift/code/main.py, phases/13-tools-and-protocols/30-mcp-registry-supply-chain-and-drift/docs/en.md

```python
controller = RegistryAdmissionController(clock=lambda: next(ticks))
active_meta = {OFFICIAL_META_KEY: {"status": "active"}}
controller.admit(sample_record("1.1.0"), active_meta,
    namespace_for_domain("example.com"),         # gives com.example
    evidence_for("1.1.0"), sample_live("1.1.0"))  # admit 1.0.0 the same way
drift = controller.check_live("com.example/inventory", "1.1.0",
    sample_live("1.1.0", True))                  # extra tool: quarantined
controller.observe_registry_status("com.example/inventory", "1.1.0", "deprecated")
controller.rollback("com.example/inventory", "1.0.0", "unexpected delete tool")
controller.ledger.verify()                       # False after any edit
namespace_matches("com.exampleevil/inventory", "com.example")  # False
```

## Harness de conformance
type: annotated-code
lang: python
from: phases/13-tools-and-protocols/31-mcp-conformance-versioning-and-operations/code/main.py, phases/13-tools-and-protocols/31-mcp-conformance-versioning-and-operations/docs/en.md

```python
validate_result({"tools": []}, "legacy")      # infers complete
validate_result({"tools": []}, "modern")      # raises ProtocolViolation
select_era({"kind": "timeout"}, "fallback")   # fails closed
select_era({"kind": "jsonrpc_error", "code": -32021}, "fallback")  # modern
cases = [run_transcript(case) for case in transcript_suite()]  # 15 cases
compare_sdk_view(raw_result, {"tools": []})   # droppedFields futureHint
inspect_proxy(exchange)                       # finds a 400 turned into 500
redact(value)                                 # before hashing or upload
evaluate_health(healthy_window())             # samples, error rate, p95
ReleaseGate(signers).evaluate(cases, [sdk_report], [proxy_report],
                              healthy_window(), rollback)  # promote or rollback
```

## Siete controles de admisión
type: flow
from: phases/13-tools-and-protocols/30-mcp-registry-supply-chain-and-drift/docs/en.md

1. **Namespace**: compara exactamente el segmento antes de `/` contra el namespace verificado.
2. **Provenance**: join de tipo de registry, identificador, versión, ownership y digest del artifact.
3. **Pin**: guarda record, fuente, toolset y digests de provenance. Nunca `^1.4` ni latest.
4. **Drift en vivo**: llama `server/discover`. Cualquier cambio de descriptor digest cuarentena el pin.
5. **Status**: lee el status oficial en `_meta`. Deprecated o deleted cuarentena.
6. **Rollback**: ruta a un pin admitido, activo y sin cuarentena.
7. **Ledger**: append de cada decisión con el hash anterior y su propio hash.

## Errores del gateway
type: troubleshooting
from: phases/13-tools-and-protocols/17-mcp-gateways-and-registries/code/main.py, phases/13-tools-and-protocols/17-mcp-gateways-and-registries/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| 401 `-32001` | El bearer no se conoce | Autentica al principal |
| 403 `-32003` | La tool no está en `RBAC` para el usuario | Otorga el rol o mantén el deny |
| 429 `-32029` | `TokenBucket` está vacío | Espera el refill |
| 409 `-32010` | El descriptor en vivo difiere del pin | Revisa, luego reaprueba el pin |
| 400 `-32020` | Header y body no coinciden | Empara `Mcp-Method` y `Mcp-Name` |
| 400 `-32022` | La versión matcheada no está soportada | Envía una versión en `supported` |
| 406 en `subscriptions/listen` | Accept no tiene `text/event-stream` | Acepta SSE |
| 405 | GET o DELETE en el endpoint | Envía cada mensaje como POST |

## Valores por defecto y números
type: defaults
from: phases/13-tools-and-protocols/17-mcp-gateways-and-registries/code/main.py, phases/13-tools-and-protocols/31-mcp-conformance-versioning-and-operations/code/main.py, phases/13-tools-and-protocols/30-mcp-registry-supply-chain-and-drift/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `ttlMs` de gateway discover | 30_000 | `cacheScope` private |
| `ttlMs` de gateway tools/list | 10_000 | Private porque RBAC lo filtra |
| `capacity` de `TokenBucket` | 5 | `refill_per_second` 1.0 |
| `maxErrorRate` | 0.01 | Default del gate de salud |
| `maxP95Ms` | 500 | Default del gate de salud |
| `MODERN_VERSION` | 2026-07-28 | Necesita `resultType` |
| `LEGACY_VERSION` | 2025-11-25 | Solo por allowlist y `initialize` válido |
| Schema del registry | 2025-12-11 | Independiente de la versión de protocolo |

## Fallos de release
type: troubleshooting
from: phases/13-tools-and-protocols/31-mcp-conformance-versioning-and-operations/docs/en.md, phases/13-tools-and-protocols/30-mcp-registry-supply-chain-and-drift/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| El cliente pasa a legacy tras `-32021` | Error moderno reconocido leído como legacy | Nunca hagas fallback tras un error moderno |
| El SDK muestra `resultType` que el wire no tenía | El SDK sintetiza el discriminador | Valida el body crudo |
| El 400 del origen llega como 500 | El proxy colapsa el error | Compara ingress, origin y egress |
| El canary tiene cero errores y ningún tráfico | Sin conteo mínimo de muestras | Exige `sampleCount` sobre 0 |
| Aparece una tool nueva tras la aprobación | Runtime drift | Cuarentena la ruta |
| El target de rollback nunca fue admitido | Estado de ruta y aprobación desconectados | Rechaza, corre una admisión nueva |

## Reglas
type: tips
from: phases/13-tools-and-protocols/17-mcp-gateways-and-registries/docs/en.md, phases/13-tools-and-protocols/30-mcp-registry-supply-chain-and-drift/docs/en.md, phases/13-tools-and-protocols/31-mcp-conformance-versioning-and-operations/docs/en.md

- Nunca pases el token externo del gateway a un backend.
- No copies capabilities del cliente externo a un backend. El gateway es su cliente.
- Keyea rate limits por principal, issuer, recurso, tool, clase de costo y ventana.
- Preserva `requestState` byte por byte. Reautoriza cada retry MRTR.
- Ruta `tasks/get`, `tasks/update`, `tasks/cancel` por `params.taskId` en `Mcp-Name`.
- Corre la admisión antes de que un servidor aparezca en `tools/list`.
- Redacta antes de serializar, hashear, loggear o subir.

## Preguntas
type: qa
from: phases/13-tools-and-protocols/17-mcp-gateways-and-registries/docs/en.md, phases/13-tools-and-protocols/30-mcp-registry-supply-chain-and-drift/docs/en.md, phases/13-tools-and-protocols/31-mcp-conformance-versioning-and-operations/docs/en.md, phases/13-tools-and-protocols/23-capstone-tool-ecosystem/docs/en.md

- **¿La presencia en el registry aprueba un servidor?** No. La política de admisión decide.
- **¿Puede `serverInfo` probar al publisher?** No. Es solo dato diagnóstico.
- **¿Un campo desconocido es un resultado desconocido?** No. Conserva el campo. Rechaza un `resultType` desconocido.
- **¿El rollback edita el record viejo?** No. Cambia la ruta activa.
- **¿Una corrida verde del capstone prueba el wire?** No. Solo valida la simulación.