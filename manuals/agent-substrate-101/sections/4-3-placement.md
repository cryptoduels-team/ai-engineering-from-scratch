# Placement: qué worker recibe al actor

> `ate-api-server` elige un worker en cada resume: filtra los workers, toma dos al azar, y liga el actor al que está menos cargado.

Tu actor corrió en un pod worker esta mañana y en otro después del almuerzo. O una petición falla con `no worker has room for the actor` mientras `kubectl ate get workers` muestra un worker con CPU libre. Ambos casos tienen la misma causa. Substrate coloca un actor de nuevo cada vez que lo restaura, y las reglas no son las del scheduler de Kubernetes.

Al terminar esta sección puedes listar los filtros que un worker debe pasar y predecir dónde se restaura un actor. También puedes explicar un error `no worker has room` en un pool que no está lleno.

La mayoría de nuestras ejecuciones tenían un nodo. Para esta sección también construimos un cluster con un nodo de control plane y dos nodos worker. Detuvimos un nodo worker cuatro veces. Un resultado va contra lo que sugería el código, y la sección dice dónde.

## Dos schedulers, dos trabajos

Kubernetes coloca pods worker en nodos, una vez, cuando arranca el pool. Nunca ve un actor.

Substrate coloca actores en workers. El scheduler es una función dentro de `ate-api-server`. Corre en la llamada `ResumeActor`, y lee los workers desde memoria y desde Postgres, no desde la API de Kubernetes {{code}}. Por eso la colocación continuó en nuestra prueba con el Kubernetes API server caído, como muestra [cuando una dependencia está caída](#s-when-a-dependency-is-down).

Un actor nuevo no tiene worker. `CreateActor` escribe una fila con el estado `ACTOR_STATE_SUSPENDED`, y la colocación espera la primera petición. Un suspend libera el worker de nuevo.

**Placement:** la elección de un worker para un actor, hecha en cada resume.

## Los filtros

```figure
id: fig-4-3
kind: flow
title: cómo ate-api-server elige un worker para un resume
claim: Un worker debe pasar seis comprobaciones antes de ser candidato, y el scheduler luego toma al menos cargado de dos candidatos aleatorios.
caption: Lee desde la esquina superior izquierda. Cada barra es una comprobación que un worker debe pasar. El rosa es el resultado sin candidato. El turquesa es la escritura a Postgres que liga al actor. De cmd/ateapi/internal/scheduling/scheduling.go en v1.0.0.
```

Un worker es candidato cuando todas estas cosas son verdaderas {{code}}:

1. Está registrado, y su estado es `WORKER_STATE_ACTIVE`.
2. Su clase de sandbox es la clase del snapshot desde el cual se restaura el actor.
3. Está en el nodo que sostiene el snapshot local del actor, si existe un snapshot local.
4. Su runtime puede restaurar el snapshot de memoria, si el snapshot tiene memoria.
5. Las etiquetas de su pool coinciden con el `workerSelector` del template y del actor.
6. Tiene espacio: un lugar de actor libre, y CPU y memoria libres para la reserva del actor.

Sin candidato, la llamada falla con `no worker has room for the actor`. El texto es el mismo sea cual sea el filtro que quitó al último worker. Así que el error no siempre significa que el pool esté lleno. Puede significar que los únicos workers con espacio son de la clase equivocada o sin la etiqueta correcta.

Con un candidato, ese worker recibe al actor. Con más, el scheduler toma dos al azar y conserva al menos cargado. La carga de un worker es su dimensión más llena: lugares de actores, CPU, o memoria.

El bind es una sola transacción de Postgres. Bloquea la fila del worker, comprueba el espacio de nuevo, y escribe la asignación. Dos resumes que compiten por el último lugar no pueden ganar ambos. El perdedor intenta de nuevo con otro worker.

## Lo que mostraron nuestras ejecuciones

Creamos cuatro actores en un pool de dos workers y enviamos a cada uno una petición, uno tras otro.

```listing
title: cuatro actores en dos workers
source: capture/lab/I-capacity/03-actors-when-full.txt
lang: text
note: El encabezado y las primeras cinco filas. Los actores suspendidos debajo están recortados.
---
ATESPACE   NAME    TEMPLATE           STATE                   WORKER POD                       WORKER IPS    VERSION   AGE
lab-c      b0-1    lab-c/ballast-0    ACTOR_STATE_RUNNING     lab-c/ballast-65cf95d875-bzgjd   10.244.0.26   43        69s
lab-c      b0-2    lab-c/ballast-0    ACTOR_STATE_RUNNING     lab-c/ballast-65cf95d875-f65dl   10.244.0.27   3         68s
lab-c      b0-3    lab-c/ballast-0    ACTOR_STATE_RUNNING     lab-c/ballast-65cf95d875-bzgjd   10.244.0.26   3         66s
lab-c      b0-4    lab-c/ballast-0    ACTOR_STATE_RUNNING     lab-c/ballast-65cf95d875-f65dl   10.244.0.27   3         65s
lab-c      b0-5    lab-c/ballast-0    ACTOR_STATE_SUSPENDED   <none>                                         1         63s
```

Los actores se alternan entre los dos pods. Con dos candidatos, el scheduler siempre compara ambos, y gana el más vacío. El quinto actor no encontró candidato y se quedó suspendido.

La ejecución de parking muestra la otra mitad de la regla. El actor `p3` esperó por un worker. Cuando suspendimos `p1`, `p3` se restauró en el pod que `p1` había usado {{run}}. Un actor no tiene worker hogar. Va a donde sea que haya un lugar libre en ese momento.

### Entre dos nodos

El scheduler compara workers, no nodos. En el cluster con dos nodos worker, el pool tenía cuatro workers, dos en cada nodo. Creamos 20 actores, enviamos a cada uno una petición, y los dejamos correr a todos.

```listing
title: a dónde fueron 20 actores en dos nodos y cuatro workers
source: capture/lab/L-gaps/multinode/52-placement-counts.txt
lang: text
---
node multi-worker 10
node multi-worker2 10
worker lab-n/ballast-5d6cf97747-xlw7d 6
worker lab-n/ballast-5d6cf97747-dpjlc 5
worker lab-n/ballast-5d6cf97747-5cmpq 5
worker lab-n/ballast-5d6cf97747-67bkm 4
```

**Medimos** esta dispersión en el segundo guest de servidor x86 (16 vCPU, 23 GB), con una ejecución de 20 actores en gVisor. Diez actores fueron a cada nodo, y los cuatro workers recibieron 6, 5, 5, y 4. Un create y un resume a través del CLI tomaron 0.95 a 1.19 segundos, con una mediana de 1.00 segundos.

## El nodo del último suspend

El filtro 3 es el que sorprende a la gente. Después de un suspend asíncrono, el snapshot está en el disco de un nodo, y el actor recuerda ese nodo.

```listing
title: un actor que recuerda su nodo
source: capture/lab/B-lifecycle/22-actor-after-async-suspend.yaml
lang: yaml
note: Dos líneas del status. El resto del objeto está recortado.
---
  assignedNode: kind-control-plane
  lastAssignedGeneration: 2
```

Mientras `assignedNode` está fijo, solo los workers en ese nodo son candidatos. La razón es velocidad: un resume desde el disco local omite la descarga desde el object store. En nuestras ejecuciones el nodo conservó al actor durante 30 minutos después del suspend, el default de la flag de `atelet` `--snapshot-detach-delay`. Después de eso el campo estaba vacío y cualquier nodo podía tomar al actor. [Fidelidad del snapshot, y dónde vive un snapshot](#s-snapshot-fidelity-and-where-a-snapshot-lives) tiene la línea de tiempo medida.

En el cluster con dos nodos worker, la regla se sostuvo en cada resume.

**Medimos** un actor en el segundo guest de servidor x86 (16 vCPU, 23 GB), con cinco suspends asíncronos. Una petición después de cada uno. Los 5 resumes fueron al nodo del suspend. El pod worker cambió entre los dos workers de ese nodo. Luego ejecutamos `kubectl cordon` en el nodo. Los siguientes 2 resumes fueron igualmente a ese nodo, en 0.41 y 0.29 segundos.

```listing
title: dos resumes en un nodo cordoned
source: capture/lab/L-gaps/multinode/60-sticky-cordon.tsv
lang: text
note: Seis líneas de la traza, desde el cordon hasta el segundo resume.
---
2026-11-12T12:02:26.555Z	cordon	multi-worker2
2026-11-12T12:02:26.986Z	resume-call-while-cordoned	200	0.408920	count=8 mb=50 sum=6613 process_age_s=8.2
2026-11-12T12:02:27.433Z	resumed-on	multi-worker2 pod lab-n/ballast-5d6cf97747-xlw7d
2026-11-12T12:02:28.977Z	suspended-sync	ACTOR_STATE_SUSPENDED	multi-worker2	SNAPSHOT_OWNER_ACTOR:SNAPSHOT_STORAGE_STATE_COMPLETED:gen8:multi-worker2
2026-11-12T12:02:29.292Z	resume-call-while-cordoned	200	0.293103	count=9 mb=50 sum=6613 process_age_s=9.0
2026-11-12T12:02:29.727Z	resumed-on	multi-worker2 pod lab-n/ballast-5d6cf97747-xlw7d
```

Un cordon es una marca de Kubernetes para pods nuevos, y el scheduler de Substrate no la lee. Así que un cordon no aleja a un actor suspendido de su nodo. La cuarta línea muestra un hecho más. Después de un suspend síncrono el snapshot está completo, y el actor aún nombra el nodo.

La regla tiene un costo cuando el nodo está lleno mientras otro nodo tiene workers libres. El código maneja ese caso en la misma llamada de resume {{code}}. `ate-api-server` le pide a `atelet` en ese nodo que suba el snapshot y borre la copia local, y luego prueba los otros nodos.

**Medimos** ese camino una vez, en el segundo guest de servidor x86 (16 vCPU, 23 GB), con ambos nodos worker arriba. Llenamos los cuatro workers, y una petición al actor suspendido recibió 503 después de 5.05 s, en 2 de 2 peticiones. El cuerpo era `no worker has room for the actor`, y el log de `ate-api-server` nombra el paso `DetachFromFullNode`. Luego liberamos un worker en el otro nodo, que no sostenía el snapshot. La siguiente petición devolvió 200 en 0.61 s en ese nodo, y el conteo del actor continuó.

Un drain toma el mismo camino. Después de `kubectl drain`, el nodo no tenía workers, y su `atelet` aún corría. Tres actores suspendidos se restauraron en el otro nodo en su primera petición, en 0.49 a 1.19 s. [Cuando una dependencia está caída](#s-when-a-dependency-is-down) tiene los cinco casos de drain.

## Cuando el nodo se detiene

Nuestra lectura del código decía que un actor con un snapshot durable olvida un nodo caído y se restaura en otro nodo. Nuestras ejecuciones no mostraron eso. Detuvimos un nodo worker cuatro veces, con el actor en una condición distinta cada vez. El otro nodo tenía dos workers activos con espacio en cada ejecución.

```figure
id: fig-4-3b
kind: timeline
title: un actor suspendido después de que su nodo se detiene
claim: Un actor suspendido con un snapshot completo se quedó en RESUMING 5 min 33 s en un nodo detenido, y luego pasó a CRASHED.
caption: Lee de izquierda a derecha desde el comando de parada. Las pistas son el nodo, sus dos workers como los lista la API, el estado del actor u1, y una barra por cada petición. El ámbar es el estado de paso y el rosa es fallo. De capture/lab/L-gaps/multinode/70-stop-after-upload.tsv, capture/lab/L-gaps/multinode/96-controller-events.log y capture/lab/L-gaps/multinode/98-worker-state-rpcs.log.
```

Primero, lo que Substrate sabe sobre el nodo.

**Medimos** la detección en el segundo guest de servidor x86 (16 vCPU, 23 GB), en 4 de 4 paradas. Los workers del nodo detenido se listaron `WORKER_STATE_ACTIVE` durante 43 a 51 segundos después del comando de parada. Luego se marcaron `WORKER_STATE_UNAVAILABLE`, en el momento en que Kubernetes reportó el nodo `NotReady`. Kubernetes echó los pods worker 5 minutos después, y el Deployment creó dos pods nuevos en el otro nodo.

```listing
title: cómo ate-controller se entera de que un worker se fue
source: capture/lab/L-gaps/multinode/96-controller-events.log
lang: json
note: Una línea de log, 43 segundos después del primer comando de parada.
---
{"time":"2026-11-12T12:03:19.231654833Z","level":"INFO","msg":"Syncer: marking worker unavailable (pod not Ready)","worker":"090b9723-a53d-4e0c-a139-741942971a78","pod":"lab-n/ballast-5d6cf97747-67bkm"}
```

La razón en esa línea es un pod que no está Ready. Substrate se enteró del nodo muerto desde Kubernetes, y en nuestras ejecuciones nada en Substrate lo reportó antes. Durante esos 43 a 51 segundos, el scheduler puede darle un resume nuevo a un worker en un nodo que ya se fue.

Segundo, lo que le pasó al actor en cada uno de las cuatro ejecuciones.

| El actor cuando el nodo se detuvo | Lo que vio el llamador | El estado del actor |
|---|---|---|
| Suspendido con `--mode sync`, snapshot `COMPLETED`, y luego una petición cada pocos segundos | 504 después de 10 s, cuando Envoy dejó de esperar al router, luego 503 `actor lab-n/u1 unavailable` después de 5 a 8 s. Desde 5 min 44 s después del comando de parada, 503 al instante con `AssignWorker prerequisite not met` | `RESUMING` en el nodo detenido desde la primera petición, luego `CRASHED` |
| Lo mismo, con un `revert` 31 s después del comando de parada y antes de cualquier petición | El `revert` devolvió `SUSPENDED` sin nodo. La primera petición luego ligó al actor a un worker del nodo detenido. Recibió 504 después de 10 s, cuando Envoy dejó de esperar, y cada una de las 19 siguientes pidió 503 | `RESUMING` en el nodo detenido durante los 2.5 min que sondamos |
| Suspendido en el modo por defecto, snapshot `PENDING`, peticiones por 2 min y luego ninguna | 504, luego 503. Un `revert` después de la primera petición falló: `another operation is in progress for this actor` | Aún `RESUMING` 10 min 42 s después del comando de parada, sin petición en los últimos 8 min 43 s. Un segundo `revert` falló: `not in a revertable state`. El actor estaba `CRASHED` en la siguiente petición, 0.6 s después de ese segundo intento. La traza no puede decir cuál de los dos causó el cambio |
| `RUNNING` en el nodo | 503 en cada una de 150 peticiones: `upstream connect error or disconnect/reset before headers`. Un `revert` falló: `while calling atelet Terminate` | `RUNNING` durante los 10 min que sondamos, luego `REVERTING` después del revert fallido |

```listing
title: el primer run, del suspend al crash
source: capture/lab/L-gaps/multinode/70-stop-after-upload.tsv
lang: text
note: Siete líneas de la traza. Las 40 peticiones entre la segunda petición y la última petición en el estado RESUMING están recortadas.
---
2026-11-12T12:02:36.103Z	suspended-sync	ACTOR_STATE_SUSPENDED	multi-worker2	SNAPSHOT_OWNER_ACTOR:SNAPSHOT_STORAGE_STATE_COMPLETED:gen2:multi-worker2
2026-11-12T12:02:36.563Z	node-stop	docker stop multi-worker2
2026-11-12T12:02:46.908Z	node-stopped	multi-worker2
2026-11-12T12:02:57.202Z	probe	504	10.055616		|	ACTOR_STATE_RESUMING	multi-worker2	SNAPSHOT_OWNER_ACTOR:SNAPSHOT_STORAGE_STATE_COMPLETED:gen2:multi-worker2
2026-11-12T12:03:07.214Z	probe	503	7.777073	actor lab-n/u1 unavailable	|	ACTOR_STATE_RESUMING	multi-worker2	SNAPSHOT_OWNER_ACTOR:SNAPSHOT_STORAGE_STATE_COMPLETED:gen2:multi-worker2
…
2026-11-12T12:08:14.892Z	probe	503	5.051588	actor lab-n/u1 unavailable	|	ACTOR_STATE_RESUMING	multi-worker2	SNAPSHOT_OWNER_ACTOR:SNAPSHOT_STORAGE_STATE_COMPLETED:gen2:multi-worker2
2026-11-12T12:08:20.312Z	probe	503	3.190662	actor lab-n/u1 unavailable: AssignWorker prerequisite not met for Actor: lab-n/u1 (got: ACTOR_STATE_CRASHED, want ACTOR_STATE_SUSPENDED)	|	ACTOR_STATE_CRASHED	multi-worker2	SNAPSHOT_OWNER_ACTOR:SNAPSHOT_STORAGE_STATE_COMPLETED:gen2:multi-worker2
```

Nuestro cliente permitió 12 s para cada una de estas peticiones. Así que el 504 a los 10.06 s vino del dataplane, en el límite que [la sección 4.4](#s-request-parking) describe. Primero lo leímos como nuestro propio timeout.

**Un actor suspendido no se movió al otro nodo.** Este es el resultado que va contra nuestra lectura del código. En la primera ejecución el snapshot estaba completo en el object store, y el otro nodo tenía dos workers libres. El actor aún se quedó ligado al nodo detenido.

Estuvo en `ACTOR_STATE_RESUMING` 5 min 33 s desde su primera petición. Estuvo `ACTOR_STATE_CRASHED` 5 min 44 s después del comando de parada. Substrate v1.0.0 no movió un actor fuera de un nodo muerto por sí solo en ninguno de nuestras ejecuciones.

Un `revert` tampoco liberó al actor, en 4 de 4 intentos en tres ejecuciones. En la segunda ejecución llegó demasiado pronto. Los workers del nodo detenido aún se listaban como activos, y la siguiente petición eligió uno de ellos. En la tercera ejecución el resume en progreso bloqueó ambos intentos. En la cuarta ejecución el revert necesitó `atelet` en el nodo detenido, y el actor se quedó en `ACTOR_STATE_REVERTING`.

Esas cuatro ejecuciones dejaron una pregunta: ¿ayuda un `revert` cuando lo envías después de que los workers se marcan unavailable? Un segundo conjunto de 13 casos de parada de nodo lo respondió. Sí, pero solo para una clase de actor.

**Medimos** cada caso una vez, en un segundo guest de servidor x86 (16 vCPU, 23 GB). El cluster tenía dos nodos worker, el dataplane Envoy, y los timers por defecto. En el primer caso, un actor fue suspendido con `--mode sync` y no recibió petición después de la parada. Los workers del nodo mostraron `WORKER_STATE_UNAVAILABLE` a los 45 s. Un `revert` luego tomó 7.1 s y devolvió al actor sin nodo. La siguiente petición lo restauró en el otro nodo en 0.56 s, y el conteo continuó desde el snapshot.

```listing
title: el único revert que funcionó mientras el nodo estuvo caído
source: capture/lab/P-node-loss/10-a-quiet-revert.tsv
lang: text
note: Cuatro líneas de la traza. Las columnas son el tiempo, los segundos desde el comando de parada, el evento, y su detalle. La fila del actor que imprimió el revert está recortada.
---
2026-11-12T12:53:34.330Z	t=0.7	node-stopped	multi-worker2
2026-11-12T12:54:18.228Z	t=44.6	workers-of-stopped-node-not-active	      2 WORKER_STATE_ACTIVE       2 WORKER_STATE_UNAVAILABLE 
2026-11-12T12:54:25.821Z	t=52.1	revert	7.1 s | ATESPACE   NAME   TEMPLATE           STATE                   WORKER POD   WORKER IPS   VERSION   AGE lab-n      a1     lab-n/ballast-50   ACTOR_STATE_SUSPENDED   <none>                    8         56s 
2026-11-12T12:54:26.821Z	t=53.1	first-request	200	0.560088	count=4 mb=50 sum=6613 process_age_s=4.9	|	ACTOR_STATE_RUNNING	multi-worker	SNAPSHOT_OWNER_ACTOR:SNAPSHOT_STORAGE_STATE_COMPLETED:gen2:-
```

La condición es estrecha. La misma clase de actor, con revert 10 s después del comando de parada, fue a `ACTOR_STATE_REVERTING`. Se quedó ahí hasta que el nodo volvió. Un actor que había recibido petición fue rechazado 19 de 19 veces mientras estaba `ACTOR_STATE_RESUMING`. Un actor con snapshot `PENDING`, y un actor `RUNNING`, fueron a `ACTOR_STATE_REVERTING` en el primer revert. En todos estos casos el revert llama a `atelet` en el nodo detenido, y esa llamada falla.

Un camino funcionó en todos los estados: un tag que existe antes de que el nodo se detenga. Un actor nuevo desde el tag sirvió su primera petición en el otro nodo 1.2 s después del comando de creación. En 3 de 3 rescates. [La sección 8.2](#s-when-a-dependency-is-down) tiene el runbook para cada caso, y [la figura 8.2d](#fig-8-2d) lo pone en una página. Sin un tag, trata un nodo detenido como una caída para cada actor que recibió petición.

Un actor `RUNNING` en un nodo muerto es el peor caso de ver. Su estado no cambió en 10 minutos, así que una lista de actores no muestra nada malo. [CRASHED y RevertActor](#s-crashed-and-revertactor) tiene los textos de error para cada caso.

Cuando el nodo volvió, estuvo `Ready` en segundos. No tenía ninguno de los cuatro pods del pool en tres de los cuatro retornos. Los pods nuevos corrían en el otro nodo. Kubernetes no los devuelve, y ningún actor nuevo fue al nodo retornado por más de 3 minutos. Después de borrar dos pods del pool a mano, el primer actor llegó al nodo retornado 23 a 35 s tras el inicio.

El segundo conjunto de casos dio la misma división, con más retornos. Después de una caída más corta que el tiempo de eviction, el nodo conservó sus pods del pool. El primer actor nuevo fue a él 23 a 45 segundos después del inicio, en cinco retornos. Después de una caída más larga el nodo no tenía ningún pod del pool, en siete de siete retornos. Ningún actor nuevo fue a él en los 216 a 223 segundos que vigilamos. Substrate no rebalancea un pool.

**Medimos** dos veces el caso en que el otro nodo no tenía espacio. Usamos la misma máquina virtual. El sistema aceptó `revert`, pero devolvió 503 tras 5 s con el mensaje `no worker has room for the actor`. Ocurrió en 8 de 8 solicitudes.

El actor permaneció en `ACTOR_STATE_SUSPENDED`. En una ejecución respondió 1.6 s después de liberar un proceso de trabajo. En la otra respondió 1.7 s después de ampliar el grupo. [Cuando una dependencia está caída](#s-when-a-dependency-is-down) recoge ambas ejecuciones.

La próxima edición agrega un pool con workers de reserva en un tercer nodo. También una pérdida de nodo con la clase microVM. También agrega un nodo que está vivo e inaccesible.

## Después de un reinicio de nodo

Un reinicio del nodo remueve todos los workers de una vez. Eso lo hicimos dos veces en el nodo único del guest de servidor x86. La primera ejecución envió una petición después de que los pods volvieron. La segunda ejecución probó un resume cada 2 a 3 segundos y listó los workers cada vez.

**Medimos** la primera recuperación en el guest de servidor x86 (24 vCPU, 47 GB, KVM anidado), una ejecución. La API de Kubernetes volvió a responder después de 8 segundos, y todos los pods estaban corriendo después de 147 segundos. Una petición para un actor suspendido luego devolvió 503 con `no worker has room for the actor`. La misma petición devolvió 200 unos 80 segundos después.

La segunda ejecución muestra por qué.

| Segundos desde el comando de reinicio | Lo que vimos |
|---|---|
| 0 a 10 | El comando de reinicio corre. |
| 10 a 157 | `kubectl ate` falla con `no ready api pods in ate-system`. Kubernetes reporta el nodo `Ready` desde los 18 s. |
| 160 | `ate-api-server` responde por primera vez. Lista los 11 workers como `WORKER_STATE_ACTIVE`. Un resume falla con `while calling atelet Restore`. |
| 163 a 171 | Cada worker anterior al reinicio se marca `WORKER_STATE_UNAVAILABLE`. Un resume falla, porque el worker asignado al actor `is unavailable`. |
| 174 | El primer resume que funciona. |
| 178 a 191 | Los workers vuelven a `WORKER_STATE_ACTIVE` uno por uno. A los 191 s, 11 de 11 están activos. |

**Medimos** esta línea de tiempo en el guest de servidor x86 (24 vCPU, 47 GB, KVM anidado), con un reinicio y un actor suspendido. Cada sondeo hizo un intento de resume.

El mecanismo tiene tres pasos. Cuando vuelve el control plane, primero sirve la lista de workers que tenía antes del reinicio. Luego marca cada uno de esos workers como unavailable. Cada worker vuelve a activo cuando se registra a través de `atelet`, como [WorkerPool](#s-workerpool) describe. Entre el segundo y el tercer paso, ningún worker del pool es candidato.

Un resume en esa ventana falla por falta de espacio o por un worker unavailable. La ventana fue de 10 a 30 segundos en esta ejecución. En la primera ejecución nuestro único retry vino 80 segundos después, así que la ventana pareció más larga de lo que era.

La parte larga de la recuperación es el control plane, no los workers. `ate-api-server` necesitó 160 de los 191 segundos.

Planea esto después de un reinicio de nodo: ninguna llamada funciona hasta que `ate-api-server` responde. Los resumes pueden fallar por unos 30 segundos más. No uses una comprobación de que todos los pods están Running como señal. Kubernetes mostró el estado viejo de los pods al inicio: 0 pods sin correr a los 10 segundos, y 21 a los 18 segundos.

Un actor que estaba corriendo en un nodo que se reinicia queda `ACTOR_STATE_CRASHED`, y [CRASHED y RevertActor](#s-crashed-and-revertactor) lo cubre. Un nodo que se queda caído es distinto, como muestra la tabla de arriba. No repetimos el reinicio en un cluster donde el control plane y los workers están en nodos distintos.

## Dirige la colocación con etiquetas

Tienes dos herramientas, y ambas son etiquetas {{docs}}:

- **Etiquetas y selectores de pool.** Pon una etiqueta en el objeto WorkerPool, y selecciónala en el template con `workerSelector.matchLabels`. Un actor puede agregar su propio selector, y ambos deben coincidir.
- **Reglas de nodo para el pool.** `spec.template.nodeSelector`, `tolerations` y `nodeAffinity` del pool deciden qué nodos usan los pods worker. Actúan sobre Kubernetes, antes de que exista ningún actor.

No hay forma de fijar un actor a un worker, y no hay prioridad entre actores. Un template puede seleccionar pools con distintos tipos de CPU, y eso no es prudente. Un snapshot de memoria de un tipo no siempre puede restaurarse en el otro.

```takeaways
- Lee no worker has room como sin candidato, luego comprueba clase, nodo, etiquetas, y espacio.
- Espera un actor en un worker distinto después de cada resume.
- Mantén workers libres en cada nodo, porque un actor suspendido solo se restaura en su último nodo.
- No esperes que un cordon o un suspend síncrono muevan a un actor suspendido.
- Trata un nodo detenido como una caída para cada actor que recibió petición después de la parada.
- Haz revert de un actor en calma suspendido con sync solo después de que sus workers muestren `WORKER_STATE_UNAVAILABLE`.
- Conserva un tag de cada actor que no puedas perder, y rescátalo con `create actor --tag`.
- Espera que un nodo drenado libere a sus actores suspendidos en su siguiente petición.
- Después de un reinicio de nodo, espera hasta que ate-api-server responda, luego reintenta resumes por 30 segundos.
```

Sources: capture/lab/summary/full-node-x86.json, capture/lab/summary/node-drain-x86.json, capture/lab/T-drain-store/70-f3-survivor-full-no-revert-request-only.tsv, capture/lab/T-drain-store/78-control-plane-events.log, capture/lab/I-capacity/03-actors-when-full.txt, capture/lab/I-capacity/14-workers-full.txt, capture/lab/I-capacity/15-actors-after.txt, capture/lab/B-lifecycle/22-actor-after-async-suspend.yaml, capture/lab/A-quickstart/60-state.log, capture/lab/D-durability/10-watch-part2.tsv, capture/lab/D-durability/40-node-reboot.tsv, capture/lab/D-durability/46-after-reboot-followup.txt, capture/lab/summary/timers-x86.json, capture/lab/summary/failures-x86.json, capture/lab/L-gaps/multinode/50-placement.tsv, capture/lab/L-gaps/multinode/52-placement-counts.txt, capture/lab/L-gaps/multinode/60-sticky-cordon.tsv, capture/lab/L-gaps/multinode/70-stop-after-upload.tsv, capture/lab/L-gaps/multinode/71-workers.txt, capture/lab/L-gaps/multinode/75-stop-after-upload-revert.tsv, capture/lab/L-gaps/multinode/80-stop-before-upload.tsv, capture/lab/L-gaps/multinode/90-stop-while-running.tsv, capture/lab/L-gaps/multinode/85-node-return.tsv, capture/lab/L-gaps/multinode/96-controller-events.log, capture/lab/L-gaps/multinode/97-k8s-node-events.txt, capture/lab/L-gaps/multinode/98-worker-state-rpcs.log, capture/lab/L-gaps/restart/10-poll.tsv, capture/lab/L-gaps/restart/11-workers-each-poll.txt, capture/lab/L-gaps/restart/23-ateapi.log, capture/lab/P-node-loss/10-a-quiet-revert.tsv, capture/lab/P-node-loss/74-second-revert.tsv, capture/lab/P-node-loss/20-b60-requests-revert-loop.tsv, capture/lab/P-node-loss/50-c-pending-snapshot.tsv, capture/lab/P-node-loss/60-d-running.tsv, capture/lab/P-node-loss/80-tag-rescue.tsv, capture/lab/P-node-loss/85-tag-rescue-running-and-pending.tsv, capture/lab/summary/node-loss-x86.json; cmd/ateapi/internal/scheduling/scheduling.go, cmd/ateapi/internal/controlapi/workflow_resume.go, cmd/ateapi/internal/controlapi/workflow_resume_detach.go, cmd/ateapi/internal/store/atepg/worker_assignment.go, cmd/atelet/main.go at v1.0.0; docs/reference/api-guide.md, docs/reference/sandbox-classes.md at v1.0.0.