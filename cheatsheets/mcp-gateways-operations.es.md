---
id: mcp-gateways-operations
title: MCP Gateways, Registries and Conformance
code: GR
subtitle: Enruta por una pasarela sin estado, gestiona versiones del registro, detecta deriva y prueba el protocolo.
hue: 30
sources: phases/13-tools-and-protocols/17-mcp-gateways-and-registries, phases/13-tools-and-protocols/23-capstone-tool-ecosystem, phases/13-tools-and-protocols/30-mcp-registry-supply-chain-and-drift, phases/13-tools-and-protocols/31-mcp-conformance-versioning-and-operations
source_hash: 30a66413dc9dbd36
---

## Ruta de petición de la pasarela
type: architecture
from: phases/13-tools-and-protocols/17-mcp-gateways-and-registries/docs/en.md, phases/13-tools-and-protocols/17-mcp-gateways-and-registries/code/main.py

```arch
node | client | 1,1 | Cliente | bearer y _meta | client
node | wire | 2,1 | validate_wire | cabeceras iguales al cuerpo | process
node | policy | 3,1 | RBAC y TokenBucket | por principal | process
node | pin | 4,1 | Fijación del descriptor | descriptor_digest | process
node | reg | 1,2 | Registro del registro | solo publicación | store
node | adm | 2,2 | Estado de admisión | publicador verificado | store
node | notes | 3,2 | backend notes | id de petición nuevo | process
node | issues | 4,2 | backend issues | id de petición nuevo | process
edge | client | wire | POST
edge | wire | policy | -32020 primero
edge | policy | pin | permitir
edge | pin | notes | notes.search
edge | pin | issues | issues.list
edge | reg | adm | alta
edge | adm | pin | admitir
```

## Corre y verifica
type: command-table
from: phases/13-tools-and-protocols/17-mcp-gateways-and-registries/docs/en.md, phases/13-tools-and-protocols/23-capstone-tool-ecosystem/docs/en.md, phases/13-tools-and-protocols/30-mcp-registry-supply-chain-and-drift/docs/en.md, phases/13-tools-and-protocols/31-mcp-conformance-versioning-and-operations/docs/en.md

| Comando | Qué hace |
|---|---|
| `python3 code/main.py` | Corre la demo desde la carpeta de la lección |
| `python3 -m unittest discover code/tests -v` | Corre las pruebas del gateway (lección 17) |
| `python3 -m unittest discover -s code/tests -v` | Ejecuta las suites de registro y conformidad |
| `python3 -q` | Abre un shell en `code/` para los labs |
| `from main import *` | Carga las funciones del lab en ese shell |

## Tareas de la pasarela en el código
type: task-table
from: phases/13-tools-and-protocols/17-mcp-gateways-and-registries/code/main.py, phases/13-tools-and-protocols/23-capstone-tool-ecosystem/code/main.py

| Tarea | Código |
|---|---|
| Construye una petición y cabeceras | `make_request(method, request_id, params)` |
| Envíala como principal | `gateway.handle("bearer-alice", body, headers)` |
| Verifica el wire primero | `validate_wire(body, headers)` |
| Fija un descriptor | `descriptor_digest(tool)` |
| Aplica rate limit a un principal | `TokenBucket().consume()` |
| Admite un registro del registro | `registry_record_is_admissible` |
| Chequeo de scope en el capstone | `gateway_call(token, tool_name, args, ...)` |

## Admisión del registro, deriva y reversión
type: annotated-code
lang: python
from: phases/13-tools-and-protocols/30-mcp-registry-supply-chain-and-drift/code/main.py, phases/13-tools-and-protocols/30-mcp-registry-supply-chain-and-drift/docs/en.md

```python
controller = RegistryAdmissionController(clock=lambda: next(ticks))
active_meta = {OFFICIAL_META_KEY: {"status": "active"}}
controller.admit(sample_record("1.1.0"), active_meta,
    namespace_for_domain("example.com"),         # da com.example
    evidence_for("1.1.0"), sample_live("1.1.0"))  # admite 1.0.0 igual
drift = controller.check_live("com.example/inventory", "1.1.0",
    sample_live("1.1.0", True))                  # herramienta extra: cuarentena
controller.observe_registry_status("com.example/inventory", "1.1.0", "deprecated")
controller.rollback("com.example/inventory", "1.0.0", "unexpected delete tool")
controller.ledger.verify()                       # False tras cualquier edición
namespace_matches("com.exampleevil/inventory", "com.example")  # False
```

## Arnés de conformidad
type: annotated-code
lang: python
from: phases/13-tools-and-protocols/31-mcp-conformance-versioning-and-operations/code/main.py, phases/13-tools-and-protocols/31-mcp-conformance-versioning-and-operations/docs/en.md

```python
validate_result({"tools": []}, "legacy")      # infiere complete
validate_result({"tools": []}, "modern")      # lanza ProtocolViolation
select_era({"kind": "timeout"}, "fallback")   # falla cerrado
select_era({"kind": "jsonrpc_error", "code": -32021}, "fallback")  # moderno
cases = [run_transcript(case) for case in transcript_suite()]  # 15 casos
compare_sdk_view(raw_result, {"tools": []})   # droppedFields futureHint
inspect_proxy(exchange)                       # encuentra un 400 vuelto 500
redact(value)                                 # antes de hashear o subir
evaluate_health(healthy_window())             # muestras, tasa de error, p95
ReleaseGate(signers).evaluate(cases, [sdk_report], [proxy_report],
                              healthy_window(), rollback)  # promueve o revierte
```

## Siete controles de admisión
type: flow
from: phases/13-tools-and-protocols/30-mcp-registry-supply-chain-and-drift/docs/en.md

1. **Namespace**: compara exactamente el segmento antes de `/` con el namespace verificado.
2. **Procedencia**: combina tipo de registro, identificador, versión, propiedad y digest del artefacto.
3. **Fijación**: guarda registro, fuente, toolset y digests de procedencia. Nunca `^1.4` ni latest.
4. **Deriva en vivo**: llama `server/discover`. Cualquier cambio del digest del descriptor pone la fijación en cuarentena.
5. **Estado**: lee el estado oficial en `_meta`. Deprecated o deleted va a cuarentena.
6. **Reversión**: ruta a una fijación admitida, activa y sin cuarentena.
7. **Libro mayor**: anexa cada decisión con el hash anterior y su propio hash.

## Errores de la pasarela
type: troubleshooting
from: phases/13-tools-and-protocols/17-mcp-gateways-and-registries/code/main.py, phases/13-tools-and-protocols/17-mcp-gateways-and-registries/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| 401 `-32001` | El bearer no se conoce | Autentica al principal |
| 403 `-32003` | La herramienta no está en `RBAC` para el usuario | Otorga el rol o mantén la denegación |
| 429 `-32029` | `TokenBucket` está vacío | Espera a que se rellene |
| 409 `-32010` | El descriptor en vivo difiere de la fijación | Revisa y luego reaprueba la fijación |
| 400 `-32020` | Cabecera y cuerpo no coinciden | Iguala `Mcp-Method` y `Mcp-Name` |
| 400 `-32022` | La versión emparejada no está soportada | Envía una versión en `supported` |
| 406 en `subscriptions/listen` | Accept no tiene `text/event-stream` | Acepta SSE |
| 405 | GET o DELETE en el endpoint | Envía cada mensaje como POST |

## Valores por defecto y números
type: defaults
from: phases/13-tools-and-protocols/17-mcp-gateways-and-registries/code/main.py, phases/13-tools-and-protocols/31-mcp-conformance-versioning-and-operations/code/main.py, phases/13-tools-and-protocols/30-mcp-registry-supply-chain-and-drift/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `ttlMs` de discover de la pasarela | 30_000 | `cacheScope` private |
| `ttlMs` de tools/list de la pasarela | 10_000 | Private porque RBAC lo filtra |
| `capacity` de `TokenBucket` | 5 | `refill_per_second` 1.0 |
| `maxErrorRate` | 0.01 | Valor por defecto de la condición de salud |
| `maxP95Ms` | 500 | Valor por defecto de la condición de salud |
| `MODERN_VERSION` | 2026-07-28 | Necesita `resultType` |
| `LEGACY_VERSION` | 2025-11-25 | Solo por allowlist y `initialize` válido |
| Esquema del registry | 2025-12-11 | Independiente de la versión de protocolo |

## Fallos de publicación
type: troubleshooting
from: phases/13-tools-and-protocols/31-mcp-conformance-versioning-and-operations/docs/en.md, phases/13-tools-and-protocols/30-mcp-registry-supply-chain-and-drift/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| El cliente pasa a legacy tras `-32021` | Error moderno reconocido leído como legacy | Nunca hagas retorno tras un error moderno |
| El SDK muestra `resultType` que el protocolo no tenía | El SDK sintetiza el discriminador | Valida el cuerpo en crudo |
| El 400 del origen llega como 500 | El proxy colapsa el error | Compara entrada, origen y salida |
| El canary tiene cero errores y ningún tráfico | Sin conteo mínimo de muestras | Exige `sampleCount` sobre 0 |
| Aparece una herramienta nueva tras la aprobación | Deriva en tiempo de ejecución | Cuarentena la ruta |
| El objetivo de reversión nunca fue admitido | Estado de ruta y aprobación desconectados | Rechaza, corre una admisión nueva |

## Reglas
type: tips
from: phases/13-tools-and-protocols/17-mcp-gateways-and-registries/docs/en.md, phases/13-tools-and-protocols/30-mcp-registry-supply-chain-and-drift/docs/en.md, phases/13-tools-and-protocols/31-mcp-conformance-versioning-and-operations/docs/en.md

- Nunca pases el token externo de la pasarela a un backend.
- No copies capabilities del cliente externo a un backend. La pasarela es su cliente.
- Asigna rate limits por principal, emisor, recurso, herramienta, clase de costo y ventana.
- Preserva `requestState` byte por byte. Reautoriza cada reintento MRTR.
- Enruta `tasks/get`, `tasks/update`, `tasks/cancel` por `params.taskId` en `Mcp-Name`.
- Corre la admisión antes de que un servidor aparezca en `tools/list`.
- Redacta antes de serializar, hashear, registrar o subir.

## Preguntas
type: qa
from: phases/13-tools-and-protocols/17-mcp-gateways-and-registries/docs/en.md, phases/13-tools-and-protocols/30-mcp-registry-supply-chain-and-drift/docs/en.md, phases/13-tools-and-protocols/31-mcp-conformance-versioning-and-operations/docs/en.md, phases/13-tools-and-protocols/23-capstone-tool-ecosystem/docs/en.md

- **¿La presencia en el registro aprueba un servidor?** No. La política de admisión decide.
- **¿Puede `serverInfo` probar al publicador?** No. Es solo dato diagnóstico.
- **¿Un campo desconocido es un resultado desconocido?** No. Conserva el campo. Rechaza un `resultType` desconocido.
- **¿La reversión edita el registro viejo?** No. Cambia la ruta activa.
- **¿Una corrida verde del capstone prueba el protocolo?** No. Solo valida la simulación.