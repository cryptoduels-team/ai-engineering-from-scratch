# SuspendActor y ResumeActor

> Substrate suspende un actor solo cuando un llamador lo pide, y en nuestro servidor de pruebas un resume costó unos 2 ms por cada MiB con datos.

Creaste un actor por la tarde, le enviaste cinco peticiones, y te fuiste a casa. El quickstart te dijo que Substrate hace checkpoint de un actor inactivo. A la mañana siguiente el actor sigue `ACTOR_STATE_RUNNING`, y aún sostiene una CPU completa de su worker. Nada está roto. Substrate v1.0.0 no tiene temporizador de inactividad.

Al terminar esta sección puedes decidir quién llama a `SuspendActor` en tu sistema y elegir entre sus dos modos. También puedes predecir el tiempo de resume de un actor desde la memoria que sostiene.

## Substrate no suspende un actor inactivo

Enviamos cinco peticiones a `my-counter-1` y luego no enviamos nada durante 900 segundos. Un script leyó el estado cada 15 segundos.

```listing
title: 900 segundos sin petición
source: capture/lab/B-lifecycle/10-trace.tsv
lang: text
note: El inicio y el final de la vigilancia. Las 58 líneas de estado entre ellas están recortadas, y todas dicen ACTOR_STATE_RUNNING.
---
2026-11-12T10:14:22.822Z	idle-watch-start	no requests for 900 s
2026-11-12T10:14:37.832Z	state	ACTOR_STATE_RUNNING	-
…
2026-11-12T10:29:35.957Z	state	ACTOR_STATE_RUNNING	-
2026-11-12T10:29:36.168Z	idle-watch-end
2026-11-12T10:29:36.265Z	call-after-idle	200	0.080377	preserved memory count: 6 | preserved file counter: 6 | preserved rootfs counter: 6
```

Las 60 muestras fueron `ACTOR_STATE_RUNNING`, y la sexta llamada continuó el conteo en 0.08 segundos. El código coincide: ningún componente de v1.0.0 suspende un actor porque esté inactivo {{code}}. La referencia de API dice lo mismo, y la página del quickstart no {{docs}}.

Un actor inactivo en ejecución no es gratis. Conserva la CPU y la memoria que su template reservó en el worker. Mientras `my-counter-1` corría, su worker mostró 1,000 de 1,000 millicores en uso. [La sección 4.5](#s-sizing-a-pool) convierte eso en un tamaño de pool.

Así que el trabajo le pertenece al llamador, y en la práctica al harness del agente. En nuestra ejecución, kagent suspendió al actor después de 98 de 98 turnos. [La sección 7.1](#s-kagent-on-substrate) muestra ese patrón y su costo.

## SuspendActor: asíncrono o síncrono

**SuspendActor:** la llamada que hace checkpoint de un actor en ejecución, detiene su sandbox, y libera su lugar en el worker. Tiene dos modos de durabilidad.

- El modo asíncrono es el por defecto. La llamada devuelve cuando el snapshot está en el disco del nodo. atelet lo sube al object store después.
- El modo síncrono devuelve solo cuando el snapshot está en el object store. Usa `kubectl ate suspend actor --mode sync`.

El objeto actor muestra la diferencia.

```listing
title: los snapshots de un actor después de cada tipo de suspend
source: capture/lab/B-lifecycle/20-trace-ops.tsv
lang: text
note: Dos líneas de la traza. La primera sigue a un suspend asíncrono, y la segunda sigue a un suspend con --mode sync.
---
2026-11-12T10:30:08.028Z	state	ACTOR_STATE_SUSPENDED	kind-control-plane	5	SNAPSHOT_OWNER_TAG:SNAPSHOT_STORAGE_STATE_COMPLETED:gen1,SNAPSHOT_OWNER_ACTOR:SNAPSHOT_STORAGE_STATE_PENDING:gen2
…
2026-11-12T10:30:09.378Z	state	ACTOR_STATE_SUSPENDED	kind-control-plane	9	SNAPSHOT_OWNER_ACTOR:SNAPSHOT_STORAGE_STATE_COMPLETED:gen3
```

Después del suspend asíncrono, la generación 2 está `SNAPSHOT_STORAGE_STATE_PENDING`. El object store aún no la tiene, así que la generación anterior queda como la copia durable. Después del suspend síncrono, la generación 3 está `SNAPSHOT_STORAGE_STATE_COMPLETED`, y Substrate liberó las anteriores. [La sección 3.4](#s-snapshot-fidelity-and-where-a-snapshot-lives) sigue un snapshot así durante 42 minutos.

| Memoria sostenida | Suspend asíncrono, mediana | Suspend síncrono, mediana |
|---|---|---|
| 0 MiB | 0.34 s | 0.40 s |
| 50 MiB | 0.50 s | 1.03 s |
| 200 MiB | 0.79 s | 2.02 s |
| 500 MiB | 1.17 s | 3.59 s |
| 1,000 MiB | 1.95 s | 6.41 s |

**Medimos** el tiempo hasta que `kubectl ate suspend actor` devolvió, en el guest de servidor x86 (24 vCPU, 47 GB, KVM anidado) con gVisor. La columna asíncrona tiene 10 suspends por cada tamaño, y la síncrona tiene 5. El actor sostenía bytes aleatorios, que no se comprimen. El tiempo extra está cerca de la subida misma. En una ejecución aparte, atelet registró 2.0 a 2.1 segundos por cada una de cuatro subidas de un snapshot de 500 MiB.

```figure
id: fig-3-3b
kind: chart
title: suspend asíncrono contra síncrono
claim: A 1,000 MiB un suspend síncrono tomó 6.4 segundos, y el suspend asíncrono por defecto tomó 2.0 segundos.
caption: Cada punto es un suspend, y cada línea une las medianas de un modo. El violeta devuelve con el snapshot en el nodo, y el turquesa devuelve después de la subida. Medido en el guest de servidor x86. De capture/lab/summary/suspend-x86.json.
```

## Un suspend no espera peticiones abiertas

Un suspend detiene el sandbox al instante, también cuando el actor está a mitad de una petición. Le dimos a un actor un handler que duerme 10 segundos, le enviamos una petición, y suspendimos al actor 2 segundos después.

```listing
title: un suspend 2 segundos dentro de una petición de 10 segundos
source: capture/lab/V-validation/12-suspend-during-request/10-inflight.tsv
lang: text
note: Tres líneas del run asíncrono. El final de la línea del suspend está recortado, y las líneas entre ellas están recortadas.
---
2026-11-12T12:52:10.848Z	async	slow-request-ended	503	2.218030	upstream connect error or disconnect/reset before headers. reset reason: connection termination
2026-11-12T12:52:10.992Z	async	suspend-2s-into-request	0.376s	ATESPACE   NAME       TEMPLATE       STATE                   WORKER POD   WORKER IPS   VERSION   AGE lab-v      sl-async   lab-v/tiny-0   ACTOR_STATE_SUSPENDED…
…
2026-11-12T12:52:11.431Z	async	next-call	200	0.228121	tag=v3 count=2 mb=0 fill=zero sum=0 rootfs=-1 data=-1 pid=1 process_age_s=2.4 child[none]
```

**Medimos** esto una vez en cada modo en el guest de servidor x86 (24 vCPU, 47 GB, KVM anidado). El cliente de la petición abierta recibió un 503 después de 2.2 segundos en ambos modos. La llamada de suspend devolvió éxito en 0.38 segundos en el modo asíncrono y 0.48 segundos en el modo síncrono, sin ninguna advertencia. La siguiente petición restauró al actor en 0.23 segundos, y el conteo continuó en 2.

Substrate no reproduce la petición que se cortó. El snapshot deja al actor a mitad de su handler, y el cliente ya se fue cuando el handler termina. Así que el llamador de `SuspendActor` debe saber que el actor está inactivo. Un harness que suspende después de cada turno lo sabe. Un temporizador que suspende por reloj no lo sabe.

## ResumeActor: quién lo llama y dónde corre

**ResumeActor:** la llamada que coloca un actor suspendido en un worker y restaura su snapshot más nuevo. El router hace esta llamada por cada petición, así que una petición simple basta para iniciar un actor. `kubectl ate resume actor` hace la misma llamada sin petición.

Un resume mira el nodo primero. Después de un suspend, el actor queda asignado a su nodo mientras ese nodo sostenga el snapshot. `ResumeActor` luego prueba los workers en ese nodo {{docs}}. Si el snapshot solo está en el object store, atelet lo descarga primero, en el nodo del worker que eligió el scheduler.

## Tiempo de resume contra la memoria sostenida

Construimos un actor que sostiene una cantidad fija de memoria aleatoria y lee un byte en cada MiB en cada petición. Lo suspendimos, esperamos, y medimos la siguiente petición.

```figure
id: fig-3-3
kind: chart
title: tiempo de resume contra memoria sostenida, desde el nodo y desde el object store
claim: Un resume desde el nodo tomó 2.2 segundos a 1,000 MiB, y un resume desde el object store tomó 4.7 segundos.
caption: Cada punto es un resume, y cada línea une las medianas de un camino. El violeta restaura el snapshot en el nodo, y el turquesa lo descarga primero desde el object store. La línea punteada marca 0.5 segundos. El primer resume desde el nodo a 1,000 MiB tomó 5.09 segundos, y los otros nueve tomaron máximo 2.45 segundos. Medido en el guest de servidor x86. De capture/lab/summary/resume-x86.json.
```

| Memoria sostenida | Desde el nodo, mediana | Rango de 10 | Desde el object store, mediana | Rango de 5 |
|---|---|---|---|---|
| 0 MiB | 0.22 s | 0.22 a 0.23 s | 0.24 s | 0.24 a 0.25 s |
| 50 MiB | 0.24 s | 0.23 a 0.26 s | 0.41 s | 0.37 a 0.47 s |
| 200 MiB | 0.47 s | 0.35 a 0.54 s | 0.96 s | 0.90 a 1.01 s |
| 500 MiB | 1.07 s | 1.00 a 1.34 s | 2.26 s | 1.93 a 2.41 s |
| 1,000 MiB | 2.16 s | 1.94 a 5.09 s | 4.68 s | 4.23 a 4.97 s |

**Medimos** una petición a un actor suspendido en el guest de servidor x86 (24 vCPU, 47 GB, KVM anidado). El nodo era kind, con gVisor. El tiempo es en el cliente, a través de `kubectl ate proxy`. Una petición a un actor en ejecución tomó 0.06 segundos en ese camino. Para la columna del object store, atelet corrió con un retardo de subida de 3 segundos y un retardo de detach de 10 segundos. Las 55 peticiones de esa ejecución devolvieron 200: 5 primeras llamadas, 25 resumes, y 25 llamadas a un actor en ejecución.

El log de atelet dice dónde pierde tiempo la segunda columna.

```listing
title: un resume de un actor de 500 MiB desde el object store, como lo midió atelet
source: capture/lab/C-resume-vs-size/33-atelet-upload-detach.log
lang: text
note: Una línea de log. Se conservan ocho campos y los demás están recortados.
---
{"time":"2026-11-12T11:37:01.905071369Z","level":"INFO","msg":"Restore timing breakdown",…"ate.actor.name":"o500",…"ate.snapshot.fidelity":"memory",…"ate.actor.restore.duration.download":1.171619862,…"ate.actor.restore.duration.worker_restore":0.326837467,"ate.actor.restore.duration.total":1.5049079490000001,…
```

La descarga tomó 1.17 segundos de los 1.50 segundos que contó atelet. El worker necesitó 0.33 segundos para la restauración misma.

Nuestra regla práctica para esta máquina tiene dos números. Un resume cuesta 0.2 segundos fijos, más unos 2 ms por cada MiB desde el nodo. Desde el object store, cuesta aproximadamente el doble por cada MiB. La regla tiene cuatro condiciones, y debes comprobar cada una contra tu caso.

- La memoria era aleatoria, así que cada MiB sostenía datos. La regla cuenta la memoria que sostiene datos, como muestra la siguiente subsección.
- El object store corría en el mismo cluster y en el mismo disco. En otro guest, 20 ms de ida y vuelta agregados al bucket llevaron un resume de 1,000 MiB de 4.8 s a 10.2 s. [La sección 8.1](#s-postgres-and-the-object-store) tiene esa ejecución.
- El sandbox era gVisor. En la clase microVM la misma prueba costó 0.3 segundos fijos más unos 1 ms por cada MiB, hasta 500 MiB. [La sección 4.2](#s-sandbox-classes) tiene la comparación.
- La máquina era un guest anidado en una CPU de servidor de 2019.

El proyecto declara que un resume toma menos de 500 ms, y no da tamaño de actor ni máquina. En nuestro guest, eso se sostiene hasta unos 200 MiB desde el nodo y hasta unos 50 MiB desde el object store.

## La regla cuenta la memoria con datos

Los bytes aleatorios son el peor caso para un snapshot. Repetimos el camino del nodo con tres tipos de memoria a 200 y 500 MiB.

| Memoria sostenida | Todos bytes cero | Mitad cero, mitad aleatoria | Todos bytes aleatorios |
|---|---|---|---|
| 200 MiB | 0.24 s | 0.28 s | 0.42 s |
| 500 MiB | 0.23 s | 0.57 s | 1.07 s |

**Medimos** 10 resumes desde el nodo por cada celda, en el guest de servidor x86 (24 vCPU, 47 GB, KVM anidado). Cada celda es la mediana, y el sandbox era gVisor. Los 60 resumes devolvieron 200, y cada conteo continuó. La columna aleatoria repite la tabla anterior dentro de un 12 por ciento.

Un actor con 500 MiB de páginas cero se restauró tan rápido como un actor vacío. La mitad de los datos costó aproximadamente la mitad del tiempo extra. Así que pon en la regla los MiB que sostienen datos, y no el límite del template. [La sección 3.4](#s-snapshot-fidelity-and-where-a-snapshot-lives) muestra que el tamaño del snapshot sigue los mismos bytes.

## Un runtime ordinario: Python con 245 MiB

Ballast no es una aplicación. Comprobamos la regla con un servidor Python que construye un dict de un millón de valores aleatorios de 100 bytes al iniciar. Mantiene un contador en memoria y un archivo SQLite en un volumen `durableDir`.

```listing
title: el actor Python, desde su inicio hasta su primera tabla
source: capture/lab/V-validation/02-python-runtime/img/app.py
lang: python
note: Las primeras once líneas del archivo. El handler HTTP debajo de ellas está recortado.
---
import os, resource, sqlite3, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

started = time.time()
state = {"count": 0, "ready": False}
data = {i: os.urandom(100) for i in range(1_000_000)}
os.makedirs("/data", exist_ok=True)
db = sqlite3.connect("/data/app.db", check_same_thread=False)
db.execute("create table if not exists hits (n integer)")
db.commit()
state["ready"] = True
…
```

| Paso | Resultado |
|---|---|
| Resume desde el nodo | mediana 0.41 s, 0.37 a 0.54 s, n=10 |
| Primera llamada de un actor nuevo | mediana 0.63 s, 0.62 a 0.99 s, n=5 |
| Suspend asíncrono | mediana 0.81 s, n=10 |
| Suspend síncrono | mediana 1.93 s, n=3 |
| Snapshot en el nodo | 215.2 MiB |

**Medimos** un actor de la imagen `python:3.13-slim` en el guest de servidor x86 (24 vCPU, 47 GB, KVM anidado). El sandbox era gVisor, el límite era 768 MiB, y la fidelidad era memory. El proceso reportó un tamaño residente pico de 245 MiB. Las 29 peticiones devolvieron 200. El contador de memoria, el conteo de filas de SQLite, y el dict continuaron a través de 13 suspends. El ID de proceso se quedó en 1.

La regla se sostiene. Da 0.2 segundos más 215 MiB a 2 ms, que es 0.63 segundos, y la mediana medida fue de 0.41 segundos. Un heap de intérprete no son todos datos aleatorios, así que la regla es una estimación superior para él.

Un detalle importa para código que lee un reloj. El proceso reportó una edad de 32.9 segundos en su primera petición y 65.1 segundos en la última, 13 suspends después. Bajo gVisor el reloj del actor no cuenta el tiempo en que estuvo suspendido. [La sección 4.2](#s-sandbox-classes) compara las dos clases en este punto.

## La misma prueba en Apple silicon

**Medimos** el camino del nodo en un laptop Apple silicon bajo Docker Desktop, con 10 CPU y 8 GB para Docker. Cada tamaño tenía 10 resumes. El resume mediano fue de 0.09 segundos a 0 MiB, 0.09 segundos a 50 MiB, y 0.16 segundos a 200 MiB. El suspend asíncrono mediano fue de 0.10, 0.15, y 0.24 segundos. Las 66 peticiones devolvieron 200, y cada conteo continuó. Más de 200 MiB y el camino del object store en el laptop son runs para la próxima edición.

El laptop y el guest de servidor son máquinas distintas. Lee cada tabla por separado, y no tomes una razón entre ellas.

## Nuestra posición

Llama a `SuspendActor` tú mismo, desde el componente que sabe cuándo termina un turno. Usa el modo asíncrono para el caso normal, porque el llamador espera un tercio del tiempo a 1,000 MiB. Usa el modo síncrono para cualquier estado que no puedas perder, porque hace durable el snapshot antes de que la llamada devuelva.

Un snapshot durable no mueve al actor. En nuestra ejecución de dos nodos, un actor suspendido con sync se restauró en su propio nodo mientras ese nodo estaba cordoned. Cuando el nodo se detuvo, el actor falló sus peticiones y pasó a `ACTOR_STATE_CRASHED`. Un drain es la excepción: tres actores suspendidos se restauraron en el otro nodo en su siguiente petición. [La sección 4.3](#s-placement) tiene las ejecuciones.

Suspende solo un actor que no tenga petición abierta. Presupuesta el resume desde la memoria con datos en tu actor, y no desde un número de titular.

```takeaways
- Llama a SuspendActor desde tu harness, porque Substrate no suspende un actor inactivo.
- Usa el modo asíncrono por defecto cuando el llamador no deba esperar una subida.
- Usa --mode sync para estado que no puedas perder, y no esperes que mueva al actor.
- Suspende un actor solo cuando no tenga petición abierta, porque la petición recibe un 503.
- Presupuesta 0.2 s más 2 ms por cada MiB con datos, para un resume desde el nodo.
- Duplica el costo por cada MiB cuando el snapshot viene del object store.
- Mide tu propio actor, y trata la regla como una estimación superior para un heap real.
```

Sources: capture/lab/summary/object-store-x86.json, capture/lab/summary/node-drain-x86.json, capture/lab/L-gaps/multinode/60-sticky-cordon.tsv, capture/lab/L-gaps/multinode/70-stop-after-upload.tsv, capture/lab/summary/resume-x86.json, capture/lab/summary/suspend-x86.json, capture/lab/summary/resume-mac.json, capture/lab/summary/failures-x86.json, capture/lab/B-lifecycle/10-trace.tsv, capture/lab/B-lifecycle/20-trace-ops.tsv, capture/lab/B-lifecycle/13-workers.txt, capture/lab/C-resume-vs-size/10-local.tsv, capture/lab/C-resume-vs-size/32-object-store.tsv, capture/lab/C-resume-vs-size/31-atelet-args-patched.txt, capture/lab/C-resume-vs-size/33-atelet-upload-detach.log, capture/lab/C-resume-vs-size/main.go, capture/lab/M-mac-arm64/80-local.tsv, capture/lab/summary/kagent-turns-x86.json, capture/lab/summary/validation-memory-x86.json, capture/lab/V-validation/01-compressible/10-compressible.tsv, capture/lab/V-validation/02-python-runtime/10-python.tsv, capture/lab/V-validation/02-python-runtime/img/app.py, capture/lab/V-validation/02-python-runtime/tmpl-pyagent.yaml, capture/lab/V-validation/12-suspend-during-request/10-inflight.tsv. Agent Substrate v1.0.0: api/ateapi/v1/ateapi.proto (SuspendActorRequest, DurabilityMode, ResumeActorRequest), cmd/ateapi/internal/controlapi/workflow_suspend.go, workflow_resume.go, internal/ateworker/suspend (not imported by any binary), docs/reference/api-guide.md (Eviction, ResumeActor, SuspendActor), docs/get-started/quickstart.md, README.md (the resume claim).