# Substrate en GKE

> Agent Substrate on GKE es un instalador y su documentación para un sistema que operas en tu propio cluster GKE Standard, y Google no ejecuta su control plane.

Tu equipo ejecuta GKE, y lees que Agent Substrate está disponible de forma general ahí. Abres la página del cluster y buscas una casilla. No encuentras ninguna, y `gcloud` no tiene comando para ello.

Al terminar esta sección puedes decir qué crea el instalador de GKE y qué te deja operar a ti. También puedes comprobar un cluster contra los requisitos y encontrar la cuota que limita tu tasa de resume.

Esta edición no ejecuta Substrate en GKE. Esta sección viene de la documentación de Google y del código del instalador, leídos el 2026-11-12. Lo dice donde importa.

Una ejecución medida en GKE es el primer artículo planeado para la próxima edición. Está listado en [Lo que viene en la próxima edición](#s-next-edition).

## Qué significa "en GKE"

Agent Substrate on GKE es software de código abierto que despliegas en tu propio cluster GKE Standard {{docs}}. Google te da un instalador, la documentación, y dashboards. Google no opera el control plane ni la base de datos. Ambos corren como pods en tu cluster, y tu equipo está de guardia por ellos.

| Google te da | Tú operas |
|---|---|
| el instalador, en el repositorio `ai-on-gke/substrate-gke` | `ate-api-server`, `ate-controller`, y `ate-idp-server` |
| la documentación y la guía de dimensionamiento | la instancia de PostgreSQL y su disco |
| dashboards de Cloud Monitoring | el dataplane y `atelet` en cada nodo |
| el control plane de Kubernetes del cluster GKE | suspend, scaling, upgrades, y cada WorkerPool |

El producto no tiene cargo extra. Pagas el precio normal de GKE por el cluster, los discos, los buckets, y el repositorio de imágenes que crea el instalador {{docs}}.

Así que afirmar que Substrate es una capacidad gestionada de Google Cloud va más allá de la documentación. Los modos de fallo del control plane en [Cuándo una dependencia está caída](#s-when-a-dependency-is-down) también son tuyos en GKE.

## Qué crea el instalador

El instalador es un programa interactivo que corre en tu máquina. Necesita `git`, Go, `make`, `kubectl`, el CLI de `gcloud`, y `gke-gcloud-auth-plugin`. También necesita Docker con el plugin buildx, porque construye las imágenes de Substrate desde el código y las sube a tu proyecto. No puede correr en Cloud Shell, porque el disco ahí es demasiado pequeño {{docs}}.

```figure
id: fig-7-3
kind: tree
title: qué crea el instalador de GKE
claim: El instalador crea recursos cloud en tu proyecto e instala en tu cluster el mismo control plane que ate-setup instala en kind.
caption: Lee de arriba abajo. La columna izquierda es lo que crea la herramienta setup-gcp. La columna derecha es lo que instala la herramienta ate-setup, y tú operas todo eso. De la documentación de Google Cloud para Agent Substrate on GKE y el repositorio del instalador en v1.0.0-gke.0.
```

El instalador pide la fuente de las imágenes, el proyecto, el cluster, un nombre de bucket, y los clientes de ingress. Después ejecuta dos herramientas. La herramienta `setup-gcp` crea los recursos cloud. La herramienta `ate-setup` instala los componentes del cluster, y es la misma herramienta que [Instalación con ate-setup](#s-install-with-ate-setup) usa en kind.

Cuatro detalles de la instalación te costarán tiempo si los pasas por alto.

- **Pasa una versión explícita.** Una página de la documentación dice que el instalador construye la última versión, y un párrafo posterior dice v1.0.0. Escribe el tag `v1.0.0`.
- **Nombra tus clientes de ingress.** El instalador pide los SPIFFE IDs de los clientes que pueden llamar al router. Los pasos de port-forward de la demo Counter no funcionan en un cluster así, porque tu laptop no es uno de esos clientes.
- **Espera una actualización del control plane en un cluster existente.** El instalador habilita las APIs `podcertificaterequests` y `clustertrustbundles`. La documentación da unos 10 minutos para esa actualización.
- **Borra tú el disco de la base de datos.** El comando de limpieza no remueve el disco de 500 GiB de PostgreSQL. Pagas por él hasta que lo borres.

## Requisitos

| Tema | Requisito |
|---|---|
| Modo de cluster | GKE Standard. Autopilot no está soportado. |
| Versión | Control plane y todos los node pools en 1.37 o posterior. El canal de release Extended no está soportado. |
| Características del cluster | Dataplane V2, Workload Identity Federation for GKE, y Managed OpenTelemetry. El instalador las activa en un cluster que él crea. Un cluster existente ya debe usar Dataplane V2. |
| Nodos worker | Solo x86, `c3-standard-4` o más grande. Los tipos de máquina E2 no están soportados. |
| GKE Sandbox | Debe estar apagado en los node pools que sostienen workers. |
| Clase microVM | Virtualización anidada, o un tipo de máquina x86 metal. Solo puedes fijar la virtualización anidada cuando creas el node pool. |
| Aceleradores | Sin GPU y sin TPU dentro de un actor. |
| Más de unas 800 sandboxes en un nodo | Sube los límites inotify y los límites de la tabla de vecinos del kernel. El instalador hace eso solo para clusters que él crea. |
| Tu cuenta | Siete roles de IAM, de Service Usage Admin a Monitoring Editor. |

Dos filas merecen un comentario. La regla de x86 viene de la documentación de GKE. Un post antiguo de Google nombra máquinas Arm, y ese texto no concuerda con la documentación, así que seguimos la documentación. En nuestra laptop Apple silicon las imágenes de release upstream corrieron en arm64, pero esa ejecución no dice nada sobre GKE.

La fila de GPU es un límite de Substrate, y GKE no puede removerlo. [Límites en v1.0.0](#s-limits-at-v1-0-0) tiene el detalle.

## Las cuotas y los límites que acotan tu escala

La documentación nombra estos números {{docs}}. La ejecución de GKE planeado los probará.

| Límite | Valor | Por qué te importa |
|---|---|---|
| Security Token Service, intercambio de tokens | 6,000 peticiones por minuto por proyecto, por defecto | Cada actor necesita un token para su snapshot. Planea 60 veces tus resumes pico por segundo. |
| Actores en un worker | 1,000 por defecto, el flag `--max-actors` | El número real es menor cuando la CPU o la memoria se llenan primero. |
| PostgreSQL | una instancia | Crece solo cuando le das a esa instancia una máquina más grande. |
| Disco de arranque de un nodo | 100 GiB, 3,600 IOPS, 290 MiB por segundo | Las copias de nodo de los snapshots usan este disco a menos que montes otro. |
| Retraso de subida de snapshot, copia de nodo | 5 minutos, 30 minutos | Los mismos valores por defecto que medimos en kind. |

La cuota de tokens es fácil de pasar por alto. Se comparte con cada otro workload del proyecto que usa Workload Identity Federation. Con 200 resumes por segundo necesitas 12,000 peticiones por minuto solo para Substrate, que es el doble del valor por defecto. Suma el pico de los otros workloads. Pide más cuota antes de la prueba de carga.

Un pool de workers microVM tiene un límite más. Un pod worker microVM solicita el recurso `ate.dev/kvm`, y el auto-provisionamiento de nodos no puede ver ese recurso en un pool con cero nodos. Un pool así no crece desde cero. La documentación da tres patrones que mantienen un nodo o un buffer listo.

La documentación de GKE también dice que Substrate no suspende por sí solo a un actor inactivo. Eso concuerda con nuestra ejecución en kind, donde un actor inactivo se quedó en `ACTOR_STATE_RUNNING` por 900 s.

## Las fechas

| Fecha | Evento |
|---|---|
| 2026-05-20 | Google anuncia Agent Substrate. |
| 2026-09-11 | GKE release note: disponible para evaluación y uso no de producción. Producción necesita una allowlist. |
| 2026-11-05 | Agent Substrate v1.0.0. |
| 2026-11-06 | El instalador de GKE tiene su único release, v1.0.0-gke.0. |
| 2026-11-09 | GKE release note: disponible de forma general para clusters GKE Standard en 1.37 o posterior. |

Un texto de septiembre 2026 que llama a Substrate on GKE una característica no de producción está desactualizado. Un post de Google con fecha 2026-11-05 dijo disponible de forma general cuatro días antes de que lo hiciera la release note. Usa la fecha de la release note.

## Lo que dicen nuestras ejecuciones sobre GKE, y lo que no

El control plane en GKE es el mismo software que ejecutamos en kind. Tres de nuestros resultados son propiedades de ese software, así que espéralos en GKE. Substrate no suspende a un actor inactivo. Un snapshot es durable solo después de la subida. PostgreSQL está en cada ruta de petición.

Nuestros tiempos no se transfieren. Nuestro object store estaba en el cluster, en el mismo disco que el nodo. Un bucket de Cloud Storage es remoto, así que un resume desde el object store en GKE necesita una medición propia. Ejecuta la prueba de resume de [SuspendActor y ResumeActor](#s-suspendactor-and-resumeactor) en tu cluster antes de prometer un número.

```takeaways
- Planea personal para el control plane y PostgreSQL, porque Google no los opera.
- Comprueba el cluster contra la tabla de requisitos antes de ejecutar el instalador.
- Escribe el tag v1.0.0 cuando el instalador pida una versión.
- Sube la cuota de intercambio de tokens a 60 veces tus resumes pico por segundo. Suma el uso de otros workloads.
- Borra tú el disco de PostgreSQL después de una limpieza.
- Mide el tiempo de resume en tu propio cluster, con tu propio bucket.
```

Sources: Google Cloud documentation, read 2026-11-12: "About Agent Substrate on GKE", "Install Agent Substrate on GKE", "Plan and design Agent Substrate on GKE", "Plan an architecture for AI agent workloads on GKE", and the GKE release notes of 2026-09-11 and 2026-11-09; the repository ai-on-gke/substrate-gke at v1.0.0-gke.0 (README and install.sh); Google Cloud blog posts of 2026-05-20, 2026-09-15 and 2026-11-05; Agent Substrate v1.0.0 release notes; capture/lab/B-lifecycle/10-trace.tsv, capture/lab/M-mac-arm64/80-local.tsv.