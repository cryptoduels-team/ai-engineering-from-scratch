# Pruebas de conformidad

> a2a-tck califica un servidor contra v1.0.0 en tres bindings, y una ejecución contra el kit de capturas muestra qué fallos son del servidor y cuáles son del TCK.

El 2026-10-06 el `test-runner` del kit sirvió en el puerto 41251 para dos ejecuciones de a2a-tck 1.0.0.alpha2. La primera ejecución, con el TCK tal como está publicado, anotó 32.3 por ciento. La segunda, tras un cambio de dos líneas en el cliente JSON-RPC del TCK, anotó 66.7 por ciento. Al terminar esta sección puedes correr el TCK contra tu servidor y distinguir un fallo real de un defecto en la prueba.

## Correr a2a-tck

El TCK es un proyecto pytest. Lee `{sut-host}/.well-known/agent-card.json`, construye un cliente por cada entrada de `supportedInterfaces`, y corre cada prueba en cada binding que declara la card. Revisa la rama `v1.0.0`, no el parche 1.0.1 que fija este manual.

```bash
git clone --filter=blob:none https://github.com/a2aproject/a2a-tck.git
cd a2a-tck
git checkout 1.0.0.alpha2
uv venv && source .venv/bin/activate
uv pip install -e .
./run_tck.py --sut-host http://localhost:9999
```

`run_tck.py` arma un comando pytest, y `--transport`, `--level`, y `--webhook-host` lo afinan. Una prueba `MUST` es un fallo duro. Una prueba `SHOULD` es un `xfail`, y una prueba `MAY` se salta cuando la card no declara la capacidad. `compatibility.json` guarda un veredicto por requisito, y los porcentajes cuentan solo PASS y FAIL.

## Lo que mostró la ejecución del kit

En la primera ejecución, 63 de los 85 registros JSON-RPC fallaron por una razón. El cliente JSON-RPC del TCK hace POST a la `url` de la card más una barra final, y el kit responde HTTP 404 a esa ruta. La segunda ejecución hizo POST a la `url` exacta y alcanzó 62 PASS, 31 FAIL, 11 SKIPPED, y 25 NOT TESTED de 129 requisitos. Los 72 registros gRPC quedaron saltados, porque el kit no tiene interface gRPC.

De los 31 fallos, 21 son saltos dentro del cuerpo de una prueba, que el tag registra como FAIL y `main` registra como SKIPPED. La mayoría espera una tarea detenida en `TASK_STATE_INPUT_REQUIRED`, cosa que `test-runner` nunca hace. Con la regla de `main` la ejecución lee 62 PASS, 10 FAIL, y 32 SKIPPED, o 86.1 por ciento.

Uno de los diez era del kit. Su `Handler.rest` no servía ninguna ruta bajo `tasks/{id}/pushNotificationConfigs`, aunque la card declara `pushNotifications` en ambos bindings JSON. Todo binding declarado debe ofrecer las mismas operaciones {{spec §5.1}}. El kit ahora sirve esas cuatro rutas, y los seis registros de push HTTP+JSON pasan. Cada requisito aun falla en su lado JSON-RPC, donde el TCK envía `task_id` en vez de `taskId`.

Dos fallos `SHOULD` son de los headers `Cache-Control` y `ETag` que faltan en la card {{spec §8.6}}. El resto son del TCK mismo, o de sus entradas de ejemplo.

```listing
title: seis requisitos de push tras el arreglo del kit
source: research/tck-summary.txt
lang: text
note: Una línea por requisito: su id, su nivel, el veredicto en cada binding, y el veredicto que registra el TCK. Los seis registros HTTP+JSON pasan. Los registros JSON-RPC fallan por los parámetros snake_case del TCK, así que el TCK registra cada requisito como FAIL.
---
PUSH-CREATE-001 MUST grpc=SKIPPED,http_json=PASS,jsonrpc=FAIL FAIL
PUSH-CREATE-002 MUST grpc=SKIPPED,http_json=PASS,jsonrpc=FAIL FAIL
PUSH-DEL-001 MUST grpc=SKIPPED,http_json=PASS,jsonrpc=FAIL FAIL
PUSH-DEL-002 MUST grpc=SKIPPED,http_json=PASS,jsonrpc=FAIL FAIL
PUSH-GET-001 MUST grpc=SKIPPED,http_json=PASS,jsonrpc=FAIL FAIL
PUSH-GET-002 MUST grpc=SKIPPED,http_json=PASS,jsonrpc=PASS PASS
PUSH-LIST-001 MUST grpc=SKIPPED,http_json=PASS,jsonrpc=FAIL FAIL
```

[Nuestro registro de la ejecución](manuals/a2a-101/research/tck-run.md) clasifica cada fila.

## Dónde se aparta el TCK de v1.0.1

| Lo que espera el TCK | Lo que dice la especificación | Efecto en el kit |
|---|---|---|
| Peticiones JSON-RPC en `<url>/` | la interface está en `url` {{spec §8.3.1}} | 63 registros en la ejecución 1 |
| Parámetros snake_case como `task_id` y `history_length` en JSON-RPC | Los nombres de campo JSON DEBEN ser camelCase {{spec §5.5}} | `PUSH-CREATE-001` falla en JSON-RPC, `GetTask` ignora `history_length` |
| Un `Content-Type` que contenga `application/json` en REST | Debería usarse `application/a2a+json` {{spec §11.1}} | `HTTP_JSON-SVC-001` y `HTTP_JSON-ERR-001` fallan |
| Cualquier error en `CORE-SEND-003` cuenta como fallo | Un part no soportado recibe `ContentTypeNotSupportedError` {{spec §3.3.2}} | falla en ambos bindings |
| HTTP 409 para `TaskNotCancelableError`, 415 para `ContentTypeNotSupportedError`, 502 para `InvalidAgentResponseError`, y gRPC `UNIMPLEMENTED` para tres errores | 400, 400, 500, y `FAILED_PRECONDITION` {{spec §5.4}} | no se alcanza en esta ejecución |
| Una aserción dura en las pruebas de caché `SHOULD` y `MAY` | `SHOULD` es un `xfail` en el README del TCK mismo | tres fallos de caché de card |

[Errores](#s-errors) tiene el mapeo completo.

## Lo que el TCK no prueba

Cinco comportamientos que separan a los SDK nunca corren. El verbo subscribe REST (B1): el cliente siempre envía POST. La paginación (B5): una llamada `ListTasks`, revisada solo contra el schema. Un `append` a un artifact desconocido (B11): ninguna prueba envía una actualización de artifact. La tarea de otro llamante (B12): `AUTH-SCOPE-001` a `003` no tienen prueba. Un `messageId` reenviado (B14): cada prueba genera un id nuevo.

Los 25 requisitos NOT TESTED también cubren la autorización dentro de la tarea, TLS, firmas de card, equivalencia de bindings, y el header de versión del cliente. [Requisitos de seguridad](#s-security-requirements) y [cards firmadas](#s-extended-cards-and-signatures) dan esas reglas.

## Tres herramientas más

a2a-inspector es un depurador de navegador. Trae una card, revisa su estructura, envía mensajes, y muestra cada evento. Su única versión, `v0.1.0`, es anterior a 1.0 y requiere un `url` de nivel superior. Usa `main`, que acepta payloads 0.3 y 1.0 y construye su cliente desde la primera interface de la card. Corre `uv sync` y `npm install` en `frontend`, luego `bash scripts/run.sh`, y abre `http://127.0.0.1:5001`. No decide nada sobre conformidad.

a2a-cli es el cliente de línea de comandos oficial, `v0.3.0`, construido sobre a2a-go. `a2a card get <url>` lee una card, y `a2a send -a <url> "text"` envía un mensaje, con `--stream` o `--async`. `a2a task get`, `list`, `cancel`, y `subscribe` cubren el resto, y `--svc-param A2A-Version=0.3` fija un header a mano. Es un cliente, no un calificador.

a2a-itk no tiene versión publicada. Es un harness multi-SDK: cada agente reenvía una instrucción anidada al siguiente par por el binding del escenario. `uv run run_tests.py` corre el conjunto incluido. Su `known_failures.yaml` registra el split de B1: el cliente Rust envía `GET`, y el servidor .NET acepta solo `POST`.

```takeaways
- Lee `compatibility.json` por requisito, no el porcentaje.
- Espera que el TCK haga POST de las peticiones JSON-RPC a la URL de la card más una barra final.
- Trata un fallo de content-type o snake_case como del TCK hasta que cambien sus pruebas.
- Prueba tú mismo el acotado por dueño, los mensajes duplicados, y los appends de artifact.
```

Sources: spec §3.3.2, §5.1, §5.4, §5.5, §8.3.1, §8.6, §11.1 (research/sources/specification.md); the TCK run of 2026-10-06 (research/tck-run.md, research/tck-summary.txt); a2a-tck at tag 1.0.0.alpha2 (README.md, run_tck.py, tck/requirements/base.py, tck/transport/jsonrpc_client.py, tests/compatibility/conftest.py) and main 263b9cf; a2a-inspector main 8aa0646 (README.md, backend/validators.py, backend/app.py); a2a-cli v0.3.0 (README.md, internal/README.md, specification/SPEC.md); a2a-itk main b57c533 (README.md, matrix.yaml, known_failures.yaml); capture/a2a_ref.py, capture/agents.py, capture/README.md