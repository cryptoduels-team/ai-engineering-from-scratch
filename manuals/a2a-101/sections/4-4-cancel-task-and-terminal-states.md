# CancelTask y estados terminales

> Cuatro estados terminales terminan una tarea, el agente escoge tres de ellos y CancelTask pide el cuarto, y ninguna llamada posterior saca a una tarea de uno.

El planner le pide a `test-runner` que corra las pruebas unitarias en el commit `9f3c2e1`. Una prueba falla, y la tarea vuelve en `TASK_STATE_COMPLETED`. Un planner que solo lee el estado despliega código roto, y uno que lee el artifact detiene el release.

Al terminar esta sección puedes distinguir los cuatro finales, llamar a `CancelTask`, y predecir qué responde una tarea terminada.

## Estados terminales

**Estado terminal:** uno de los cuatro estados que terminan una tarea: `TASK_STATE_COMPLETED`, `TASK_STATE_FAILED`, `TASK_STATE_CANCELED` y `TASK_STATE_REJECTED`. El proto marca cada uno como terminal {{proto TaskState}}.

Una tarea terminal no cambia nunca más: una vez completada, cancelada, rechazada o fallida, no puede reiniciarse {{docs life-of-a-task}}. [La figura](#fig-task-endings) pone los cuatro finales lado a lado.

```figure
id: fig-task-endings
kind: comparison
title: cuatro formas en que termina una tarea
claim: El agente escogió tres de estos finales y el cliente uno, y una vez que termina una tarea, el servidor rechaza cualquier mensaje o cancelación posterior.
caption: Cada tarjeta es una tarea del kit: quién escogió el final, el mensaje de status final, y los artifacts que quedan. Las filas de abajo muestran qué responde la tarea cancelada después. Los ids se acortan a 8 caracteres. From capture/out/03-blocking-task.http, 09-failed.http, 10-cancel.http, and 08-rejected.http.
```

## Los tres finales del agente

La tarea `3d8f7801` corrió la suite en `9f3c2e1`. Una de doce pruebas falló, y la tarea aun así terminó en `TASK_STATE_COMPLETED`:

```listing
title: una tarea completada que reporta una prueba fallida
source: capture/out/03-blocking-task.http
lang: json
note: Recortado al estado, el mensaje de status y el inicio del part de datos summary.json.
---
    "task": {
      "id": "3d8f7801-f421-4e4e-aa2d-8b6da17d9281",
      …
        "state": "TASK_STATE_COMPLETED",
        …
              "text": "1 failed, 11 passed"
      …
          "artifactId": "summary",
          "name": "summary.json",
          "parts": [
            {
              "data": {
                "passed": 11,
                "failed": 1,
```

Completed significa que la tarea terminó con éxito {{proto TaskState}}, y el trabajo era correr la suite. Si el código está bien es un resultado, y los resultados viajan en artifacts {{spec §3.7}}. El planner del kit lee el conteo `failed` en `summary.json` antes de un deploy.

El commit `deadbee` no existe, así que la tarea `8ae21dcb` terminó en `TASK_STATE_FAILED`, que significa que la tarea terminó con un error {{proto TaskState}}. La misma petición falla igual, así que arregla la entrada e inicia una tarea nueva. Si el agente se cae, el SDK de referencia almacena la tarea como fallida, aun así un envío bloqueante recibe un error {{sdk src/a2a/server/agent_execution/active_task.py}}. Trata ese error como un resultado desconocido.

El planner le pidió a `deployer` un deploy a producción. La tarea `23cf3710` fue directa a `TASK_STATE_REJECTED`, que significa que el agente decidió no hacer la tarea {{proto TaskState}}. Un loop que para solo en completed, failed y canceled hace poll de una tarea rechazada por siempre. La misma petición recibe la misma negativa, así que sigue el mensaje de status: "Production deploys are outside this agent's policy. Use the release train."

## CancelTask

**CancelTask:** la operación que le pide al servidor detener una tarea, dado su `id` {{proto CancelTaskRequest}}. La tarea `f22ed7af` corría la suite completa cuando el planner la llamó. La respuesta fue la tarea en `TASK_STATE_CANCELED`, con los dos chunks de log que ya había escrito.

Una cancelación es una petición: el servidor intenta cancelar la tarea, pero el éxito no está garantizado {{spec §3.1.5}}. La especificación no dice qué estados sin terminar debe cancelar un servidor. El SDK de referencia cancela cualquier tarea que no sea terminal {{sdk src/a2a/server/request_handlers/default_request_handler_v2.py}}.

Un segundo `CancelTask` recibe `TaskNotCancelableError`, `-32002`, del kit y del SDK de referencia {{sdk src/a2a/server/request_handlers/default_request_handler_v2.py}}, como §3.1.5 lista para una tarea terminada {{spec §3.1.5}}. La sección 3.3.1 discrepa: llama idempotente a Cancel Task, así que varias cancelaciones tienen el mismo efecto {{spec §3.3.1}}. Un reintento sobre una tarea borrada puede devolver `TaskNotFoundError` {{spec §3.3.1}}.

Así que tras una cancelación que da error, llama a `GetTask`. Canceled significa que una cancelación anterior funcionó, otro estado terminal que la tarea terminó primero, y running que el servidor no puede detenerla {{spec §3.1.5}}.

## Llamadas sobre una tarea terminada

Una tarea terminada aun responde. `GetTask` devuelve la tarea final {{spec §3.1.3}}. `SendMessage` con su `taskId` recibe `UnsupportedOperationError`, `-32004` {{spec §3.1.1}}, y `SubscribeToTask` recibe el mismo error {{spec §3.1.6}}. `CancelTask` recibe `TaskNotCancelableError` {{spec §3.1.5}}. `UnsupportedOperationError` también cubre fallos no relacionados, así que lee sus detalles, como explica [Errores](#s-errors).

Los SDK oficiales envían el mismo error, con dos diferencias en los otros bindings:

| SDK | JSON-RPC | HTTP+JSON | gRPC |
|---|---|---|---|
| a2a-python 1.2.2 {{sdk src/a2a/server/agent_execution/active_task.py}} {{sdk src/a2a/utils/errors.py}} | `-32004` | `400` | `FAILED_PRECONDITION` |
| a2a-go {{sdk-go a2asrv/agentexec.go at v2.6.0}} | `-32004` | `400` | `FAILED_PRECONDITION` |
| a2a-java {{sdk-java server-common/src/main/java/org/a2aproject/sdk/server/requesthandlers/DefaultRequestHandler.java at v1.4.0.Final}} | `-32004` | `400` | `UNIMPLEMENTED` |
| a2a-js {{sdk-js src/server/request_handler/default_request_handler.ts at v1.3.0}} | `-32004` | `400` | `FAILED_PRECONDITION` |
| a2a-dotnet {{sdk-dotnet src/A2A/Server/A2AServer.cs at v1.0.0-preview2}} | `-32004` | `400`, con un cuerpo problem-details | ninguno en esta versión |
| a2a-rs {{sdk-rust a2a-server/src/handler.rs at a2a-server-lf-v0.5.1}} | `-32004` | `400` | `FAILED_PRECONDITION` |

a2a-java responde gRPC con `UNIMPLEMENTED` donde §5.4 mapea el error a `FAILED_PRECONDITION` {{spec §5.4}}. a2a-go en su modo cluster experimental responde `InvalidParamsError`, `-32602`, en cambio {{sdk-go internal/taskexec/distributed_manager.go at v2.6.0}}.

Para seguir, inicia una tarea nueva en el mismo contexto, nombrando la terminada en `referenceTaskIds` {{spec §3.4.3}}, como muestra [contextId](#s-context-id).

```takeaways
- Detén todo loop de espera o poll en los cuatro estados terminales, incluido `TASK_STATE_REJECTED`.
- Lee los artifacts para el resultado, porque una ejecución de pruebas completada puede llevar una prueba fallida.
- Tras una cancelación que dé error, llama a `GetTask` y actúa según el estado que devuelva.
- Inicia una tarea nueva en el mismo contexto, con `referenceTaskIds`, en vez de mensaje a una tarea terminada.
```

Sources: spec §3.1.1, §3.1.3, §3.1.5, §3.1.6, §3.3.1, §3.4.3, §3.7, §5.4 (research/sources/specification.md); proto TaskState, CancelTaskRequest (research/sources/a2a.proto); docs life-of-a-task (research/sources/docs.md); sdk src/a2a/server/agent_execution/active_task.py, src/a2a/server/request_handlers/default_request_handler_v2.py, src/a2a/utils/errors.py (a2a-python 1.2.2); sdk-go a2asrv/agentexec.go, internal/taskexec/distributed_manager.go (a2a-go v2.6.0); sdk-java server-common/src/main/java/org/a2aproject/sdk/server/requesthandlers/DefaultRequestHandler.java (a2a-java v1.4.0.Final); sdk-js src/server/request_handler/default_request_handler.ts (a2a-js v1.3.0); sdk-dotnet src/A2A/Server/A2AServer.cs (a2a-dotnet v1.0.0-preview2); sdk-rust a2a-server/src/handler.rs (a2a-rs a2a-server-lf-v0.5.1); capture/out/03-blocking-task.http, 08-rejected.http, 09-failed.http, 10-cancel.http, 14-resubscribe.http; capture/planner.py