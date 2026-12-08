# Task, TaskStatus y TaskState

> Un `Task` lleva un `TaskStatus`, cuyo `state` es uno de nueve valores `TaskState`, y la especificación nombra esos valores sin una tabla de las transiciones entre ellos.

Tu planner tiene tres tareas a la vez: las pruebas en `test-runner`, la revisión en `code-reviewer` y el deploy en `deployer`. Cada una es un `Task` con un `status`, y la siguiente acción del planner depende de `status.state`: esperar, actuar o parar.

Al terminar esta sección puedes leer cada campo de un `Task`, clasificar cada valor `TaskState` y decir qué transiciones define la especificación.

## Task

**Task:** la unidad básica de trabajo en A2A, con un id único {{spec §2.2}}. El proto da a `Task` seis campos y marca `id` y `status` como REQUIRED {{proto Task}}. El servidor crea el `id` {{proto Task}}, y un cliente no puede suministrar uno {{spec §3.4.2}}.

Los campos opcionales son `contextId`, `artifacts`, `history` y `metadata` {{proto Task}}. [contextId](#s-context-id), [Artifact y chunks](#s-artifact-and-chunks) y [GetTask y ListTasks](#s-get-task-and-list-tasks) cubren los tres primeros por turnos. [La figura](#fig-task-object-model) despliega la tarea `3d8f7801` de la ejecución bloqueante.

```figure
id: fig-task-object-model
kind: structure
title: el modelo de objetos de una tarea
claim: Una tarea lleva su propio id, su contexto, un status actual, sus artifacts y su historial, y cada mensaje y artifact dentro de ella está hecho de parts.
caption: Lee la tabla de la tarea de arriba, en el orden en que la llenó la ejecución bloqueante. Las cajas de la derecha expanden sus últimas dos filas, y las fichas de abajo muestran los cuatro tipos de part. Los valores provienen de la captura blocking-task, ids acortados a 8 caracteres. Los ejemplos raw y url provienen de las capturas input-required y de errores.
```

## TaskStatus

**TaskStatus:** el status actual de una tarea, con `state` REQUIRED y `message` y `timestamp` opcionales {{proto TaskStatus}}. El mensaje pertenece al status {{proto TaskStatus}}, y el timestamp es la hora ISO 8601 en la que se registró el status {{proto TaskStatus}}.

Una tarea tiene un status a la vez, y el mensaje de status anterior puede pasar a `history`, como muestra `06-input-required.http`.

## TaskState

El enum `TaskState` tiene nueve valores, numerados del 0 al 8 {{proto TaskState}}. En JSON, un estado viaja como su nombre {{spec §5.5}}.

**Estado terminal:** un estado que termina la tarea para siempre. El proto marca cuatro valores como terminales {{proto TaskState}}.

**Estado interrumpido:** un estado en el que la tarea espera algo de fuera del agente. El proto marca dos valores como interrumpidos {{proto TaskState}}.

**Estado activo:** el nombre que usa este manual para `TASK_STATE_SUBMITTED` y `TASK_STATE_WORKING`, que el proto no pone en ningún grupo.

| Valor | Número | Clase | En el kit |
|---|---|---|---|
| `TASK_STATE_UNSPECIFIED` | 0 | ninguna | nunca se envía |
| `TASK_STATE_SUBMITTED` | 1 | activo | toda tarea nueva, `04-polling.http` |
| `TASK_STATE_WORKING` | 2 | activo | la suite corre, `05-streaming.http` |
| `TASK_STATE_COMPLETED` | 3 | terminal | terminan las pruebas, `03-blocking-task.http` |
| `TASK_STATE_FAILED` | 4 | terminal | commit `deadbee`, `09-failed.http` |
| `TASK_STATE_CANCELED` | 5 | terminal | tras `CancelTask`, `10-cancel.http` |
| `TASK_STATE_INPUT_REQUIRED` | 6 | interrumpido | la pregunta de la rama base, `06-input-required.http` |
| `TASK_STATE_REJECTED` | 7 | terminal | un deploy a producción, `08-rejected.http` |
| `TASK_STATE_AUTH_REQUIRED` | 8 | interrumpido | esperando a un operador, `07-auth-required.http` |

`TASK_STATE_UNSPECIFIED` es el valor cero de proto3, para una tarea cuyo estado se desconoce {{proto TaskState}}. El kit nunca lo envía, así que trátalo igual que cualquier nombre desconocido: como un error.

Un cliente necesita ambos conjuntos con nombre, porque un `SendMessage` bloqueante devuelve en un estado terminal o interrumpido {{spec §3.2.2}}, como muestra [SendMessage](#s-send-message).

## Las transiciones que permite la especificación

La especificación dice que las tareas pasan por un ciclo de vida definido {{spec §2.2}}, pero ni su prosa ni el proto tienen una tabla de transiciones. Lo que dice sobre transiciones cabe en cuatro reglas:

- Entrada: un agente puede pedir más entrada durante el trabajo moviendo una tarea al estado `input-required` {{spec §3.4.3}}. Ese es el nombre 0.3 de `TASK_STATE_INPUT_REQUIRED` ([conflicto D37](#s-ref-sources)).
- Autorización: un agente "MUST transition the TaskState to `TASK_STATE_AUTH_REQUIRED`" para pedirla, y puede reanudar sin un mensaje del cliente {{spec §7.6.1}}.
- Rechazo: un agente puede rechazar una tarea cuando la crea o después {{proto TaskState}}.
- Finalidad: una tarea terminal rechaza mensajes {{spec §3.1.1}}, cancelaciones {{spec §3.1.5}} y suscripciones {{spec §3.1.6}}.

La guía de migración dice que 1.0 aclaró las transiciones de estado para la cancelación {{docs whats-new-v1}}, y la especificación no lista ninguna ([conflicto D38](#s-ref-sources)). La guía de extensiones lista extensiones que añaden estados o transiciones nuevas {{docs extensions}}. También dice que las extensiones deberían usar los valores de enum existentes {{docs extensions}} ([conflicto D29](#s-ref-sources)). Espera solo los nueve valores.

Sin tabla en el protocolo, las transiciones de un agente son las que emita su código. [La figura](#fig-task-states) reúne todas las transiciones que hacen los agentes del kit.

```figure
id: fig-task-states
kind: state
title: los nueve estados de tarea y las transiciones que hace el kit
claim: Las capturas del kit muestran nueve transiciones entre estados de tarea, y ninguna deja un estado terminal de borde doble.
caption: Las cajas son valores TaskState sin el prefijo TASK_STATE_. Las flechas discontinuas son las transiciones que hacen los agentes del kit, en orden de captura, etiquetadas con la captura que muestra cada una. Léelas como el comportamiento de una implementación, nunca como las reglas del protocolo. Las capturas bloqueantes devuelven solo el estado final, así que sus transiciones anteriores provienen del historial que devuelven y del código de agente del kit.
```

El deployer sale de `TASK_STATE_AUTH_REQUIRED` sin ningún mensaje del cliente, como permite la especificación {{spec §7.6.1}}, y rechaza directo desde `TASK_STATE_SUBMITTED`. El SDK de referencia tampoco aplica ninguna tabla {{sdk src/a2a/server/agent_execution/active_task.py}}, así que acepta cualquier transición fuera de un estado que no sea terminal.

Una tarea terminal rechaza un mensaje en su `taskId` y `SubscribeToTask` con `UnsupportedOperationError`, y `CancelTask` con `TaskNotCancelableError` {{spec §3.1.1}} {{spec §3.1.5}} {{spec §3.1.6}}. [CancelTask y estados terminales](#s-cancel-task-and-terminal-states) cubre los cuatro finales, y [la tabla de estados](#s-ref-task-states) lista el siguiente paso del cliente para cada valor.

```takeaways
- Fija los dos conjuntos a mano: terminal es `COMPLETED`, `FAILED`, `CANCELED` y `REJECTED`, e interrumpido es `INPUT_REQUIRED` y `AUTH_REQUIRED`, cada uno con el prefijo `TASK_STATE_`.
- Compara estados por nombre, y trata `TASK_STATE_UNSPECIFIED` o un nombre desconocido como un error.
- Acepta cualquier transición fuera de un estado que no sea terminal, incluido un rechazo justo después de la creación.
- Revisa el estado antes de enviar un mensaje, cancelar o suscribirte, porque las tres fallan en una tarea terminal.
```

Sources: spec §2.2, §3.1.1, §3.1.5, §3.1.6, §3.2.2, §3.4.2, §3.4.3, §5.5, §7.6.1 (research/sources/specification.md); proto Task, TaskStatus, TaskState (research/sources/a2a.proto); docs docs/topics/extensions.md and docs/whats-new-v1.md at v1.0.1; sdk src/a2a/server/agent_execution/active_task.py at a2a-python 1.2.2; capture/out/03-blocking-task.http, 04-polling.http, 05-streaming.http, 06-input-required.http, 07-auth-required.http, 08-rejected.http, 09-failed.http, 10-cancel.http, 11-errors.http; capture/agents.py