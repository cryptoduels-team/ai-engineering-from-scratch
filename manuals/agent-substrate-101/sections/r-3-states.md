# Estados

> Un actor tiene siete estados, un snapshot tiene dos storage states, y un worker tiene tres, y cada uno cambia lo que devuelve una petición.

Los nombres y números abajo vienen del archivo proto en v1.0.0. Guarda y compara los nombres. Los números cambiaron antes de 1.0.0, como explica [la sección 8.4](#s-upgrade-and-stale-advice).

La columna "qué devolvió una petición" viene de nuestras ejecuciones, a través de `kubectl ate proxy`. La mayoría de las filas son del guest de servidor x86 (24 vCPU, 47 GB, KVM anidado). Las filas de un nodo detenido y de la caída de base de datos son de otro guest x86 (16 vCPU, 23 GB). Esas son `ACTOR_STATE_RESUMING` y `ACTOR_STATE_REVERTING` en la primera tabla, y las filas de nodo detenido de la segunda.

## Estados de actor

| Número | Estado | Significado | Qué devolvió una petición en nuestras ejecuciones |
|---|---|---|---|
| 1 | `ACTOR_STATE_RESUMING` | Un worker está ligado, y la sandbox se está restaurando. | 504 en el timeout de cliente, luego 503 `actor lab-n/u1 unavailable`, para un actor en un nodo detenido. Un actor más se quedó en este estado después de una caída de base de datos. |
| 2 | `ACTOR_STATE_RUNNING` | El actor sostiene un worker, y la API lo cuenta como en ejecución. El estado no prueba que su proceso responda. | 200 en 0.06 a 0.09 s. Un actor cuyo proceso había salido se quedó en este estado y devolvió 503. |
| 3 | `ACTOR_STATE_SUSPENDING` | El worker escribe un checkpoint. | Una petición que estaba abierta cuando inició el suspend recibió un 503. Una petición nueva en este estado no se probó. |
| 4 | `ACTOR_STATE_SUSPENDED` | El actor no sostiene ningún worker. Tiene un snapshot, o nunca corrió. | 200 en 0.36 s, después de un resume |
| 5 | `ACTOR_STATE_CRASHED` | La sandbox o su worker se perdió, o un resume falló. | 503 en 0.06 s, `AssignWorker prerequisite not met` |
| 6 | `ACTOR_STATE_DELETING` | El workload se está deteniendo, y el registro se remueve después. | 503 en 0.06 a 0.08 s, `AssignWorker prerequisite not met` |
| 7 | `ACTOR_STATE_REVERTING` | El actor regresa a su snapshot durable. | 503 en 0.06 s, `AssignWorker prerequisite not met`, después de un revert que no pudo llegar al nodo |

El número 0 es `ACTOR_STATE_UNSPECIFIED`, que ningún actor guardado tiene. Ningún estado significa inactivo, pausado, o creado. Un actor nuevo está suspendido.

```figure
id: fig-r-3
kind: state
title: los siete estados de actor, cada transición, y lo que devuelve una petición
claim: Un actor crashed regresa a servicio solo a través de RevertActor, y cada ruta hacia RUNNING pasa por ResumeActor.
caption: Lee desde SUSPENDED a la izquierda. El número en cada caja es el valor del enum. Cada flecha tiene la llamada o el evento que la causa. Las flechas rosas son fallos. Las flechas grises punteadas vienen solo del código. Del enum ActorState y los workflows de lifecycle en v1.0.0, capture/lab/B-lifecycle/20-trace-ops.tsv, y capture/lab/J-container-death/10-trace.tsv.
```

## Transiciones

| De | A | Disparador | Visto en nuestras ejecuciones |
|---|---|---|---|
| ninguno | SUSPENDED | `CreateActor` | sí, en menos de 1 s |
| SUSPENDED | RESUMING, luego RUNNING | `ResumeActor`, que el router llama por cada petición | sí |
| RESUMING | CRASHED | El resume falló. En nuestras ejecuciones el snapshot node-local faltaba, o el worker no se había registrado después de un reinicio de nodo. La documentación agrega una sonda de wakeup que hace timeout. | sí, con un 500 `error resuming actor` |
| RUNNING | SUSPENDING, luego SUSPENDED | `SuspendActor` | sí |
| SUSPENDED | SUSPENDED | `SuspendActor` sobre un actor suspendido lo devuelve sin cambios. | del código |
| SUSPENDING | CRASHED | El suspend no pudo registrar su snapshot. | del código |
| RUNNING | CRASHED | El pod worker fue borrado. | sí, dentro de 0.6 s |
| RUNNING | CRASHED | El kernel mató al actor por memoria. | sí, entre 2 s y 4 s |
| RUNNING | CRASHED | El nodo se reinició. | sí |
| RUNNING | RUNNING | El proceso salió y la sandbox se quedó. No ocurre transición. | sí, por al menos 20 min |
| RUNNING | RUNNING | El nodo del actor se detuvo. No ocurre transición. | sí, por al menos 10 min |
| RESUMING | CRASHED | El nodo del actor se detuvo antes o durante el resume. | sí, 5 min 44 s después del comando de paro, después de 5 min 33 s en RESUMING con peticiones |
| RUNNING o CRASHED | REVERTING, luego SUSPENDED | `RevertActor` | sí, desde CRASHED en 0.22 s |
| SUSPENDED con un snapshot node-local | REVERTING, luego SUSPENDED | `RevertActor`, que descarta la copia en el nodo. El snapshot mismo se pierde solo si su subida aún no está completa. | sí, después de que el nodo del actor regresó: la siguiente respuesta tenía count 4, y las dos llamadas posteriores se perdieron. Con el nodo caído, el actor se quedó en REVERTING |
| REVERTING | REVERTING, luego SUSPENDED | Un segundo `RevertActor`, que continúa un revert que se detuvo a medio camino | sí, en 0.2 s, después de que el nodo y su `atelet` regresaron. Con el nodo caído, 4 de 4 reverts fallaron y el estado se quedó en REVERTING |
| REVERTING | CRASHED | El nodo del actor regresó, y no enviamos comando. | sí, en una ejecución, 15 s después del inicio del nodo. En cuatro ejecuciones el actor seguía en REVERTING después de 216 a 223 s |
| RUNNING | RUNNING | `ResumeActor` sobre un actor en ejecución lo devuelve sin cambios, con `resumed=false`. El router depende de esto por cada petición. | sí, en cada petición a un actor en ejecución |
| cualquiera | DELETING, luego removido | `DeleteActor` | sí |

Cuatro reglas siguen de la tabla.

- `ResumeActor` acepta un actor suspendido, un actor que ya está resumiendo, y un actor en ejecución, a quien devuelve sin cambios. Sobre un actor crashed devuelve `FAILED_PRECONDITION`.
- `RevertActor` acepta un actor que ya está revirtiendo, así que un segundo revert es la salida de un revert que se detuvo.
- Un actor crashed nunca sale de ese estado por sí solo. Algo debe llamar a `RevertActor` o `DeleteActor`.
- Un revert devuelve al actor a su último snapshot durable completado. Las llamadas que vinieron después de ese snapshot se pierden.

## Estados de storage de snapshot

| Estado | Significado | Cuánto, en nuestras ejecuciones |
|---|---|---|
| `SNAPSHOT_STORAGE_STATE_PENDING` | El snapshot está en un nodo y no está en el bucket. | 5 min 1 s a 5 min 11 s después de un suspend asíncrono, con timers por defecto, para cuatro actores |
| `SNAPSHOT_STORAGE_STATE_COMPLETED` | El snapshot está en el bucket. | alcanzado antes de que regresa un suspend síncrono |

El campo `locality` de un snapshot nombra el nodo que aún tiene una copia local. Se fijó por 30 minutos después del suspend en nuestra ejecución, y estuvo ausente después de eso. El campo `owner` es `SNAPSHOT_OWNER_ACTOR` para un snapshot del actor mismo y `SNAPSHOT_OWNER_TAG` para un snapshot golden o con tag.

## Fidelidad de snapshot

| Valor | Qué trae de vuelta un resume |
|---|---|
| `SNAPSHOT_FIDELITY_VOLUMES` | los directorios durables. Los procesos inician de nuevo. |
| `SNAPSHOT_FIDELITY_ROOTFS` | los directorios durables y los cambios al root filesystem. Los procesos inician de nuevo. |
| `SNAPSHOT_FIDELITY_MEMORY` | todo eso y la memoria de los procesos, que continúan. |

## Estados de worker

| Estado | Significado |
|---|---|
| `WORKER_STATE_UNAVAILABLE` | Registrado, y el scheduler no coloca ningún actor en él. Un worker nuevo inicia aquí. |
| `WORKER_STATE_ACTIVE` | El scheduler coloca actores en él mientras tenga espacio. |
| `WORKER_STATE_DRAINING` | Terminating. No se coloca ningún actor nuevo, y los actores ligados se quedan hasta que sean suspendidos. De una sola vía. |

`kubectl ate get worker` imprime el estado con los actores, la CPU, y la memoria que están reservadas contra la capacidad.

## Modos de durabilidad de un suspend

| Valor | CLI | Cuándo regresa la llamada |
|---|---|---|
| `DURABILITY_MODE_ASYNCHRONOUS` | `--mode async`, el por defecto | cuando el snapshot está en el nodo |
| `DURABILITY_MODE_SYNCHRONOUS` | `--mode sync` | cuando el snapshot nuevo está en el bucket. Un actor que ya está suspendido se devuelve tal cual, y su snapshot aún puede estar pendiente en el nodo. |

Sources: capture/lab/P-node-loss/74-second-revert.tsv, capture/lab/P-node-loss/88-pending-snapshot-node-returns.tsv, capture/lab/P-node-loss/return-b60.tsv, capture/lab/summary/node-loss-x86.json, capture/lab/V-validation/11-process-exit-long-watch/10-watch.tsv, api/ateapi/v1/ateapi.proto (enums ActorState, SnapshotStorageState, SnapshotOwner, SnapshotFidelity, WorkerState, DurabilityMode, and the comments on RevertActor and SuspendActor), cmd/ateapi/internal/controlapi/workflow_resume.go, workflow_suspend.go and workflow_revert.go, and docs/reference/api-guide.md at v1.0.0; capture/lab/L-gaps/multinode/70-stop-after-upload.tsv, capture/lab/L-gaps/multinode/90-stop-while-running.tsv, capture/lab/L-gaps/multinode/93-after-node-return.tsv, capture/lab/B-lifecycle/10-trace.tsv, capture/lab/B-lifecycle/20-trace-ops.tsv, capture/lab/D-durability/10-watch-part1.tsv, capture/lab/D-durability/10-watch-part2.tsv, capture/lab/D-durability/30-local-loss.tsv, capture/lab/D-durability/46-after-reboot-followup.txt, capture/lab/J-container-death/10-trace.tsv, capture/lab/E-dependency-loss/21-nonsteady-actors-after.txt, capture/lab/summary/failures-x86.json.