# Kit de captura de Agent Substrate 101

Esta carpeta guarda las grabaciones con las que se escribió el manual, y el script que las convierte en los números de sus figuras.

Agent Substrate necesita un clúster de Kubernetes, así que las grabaciones no pueden correr en CI. Las hicimos en nuestras propias máquinas el 2026-11-12 y guardamos la salida en `lab/`. El script `run.py` no necesita red ni claves. Lee `lab/` y reconstruye `lab/summary/`.

```bash
python3 capture/run.py
python3 capture/run.py --check
```

La comprobación reconstruye los resúmenes en una carpeta temporal y los compara con los archivos confirmados. Imprime una línea `skipped:` para las grabaciones, porque no inicia un clúster.

## Bancos de pruebas

| Nombre en el manual | Máquina | Software |
|---|---|---|
| la invitada de servidor x86 (24 vCPU, 47 GB, KVM anidado) | una invitada KVM en un servidor x86, 24 vCPU, 47 GB, KVM anidado, Ubuntu 24.04 | Docker 29.1.3, Go 1.27.3, kind v0.33.0, Kubernetes 1.37.0, Agent Substrate v1.0.0 compilado del código, plano de datos de Envoy, gVisor, y la clase microVM para `L-gaps/microvm`. Para `U-pg-upgrade-scale`, clústeres kind nuevos a partir de las imágenes de release |
| una segunda invitada de servidor x86 (16 vCPU, 23 GB) | 16 vCPU, 23 GB, el mismo host | Agent Substrate v1.0.0 de las imágenes de release, Envoy y luego agentgateway v1.7.0. Para `L-gaps/multinode` y `P-node-loss`, un segundo clúster kind con un nodo de plano de control y dos nodos de trabajo. `P-node-loss` y `Q-network` corrieron al mismo tiempo, cada uno en su propio clúster. `T-drain-store` corrió después en el clúster con dos nodos de trabajo |
| una segunda invitada de servidor x86 (16 vCPU, 31 GB) | 16 vCPU, 31 GB, el mismo host | Dos clústeres, uno tras otro. Para `K-kagent`: kagent v1.0.0 con su propia distribución de Substrate, un servidor de modelo mock en el clúster. Para `N-demos`: Agent Substrate v1.0.0 de las imágenes de release, plano de datos de Envoy, gVisor. Para `R-agent-executor`: Agent Executor del código en el clúster de `N-demos`. Para `S-ax-model`: un modelo abierto pequeño en CPU en un contenedor de la invitada, usado desde ambos clústeres |
| la Mac | una laptop Apple silicon bajo Docker Desktop, 10 CPU y 8 GB para Docker | Agent Substrate v1.0.0 de las imágenes de release, solo gVisor |

Las invitadas y la Mac son máquinas distintas. No compares un número de una con un número de otra. Dos invitadas tienen 16 vCPU, así que el manual nombra cada una por su memoria: 23 GB para `E`, `F`, `G`, `L-gaps/multinode`, `P-node-loss`, `Q-network` y `T-drain-store`, y 31 GB para `K-kagent`, `N-demos`, `R-agent-executor` y `S-ax-model`.

| Carpeta | Máquina |
|---|---|
| `A-quickstart`, `B-lifecycle`, `C-resume-vs-size`, `D-durability`, `I-capacity`, `J-container-death`, `V-validation`, `L-gaps/microvm`, `L-gaps/restart`, `U-pg-upgrade-scale`, `Y-reruns-rollback-scale`, `Z-bursts` | la invitada de servidor x86 (24 vCPU, 47 GB, KVM anidado) |
| `E-dependency-loss`, `F-egress`, `G-dataplane`, `L-gaps/multinode`, `P-node-loss`, `Q-network`, `T-drain-store`, `X-remote-store-pg` | una segunda invitada de servidor x86 (16 vCPU, 23 GB) |
| `K-kagent`, `N-demos`, `R-agent-executor`, `S-ax-model`, `W-ax-kagent-2` | una segunda invitada de servidor x86 (16 vCPU, 31 GB) |
| `M-mac-arm64` | the Mac |

Cada invitada guardaba su disco en memoria y alcanzaba la red por NAT en modo usuario. Todos los clústeres tenían un nodo kind, salvo el clúster de `L-gaps/multinode`, `P-node-loss` y `T-drain-store`. El almacén de objetos era rustfs en el mismo clúster. En parte de `T-drain-store` era rustfs en un contenedor de la misma invitada, fuera del clúster. En `X-remote-store-pg` el bucket y Postgres eran contenedores de la invitada de 31 GB, alcanzados por la red en modo usuario.

## Qué demuestra cada carpeta

### A-quickstart: el inicio rápido de la fuente tal como está documentado

| Archivo | Qué muestra |
|---|---|
| `02-steps.tsv` | paso, código de salida y segundos de cada paso del inicio rápido |
| `20-deploy-ate-system.FAILED-no-buildx.log` | el fallo `unknown flag: --platform` sin el plugin buildx |
| `22-deploy-ate-system-retry.log` | el mismo paso después de instalar `docker-buildx` |
| `60-state.log` | nodos, pods, CRDs y el actor nuevo después de la instalación |

### B-lifecycle: sin suspensión por inactividad, y luego suspensión, reanudación, caída y reversión

| Archivo | Qué muestra |
|---|---|
| `10-trace.tsv` | primeras llamadas, y luego 900 s sin peticiones y el estado cada 15 s |
| `20-trace-ops.tsv` | suspensión asíncrona, suspensión síncrona, reanudación, pod de worker borrado, CRASHED, reversión |
| `22-actor-after-async-suspend.yaml`, `23-actor-after-sync-suspend.yaml` | el objeto de actor con una instantánea PENDING y una COMPLETED |
| `25-actor-crashed.yaml`, `26-actor-after-revert.yaml` | el objeto de actor cuando cayó y después de la reversión |
| `27-lifecycle.log` | el registro de ciclo de vida del actor |

### C-resume-vs-size: tiempo de reanudación frente a la memoria que retiene un actor

| Archivo | Qué muestra |
|---|---|
| `main.go`, `Dockerfile`, `pool.yaml`, `tmpl-*.yaml` | el actor de lastre, su WorkerPool y sus cinco plantillas |
| `10-local.tsv` | creación, primera llamada, llamada en caliente, suspensión asíncrona, reanudación desde el nodo y suspensión síncrona, por tamaño |
| `32-object-store.tsv` | reanudación desde el almacén de objetos, cinco ciclos por tamaño, con temporizadores de atelet acortados |
| `31-atelet-args-patched.txt` | los argumentos de atelet de esa ejecución |
| `snapdir-b*-1.txt` | el tamaño de la instantánea local del nodo por tamaño |
| `20-storage-footprint.txt`, `23-storage-after-delete.txt` | uso de disco con 25 actores suspendidos, y después de borrarlos |
| `lifecycle-*.log` | tiempos de restauración y de checkpoint según los reporta el worker |

### D-durability: cuándo una instantánea es segura

| Archivo | Qué muestra |
|---|---|
| `10-watch-part1.tsv`, `10-watch-part2.tsv` | cinco actores tras una suspensión asíncrona con temporizadores por defecto, estado cada 10 s durante 42 minutos, y luego una reanudación por actor. El actor `d1000` nunca obtuvo worker, así que cuatro actores tienen instantánea propia |
| `30-local-loss.tsv` | la instantánea local del nodo quitada antes de la subida, y un reinicio de atelet antes de la subida |
| `40-node-reboot.tsv`, `46-after-reboot-followup.txt` | el nodo kind reiniciado antes de la subida |
| `32-x1-after-loss.yaml`, `44-r1-after-reboot.yaml` | los objetos de actor tras cada pérdida |

### E-dependency-loss: qué peticiones fallan cuando una dependencia está caída

| Archivo | Qué muestra |
|---|---|
| `10-timeline.tsv` | cuándo se quitaron y se restauraron Postgres, ate-api-server y kube-apiserver |
| `12-probe-incluster.tsv`, `12-probe-proxy.tsv` | una petición por segundo, con código, segundos y cuerpo |
| `20-analysis.txt` | los recuentos y los tiempos de recuperación |
| `21-nonsteady-actors-after.txt`, `22-actors-5min-later.txt` | el actor que quedó en RESUMING |

Los totales por flujo de `20-analysis.txt` son mayores que los de `summary/dependency-loss-x86.json` (186 y 37 frente a 141 y 28 para kube-apiserver) porque el análisis cuenta desde 10 s antes de cada interrupción hasta el final de la ejecución, y el resumen se detiene 40 s después de que la dependencia estuvo lista.

### F-egress: la política de salida en ambos planos de datos

| Archivo | Qué muestra |
|---|---|
| `envoy/20-results.txt`, `agentgateway/20-results.txt` | denegar por defecto, un host permitido, intercepción TLS, paso directo, inyección de credenciales |
| `envoy/40-supplement.txt`, `agentgateway/40-supplement.txt` | una regla quitada con una conexión abierta |
| `agentgateway/50-custom-header.txt` | lo que el registro de depuración imprime para una cabecera propia |
| `*/policy-*-live.yaml` | cada EgressPolicy que usaron las pruebas |
| `envoy/19-first-run-update-refused.txt`, `envoy/19b-second-run-passthrough-ports-required.txt` | los dos errores de CLI que cometimos primero |

Los valores de credencial de esta carpeta son valores de prueba que inventamos: `sk-mock-not-a-real-key` y `lab-granted-marker-...`.

### G-dataplane: Envoy contra agentgateway

| Archivo | Qué muestra |
|---|---|
| `00-install/steps.tsv` | la instalación desde las imágenes de release, paso a paso |
| `01-switch-in-place/` | el cambio a agentgateway en un clúster en marcha |
| `envoy/`, `agentgateway/` | el mismo inventario para cada plano de datos: pods, contenedores, Services, volúmenes, sondas de entrada y memoria en reposo |
| `02-agentgateway-without-ingress-allowlist/` | la configuración del router con y sin lista permitida de entrada |

### I-capacity: un pool lleno y peticiones estacionadas

| Archivo | Qué muestra |
|---|---|
| `01-unplanned-full-pool-503.tsv` | el quinto actor en un pool con sitio para cuatro |
| `13-parking-trace.tsv` | una petición estacionada que falla, y una que se atiende cuando un worker queda libre |
| `16-load-30s.log` | el script de carga del demo de estacionamiento, 30 s, cuatro actores en dos workers |
| `17-router-args.txt` | los argumentos del router, con el presupuesto de estacionamiento |

### J-container-death: un proceso que muere dentro de un sandbox

| Archivo | Qué muestra |
|---|---|
| `10-trace.tsv` | un actor cuyo proceso termina, y uno que agota la memoria |
| `11-j1-after-exit.yaml`, `14-j2-after-oom.yaml` | los objetos de actor tras cada muerte |

### K-kagent: kagent 1.0 en su distribución de Substrate

| Archivo | Qué muestra |
|---|---|
| `install/steps.tsv`, `install/40-kagent-install.log` | la instalación documentada |
| `inventory/` | imágenes, releases de Helm, CRDs, el pod de worker y el plano de datos |
| `agent/` | el Harness, AgentTemplate, Agent y el servidor de modelo mock |
| `session1/` | una sesión: el actor, la política de salida que escribió kagent, dos turnos y lo que guardó una instantánea |
| `latency/timings.tsv`, `latency/server-times.tsv` | tiempos de turno para turnos espaciados, turnos sin pausa y primeros turnos |
| `logs/actor-state-changes.tsv` | cada cambio de estado de cada actor, del registro de ate-api |
| `parallel/` | 8 y 24 turnos al mismo tiempo en un worker |
| `probes/` | sondas de entrada, denegaciones de salida y uso del almacén de objetos |

### L-gaps: la clase microVM, dos nodos de trabajo y la recuperación de workers

| Archivo | Qué muestra |
|---|---|
| `microvm/40-microvm-local.tsv`, `microvm/49-summary.tsv` | creación, primera llamada, llamada en caliente, ambos modos de suspensión y reanudación desde el nodo, para un actor microVM que retiene 0, 200 y 500 MiB |
| `microvm/20-counter-trace.tsv`, `microvm/24-lifecycle-counter.log` | el demo de contador en un pool microVM |
| `microvm/30-pool.yaml`, `microvm/32-tmpl-*.yaml` | el WorkerPool microVM y sus tres plantillas |
| `microvm/26-actor-suspended.yaml`, `microvm/43-actor-v*-1-suspended.json` | objetos de actor con los atributos de runtime de una instantánea microVM |
| `microvm/41-node-processes-v*-1.txt`, `microvm/23-node-processes-counter.txt`, `microvm/50-gvisor-rss.txt` | los procesos del nodo para un actor de cada clase, con la memoria residente |
| `microvm/44-snapdir-v*-1.txt` | el tamaño y los archivos de una instantánea microVM local del nodo |
| `microvm/42-workers-v*-1.txt` | la memoria que un worker reserva para un actor microVM |
| `multinode/01-kind-multi.yaml`, `multinode/02-steps.tsv`, `multinode/11-nodes.txt` | el clúster con dos nodos de trabajo y sus tiempos de instalación |
| `multinode/50-placement.tsv`, `multinode/52-placement-counts.txt` | a dónde fueron 20 actores |
| `multinode/60-sticky-cordon.tsv` | reanudaciones en el nodo de la última suspensión, también mientras el nodo está cordoned |
| `multinode/70-stop-after-upload.tsv`, `multinode/71-workers.txt` | un nodo detenido bajo un actor con instantánea COMPLETED, con una petición cada pocos segundos |
| `multinode/75-stop-after-upload-revert.tsv` | lo mismo con una reversión antes de la primera petición |
| `multinode/80-stop-before-upload.tsv` | un nodo detenido bajo un actor con instantánea PENDING, y dos reversiones rechazadas |
| `multinode/90-stop-while-running.tsv` | un nodo detenido bajo un actor RUNNING, 150 peticiones y una reversión |
| `multinode/85-node-return.tsv`, `multinode/93-after-node-return.tsv` | el nodo después de arrancar de nuevo |
| `multinode/96-controller-events.log`, `multinode/98-worker-state-rpcs.log`, `multinode/97-k8s-node-events.txt` | cuándo se marcaron los workers como no disponibles y cuándo Kubernetes expulsó sus pods |
| `_scripts/` | los seis scripts que hicieron estas grabaciones |
| `restart/10-poll.tsv`, `restart/11-workers-each-poll.txt` | un reinicio de nodo con un intento de reanudación y una lista de workers cada 2 a 3 s |
| `restart/23-ateapi.log`, `restart/25-events.txt` | el registro de `ate-api-server` y los eventos de Kubernetes de ese reinicio |

### M-mac-arm64: Apple silicon

| Archivo | Qué muestra |
|---|---|
| `02-steps.tsv`, `20-deploy-ate-system.log` | la instalación desde las imágenes de release |
| `80-local.tsv` | creación, primera llamada, suspensión asíncrona y reanudación, para 0, 50 y 200 MiB |
| `82-actor-m*.yaml`, `83-lifecycle-m*.log` | los objetos de actor y sus registros de ciclo de vida |

### N-demos: los cuatro demos de la parte 9

Los cuatro corrieron en una segunda invitada de servidor x86 (16 vCPU, 31 GB), en su propio clúster, instalado desde las imágenes de release con el plano de datos de Envoy. Los programas de los demos están en `capture/demos/`.

| Carpeta | Qué muestra |
|---|---|
| `install/steps.tsv` | la instalación de ese clúster, paso a paso |
| `idle-suspender/suspender.tsv`, `idle-suspender/requests-*.tsv`, `idle-suspender/capacity-requests-*.tsv` | cada decisión del suspensor, y cada petición con y sin él |
| `stateful-agent/session-*.tsv`, `stateful-agent/history-*.json`, `stateful-agent/egress-policy-*-live.yaml` | una sesión para cada una de dos fidelidades, el historial tras cada suspensión, y la política de salida con el intercambio de credenciales |
| `tool-sandbox/tasks.tsv`, `tool-sandbox/egress-policy-live.yaml`, `tool-sandbox/lifecycle.log` | seis comandos en un actor, con una reversión tras cada uno |
| `failure-drill/drill-run.log` | seis fallos con el síntoma, la solución y la recuperación de cada uno |

### R-agent-executor: Agent Executor en un commit sobre Substrate v1.0.0

Cada paso corrió en una segunda invitada de servidor x86 (16 vCPU, 31 GB), en el clúster de `N-demos`, después de los demos. Agent Executor se compiló del código en el commit `a72b8ca46cb5`. Ninguna tarea usó un modelo, y cada tarea corrió `sleep infinity`. La prueba de pérdida de worker no corrió aquí, porque las tareas estaban en pools de otros experimentos. `S-ax-model` la corrió después.

| Carpeta | Qué muestra |
|---|---|
| `00-source/refs-and-pins.txt` | el commit, los tags y la versión de Substrate que exige cada archivo de módulo |
| `10-install/steps.tsv`, `10-install/51-apply-before-grant.log`, `10-install/62-ax-pool.yaml` | cada paso de instalación con su código de salida y segundos, el fallo antes de la concesión de Substrate, y el WorkerPool que creamos |
| `20-inventory/` | los CRDs del clúster, las cinco tablas de la base de Agent Executor, las imágenes y la memoria en reposo |
| `30-concept-map/` | una tarea tal como la muestra `ax`, y el actor, la plantilla, el tag y la política de salida ausente detrás de ella |
| `40-lifecycle/20-survive-before.txt`, `40-lifecycle/25-survive-after.txt`, `40-lifecycle/30-cycles.tsv`, `40-lifecycle/11-state-changes.tsv` | lo que conservó una suspensión y reanudación, 10 ciclos cronometrados y cada cambio de estado del actor |
| `50-idle/10-idle-watch.tsv` | 600 s sin peticiones y el estado del actor cada 15 s |
| `60-gateway-model/`, `98-model/` | un Gateway que se guardó, una tarea con `spec.gateway` que se rechazó, y un Model con un Secret que no existía |
| `70-workspace/` | un espacio de trabajo con un archivo en línea y un repositorio Git, el clon bloqueado y la condición que lo reportó como listo |
| `80-networking/` | los puertos del Service del router, HTTP simple en el puerto 80 y el túnel que usa `ax ssh` |
| `90-nodebug/`, `99-delete/` | `ax ssh` sin `debug: true`, cada borrado con sus segundos, y lo que quedó en Substrate |
| `95-failure/04-SKIPPED.txt` | por qué no se borró ningún pod de worker |

### S-ax-model: un modelo real pequeño, kagent con él y cinco puntos abiertos de Agent Executor

Cada paso corrió en una segunda invitada de servidor x86 (16 vCPU, 31 GB), después de `R-agent-executor`. El servidor de modelo era Ollama 0.40.16 en un contenedor de la invitada, con 12 CPU, una petición a la vez y sin GPU. Los modelos eran `qwen2.5:3b` (1.9 GB) y `qwen2.5:1.5b` (986 MB). Son modelos pequeños en CPU, así que los segundos de modelo de estos archivos no son los segundos de modelo de una GPU ni de un modelo alojado.

| Carpeta | Qué muestra |
|---|---|
| `10-model/10-bench.tsv`, `10-model/06-list.txt` | tokens por segundo en 5 peticiones y 10 llamadas a herramienta para cada modelo, y el tamaño de cada modelo |
| `20-kagent/01-real-model.yaml` | los objetos ModelConfig, AgentTemplate y Agent que apuntan kagent al servidor de modelo |
| `20-kagent/loop/per-turn.tsv`, `timings.tsv`, `summary.txt` | 50 turnos de kagent: para cada turno el tiempo en el cliente, los segundos de sus peticiones al modelo, y los segundos de reanudación y de suspensión del registro de `ate-api-server`. `per-turn.tsv` lo hace `_scripts/s12-kagent-analyze.py` a partir de `timings.tsv`, del registro del servidor de modelo y de `ate-api.log` |
| `20-kagent/loop/stuck-turn-*`, `C-1p5b-first-3.err` | el turno que no terminó: el estado del actor, el recuento de tokens del servidor de modelo, el error del cliente y la nota de reinicio |
| `30-ax-clone/` | un clon de espacio de trabajo sin regla, con una regla `https`, con una regla `tlsPassthrough` sin puerto, y con la regla que funcionó |
| `40-ax-worker-loss/`, `41-ax-worker-loss-durable/` | un pod de worker borrado bajo una tarea, 8.7 s y 307 s después de la última suspensión, con los archivos que la tarea encontró tras `ax resume task` |
| `50-ax-v031/` | la release v0.3.1 instalada sobre Substrate v1.0.0, y los dos errores de su controlador |
| `60-ax-model/` | un objeto `Model` junto a una tarea, el entorno de la tarea y 20 llamadas al modelo a través de una regla `http` en el actor |
| `70-agent-image/` | la imagen de ejemplo de Claude Code contra el servidor de modelo local: la compilación, la tarea, el registro del actor y el espacio de trabajo tras la ejecución |

En `per-turn.tsv`, una reanudación o suspensión de 0 significa que la ventana guardada del registro no contenía ningún registro de ese turno. La fila `C-1p5b-first-4` guarda los segundos de modelo de la petición que esperaba detrás, así que sus segundos de modelo son mayores que sus segundos de pared. `run.py` deja ambos casos fuera de las estadísticas.

### W-ax-kagent-2: un límite en un turno de kagent, y cuatro puntos abiertos más de Agent Executor

Cada paso corrió en una segunda invitada de servidor x86 (16 vCPU, 31 GB), después de un reinicio de la invitada, en los dos clústeres de `S-ax-model` y con el mismo servidor de modelo. kagent usó `qwen2.5:1.5b`, y Agent Executor usó `qwen2.5:3b`. Dos contenedores de otro experimento corrían en la misma invitada, así que lee los segundos como indicativos. Lo que un modelo escribió o decidió en estos archivos es un resultado sobre ese modelo pequeño.

| Carpeta | Qué muestra |
|---|---|
| `10-kagent-bound/00-explain-*.txt`, `01-bounded.yaml` | los tres campos de ModelConfig tal como los describe el clúster, y los dos objetos ModelConfig con un límite cada uno |
| `10-kagent-bound/events.log` | una línea para el inicio y el fin de cada turno: 7 turnos con un prompt que el modelo terminó solo, 10 turnos de herramienta con cada límite, y 10 primeros turnos sin límite |
| `11-long-prompt/results.tsv` | tres prompts enviados directamente al servidor de modelo, para encontrar uno que mantenga al modelo escribiendo |
| `12-kagent-bound-long/events.log`, `timings.tsv`, `ollama-gin.log`, `*.after.log` | el prompt de contar con `maxTokens: 128`, con `timeout: 20` y sin límite: el resultado de cada turno, los segundos de petición en el servidor de modelo, y el estado del actor y la CPU del servidor de modelo tras el turno |
| `20-ax-flight/w-fl1/`, `w-fl2/` | un pod de worker borrado con dos comandos `ax ssh` abiertos, 12 s y 329 s después de la última suspensión: cada línea que imprimió el comando abierto, ambos errores de cliente, los cambios de estado del actor y el espacio de trabajo tras `ax resume task` |
| `30-ax-mcp-skills/` | un Workspace con una ruta de habilidades, registros y cuatro entradas de servidor MCP: lo que aceptó `ax`, la línea de comando que recibió el agente, los avisos del runner, el directorio de habilidades y el registro del servidor MCP |
| `31-ax-mcp-call/w-mcp2/`, `w-mcp3/` | dos tareas cuyo prompt nombra la herramienta MCP, con la llamada a herramienta en el registro del servidor MCP |
| `40-ax-example/` | el ejemplo de Claude Code del repositorio con su propio prompt y su propio repositorio: los tres valores cambiados, la reanudación fallida a 4Gi, el segundo apply rechazado, la ejecución a 1536Mi, el informe y el estado del checkout |
| `40-ax-example-attempt1/` | la reanudación que falló una vez después del borrado y de la creación nueva, con la lista de workers |
| `50-ax-clone-2/`, `51-ax-agent-image-2/` | segundas ejecuciones del clon al reanudar y del prompt corto del agente |

En `20-ax-flight/`, el código de salida de `20-inflight-sleep.end` es 0 junto a un texto de error. No nos fiamos de él, así que `run.py` no lo lee. En `40-ax-example/26b-egress-hosts.log`, una línea está partida dentro de un nombre de host.

### T-drain-store: un drenaje, un nodo lleno y un bucket fuera del clúster

Todas las ejecuciones usaron una segunda invitada de servidor x86 (16 vCPU, 23 GB), en el clúster con dos nodos de trabajo, con el plano de datos de Envoy y gVisor. Cada caso corrió una vez. El actor de prueba guarda un contador y 50 MB en memoria. La columna `t` son segundos desde el comando de drenaje, el comando de parada o el momento en que el bucket desapareció.

| Archivo | Qué muestra |
|---|---|
| `00-run.log`, `09-start.txt`, `04-pdb-and-grace.txt`, `05-atelet-args.txt` | el orden de las ejecuciones, el estado al inicio, los presupuestos de interrupción, el periodo de gracia de los pods del pool y los argumentos de atelet |
| `10-a-running.tsv`, `40-d-mid-request.tsv` | un drenaje bajo un actor en ejecución, con una petición cada segundo, y con una petición de 120 s abierta |
| `20-b-suspended-sync-quiet.tsv`, `25-b2-suspended-sync-requests-during-drain.tsv` | un drenaje bajo un actor que se suspendió con `--mode sync`, sin peticiones y con peticiones |
| `30-c-suspended-async-pending.tsv` | un drenaje bajo un actor cuya instantánea más nueva estaba PENDING en el nodo |
| `drain-*.log`, `return-*.tsv`, `workers-*.txt` | la salida de cada drenaje, el nodo tras cada uncordon con la ubicación de 15 actores nuevos, y la lista de workers |
| `52-f1b-survivor-full-then-free-a-worker.tsv`, `62-f2b-survivor-full-then-scale-pool.tsv` | una parada de nodo con el otro nodo lleno, terminada por un worker liberado y por un pool más grande |
| `70-f3-survivor-full-no-revert-request-only.tsv`, `78-control-plane-events.log` | ambos nodos arriba y los cuatro workers llenos, con las líneas de registro del paso `DetachFromFullNode` |
| `80-store-run.log`, `81-patches.log`, `82-atelet-args-patched.txt`, `86-store-container.log` | el bucket fuera del clúster y los temporizadores de atelet acortados |
| `83-netem-rtt.txt` | el tiempo de conexión de un nodo al bucket en cada demora añadida |
| `90-store-cycles.tsv` | cada ciclo de una suspensión síncrona y una reanudación desde el bucket |
| `95-store-unreachable.tsv`, `96-store-unreachable-logs.log`, `97-store-unreachable-recovery.tsv` | el bucket ausente con conexiones rechazadas y con paquetes perdidos, y la recuperación |
| `98-atelet-args-restored.txt`, `99-state-left.txt` | el clúster después de las ejecuciones |
| `_scripts/` | los scripts que hicieron estas grabaciones |

Tres partes de estos archivos no son válidas, y `summary/object-store-x86.json` no las usa. En `95-store-unreachable.tsv`, las filas de petición posteriores a las 16:50:45 UTC con código `000` vienen de un error de cliente. La fila `blackhole-request-new-actor` de ese archivo tiene código 200 y se usa. En `97-store-unreachable-recovery.tsv`, las filas desde `refused-prepared` hasta el final no son válidas, porque el bucket estuvo ausente menos de 1 s. Los primeros intentos `50-f1` y `60-f2` enviaron peticiones al puerto 0 y no están en esta carpeta.

El bucket fuera del clúster corrió en la misma invitada. La demora de `tc netem` se fijó en una dirección, así que el valor es el ida y vuelta añadido.

### X-remote-store-pg: un bucket y un Postgres en otra máquina

Todas las ejecuciones usaron una segunda invitada de servidor x86 (16 vCPU, 23 GB), con el plano de datos de Envoy y gVisor. Los ciclos del bucket y las interrupciones del bucket corrieron en el clúster con dos nodos de trabajo. Las ejecuciones de base de datos usaron un clúster kind nuevo de un nodo. El bucket y Postgres corrieron en contenedores de la invitada de 31 GB. Las dos invitadas se alcanzan por la red en modo usuario del hipervisor, y `13-path.txt` guarda los tiempos de conexión y de copia de esa ruta.

| Archivo | Qué muestra |
|---|---|
| `00-health.txt`, `01-health-after-wait.txt`, `00-run.log` | el clúster tras un reinicio de la invitada, y el orden de las ejecuciones |
| `10-store-run.log`, `11-patches.log`, `12-atelet-args-*.txt`, `_scripts/x1-store.sh` | los cambios de endpoint y de temporizador, y el parche que le da un CA al plugin del almacén de objetos |
| `13-path.txt` | cinco conexiones desde un nodo y una copia de 300 MiB, para cada ruta y límite |
| `19-tls-store-check.txt` | el bucket por TLS, con y sin el CA |
| `22-store-cycles.tsv` | cada ciclo: la suspensión síncrona, la primera respuesta, el número de peticiones y los segundos hasta el primer 200 |
| `30-outage-stopped.tsv`, `30-outage-dropped.tsv`, `31-outage-*-logs.log` | el bucket ausente con actores que retienen 200 MiB, detenido y con paquetes perdidos |
| `40-pg-install/` | la instalación contra Postgres en la otra invitada |
| `50-pg-tests/05-pg-round-trip.txt`, `10-lifecycle-delay*.txt`, `11-cycles-delay*.tsv`, `12-running-requests-delay*.tsv` | el ida y vuelta de la consulta y el ciclo de vida, sin demora y con 20 ms |
| `50-pg-tests/30-timeline*.tsv`, `33-probe*.tsv`, `34-api-server-log*.excerpt.txt`, `47-worker-cache-lines.txt` | dos interrupciones de la base de datos, una petición cada segundo, y los reintentos de la caché de workers |
| `50-pg-tests/37-follow-up.txt`, `38-x-run-diagnosis.txt`, `39-x-run-diagnosis-2.txt`, `41-x-run-recovery.txt`, `42-x-run-router-restart.txt` | el actor en ejecución que se quedó en 504 tras la primera interrupción, y el reinicio del router que lo terminó |
| `99-state-left.txt` | los clústeres después de las ejecuciones |

Estas partes no son válidas, y los resúmenes no las usan. `20-store-cycles.tsv` es un primer intento en el que un 504 llevó a una reversión; `22-store-cycles.tsv` lo reemplaza. En `13-path.txt`, los tiempos de descarga bajo los dos límites de tasa no tienen forma, y un bloque de sondas bajo 20 Mbit/s muestra código `000`. En `30-outage-*.tsv`, la fila `async-state-after-wait` es una sola muestra y no una espera. En `50-pg-tests/33-probe.tsv`, la única fila con código 404 vino de una lista de actores que se agotó. En `50-pg-tests/05-pg-round-trip.txt`, la línea que empieza con `qdisc` bajo el primer encabezado muestra la regla para otra dirección.

Las filas con 100 ms de demora añadida en la ruta entre las invitadas son válidas solo para esa ruta. La clave de acceso del bucket se muestra como `<store-key>`, y las cadenas de conexión muestran `<user>` y `<password>`.

### Z-bursts: ráfagas de hasta 300 reanudaciones en un nodo, y qué fija la tasa

Todas las ejecuciones usaron la invitada de servidor x86 (24 vCPU, 47 GB, KVM anidado), en un clúster kind nuevo de un nodo con un límite de 700 pods, a partir de las imágenes de release, con el plano de datos de Envoy, gVisor y el Postgres incluido. Cada worker tenía límites de 1 CPU y 512Mi. El actor era un contador Python con un límite de 500 millicores y 128 MiB y fidelidad de memoria.

| Archivo | Qué muestra |
|---|---|
| `00-setup/02-kind-script-change.diff`, `21-node.json`, `pool.yaml`, `template.yaml` | el cambio al script de kind para 700 pods, el nodo, el pool y la plantilla |
| `00-setup/20-growth.tsv` | el pool creciendo de 50 a 300 workers en pasos de 50, con el tiempo hasta listo y el tiempo de respuesta de la API de Kubernetes en cada paso |
| `10-run/10-first-activation.tsv`, `21-sequential.tsv` | el primer arranque de 300 actores nuevos, 150 a la vez, y 20 reanudaciones sueltas |
| `10-run/20-concurrency.tsv`, `10-run/bursts/` | cada ráfaga, y cada petición de cada ráfaga: actor, código y segundos |
| `10-run/cpu/`, `sampler.py` | la CPU del nodo y de cada proceso nombrado, cada segundo de cada ráfaga |
| `10-run/50-atelet-restore-timing.excerpt.log`, `51-restore-concurrency.txt` | el registro de restauración de `atelet`, y el recuento de restauraciones a la vez en cada ráfaga |
| `10-run/40-errors/`, `41-non-200-rows.tsv`, `42-postgres-max-connections.txt`, `43-ateapi-pool-settings.json` | las ráfagas con cuatro réplicas de `ate-api-server`: los registros, las listas de actores, el límite de conexiones de Postgres y los argumentos del servidor |
| `10-run/00-run.log`, `30-scale.log` | el orden de la ejecución, los cambios de réplica y los pasos que hicimos a mano |

El README de la carpeta nombra las partes que no son válidas. Las cadenas de certificados en los registros del servidor de la API se reemplazan con un marcador.

### Y-reruns-rollback-scale: segundas ejecuciones de las interrupciones y la actualización, una reversión y v0.6.0

Todas las ejecuciones usaron la invitada de servidor x86 (24 vCPU, 47 GB, KVM anidado), en clústeres kind nuevos de un nodo. Las interrupciones y la actualización usaron las imágenes de release, el plano de datos de Envoy, gVisor y el Postgres incluido. Las ejecuciones de v0.6.0 usaron una compilación del código en ese tag. Cada interrupción, actualización y reversión corrió una vez.

| Archivo | Qué muestra |
|---|---|
| `10-outages/00-install/`, `01-setup/` | la instalación, el pool de 60 workers, la plantilla y el bucle de sondas con sus límites de cliente |
| `10-outages/1*-pg-run*/`, `20-api-run1/`, `30-k8s-run1/` | tres interrupciones de Postgres, una de `ate-api-server` y una del servidor de la API de Kubernetes, en ese orden en un clúster |
| `10-outages/*/00-timeline.tsv`, `10-probe.tsv` | los momentos de cada interrupción, y cada petición de los tres flujos |
| `10-outages/*/11-running-after.txt`, `12-stuck.txt` | tres peticiones a cada uno de seis actores en ejecución tras cada ejecución, y la lista de actores que no respondieron |
| `10-outages/*/14-ateapi-worker-cache.log`, `17-states-after.txt` | los reintentos de la caché de workers, y el recuento de actores en cada estado tras cada ejecución |
| `20-upgrade/00-install-rc3/`, `10-before/` | la instalación de v1.0.0-rc.3 y los actores creados antes de la actualización |
| `20-upgrade/20-upgrade/`, `20-upgrade/40-rollback/` | la actualización y la reversión, cada una con su línea de tiempo, sus tres flujos, la observación de la renovación del pool, y una petición a cada actor después |
| `40-v060/00-install/`, `10-before/` | la instalación de v0.6.0 por su README, y los cuatro actores creados en ella |
| `40-v060/20-direct-upgrade/` | el instalador de v1.0.0 sobre el clúster de v0.6.0, y lo que hicieron el sistema viejo y la CLI nueva después |
| `40-v060/30-reinstall/` | el borrado, los tres despliegues, el CRD atascado, el error de caché de imágenes y el sistema vacío al final |
| `40-v060/40-ax031/` | la release v0.3.1 de Agent Executor sobre un v0.6.0 nuevo |
| `30-scale/` | la preparación de una ejecución de ráfaga que no produjo datos |

Estas partes no son válidas, y los resúmenes no las usan. En `10-outages/30-k8s-run1/10-probe.tsv` el flujo `suspended` falló porque los actores en ejecución de las ejecuciones anteriores llenaron el pool. `10-outages/*/19-summary.txt` cuenta toda la ventana de una ejecución. `10-outages/*/18-states-after-cleanup.txt` repite `17-states-after.txt`, porque el paso de limpieza no corrió. En `30-scale/` el servidor de la API de Kubernetes del clúster dejó de responder, y ninguna ráfaga tiene fila.

### U-pg-upgrade-scale: un Postgres fuera del clúster, una actualización y ráfagas en un nodo

Todas las ejecuciones usaron la invitada de servidor x86 (24 vCPU, 47 GB, KVM anidado), en clústeres kind nuevos de un nodo, a partir de las imágenes de release, con el plano de datos de Envoy y gVisor. El clúster de los experimentos anteriores estaba inactivo en la misma invitada. Cada paso de instalación, interrupción y actualización corrió una vez.

| Archivo | Qué muestra |
|---|---|
| `10-extpg-install/steps.tsv`, `10-extpg-install/30-deploy-*.log` | tres intentos de la instalación contra un Postgres fuera del clúster |
| `10-extpg-install/20-pg-setup-attempt2-no-transaction.log`, `10-extpg-install/20-pg-setup.log` | el script de base de datos sin y con una transacción |
| `10-extpg-install/29-deploy-diff.txt`, `41-ate-system-objects.txt`, `43-pg-connections-and-tables.txt`, `45-install-record.yaml` | los ajustes que difieren, los objetos de la instalación, las conexiones TLS y el registro de instalación |
| `20-extpg-tests/10-lifecycle.txt`, `20-extpg-tests/11-cycles.tsv` | creación, petición, ambos modos de suspensión y diez ciclos de suspensión y reanudación |
| `20-extpg-tests/30-timeline.tsv`, `33-probe.tsv`, `34-api-server-log.excerpt.txt` | la base de datos detenida 60.6 s, una petición cada segundo, y las líneas de registro de la caché de workers |
| `30-upgrade-v0.6.0/` | una instalación de v0.6.0 desde las imágenes de release, que falla con un 404, y los tags de release que guarda el registro |
| `30-upgrade-v1.0.0-rc.3/00-install-v1.0.0-rc.3/`, `10-before/` | la instalación de la release candidate y un actor de cada tipo antes de la actualización |
| `30-upgrade-v1.0.0-rc.3/20-upgrade/00-timeline-steps.tsv` | cada paso de actualización con su inicio, su fin y sus segundos |
| `30-upgrade-v1.0.0-rc.3/20-upgrade/02-cycle-stream.tsv`, `03-api-stream.tsv`, `05-running-stream.tsv` | los tres flujos durante la actualización |
| `30-upgrade-v1.0.0-rc.3/30-after/10-actors-after.txt` | una petición a cada actor después de la actualización |
| `30-upgrade-v1.0.0-rc.3/40-worker-roll-on-v1.0.0/` | una segunda renovación del pool, con un actor que termina con SIGTERM y uno que lo maneja |
| `40-scale/00-setup/` | un nodo con un límite de 250 pods y un pool de 200 workers |
| `40-scale/10-run/20-concurrency.tsv`, `40-scale/10-run/bursts/c*-r*.tsv` | ráfagas de 1 a 150 reanudaciones, tres por tamaño, y cada petición de cada ráfaga |
| `40-scale/10-run/10-waves.tsv`, `40-scale/10-run/30-rows.tsv`, `31-resume-with-rows.tsv` | tres oleadas de 150 actores nuevos, y reanudaciones con 1.750 a 10.750 filas de actor |
| `40-scale/05-first-attempt-client-error/` | un primer intento cuyas ráfagas fallaron por un ajuste del cliente. Dejó 300 actores que nunca corrieron |

Las cadenas de conexión de estos archivos muestran `<user>` y `<password>`. Las contraseñas y la clave CA de la base de datos de laboratorio nunca se copiaron. `10-run/33-pg-tables-at-stop.txt` guarda solo un error SQL nuestro.

### P-node-loss: un nodo de trabajo que se detiene y sigue caído

Todos los casos corrieron en una segunda invitada de servidor x86 (16 vCPU, 23 GB), en el clúster con dos nodos de trabajo, con el plano de datos de Envoy y los temporizadores de atelet por defecto. Cada caso corrió una vez. El pool `ballast` tenía dos pods de worker en cada nodo de trabajo. La columna `t` son segundos desde el comando `docker stop` del nodo `multi-worker2`. El actor de prueba guarda un contador y 50 MB, así que `count` en una respuesta muestra de qué instantánea vino el actor.

| Archivo | Qué muestra |
|---|---|
| `00-run.log`, `01-atelet-args.txt`, `02-start.txt` | el orden de las ejecuciones, los argumentos de atelet, y los nodos, pods y workers en cada inicio |
| `10-a-quiet-revert.tsv`, `11-a-actor.yaml` | un actor suspendido de forma síncrona sin peticiones, y una reversión después de que los workers no estuvieron disponibles |
| `74-second-revert.tsv`, `75-second-revert-actor.yaml` | cinco reversiones de un actor: cuatro con el nodo caído, una después de que su atelet volvió |
| `20-b60-requests-revert-loop.tsv`, `30-bevict-requests-revert-after-eviction.tsv` | un actor suspendido que recibe peticiones, con reversiones desde los 60 s y con reversiones tras la expulsión |
| `40-balt-suspend-resume-delete.tsv` | `suspend`, `resume` y `delete` en un actor vinculado al nodo detenido |
| `50-c-pending-snapshot.tsv`, `55-c-pending-snapshot-with-requests.tsv` | un actor suspendido de forma asíncrona con instantánea PENDING, con una reversión en silencio y con peticiones |
| `88-pending-snapshot-node-returns.tsv`, `89-v-actor.yaml`, `89-w-actor.yaml` | dos actores suspendidos de forma asíncrona tras volver el nodo: una petición sin reversión, y una reversión primero |
| `60-d-running.tsv`, `61-d-actor.yaml` | un actor en ejecución, con reversiones, una suspensión y un borrado durante la interrupción |
| `80-tag-rescue.tsv`, `81-tags.txt`, `82-rescued-actor.yaml` | un tag hecho antes de la parada, intentos de tag en el actor atascado, y un actor nuevo a partir del tag |
| `85-tag-rescue-running-and-pending.tsv`, `86-tags.txt` | un rescate de un actor en ejecución desde dos tags, uno de ellos hecho mientras la instantánea estaba PENDING |
| `70-e-no-spare-then-scale.tsv`, `72-e2-survivor-full-then-scale.tsv` | dos intentos de llenar el otro nodo. Ambos dejaron sitio, así que la reversión funcionó |
| `72-e2.FAILED-no-golden-tag.tsv`, `74-second-revert.FAILED-no-golden-tag.tsv`, `96-golden-tag-deleted.txt`, `97-tmpl-nb-*.yaml` | dos casos que fallaron porque nuestra limpieza había borrado los tags dorados, la prueba y las plantillas nuevas |
| `return-*.tsv` | el nodo tras cada arranque: cuándo estuvo Ready, sus pods de pool, sus workers activos y a dónde fue un actor nuevo |
| `workers-*.txt` | la lista de workers en los momentos marcados de cada caso |
| `91-k8s-node-events.txt`, `92-control-plane-events.log`, `90-final.txt`, `95-final.txt` | los eventos de nodo de Kubernetes, las líneas de registro del plano de control y el estado al final |
| `_scripts/` | los scripts que hicieron estas grabaciones |

En `return-a.tsv`, los contadores `pool-pods-running-on-node` y `workers-active-on-node` leen 0 tras la primera muestra, mientras un actor nuevo fue al nodo. Usa la columna de ubicación de ese archivo, y no los contadores. En `return-pend.tsv` y `return-rev.tsv` la traza empezó después del nodo, así que la interrupción está en el archivo del caso.

### Q-network: ocho comprobaciones de red y de límites en ambos planos de datos

Todas las comprobaciones corrieron en una segunda invitada de servidor x86 (16 vCPU, 23 GB), en el clúster con un nodo kind. El clúster arrancó en agentgateway v1.7.0. Se cambió a Envoy y de vuelta en el lugar, dos veces. Los casos de parada de nodo de `P-node-loss` corrieron en la misma invitada al mismo tiempo, así que lee una diferencia de unos milisegundos como ruido.

| Carpeta | Qué muestra |
|---|---|
| `00-dataplane-switch-to-envoy/`, `00-dataplane-switch-to-agentgateway/` | el segundo cambio en cada dirección: el registro del instalador, los segundos, los pods y lo que quedó de nuestros cambios manuales a `atenet-egress` |
| `g-dependency-loss-agw/` | las tres interrupciones de `E-dependency-loss` en agentgateway, con los mismos nombres de archivo |
| `h-keepalive/<dataplane>/results.txt` | 20 peticiones en una conexión, con la regla quitada tras unos 13 s, para HTTP/1.1 y para HTTP/2 |
| `i-model-gateway/gw-tls.yaml`, `gw-plain.yaml`, `workloads.yaml`, `mock.py`, `Pgw.yaml` | una pasarela de modelo con dos backends mock, y la política de salida del actor |
| `i-model-gateway/20-results-*.txt`, `23-mock-*-received-*.log`, `24-marker-counts-*.txt` | cada petición y lo que recibió cada backend. Los archivos con `private-ca-trusted` en el nombre se hicieron después del parche de confianza |
| `i-model-gateway/31-latency-*.tsv`, `51-connection-cost-*.tsv` | la latencia de cada ruta con una conexión nueva por petición, y con una conexión reutilizada |
| `i-model-gateway/40-egress-agentgateway-config.yaml`, `41-egress-503-line.log`, `44-envoy-egress-503.excerpt.log` | dónde lee la pasarela sus raíces de origen, y la línea de registro del 503 en cada plano de datos |
| `i-model-gateway/43-trust-patch.json`, `43-trust-patch.log`, `45-trust-patch-envoy.log` | el parche que añade un CA privado a la pasarela de salida |
| `j-log-level/10-volume.tsv`, `log-*-marker-lines.txt`, `set-*.log` | líneas y bytes del registro de salida de agentgateway para 100 peticiones en `debug`, `info` y `warn` |
| `k-suspend-cutoff/<dataplane>/10-events.tsv`, `12-drip-server-after-suspend.log` | una suspensión con el actor reteniendo una respuesta abierta, y cuándo el origen vio la conexión desaparecer |
| `l-credential-rotation/<dataplane>/20-rotations.tsv`, `10-probe.tsv` | tres cambios de un Secret de Kubernetes, y el valor que vio el origen en cada petición |
| `m-router-ports/<dataplane>/` | el Service del router, los puertos del contenedor, los escuchas renderizados y una sonda de cada puerto desde dos pods |
| `n-cpu-limit/40-work.tsv`, `42-cgroup-after.txt`, `22-cgroup-*.txt`, `41-info-*.json` | una cantidad fija de trabajo bajo cuatro límites de CPU, el cgroup de cada actor en el nodo y lo que el programa vio por dentro |
| `n-cpu-limit/10-burn.tsv` | la primera prueba, que no es válida. Detenía cada ejecución con el tiempo de CPU leído dentro del sandbox |
| `_scripts/` | los scripts que hicieron estas grabaciones |

En `m-router-ports/envoy/10-port-probes.tsv` y `11-port-probes-supplement.txt`, el texto tras el `|` en una fila con estado `000` es sobrante de una petición anterior. Lee solo el estado, el código de salida y el error en esas filas.

Los valores de credencial de esta carpeta son valores de prueba que inventamos: `placeholder-from-actor`, `provider-key-for-backend-a`, `provider-key-for-backend-b`, `lab-gw-client-credential-...`, `lab-header-marker-123`, `lab-auth-marker-456` y `rot-value-...`.

### V-validation: doce comprobaciones de afirmaciones que el primer borrador no pudo probar

Las doce corrieron en la invitada de servidor x86, en el clúster de los experimentos A a D, con un pool `vpool` de dos workers que retienen 16 actores de una CPU.

| Carpeta | Qué muestra |
|---|---|
| `00-setup/` | el actor de lastre v3 (`ballast3-main.go`) y el pool |
| `01-compressible/10-compressible.tsv` | tamaño de instantánea, reanudación y ambos modos de suspensión para 200 y 500 MiB de bytes cero, mitad cero y mitad bytes aleatorios, y bytes aleatorios |
| `02-python-runtime/10-python.tsv`, `img/app.py`, `tmpl-pyagent.yaml` | un servidor Python con un diccionario de un millón de valores: la construcción de la instantánea dorada, primeras llamadas, reanudaciones, suspensiones y tamaños de instantánea |
| `03-parallel-resume/20-parallel.tsv`, `24-summary.tsv` | 1, 2, 4, 8 y 16 reanudaciones en el mismo instante, cinco rondas cada uno |
| `03-parallel-resume/10-parallel-first-run-n16-n32.tsv`, `11-workers-before-32.txt` | una ejecución anterior con 14 sitios libres: 16 a la vez, 32 a la vez, y 32 a la vez con 16 actores suspendidos durante la espera |
| `04-fidelity/10-fidelity.tsv`, `tmpl-fid-*.yaml` | un actor por cada fidelidad, con un contador en memoria, en el sistema de archivos raíz y en un volumen, y un proceso hijo |
| `05-golden-race/10-race.tsv` | un actor creado antes de que exista la instantánea dorada de su plantilla |
| `06-template-move/10-move.tsv` | `update actor --template` en un actor en ejecución y en uno suspendido |
| `07-cross-namespace-pool/` | una plantilla en un atespace sin namespace en un pool de otro namespace, y un selector que no coincide con ningún pool |
| `08-access-control/10-access.tsv`, `policy-viewer.yaml`, `15-policy-lab-v-editor.yaml` | una ServiceAccount sin rol, como viewer y como editor, un texto que no es un token, y un token con la audiencia equivocada |
| `09-actor-jwt/24-jwt-decoded.txt`, `20-jwt-second-try.tsv`, `12-policy-live.yaml` | la cabecera y las claims de un JWT de actor, sin su firma, y el uso de un token para varias peticiones |
| `09-actor-jwt/10-jwt.tsv`, `14-jwt-decoded.txt` | el primer intento, donde el nombre de host no resolvió |
| `10-preview-feature/10-preview.tsv`, `tmpl-gep.yaml` | las cuatro combinaciones de la bandera del servidor y la bandera del cliente para `GoldenEgressPolicy` |
| `10-preview-feature/13-ateapi-lines.log` | el registro de `ate-api-server` de esa prueba, con los errores de reconcile de la plantilla cuyo selector no coincide con ningún pool |
| `11-process-exit-long-watch/10-watch.tsv`, `11-workers-end.txt` | dos actores cuyo proceso terminó, estado cada 15 s durante 20 minutos, y luego una suspensión y una reversión |
| `12-suspend-during-request/10-inflight.tsv` | una suspensión a los 2 s de una petición de 10 s, en ambos modos |
| `_scripts/` | los scripts que hicieron estas grabaciones |

Los archivos JWT guardan solo claims decodificadas. Ningún archivo de esta carpeta guarda un token firmado.

### _scripts

Los scripts de shell que hicieron las grabaciones. Cada uno corrió dentro de una invitada, o en la Mac para `m2-install.sh` y `m3-actors.sh`.

## Archivos de resumen

`lab/summary/*.json` es la entrada de las figuras de gráfico, con dos excepciones. La figura 1.2b lee `B-lifecycle/10-trace.tsv`, y la figura 6.6 lee las estadísticas de contenedores en `G-dataplane/`. `run.py` no reconstruye ni comprueba los números de esas dos figuras. Cada archivo tiene `machine` y `sources`. Una estadística es un objeto `{median, min, max, n}` en segundos.

| Archivo | Campos |
|---|---|
| `resume-x86.json` | `node_local`, `object_store`, `object_store_default_timers`, `new_actor_first_call`, `warm_call`, `create_actor`, `detach_wait`. Cada uno tiene `points`: `[{x, seconds, runs, failed}]`, donde `x` son los MiB retenidos y `runs` enumera cada ejecución en segundos |
| `resume-mac.json` | `node_local`, `new_actor_first_call`, `suspend_async`, `warm_call`, la misma forma de `points` |
| `suspend-x86.json` | `async`, `sync`, la misma forma de `points` |
| `footprint-x86.json` | `local_snapshot_per_actor`: `[{x, kib, mib}]`. `with_25_suspended_actors` y `after_delete`: `node_snapshots_mib`, `node_snapshot_cache_mib`, `object_store_mib` |
| `timers-x86.json` | `actors`: `[{actor, mib, suspended_at, uploaded_at, detached_at, seconds_to_upload, seconds_to_detach}]`. `node_local_snapshots`: `[{t, mib}]` |
| `failures-x86.json` | `idle_watch`: `{seconds, samples_after_last_request, states}`, que cuenta solo las muestras entre el inicio y el fin de la observación. `lifecycle_ops`, `local_snapshot_loss`, `node_restart`, `death_inside_sandbox`: `[{t, case, event, fields}]` |
| `parking-x86.json` | `load_run`: `{requests, ok, shed_503, ok_average_seconds, ok_slowest_seconds, actors, workers, seconds}`. `parking_trace`. `full_pool_503`: `{seconds, body}` |
| `dependency-loss-x86.json` | `outages.postgres`, `outages.ate-api-server`, `outages.kube-apiserver`. Cada uno tiene `outage_seconds`, `dependency_ready_t`, `summary.<stream>` y `per_second.<stream>`: `[{t, code, seconds, ok}]`. Los flujos son `running`, `suspended` y `proxy` |
| `dependency-loss-agw-x86.json` | los mismos campos que `dependency-loss-x86.json`, para la ejecución en agentgateway |
| `node-loss-x86.json` | `detection`: `workers_unavailable_t`, `pods_evicted_t`, `actor_crashed_t_while_down`, cada uno `{median, min, max, n, runs}`. `cases`: una entrada por caso, con `probes` (`requests`, `ok`, `codes`, `actor_states`), `commands` (`total`, `ok`, `errors`, `runs`) y `served`. `tag_rescue`, `second_revert`, `node_return` (`before_eviction`, `after_eviction`, `runs`) y `golden_tag_deleted` |
| `node-drain-x86.json` | `cases`: una entrada por cada uno de los cinco drenajes, con `drain_returned_seconds`, `requests_after_drain`, `failed_after_drain`, `actor_crashed_seen_t`, `revert`, `first_ok_seconds`, `calls_lost`, `probes`: `[{t, code, seconds}]` y `return`. `after_uncordon` |
| `full-node-x86.json` | `node_stopped_other_node_full`: dos ejecuciones con `revert`, `blocked_requests`, `resume_command_error`, `unblock`, `served_after_unblock`. `both_nodes_up_all_workers_full` |
| `object-store-x86.json` | `cycles`: `[{store, added_round_trip_ms, mib, suspend_sync_seconds, resume_from_store_seconds}]`, cada uno con `{median, min, max, n, runs}`. `delay_check`. `store_unreachable.refused` y `store_unreachable.packets_dropped`. `not_recorded` |
| `external-postgres-x86.json` | `install`, `lifecycle`, `cycles`, y `outage` con `summary.<stream>` y `per_second.<stream>`: `[{t, code, seconds}]` |
| `remote-store-x86.json` | `path`: una entrada por cada ruta y límite, con `connect_ms` y `copy_300_mib_seconds`. `cycles`: `[{store, added_round_trip_ms, rate_mbit, mib, suspend_sync_seconds, first_answer_codes, first_answer_seconds, requests_until_200, seconds_to_first_200}]`. `bucket_unreachable.stopped` y `bucket_unreachable.packets_dropped` |
| `remote-postgres-x86.json` | `install`, `round_trip`, `lifecycle.<delay>`, `outages.run_1` y `outages.run_2` con `summary.<stream>`, `stuck_actor_run_1`, `worker_cache_run_2` |
| `upgrade-x86.json` | `steps`: `[{step, begin_t, end_t, seconds, exit}]`. `suspend_resume_stream`, `list_actors_stream`, `running_actor`, `actors_after_upgrade`, `worker_roll_on_v1_0_0`, `release_tags_in_registry` |
| `scale-x86.json` | `bursts`: una entrada por cada tamaño de ráfaga, con `runs`: `[{requests, ok, wall_seconds, per_second, median_seconds, max_seconds, request_seconds}]`. `single_resume_seconds`, `waves`, `rows`, `idle_worker_memory_mb` |
| `rotation-x86.json` | `dataplanes.agentgateway` y `dataplanes.envoy`. Cada uno tiene `changes`: `[{change, seconds, requests_with_old_value}]`, `seconds`, `probe_requests`, `values_seen` y `seconds_between_first_seen` |
| `cpu-limit-x86.json` | `points`: `[{x, threads, wall_seconds, host_cpu_seconds, host_cores_used, cpu_seconds_reported_inside, throttled_periods, runs}]`, donde `x` es el límite en millicores. `seen_inside_the_actor`, `cgroup_cpu_max_of_actor`, `worker_pod_limits` y `superseded_first_test` |
| `network-x86.json` | `keepalive_after_rule_removal`, `suspend_cutoff`, `egress_log_level`, `model_gateway`, `router_ports`, cada uno con una entrada por cada plano de datos, y `dataplane_switch`. Las latencias de `model_gateway` están en milisegundos |
| `kagent-turns-x86.json` | `client_seconds.<series>`, `server_turn_seconds.<series>`, `resume_seconds.turns_only`, `resume_seconds.all`, `suspend_seconds` |
| `kagent-model-x86.json` | `models.<name>`: `size`, `tokens_per_second`, `tool_call`. `series.<name>`: `n`, `completed`, `clean`, y `wall_seconds`, `model_seconds`, `model_share`, `resume_seconds`, `suspend_seconds` como `{median, min, max, n}`. `runs.<name>`: una entrada por cada turno. `turn_that_did_not_end` |
| `agent-executor-followups-x86.json` | `clone`, `worker_loss.snapshot_pending`, `worker_loss.snapshot_durable`, `model_call`, `agent_image`, `release_v0_3_1` |
| `kagent-bound-x86.json` | `modelconfig_fields`, `settings`, `prompts`, `direct_requests_to_the_model`. `series.<name>`: `bound`, `prompt`, `n`, `completed`, `exit_codes`, `wall_seconds` como `{median, min, max, n}`, y `runs` con una entrada por cada turno. `timeout_failure`, `unbounded_turn` |
| `agent-executor-second-x86.json` | `worker_loss_in_flight.snapshot_pending` y `snapshot_durable`, `skills`, `mcp`, `example`, `clone_second_run`, `agent_image_second_run` |
| `install-steps.json` | `source_build`, `release_images`, `release_images_mac`, `kagent`. Cada uno tiene `machine` y `steps`: `[{step, exit, seconds}]` |
| `microvm-x86.json` | `node_local`, `new_actor_first_call`, `suspend_async`, `suspend_sync`, `warm_call`, `create_actor`, con la forma de `points` de `resume-x86.json`. `local_snapshot_per_actor`: `[{x, kib, mib}]`. `resident_memory`: `microvm` y `gvisor_same_node`, cada uno una lista de `{process, kib, mib}` |
| `validation-memory-x86.json` | `actors`: una entrada por cada una de seis plantillas, con `fill` (`zero`, `mixed`, `rand`), `x` en MiB, `node_snapshot` y `object_store_copy` como `{kib, mib}`, y `resume_node`, `resume_after_sync`, `suspend_async`, `suspend_sync`, `new_actor_first_call`, `warm_call`, cada uno `{seconds, runs, failed}`. `python`: los mismos campos para el actor Python, con `template_to_golden_ready`, `peak_rss_mib`, `image_bytes`, y la edad del proceso en su primera y última petición |
| `validation-parallel-x86.json` | `points`: `[{x, requests, ok, refused_503, seconds, p90, runs}]`, donde `x` es el número de reanudaciones en el mismo instante. `first_run.levels`: lo mismo para la ejecución anterior, con `refused_seconds`, `refused_runs` y `refused_body`. `workers_before` y `first_run.workers_before`: millicores reservados y totales del pool |
| `validation-fidelity-x86.json` | `levels`: una entrada por cada fidelidad, con `after_last_resume` (`memory_count`, `rootfs_count`, `volume_count`, `process_age_s`), `process_age_after_resume_s`, `node_snapshot`, `object_store_copy`, y los campos cronometrados de `validation-memory-x86.json` |

## Qué se quitó

`lab/REDACTIONS.txt` enumera cada archivo que se dejó fuera, se recortó a un extracto o se cambió, con el motivo. Un archivo de más de 200 KB se guarda como `<name>.excerpt.log`. Cada línea de un extracto es una línea completa del original.

## Grabar de nuevo en tu clúster

1. Crea un clúster kind con `hack/create-kind-cluster.sh` del checkout de Agent Substrate en v1.0.0.
2. Instala con `ate-setup` como muestra la sección 2.1 del manual.
3. Ejecuta el script del experimento desde `lab/_scripts/`. Los scripts escriben en `~/evidence/<folder>/`.
4. Copia la salida sobre la misma carpeta en `lab/`, y luego ejecuta `python3 capture/run.py`.

Tus segundos serán distintos de los nuestros. Los estados, los textos de error y el orden de los eventos no deben serlo.
