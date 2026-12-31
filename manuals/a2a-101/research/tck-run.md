# a2a-tck 1.0.0.alpha2 contra el kit de captura de A2A 101

Ejecutado el 2026-10-06. El agente `test-runner` del kit se sirvió desde el directorio de captura del manual, sin tocar, y se ejecutó contra él el kit de conformidad oficial: una vez exactamente como se publica en la etiqueta (ejecución 1), y otra con un cambio de dos líneas en el cliente JSON-RPC del TCK que se explica abajo (ejecución 2). La ejecución 2 encontró un defecto del kit; el kit se corrigió el mismo día y la ejecución 2 se repitió completa contra el kit corregido. Los números y tablas de la ejecución 2 de abajo son de esa repetición; las salidas previas a la corrección se guardan con los nombres `*before-kit-fix*`. Todo resultado que no es un pass se clasifica en la sección 3. Las rutas de abajo son relativas a `research/` (cuaderno) salvo que empiecen por `/tmp/aiefs-manuals`. Los números de línea del kit se refieren a `/tmp/aiefs-manuals/manuals/a2a-101/capture/a2a_ref.py` y `agents.py` a fecha de la corrección (archivo fechado 2026-10-06 16:18 local); los números de línea de la especificación se refieren a `/tmp/aiefs-manuals/manuals/a2a-101/research/sources/specification.md` (v1.0.1).

## 1. Qué se ejecutó

**TCK.** `repos/a2a-tck` en la etiqueta `1.0.0.alpha2` = `29063fe95e903cddac5d8ff811ab94df1ad6ef86` (2026-05-27), versión del paquete `1.0.0` (`pyproject.toml:7`), instantánea de especificación incluida de la rama `v1.0.0` de A2A en `1736957` (`specification/version.json`). Cuando el comportamiento de la etiqueta ha cambiado en `main` (`repos/a2a-tck-main` en `263b9cf`, 2026-09-01) se nombra el commit. La política de niveles propia del TCK es `README.md:66-74`: MUST falla de forma dura, SHOULD es un `xfail`, MAY se omite cuando la tarjeta no declara la capacidad.

**Entorno.** macOS (Darwin 25.2.0), Python 3.12.7 (pyenv) en `.venv` dentro del clon, pytest 9.1.1, httpx 0.28.1, jsonschema 4.26.0, uv 0.9.25. `uv venv` entra en pánico bajo el sandbox Seatbelt de la sesión ("Attempted to create a NULL object"), así que los dos comandos de instalación se ejecutaron una vez con el sandbox desactivado; nada se instaló globalmente.

**Agente.** `test-runner` de `agents.py:18-36` y `113-134`, arrancado por `tck-run/serve_kit.py` con el `serve()` del propio kit en `127.0.0.1:41251` (comprobado libre con `lsof -i :41251` antes de cada arranque). El PID 33757 sirvió la ejecución 1 y la ejecución 2 previa a la corrección y se detuvo con `kill 33757`; el PID 53737 sirvió la ejecución 2 posterior y se detuvo con `kill 53737`; el puerto se confirmó libre después de cada una. El lanzador construye el agente a partir de `TEST_RUNNER_CARD` y `run_tests` del kit con los `supportedInterfaces` de la tarjeta reconstruidos por el ayudante `interfaces()` del kit para ese puerto, así que la tarjeta que trajo el TCK declara `JSONRPC` en `http://localhost:41251/a2a/jsonrpc` y `HTTP+JSON` en `http://localhost:41251/a2a/rest`, `capabilities.streaming` y `capabilities.pushNotifications`, `defaultInputModes` `text/plain` y `application/json`, y ningún esquema de seguridad. No existe interfaz gRPC: el kit es Python de biblioteca estándar.

Por qué test-runner y no los otros dos: el TCK envía texto genérico ("Hello from TCK", "TCK prerequisite task creation") y espera que la mayor parte produzca una tarea que llegue a un estado terminal por sí sola. `run_tests` lleva cualquier texto a `TASK_STATE_COMPLETED` (solo "deadbee" falla). `code-reviewer` responde a una pregunta que acaba en `?` con un Message desnudo y aparca cualquier otro primer mensaje en `TASK_STATE_INPUT_REQUIRED` hasta que un seguimiento contiene `base:` (`agents.py:137-163`), y no declara notificaciones push. `deployer` exige `Authorization: Bearer dpl_test_7c1e4b` y bloquea en `TASK_STATE_AUTH_REQUIRED` hasta que algo hace POST a `/approve/<task id>`, cosa que el TCK nunca hace (`agents.py:166-179`). Solo test-runner deja correr sin supervisión las familias de streaming, push y tarea completada. El coste de esa elección se explica bajo la clase (c): el prerrequisito de "working task" del TCK espera un agente que se detenga en `INPUT_REQUIRED`, cosa que test-runner nunca hace.

**Comandos.**

```bash
cd research/repos/a2a-tck
uv venv --python /Users/rohitghumare/.pyenv/versions/3.12.7/bin/python   # sandbox off, see above
uv pip install -e .

python3 research/v2/tck-run/serve_kit.py 41251 > research/v2/tck-run/server.log 2>&1 &   # PID 33757

# run 1, the tag as published (2026-10-06T10:30:26Z to 10:30:29Z)
.venv/bin/python run_tck.py --sut-host http://127.0.0.1:41251 -v -- --webhook-host=127.0.0.1 -ra

# run 2, same command after a two-line change to the JSON-RPC client
# (pre-fix kit: 2026-10-06T10:33:58Z to 10:34:01Z; archived as *before-kit-fix*)
sed -i '' 's|^                "/",$|                self.base_url,|' tck/transport/jsonrpc_client.py
.venv/bin/python run_tck.py --sut-host http://127.0.0.1:41251 -v -- --webhook-host=127.0.0.1 -ra
git checkout -- tck/transport/jsonrpc_client.py        # clone restored; git status clean
kill 33757

# run 2 repeated against the fixed kit (2026-10-06T10:49:37Z to 10:49:39Z)
python3 research/v2/tck-run/serve_kit.py 41251 > research/v2/tck-run/server.log 2>&1 &   # PID 53737
sed -i '' 's|^                "/",$|                self.base_url,|' tck/transport/jsonrpc_client.py
.venv/bin/python run_tck.py --sut-host http://127.0.0.1:41251 -v -- --webhook-host=127.0.0.1 -ra
git checkout -- tck/transport/jsonrpc_client.py
kill 53737
```

`run_tck.py` expande cada ejecución a `python -m pytest tests/compatibility/ --sut-host=... --tb=short -v --compatibility-report=reports/compatibility --html=reports/tck_report.html --self-contained-html --junitxml=reports/junitreport.xml --webhook-host=127.0.0.1 -ra`. Corrieron todos los niveles (sin `--level`), y los dos transportes que declara la tarjeta (sin `--transport`).

Por qué hay una ejecución 2. El cliente JSON-RPC del TCK es un `httpx.Client(base_url=<interface url>)` que hace POST a `"/"` (`tck/transport/jsonrpc_client.py:81-85, 104-105, 138-141`). httpx añade una barra a cada URL base y quita la barra inicial de la ruta de petición (`httpx/_client.py:234` `_enforce_trailing_slash`, `:391-409` `_merge_url`), así que toda petición JSON-RPC fue a `http://localhost:41251/a2a/jsonrpc/`, que no es la URL de la tarjeta. El kit enruta JSON-RPC solo en la ruta exacta (`a2a_ref.py:549`) y responde `404 {"error": {"code": 404, "status": "NOT_FOUND", "message": "No such path"}}`; el propio SUT de referencia del TCK declara su interfaz JSON-RPC en la raíz del host (`sut/a2a-python/sut_agent.py:199`), donde `/` y `` son la misma URL, así que el TCK nunca se topa con esto por sí mismo. 63 de los 85 registros JSON-RPC de la ejecución 1 fallan o se omiten por esta única razón, que no dice nada del kit. La ejecución 2 reemplaza `"/"` por `self.base_url` en las dos llamadas `post`/`build_request` (`tck-run/tck-jsonrpc-url.patch`), nada más. En `main` el cliente sigue haciendo POST a `"/"` pero pone `follow_redirects=True` (`main jsonrpc_client.py:85`, commit `c478be0`), lo que rescata a servidores que redirigen `/path/` a `/path`; el kit responde 404 en vez de redirigir, así que `main` vería los mismos 63 fallos.

**La corrección del kit del 2026-10-06.** La ejecución 2 previa mostró que el binding HTTP+JSON respondía `404 Method not found` para `POST /tasks/{id}/pushNotificationConfigs`, el único defecto MUST de la sección 4. El mismo día `a2a_ref.py` ganó `rest_push()` (`:626-648`): `POST /tasks/{id}/pushNotificationConfigs`, `GET /tasks/{id}/pushNotificationConfigs/{configId}`, `GET /tasks/{id}/pushNotificationConfigs` y `DELETE /tasks/{id}/pushNotificationConfigs/{configId}`, tras la misma guarda de capacidad `pushNotifications` que la rama JSON-RPC (`:630-631`, compara `:601-603`), respondiendo `application/a2a+json`, enrutado desde `rest()` en `:681-682`; se quitó la frase del README que decía que las cuatro operaciones push solo corrían por JSON-RPC. La repetición de la ejecución 2 y la comprobación manual 7 de abajo lo verifican.

**Comprobaciones manuales.** `tck-run/wire_check.py` (salida en `wire-check.txt`), el receptor de webhook en línea cuya salida es `push-check.txt`, y la sonda REST de push-config cuya salida es `wire-check-rest-push.txt` reproducen las afirmaciones en que se basa la clasificación:

| Comprobación | Petición | Respuesta del kit |
|---|---|---|
| 1a | `POST /a2a/jsonrpc/` (lo que envía la etiqueta) | `404 No such path` |
| 1b | `POST /a2a/jsonrpc` (la URL de la tarjeta) | `200`, tarea completada |
| 2a | `CreateTaskPushNotificationConfig` con `task_id` (TCK) | `-32001 TaskNotFound`, `metadata.taskId: ""` |
| 2b | lo mismo con `taskId` (spec 5.5) | configuración devuelta con `id`, `taskId`, `url` |
| 3a | `GetTask` con `history_length: 1` (TCK) | 2 entradas de historial (parámetro ignorado) |
| 3b | `GetTask` con `historyLength: 1` (spec 5.5) | 1 entrada de historial |
| 4a | JSON-RPC `SendMessage`, part `mediaType: application/x-unsupported-tck-type` | `-32005`, ErrorInfo `CONTENT_TYPE_NOT_SUPPORTED` |
| 4b | REST `POST /message:send`, mismo part | `400 INVALID_ARGUMENT`, ErrorInfo `CONTENT_TYPE_NOT_SUPPORTED` |
| 5a | `Content-Type: text/plain`, cuerpo es un `repr` de Python (prueba de la etiqueta) | `-32700 Invalid JSON payload` |
| 5b | `Content-Type: text/plain`, cuerpo es JSON válido (`main` `37d4944`) | `200`, tarea completada (cabecera ignorada) |
| 6 | `SendMessage` con `taskPushNotificationConfig` en línea (Bearer auth, token) | 8 POST de webhook: `Authorization: Bearer tck-test-token`, `Content-Type: application/a2a+json`, `X-A2A-Notification-Token: tok-1`, cuerpos `statusUpdate` WORKING, seis `artifactUpdate`, `statusUpdate` COMPLETED |
| 7a | REST `POST /tasks/{id}/pushNotificationConfigs` (tras la corrección) | `200 application/a2a+json`, config con `id`, `taskId`, `url`, `authentication` |
| 7b, 7c | REST `GET .../{configId}`, `GET .../pushNotificationConfigs` | `200`, la config; `200 {"configs": [...]}` |
| 7d, 7f | REST `GET` de un id de config ausente o borrado | `404`, ErrorInfo `TASK_NOT_FOUND` (misma elección que la rama JSON-RPC, `:608-611`) |
| 7e, 7g | REST `DELETE .../{configId}`, y otra vez | `200 {}` las dos veces (idempotente) |
| 7h | REST `POST` para una tarea desconocida | `404`, ErrorInfo `TASK_NOT_FOUND` |
| 7i, 7j | `PUT` sobre la colección; `DELETE` sobre la colección | `501` de la biblioteca estándar (no hay `do_PUT`, no es una operación A2A); `404 Method not found` |

**Archivos.** `tck-run/serve_kit.py`, `run1-pristine.log`, `run2-jsonrpc-url-patch.log` (tras la corrección), `run2-before-kit-fix.log`, `reports/run1-pristine/`, `reports/run2-jsonrpc-url-patch/` (tras la corrección) y `reports/run2-before-kit-fix/` (cada uno con `compatibility.json`, `compatibility.html`, `tck_report.html`, `junitreport.xml` copiados de `reports/` del clon), `tck-jsonrpc-url.patch`, `wire_check.py`, `wire-check.txt`, `push-check.txt`, `wire-check-rest-push.txt`, `make_summary.py`, `summary.txt` (ejecución 1), `summary-run2-jsonrpc-url-patch.txt` (ejecución 2 tras la corrección), `summary-run2-before-kit-fix.txt`, `server-run1-run2.log` (PID 33757) y `server.log` (PID 53737). Los registros del servidor contienen la línea de arranque del lanzador e idénticos tracebacks `ConnectionResetError` de `http.server.handle_one_request` esperando en una conexión keep-alive que un cliente httpx cerró; el kit sirve HTTP/1.1 keep-alive (`a2a_ref.py:476`) y la biblioteca estándar imprime el reset. Ninguna petición falló por ello.

## 2. Números

De `compatibility.json` (`summary` y `per_transport`) y los totales de pytest:

| | Ejecución 1, etiqueta tal como se publica | Ejecución 2, URL JSON-RPC exacta, kit corregido |
|---|---|---|
| overall_compatibility | 32.3% | 66.7% |
| must_compatibility | 35.4% | 72.0% |
| should_compatibility | 14.3% | 14.3% |
| may_compatibility | 0.0% | 50.0% |
| requisitos PASS / FAIL / SKIPPED / NOT TESTED (de 129) | 30 / 63 / 11 / 25 | 62 / 31 / 11 / 25 |
| MUST pasados / fallados / omitidos (de 114) | 29 / 74 / 11 | 59 / 44 / 11 |
| SHOULD pasados / fallados / omitidos (de 11) | 1 / 10 / 0 | 1 / 10 / 0 |
| MAY pasados / fallados / omitidos (de 4) | 0 / 4 / 0 | 2 / 2 / 0 |
| pytest: pasados / fallados / omitidos / xfailed (265 recogidos) | 70 / 44 / 149 / 2 | 119 / 21 / 125 / 0 |
| transporte jsonrpc: pasados / fallados / omitidos | 12 / 63 / 10 (85) | 66 / 29 / 7 (102) |
| transporte http_json | 59 / 30 / 6 (95) | 65 / 24 / 6 (95) |
| transporte agent_card | 6 / 4 / 0 (10) | 6 / 4 / 0 (10) |
| transporte grpc | 0 / 0 / 72 (72) | 0 / 0 / 72 (72) |

Antes de la corrección del kit, la ejecución 2 daba 113 / 22 / 130 / 0 en pytest y 59 / 30 / 6 en http_json, con los mismos porcentajes y los mismos 129 veredictos. La corrección pasó seis registros HTTP+JSON a PASS (PUSH-CREATE-001, PUSH-CREATE-002, PUSH-GET-001, PUSH-LIST-001, PUSH-DEL-001, PUSH-DEL-002) y quitó cinco omisiones; ningún veredicto cambia porque cada uno de esos seis requisitos sigue fallando en su lado JSON-RPC por el parámetro `task_id` del TCK (clase b, sección 3.2), y un requisito falla si falla cualquier transporte.

Cómo llega el TCK a esto: un requisito es FAIL si falló cualquier registro en cualquier transporte, SKIPPED si todos los registros fueron omisiones, y si no PASS (`tck/reporting/aggregator.py:118-125`); las entradas del registro que ninguna prueba tocó son NOT TESTED (`:154-170`); los porcentajes dividen los requisitos que pasan entre los requisitos que no son ni SKIPPED ni NOT TESTED (`:189-204`). El registro tiene 129 requisitos, 114 MUST, 11 SHOULD, 4 MAY; 23 corren por el runner genérico, el resto necesitan una prueba dedicada.

Dos hechos de contabilidad cambian cómo se leen los números.

1. La etiqueta registra un `pytest.skip()` lanzado dentro del cuerpo de una prueba como fallo. El gancho de red de seguridad en `tests/compatibility/conftest.py:251-297` registra cualquier informe de fase de llamada que no pasó y no llamó a `record()` como FAIL con la tupla de omisión como texto de error (`:271` solo prueba `report.passed`; `:292-297` registra). `main` añade `if report.skipped: return` con el comentario "Auto-recording it as a FAIL would misrepresent it" (`main conftest.py:310-318`). En la ejecución 2, 21 de los 31 requisitos FAIL son de este tipo (sección 3.3). Con la regla de `main` son SKIPPED: PASS 62, FAIL 10, SKIPPED 32, NOT TESTED 25, que es overall 86.1% (62/72), MUST 89.4% (59/66), SHOULD 33.3% (1/3), MAY 66.7% (2/3).
2. La entrada por transporte en `per_requirement[...].transports` es el último registro escrito para ese transporte (`aggregator.py:105-111`). Por eso, un requisito con varias pruebas en un mismo transporte puede mostrar `jsonrpc: PASS` junto a un veredicto FAIL (`JSONRPC-SSE-002`, `HTTP_JSON-ERR-001`, `HTTP_JSON-SVC-001`, `DM-ART-001`, `DM-MSG-001`). Los archivos de resumen llevan por tanto el veredicto como campo de estado y integran los registros por transporte en el campo de transporte.

De los 10 requisitos que fallan la ejecución 2 en una aserción real, ninguno falla por cuenta del kit a nivel MUST: siete son del TCK (clase b: CORE-SEND-003, HTTP_JSON-ERR-001, HTTP_JSON-SVC-001, JSONRPC-SSE-002, PUSH-CREATE-001, CARD-CACHE-003), dos son del guion del agente (clase c: DM-ART-001, DM-MSG-001) y dos son omisiones SHOULD que el kit documenta (clase e: CARD-CACHE-001, CARD-CACHE-002). La sección 4 tiene el registro del defecto del kit.

## 3. Todos los resultados que no son un pass

Classes: (a) kit breaks a v1.0.1 MUST; (b) the TCK expects something the specification does not require or contradicts; (c) the TCK's sample input does not suit the kit agent's story, so the result says nothing about conformance; (d) not supported by design; (e) other. Rows are requirement by transport, as the TCK records them. Test names are from `tests/compatibility/`.

### 3.1 Solo ejecución 1: filas que pasan cuando el cliente JSON-RPC publica en la URL de la tarjeta

Las 32 filas de abajo son clase (b): el TCK envió cada petición JSON-RPC a `<url>/` (`tck/transport/jsonrpc_client.py:104-105, 138-141`; httpx `_client.py:391-409`), el kit respondió `404 No such path` (`a2a_ref.py:549, 560`), y el TCK registró o bien "Operation failed: No such path", o bien "Expected error code -32001 (TaskNotFoundError), got 404" (el `code` del cuerpo 404 leído como código JSON-RPC), o un error de esquema en el cuerpo 404, o una omisión de prerrequisito (`_task_helpers.py:90`) que el gancho convirtió en FAIL. Especificación: `AgentInterface.url` es donde está disponible la interfaz y "Each interface MUST accurately declare its transport protocol and URL" (`specification.md:1990`); nada exige que un servidor sirva también `<url>/`. Comprobación manual 1a/1b. Todas estas son PASS en la ejecución 2.

| Requisito | Nivel | Transporte | Registro de la ejecución 1 |
|---|---|---|---|
| CORE-SEND-001, CORE-SEND-002, CORE-STREAM-001, CORE-STREAM-002, CORE-STREAM-003, CORE-GET-001, CORE-LIST-001, CORE-LIST-002, CORE-LIST-003, CORE-LIST-004, CORE-LIST-005, CORE-CANCEL-002, CORE-EXECUTION-MODE-001, CORE-EXECUTION-MODE-002, CORE-MULTI-001a, CORE-MULTI-002a, CORE-MULTI-003, CORE-MULTI-006, STREAM-ORDER-001, STREAM-SUB-003, JSONRPC-FMT-001, JSONRPC-SSE-001 | MUST | jsonrpc | FAIL |
| CORE-GET-002, CORE-CANCEL-003, CORE-MULTI-004, STREAM-SUB-004 | MUST | jsonrpc | FAIL, "Expected error code -32001, got 404" |
| JSONRPC-ERR-001, JSONRPC-ERR-002 | MUST | jsonrpc | FAIL, el cuerpo 404 validado como objeto de error JSON-RPC ("'status' was unexpected", "404 is not in A2A range") |
| JSONRPC-ERR-003 | MUST | jsonrpc | SKIPPED/FAIL, "error.data is absent" en el cuerpo 404 |
| PUSH-GET-002 | MUST | jsonrpc | FAIL por omisión de prerrequisito |
| CORE-MULTI-001, CORE-MULTI-002 | MAY | jsonrpc | xfailed, "No such path" |

Las filas no pasantes en ambas ejecuciones aparecen una sola vez, en 3.2 o 3.3, con su motivo de la ejecución 2; en la ejecución 1 su lado JSON-RPC también falló primero por la barra (por ejemplo las subpruebas TaskNotFound, cancel y range de `JSONRPC-SSE-002`, que pasan en la ejecución 2). La ejecución 1 también registró `PUSH-CREATE-001` http_json y los lados http_json de los cinco requisitos push CRUD como `404 Method not found`; ese fue el defecto del kit corregido el 2026-10-06 (sección 4), y la ejecución 1 se conserva tal como estaba.

### 3.2 Ejecución 2: filas que fallan en una aserción real

| Requisito | Nivel | Transporte | Clase | Motivo | Evidencia |
|---|---|---|---|---|---|
| CARD-CACHE-001 | SHOULD | agent_card | (e) | The card response has no `Cache-Control` header. The specification says servers SHOULD send one with `max-age` (`spec:2219`); the kit's README documents the omission; the TCK hard-asserts a SHOULD although its README says SHOULD is an `xfail`. | `test_agent_card_caching.py:73-121` (asserts at 98, 121); `a2a_ref.py:531-532, 494-500`; kit `README.md` ("no `Cache-Control` or `ETag` header"); TCK `README.md:66-74` |
| CARD-CACHE-002 | SHOULD | agent_card | (e) | Sin cabecera `ETag`; SHOULD en `spec:2220`; mismo assert duro. | `test_agent_card_caching.py:129-154`; kit `README.md` |
| CARD-CACHE-003 | MAY | agent_card | (b) | No `Last-Modified` header. The specification says MAY (`spec:2221`); a MAY cannot be failed, and the TCK's own policy is to skip MAY tests, yet the test asserts. | `test_agent_card_caching.py:162-187` (assert at 187); `tck/requirements/agent_card.py:212-215` |
| CORE-SEND-003 | MUST | jsonrpc | (b) | El TCK envió un part con `mediaType: application/x-unsupported-tck-type` y el kit respondió `-32005 ContentTypeNotSupportedError` con ErrorInfo, exactamente lo que exige 3.1.1 (`spec:174`, tabla `spec:559`, `spec:1186`). La entrada del registro no tiene `expected_error`, así que el runner genérico trata cualquier error como "Operation failed". Sin cambios en `main`. | `tck/requirements/core_operations.py:95-122` (contrasta `:218-235`, que pone `expected_error`); `test_requirements.py:99-114`; `a2a_ref.py:258-261`; comprobación manual 4a |
| CORE-SEND-003 | MUST | http_json | (b) | Same; the kit answered `400` with ErrorInfo `CONTENT_TYPE_NOT_SUPPORTED`. | wire check 4b; `a2a_ref.py:684-692` |
| DM-ART-001 | MUST | jsonrpc, http_json | (c) | Cuatro pruebas envían prefijos `messageId` `tck-artifact-text`, `-file`, `-file-url`, `-data` y esperan el escenario del SUT que devuelve el texto "Generated text content", un part de archivo llamado `output.txt` de `text/plain`, o los datos `{"key": "value", "count": 42}`. Ese es el contrato del propio SUT del TCK, no el protocolo; test-runner transmite su registro de prueba. Los artefactos del kit pasaron la comprobación de esquema `SendMessageResponse` que también registra DM-ART-001. | `test_artifacts.py:55-71, 97-107, 128-162, 183-216, 237-248`; `sut/a2a-python/sut_agent.py:89-124`; pass de esquema `test_data_model.py:158-187`; `agents.py:113-134` |
| DM-MSG-001 | MUST | jsonrpc, http_json | (c) | Prefix `tck-message-response` expects a bare Message "Direct message response". The specification lets an agent return a Task or a Message (`spec:180`); test-runner always creates a Task. The Message schema check that records DM-MSG-001 passed. | `test_artifacts.py:257-295`; `sut_agent.py:112`; `test_data_model.py:158-187` |
| HTTP_JSON-ERR-001 | MUST | http_json | (b) | La respuesta de error es `Content-Type: application/a2a+json`; la prueba exige la subcadena `application/json`. La especificación dice que `application/a2a+json` SHOULD usarse para peticiones y respuestas REST (`spec:2750`) y su ejemplo 11.6 envía `Content-Type: application/a2a+json` (`spec:2924`). Las otras seis subpruebas HTTP_JSON-ERR-001/002 (forma AIP-193, `code` igual al estado, razón y dominio de ErrorInfo) pasaron. Sin cambios en `main`. | `test_error_handling.py:604-634` (comprobación en 621); `test_problem_details.py:84-116` (comprobación en 101); `tck/requirements/binding_http_json.py:98-110`; `a2a_ref.py:688` |
| HTTP_JSON-SVC-001 | MUST | http_json | (b) | Same substring check on the success response; the schema sub-test passed. The registry text "MUST use Content-Type application/json" contradicts `spec:2750`. | `test_transport_behavior.py:250-261` (check at 260), `:264-278`; `binding_http_json.py:58-70`; `a2a_ref.py:660, 667, 676, 678, 680` |
| JSONRPC-SSE-002 | MUST | jsonrpc | (b) | `test_content_type_not_supported_error` hace POST de `str(payload).encode()`, un `repr` de Python, no JSON, con `Content-Type: text/plain`, y espera `-32005`. El kit responde `-32700 JSONParseError`, que 9.5 define para "The server received invalid JSON" (`spec:2443`). La especificación ata `ContentTypeNotSupportedError` a los parts del mensaje (`spec:559`), no a la cabecera HTTP. `main` `37d4944` envía JSON válido; el kit entonces acepta la petición (comprobación manual 5b) y la prueba se omitiría. Las otras siete subpruebas JSONRPC-SSE-002 pasaron. | `jsonrpc/test_error_codes.py:196-243` (cuerpo en 219-223); `main test_error_codes.py:228`; `a2a_ref.py:566-570`; comprobación manual 5a |
| PUSH-CREATE-001 | MUST | jsonrpc | (b) | The client sends `{"task_id": ..., "id": ..., "url": ...}`; the kit reads `taskId`, finds no task and answers `-32001`. JSON field names MUST be camelCase (`spec:1204-1210`, with `context_id` to `contextId` as the worked example). The same client sends `history_length`, `context_id`, `page_size`, `include_artifacts`; the HTTP+JSON client sends them in camelCase, and with the fixed kit the HTTP+JSON side of this requirement is PASS. Unchanged on `main`. | `tck/transport/jsonrpc_client.py:245-271, 204-212, 214-235`; `http_json_client.py:248-287, 305-316`; `a2a_ref.py:604-607`; wire checks 2a/2b, 3a/3b, 7a |

### 3.3 Ejecución 2: filas que el gancho registró como FAIL tras una omisión en el cuerpo de la prueba

| Requirement | Level | Transport | Class | Reason | Evidence |
|---|---|---|---|---|---|
| CORE-CANCEL-001 | MUST | jsonrpc, http_json | (c) | `create_working_task` sends prefix `tck-input-required` and skips unless the task is in `TASK_STATE_INPUT_REQUIRED`; test-runner completes it ("Expected task state 'TASK_STATE_INPUT_REQUIRED' but got 'TASK_STATE_COMPLETED'"). Cancel of a live task was never attempted. | `_task_helpers.py:55-64, 96-98`; `test_task_lifecycle.py:195`; `sut_agent.py:116` |
| CORE-HIST-001, CORE-HIST-003, CORE-HIST-005, CORE-HIST-006 | SHOULD | jsonrpc, http_json | (c) | Mismo prerrequisito, mediante `create_multiturn_task` / `_with_history` / `create_working_task`. | `test_task_history.py:69, 143, 247, 295`; `_task_helpers.py:107-187` |
| CORE-HIST-002 | MUST | jsonrpc, http_json | (c) | Same. Had it run, the JSON-RPC side would have sent `history_length` (class b) and the kit would have returned the full history (wire check 3a). | `test_task_history.py:104`; `jsonrpc_client.py:211-212` |
| CORE-HIST-004 | MAY | jsonrpc, http_json | (c) | Mismo prerrequisito. | `test_task_history.py:193` |
| CORE-MULTI-005 | MUST | jsonrpc, http_json | (c) | Same prerequisite. | `test_task_lifecycle.py:299` |
| STREAM-ORDER-002, STREAM-ORDER-003, STREAM-ORDER-004 | MUST | jsonrpc, http_json | (c) | Mismo prerrequisito (dos suscripciones en paralelo a una tarea en marcha). | `test_multi_stream.py:158, 184, 224` |
| STREAM-SUB-001 | MUST | jsonrpc | (c) | Same prerequisite. The generic STREAM-SUB-001 check is not run (multi-operation). | `jsonrpc/test_sse_streaming.py:243` |
| STREAM-SUB-002 | MUST | jsonrpc, http_json | (c) | Mismo prerrequisito. El kit sí cierra los flujos `SubscribeToTask` en estados terminales (`a2a_ref.py:367-375`), lo que STREAM-SUB-003 confirmó desde el otro lado (PASS). | `test_task_lifecycle.py:380` |
| PUSH-CREATE-002, PUSH-GET-001, PUSH-LIST-001, PUSH-DEL-001, PUSH-DEL-002 | MUST | jsonrpc | (b) | Each skips when the create call fails; it fails on `task_id` (3.2, PUSH-CREATE-001 jsonrpc). Their HTTP+JSON sides are PASS with the fixed kit (create, get, list, delete, delete-again). | `test_push_notifications.py:159-160, 196-197, 261-262, 293-294, 340-341`; wire check 7 |
| PUSH-DELIVER-001, PUSH-DELIVER-002, PUSH-DELIVER-003 | MUST | jsonrpc, http_json | (c) | `_setup_push_and_trigger` registra el webhook en línea sobre un mensaje `tck-input-required`, y luego envía un seguimiento para "trigger" la entrega. Test-runner completó la tarea con el primer mensaje, así que el seguimiento recibió `UnsupportedOperationError` (el comportamiento que CORE-SEND-002 exige y que pasó) y la prueba se omitió antes de leer su receptor. Las entregas ya habían ocurrido: la comprobación push 6 muestra ocho POST con `Authorization: Bearer <credentials>`, `Content-Type: application/a2a+json` y cuerpos `StreamResponse`, que es lo que las tres pruebas comprueban (`spec:844-860`). | `test_push_notifications.py:370-408` (omite en 406), `:416-516`; `a2a_ref.py:379-391`; `push-check.txt` |

### 3.4 Ejecución 2: requisitos cuyo veredicto es SKIPPED

| Requisito | Nivel | Transporte | Clase | Motivo | Evidencia |
|---|---|---|---|---|---|
| CARD-EXT-001, CARD-EXT-002 | MUST | jsonrpc, http_json | (e) | Etiquetados `agent-card`; el runner genérico omite cuando la tarjeta no declara `extendedAgentCard`. test-runner no lo declara; el deployer sí pero necesita un token, y el TCK no tiene forma de enviarlo. | `test_requirements.py:29-60` |
| CARD-EXT-001, CARD-EXT-002 | MUST | grpc | (d) | No gRPC interface. | `conftest.py:85-140` |
| CORE-CAP-001 | MUST | jsonrpc, http_json | (e) | La prueba negativa ("push config cuando no se admite") no puede correr porque la tarjeta declara `pushNotifications`. | `test_error_handling.py:212-253` (omite en 223, 245) |
| CORE-CAP-002 | MUST | jsonrpc | (e) | Same, for streaming. (CORE-CAP-003, extended card not supported, ran and passed.) | `test_error_handling.py:262-288` (273) |
| CORE-CAP-004 | MUST | jsonrpc, http_json | (e) | La tarjeta no declara ninguna extensión con `required: true`, así que no puede provocarse `ExtensionSupportRequiredError`. | `test_error_handling.py:294-354` (318, 342) |
| GRPC-SVC-001, GRPC-SVC-002, GRPC-META-001, GRPC-ERR-001, GRPC-ERR-002, GRPC-ERR-003 | MUST | grpc | (d) | No gRPC interface; the kit is standard-library only and the card declares none. | `conftest.py:85-140`; `agents.py:11-15` |
| cualquier otro requisito con columna `grpc` (60 requisitos en total llevan `grpc=SKIPPED`) | | grpc | (d) | Lo mismo. | `summary-run2-jsonrpc-url-patch.txt` |

### 3.5 NOT TESTED en la etiqueta

25 requisitos no tienen prueba en `tests/compatibility` y son clase (e), "no existe prueba": AUTH-INTASK-001 a 006, AUTH-SCOPE-001 a 003, AUTH-SERVER-001/002, AUTH-TLS-001/002 (13); BIND-EQUIV-001 a 004 (4); CARD-SIGN-001 a 004 (4); GRPC-SVC-003; VER-CLIENT-001/002, VER-SERVER-001 (3). Dos de estos importan para el kit: BIND-EQUIV-* es donde se habría detectado el defecto del kit de la sección 4…

### 3.6 Omisiones de pytest en la ejecución 2, por causa (125)

68 transporte gRPC no configurado (d); 25 prerrequisito `tck-input-required` (c); 5 pruebas CRUD de push en JSON-RPC tras el fallo de creación por `task_id` (b); 6 seguimientos de entrega push (c); 6 filas de capacidad `agent-card` para CARD-EXT (e); 12 pruebas negativas que la tarjeta hace imposibles, incluida `test_content_type_not_supported_returns_415`, que se omitió porque el kit aceptó un cuerpo JSON válido enviado como `text/plain` (e); 3 parámetros de marcador "No requirements at this level" del runner genérico (e). Antes de la corrección del kit eran 130: las cinco omisiones HTTP+JSON de CRUD push tras el fallo de creación `404 Method not found` ya no están. La ejecución 1 tuvo 149: las extra eran todas causas de la barra (25 omisiones de prerrequisito, 5 de artefacto, 3 de push, 3 de error-info, 2 de SSE, 1 de orden, 1 de comportamiento de transporte) más las cinco omisiones HTTP+JSON de push, menos las 13 omisiones de prerrequisito JSON-RPC que la ejecución 2 alcanza.

### 3.7 Passes que hay que leer con cuidado

`PUSH-GET-002` (jsonrpc) pasó porque el parámetro `task_id` hizo que el kit respondiera TaskNotFound para toda config, no porque comprobara el id de config. `CORE-MULTI-006` pasó por la comprobación de estado terminal, no por el desajuste de contextId, porque el TCK usa una tarea completada (`sdk-splits.md` B10). `VER-SERVER-003` pasó porque el TCK acepta un resultado o un error para un `A2A-Version` vacío; el kit devuelve `VersionNotSupportedError` (`a2a_ref.py:524-527`), que es una lectura defendible de 3.6.2 pero no la de "tratar como 0.3". `CORE-LIST-001` a `005` pasaron con el kit ignorando el `context_id`, `page_size` e `include_artifacts` en snake_case que envió el TCK, así que solo se comprobó el esquema de respuesta.

### 3.8 Totales por clase

Contando filas como requisito por transporte en ambas ejecuciones (las 32 filas de barra de la ejecución 1 más las 143 filas no pasantes de la ejecución 2, NOT TESTED contado una vez cada uno): (a) 0, (b) 44, (c) 35, (d) 60, (e) 36; 175 filas. Antes de la corrección del kit el mismo recuento era (a) 6 y 181 filas. Por requisito, nada falla por cuenta del kit a nivel MUST; quedan dos SHOULD (`CARD-CACHE-001/002`).

## 4. Defectos del kit

Ninguno queda a nivel MUST.

Uno se encontró en la ejecución 2 previa y se registra aquí porque la ejecución 1 todavía lo muestra. **El binding HTTP+JSON no servía las cuatro operaciones de configuración de notificaciones push.** El `Handler.rest()` previo enrutaba `message:send`, `message:stream`, `tasks`, `tasks/{id}`, `tasks/{id}:subscribe`, `tasks/{id}:cancel` y `extendedAgentCard`, y nada bajo `tasks/{id}/pushNotificationConfigs`; el README lo decía. La tarjeta declara tanto `JSONRPC` como `HTTP+JSON` con `capabilities.pushNotifications: true`, y 5.1 dice "When an agent supports multiple protocols, all supported protocols MUST: Identical Functionality: Provide the same set of operations and capabilities" (`spec:1145-1149`); 5.3 y 11.3.3 dan las formas REST (`spec:1163-1166`, `spec:2797-2800`). Observado como `PUSH-CREATE-001` http_json FAIL (`[404] Method not found`) y cinco omisiones dependientes.

Corregido en el kit el 2026-10-06: `a2a_ref.py` ganó `rest_push()` (`:626-648`) con `POST /tasks/{id}/pushNotificationConfigs` (el cuerpo es la config; `find` y luego `add_push`), `GET /tasks/{id}/pushNotificationConfigs/{configId}`, `GET /tasks/{id}/pushNotificationConfigs` (`prune({"configs": ...})`) y `DELETE /tasks/{id}/pushNotificationConfigs/{configId}`, tras la guarda de capacidad `pushNotifications` (`:630-631`) y respondiendo `application/a2a+json`; `rest()` despacha a ella en `:681-682`; se quitó la frase del README. Verificado por la repetición de la ejecución 2 (PUSH-CREATE-001, PUSH-CREATE-002, PUSH-GET-001, PUSH-LIST-001, PUSH-DEL-001 y PUSH-DEL-002 PASS en http_json; pytest 119 pasados, frente a 113) y por la comprobación manual 7 (create, get, list, id ausente 404, delete, get-tras-delete 404, delete-otra-vez 200, tarea desconocida 404).

No son defectos bajo la definición de (a), pero merecen una línea en el manual: la respuesta de la tarjeta no lleva `Cache-Control` ni `ETag` (`spec:2219-2220`, SHOULD; el README del kit lo documenta), y `GetTask` y `ListTasks` no aceptan nombres de parámetro snake_case, lo cual es correcto bajo 5.5 pero significa que un cliente que los envía recibe los valores por omisión en silencio en vez de un `InvalidParamsError`.

## 5. Dónde el TCK se aparta de v1.0.1, en orden de efecto aquí

1. Las peticiones JSON-RPC van a `<url>/`, no a la `url` de la tarjeta (`jsonrpc_client.py:104-105, 138-141`; httpx `_merge_url`). Cuesta 63 de los 85 registros JSON-RPC de la ejecución 1; `main` solo sigue redirecciones.
2. El cliente JSON-RPC envía parámetros snake_case (`task_id`, `history_length`, `context_id`, `page_size`, `include_artifacts`) contra el MUST camelCase de 5.5 (`spec:1204`); el cliente REST envía camelCase. Con el kit corregido esta es la única razón por la que fallan PUSH-CREATE-001 y los cinco requisitos push que le siguen, y habría neutralizado CORE-HIST-002 y los filtros de CORE-LIST. Sin cambios en `main`.
3. El Content-Type de éxito y error debe contener `application/json` (`binding_http_json.py:58-70, 98-110`; comprobaciones en `test_transport_behavior.py:260`, `test_error_handling.py:621`, `test_problem_details.py:101`) contra el SHOULD `application/a2a+json` de 11.1 (`spec:2750`). Falla HTTP_JSON-SVC-001 y HTTP_JSON-ERR-001 para un servidor que sigue la especificación. Sin cambios en `main`.
4. CORE-SEND-003 no lleva `expected_error`, así que el `ContentTypeNotSupportedError` exigido cuenta como fallo (`core_operations.py:95-122`).
5. La prueba de Content-Type incorrecto envía un `repr` de Python y espera `-32005` donde 9.5 dice `-32700` (`test_error_codes.py:219-223`); corregido en `main` (`37d4944`), tras lo cual la respuesta aceptante del kit hace que la prueba se omita.
6. Las pruebas SHOULD y MAY de caché de tarjeta fallan de forma dura en vez de `xfail`/omitir (`test_agent_card_caching.py:98, 121, 154, 187`), contra el propio `README.md:66-74` del TCK.
7. Un `pytest.skip()` en el cuerpo de una prueba se registra como FAIL (`conftest.py:251-297`); corregido en `main` (`conftest.py:310-318`). Convierte 21 requisitos omitidos en fallos en la ejecución 2.
8. Latente aquí, de `tck/requirements/base.py:269-331`: `TaskNotCancelableError` 409 (spec 400, `spec:1183`), `ContentTypeNotSupportedError` 415 (spec 400, `spec:1186`), `InvalidAgentResponseError` 502 (spec 500), y `UNIMPLEMENTED` para tres errores que la spec mapea a `FAILED_PRECONDITION`. El kit usa los códigos de la spec (`a2a_ref.py:20-33`); la única prueba que toca esto aceptó 404 para una tarea inexistente (`test_http_status.py:78-104`), y la prueba del 415 se omitió.
