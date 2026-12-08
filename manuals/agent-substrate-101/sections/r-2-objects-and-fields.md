# Objetos y campos

> Tres kinds son objetos Kubernetes que describen la capacidad de worker, y cada otro objeto de Substrate es un registro que solo la API de Substrate devuelve.

Los nombres de campo aparecen aquí como los imprime `kubectl ate -o yaml`, en camel case. El archivo proto tiene los mismos nombres en snake case. Un campo marcado preview es rechazado a menos que una característica preview esté encendida, como describe [la referencia de flags](#s-ref-flags-and-gates).

## Kubernetes kinds, grupo ate.dev/v1

Tú administras estos tres con `kubectl apply`.

### WorkerPool (namespaced)

| Campo | Significado |
|---|---|
| `spec.replicas` | el número de pods worker. Fijo hasta que algo lo cambie. |
| `spec.workerImage` | la imagen del worker, que decide el sandbox runtime que inicia el pod |
| `spec.sandboxClasses[].name` | `gvisor` o `microvm` |
| `spec.sandboxClasses[].configRef.name` | un SandboxConfig para esa class. Sin él aplica el valor por defecto de la class. |
| `metadata.labels` | los labels del objeto WorkerPool. Un template selecciona un pool por estos, y cada worker del pool los reporta. |
| `spec.template.labels` | labels agregados al Deployment worker y a sus pods. Ningún selector de Substrate los lee. |
| `spec.template.resources` | requests y limits del contenedor worker. Los limits se vuelven la capacidad que reporta el worker. |
| `spec.template.nodeSelector`, `tolerations`, `nodeAffinity`, `priorityClassName`, `annotations`, `serviceAccountName` | pasados a los pods worker |
| `status.replicas`, `status.readyReplicas` | pods observados |
| `status.sandboxClasses[].conditions` | una condición `Resolved` por cada class, con una razón como `SandboxConfigNotFound` |

```listing
title: el WorkerPool del experimento de resume
source: capture/lab/C-resume-vs-size/pool.yaml
lang: yaml
note: El documento WorkerPool. El documento Namespace antes de él está recortado.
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

Un contenedor worker sin limits reporta el nodo completo como su capacidad. [La sección 4.1](#s-workerpool) muestra ese caso.

### SandboxConfig (cluster)

| Campo | Significado |
|---|---|
| `spec.sandboxClass` | `gvisor` o `microvm` |
| `spec.defaultVersion` | la versión en la que inician los actores nuevos |
| `spec.versions[].name` | un nombre de versión |
| `spec.versions[].state` | `Enabled` o `Disabled` |
| `spec.versions[].assets` | por cada arquitectura, los archivos del runtime con un `url` y un `sha256` |

La anotación `sandboxconfig.ate.dev/is-class-default` marca la configuración por defecto de una class.

### CSIDriverConfig (cluster, usado por una característica preview)

| Campo | Significado |
|---|---|
| `spec.driverName` | el driver CSI |
| `spec.controllerEndpoint` | la dirección del controller CSI |
| `spec.nodeSocketOverride` | otra ruta para el socket del nodo |
| `spec.tls.enabled`, `spec.tls.usePodIdentity`, `spec.tls.serverName` | TLS para la conexión del controller |

## Metadata de cada objeto de API

| Campo | Significado |
|---|---|
| `metadata.atespace` | el atespace. Vacío para un worker, para un atespace, y para una política de acceso. La petición de una política de acceso nombra su atespace en un campo aparte. |
| `metadata.name` | el nombre, único en su atespace |
| `metadata.uid` | asignado por el servidor. Un objeto nuevo con un nombre viejo recibe un uid nuevo. |
| `metadata.version` | crece con cada escritura. Una actualización debe nombrar el valor actual. |
| `metadata.createTime`, `updateTime`, `deleteTime` | timestamps |

## Actor

| Campo | Significado |
|---|---|
| `actorTemplate.atespace`, `actorTemplate.name` | el template del actor |
| `sourceTag` | el tag desde el que inició el actor, si hay alguno |
| `workerSelector.matchLabels` | angosta el selector del template. Un pool debe coincidir con ambos selectors (AND lógico). Un cambio toma efecto en el siguiente resume. |
| `status.state` | uno de siete estados, como lista [la referencia de estados](#s-ref-states) |
| `status.workerAssignment` | presente mientras un worker sostiene al actor: `workerPod`, `workerPool`, `workerNamespace`, `workerPodIps`, `nodeName`, `workerEpoch`, `sandboxRuntime` |
| `status.assignedNode` | el nodo del worker mientras el actor corre, o el del snapshot local después de un suspend. Se queda hasta el detach (30 minutos por defecto, `--snapshot-detach-delay`) o un revert. |
| `status.snapshots[]` | los snapshots del actor, descritos abajo |
| `status.lastAssignedGeneration` | la última generación que asignó un suspend. Un revert no la baja, así que puede ser más alta que la generación del snapshot más nuevo conservado. |
| `status.crash.message`, `status.crash.crashTime` | fijados cuando el actor entra en `ACTOR_STATE_CRASHED`, y limpiados por un revert |
| `status.externalVolumes` | preview: los CSI volumes del actor |

### Una entrada de status.snapshots

| Campo | Significado |
|---|---|
| `uuid` | la última parte de la dirección del snapshot |
| `generation` | un contador. Cada suspend suma uno. |
| `owner` | `SNAPSHOT_OWNER_ACTOR`, o `SNAPSHOT_OWNER_TAG` para un snapshot golden o con tag que el actor toma prestado |
| `fidelity` | `SNAPSHOT_FIDELITY_VOLUMES`, `SNAPSHOT_FIDELITY_ROOTFS`, o `SNAPSHOT_FIDELITY_MEMORY` |
| `locality` | el nodo que tiene una copia local. Ausente después de que se remueve la copia del nodo. |
| `durableSnapshot.state` | `SNAPSHOT_STORAGE_STATE_PENDING` hasta que termina la subida, luego `SNAPSHOT_STORAGE_STATE_COMPLETED` |
| `durableSnapshot.object.snapshotUri` | la dirección en el bucket |
| `sandboxRuntime` | los atributos de class y versión: `architecture`, `cpu_features`, `sandbox_bundle_hash` |
| `actorTemplateUid` | el template bajo el que se tomó el snapshot |

Después de un suspend asíncrono un actor tiene dos entradas: la vieja completada y la nueva pendiente. [La sección 3.4](#s-snapshot-fidelity-and-where-a-snapshot-lives) las sigue.

## ActorTemplate

| Campo | Significado |
|---|---|
| `workerSelector.matchLabels` | selecciona worker pools por los `metadata.labels` del objeto WorkerPool, en cualquier namespace |
| `containers[]` | `name`, `image`, `command`, `args`, `env`, `volumeMounts`, `securityContext.capabilities`, `resources` |
| `containers[].wakeupProbe` | `httpGet.path`, `httpGet.port`, `timeoutSeconds`. El resume espera uno exitoso. |
| `volumes[]` | un `name` y una fuente: `durableDir`, `image.reference`, `systemInfo`, o `external` (preview) |
| `volumes[].systemInfo` | una fuente: `actorMetadata.items[]` o `trustBundle`. Un item tiene un `path` y un `field`: `ACTOR_METADATA_FIELD_NAME`, `ACTOR_METADATA_FIELD_ATESPACE`, o `ACTOR_METADATA_FIELD_UID`. |
| `resources.limits.cpuMillicores`, `resources.limits.memoryBytes` | obligatorios. El worker reserva ambos mientras el actor corre. |
| `snapshotConfig.preferredFidelity` | la fidelidad más alta de un suspend. Un snapshot puede tener menos, así que lee la fidelidad del snapshot mismo. |
| `snapshotConfig.goldenSnapshotConfig.mode` | `GOLDEN_SNAPSHOT_MODE_ENABLED` o `GOLDEN_SNAPSHOT_MODE_DISABLED` |
| `snapshotConfig.storageLocation` | preview: una ubicación de snapshots para este template |
| `goldenEgressPolicy.rules` | preview: reglas de egress solo para el golden actor |
| `status.goldenSnapshotStatus` | `goldenTag`, `snapshotTime`, `errorMessage` |

```listing
title: el template del actor ballast de 50 MiB
source: capture/lab/C-resume-vs-size/tmpl-50.yaml
lang: yaml
note: El archivo completo.
---
metadata:
  atespace: lab-c
  name: ballast-50
workerSelector:
  matchLabels:
    workload: ballast
containers:
- name: ballast
  image: localhost:5001/ballast@sha256:93dba82ad560e7fc4ccb2a33a63d64713b519a7895ba3fd98130ce789eab7fd3
  command:
  - /ballast
  - --mb=50
  wakeupProbe:
    httpGet:
      path: /readyz
      port: 80
resources:
  limits:
    cpuMillicores: 1000
    memoryBytes: 320864256
snapshotConfig:
  preferredFidelity: SNAPSHOT_FIDELITY_MEMORY
```

## EgressPolicy

Una política pertenece a un actor. Tiene `metadata` y `rules[]`. Cada regla tiene exactamente una de tres formas.

| Forma de regla | Campos | Significado |
|---|---|---|
| `http` | `hostnames`, `ports`, `effects` | HTTP plano a los hosts nombrados. El puerto es 80 por defecto. |
| `https` | `hostnames`, `ports`, `effects` | TLS que el gateway intercepta, así que puede leer y cambiar la petición |
| `tlsPassthrough` | `hostnames`, `ports` | TLS que el gateway reenvía sin leer. `ports` es obligatorio. |

`ports` es `all` o una lista en `numbers`. `effects.replaceHeaders[]` tiene `header`, `prefix`, y una fuente: `credentialUri` para un secret guardado, o `actorJwt` con `audiences` y `expirationSeconds`. [La sección 6.5](#s-credential-injection) muestra ambas fuentes.

## Tag, Atespace, Worker, AccessPolicy

| Objeto | Campos | Significado |
|---|---|---|
| Tag | `sourceActor`, `scope`, `status.snapshot` | una copia con nombre de un snapshot. `scope` es `TAG_SCOPE_ATESPACE` o `TAG_SCOPE_PUBLISHED`. |
| Atespace | `metadata.name` | un nombre que agrupa actores, templates, tags, y una política de acceso |
| Worker | `workerNamespace`, `workerPool`, `workerPod`, `workerPodUid`, `nodeName`, `labels` | un pod worker registrado. Su nombre es opaco, así que lee el pod desde `workerPod` y `workerPodUid`. `labels` es una copia de los `metadata.labels` de su WorkerPool. |
| Worker | `status.ips` | las direcciones IP del pod worker, como máximo una por cada familia IP |
| Worker | `status.issuedEpoch`, `status.registeredEpoch`, `status.observedEpoch` | los contadores de epoch del proceso worker. Una subida de `registeredEpoch` significa que un proceso anterior salió, y el servidor entonces marca crashed a sus actores. |
| Worker | `status.state` | `WORKER_STATE_ACTIVE`, `WORKER_STATE_DRAINING`, o `WORKER_STATE_UNAVAILABLE` |
| Worker | `status.capacity`, `status.allocated` | `cpuMillicores`, `memoryBytes`, y `actors`, como los imprime `kubectl ate get worker` |
| Worker | `status.sandboxClasses[]` | las classes y versiones de runtime que el worker ejecuta y restaura |
| AccessPolicy | `bindings[].role`, `bindings[].members` | grants de un rol a identidades, para un atespace o para toda la instalación |

Sources: api/infra/k8s/ate/v1/workerpool_types.go, sandboxconfig_types.go and csidriverconfig_types.go, api/ateapi/v1/ateapi.proto (messages ResourceMetadata, Actor, ActorStatus, Snapshot, WorkerAssignment, ActorTemplate, Container, Volume, SnapshotConfig, EgressPolicy, EgressRule, CredentialHeader, Tag, Atespace, Worker, WorkerStatus, AccessPolicy, Binding) at v1.0.0; capture/lab/C-resume-vs-size/pool.yaml, capture/lab/C-resume-vs-size/tmpl-50.yaml, capture/lab/B-lifecycle/22-actor-after-async-suspend.yaml, capture/lab/B-lifecycle/23-actor-after-sync-suspend.yaml, capture/lab/B-lifecycle/25-actor-crashed.yaml, capture/lab/D-durability/46-after-reboot-followup.txt, capture/lab/F-egress/envoy/19b-second-run-passthrough-ports-required.txt.