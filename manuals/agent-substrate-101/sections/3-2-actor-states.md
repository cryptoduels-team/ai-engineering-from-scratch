# Actor y sus siete estados

> Un actor siempre está en uno de siete estados, y ese estado decide qué hacen una petición, un resume, y un suspend.

Una petición a tu actor devuelve 503. `kubectl get pods` muestra todos los pods como Running, y el log del pod worker no nombra a tu actor. Kubernetes no puede decirte más, porque un actor no es un pod. Su estado es una fila en Postgres, y `kubectl ate get actors` lee esa fila.

Al terminar esta sección puedes leer el estado de un actor y nombrar la llamada que lo mueve. También puedes predecir qué hace una petición en cada estado.

## El objeto Actor

**Actor:** una instancia de un ActorTemplate, con un nombre que es único en su atespace. Un actor es la unidad que Substrate suspende y restaura. Puede correr en un worker distinto después de cada resume.

Este es el actor contador del quickstart mientras corre.

```listing
title: el actor my-counter-1 en ACTOR_STATE_RUNNING
source: capture/lab/B-lifecycle/26-actor-after-revert.yaml
lang: yaml
note: La lista de snapshots y los atributos de runtime están recortados.
---
actorTemplate:
  atespace: ate-demo-counter
  name: counter
metadata:
  atespace: ate-demo-counter
  createTime: "2026-11-12T10:13:40.987568669Z"
  name: my-counter-1
  uid: 6f80f612-7547-4f5b-b3ab-831595621806
  updateTime: "2026-11-12T10:30:18.103768100Z"
  version: "16"
status:
  assignedNode: kind-control-plane
  lastAssignedGeneration: 3
  snapshots:
  …
  state: ACTOR_STATE_RUNNING
  workerAssignment:
    nodeName: kind-control-plane
    …
    workerPod: counter-7cc7dcd596-fps97
    …
    workerPodUid: c572e96d-dd9b-4500-b0e3-880a98d9f61d
    workerPool: counter
```

| Campo | Qué te dice |
|---|---|
| `metadata.version` | Un contador que sube en cada cambio del actor. Este actor llegó a 16 en 17 minutos. |
| `status.state` | Uno de los siete estados. |
| `status.workerAssignment` | El pod worker que sostiene el sandbox. Solo se fija mientras un worker sostiene al actor. |
| `status.assignedNode` | El nodo del worker mientras el actor corre, y el nodo que conserva el snapshot más nuevo en su disco después de un suspend. |
| `status.snapshots` | Los snapshots desde los cuales el actor puede restaurarse, máximo 16 {{code}}. |
| `status.crash` | Un tiempo y un mensaje. Se fija cuando el actor entra en `ACTOR_STATE_CRASHED`, y un revert lo limpia {{code}}. |

`workerAssignment` y `assignedNode` responden preguntas distintas. El primero dice dónde corre el actor ahora. El segundo también dice dónde está su último snapshot después de un suspend. [La sección 3.4](#s-snapshot-fidelity-and-where-a-snapshot-lives) muestra cuánto dura eso.

## Los siete estados

El enum `ActorState` tiene siete valores en v1.0.0 {{code}}. El diagrama de estados en la página de arquitectura del proyecto dibuja cuatro de ellos, así que confía en el enum.

| Estado | Qué tiene el actor | Qué hace una petición |
|---|---|---|
| `ACTOR_STATE_SUSPENDED` | Ningún sandbox, y cero o más snapshots | El router restaura al actor, luego el actor responde |
| `ACTOR_STATE_RESUMING` | Un worker, y una restauración que no está completa | Espera el mismo resume {{code}} |
| `ACTOR_STATE_RUNNING` | Un sandbox en un worker | El actor responde |
| `ACTOR_STATE_SUSPENDING` | Un worker, y un checkpoint que no está completo | Una petición que estaba abierta cuando empezó el suspend recibe un 503. No probamos una petición que llega en este estado |
| `ACTOR_STATE_CRASHED` | Ningún sandbox, y un registro `crash` | 503 al instante, con el estado en el texto |
| `ACTOR_STATE_REVERTING` | Un revert que no está completo | 503 al instante, con el estado en el texto |
| `ACTOR_STATE_DELETING` | Un delete que no está completo | 503 al instante, con el estado en el texto |

Tres de estos estados son estables. `ACTOR_STATE_SUSPENDED` dura hasta que llega una petición o una llamada de resume. `ACTOR_STATE_CRASHED` dura hasta un revert o un delete, y una petición no lo termina. `ACTOR_STATE_RUNNING` dura hasta que un llamador suspende al actor o Substrate lo marca crashed. [La sección 3.3](#s-suspendactor-and-resumeactor) prueba que Substrate no lo suspende. Los otros cuatro estados son pasos de una operación.

`ACTOR_STATE_RUNNING` no prueba que el proceso esté vivo. Dos actores cuyo proceso había salido leyeron `ACTOR_STATE_RUNNING` durante los 20 minutos de nuestra vigilancia. [La sección 3.5](#s-crashed-and-revertactor) muestra esa ejecución.

Los tutoriales antiguos nombran un estado `ACTOR_STATE_PAUSED` y un comando `kubectl ate pause actor`. Ambos desaparecieron en v1.0.0 {{code}}.

```figure
id: fig-3-2
kind: state
title: los siete estados del actor
claim: Un actor sale de ACTOR_STATE_CRASHED solo a través de RevertActor o DeleteActor, y ninguna petición puede restaurarlo.
caption: Lee la fila de arriba de izquierda a derecha para un resume, y sigue el borde derecho hacia abajo para un suspend. La flecha gruesa es la única que sale del estado rosa. Las flechas ámbar y rosa son transiciones de nuestras trazas, y la flecha gris punteada viene solo del código. Los dos tiempos son medianas del guest de kagent. De capture/lab/B-lifecycle/20-trace-ops.tsv, capture/lab/D-durability/30-local-loss.tsv, capture/lab/J-container-death/10-trace.tsv, capture/lab/K-kagent/logs/actor-state-changes.tsv, y capture/lab/summary/kagent-turns-x86.json.
```

## Las transiciones que vimos

Movimos `my-counter-1` a través de un suspend, un resume, un crash, y un revert en 13 segundos. Un script leyó el estado después de cada paso.

```listing
title: un actor de suspended a crashed y de vuelta
source: capture/lab/B-lifecycle/20-trace-ops.tsv
lang: text
note: Cinco líneas de la traza. Las columnas son el tiempo, el evento, el estado, el nodo asignado, la versión, y los snapshots.
---
2026-11-12T10:30:09.378Z	state	ACTOR_STATE_SUSPENDED	kind-control-plane	9	SNAPSHOT_OWNER_ACTOR:SNAPSHOT_STORAGE_STATE_COMPLETED:gen3
2026-11-12T10:30:10.310Z	state	ACTOR_STATE_RUNNING	kind-control-plane	11	SNAPSHOT_OWNER_ACTOR:SNAPSHOT_STORAGE_STATE_COMPLETED:gen3
…
2026-11-12T10:30:11.590Z	state-after-crash	ACTOR_STATE_CRASHED	kind-control-plane	12	SNAPSHOT_OWNER_ACTOR:SNAPSHOT_STORAGE_STATE_COMPLETED:gen3
…
2026-11-12T10:30:17.724Z	state	ACTOR_STATE_SUSPENDED	-	14	SNAPSHOT_OWNER_ACTOR:SNAPSHOT_STORAGE_STATE_COMPLETED:gen3
…
2026-11-12T10:30:18.333Z	state	ACTOR_STATE_RUNNING	kind-control-plane	16	SNAPSHOT_OWNER_ACTOR:SNAPSHOT_STORAGE_STATE_COMPLETED:gen3
```

Mira la columna de versión. Un resume la movió de 9 a 11, y el revert la movió de 12 a 14. Cada operación escribe al actor dos veces: una escritura para el estado del paso, y otra para el estado estable. Nuestro script leyó el estado después de que cada comando devolvió, así que nunca vio el estado intermedio.

El log de `ate-api-server` sí muestra esos estados. El listado en [la sección 3.1](#s-actortemplate-and-the-golden-snapshot) tiene `resuming` antes de `running`, `suspending` antes de `suspended`, y `deleting` antes de `deleted`.

**Medimos** los estados de paso en la ejecución con kagent, en un segundo guest de servidor x86 (16 vCPU, 31 GB). Ahí un harness restaura y suspende un actor por cada turno. A lo largo de 98 turnos, el actor pasó una mediana de 0.38 segundos en `ACTOR_STATE_RESUMING`. A lo largo de 99 suspends, pasó una mediana de 0.14 segundos en `ACTOR_STATE_SUSPENDING`. Esos actores conservan solo archivos, así que los tiempos son bajos.

Un estado de paso también puede durar. En nuestra prueba de dependencia, un actor seguía en `ACTOR_STATE_RESUMING` cinco minutos después de que Postgres volvió. [La sección 8.2](#s-when-a-dependency-is-down) tiene ese caso.

## Quién mueve un actor

| Llamada | Aceptada desde | Resultado | Quién la llama |
|---|---|---|---|
| `CreateActor` | ningún actor | `SUSPENDED` | Tú, o tu harness |
| `ResumeActor` | `SUSPENDED`, `RESUMING` (la llamada continúa el resume), y `RUNNING` (sin cambio) | `RESUMING`, luego `RUNNING` | El router por cada petición, o `kubectl ate resume actor` |
| `SuspendActor` | `RUNNING` | `SUSPENDING`, luego `SUSPENDED` | Tú, o tu harness |
| `RevertActor` | `CRASHED`, `RUNNING`, `SUSPENDED` con un snapshot en el nodo, y `REVERTING` (la llamada continúa el revert) | `REVERTING`, luego `SUSPENDED` | Tú, o tu harness |
| `DeleteActor` | cualquier estado | `DELETING`, luego ningún actor | Tú, o tu harness |

Substrate mismo hace un movimiento: marca un actor como `ACTOR_STATE_CRASHED` cuando se pierde el sandbox, el worker, o una restauración. [La sección 3.5](#s-crashed-and-revertactor) lista cada forma en que llegamos a ese estado.

Una llamada en el estado equivocado no espera. `ResumeActor` sobre un actor crashed devuelve `FailedPrecondition` al instante, y una petición recibe el mismo texto como un 503. `SuspendActor` sobre un actor suspendido devuelve el actor sin cambio {{docs}}.

El router llama a `ResumeActor` por cada petición, también cuando el actor corre. En un actor en ejecución la llamada tiene éxito, no cambia nada, y devuelve `resumed=false` {{code}}. Por eso una petición HTTP simple basta para iniciar un actor suspendido. [La sección 1.2](#s-one-request-from-client-to-actor) sigue una petición así.

Nuestra posición: lee el estado antes de depurar la red. `kubectl ate get actors -a <atespace>` cuesta una llamada. Separa un actor crashed de un pool lleno y de un proceso muerto, y cada uno necesita una reparación distinta.

```takeaways
- Lee el estado con kubectl ate get actors antes de leer logs de pods.
- Usa el enum del proto como la lista de estados, no el diagrama en los docs.
- Vigila metadata.version para ver si un actor cambió entre dos lecturas.
- Envía una petición para iniciar un actor suspendido, porque el router llama a ResumeActor.
- Espera que solo tus propias llamadas terminen CRASHED, y solo una llamada o un crash terminen RUNNING.
```

Sources: capture/lab/V-validation/11-process-exit-long-watch/10-watch.tsv, capture/lab/V-validation/12-suspend-during-request/10-inflight.tsv, capture/lab/L-gaps/multinode/90-stop-while-running.tsv, capture/lab/L-gaps/multinode/93-after-node-return.tsv, capture/lab/summary/kagent-turns-x86.json, capture/lab/B-lifecycle/26-actor-after-revert.yaml, capture/lab/B-lifecycle/20-trace-ops.tsv, capture/lab/B-lifecycle/00-actor-before.json, capture/lab/B-lifecycle/25-actor-crashed.yaml, capture/lab/D-durability/30-local-loss.tsv, capture/lab/J-container-death/10-trace.tsv, capture/lab/K-kagent/logs/actor-state-changes.tsv, capture/lab/E-dependency-loss/21-nonsteady-actors-after.txt, capture/lab/summary/failures-x86.json. Agent Substrate v1.0.0: api/ateapi/v1/ateapi.proto (ActorState, ActorStatus, Actor), cmd/ateapi/internal/controlapi/workflow_resume.go, workflow_suspend.go, workflow_revert.go, docs/reference/api-guide.md (ResumeActor, SuspendActor, RevertActor, DeleteActor), docs/concepts/architecture.md (the state diagram).