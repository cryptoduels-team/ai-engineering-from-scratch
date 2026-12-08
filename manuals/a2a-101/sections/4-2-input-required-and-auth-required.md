# Estados interrumpidos: INPUT_REQUIRED y AUTH_REQUIRED

> Una tarea puede detenerse y esperarte, y las dos clases de espera se responden en lugares distintos: la entrada en la tarea misma, la autorización fuera del protocolo.

El planner envía a `code-reviewer` un diff de `payments-api` y pide una revisión. El revisor no puede empezar, porque no sabe contra qué rama está el diff. Más tarde el planner le pide a `deployer` desplegar el build `2026.10.06-1` a staging, y esa tarea se detiene hasta que un operador la apruebe.

Ninguna de las dos tareas falló. Al terminar esta sección puedes reconocer una tarea interrumpida, responderla en el lugar correcto, y detectar el momento en que se reanuda.

## Dos estados que esperan

**Estado interrumpido:** un estado en el que el agente detuvo el trabajo y necesita algo antes de poder continuar. El proto marca exactamente dos estados de esta manera, `TASK_STATE_INPUT_REQUIRED` y `TASK_STATE_AUTH_REQUIRED`, y marca cada uno como interrumpido {{proto TaskState}}.

Una tarea interrumpida conserva su id, su historial y sus artifacts, y su mensaje de status dice qué necesita el agente. Un `SendMessage` bloqueante devuelve en cuanto la tarea alcanza cualquiera de los dos estados {{spec §3.2.2}}. `TASK_STATE_INPUT_REQUIRED` necesita una respuesta, enviada como mensaje nuevo sobre la misma tarea. `TASK_STATE_AUTH_REQUIRED` necesita una credencial o una aprobación, enviada fuera de A2A, y la tarea puede reanudarse sin un mensaje del cliente.

## Responder sobre la misma tarea

El revisor crea la tarea `e5c95b09` para el diff del planner, se detiene, y la llamada bloqueante devuelve la tarea con su pregunta:

```listing
title: la primera respuesta: una tarea que hace una pregunta
source: capture/out/06-input-required.http
lang: json
note: El envelope sobre la tarea, los ids dentro del mensaje de status y el historial están recortados. El historial guarda solo el primer mensaje del planner.
---
    "task": {
      "id": "e5c95b09-6d4b-4b3b-8693-91e81472d12f",
      "contextId": "49c5a238-4158-455d-8d63-b2cb39c0ecac",
      "status": {
        "state": "TASK_STATE_INPUT_REQUIRED",
        "message": {
          …
          "role": "ROLE_AGENT",
          "parts": [
            {
              "text": "Which base branch should I compare this diff against?"
            }
          ]
        },
        "timestamp": "2026-10-06T09:00:00.500Z"
      },
      …
```

La respuesta es un `SendMessage` ordinario que nombra la tarea: el cliente continúa con un mensaje nuevo que tiene el mismo `taskId` y `contextId` {{spec §3.4.3}}. El planner responde `main` con ambos ids. La segunda respuesta devuelve la misma tarea en `TASK_STATE_COMPLETED`, con el artifact `review.json`. [La figura](#fig-input-required) sigue todo el intercambio.

```figure
id: fig-input-required
kind: sequence
title: la pregunta de la revisión y su respuesta
claim: La pregunta llega como mensaje de status de una tarea en pausa, y la respuesta es un mensaje nuevo que lleva los mismos ids de tarea y de contexto.
caption: Lee de arriba abajo. Los pasos 1 a 3 son el primer `SendMessage` y su respuesta, y los pasos 4 a 9 responden la pregunta sobre la misma tarea. Los ids se acortan a 8 caracteres. From capture/out/06-input-required.http.
```

## Autorización que llega fuera de A2A

Un agente puede necesitar permiso a mitad de una tarea, por ejemplo la aprobación humana antes de una acción destructiva {{spec §7.6}}. Dicho agente debe mover la tarea a `TASK_STATE_AUTH_REQUIRED` {{spec §7.6.1}}. La credencial toma otro camino:

```rule
label: dónde viaja la credencial
source: spec §7.6.1
---
Un agente debe obtener credenciales por un canal fuera de A2A. La excepción es un mecanismo in-band sobre el que las dos partes acordaron fuera de A2A o mediante una extensión.
```

El tercer frame de stream del deployer nombra el lugar donde un operador aprueba:

```listing
title: frame 3: el deploy pide aprobación
source: capture/out/07-auth-required.events.json
lang: json
note: El envelope JSON-RPC y los ids dentro del mensaje de status están recortados.
---
          "statusUpdate": {
            "taskId": "ecf2dcb6-79c8-48f8-8868-24a0541781f4",
            "contextId": "9e8e6bcf-b117-48b9-992a-67971cddcb1b",
            "status": {
              "state": "TASK_STATE_AUTH_REQUIRED",
              "message": {
                …
                "role": "ROLE_AGENT",
                "parts": [
                  {
                    "text": "An operator must approve this deploy at http://localhost:41243/approve/ecf2dcb6-79c8-48f8-8868-24a0541781f4"
                  }
                ]
              },
              "timestamp": "2026-10-06T09:00:00.750Z"
            }
          }
```

La aprobación nunca entra al protocolo. En el kit un operador envía `POST /approve/<task id>` al deployer, como lista [el README del kit](manuals/a2a-101/capture/README.md). No sigue ningún mensaje del cliente. Después de que el agente recibe la credencial, puede continuar la tarea al instante. El cliente no tiene que enviar otro mensaje {{spec §7.6.1}}.

Un cliente que es a su vez un agente puede pasar la petición aguas arriba moviendo su propia tarea a `TASK_STATE_AUTH_REQUIRED` {{spec §7.6.2}}. [Esquemas de seguridad y autorización dentro de la tarea](#s-security-schemes-and-in-task-authorization) cubre qué le hace una cadena así a las credenciales.

```figure
id: fig-auth-required
kind: sequence
title: un deploy que espera a un operador
claim: El deploy espera en `TASK_STATE_AUTH_REQUIRED` mientras el stream se mantiene abierto, y la aprobación del operador viaja fuera de A2A antes de que el mismo stream lleve el resultado.
caption: Lee de arriba abajo. Los pasos 2 a 4 y 7 a 9 son los seis frames de un stream. Los pasos 5 y 6 son HTTP simple fuera de A2A. Los ids se acortan a 8 caracteres. From capture/out/07-auth-required.http.
```

## Cuando se cierra el stream

En esta captura el stream se mantiene abierto durante la espera. Cerrar es un MUST solo en estados terminales {{spec §3.1.2}}, y el binding HTTP+JSON cierra en un estado terminal o en un estado interrumpido {{spec §11.7}}. Un agente que espera una credencial fuera de A2A debería mantener sus streams de respuesta abiertos después de mover la tarea a `TASK_STATE_AUTH_REQUIRED` {{spec §7.6.1}}. La especificación no zanja esto ([conflicto D3](#s-ref-sources)).

Aguas arriba, [PR #2270](https://github.com/a2aproject/A2A/pull/2270) en la rama `dev-1.1`, aprobado el 2026-09-29 y sin publicar, hace no-terminales a los dos estados interrumpidos. Dice que entrar en uno no requiere cerrar un stream. En `main`, §11.7 y la guía de streaming siguen cerrando en ambos tipos de estado.

El kit cierra en `TASK_STATE_INPUT_REQUIRED` y se mantiene abierto a través de `TASK_STATE_AUTH_REQUIRED`, como lista el README del kit. Los SDK se dividen igual:

| SDK | Cuándo el servidor cierra un stream de `SendStreamingMessage` |
|---|---|
| a2a-python 1.2.2 | cuando regresa la llamada `execute()` del agente, así que lo decide el código del agente {{sdk src/a2a/server/agent_execution/active_task.py}} |
| a2a-go | después de un `Message`, un estado terminal o `TASK_STATE_INPUT_REQUIRED`, y se mantiene abierto a través de `TASK_STATE_AUTH_REQUIRED` {{sdk-go internal/taskupdate/final.go at v2.6.0}} |
| a2a-java | después de un estado terminal, un `Message` o un error, y ambos estados interrumpidos lo mantienen abierto después de que `execute()` regresa {{sdk-java events/EventConsumer.java at v1.4.0.Final}} |
| a2a-js | después de un estado terminal, `TASK_STATE_INPUT_REQUIRED` o un `Message`, y `TASK_STATE_AUTH_REQUIRED` lo mantiene abierto {{sdk-js src/server/events/execution_event_queue.ts at v1.3.0}} |
| a2a-dotnet | cuando el handler regresa o llama un método de `TaskUpdater` para un estado terminal o interrumpido {{sdk-dotnet src/A2A/Server/TaskUpdater.cs at v1.0.0-preview2}} |
| a2a-rs | después de un evento terminal o cuando termina el stream del executor, sin regla para estados interrumpidos {{sdk-rust a2a-server/src/handler.rs at a2a-server-lf-v0.5.1}} |

Un stream cerrado termina tu vigilancia, nunca la tarea. Llama a `GetTask`, y si la tarea no es terminal, actúa según su estado y llama a `SubscribeToTask`, como muestra [SendStreamingMessage y SubscribeToTask](#s-streaming-and-subscribe-to-task).

## Mantén la vigilancia mientras alguien más actúa

Sin un stream abierto, el cliente puede perderse actualizaciones de la tarea {{spec §7.6.2}}, así que suscríbete con `SubscribeToTask`, registra un webhook, o haz poll con `GetTask`.

El planner del kit se suscribe. Su `SendMessage` bloqueante devuelve la tarea `a31361b3` en `TASK_STATE_AUTH_REQUIRED`, y llama a `SubscribeToTask` al instante, en los intercambios 7 y 8 de `19-planner.http`. Avisa al operador solo después de que llega el primer frame, porque la especificación no define replay de eventos anteriores.

```takeaways
- Responde `TASK_STATE_INPUT_REQUIRED` con un mensaje nuevo que lleve el `taskId` y el `contextId` de la tarea.
- Pasa una petición `TASK_STATE_AUTH_REQUIRED` a quien la apruebe, por un canal fuera de A2A.
- Suscríbete, registra un webhook o haz poll antes de que alguien actúe sobre una petición de aprobación.
- Llama a `GetTask` cada vez que se cierra un stream, porque los servidores discrepan sobre cuándo pasa.
```

Sources: spec §3.1.2, §3.2.2, §3.4.3, §7.6, §7.6.1, §7.6.2, §11.7 (research/sources/specification.md); proto TaskState (research/sources/a2a.proto); sdk src/a2a/server/agent_execution/active_task.py (a2a-python 1.2.2); sdk-go internal/taskupdate/final.go at v2.6.0; sdk-java server-common/src/main/java/org/a2aproject/sdk/server/events/EventConsumer.java at v1.4.0.Final; sdk-js src/server/events/execution_event_queue.ts at v1.3.0; sdk-dotnet src/A2A/Server/TaskUpdater.cs at v1.0.0-preview2; sdk-rust a2a-server/src/handler.rs at a2a-server-lf-v0.5.1; a2aproject/A2A PR #2270 (unreleased, branch dev-1.1); capture/out/06-input-required.http, 07-auth-required.http, 07-auth-required.events.json, 19-planner.http; capture/planner.py; capture/README.md