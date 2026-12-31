# Dimensionar un pool

> Los límites que declaras deciden cuántos actores corren al mismo tiempo, y el disco decide cuántos actores suspendidos puedes conservar.

Alguien pregunta cuántos agentes puede sostener tu cluster. La pregunta tiene dos respuestas, y difieren por órdenes de magnitud. Una respuesta es el número de actores que corren en el mismo momento. La otra es el número de actores que existen y esperan en estado suspendido.

Al terminar esta sección puedes calcular ambos números para un pool y elegir los límites de un worker. También puedes nombrar el recurso que se agota primero.

## Actores en ejecución: la aritmética de los límites declarados

Un worker reporta una capacidad, y cada actor en ejecución reserva una parte de ella. [WorkerPool](#s-workerpool) mostró de dónde viene la capacidad. La reserva es el límite que declara el ActorTemplate, más un overhead de memoria que reporta el runtime del sandbox {{code}}. El scheduler nunca mira lo que un actor usa.

El número de actores que ejecuta un worker es el mínimo de tres valores:

- el límite de CPU del worker, dividido entre el límite de CPU del actor
- el límite de memoria del worker menos 64 MiB, dividido entre la reserva de memoria del actor
- 1,000, el default de `--max-actors`

```figure
id: fig-4-5
kind: comparison
title: los actores en ejecución por worker siguen la CPU que reporta el worker
claim: Dos workers con límite de 2 CPU ejecutaron cuatro actores de 1 CPU, y un worker sin límites ejecutó dieciséis en 16 vCPUs.
caption: Cada cuadrado verde es un actor en ejecución que declara 1 CPU. El cuadrado rosa es un actor que no encontró espacio. Los cuadrados ámbar son turnos que esperaron. Las dos columnas son dos máquinas de prueba distintas. De capture/lab/I-capacity/02-workers-when-full.txt y capture/lab/K-kagent/parallel/workers-during.txt.
```

**Medimos** la columna izquierda en el guest de servidor x86 (24 vCPU, 47 GB, KVM anidado). El pool tenía dos workers con un límite de 2 CPUs y 3 GiB. Cada actor declaró 1 CPU y 256 MiB. Corrieron cuatro actores, dos en cada worker. Ocho peticiones que necesitaban un quinto actor en ejecución devolvieron todas 503. La CPU era el límite: cada worker había reservado 512Mi de 3008Mi.

**Medimos** la columna derecha en un segundo guest de servidor x86 (16 vCPU, 31 GB), en la ejecución con kagent. El pool de kagent no fija límites, y cada actor declara 1 CPU y 1 GiB. Iniciamos 24 turnos al mismo tiempo, una ejecución. El worker llegó a 16 actores en ejecución y 16000 de 16000 milicores, y los otros 8 turnos esperaron. Los 24 turnos completaron, en 4.3 a 7.8 segundos. Con 8 turnos al mismo tiempo, los 8 completaron en 2.5 a 3.6 segundos.

[La gráfica de turnos paralelos de la sección 7.1](#fig-7-1c) muestra el tiempo de cada turno en ambas ejecuciones.

El segundo resultado parece capacidad gratis, y es lo contrario. Ese worker prometió cada CPU del nodo a los actores, y el control plane corre en el mismo nodo. Fija límites, como [WorkerPool](#s-workerpool) explica.

El valor de CPU de un template es una reserva para colocación. El worker también lo escribe en el sandbox como una cuota de CPU {{code}}. Esa cuota es un límite duro.

**Medimos** una cantidad fija de trabajo bajo cuatro límites en un segundo guest de servidor x86 (16 vCPU, 23 GB). Cada una de ocho filas tenía tres ejecuciones. El actor usó 0.25, 0.50, y 1.01 cores del host a 250, 500, y 1000 milicores, con un thread o con cuatro. A 2000 milicores, un thread usó 1.12 cores y cuatro threads usaron 1.96 a 2.01. El trabajo tomó 27.1 a 27.6 segundos a 250 milicores y 4.9 a 5.4 segundos a 1000.

[WorkerPool](#s-workerpool) tiene la tabla y la gráfica.

Así que un valor bajo aprieta más actores en un worker, y cada uno es eso más lento cuando está ocupado. Dimensiona el valor desde la CPU que necesita un turno, y no desde el promedio. El actor aún ve 2 CPUs en cada límite, así que fija los conteos de threads en el template tú mismo. Varios actores ocupados en un worker al mismo tiempo son una ejecución para la próxima edición.

Una ráfaga de resumes dentro de la capacidad del pool es barata.

**Medimos** 16 resumes en el mismo instante en el guest de servidor x86 (24 vCPU, 47 GB, KVM anidado), 80 peticiones en cinco rondas. La mediana fue de 0.37 segundos, contra 0.23 segundos para un resume solo, y las 80 devolvieron 200. [Request parking](#s-request-parking) tiene la gráfica.

Un actor muerto cuenta como uno en ejecución. Un actor cuyo proceso ha salido se queda `ACTOR_STATE_RUNNING`, y conserva su reserva. Dos actores así sostuvieron cada uno 1,000 milicores de un worker durante los 20 minutos de nuestra vigilancia. Una ráfaga de 32 resumes luego encontró 14 lugares libres en un pool de 16. [CRASHED y RevertActor](#s-crashed-and-revertactor) muestra cómo encontrarlos y liberarlos.

Dos reportes de otras personas te ayudan a elegir el límite de CPU de un actor. No repetimos ninguno.

Un contribuyente midió el uso real de CPU en workers completamente reservados, en el issue 3441 {{issue #3441}}. Siete actores con 1 CPU cada uno usaron entre 0.55 y 0.8 cores juntos, en la mediana. Un límite generoso por tanto te cuesta casi un worker entero, porque Substrate en v1.0.0 no tiene overcommit.

Un usuario midió el tiempo de resume contra el límite de CPU del actor, en un release candidate de v1.0.0 (issue 3431 {{issue #3431}}). La mediana fue de 0.46 segundos a 50 milicores, 0.23 segundos a 100, y unos 0.15 segundos desde 250 hacia arriba. Un límite bajo 250 milicores ahorra capacidad y cuesta tiempo de resume.

## Actores suspendidos: disco, en tres lugares

Un actor suspendido no reserva nada en un worker. Puedes conservar muchos más actores suspendidos que en ejecución. Cada uno cuesta disco.

[La gráfica de huella de la sección 3.4](#fig-3-4c) muestra estos tamaños como barras.

**Medimos** el uso de disco en el guest de servidor x86 (24 vCPU, 47 GB, KVM anidado) con 25 actores suspendidos, una muestra. Los actores sostenían 8,750 MiB de memoria en total. El nodo tenía 8,801 MiB de snapshots y el object store tenía 10,824 MiB. Después de eliminar los actores, el nodo tenía 1 MiB de snapshots y el object store tenía 2,064 MiB. Una caché de 1,765 MiB se quedó en el nodo en ambas muestras.

Tres reglas salen de esos números:

- **Un snapshot de memoria es tan grande como la memoria que sostiene datos.** Un actor con 200 MiB de bytes aleatorios hizo un snapshot de 201.9 MiB. Los bytes aleatorios son el peor caso. El mismo actor con 200 MiB de bytes cero hizo un snapshot de 4.0 MiB, y con mitad de cada uno, 103.8 MiB. En la clase microVM el snapshot también sostiene el guest, y era 59 a 70 MiB más grande, como [sandbox classes](#s-sandbox-classes) muestra.
- **Pagas dos veces durante 30 minutos.** Con los timers por defecto, el nodo conserva su copia durante 30 minutos después del suspend. El object store tiene una segunda copia después de 5 minutos. [Fidelidad del snapshot, y dónde vive un snapshot](#s-snapshot-fidelity-and-where-a-snapshot-lives) tiene la línea de tiempo.
- **Los golden snapshots se quedan.** Los 2,064 MiB que quedaron pertenecen a los cinco templates. Eliminar actores no libera ese espacio.

El disco que necesita un nodo para snapshots es por tanto el número de suspends en 30 minutos, por el tamaño del snapshot. Un nodo que suspende 200 actores de 200 MiB cada media hora necesita 40 GiB para snapshots solamente. El directorio de snapshots es un path en el nodo, y Kubernetes lo cobra a ningún pod.

En un pool que se extiende sobre nodos, dimensiona cada nodo por separado. Un actor suspendido solo se restaura en el nodo de su último suspend, durante 30 minutos con los timers por defecto. En nuestras ejecuciones en dos nodos worker, ningún actor se movió fuera de un nodo detenido. Cuando el nodo volvió, Kubernetes dejó los pods worker nuevos en el otro nodo. [Placement](#s-placement) tiene esas ejecuciones.

## Muchos resumes al mismo tiempo

Un pool con workers libres aún tiene un límite en qué tan rápido inicia actores. Enviamos ráfagas de resumes a un nodo y medimos cada petición. [La Figura 4.5b](#fig-4-5b) muestra cada petición de dos ejecuciones.

```figure
id: fig-4-5b
kind: chart
title: resumes al mismo tiempo en un nodo
claim: Un nodo completó 32 a 39 resumes por segundo desde 50 hasta 300 simultáneos, y la espera creció con la ráfaga.
caption: En el panel izquierdo cada línea es una ráfaga, con sus peticiones en orden desde la primera respuesta hasta la última. Una línea pasa por 31 de ellas. Los tamaños en su eje horizontal no están a escala. El panel derecho tiene la tasa de cada ráfaga contra el tamaño de la ráfaga. La línea punteada es el 0.5 s que declara el sitio del proyecto. Cuatro peticiones del segundo run no recibieron respuesta en 90 s y no están dibujadas. De capture/lab/summary/scale-x86.json y capture/lab/summary/bursts-one-node-x86.json.
```

**Medimos** la primera ejecución en el guest de servidor x86 (24 vCPU, 47 GB, KVM anidado). Tenía un nodo kind y un pool de 200 workers gVisor. El actor era un contador Python con un límite de 128 MiB, y cada actor tenía su propio snapshot en el nodo. Un proceso cliente en un pod envió cada ráfaga al router, sobre una o dos conexiones HTTP/2. Cada tamaño de ráfaga corrió tres veces, y las 933 peticiones devolvieron 200.

| Resumes al mismo tiempo | Mediana de cada ráfaga | Petición más lenta | Resumes por segundo |
|---|---|---|---|
| 1, 30 veces seguidas | 0.36 s (0.33 a 0.40) | 0.40 s | no es una ráfaga |
| 10 | 0.38 a 0.40 s | 0.43 s | 23 a 24 |
| 50 | 1.16 a 1.34 s | 1.38 s | 36 a 38 |
| 100 | 2.21 a 2.26 s | 2.73 s | 36 a 39 |
| 150 | 3.16 a 3.42 s | 4.14 s | 36 a 38 |

La tasa deja de subir alrededor de 37 resumes por segundo. De ahí en adelante una ráfaga más grande solo espera más, y el doble de ráfaga tomó el doble de tiempo. Un primer arranque desde el golden snapshot corrió a la misma tasa: 34 a 38 por segundo para 150 actores nuevos, en tres oleadas.

**Medimos** una segunda ejecución en el mismo guest, en un nodo kind nuevo con un límite de 700 pods. El pool creció de 50 a 300 workers en pasos de 50, y cada paso estuvo listo en 17 a 21 s. En cada paso la API de Kubernetes respondió `/readyz` en una mediana de 105 a 108 ms, así que 300 workers no la ralentizaron. El actor fue el mismo contador, y cada petición abrió su propia conexión. Un resume simple tomó una mediana de 0.35 s, en 20 resumes.

| Resumes al mismo tiempo | Ráfagas | Mediana de cada ráfaga | Percentil 95 | Resumes por segundo |
|---|---|---|---|---|
| 150 | 3 | 3.15 a 3.55 s | 3.83 a 4.09 s | 35 a 39 |
| 200 | 2 | 4.33 y 4.55 s | 5.42 y 5.61 s | 35 y 36 |
| 300 | 2 | 7.29 y 7.42 s | 9.10 y 9.17 s | 32 y 32 |

1,448 de 1,450 peticiones en estas ráfagas devolvieron 200. Las otras dos no recibieron respuesta en 90 s, y la tasa cuenta las peticiones respondidas hasta la respuesta más lenta. Un primer arranque de 300 actores nuevos, 150 a la vez, corrió a 30 y 34 por segundo. Así que la tasa se sostuvo en 32 a 39 desde 50 hasta 300 al mismo tiempo, y cayó un poco a 300.

## Qué fija esa tasa

[La Figura 4.5c](#fig-4-5c) muestra la restauración dentro del worker, el paso de un resume que tomó más tiempo.

```figure
id: fig-4-5c
kind: chart
title: la restauración del worker de cada actor, sola y dentro de una ráfaga
claim: Dentro de una ráfaga unas 100 restauraciones corrieron a la vez, y cada una tomó unas diez veces más que una restauración sola.
caption: La primera columna tiene 20 restauraciones enviadas de a una, un punto cada una. Cada otra columna es una ráfaga de 134 a 150 resumes, como una caja de sus tiempos de restauración. El número sobre una caja es el conteo mediano de restauraciones en progreso en un momento. Las ráfagas de 200 y 300 no están en el log. De capture/lab/summary/restore-limit-x86.json.
```

**Medimos** esto en la segunda ejecución, desde el log de restauración de `atelet` y la CPU de cada proceso, muestreado cada segundo. Sola, la restauración dentro del worker tomó una mediana de 0.27 s, en 20 restauraciones. En ocho ráfagas, una mediana de 75 a 116 restauraciones estaban en progreso en un momento. Cada una tomó una mediana de 2.1 a 2.9 s dentro del worker, y cada ráfaga completó 35 a 41 restauraciones por segundo. Así que nada limita cuántas restauraciones empiezan a la vez, y cada una se ralentiza cuando unas 100 corren juntas.

Descartamos las partes que podíamos cambiar o vigilar, en 13 ráfagas sin petición colgada:

- `ate-api-server`: con 1, 2, y 4 réplicas la tasa fue de 36 a 37, 35 a 39, y 32 a 36 por segundo. Usó 0.24 a 0.39 cores en promedio en una ráfaga, y ningún thread más de 0.06 cores.
- El router: con 1 réplica de `atenet-router` la tasa fue de 35 a 39, y con 4 réplicas 35.5 y 36.3.
- Postgres, `kube-apiserver`, y etcd: cada uno usó menos de 0.25 cores en promedio, y ningún thread más de 0.07 cores.
- El cliente: uno o cuatro procesos curl dieron la misma tasa. Igual una conexión por petición, contra una o dos en la primera ejecución.
- El nodo: 9.5 a 11.4 de sus 24 cores estaban ocupados en promedio en una ráfaga, con picos de 14 a 16. La espera de I/O fue de 0.02 a 0.12 cores en promedio, en las ráfagas que la registraron.

Los procesos más ocupados fueron los sandboxes gVisor, a 2.1 a 2.9 cores en promedio, y los procesos del worker, a 1.5 a 2.2. Así que el límite está en el nodo, dentro de las restauraciones de gVisor que corren juntas. CPU simple, espera de disco, y el control plane de Substrate están descartados. Esta edición no mide su causa, y la siguiente sí. La contención de locks en el kernel guest o en gVisor, y un costo de virtualización anidada, son posibles. Estamos seguros de lo que el límite no es, y menos seguros de dónde está.

## Más réplicas de ate-api-server

**Medimos** dos ráfagas de 150 con cuatro réplicas de `ate-api-server`, en la segunda ejecución. 33 de 300 peticiones devolvieron 500 y 3 devolvieron 503. El Postgres incluido permite 100 conexiones, y las cuatro réplicas las agotaron. El API server registró `FATAL: remaining connection slots are reserved for roles with the SUPERUSER attribute (SQLSTATE 53300)` y `FATAL: sorry, too many clients already`. Sus argumentos no tienen ninguna flag para el tamaño de su pool de conexiones.

Ocho actores terminaron `ACTOR_STATE_CRASHED`, y un `revert` trajo a cada uno de vuelta, en 0.33 a 0.38 s. Dos actores más se quedaron en `ACTOR_STATE_RESUMING` por al menos 4 minutos, y [la sección 8.2](#s-when-a-dependency-is-down) los tiene.

**Nuestra posición:** mantén las dos réplicas de `ate-api-server` que fija la instalación, cuando uses el Postgres incluido. Más réplicas no elevaron la tasa en un nodo, y cuatro de ellas fallaron resumes y crashed actores. Si necesitas más réplicas para disponibilidad, sube primero el límite de conexiones de Postgres. Una ejecución con ese cambio está planeado para la próxima edición.

## El conteo de actores almacenados

El conteo de actores almacenados no cambió estos números. En la primera ejecución elevamos el conteo a 10,750 filas de actores en Postgres. Un resume simple tomó una mediana de 0.36 a 0.38 s en cada uno de cuatro tamaños, con 10 resumes cada uno. La base de datos tenía 20 MB a 10,750 filas, y `kubectl ate get actors` tomó 0.86 s. Los creates corrieron a 76 a 86 por segundo, y ninguno de 10,000 falló.

**Nuestra posición:** planifica el pool para la ráfaga, y no solo para el conteo pico. Si 100 sesiones despiertan en el mismo segundo en un nodo como el nuestro, la última espera unos 2.7 s. Con 300 espera unos 9 s. Reparte en el tiempo un despertar de muchos actores en tu cliente. Más nodos son la otra respuesta. Hasta que la próxima edición los mida, mide esa tasa tú mismo.

Dos límites detuvieron las ejecuciones. Cada actor suspendido de este tipo conservó 12.9 MB en el disco del nodo, y 450 de ellos dejaron 3.9 GB libres en el guest. También paramos en 10,750 filas, bajo las 20,000 que planeamos. En la segunda ejecución la subida retardada de 300 snapshots llevó el disco del guest de 4.9 a 4.0 GB en un minuto. Así que 200 y 300 al mismo tiempo corrieron dos veces cada uno, y no tres. Un worker inactivo usó una mediana de 16.7 MB de memoria, en 200 workers.

## Sin autoscaler

Substrate v1.0.0 no tiene código que cambie `spec.replicas` {{code}}. El WorkerPool tiene una subrecurso `scale`, así que un HorizontalPodAutoscaler o tu propio controller puede cambiar el conteo. El controller publica `ate.workerpool.desired_workers` y `ate.workerpool.ready_workers` con ese fin {{docs}}. Una ejecución con un autoscaler está planeado para la próxima edición.

Planea como si no tuvieras ninguno. [Request parking](#s-request-parking) sostiene una petición por 5 segundos. No planees que un pod worker nuevo arranque y se registre en ese tiempo.

**Medimos** dos arranques de este tipo, cada uno una vez. En el guest de servidor x86 (24 vCPU, 47 GB, KVM anidado), un pool nuevo de 200 workers estuvo listo después de 75 s. En el segundo guest de servidor x86 (16 vCPU, 23 GB), escalamos un pool de 4 workers a 6 mientras una petición esperaba espacio. Esa petición devolvió 200 en 1.55 s, 1.7 s después del comando de escala. Ambos clusters tenían la imagen del worker ya en el nodo, así que un primer pull no está en estos números.

 Dimensiona el pool para el pico de actores en ejecución, con margen.

## Qué reportaron otros a escala

Nuestro cluster más grande tenía dos nodos worker. Nuestro conteo más grande fue de 10,750 filas de actores en un nodo, de las cuales 150 tenían un snapshot propio. El sitio del proyecto declara `10×` la densidad de los runtimes de contenedores. La documentación da un método de benchmark y ningún resultado. Medimos dos partes de esa afirmación y no hicimos ninguna comparación con un runtime de contenedores. Un actor suspendido usó 0 workers y 12.9 MB de disco del nodo, y un worker inactivo usó 16.7 MB de memoria.

Estos reportes vienen del issue tracker de Substrate. Sus autores los ejecutaron, y nosotros no.

| Reporte | Condiciones | Resultado |
|---|---|---|
| Issue 3479, pools sin límites {{issue #3479}} | 320 workers, ocho en cada nodo de 8 vCPUs, sin límites en el pool | cada worker registró todo el nodo, así que la colocación nunca rechazó un actor |
| Issue 3408, densidad en un nodo {{issue #3408}} | un nodo con 192 vCPUs y 503 GiB, gVisor, un build de desarrollo | a 6,200 actores, 1,187 sandboxes murieron y todos los actores se quedaron RUNNING. Con un build de gVisor más nuevo, 5,600 actores corrieron sin muertes, y a 6,000 el nodo se quedó sin memoria |
| Issue 3702, Postgres bajo carga {{issue #3702}} | 9,000 actores en ciclos de create y delete, 900 workers, v1.0.0-rc.1 | Postgres usó 53 a 60 de 64 cores. El primer comando vino 4 a 18 segundos después del create. Con 2,700 workers la espera se fue |
| Issue 3101, disco después de suspends asíncronos {{issue #3101}} | un disco de nodo de 50 GB, 10 suspends de 512 MB cada uno | el kubelet echó ambos pods worker y luego `atelet`, y el nodo se quedó bajo presión de disco por más de 34 minutos |

Lee la tabla como cuatro límites separados: límites faltantes, memoria de nodo, locks de filas de Postgres, y disco de nodo. Cada uno apareció antes de que la CPU se agotara. El reporte de Postgres agrega una pista de diseño. Muchos workers pequeños se comportaron mejor que unos pocos grandes a esa escala: unos 3 actores en cada worker, no 10.

## Un procedimiento

1. Mide la memoria pico de un actor, y fija el límite del template un poco arriba de ella.
2. Fija el límite de CPU del actor en 250 milicores o más.
3. Elige los actores por cada worker. Fija los límites del worker a ese conteo por la reserva de un actor, más 64 MiB. En `microvm` la reserva de memoria es el límite más un overhead, 7.6 MiB en nuestra ejecución.
4. Fija `replicas` al pico de actores en ejecución dividido entre ese conteo, más workers de reserva.
5. Dimensiona el disco del nodo para 30 minutos de snapshots, y vigílalo.

```takeaways
- Calcula los actores en ejecución por worker desde los límites declarados, nunca desde el uso real.
- Cuenta un actor con proceso muerto como en ejecución, hasta que un suspend lo marque crashed.
- Mantén los límites de CPU en 250 milicores o más, para no perder tiempo de resume.
- Dimensiona el disco del nodo como suspends en 30 minutos por el tamaño del snapshot.
- Dimensiona el pool para el pico, porque Substrate no tiene autoscaler.
- Planea unos 37 resumes por segundo en un nodo, y reparte en el tiempo un despertar más grande.
- Mantén dos réplicas de ate-api-server con el Postgres incluido, porque cuatro lo agotaron de conexiones.
- Vigila memoria de nodo, disco de nodo, y Postgres antes de agregar CPU.
```

Sources: capture/lab/summary/scale-x86.json, capture/lab/summary/bursts-one-node-x86.json, capture/lab/summary/restore-limit-x86.json, capture/lab/Z-bursts/10-run/20-concurrency.tsv, capture/lab/Z-bursts/00-setup/20-growth.tsv, capture/lab/Z-bursts/10-run/51-restore-concurrency.txt, capture/lab/Z-bursts/10-run/40-errors/40-postgres.log, capture/lab/Z-bursts/10-run/43-ateapi-pool-settings.json, capture/lab/summary/full-node-x86.json, capture/lab/U-pg-upgrade-scale/40-scale/10-run/20-concurrency.tsv, capture/lab/U-pg-upgrade-scale/40-scale/10-run/30-rows.tsv, capture/lab/U-pg-upgrade-scale/40-scale/00-setup/30-setup.log, capture/lab/summary/microvm-x86.json, capture/lab/summary/validation-parallel-x86.json, capture/lab/summary/validation-memory-x86.json, capture/lab/summary/demos-x86.json, capture/lab/summary/cpu-limit-x86.json, capture/lab/Q-network/n-cpu-limit/40-work.tsv, capture/lab/V-validation/03-parallel-resume/11-workers-before-32.txt, capture/lab/V-validation/11-process-exit-long-watch/11-workers-end.txt, capture/lab/N-demos/tool-sandbox/tasks.tsv, capture/lab/L-gaps/multinode/52-placement-counts.txt, capture/lab/L-gaps/multinode/70-stop-after-upload.tsv, capture/lab/L-gaps/multinode/85-node-return.tsv, capture/lab/I-capacity/01-unplanned-full-pool-503.tsv, capture/lab/I-capacity/02-workers-when-full.txt, capture/lab/I-capacity/03-actors-when-full.txt, capture/lab/C-resume-vs-size/pool.yaml, capture/lab/C-resume-vs-size/tmpl-0.yaml, capture/lab/C-resume-vs-size/20-storage-footprint.txt, capture/lab/C-resume-vs-size/23-storage-after-delete.txt, capture/lab/summary/footprint-x86.json, capture/lab/summary/parking-x86.json, capture/lab/K-kagent/parallel/workers-during.txt, capture/lab/K-kagent/parallel/states-during.txt, capture/lab/K-kagent/parallel/timings.tsv, capture/lab/K-kagent/inventory/workers-end.txt, capture/lab/D-durability/10-watch-part1.tsv, capture/lab/E-dependency-loss/00-setup.log, capture/lab/E-dependency-loss/22-actors-5min-later.txt; cmd/ateapi/internal/scheduling/scheduling.go, cmd/ateworker-gvisor/memory.go, cmd/ateworker-gvisor/main.go, api/infra/k8s/ate/v1/workerpool_types.go, cmd/atelet/main.go at v1.0.0; docs/reference/api-guide.md, docs/guides/observability.md, docs/guides/node-storage.md, docs/guides/benchmarking.md, site/layouts/_shortcodes/home.html at v1.0.0; issues https://github.com/agent-substrate/substrate/issues/3479, https://github.com/agent-substrate/substrate/issues/3408, https://github.com/agent-substrate/substrate/issues/3702, https://github.com/agent-substrate/substrate/issues/3101, https://github.com/agent-substrate/substrate/issues/3441, https://github.com/agent-substrate/substrate/issues/3431.