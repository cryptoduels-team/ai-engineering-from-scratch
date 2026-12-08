# Lo que estandariza A2A

> A2A define un modelo de datos, un conjunto de operaciones y tres bindings para agentes que no pueden ver dentro de los demás, y deja todo lo que hay dentro de un agente a la implementación.

Tu planner necesita que se ejecuten las unit tests de `payments-api` en el commit `9f3c2e1`. El agente `test-runner` hace ese trabajo en el puerto 41241, en un container propiedad del equipo de plataforma. No puedes importarlo como una función. Solo puedes enviarle una petición y leer lo que devuelve.

La especificación describe a estos agentes como sistemas de agentes de IA independientes cuyo interior puede estar oculto {{spec §1}}. Al terminar esta sección puedes nombrar las tres capas, enunciar las reglas centrales y decir dónde se detiene A2A.

## Las tres capas en la especificación

La especificación tiene tres capas separadas {{spec §1.3}}.

**Modelo de datos:** qué son los registros. La capa 1 los define como mensajes de Protocol Buffer {{spec §1.3}}, y el archivo proto es normativo {{spec §1.4}}.

**Operaciones:** qué puede pedir un cliente. La capa 2 describe los once RPC de `A2AService` {{proto A2AService}}, aparte del protocolo que los transporta {{spec §1.3}}.

**Bindings:** cómo viajan los bytes. La capa 3 mapea las operaciones sobre JSON-RPC, gRPC y HTTP+JSON {{spec §1.3}}.

Un cliente primero lee el `AgentCard`, usualmente en `/.well-known/agent-card.json` {{spec §8.2}}, con un `GET` simple que no es ninguna de las once operaciones. La card de `test-runner` lista `/a2a/jsonrpc` y `/a2a/rest`, y [la figura](#fig-spec-layers) apila las capas detrás de cada ruta.

Debajo de la línea discontinua, `test-runner` construye lo que el protocolo deja abierto: un router HTTP, un manejador de peticiones, un almacén de tareas y una difusión de eventos. El diagrama de §1.3 lista una operación Get Agent Card que §3.1 nunca define ([conflicto D25](#s-ref-sources)), y §1.4 nombra mal la ruta del proto ([conflicto D15](#s-ref-sources)).

```figure
id: fig-spec-layers
kind: layers
title: el stack de A2A para test-runner
claim: A2A define la card, los bindings, las operaciones y los objetos, mientras que las partes del servidor y la lógica del agente de test-runner, debajo de la línea discontinua, pertenecen a su dueño.
caption: Lee de arriba abajo desde el planner. Encima de la línea discontinua están las tres capas de spec §1.3 con las rutas reales de test-runner tomadas de las agent cards capturadas. Debajo están las partes propias del kit, y las cajas discontinuas marcan lo que añade un agente de producción.
```

## Las reglas centrales

**Un agente es opaco:** los agentes trabajan juntos sin compartir su razonamiento interno, sus planes ni su código de herramientas {{spec §1.2}}, así que un cliente solo ve lo que devuelve.

**El servidor escoge la respuesta:** un mensaje recibe como respuesta un `Task` nuevo o un `Message` directo {{spec §3.1.1}}. La respuesta directa conviene a un intercambio simple, y [SendMessage](#s-send-message) muestra ambas.

**El servidor es dueño de la tarea:** un cliente no puede suministrar el `taskId` de una tarea nueva {{spec §3.4.2}}, y el cliente solo genera el `messageId` {{proto Message}}.

**Una tarea está en uno de nueve estados:** `status.state` guarda un valor de `TaskState` {{proto TaskState}}, cuatro terminales y dos interrumpidos. [Task, TaskStatus y TaskState](#s-task-and-task-state) lista los nueve.

**Una tarea terminal no cambia:** ningún mensaje la mueve de nuevo, como muestra [CancelTask y estados terminales](#s-cancel-task-and-terminal-states).

```rule
label: el fin de una tarea
source: spec §3.1.1
---
Una tarea en un estado terminal no acepta más mensajes. Los estados terminales son `TASK_STATE_COMPLETED`, `TASK_STATE_FAILED`, `TASK_STATE_CANCELED` y `TASK_STATE_REJECTED`.
```

**Los artifacts llevan los resultados:** un mensaje no debería llevar la salida de una tarea {{spec §3.7}}, así que el planner lee el número de pruebas de `summary.json`.

**Los eventos llegan en orden:** cada implementación debe entregar los eventos en el orden en que los creó {{spec §3.5.2}}. Un cliente que se reconecta confirma el estado con `GetTask` {{spec §3.7}}.

**Las credenciales viajan en headers HTTP:** el cliente pone las credenciales en los headers o en los metadata del transporte en cada petición A2A {{spec §7.3}}. Así el planner envía `Authorization: Bearer` a `deployer` con cada petición.

## El límite con MCP

MCP conecta un agente con sus herramientas y recursos, y A2A conecta agentes entre sí {{docs a2a-and-mcp}}. El anuncio de la 1.0 lo dice en corto: MCP trabaja dentro de un agente, y A2A trabaja entre agentes {{docs announcing-1.0}}. Ninguna card nombra una herramienta: la skill `run-tests` en la card de `test-runner` describe el trabajo y se detiene ahí. [Los fundamentos de MCP](phases/13-tools-and-protocols/06-mcp-fundamentals) cubren el otro protocolo.

## Lo que A2A deja al host

A2A no define un registro: la especificación no fija una API estándar para registros curados {{docs agent-discovery}}. No emite credenciales, porque la identidad la maneja el transporte, no A2A en sí {{spec §7}}. No fija un periodo de retención, así que un id de tarea puede ser inválido, expirado, o ya completado y borrado {{spec §3.3.2}}. No promete un efecto exactly-once, porque las operaciones Send Message pueden ser idempotentes pero no tienen por qué serlo {{spec §3.3.1}}. Además, un webhook recibe al menos un intento {{spec §4.3.3}}. [La figura](#fig-guarantees) empareja cada garantía con el trabajo del host.

```figure
id: fig-guarantees
kind: comparison
title: lo que garantiza A2A y lo que construye el host
claim: A2A fija los mensajes, los estados y los eventos entre agentes, mientras que la confianza, el descubrimiento, la retención y los efectos exactly-once quedan con el host.
caption: Lee a lo largo de cada fila, una fila por paso. La caja izquierda es lo que garantiza la especificación, y la caja gris a su lado es lo que construyes tú. Sin captura: las filas provienen de spec §1, §3.3.1, §3.4.1, §3.7, §4.3.3, §7, §8.2 y §13.1.
```

La especificación también se contradice en diez lugares que cambian tu código, listados abajo y zanjados en [la referencia de fuentes](#s-ref-sources).

| Conflicto | En qué no concuerda |
|---|---|
| [D1](#s-ref-sources) | el verbo HTTP de `SubscribeToTask` |
| [D2](#s-ref-sources) | si un `SendMessage` simple espera |
| [D3](#s-ref-sources) | si un stream se cierra en un estado interrumpido |
| [D4](#s-ref-sources) y [D5](#s-ref-sources) | los nombres de los objetos de configuración de push |
| [D6](#s-ref-sources) | el nombre del campo de seguridad de la card |
| [D11](#s-ref-sources) | flujos OAuth en desuso |
| [D12](#s-ref-sources) | los nombres de los campos de página de `ListTasks` |
| [D13](#s-ref-sources) | el cuerpo de error de HTTP+JSON |
| [D36](#s-ref-sources) | el error por la tarea de otro cliente |

```takeaways
- Construye tu cliente contra las operaciones y los objetos, y mantén cada binding en un módulo.
- Trata todo lo que está detrás del endpoint de un agente remoto como privado.
- Genera un `messageId` nuevo para cada mensaje, lee los resultados de los artifacts y envía las credenciales en headers HTTP.
```

Sources: spec §1, §1.2, §1.3, §1.4, §3.1.1, §3.3.1, §3.3.2, §3.4.1, §3.4.2, §3.5.2, §3.7, §4.3.3, §7, §7.3, §8.2, §13.1 (research/sources/specification.md); proto A2AService, Message, TaskState (research/sources/a2a.proto); docs a2a-and-mcp, announcing-1.0, agent-discovery (research/sources/docs.md); capture/a2a_ref.py, capture/planner.py; capture/out/01-agent-cards.http, 03-blocking-task.http, 10-cancel.http, 19-planner.http