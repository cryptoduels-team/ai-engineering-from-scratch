# Lo que creó la instalación

> La instalación del sistema creó 15 pods en ejecución en tres namespaces y tres custom resources, y puso cada atespace, template, actor, y worker en Postgres, donde `kubectl` no puede verlos.

La instalación terminó sin errores, y `kubectl get pods -A` ahora imprime una página de nombres que no elegiste. Uno de ellos estará en un mensaje de error la próxima semana.

Quieres saber qué hace cada pod, cuáles tienen una segunda réplica, y dónde se guardan tus actores.

Al terminar esta sección puedes nombrar el trabajo de cada pod que creó la instalación. También puedes decir qué objetos viven en etcd y cuáles viven en Postgres, y qué pods corren como una sola réplica.

## Los pods

Este es el namespace `ate-system` después de nuestra instalación desde fuente. La instalación desde las imágenes de release creó los mismos pods.

```listing
title: los pods de ate-system
source: capture/lab/A-quickstart/60-state.log
lang: text
note: Doce líneas de kubectl get pods -A -o wide. Las columnas de IP y nodo de cada línea están recortadas.
---
NAMESPACE                          NAME                                         READY   STATUS      RESTARTS   AGE …
ate-system                         ate-api-server-696d95dd66-9q7f8              2/2     Running     0          117s …
ate-system                         ate-api-server-696d95dd66-t85dd              2/2     Running     0          117s …
ate-system                         ate-controller-7479ff54f-jrrtc               1/1     Running     0          114s …
ate-system                         ate-idp-server-7c46c85d94-66sf2              1/1     Running     0          116s …
ate-system                         ate-idp-server-7c46c85d94-cfbt4              1/1     Running     0          116s …
ate-system                         atelet-sqzvr                                 2/2     Running     0          113s …
ate-system                         atenet-egress-78f759fcb8-74d4m               3/3     Running     0          76s …
ate-system                         atenet-router-86454b57f5-7vtp5               2/2     Running     0          112s …
ate-system                         k8s-credential-provider-8df9859f8-jcfll      1/1     Running     0          89s …
ate-system                         postgres-0                                   2/2     Running     0          7m13s …
ate-system                         rustfs-54c86945fb-w9pnn                      1/1     Running     0          109s …
ate-system                         rustfs-bucket-init-bvq6z                     0/1     Completed   0          109s …
```

[La Figura 2.4](#fig-2-4) agrupa todos los pods por namespace y le da a cada uno el color de su rol.

```figure
id: fig-2-4
kind: layers
title: lo que creó la instalación en kind-control-plane
claim: La instalación puso el control plane, el dataplane, el agente de nodo, Postgres, y el object store en un namespace en un nodo.
caption: Cada caja es un workload de nuestra instalación. El azul es el control plane, el índigo el dataplane, el violeta workers y sandboxes, el turquesa estado durable, y el gris está fuera de Substrate. De capture/lab/A-quickstart/60-state.log.
```

Cada workload tiene un trabajo:

| Workload | Pods | Trabajo |
|---|---|---|
| `ate-api-server` | 2 | La API y el scheduler. Sirve a `kubectl ate` y al router, y guarda todo su estado en Postgres {{code}} |
| `ate-controller` | 1 | Convierte cada WorkerPool en un Deployment de pods worker, y registra cada pod worker con `ate-api-server` {{code}} |
| `ate-idp-server` | 2 | Publica las claves que verifican el JWT de un actor. [La sección 5.3](#s-actor-jwts) lo usa |
| `atelet` | 1 en cada nodo | El agente de nodo. Descarga imágenes, restaura y hace checkpoint de sandboxes, guarda snapshots en el nodo, y los sube {{code}} |
| `atenet-router` | 1 | Ingress. Verifica el certificado de cliente, le pregunta a `ate-api-server` dónde está el actor, y reenvía la petición |
| `atenet-egress` | 1 | Egress. Toda conexión saliente de cada actor pasa por él |
| `k8s-credential-provider` | 1 | Lee Secrets de Kubernetes para la inyección de credenciales |
| `postgres-0` | 1 | La base de datos de Substrate |
| `rustfs` | 1 | El object store para snapshots en kind. Una instalación en la nube usa un bucket |
| `rustfs-bucket-init` | un Job terminado | Creó el bucket `ate-snapshots` una vez |

Un pod más corre en su propio namespace. `podcertificate-controller` firma los certificados que los pods usan para probar quiénes son. Necesita las tres features de preview de Kubernetes que el script del cluster activó {{code}}.

## Qué tiene una réplica

Cuenta los pods en el listado. `ate-api-server` y `ate-idp-server` tienen dos. Todo lo demás tiene uno.

```figure
id: fig-2-4b
kind: layers
title: los pods de ate-system, un objeto por cada pod
claim: En ate-system solo ate-api-server y ate-idp-server ejecutan dos pods, y todo el resto, el router y Postgres entre ellos, ejecuta uno.
caption: Cada objeto es un pod de nuestra instalación, en el tile de su namespace y la losa de su nodo. Una torre es un servidor, y una unidad baja con puertos es un gateway. El cilindro es Postgres, el bucket es el object store, y el contorno punteado es el Job terminado. Una marca nombra el proyecto del que viene un programa. De capture/lab/A-quickstart/60-state.log.
```

Eso importa para tres de ellos. Cada petición a cada actor pasa por `atenet-router`, y `ate-api-server` lee Postgres por cada una. [La sección 1.2](#s-one-request-from-client-to-actor) muestra el camino. Así que un pod router y un pod Postgres están delante de todos tus actores. El Postgres incluido no tiene una segunda réplica ni failover {{code}}.

Para un cluster kind en tu máquina, eso está bien. Para cualquier cosa de la que dependa gente, lee [la sección 8.1](#s-postgres-and-the-object-store) antes de seguir. Cubre una base de datos externa y lo que una caída de Postgres le hace a las peticiones.

## Tres custom resources

La instalación agregó tres custom resources a Kubernetes:

```listing
title: los custom resources de Agent Substrate
source: capture/lab/A-quickstart/60-state.log
lang: text
---
NAME                       SCOPE        VERSIONS      CREATED AT
csidriverconfigs.ate.dev   Cluster      v1(storage)   2026-11-12T10:05:33Z
sandboxconfigs.ate.dev     Cluster      v1(storage)   2026-11-12T10:05:33Z
workerpools.ate.dev        Namespaced   v1(storage)   2026-11-12T10:05:33Z
```

**WorkerPool:** un objeto namespaced que pide una cantidad de pods worker de una clase de sandbox. Es el único objeto de Substrate que manejas con `kubectl` normal en el día a día. [La sección 4.1](#s-workerpool) lo cubre.

`SandboxConfig` describe una clase de sandbox para todo el cluster. La instalación creó dos de ellos: `gvisor-default` y `microvm` {{docs}}. `CSIDriverConfig` pertenece a una feature de preview para volúmenes. Un run con él está planeado para la próxima edición.

Todo lo demás es una fila en Postgres: atespaces, templates, actores, tags, workers, políticas de egress, y políticas de acceso. Así que `kubectl get` no los lista, un backup de etcd no los sostiene, y ninguna regla de RBAC de Kubernetes los nombra. Para respaldar tus actores, respalda Postgres y el object store. Un snapshot de un suspend por defecto llega al object store unos 5 minutos después, así que un backup anterior no lo sostiene. [La sección 3.4](#s-snapshot-fidelity-and-where-a-snapshot-lives) tiene los timers. [La sección 3.6](#s-atespaces) y [la sección 5.2](#s-access-policies) cubren nombres y acceso.

## El namespace del demo

`deploy demo counter` creó el namespace `ate-demo-counter` con un WorkerPool llamado `counter`. `ate-controller` lo convirtió en tres pods worker. Cada pod ejecuta la imagen `ateworker-gvisor`, que sostiene el sandbox de gVisor.

El demo también creó dos cosas que `kubectl` no puede mostrar: el atespace `ate-demo-counter` y el template `counter`. Léelas con el plugin:

```bash
kubectl get workerpools -A
kubectl ate get atespaces
kubectl ate get actor-templates -a ate-demo-counter
```

El atespace y el namespace de Kubernetes tienen el mismo nombre aquí. Son dos objetos. Un atespace es un nombre de Substrate, y nada lo ata a un namespace.

Un pod worker no es un pod ordinario. Corre como root con las capacidades `SYS_ADMIN` y `NET_ADMIN`, porque inicia sandboxes {{docs}}. Pon los WorkerPools en nodos que confíes para eso. [La sección 4.2](#s-sandbox-classes) cubre las clases de sandbox.

## El namespace de telemetría

El perfil de kind también instala `otel-system` con tres pods: un collector de OpenTelemetry, Prometheus, y Jaeger {{docs}}. No forman parte de Substrate. Reciben sus métricas y trazas.

Son útiles desde el día uno. Agrega `--trace` a cualquier comando `kubectl ate`, reenvía el puerto de Jaeger, y abre la traza:

```bash
kubectl port-forward -n otel-system svc/jaeger 16686:16686 &
kubectl ate get actor my-counter-1 -a ate-demo-counter --trace
```

## Cuánto cuesta en una máquina

**Medimos** el tamaño de la instalación desde imágenes de release una vez en un guest de servidor x86 con 16 vCPU y 23 GB. Docker tenía 2.1 GB de imágenes y 4.8 GB de volúmenes. El guest usó 13 GB de disco en total, con el sistema operativo y las cachés de Go.

**Medimos** la memoria una vez en un laptop Apple silicon bajo Docker Desktop. El nodo kind tenía 2.7 GiB justo después de la instalación, sin ningún actor.

La instalación también dejó dos cosas fuera del cluster. La primera es un segundo contenedor, el registry local:

```listing
title: los contenedores en el host
source: capture/lab/A-quickstart/60-state.log
lang: text
---
kind-control-plane kindest/node:v1.37.0
kind-registry registry:3
```

La segunda es un archivo. `ate-setup` registra los ajustes de cada instalación en el directorio de caché de tu usuario, un archivo por cada contexto de kubeconfig. Eso es `~/.cache/ate-setup/installs/` en Linux y `~/Library/Caches/ate-setup/installs/` en macOS, y la flag `--record-dir` nombra otro lugar {{code}}. Conserva ese archivo. Te dirá después con qué flags se instaló el cluster en ejecución.

```takeaways
- Usa kubectl para WorkerPools y kubectl ate para todo lo demás.
- Respalda Postgres y el object store, porque un backup de Kubernetes no sostiene tus actores.
- Trata a atenet-router y postgres-0 como puntos únicos de fallo en la instalación por defecto.
- Ejecuta pods worker solo en nodos que confíes con root y SYS_ADMIN.
- Conserva el archivo de ajustes que ate-setup escribió para tu cluster.
```

Sources: capture/lab/summary/install-steps.json, capture/lab/A-quickstart/60-state.log, capture/lab/A-quickstart/22-deploy-ate-system-retry.log, capture/lab/A-quickstart/30-deploy-counter.log, capture/lab/G-dataplane/00-install/60-state.log, capture/lab/G-dataplane/00-install/20-deploy-ate-system-prebuilt.log, capture/lab/G-dataplane/envoy/15-all-images.tsv, capture/lab/M-mac-arm64/60-state.log, capture/lab/B-lifecycle/13-workers.txt; manifests/ate-install, cmd/atecontroller, cmd/atelet, cmd/ateapi, docs/concepts/architecture.md, docs/reference/api-guide.md, docs/reference/kubectl-ate.md, and hack/create-kind-cluster.sh at v1.0.0.