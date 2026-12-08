# WorkerPool

> Un WorkerPool es un conjunto de pods worker que tú dimensionas, y cada pod reporta una capacidad tomada de sus propios límites de CPU y memoria.

Creas un actor, le envías una petición, y buscas su pod. No hay ningún pod con el nombre del actor. El actor corre dentro de un pod worker que existía antes que él, y que también sostiene otros actores. El WorkerPool es el objeto que hizo ese pod.

Al terminar esta sección puedes escribir un WorkerPool, leer la salida de `kubectl ate get workers`, y decir de dónde viene cada número de capacidad.

## Tres CRDs, y ningún Actor entre ellos

**WorkerPool:** un objeto de Kubernetes namespaced que pide una cantidad de pods worker de una clase de sandbox.

Substrate agrega tres CRDs a tu cluster, todos en el grupo `ate.dev` en versión `v1`. Un WorkerPool es el único que escribes a menudo. Un SandboxConfig nombra los binarios de sandbox para una clase, y la instalación crea un default por cada clase. Un CSIDriverConfig pertenece a una feature de preview para volúmenes externos.

```listing
title: los CRDs después de la instalación
source: capture/lab/A-quickstart/60-state.log
lang: text
note: Tres líneas del volcado de estado que tomamos después del quickstart.
---
csidriverconfigs.ate.dev   Cluster      v1(storage)   2026-11-12T10:05:33Z
sandboxconfigs.ate.dev     Cluster      v1(storage)   2026-11-12T10:05:33Z
workerpools.ate.dev        Namespaced   v1(storage)   2026-11-12T10:05:33Z
```

Los actores, los ActorTemplates y los atespaces están ausentes de esa lista. Son filas en Postgres que sirve `ate-api-server`, así que `kubectl get` no puede mostrarlos {{run}}. Usa `kubectl` para el pool y `kubectl ate` para todo lo que corre sobre el pool.

## El pool que usamos

Este es el pool detrás de la mayoría de las mediciones de este manual. Pide dos workers gVisor, cada uno con 2 CPUs y 3 GiB.

```listing
title: un WorkerPool con dos workers
source: capture/lab/C-resume-vs-size/pool.yaml
lang: yaml
note: El objeto Namespace arriba del pool está recortado.
---
apiVersion: ate.dev/v1
kind: WorkerPool
metadata:
  name: ballast
  namespace: lab-c
  labels:
    workload: ballast
spec:
  replicas: 2
  workerImage: localhost:5001/ateworker-gvisor@sha256:ad6957f41bccaa8bb5f3eb5b34b7812babb862f1a3187a11578c21a7d799491c
  sandboxClasses:
  - name: gvisor
  template:
    resources:
      limits:
        cpu: "2"
        memory: 3Gi
      requests:
        cpu: 500m
        memory: 3Gi
```

Cuatro campos cargan el significado {{code}}:

- `spec.replicas` es la cantidad de pods worker. El pool tiene una subrecurso `scale`, así que `kubectl scale` y un autoscaler pueden cambiarlo.
- `spec.workerImage` es el binario de worker para la clase. Usa `ateworker-gvisor` para `gvisor` y `ateworker-microvm` para `microvm`.
- `spec.sandboxClasses` toma exactamente una entrada en v1.0.0, y no puedes cambiar su `name` después. [Sandbox classes](#s-sandbox-classes) compara las dos.
- `spec.template.resources.limits` es la capacidad de cada worker. Es el campo más importante del objeto.

La etiqueta `workload: ballast` va sobre el objeto pool, bajo `metadata.labels`. Un ActorTemplate selecciona pools con `workerSelector.matchLabels`, y la coincidencia lee las etiquetas del objeto pool. Las etiquetas bajo `spec.template.labels` van al Deployment y sus pods, y no afectan qué actores acepta el pool {{code}}.

Un selector es el único enlace entre un template y un pool. El namespace del pool y el RBAC de Kubernetes no limitan qué templates pueden seleccionarlo {{code}}. Un actor puede agregar su propio `workerSelector`, que estrecha el selector del template y toma efecto en el siguiente resume. Pon una etiqueta en cada pool que solo usen los templates pretendidos.

## Del pool a un worker registrado

```figure
id: fig-4-1
kind: flow
title: de un WorkerPool a dos workers registrados
claim: Un WorkerPool se convierte en un Deployment de pods worker, y cada pod se convierte en un registro Worker que reporta los límites del pod como capacidad.
caption: Lee de izquierda a derecha. El gris es Kubernetes, el azul es el control plane de Substrate, el violeta es el lado del worker. Los números bajo cada worker son una fila de kubectl ate get workers. De capture/lab/C-resume-vs-size/pool.yaml y capture/lab/I-capacity/02-workers-when-full.txt.
```

Cuatro pasos separan tu YAML de un worker que puede recibir un actor {{code}}:

1. `ate-controller` lee el WorkerPool y escribe un Deployment con el mismo conteo de réplicas. Cada pod tiene la etiqueta `ate.dev/worker-pool`.
2. `ate-controller` observa esos pods y crea un registro Worker por cada uno en `ate-api-server`. El nombre del registro es el UID del pod.
3. `atelet` en el nodo registra el worker y reporta qué runtimes de sandbox puede ejecutar.
4. Cuando el pod está Ready, el Worker pasa a `WORKER_STATE_ACTIVE`. Solo un worker activo recibe actores.

**Worker:** el registro en `ate-api-server` para un pod worker, con su estado, su capacidad, y los recursos que los actores han reservado sobre él.

Un Worker tiene tres estados. `WORKER_STATE_UNAVAILABLE` significa registrado y no Ready. `WORKER_STATE_ACTIVE` significa listo para actores. `WORKER_STATE_DRAINING` significa que el pod está terminando, y un worker nunca sale de ese estado.

Un pod worker en terminación es lento a propósito. El controller fija su período de gracia de terminación en 3,600 segundos, y el worker da a sus actores hasta 30 minutos para detenerse {{code}}. Un rollout de un pool con actores en ejecución puede tomar eso.

## Qué muestra `kubectl ate get workers`

Ejecutamos el comando cuando cuatro actores con 1 CPU cada uno corrían en el pool.

```listing
title: ambos workers llenos
source: capture/lab/I-capacity/02-workers-when-full.txt
lang: text
---
NAME                                   POOL      STATE                 ACTORS   CPU(MILLICORES)   MEMORY         POD                              AGE
b17a6492-9643-42f1-bfdb-8bb88ee46772   ballast   WORKER_STATE_ACTIVE   2/1000   2000/2000         512Mi/3008Mi   lab-c/ballast-65cf95d875-bzgjd   114s
ee4ba8b4-dbfa-4555-a621-7cf7662c1091   ballast   WORKER_STATE_ACTIVE   2/1000   2000/2000         512Mi/3008Mi   lab-c/ballast-65cf95d875-f65dl   114s
```

Cada una de las tres columnas centrales es un par: reservado, luego capacidad.

| Columna | De dónde viene la capacidad | En nuestro pool |
|---|---|---|
| `ACTORS` | la flag del worker `--max-actors`, default 1000 | 2 de 1000 |
| `CPU(MILLICORES)` | el límite de CPU del contenedor worker | 2000 de 2000 |
| `MEMORY` | el límite de memoria, menos lo que el worker conserva para sí | 512Mi de 3008Mi |

El worker conservó 64 MiB de su límite de 3 GiB, así que reportó 3008Mi. Los pools de demo con un límite de 1 GiB reportaron 960Mi, los mismos 64 MiB menos {{run}}.

El lado reservado es la suma de los límites que cada actor en ejecución declara en su ActorTemplate. Cada actor aquí declaró 1000 milicores y 256 MiB. Dos actores reservaron toda la capacidad de CPU y un sexto de la memoria. El worker está lleno, y la CPU es la razón.

`cpuMillicores` tiene dos trabajos. El worker lo reserva para colocación, y el worker también lo escribe en el sandbox como una cuota de CPU por cada período de 100 ms {{code}}. La documentación dice que el kernel del nodo ralentiza al actor a esa cuota {{docs}}.

La cuota es un límite duro. Lo probamos con un programa que ejecuta una cantidad fija de pasos de loop, unos 5 segundos de trabajo en un core libre. Corrió con 1 thread y con 4 threads, bajo cuatro templates. Leímos el tiempo de CPU del actor desde su cgroup en el nodo, antes y después de cada run.

**Medimos** tres runs por fila en un segundo guest de servidor x86 (16 vCPU, 23 GB). El pool tenía un pod worker con un límite de Kubernetes de 6 CPU.

| `cpuMillicores` | Threads | Tiempo real, s | Cores del host usados |
|---|---|---|---|
| 250 | 1 | 27.1 a 27.6 | 0.25 |
| 250 | 4 | 26.5 a 27.9 | 0.25 |
| 500 | 1 | 12.7 a 13.1 | 0.50 a 0.51 |
| 500 | 4 | 12.4 a 12.8 | 0.50 |
| 1000 | 1 | 4.9 a 5.4 | 1.01 |
| 1000 | 4 | 5.3 a 5.5 | 1.00 a 1.01 |
| 2000 | 1 | 4.1 a 4.5 | 1.12 |
| 2000 | 4 | 1.38 a 1.42 | 1.96 a 2.01 |

```figure
id: fig-4-1b
kind: chart
title: cores del host que usó un actor en cuatro límites de CPU
claim: Un actor usó 0.25, 0.50, y 1.0 cores del host en límites de 250, 500, y 1000 milicores, y necesitó cuatro threads para usar 2.0 cores a 2000.
caption: Lee los cores en el eje vertical contra el límite del template. La línea sólida es 1 thread y la punteada es 4 threads, con un punto por cada run. La línea fina punteada es el límite mismo. De capture/lab/summary/cpu-limit-x86.json.
```

El actor nunca usó más cores del host que su límite. Hasta 1000 milicores, cuatro threads no consiguieron más CPU que un thread. El mismo trabajo tomó 5.4 veces más a 250 milicores que a 1000. En una fila el límite no era el vínculo: un thread a 2000 milicores usó 1.12 cores, porque un thread llena un core. Cuatro threads usaron el límite completo ahí.

El límite es un cgroup por cada actor, dentro del cgroup del pod worker. El pod worker tenía `cpu.max=600000 100000`, que es su límite de Kubernetes de 6 CPU. Adentro encontramos un cgroup por cada actor, nombrado con el uid del actor y el sufijo `_sandbox`. Su `cpu.max` era el límite del template, y los procesos gVisor del actor corrían en él.

```listing
title: la cuota de CPU de cuatro actores, como la reporta el nodo
source: capture/lab/Q-network/n-cpu-limit/42-cgroup-after.txt
lang: text
note: El archivo completo, leído después de los runs. Las columnas son el límite en milicores, la cuota y el período en microsegundos, y los contadores del cgroup.
---
250 25000/100000 usage_usec 41467478 nr_periods 1672 nr_throttled 1649 throttled_usec 428931388 
500 50000/100000 usage_usec 38723256 nr_periods 793 nr_throttled 765 throttled_usec 157096786 
1000 100000/100000 usage_usec 31895780 nr_periods 345 nr_throttled 312 throttled_usec 30529410 
2000 200000/100000 usage_usec 23220151 nr_periods 204 nr_throttled 38 throttled_usec 854079 
```

Dos hechos sobre el interior del sandbox se siguen, y ambos pueden engañarte.

- **El actor no ve su límite.** El programa contó 2 CPUs en los cuatro límites, y no podía leer los archivos del cgroup. Un runtime que dimensiona un pool de threads desde el conteo de CPU recibe 2 a 250 milicores.
- **El tiempo de CPU leído dentro de un sandbox throttled es incorrecto.** A 250 milicores con 1 thread, el programa reportó 22 a 24 segundos de tiempo de CPU. El mismo run usó 6.9 segundos en el host. No uses `getrusage` ni `/proc` dentro de un actor para medir uso de CPU. Lee el cgroup en el nodo.

El segundo hecho explica una lectura anterior nuestra. Un comando de demo reportó 2.0 segundos de tiempo de CPU en 2.38 segundos bajo 500 milicores, lo que parecía que no había límite. Ese tiempo de CPU vino desde dentro del sandbox, así que no cuenta. [Un sandbox de herramienta](#s-a-tool-sandbox) tiene ese run y la corrección.

Probamos un actor a la vez. Los límites de memoria, y los límites de CPU con varios actores ocupados en un worker, vienen en la próxima edición. Una fila no está explicada. Cuatro threads a 2000 milicores usaron 2.8 segundos de CPU del host, y 1 thread usó 4.6 a 5.1 segundos para el mismo trabajo.

Un actor suspendido no reserva nada. El comando cuenta solo actores en ejecución.

Dos hábitos de `kubectl` no se transfieren. El comando no tiene la flag `-A`, y lista los workers de todos los namespaces por defecto. Tiene cuatro filtros: `-n` para un namespace de Kubernetes, `-l` para etiquetas de pool, `-a` para los workers que sostienen actores de un atespace, y `--sandbox-class`.

## Un pool sin límites reporta todo el nodo

kagent v1.0.0 instala un pool llamado `kagent-default` sin `resources` en absoluto. Listamos su worker en un guest con 16 vCPUs y 31 GiB.

```listing
title: el worker de un pool sin límites
source: capture/lab/K-kagent/inventory/workers-end.txt
lang: text
---
NAME                                   POOL             STATE                 ACTORS   CPU(MILLICORES)   MEMORY         POD                                      AGE
6dfb9d1d-cce7-4e42-af53-799a4132fa5d   kagent-default   WORKER_STATE_ACTIVE   0/1000   0/16000           0/32797744Ki   kagent/kagent-default-679c58c6cb-pljdk   19m
```

El worker reclama las 16 CPUs completas y toda la memoria del nodo. La documentación de Substrate dice que un worker sin límites reporta cero y no tiene vínculo. Nuestro run discrepa: el worker leyó el tamaño del nodo y lo reportó. Un usuario reportó lo mismo en un cluster más grande {{issue #3479}}.

El resultado es una capacidad que nada respalda. El pod no tiene límite, así que Kubernetes no reserva nada para él. Un segundo pool en el mismo nodo reclamaría las mismas 16 CPUs de nuevo. El control plane, el dataplane y Postgres también corren en ese nodo. [kagent 1.0 en Substrate](#s-kagent-on-substrate) muestra qué hizo ese worker bajo carga.

Nuestra posición: fija siempre `limits` en un pool, y fija el request de memoria igual al límite de memoria. Entonces la memoria que reporta el worker es memoria que Kubernetes ha reservado. Kubernetes reserva CPU solo hasta el request de CPU. El ejemplo de arriba pide 500 milicores y reporta 2 CPUs. Fija el request de CPU igual al límite cuando los actores deban recibir la CPU que reservan. [Dimensionar un pool](#s-sizing-a-pool) convierte esa regla en números.

Un hecho más importa antes de darle un pool a un equipo. Un pod worker corre como root con `SYS_ADMIN` y `NET_ADMIN`, y su perfil de seccomp es unconfined {{run}}. El sandbox dentro del pod aísla al actor. El pod no aísla al worker del nodo, así que ejecuta pools en nodos en los que confíes.

```takeaways
- Usa kubectl para WorkerPools y kubectl ate para workers, actores, y templates.
- Pon la etiqueta del selector bajo metadata.labels del pool, donde los templates la matchean.
- Fija límites de CPU y memoria en cada pool, con el request de memoria igual al límite.
- Lee cada par en kubectl ate get workers como reservado, luego capacidad.
- Trata cpuMillicores como un límite duro por actor, y fija los conteos de threads en el template tú mismo.
- Mide el uso de CPU de un actor desde su cgroup en el nodo, nunca dentro del sandbox.
- Espera que un rollout de pool espere hasta 30 minutos por actores en ejecución.
```

Sources: capture/lab/summary/demos-x86.json, capture/lab/N-demos/tool-sandbox/tasks.tsv, capture/lab/summary/cpu-limit-x86.json, capture/lab/Q-network/n-cpu-limit/40-work.tsv, capture/lab/Q-network/n-cpu-limit/42-cgroup-after.txt, capture/lab/Q-network/n-cpu-limit/22-cgroup-250.txt, capture/lab/Q-network/n-cpu-limit/41-info-250.json, capture/lab/Q-network/n-cpu-limit/03-worker-pod-resources.json, capture/lab/Q-network/n-cpu-limit/10-burn.tsv, capture/lab/A-quickstart/60-state.log, capture/lab/C-resume-vs-size/pool.yaml, capture/lab/C-resume-vs-size/tmpl-0.yaml, capture/lab/I-capacity/02-workers-when-full.txt, capture/lab/I-capacity/03-actors-when-full.txt, capture/lab/I-capacity/14-workers-full.txt, capture/lab/K-kagent/inventory/workers-end.txt, capture/lab/K-kagent/inventory/workerpools.yaml, capture/lab/K-kagent/inventory/worker-pod-spec.json; api/infra/k8s/ate/v1/workerpool_types.go, cmd/atecontroller/internal/controllers/workerpool_apply.go, cmd/atecontroller/internal/workersync/syncer.go, cmd/ateworker-gvisor/main.go, cmd/ateworker-gvisor/memory.go, api/ateapi/v1/ateapi.proto (Worker, WorkerStatus, WorkerState), cmd/kubectl-ate/internal/cmd/worker.go at v1.0.0; docs/reference/api-guide.md at v1.0.0; issue https://github.com/agent-substrate/substrate/issues/3479.