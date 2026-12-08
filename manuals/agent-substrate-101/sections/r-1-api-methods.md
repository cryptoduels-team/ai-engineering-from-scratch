# Métodos de API

> La API de Substrate en v1.0.0 son dos servicios gRPC con 50 métodos, y cuatro servicios plugin que un tercero puede implementar.

`ate-api-server` sirve ambos servicios en un puerto, 443 en el Service llamado `api` en `ate-system`. El paquete proto es `substrate.ateapi.v1`, así que el nombre completo de un método es `/substrate.ateapi.v1.Control/GetActor`. El paquete Go es `go.ate.dev/substrate/api/ateapi/v1`. Un cliente se autentica como describe [la sección 5.1](#s-client-authentication), y cada método `Control` se comprueba contra las políticas de acceso de [la sección 5.2](#s-access-policies).

Las tablas dan cada método, qué hace en v1.0.0, y el comando `kubectl ate` que lo llama. Un guion significa que el CLI no tiene comando para él. Nuestros runs llamaron cada método de actor, los métodos de política de egress, y los métodos create, get, y list para templates, atespaces, y workers. `UpdateActor` corrió en el movimiento de template de [la sección 3.1](#s-actortemplate-and-the-golden-snapshot). Nuestros runs también crearon, reemplazaron, y borraron una política de acceso de atespace y leyeron la global, en [la sección 5.2](#s-access-policies).

Nuestros runs crearon tres tags, iniciaron tres actores desde ellos, y borraron tags, en [la sección 3.4](#s-snapshot-fidelity-and-where-a-snapshot-lives). No cambiaron el scope de un tag.

## Control: actores

| Método | Qué hace | `kubectl ate` |
|---|---|---|
| `CreateActor` | Crea un actor desde un template o un tag. El actor nuevo está en `ACTOR_STATE_SUSPENDED`. | `create actor` |
| `GetActor` | Devuelve un actor con su estado y sus snapshots. | `get actor <name>` |
| `ListActors` | Lista actores en un atespace o en todos. | `get actor` |
| `UpdateActor` | Cambia el template o el worker selector de un actor. Necesita el `uid` y la `version`. | `update actor` |
| `SuspendActor` | Hace checkpoint de un actor en ejecución a un snapshot nuevo. Un actor suspendido se devuelve sin cambios. `options.mode` es asíncrono por defecto. | `suspend actor` |
| `ResumeActor` | Restaura a un actor suspendido desde su último snapshot. Un actor en ejecución se devuelve sin cambios, con `resumed=false`. El router lo llama por cada petición y depende de esa respuesta. | `resume actor` |
| `RevertActor` | Devuelve a un actor a `ACTOR_STATE_SUSPENDED` en su snapshot durable. Acepta un actor crashed, un actor en ejecución, y un actor suspendido con un snapshot node-local. También acepta un actor ya en `ACTOR_STATE_REVERTING`, para un reintento. En nuestro run ese reintento funcionó solo después de que el nodo del actor regresó. Un revert llama a `atelet` en el nodo al que el actor está asignado. Continúa sin `atelet` solo para un actor suspendido cuyo último snapshot ya es durable {{code}}. | `revert actor` |
| `DeleteActor` | Detiene el workload, libera el worker, y remueve el registro. Acepta cualquier estado. | `delete actor` |
| `MintActorJwt` | Emite un token que declara la identidad de un actor. Solo el egress gateway tiene permitido llamarlo. | - |

## Control: políticas de egress

Una política de egress es un objeto bajo un actor. [La sección 6.2](#s-egresspolicy-and-default-deny) explica sus reglas.

| Método | Qué hace | `kubectl ate` |
|---|---|---|
| `CreateActorEgressPolicy` | Crea la política de un actor. | `create egress-policy <actor> -f` |
| `GetActorEgressPolicy` | Devuelve la política. | `get egress-policy <actor>` |
| `UpdateActorEgressPolicy` | Reemplaza la política. Necesita `metadata.uid` y `metadata.version`. | `update egress-policy <actor> -f` |
| `DeleteActorEgressPolicy` | Borra la política. El actor regresa a default deny. | `delete egress-policy <actor>` |

## Control: templates, tags, y atespaces

| Método | Qué hace | `kubectl ate` |
|---|---|---|
| `CreateActorTemplate` | Crea un template. Un reconciler luego construye su golden snapshot. | `create actor-template -f` |
| `GetActorTemplate` | Devuelve un template con el estado de su golden snapshot. | `get actor-template <name>` |
| `ListActorTemplates` | Lista templates. | `get actor-template` |
| `DeleteActorTemplate` | Borra un template, su golden actor, y su golden tag. | `delete actor-template` |
| `CreateTag` | Da un nombre a una copia del snapshot durable de un actor suspendido. Sube el snapshot primero si no está subido. | `create tag --actor` |
| `GetTag` | Devuelve un tag. | `get tag <name>` |
| `ListTags` | Lista tags. | `get tag` |
| `UpdateTag` | Cambia el scope de un tag entre `atespace` y `published`. | `update tag --scope` |
| `DeleteTag` | Borra un tag y su snapshot. Los actores que aún inicien desde el tag no pueden restaurar después. Acepta el golden tag de un template, y `create actor` para ese template falla entonces con `Tag not found`. | `delete tag` |
| `CreateAtespace` | Crea un atespace. | `create atespace` |
| `GetAtespace` | Devuelve un atespace. | `get atespace <name>` |
| `ListAtespaces` | Lista atespaces. | `get atespace` |
| `DeleteAtespace` | Borra un atespace vacío. Falla mientras quede un actor o un tag. | `delete atespace` |

## Control: workers

`ate-controller` y `atelet` llaman la mayoría de estos. Un operador lee workers y rara vez los escribe.

| Método | Qué hace | `kubectl ate` |
|---|---|---|
| `ListWorkers` | Lista workers con capacidad y recursos reservados. | `get worker`, `top worker` |
| `GetWorker` | Devuelve un worker. | `get worker <name>` |
| `ListWorkerActorAssignments` | Lista los actores en un worker. | - |
| `CreateWorker` | Registra un worker cuando su pod tiene una dirección. El worker inicia como no disponible. | - |
| `UpdateWorker` | Actualiza el estado del pool que el controller observó. | - |
| `DeleteWorker` | Remueve un registro de worker. | - |
| `DrainWorker` | Marca un worker como terminating. El scheduler no coloca ningún actor nuevo en él. De una sola vía. | - |
| `MarkWorkerAvailable` | Mueve un worker no disponible a active. | - |
| `MarkWorkerUnavailable` | Mueve un worker active a unavailable, por ejemplo mientras su pod no está listo. | - |

## Control: políticas de acceso

| Método | Qué hace | `kubectl ate` |
|---|---|---|
| `GetGlobalAccessPolicy` | Devuelve la única política para toda la instalación. | `get access-policy --global` |
| `CreateGlobalAccessPolicy` | Crea la política. Los owners nombrados en la instalación siempre pueden hacer esto. | `create access-policy --global -f` |
| `UpdateGlobalAccessPolicy` | Reemplaza la política. Los bindings vacíos remueven cada grant excepto los de los owners de la instalación. | `update access-policy --global -f` |
| `GetAtespaceAccessPolicy` | Devuelve la política de un atespace. | `get access-policy -a` |
| `CreateAtespaceAccessPolicy` | Crea la política. | `create access-policy -a -f` |
| `UpdateAtespaceAccessPolicy` | Reemplaza la política. | `update access-policy -a -f` |
| `DeleteAtespaceAccessPolicy` | Borra la política. | `delete access-policy -a` |

La política global no tiene método de borrado.

## WorkerService: solo para atelet

`atelet` en cada nodo llama estos ocho métodos. Un cliente tuyo nunca lo hace. Explican líneas de log y estados que ves.

| Método | Qué hace |
|---|---|
| `AcquireWorkerEpoch` | Da un número de epoch nuevo a un proceso worker cuando inicia. |
| `RegisterWorker` | Registra que el proceso worker corre bajo ese epoch. Los actores de un epoch anterior se convierten en crashed. |
| `SetWorkerSandboxRuntimes` | Reporta qué sandbox classes y versiones puede ejecutar y restaurar el worker. |
| `MintWorkerActorCertificate` | Emite un certificado para un worker que actúa por un actor. Su ruta SPIFFE empieza con `worker-for-actor`, así que no es una identidad del actor mismo. |
| `MintWorkerActorJwt` | Emite un token para un worker que actúa por un actor. Su subject es `worker-for-actor/<atespace>/<name>`, y habla por el worker. |
| `RequestActorSuspend` | Pide al control plane suspender un actor en nombre del worker. `atelet` reenvía la llamada desde una biblioteca del lado del worker, y ningún binario en v1.0.0 importa esa biblioteca. Así que nada la dispara. |
| `ReportActorSnapshotState` | Reporta que un snapshot pendiente llegó al bucket, o que el actor salió del nodo. |
| `ReportActorCrashed` | Reporta que una sandbox murió. El actor se mueve de running a crashed. |

## Servicios plugin

Substrate llama estos servicios sobre gRPC. El repositorio incluye una implementación de cada uno, y otra parte puede suministrar la suya.

| Servicio | Métodos | Quién lo llama | Propósito |
|---|---|---|---|
| `NodeProvider` | `FetchSnapshot`, `UploadSnapshot` | `atelet` | mueve archivos de snapshots entre un nodo y el bucket |
| `ControlProvider` | `CleanupSnapshot`, `CopySnapshot` | `ate-api-server` | borra un snapshot, y copia uno para un tag |
| `AssetProvider` | `FetchAsset` | `atelet` | descarga archivos del runtime de sandbox |
| `CredentialProvider` | `FetchSecret` | el egress gateway | devuelve el secret que reemplaza un header, como muestra [la sección 6.5](#s-credential-injection) |

## Convenciones que comparte cada método

- **Nombres:** un objeto se dirige por un atespace y un nombre. Workers y atespaces tienen solo un nombre.
- **Precondiciones:** cada objeto tiene `metadata.uid` y `metadata.version`. Una actualización o un delete con guarda que nombra una versión vieja falla con `ABORTED`.
- **Estado equivocado:** una llamada de lifecycle desde un estado que no acepta falla con `FAILED_PRECONDITION`. Un resume de un actor crashed es el caso que registramos.
- **Listas:** los métodos de lista toman `page_size` y `page_token`.
- **Deadline:** el servidor termina cualquier llamada después de 10 minutos.
- **Campos preview:** un campo detrás de una característica preview es rechazado a menos que el servidor la habilite y el cliente envíe el header `Ate-Preview-Allowed: true`.

Sources: capture/lab/P-node-loss/86-tags.txt, capture/lab/P-node-loss/74-second-revert.tsv, capture/lab/P-node-loss/96-golden-tag-deleted.txt, api/ateapi/v1/ateapi.proto (services Control and WorkerService, and the request messages), api/objectstore/v1/objectstore.proto, api/credprovider/v1/credprovider.proto, cmd/ateapi/main.go (the port and the deadline), cmd/kubectl-ate/internal/cmd/ (the command for each method) and docs/dev/preview-gates.md at v1.0.0; capture/lab/B-lifecycle/20-trace-ops.tsv, capture/lab/F-egress/envoy/20-results.txt, capture/lab/A-quickstart/60-state.log, capture/lab/K-kagent/session1/ (the methods that our runs called).