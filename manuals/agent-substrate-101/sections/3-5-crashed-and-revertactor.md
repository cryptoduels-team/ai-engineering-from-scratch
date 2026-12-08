# CRASHED y RevertActor

> Un actor crashed se queda crashed hasta que llamas a RevertActor, que lo devuelve a su último snapshot completado y descarta cada llamada posterior a él.

Un nodo de tu cluster se reinicia en la noche. Por la mañana, algunas sesiones responden 503 con un texto sobre `AssignWorker`. Una responde 503 con un texto sobre una conexión upstream. `kubectl get pods` muestra todos los pods como Running. Substrate no reparará ninguna de estas sesiones por sí solo, y una petición nueva tampoco.

Al terminar esta sección puedes distinguir desde un texto de error en qué estado está un actor. También puedes traerlo de vuelta con `RevertActor` y decir qué llamadas perdió.

## Cada forma en que llegamos a CRASHED

**ACTOR_STATE_CRASHED:** el estado de un actor cuyo sandbox, worker, o restauración se perdió. El actor no tiene worker. Su campo `status.crash` sostiene un tiempo y un mensaje.

| Lo que hicimos | Primera respuesta al llamador | `status.crash.message` |
|---|---|---|
| Borramos el pod worker de un actor en ejecución | 503, `AssignWorker prerequisite not met` | `worker pod went away while hosting the actor` |
| Quitamos el snapshot en el nodo antes de la subida, luego enviamos una petición | 500, `error resuming actor lab-c/x1` | `resume failed: atelet Restore: snapshot` … `has no usable local copy and no uploaded copy` |
| Reiniciamos el nodo antes de la subida, luego enviamos una petición | 500, `error resuming actor lab-c/r1` | `resume failed: atelet Restore: worker restore failed with a retryable error 3 times in a row, giving up` |
| Dejamos que el actor asignara memoria más allá de su límite | 503, `upstream connect error`, luego 503, `AssignWorker prerequisite not met` | `killed for exceeding its memory limit` |
| Reiniciamos el nodo bajo un actor en ejecución | 503, `AssignWorker prerequisite not met` | no registrado por nosotros |

La primera fila es el caso simple. El objeto actor dice qué pasó.

```listing
title: el status de my-counter-1 después de que borramos su pod worker
source: capture/lab/B-lifecycle/25-actor-crashed.yaml
lang: yaml
note: La lista de snapshots entre las dos partes está recortada.
---
status:
  assignedNode: kind-control-plane
  crash:
    crashTime: "2026-11-12T10:30:11.170436971Z"
    message: worker pod went away while hosting the actor
  lastAssignedGeneration: 3
  …
  state: ACTOR_STATE_CRASHED
```

La segunda y tercera fila son el costo de un suspend asíncrono. En ambas, el snapshot más nuevo estaba `SNAPSHOT_STORAGE_STATE_PENDING`, así que un solo nodo sostenía la única copia. En ambas, el actor aún parecía sano: su estado era `ACTOR_STATE_SUSPENDED`. La petición que intentó restaurarlo encontró la pérdida y lo crashed.

```listing
title: un snapshot pending se pierde, y la siguiente petición crashed el actor
source: capture/lab/D-durability/30-local-loss.tsv
lang: text
note: Seis líneas para el actor x1. La columna de snapshot está recortada de las dos líneas de estado.
---
2026-11-12T11:30:18.606Z	x1	removed-node-local-snapshot	uid 085b45fb-edb9-4523-ad30-3da55b3f34f0
2026-11-12T11:30:18.708Z	x1	call-after-loss	500	0.082402	error resuming actor lab-c/x1
2026-11-12T11:30:18.911Z	x1	state	ACTOR_STATE_CRASHED	kind-control-plane	…
2026-11-12T11:30:23.997Z	x1	call-again	503	0.063957	actor lab-c/x1 unavailable: AssignWorker prerequisite not met for Actor: lab-c/x1 (got: ACTOR_STATE_CRASHED, want ACTOR_STATE_SUSPENDED)
…
2026-11-12T11:30:25.241Z	x1	call-after-revert	200	0.416152	count=4 mb=50 fill=random sum=6296 process_age_s=0.8
2026-11-12T11:30:25.434Z	x1	state	ACTOR_STATE_RUNNING	kind-control-plane	…
```

Substrate no usó por sí solo el snapshot anterior ya completado. El actor tenía uno en el object store, y la petición aún falló.

El reinicio del nodo tiene un detalle que la tabla oculta.

**Medimos** un reinicio de nodo en el guest de servidor x86. La API de Kubernetes respondió después de 8 segundos, y todos los pods corrieron después de 147 segundos. Enviamos la petición menos de dos segundos después. El mensaje de crash no nombra un snapshot perdido. Dice que la restauración falló tres veces porque el worker aún no se había registrado. Así que una petición que llega demasiado pronto después de un reinicio de nodo puede crashed un actor suspendido, y no probamos una petición posterior.

Un evento no crashed nada. Borramos el pod de atelet mientras un snapshot estaba pending, y la siguiente petición devolvió 200 con el conteo intacto. El snapshot está en el disco del nodo, no en atelet.

## Lo que ve el llamador

Dos textos te dicen que un actor está crashed.

- `error resuming actor <atespace>/<name>`, con status 500. Solo la petición que encuentra la pérdida recibe este texto.
- `actor <atespace>/<name> unavailable: AssignWorker prerequisite not met for Actor: <atespace>/<name> (got: ACTOR_STATE_CRASHED, want ACTOR_STATE_SUSPENDED)`, con status 503. Cada petición posterior recibe este texto, y llega al instante.

`kubectl ate resume actor` se rechaza con el mismo texto y el código gRPC `FailedPrecondition`.

```listing
title: resume se rechaza para un actor crashed
source: capture/lab/B-lifecycle/20-trace-ops.tsv
lang: text
note: Una línea. Nuestra traza conservó los primeros 200 caracteres de la salida, así que falta el final del nombre del estado.
---
2026-11-12T10:30:17.301Z	resume-while-crashed	0.207s	Error: failed to resume actor: rpc error: code = FailedPrecondition desc = AssignWorker prerequisite not met for Actor: ate-demo-counter/my-counter-1 (got: ACTOR_STATE_CRASHED, want ACTOR_STATE_SUSPEN
```

Ningún retry ayuda. No pongas este 503 en el mismo bucle de retry que un 503 de un pool lleno.

## En ejecución en el estado, muerto en el sandbox

Un fallo no llega a `ACTOR_STATE_CRASHED` en absoluto. Le dijimos a un actor que llamara a `os.Exit(3)`.

```listing
title: el proceso sale y el actor se queda RUNNING
source: capture/lab/J-container-death/10-trace.tsv
lang: text
note: Cinco líneas para el actor j1. Cinco pares más del segundo y tercer líneas siguen en el archivo. La columna de snapshot y el final del error están recortados.
---
2026-11-12T11:30:45.229Z	j1	exit-request	200	0.065314	exiting with code 3
2026-11-12T11:30:47.441Z	j1	state	ACTOR_STATE_RUNNING	kind-control-plane	…
2026-11-12T11:30:47.518Z	j1	call	503	0.058459	upstream connect error or disconnect/reset before headers. reset reason: connection termination
…
2026-11-12T11:31:00.122Z	j1	suspend-attempt	Error: failed to suspend actor: rpc error: code = Internal desc = internal server error: workflow failed at step CallAteletSuspend: actor lab-c/j1 crashed…
2026-11-12T11:31:00.333Z	j1	state	ACTOR_STATE_CRASHED	kind-control-plane	…
```

**Medimos** un actor por cada tipo de muerte en el guest de servidor x86. Después de la salida, el estado fue `ACTOR_STATE_RUNNING` en 6 de 6 muestras a lo largo de 14 segundos, y las 6 peticiones recibieron el 503 de Envoy. Un kill por memoria es distinto: Substrate registró el crash 2.3 segundos después de la petición que inició la asignación. Una petición en ese intervalo recibió el texto de Envoy.

Catorce segundos no prueban mucho, así que repetimos la salida y vigilamos durante 20 minutos. Un actor no recibió petición. Un segundo actor recibió una petición cada 60 segundos.

```listing
title: 20 minutos después de la salida, y luego un suspend
source: capture/lab/V-validation/11-process-exit-long-watch/10-watch.tsv
lang: text
note: Seis líneas para el actor e1, que no recibió petición. Las 80 líneas de estado posteriores de e1 están recortadas, y todas dicen ACTOR_STATE_RUNNING. La columna de snapshot y el final del error están recortados.
---
2026-11-12T12:45:20.264Z	e1	exit-request	200	0.068987	exiting with code 3
2026-11-12T12:45:36.467Z	e1	state	ACTOR_STATE_RUNNING	kind-control-plane	…
…
2026-11-12T13:05:57.588Z	e1	call-after-watch	503	0.070948	upstream connect error or disconnect/reset before headers. reset reason: connection termination
2026-11-12T13:05:57.886Z	e1	suspend-attempt	Error: failed to suspend actor: rpc error: code = Internal desc = internal server error: workflow failed at step CallAteletSuspend: actor lab-v/e1 crashed…
2026-11-12T13:05:58.168Z	e1	state	ACTOR_STATE_CRASHED	kind-control-plane	…
2026-11-12T13:05:58.604Z	e1	after-revert	ACTOR_STATE_SUSPENDED	-	…
```

**Medimos** dos actores en el guest de servidor x86 (24 vCPU, 47 GB, KVM anidado), durante 20 minutos 36 segundos después de la salida. Ambos estuvieron `ACTOR_STATE_RUNNING` en cada muestra, 81 y 80 muestras a intervalos de 15 segundos. Las 20 peticiones al segundo actor devolvieron el 503 de Envoy. El primer suspend después de la vigilancia falló y marcó al actor crashed. Un revert lo devolvió a `ACTOR_STATE_SUSPENDED`, y la siguiente llamada devolvió 200 con el conteo del último snapshot durable.

Así que Substrate no encontró por sí solo una salida de proceso en 20 minutos, con peticiones o sin ellas. Cada actor muerto también conservó una CPU de su worker todo ese tiempo, lo que [la sección 4.5](#s-sizing-a-pool) cuenta. Una vigilancia más larga y un reinicio de worker son runs para la próxima edición.

En ambos runs un suspend encontró la salida. El checkpoint falló, y el suspend fallido marcó al actor crashed.

Tu harness debe cubrir el caso de salida. Si las peticiones devuelven `upstream connect error` y el estado es `ACTOR_STATE_RUNNING`, llama a `SuspendActor` y espera que falle. Un harness que suspende después de cada turno hace esto sin código extra.

## Un actor en un nodo que se detiene

Un nodo que se detiene y se queda caído da tres casos más, y ninguno empieza como `ACTOR_STATE_CRASHED`. Los ejecutamos en un cluster con dos nodos worker y detuvimos uno de los dos. [Placement](#s-placement) tiene la línea de tiempo y el lado del scheduler.

| El actor cuando el nodo se detuvo | Estado que ves | Texto de la petición o la llamada |
|---|---|---|
| Suspendido, y luego llega una petición | `ACTOR_STATE_RESUMING` por minutos, luego `ACTOR_STATE_CRASHED` | 504 al timeout del cliente, luego 503 `actor lab-n/u1 unavailable` después de 5 a 8 s |
| En ejecución | `ACTOR_STATE_RUNNING` | 503 `upstream connect error or disconnect/reset before headers. reset reason: connection termination` |
| Cualquiera de los dos, cuando llamas a `revert` | `ACTOR_STATE_RESUMING` o `ACTOR_STATE_REVERTING` | `another operation is in progress for this actor`, o `is not in a revertable state (got: ACTOR_STATE_RESUMING`, o `while calling atelet Terminate` |

**Medimos** estos casos en el segundo guest de servidor x86 (16 vCPU, 23 GB), con gVisor y un actor por caso. Un actor suspendido con un snapshot completo se quedó en `ACTOR_STATE_RESUMING` durante 5 min 33 s desde su primera petición. Estuvo crashed 5 min 44 s después del comando de parada. Un actor suspendido con un snapshot pending aún estaba en `ACTOR_STATE_RESUMING` 10 min 42 s después del comando de parada. No había recibido petición en los últimos 8 min 43 s. Un actor en ejecución se quedó `ACTOR_STATE_RUNNING` durante los 10 minutos y las 150 peticiones de nuestra sonda.

```listing
title: un revert se rechaza dos veces mientras el nodo está caído
source: capture/lab/L-gaps/multinode/80-stop-before-upload.tsv
lang: text
note: Cinco líneas para el actor p3. Las peticiones y los 10 minutos entre los dos reverts están recortados. Nuestra traza conservó los primeros 200 caracteres de cada error del CLI.
---
2026-11-12T12:22:55.258Z	node-stop	docker stop multi-worker2
2026-11-12T12:23:15.930Z	first-request	504	10.054853		|	ACTOR_STATE_RESUMING	multi-worker2	SNAPSHOT_OWNER_ACTOR:SNAPSHOT_STORAGE_STATE_COMPLETED:gen2:-,SNAPSHOT_OWNER_ACTOR:SNAPSHOT_STORAGE_STATE_PENDING:gen3:multi-worker2
2026-11-12T12:23:16.115Z	revert-attempt-1	Error: failed to revert actor: rpc error: code = Aborted desc = another operation is in progress for this actor 
…
2026-11-12T12:33:37.802Z	revert-attempt-2	Error: failed to revert actor: rpc error: code = FailedPrecondition desc = Actor lab-n/p3 is not in a revertable state (got: ACTOR_STATE_RESUMING, want one of [ACTOR_STATE_RUNNING ACTOR_STATE_CRASHED], or ACTOR_STATE_SUS
2026-11-12T12:33:38.407Z	probe-after-revert	503	0.193436	actor lab-n/p3 unavailable: AssignWorker prerequisite not met for Actor: lab-n/p3 (got: ACTOR_STATE_CRASHED, want ACTOR_STATE_SUSPENDED)	|	ACTOR_STATE_CRASHED	multi-worker2	SNAPSHOT_OWNER_ACTOR:SNAPSHOT_STORAGE_STATE_COMPLETED:gen2:-,SNAPSHOT_OWNER_ACTOR:SNAPSHOT_STORAGE_STATE_PENDING:gen3:multi-worker2
```

Tres reglas se siguen de estos runs.

- **Un `ACTOR_STATE_RESUMING` que dura es un síntoma.** Un resume de un actor pequeño toma menos de un segundo, y este estado duró minutos. En el primer run el crash vino un segundo después de que Kubernetes echó los pods worker, 5 minutos después de que el nodo estuvo `NotReady`. Sin una petición, nada movió al actor fuera del estado.
- **Un actor en ejecución en un nodo detenido no se marca crashed.** El llamador recibe el texto de un proceso que salió. Para distinguir los dos casos, ejecuta `kubectl ate get workers`. En un nodo detenido el worker está `WORKER_STATE_UNAVAILABLE`, o no está en la lista.
- **Un revert no ayudó mientras el nodo estuvo caído.** Falló o no tuvo efecto duradero en 4 de 4 intentos sobre tres actores. El revert del actor en ejecución lo dejó en `ACTOR_STATE_REVERTING`. Cada petición luego recibió 503 con `(got: ACTOR_STATE_REVERTING, want ACTOR_STATE_SUSPENDED)`.

Un segundo revert es la salida de `ACTOR_STATE_REVERTING`, y solo después de que el nodo volvió. `RevertActor` acepta un actor que ya está en ese estado, y continúa desde el paso donde se detuvo el intento anterior {{code}}. Un conjunto posterior de casos de parada de nodo lo probó.

**Medimos** un actor que estaba suspendido con `--mode sync`, en un segundo guest de servidor x86 (16 vCPU, 23 GB), en un run con cinco reverts. El primer revert empezó 10 s después del comando de parada, falló después de 20.2 s, y dejó al actor en `ACTOR_STATE_REVERTING`. Tres más fallaron en 0.2 s cada uno, a los 50 s, a los 71 s, y a los 371 s. Luego iniciamos el nodo. Su `atelet` corrió 15 s después, y el actor ya estaba `ACTOR_STATE_CRASHED` para entonces. El quinto revert devolvió en 0.2 s, y la siguiente petición devolvió 200 en 0.47 s en el otro nodo.

```listing
title: cuatro reverts fallan mientras el nodo está caído, y el quinto funciona
source: capture/lab/P-node-loss/74-second-revert.tsv
lang: text
note: Seis líneas para el actor i9. Las columnas son el tiempo, los segundos desde el comando de parada, el evento, y su detalle. Cada error está recortado después del nombre de la llamada que falló, y la fila del actor del quinto revert está recortada.
---
2026-11-12T14:51:05.501Z	t=30.6	revert-1-right-after-stop	20.2 s | Error: failed to revert actor: rpc error: code = Unavailable desc = while calling atelet Terminate: …
2026-11-12T14:51:24.853Z	t=50.0	revert-2-after-workers-unavailable	0.2 s | Error: failed to revert actor: rpc error: code = Unavailable desc = while calling atelet Terminate: …
…
2026-11-12T14:56:45.527Z	t=370.7	revert-4-after-eviction	0.2 s | Error: failed to revert actor: rpc error: code = Unavailable desc = while calling atelet Terminate: …
…
2026-11-12T14:57:00.955Z	t=386.1	atelet-on-node-running	atelet-gsmxg:Running atelet-tfq5g:Running 
2026-11-12T14:57:01.180Z	t=386.3	state-before-revert-5	ACTOR_STATE_CRASHED	multi-worker2	SNAPSHOT_OWNER_ACTOR:SNAPSHOT_STORAGE_STATE_COMPLETED:gen2:multi-worker2
2026-11-12T14:57:01.440Z	t=386.6	revert-5-after-node-return	0.2 s | ATESPACE   NAME   TEMPLATE      STATE                   WORKER POD   WORKER IPS   VERSION   AGE lab-n      i9     lab-n/nb-50   ACTOR_STATE_SUSPENDED   <none> …
```

Así que un revert repetido no termina el trabajo mientras el nodo está caído. En los otros casos, 3 a 28 reverts más de un actor en `ACTOR_STATE_REVERTING` todos fallaron. Cada revert fallido es una llamada más a un `atelet` que no está ahí.

El resultado después del retorno tiene una advertencia. En cuatro casos anteriores el actor aún mostraba `ACTOR_STATE_REVERTING` 216 a 223 s después del inicio del nodo, y no enviamos ningún comando en ese tiempo. En esos casos los pods del pool habían sido echados, y el nodo volvió sin ningún pod del pool. Nuestra limpieza luego removió esos actores, y no registramos cada resultado. Así que el estado se limpió solo después del retorno en un run, y no lo hizo en cuatro. Después de que un nodo vuelve, mira el estado, y envía el revert de nuevo si aún está `ACTOR_STATE_REVERTING`.

El camino que los primeros runs dejaron abierto también está medido. Un revert que espera hasta que los workers muestran `WORKER_STATE_UNAVAILABLE` libera una clase de actor: suspendido con `--mode sync`, y sin petición desde la parada. Tomó 7.1 s, y la siguiente petición corrió en el otro nodo. [La sección 8.2](#s-when-a-dependency-is-down) tiene el runbook para cada caso.

**No hagas revert de un actor que suspendiste en el modo por defecto.** Su snapshot más nuevo aún está `PENDING` en el nodo detenido, y vuelve con el nodo. En un run el nodo volvió después de 81 s. Una petición sin revert devolvió entonces 200 en 0.36 s, con count 6 después de 5. Un segundo actor en el mismo estado recibió primero un revert. Su siguiente respuesta tenía count 4, así que las dos llamadas después de su último snapshot durable se perdieron.

## RevertActor

**RevertActor:** la llamada que descarta la ejecución actual de un actor y lo devuelve a `ACTOR_STATE_SUSPENDED` en su último snapshot durable completado. Acepta un actor crashed, un actor en ejecución, y un actor suspendido cuyo snapshot más nuevo está en un nodo {{docs}}. También acepta un actor en `ACTOR_STATE_REVERTING`, para que puedas enviar un revert de nuevo {{code}}. En nuestro run ese segundo revert funcionó solo después de que el nodo del actor volvió.

Un revert detiene cualquier sandbox, remueve los archivos de snapshot en el nodo, y elimina una subida que no estaba completa {{docs}}. El actor vuelve sin nodo asignado, y la siguiente petición lo restaura desde el object store.

| Run | Último snapshot completado | Llamadas hechas después de él | Primera respuesta después del revert |
|---|---|---|---|
| Pod worker borrado | count 8 | 9, 10, 11 | count 9 |
| Snapshot en el nodo removido | count 3 | 4, 5 | count 4 |
| Nodo reiniciado | count 3 | 4, 5 | count 4 |

Las llamadas en la tercera columna se fueron. El actor responde como si nunca hubieran ocurrido.

**Medimos** un revert del actor contador en el guest de servidor x86: `kubectl ate revert actor` devolvió en 0.22 segundos. La primera petición después de un revert tomó 0.38 a 0.42 segundos en tres runs. Después del reinicio del nodo, esa primera petición esperó 5 segundos y recibió `no worker has room for the actor`, aunque todos los pods corrían. Una petición 78 segundos después devolvió 200. [Placement](#s-placement) explica ese 503: por algunos segundos después de que vuelve el control plane, ningún worker del pool está activo.

Un revert rebobina el actor solo. Una llamada de herramienta que el actor hizo después del snapshot sigue hecha, y un volumen externo conserva su contenido {{docs}}. Los volúmenes externos están planeados para la próxima edición.

```figure
id: fig-3-5
kind: decision
title: mi actor devuelve 503 o 500
claim: El texto del error te dice el estado del actor, y el estado te dice la única llamada que ayuda.
caption: Lee cada fila de izquierda a derecha. Las cajas rosa son errores y estados fallidos, y la última fila es un pool lleno con un actor sano. Los segundos son de nuestros runs en el guest de servidor x86. De capture/lab/D-durability/30-local-loss.tsv, capture/lab/J-container-death/10-trace.tsv, y capture/lab/D-durability/10-watch-part1.tsv.
```

Nuestra posición: decide en tu harness qué significa un crash, porque Substrate no lo hará. Después de nuestro reinicio de nodo, `my-counter-1` se quedó crashed hasta que lo revertimos a mano. Un revert es seguro de automatizar para un actor cuyas últimas llamadas puedan reenviarse sin un segundo efecto. Una llamada de herramienta que ya corrió queda hecha, así que la herramienta debe ignorar una repetición. Para cualquier otro actor, suspende con `--mode sync` en cada punto que no puedas perder.

```takeaways
- Lee el texto de error primero: AssignWorker nombra el estado después de got, upstream connect error significa un proceso o nodo muerto.
- Llama a kubectl ate revert actor para un actor crashed, porque resume se rechaza.
- Llama a SuspendActor sobre un actor en ejecución que devuelve 503, para que Substrate lo marque crashed.
- Cuenta las llamadas desde el último snapshot COMPLETED como perdidas después de un revert.
- Espera hasta que los workers estén registrados antes de enviar peticiones después de un reinicio de nodo.
- Mantén el 503 de crashed fuera del bucle de retry que usas para un pool lleno.
- Trata un actor que se queda en RESUMING como un actor en un nodo muerto, y comprueba su worker.
- Haz revert de un actor en un nodo detenido solo después de un sync suspend sin petición posterior, y con workers unavailable.
- Después de que el nodo vuelve, envía el revert de nuevo si el actor aún está en REVERTING.
- Nunca hagas revert de un actor suspendido en el modo por defecto mientras su nodo está caído.
```

Sources: capture/lab/summary/failures-x86.json, capture/lab/B-lifecycle/20-trace-ops.tsv, capture/lab/B-lifecycle/25-actor-crashed.yaml, capture/lab/B-lifecycle/26-actor-after-revert.yaml, capture/lab/D-durability/30-local-loss.tsv, capture/lab/D-durability/32-x1-after-loss.yaml, capture/lab/D-durability/34-x2-atelet-restart.log, capture/lab/D-durability/40-node-reboot.tsv, capture/lab/D-durability/44-r1-after-reboot.yaml, capture/lab/D-durability/46-after-reboot-followup.txt, capture/lab/D-durability/10-watch-part1.tsv, capture/lab/J-container-death/10-trace.tsv, capture/lab/J-container-death/14-j2-after-oom.yaml, capture/lab/V-validation/11-process-exit-long-watch/10-watch.tsv, capture/lab/V-validation/11-process-exit-long-watch/11-workers-end.txt, capture/lab/L-gaps/multinode/70-stop-after-upload.tsv, capture/lab/L-gaps/multinode/75-stop-after-upload-revert.tsv, capture/lab/L-gaps/multinode/80-stop-before-upload.tsv, capture/lab/L-gaps/multinode/90-stop-while-running.tsv, capture/lab/L-gaps/multinode/98-worker-state-rpcs.log, capture/lab/P-node-loss/74-second-revert.tsv, capture/lab/P-node-loss/10-a-quiet-revert.tsv, capture/lab/P-node-loss/88-pending-snapshot-node-returns.tsv, capture/lab/P-node-loss/return-b60.tsv, capture/lab/P-node-loss/return-bevict.tsv, capture/lab/P-node-loss/return-cquiet.tsv, capture/lab/P-node-loss/return-creq.tsv, capture/lab/summary/node-loss-x86.json. Agent Substrate v1.0.0: api/ateapi/v1/ateapi.proto (ActorStatus.crash, RevertActorRequest, ReportActorCrashed), cmd/ateapi/internal/controlapi/workflow_revert.go, docs/reference/api-guide.md (ResumeActor, RevertActor, Eviction).