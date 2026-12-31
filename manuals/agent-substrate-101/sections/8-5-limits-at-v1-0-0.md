# Límites en v1.0.0

> En v1.0.0 Substrate ejecuta, suspende y restaura actores a petición, y te deja la decisión de suspend, el pool, el failover y la rotación de claves.

Planeas un rollout y anotas lo que la plataforma hará por ti. Detendrá sesiones inactivas. Agregará capacidad bajo carga. Sobrevivirá la pérdida de un pod. Para Agent Substrate v1.0.0, cada una de esas tres líneas es incorrecta, y el release no lo dice en un solo lugar.

Al terminar esta sección puedes listar qué no hace Substrate en v1.0.0. También puedes decir cuáles de nuestras afirmaciones se apoyan en una ejecución, y qué runs vienen en la próxima edición.

## Lo que Substrate deja a ti

[La Figura 8.5](#fig-8-5) pone cada trabajo que espera un equipo de plataforma contra la parte que lo hace en v1.0.0.

```figure
id: fig-8-5
kind: comparison
title: quién hace cada trabajo en v1.0.0
claim: Substrate ejecuta las operaciones de lifecycle que pides, y tu harness o tu equipo de plataforma debe decidir cuándo pedirlas.
caption: Lee cada fila de izquierda a derecha. La columna izquierda es lo que hace Substrate, y la columna derecha es lo que tú o tu harness deben agregar. Del código en v1.0.0 y los runs en capture/lab/B-lifecycle/10-trace.tsv y capture/lab/J-container-death/10-trace.tsv.
```

### No idle suspend

Nada en Substrate suspende a un actor porque no tiene peticiones. **El código** no tiene timer de inactividad en `ate-api-server`, en `atelet`, ni en ningún worker. La API de worker tiene un método para que un worker pida un suspend, `RequestActorSuspend`. `atelet` reenvía esa llamada, y existe una biblioteca cliente para ella en el repositorio. Ningún worker en v1.0.0 usa la biblioteca, así que nada envía la llamada.

**Medimos** esto en un guest de servidor x86 (24 vCPU, 47 GB, KVM anidado). Un actor no recibió ninguna petición por 900 s, y leyó RUNNING en 60 de 60 muestras. Un actor en ejecución reserva su límite completo de CPU y memoria en un worker por todo ese tiempo.

El harness debe llamar a `SuspendActor`. kagent lo hace después de cada turno, en 98 de 98 turnos en nuestra ejecución. Lo muestra [la sección 7.1](#s-kagent-on-substrate). Si escribes tu propio harness, la llamada de suspend es lo primero que se construye.

### No autoscaler, y no overcommit

Un WorkerPool tiene un número `replicas` fijo. Nada en la instalación lo cambia. El kind WorkerPool tiene una subrecurso de escala, así que un autoscaler externo puede cambiar el número. Una ejecución con uno está planeado para la próxima edición. El uso de CPU y de memoria son malos señales para él. Un actor reserva su límite mientras corre, trabaje o no.

Substrate también reserva cada actor en ejecución en su límite declarado completo. Una propuesta de reservar menos que el límite existe en los issues públicos, y los mantenedores la movieron para después del release.

**Medimos** el efecto en la ejecución con kagent, en un segundo guest de servidor x86 (16 vCPU, 31 GB). Una ejecución inició 24 turnos al mismo tiempo. El único worker reportó 16,000 millicores, y cada actor reservó 1,000. El worker se detuvo en 16 actores en ejecución, y los otros ocho turnos esperaron.

Cuando un pool está lleno, una petición espera hasta 5 s y luego recibe un 503. [La sección 4.5](#s-sizing-a-pool) da la aritmética para un pool.

### No GPU

Un ActorTemplate en v1.0.0 puede declarar dos recursos: `cpuMillicores` y `memoryBytes`. La API no tiene campo para una GPU ni para ningún otro dispositivo, así que no ejecutamos ninguna prueba de GPU.

### Componentes de una réplica

**El código** fija estos conteos de réplica en los manifests de instalación.

| Componente | Réplicas | Qué se detiene cuando el pod único está fuera |
|---|---|---|
| `ate-api-server` | 2 | nada, mientras quede una réplica |
| `ate-idp-server` | 2 | nada, mientras quede una réplica |
| `atenet-router` | 1 | cada petición a cada actor |
| `atenet-egress` | 1 | cada nueva conexión saliente desde un actor |
| `ate-controller` | 1 | cambios en los worker pools |
| `podcertificate-controller` | 1 | certificados nuevos y renovados |
| Postgres incluido | 1 | cada petición, como mide [la sección 8.2](#s-when-a-dependency-is-down) |

La columna derecha es nuestra lectura de la ruta de petición, excepto por la fila de Postgres, que ejecutamos. El router guarda sus peticiones en parking en memoria, y un shutdown graceful no las suelta. Tras la señal de paro el router conserva las peticiones en parking hasta que agoten su presupuesto y obtengan respuesta {{docs}}. El flag `--drain-timeout` fija ese límite, y su valor por defecto es más largo que el presupuesto de parking {{code}}. Solo un crash, un kill forzado, o un drain más allá de `--drain-timeout` suelta una petición en parking.

Reiniciamos el router una vez, como el arreglo en [la sección 8.2](#s-when-a-dependency-is-down). Lo que un reinicio le hace a las peticiones en parking, y un reinicio del egress gateway, son runs para la próxima edición.

### La detección de crash tiene una brecha

Substrate marca crashed a un actor cuando su sandbox muere o cuando el kernel lo mata por memoria. No nota un proceso que sale dentro de una sandbox que aún corre. [La sección 8.3](#s-symptom-cause-fix) muestra ese actor. Un diseño para esta detección está abierto en los issues públicos.

**Medimos** dos actores así en el guest de servidor x86 (24 vCPU, 47 GB, KVM anidado). Ambos leyeron RUNNING por 20 minutos 36 s después de la salida, en 81 y 80 muestras. Las 20 peticiones a uno de ellos devolvieron 503. Cada uno conservó 1,000 millicores de su worker por todo ese tiempo. La primera llamada de suspend falló y marcó al actor crashed. Una vigilancia más larga y un reinicio de worker están en la lista para la próxima edición.

Tampoco marca a un actor en ejecución cuyo nodo se detiene. En un cluster con dos nodos worker, ese actor leyó RUNNING por los 10 minutos de nuestra sonda. Cada una de 150 peticiones recibió un 503.

### Un actor no sale de un nodo muerto por sí solo

Un actor suspendido está ligado al nodo de su último suspend, y Substrate v1.0.0 no lo liberó cuando ese nodo se detuvo.

**Medimos** esto en el segundo guest de servidor x86 (16 vCPU, 23 GB), con dos nodos worker y un actor por caso, cuatro casos. Un actor tenía un snapshot completo en el object store. Se quedó en RESUMING en el nodo detenido por 5 min 33 s desde su primera petición. Quedó crashed 5 min 44 s después del comando de paro. El otro nodo tenía dos workers libres. Un `revert` durante la caída falló o no tuvo efecto duradero en 4 de 4 intentos sobre tres actores.

Los workers de un nodo detenido se listaron como activos por 43 a 51 s después del comando de paro. Un resume nuevo puede ir a un nodo muerto en ese tiempo. Kubernetes movió los pods worker al otro nodo después de 5 minutos y no los movió de vuelta. [La sección 4.3](#s-placement) tiene la línea de tiempo.

**Medimos** 13 casos más de paro de nodo en un segundo guest de servidor x86 (16 vCPU, 23 GB), una vez cada uno. Los timers eran los por defecto. En ninguno de ellos salió un actor del nodo detenido por sí solo. Un `revert` liberó a un actor en una situación solamente: suspendido con `--mode sync` y sin petición desde el paro. Además, con los workers ya marcados como no disponibles. Ese revert tomó 7.1 s.

En cada otra situación un `revert` dejó al actor en REVERTING hasta que el nodo regresó. Un actor nuevo desde un tag anterior al paro sirvió su primera petición a los 1.2 s. En 3 de 3 rescates.

Así que la recuperación de una pérdida de nodo te toca construirla. Substrate no mueve actores, y no mueve los pods del pool de vuelta a un nodo que regresa. [La sección 8.2](#s-when-a-dependency-is-down) tiene el runbook.

### El acceso es grueso en el router

La allowlist de ingress sostiene identidades de cliente, y cada cliente listado puede llegar a cada actor en cada atespace. Las políticas de acceso por atespace gobiernan las llamadas de API, como explica [la sección 5.2](#s-access-policies). No gobiernan peticiones a través del router en v1.0.0.

### Rotación de claves manual

La clave que firma los JWT de actor vive en un pool que un operador edita. El CLI tiene `kubectl ate admin add-jwt-key`, `activate-jwt-key`, y `remove-jwt-key`, y la documentación da las esperas entre ellos. Ningún componente rota la clave en un horario. [La sección 5.3](#s-actor-jwts) cubre los tokens. Nuestra instalación tenía una clave, y nuestro token decodificado la nombraba. Una rotación es una ejecución para la próxima edición.

### Un suspend no espera peticiones

`SuspendActor` detiene la sandbox al instante. Una petición que está abierta en ese momento recibe un 503, y la llamada de suspend aún reporta éxito. Vimos esto en ambos modos de suspend, como muestra [la sección 3.3](#s-suspendactor-and-resumeactor). El llamador del suspend debe saber que el actor está inactivo.

### Las características preview están apagadas

Tres características existen detrás de un flag del servidor y un flag del cliente. Las tres están apagadas por defecto.

| Nombre preview | Qué agrega |
|---|---|
| `ExternalVolumes` | CSI volumes que un actor monta y que ningún snapshot incluye |
| `GoldenEgressPolicy` | una política de egress para el actor que construye el golden snapshot |
| `PerTemplateSnapshotLocation` | una ubicación de snapshots en cada template, en lugar de una para el cluster |

Para usar una, inicia cada componente con `--preview` y su nombre, y pasa `--preview` a `kubectl ate`. Una petición sin el flag del cliente se comporta como si la característica estuviera apagada. Probamos las cuatro combinaciones con un template que tiene un campo `goldenEgressPolicy`.

| `--preview` del servidor | `kubectl ate --preview` | Resultado de `create actor-template` |
|---|---|---|
| vacío | no | `InvalidArgument desc = actor_template.golden_egress_policy: Forbidden` |
| vacío | sí | el mismo error |
| `GoldenEgressPolicy` | no | el mismo error |
| `GoldenEgressPolicy` | sí | aceptado, y el golden tag estuvo listo dentro de 30 s |

```listing
title: el error cuando falta uno de los dos interruptores
source: capture/lab/V-validation/10-preview-feature/10-preview.tsv
lang: text
note: Una línea de la traza, con el flag del servidor encendido y el flag del cliente faltante.
---
2026-11-12T13:06:36.842Z	on	no-flag	Error: failed to create actor template: rpc error: code = InvalidArgument desc = actor_template.golden_egress_policy: Forbidden 
```

Ejecutamos cada combinación una vez en el guest de servidor x86. El error no nombra la característica preview ni el flag, así que debes saber que el campo es un campo preview. Una vez que el template existió, `kubectl ate get` lo leyó sin el flag del cliente.

Nuestra prueba tenía dos límites. Fijamos el flag solo en `ate-api-server`, con una edición de su Deployment. La forma documentada lo fija en cada componente con `ate-setup`. Una prueba de que la regla de egress del actor golden funciona está planeada para la próxima edición. Cada otro experimento corrió con `--preview=` vacío, así que este manual no describe ninguna de las tres características en uso.

### Límites más pequeños que te alcanzarán

- Una respuesta abierta o una conexión pass-through sobrevive a su regla de egress. Remover una regla detiene peticiones, también en una conexión reusada, dentro de 9 s. Solo un suspend corta el resto, como muestra [la sección 6.6](#s-the-dataplane-choice).
- Un Secret cambiado tarda hasta 5 minutos en llegar a peticiones en agentgateway. Medimos 100.6 a 280.5 s ahí, y 1.0 a 1.6 s en Envoy. [La sección 6.5](#s-credential-injection) tiene la ejecución.
- El egress gateway confía solo en raíces públicas. Un host con un certificado de una CA privada devolvió 503 hasta que reemplazamos el archivo de raíces en el contenedor proxy. El instalador remueve ese parche. [La sección 6.4](#s-tls-interception) lo tiene.
- En agentgateway, el puerto de stats 15020 del router responde `/metrics` sin credenciales. El egress gateway registra en `debug` tras cada corrida del instalador. [La sección 6.1](#s-the-router-and-ingress) y [la sección 6.6](#s-the-dataplane-choice) tienen ambas.
- `kubectl ate delete tag` acepta el golden tag de un template. El template entonces lista un tag que ya no está, y `create actor` falla con `Tag not found`. [La sección 3.4](#s-snapshot-fidelity-and-where-a-snapshot-lives) tiene ese error.
- Un actor ve 2 CPUs en cada límite de CPU, y el límite es un tope duro. [La sección 4.1](#s-workerpool) tiene la medición.
- Los nombres son identidades. La documentación te dice que nunca reuses el nombre de un atespace borrado. Una petición que fue permitida para el viejo puede aplicarse al nuevo.
- Postgres es el único store. Los mantenedores rechazaron un plugin de storage antes del release.
- Un directorio durable no tiene límite de tamaño en la API, así que un actor puede llenar el disco del nodo. Esto viene de un issue abierto, y una ejecución sobre él está planeado para la próxima edición.
- La clase gVisor acepta un límite para cada contenedor y solo aplica el límite del actor.

**Nuestra posición:** ninguno de estos límites hace que v1.0.0 sea inutilizable. Juntos significan que Substrate es una capa de una plataforma. Presupuesta tiempo de ingeniería para cuatro cosas. Son un harness que suspende, un autoscaler que lee espacios de worker libres, una base de datos con failover, y una sonda para procesos muertos. [La sección 7.4](#s-when-to-choose-substrate) pesa ese costo contra las alternativas.

## Lo que viene en la próxima edición {#s-next-edition}

Esta edición midió Substrate en clusters kind en nuestras propias máquinas. La próxima edición agrega las ejecuciones abajo. Hasta entonces, trata cada elemento como no medido.

La mayoría de los números aquí vinieron de clusters con un nodo kind, y un cluster tenía dos nodos worker. Cada cluster ejecutó uno de los dos dataplanes. El object store estaba en el cluster, excepto en dos experimentos. Una vez fuera del cluster en el mismo guest, y una vez en un segundo guest.

| Área | Runs planeados |
|---|---|
| Clouds | GKE primero, luego otros servicios Kubernetes gestionados |
| Storage | Google Cloud Storage, Amazon S3, un enlace real con 100 ms de retraso a un bucket, más de un ciclo de 1,000 MiB con 100 ms en la ruta entre dos guests, un Postgres gestionado, una caída de Postgres con paquetes descartados, un connection pooler, un restore de cualquiera de los dos stores. También la causa de un actor en ejecución que se quedó en 504 después de una caída de Postgres: lo vimos una vez y aún no encontramos la causa |
| Scale | más de 10,750 filas de actor en un cluster, más de 450 actores con un snapshot propio, más de 300 resumes a la vez, más de 300 workers en un nodo, una ráfaga en más de un nodo, una ráfaga a actores cuyo snapshot está solo en el bucket, qué dentro de gVisor restaura fija unos 37 resumes por segundo, más réplicas de `ate-api-server` con un límite de conexiones más alto de Postgres, una tercera ejecución de 200 y de 300 a la vez, más de 24 turnos paralelos, más de dos nodos worker, más de 20 actores a través de nodos, y las afirmaciones del sitio de millones de agentes y de densidad 10x |
| Sandbox | la clase microVM en arm64, con agentgateway, con un resume desde el object store, por encima de 500 MiB, y a través de modelos de CPU. También imágenes con un init system, imágenes non-root, root filesystems grandes |
| Agents | un modelo hospedado, un modelo en una GPU, o un modelo lo bastante grande para trabajo agéntico real detrás de kagent, cualquier modelo real detrás de un model gateway, un turno de kagent que se sale de control mientras un bound está fijado, el campo `maxCompletionTokens` de un ModelConfig, una respuesta de modelo en stream a través de un model gateway, autenticación de cliente en un model gateway, los harnesses codex y claude, servidores MCP a través del egress gateway |
| Lifecycle | un upgrade desde v0.6.0 que conserve actores, un upgrade entre dos releases soportados, un rollback que cruce un cambio de schema, un upgrade en más de un nodo o con la clase microVM, una tercera ejecución de un paso de upgrade, un drain con un PodDisruptionBudget en el pool, un drain del nodo que ejecuta `ate-system`, un revert en los primeros 20 s después de un drain, la restauración de un golden tag borrado, un resume en las dos fidelidades más bajas para una aplicación con un arranque largo en este guest |
| Network | un suspend como corte para una conexión `tlsPassthrough`, el paso que toma 0.6 s en un handshake interceptado, el nivel de log de `atenet-router`, un reinicio de `atenet-egress` como forma de refrescar una credencial, el contenido de cada label de métrica en el puerto de stats de agentgateway, el puerto 9902 del contenedor Envoy |
| Limits | límites de memoria bajo carga, límites de CPU con varios actores ocupados en un worker, un autoscaler externo en un pool, un directorio durable que llena el disco del nodo |
| Identity | la comprobación de firma de un JWT de actor con la clave publicada, una rotación de claves, federación con un segundo issuer o un proveedor de nube, un segundo emisor de tokens para clientes |
| Snapshots | por qué la copia del object store del actor Python era la mitad de su copia de nodo, y iguales para bytes aleatorios |
| Failure | un proceso muerto que se queda en `RUNNING` por más de 20 minutos o a través de un reinicio de worker, las tres caídas en más de un nodo, egress durante una caída, peticiones en parking durante un reinicio del router, un reinicio del egress, un nodo que está vivo pero inalcanzable, un nodo que pierde energía o su red, una pérdida de nodo en la clase microVM o en agentgateway, un nodo lleno por CPU o por un conteo de actores, una segunda ejecución de la caída del API server de Kubernetes con resumes y workers libres, un pool con workers de reserva en un tercer nodo, otros timers de nodo de Kubernetes. También dos causas que vimos y aún no encontramos: una petición de ráfaga sin respuesta en 90 s, y un actor dejado en `ACTOR_STATE_RESUMING` después de una caída de base de datos |
| Agent Executor | un modelo hospedado o grande en una tarea, el agente de ejemplo con un modelo que pueda hacer su trabajo, una pérdida de nodo bajo una tarea, un clon grande o privado, un servidor MCP que la imagen inicia como comando, un registry MCP con servidores listados, un servidor MCP fuera del cluster, el release v0.3.1 en el commit de Substrate que nombra |
| Apple silicon | actores por encima de 200 MiB, un resume desde el object store |
| Preview | `ExternalVolumes` y `PerTemplateSnapshotLocation` en Substrate upstream, el flag en cada componente, y el comportamiento de una golden egress policy |

Hasta entonces, una sección que enuncia un hecho de estas áreas lo toma del código o de la documentación en el tag. El texto lo dice.

```takeaways
- Construye la llamada de suspend en tu harness primero, porque Substrate nunca suspende a un actor inactivo.
- Escala un WorkerPool por espacios de worker libres, nunca por uso de CPU.
- Ejecuta más de una réplica del router antes de depender del cluster, y pruébala.
- Vigila el 503 `upstream connect error` para encontrar un proceso muerto o un nodo muerto.
- Planea un nodo detenido como una caída, porque ningún actor salió de un nodo muerto por sí solo.
- Escribe tu propio runbook de pérdida de nodo desde la sección 8.2. Conserva tags para los actores que deben moverse.
- Deja las características preview apagadas a menos que aceptes que este manual solo probó cómo encender una.
- Suspende solo actores inactivos, porque un suspend corta una petición abierta.
- Lee las afirmaciones de GKE y de bucket de nube como documentación por ahora. Nuestros upgrades son dos runs desde un candidate.
```

Sources: capture/lab/summary/upgrade-x86.json, capture/lab/summary/scale-x86.json, capture/lab/summary/bursts-one-node-x86.json, capture/lab/summary/restore-limit-x86.json, capture/lab/summary/object-store-x86.json, capture/lab/summary/node-drain-x86.json, api/ateapi/v1/ateapi.proto (Resources, RequestActorSuspend, AccessPolicy), internal/preview/preview.go, api/infra/k8s/ate/v1/workerpool_types.go (replicas and the scale subresource), manifests/ate-install/ate-api-server.yaml, ate-idp-server.yaml, atenet-router.yaml, atenet-egress.yaml, ate-controller.yaml, pod-certificate-controller.yaml and postgres/postgres.yaml (replica counts), cmd/kubectl-ate/internal/cmd/admin.go, cmd/ate-setup/commands.md (the ingress allowlist) at v1.0.0; docs/guides/actor-jwt-key-rotation.md, docs/dev/preview-gates.md, docs/reference/api-guide.md and docs/reference/sandbox-classes.md at v1.0.0; issues #3775 and #2972 (dead process detection), #3441 (overcommit), #3589 (ingress authorization), #3203 (storage plugins), #3602 (durable directory size), #3347 (name reuse), #3285 (open connections); capture/lab/L-gaps/multinode/70-stop-after-upload.tsv, capture/lab/L-gaps/multinode/75-stop-after-upload-revert.tsv, capture/lab/L-gaps/multinode/80-stop-before-upload.tsv, capture/lab/L-gaps/multinode/90-stop-while-running.tsv, capture/lab/L-gaps/multinode/96-controller-events.log, capture/lab/L-gaps/multinode/85-node-return.tsv, capture/lab/summary/node-loss-x86.json, capture/lab/P-node-loss/10-a-quiet-revert.tsv, capture/lab/P-node-loss/80-tag-rescue.tsv, capture/lab/P-node-loss/96-golden-tag-deleted.txt, capture/lab/summary/rotation-x86.json, capture/lab/summary/network-x86.json, capture/lab/summary/cpu-limit-x86.json, capture/lab/summary/microvm-x86.json, capture/lab/B-lifecycle/10-trace.tsv, capture/lab/J-container-death/10-trace.tsv, capture/lab/K-kagent/parallel/, capture/lab/K-kagent/logs/actor-state-changes.tsv, capture/lab/C-resume-vs-size/31-atelet-args-patched.txt, capture/lab/I-capacity/17-router-args.txt, capture/lab/summary/failures-x86.json, capture/lab/summary/kagent-turns-x86.json, capture/lab/V-validation/10-preview-feature/10-preview.tsv, capture/lab/V-validation/10-preview-feature/tmpl-gep.yaml, capture/lab/V-validation/11-process-exit-long-watch/10-watch.tsv, capture/lab/V-validation/11-process-exit-long-watch/11-workers-end.txt, capture/lab/V-validation/12-suspend-during-request/10-inflight.tsv, capture/lab/V-validation/09-actor-jwt/16-jwks-key-ids.json, capture/lab/V-validation/03-parallel-resume/24-summary.tsv., capture/lab/summary/remote-store-x86.json, capture/lab/summary/remote-postgres-x86.json