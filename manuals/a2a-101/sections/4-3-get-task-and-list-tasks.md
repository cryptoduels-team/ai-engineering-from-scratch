# GetTask y ListTasks

> `GetTask` y `ListTasks` son tu camino de recuperación, y ambos siguen reglas exactas sobre qué partes de una tarea dejan fuera.

El stream del planner a `deployer` se cae. Un webhook dice que una ejecución de pruebas terminó. El planner se reinicia con nada más que ids de tarea en su log. En cada caso el siguiente paso es el mismo: pedirle al agente la tarea que tiene almacenada.

Al terminar esta sección puedes obtener el historial que necesitas, paginar las tareas de un agente, y explicar un campo que falte.

## GetTask devuelve la tarea almacenada

`GetTask` toma el `id` de la tarea y un `historyLength` opcional {{proto GetTaskRequest}}. Devuelve el `Task` tal como lo guarda el servidor: status, artifacts e historial.

Un id que no se te permite ver recibe `TaskNotFoundError` {{spec §3.1.3}}, así que una respuesta not-found nunca prueba que una tarea se haya ido.

## historyLength

**Historial:** los mensajes que una tarea ha guardado, aparte del mensaje de status actual. El parámetro `historyLength` fija cuántos lleva una respuesta, con el mismo significado en toda operación {{spec §3.2.4}}:

- Sin fijar: sin límite. El servidor devuelve su cantidad default de historial, que decide la implementación y puede ser todo él {{spec §3.2.4}}.
- Un número por encima de cero: a esa cantidad como máximo de mensajes recientes del historial de la tarea {{spec §3.2.4}}.
- Cero: sin historial, y el campo `history` debería dejarse fuera {{spec §3.2.4}}.

Con `historyLength` 1, el kit devuelve solo el mensaje más nuevo de la tarea de revisión:

```listing
title: GetTask con historyLength 1
source: capture/out/13-history.http
lang: json
note: Los envelopes JSON-RPC, los ids de la respuesta, el status y los artifacts, y los ids dentro del mensaje están recortados.
---
  "method": "GetTask",
  "params": {
    "id": "e5c95b09-6d4b-4b3b-8693-91e81472d12f",
    "historyLength": 1
  }
…
    "history": [
      {
        "messageId": "8f9ee658-e185-409a-9294-8d4d97ef77bb",
        …
        "role": "ROLE_AGENT",
        "parts": [
          {
            "text": "Comparing the diff against main"
          }
        ]
      }
    ],
```

Ese mensaje no es lo más nuevo que dijo el agente. El mensaje de status final, "2 findings", se queda en `status.message`. En el kit y en el SDK de referencia, un mensaje de status entra a `history` solo cuando uno más nuevo lo reemplaza {{sdk src/a2a/server/tasks/task_manager.py}}. Lee `history` y `status.message` juntos.

El servidor también puede aplicar un límite inferior {{proto GetTaskRequest}}, y el historial no tiene por qué guardar cada mensaje {{spec §3.7}}. El caso sin fijar depende de la implementación, y los SDK también leen 0 y un valor negativo de formas distintas:

| SDK | `historyLength` sin fijar (unset) | 0 | por debajo de 0 |
|---|---|---|---|
| a2a-python 1.2.2 | todo el historial en ambas operaciones | un array `history` vacío | `InvalidParamsError` {{sdk src/a2a/utils/task.py}} |
| a2a-go | todo el historial en `GetTask`, los últimos 100 mensajes en `ListTasks` | el campo se omite | el campo se omite {{sdk-go a2asrv/handler.go at v2.6.0}} |
| a2a-java | todo el historial en `GetTask`, ninguno en `ListTasks` | una lista vacía | `InvalidParamsError` {{sdk-java requesthandlers/DefaultRequestHandler.java at v1.4.0.Final}} |
| a2a-js | todo el historial en ambas operaciones | el campo se omite | omitido sobre JSON-RPC, HTTP 400 sobre REST {{sdk-js src/server/request_handler/default_request_handler.ts at v1.3.0}} |
| a2a-dotnet | todo el historial en ambas operaciones | un array vacío en `GetTask`, sin campo en `ListTasks` | `InvalidParamsError` sobre JSON-RPC {{sdk-dotnet src/A2A/Server/A2AServer.cs at v1.0.0-preview2}} |
| a2a-rs | todo el historial en ambas operaciones | un historial vacío | un historial vacío {{sdk-rust a2a-server/src/task_store/mod.rs at a2a-server-lf-v0.5.1}} |

## ListTasks devuelve páginas, lo más nuevo primero

`ListTasks` filtra por `contextId`, `status` y `statusTimestampAfter`, y forma la página con `pageSize`, `pageToken`, `historyLength` e `includeArtifacts` {{proto ListTasksRequest}}. Devuelve solo las tareas que el cliente autenticado puede ver {{spec §3.1.4}}, bajo cuatro reglas:

- Tamaño: sin `pageSize`, una página guarda como máximo 50 tareas {{proto ListTasksRequest}}, y el máximo es 100.
- Orden: las tareas deben venir ordenadas por su timestamp de status, la actualización más nueva primero {{spec §3.1.4}}.
- Token: la respuesta debe contener siempre `nextPageToken` {{spec §3.1.4}}. En la última página guarda la cadena vacía.
- Artifacts: cuando `includeArtifacts` es false, que es el default, el campo `artifacts` debe dejarse fuera por completo {{spec §3.1.4}}.

El kit le pide a `test-runner`, que guarda cinco tareas, `pageSize` 2 y `historyLength` 0:

```listing
title: la primera página de ListTasks
source: capture/out/12-list-tasks.http
lang: json
note: Cada tarea está recortada a su id, estado y timestamp de status, y el token está recortado tras sus primeros 44 caracteres.
---
    "tasks": [
      {
        "id": "f22ed7af-848d-4f4d-8cd1-3204d1e1bbaf",
        …
          "state": "TASK_STATE_CANCELED",
          …
          "timestamp": "2026-10-06T09:00:03.750Z"
      …
        "id": "8ae21dcb-7449-4d90-82a6-ac01b20fd782",
        …
          "state": "TASK_STATE_FAILED",
          …
          "timestamp": "2026-10-06T09:00:03.000Z"
      …
    ],
    "nextPageToken": "eyJ0cyI6IjIwMjYtMTAtMDZUMDk6MDA6MDMuMDAwWiIs…",
    "pageSize": 2,
    "totalSize": 5
```

La segunda página guarda las ejecuciones completadas `728ba084` y `d0c28826`. Ninguna página lleva `artifacts`, aunque ambas ejecuciones completadas almacenaron un log y un summary. Una tercera petición filtra por `TASK_STATE_CANCELED` y obtiene una tarea, un `pageSize` de 50, y un `nextPageToken` vacío. [La figura](#fig-history-and-pages) dibuja las páginas junto a los regímenes de historial.

```figure
id: fig-history-and-pages
kind: structure
title: regímenes de historial y páginas de lista
claim: `GetTask` recorta el historial a los mensajes más nuevos que pides, y `ListTasks` devuelve páginas de lo más nuevo primero que dejan fuera los artifacts hasta que los pides.
caption: Arriba, el historial almacenado de la tarea e5c95b09 y lo que devuelve cada `historyLength`. Abajo, las cinco tareas de test-runner en orden de lista, agrupadas en las páginas que pidió el kit. Los ids se acortan a 8 caracteres. From capture/out/13-history.http, 04-polling.http, and 12-list-tasks.http.
```

La especificación exige paginación por cursor y no le da formato al token {{spec §3.1.4}}, así que cada SDK hace el suyo:

| SDK | Token | Tamaño de página | Última página |
|---|---|---|---|
| a2a-python 1.2.2 | base64 URL-safe de un cursor JSON con el timestamp de status y el id de tarea {{sdk src/a2a/utils/task.py}} | 50 por defecto, 1 a 100 o error -32602 | `""` |
| a2a-go | base64 URL-safe de la hora de actualización y el id de tarea {{sdk-go a2asrv/taskstore/inmemory.go at v2.6.0}} | 50 por defecto, 1 a 100 o error -32600 | `""` |
| a2a-java | texto simple, la hora de status en milisegundos de epoch, dos puntos, y el id de tarea {{sdk-java util/PageToken.java at v1.4.0.Final}} | 50 por defecto, 1 a 100 o error -32602 | `""` |
| a2a-js | base64 del timestamp de status, una barra, y el id de tarea {{sdk-js src/server/utils.ts at v1.3.0}} | 50 por defecto, 1 a 100 o error -32602 | `""` |
| a2a-dotnet | un offset decimal como `50` {{sdk-dotnet src/A2A/Server/InMemoryTaskStore.cs at v1.0.0-preview2}} | 50 por defecto, y solo JSON-RPC rechaza un tamaño fuera de 1 a 100 | `""` |
| a2a-rs | un offset decimal sobre tareas ordenadas por id, en contra de la regla de orden de arriba {{sdk-rust a2a-server/src/task_store/inmemory.rs at a2a-server-lf-v0.5.1}} | 50 por defecto, y un tamaño por encima de 100 se recorta a 100 | `""` |

## Envía todos los parámetros

La tercera petición no envía `historyLength` y obtiene el historial completo, como haría el SDK de referencia {{sdk src/a2a/server/request_handlers/default_request_handler_v2.py}}. Con 0, el SDK devuelve un array `history` vacío donde la especificación pide que no haya campo {{sdk src/a2a/server/routes/common.py}}. Así que trata igual un `history` que falte y uno vacío.

Devuelve exactamente el token que te dieron. La guía de migración llama a estos campos `cursor`, `limit` y `nextCursor`, nombres que el proto no define ([conflicto D12](#s-ref-sources)).

El límite de `statusTimestampAfter` es inclusivo: el resultado guarda solo tareas cuyo timestamp de status es igual o posterior a este valor {{proto ListTasksRequest}}. Para obtener solo lo que cambió, envía el timestamp de status más nuevo que hayas visto, y salta la tarea límite que ya tienes.

```takeaways
- Llama a `GetTask` después de que termine un stream, llegue un webhook, o se reinicie tu proceso.
- Envía `historyLength` en cada lectura: 0 para revisar el status, un número pequeño para el último turno.
- Pagina con el token exacto que te dieron hasta que vuelva vacío.
- Pon `includeArtifacts` cuando una lista deba llevar resultados, o obtén cada tarea con `GetTask`.
```

Sources: spec §3.1.3, §3.1.4, §3.2.4, §3.7 (research/sources/specification.md); proto GetTaskRequest, ListTasksRequest (research/sources/a2a.proto); sdk src/a2a/server/tasks/task_manager.py, src/a2a/server/request_handlers/default_request_handler_v2.py, src/a2a/server/routes/common.py, src/a2a/utils/task.py (a2a-python 1.2.2); sdk-go a2asrv/handler.go, a2asrv/taskstore/inmemory.go at v2.6.0; sdk-java server-common/src/main/java/org/a2aproject/sdk/server/requesthandlers/DefaultRequestHandler.java, spec/src/main/java/org/a2aproject/sdk/spec/util/PageToken.java at v1.4.0.Final; sdk-js src/server/request_handler/default_request_handler.ts, src/server/utils.ts at v1.3.0; sdk-dotnet src/A2A/Server/A2AServer.cs, src/A2A/Server/InMemoryTaskStore.cs at v1.0.0-preview2; sdk-rust a2a-server/src/task_store/mod.rs, a2a-server/src/task_store/inmemory.rs at a2a-server-lf-v0.5.1; capture/out/04-polling.http, 12-list-tasks.http, 13-history.http