# Errores

> Cada texto de error que grabaron nuestras ejecuciones, en orden alfabético, con dónde aparece, qué significa, y la sección que lo explica.

Busca en esta página un fragmento del texto en tu log. Nombres como `lab-c/r1` son el atespace y el actor de nuestra ejecución, y tu texto tiene el tuyo propio. [La sección 8.3](#s-symptom-cause-fix) da el arreglo para cada uno, agrupado por síntoma. Todas las cadenas son de Agent Substrate v1.0.0, excepto la última tabla, que es de kagent v1.0.0. Una tabla lista textos que leímos en el código y no grabamos, y lo dice.

## De una petición a un actor

Los bodies en esta tabla son del dataplane Envoy, a menos que una fila nombre agentgateway. En agentgateway, lee el código de status y el header de respuesta `ate-error-reason`, como explica [la sección 8.3](#s-symptom-cause-fix).

| Texto | Código | Significado | Sección |
|---|---|---|---|
| `actor ate-demo-counter/does-not-exist not found` | 404, Envoy router | Ningún actor tiene ese nombre en ese atespace. | [6.1](#s-the-router-and-ingress) |
| `actor lab-c/b0-5 unavailable: no worker has room for the actor` | 503 después de 5.06 s | Ningún worker de un pool coincidente tenía CPU y memoria libres dentro del presupuesto de parking. | [4.4](#s-request-parking) |
| `actor lab-c/r1 unavailable: AssignWorker prerequisite not met for Actor: lab-c/r1 (got: ACTOR_STATE_CRASHED, want ACTOR_STATE_SUSPENDED)` | 503 en 0.07 s | El actor está crashed, y solo un actor suspendido puede restaurar. | [3.5](#s-crashed-and-revertactor) |
| `actor lab-e/e-run unavailable` | 503 después de 3 a 5 s | El router no recibió respuesta de `ate-api-server`. También vimos este texto mientras Postgres estaba caído, así que revisa ambos. | [8.2](#s-when-a-dependency-is-down) |
| `actor lab-n/q2 unavailable: AssignWorker prerequisite not met for Actor: lab-n/q2 (got: ACTOR_STATE_REVERTING, want ACTOR_STATE_SUSPENDED)` | 503 en 0.06 s | Un revert inició mientras el nodo del actor estaba caído, y no terminó. El estado se queda hasta que el nodo regresa. | [3.5](#s-crashed-and-revertactor), [8.2](#s-when-a-dependency-is-down) |
| `actor lab-n/d2 unavailable: AssignWorker prerequisite not met for Actor: lab-n/d2 (got: ACTOR_STATE_DELETING, want ACTOR_STATE_SUSPENDED)` | 503 en 0.07 s | Un delete inició mientras el nodo del actor estaba caído, y no terminó. El nombre queda bloqueado hasta que el nodo regresa. | [8.2](#s-when-a-dependency-is-down) |
| `actor lab-n/u1 unavailable` | 503 después de 5 a 8 s, después de uno o dos 504s en el timeout de cliente de 10 s | El actor está en `ACTOR_STATE_RESUMING` en un nodo que se detuvo. | [4.3](#s-placement) |
| `actor xa/x2 unavailable: no worker has room for the actor` | 503 después de 5.06 s | El `workerSelector` del template no coincidió con ningún WorkerPool. El texto es el mismo que para un pool lleno, y el template no tiene golden tag. | [3.6](#s-atespaces) |
| `error resuming actor lab-c/x1` | 500 en 0.08 s | El resume falló porque el snapshot node-local había desaparecido. El actor ahora está crashed. | [3.5](#s-crashed-and-revertactor) |
| `error resuming actor lab-c/r1` | 500 en 0.41 s | La petición llegó poco después de un reinicio de nodo, antes de que los workers se hubieran registrado. El actor ahora está crashed. | [8.2](#s-when-a-dependency-is-down) |
| `error resuming actor lab-e/e-run` | 500 después de una espera de hasta 9 s | `ate-api-server` no pudo leer Postgres. | [8.2](#s-when-a-dependency-is-down) |
| `ingress failed` | cualquier código de fallo en el router agentgateway: 404, 500, 503, y 504 en nuestras ejecuciones, y 401 y 403 en el código | El body de agentgateway para cada fallo de ingress excepto un pool lleno. No nombra la causa. Lo obtuvimos para un actor desconocido, para un header de routing faltante, y con Postgres o `ate-api-server` fuera. Lee el código de status y el header `ate-error-reason`. | [8.3](#s-symptom-cause-fix), [8.2](#s-when-a-dependency-is-down), [6.6](#s-the-dataplane-choice) |
| `method not allowed` | 405, router agentgateway, puerto 8444 | Un `POST` en el puerto que acepta solo `CONNECT`. | [6.1](#s-the-router-and-ingress) |
| `no worker has room for the actor`, sin texto delante | 503, router agentgateway, del código | El pool lleno en agentgateway. El body no tiene texto `actor ... unavailable:` delante. | [4.4](#s-request-parking) |
| `invalid actor reference` | 404, Envoy router | El header `ate-target-actor` no es `atespace/name`. | [6.1](#s-the-router-and-ingress) |
| `upstream connect error or disconnect/reset before headers. reset reason: connection termination` | 503 en unos 0.06 s | El proceso en la sandbox salió. El actor aún lee RUNNING, por 20 minutos en nuestra vigilancia más larga. | [8.3](#s-symptom-cause-fix), [3.5](#s-crashed-and-revertactor) |
| El mismo texto, tras un retraso más largo | 503 después de 0.50 a 5.07 s | El nodo de un actor en ejecución se detuvo. El actor aún lee RUNNING. Las 150 peticiones de nuestra sonda tenían este retraso. | [8.3](#s-symptom-cause-fix), [4.3](#s-placement) |
| El mismo texto, en una petición que estaba abierta | 503 después de 2.2 s | Un suspend detuvo al actor durante la petición. El actor lee SUSPENDED, y la siguiente petición lo restaura. | [3.3](#s-suspendactor-and-resumeactor) |
| código 000, sin body | timeout de cliente | La petición se colgó. En nuestras ejecuciones la causa fue Postgres, o el API server de Kubernetes para peticiones a través de `kubectl ate proxy`. | [8.2](#s-when-a-dependency-is-down) |

### Textos del código que nuestras ejecuciones no grabaron

Estos bodies están en el código del router del dataplane Envoy en v1.0.0. `X` es el atespace y el nombre del actor.

| Texto | Código | Significado | Sección |
|---|---|---|---|
| `actor "X" unavailable: router at capacity` | 503 | El parking del router estaba lleno, así que el router descartó la petición después de un intento de resume fallido. | [4.4](#s-request-parking) |
| `actor X unavailable: another operation is in progress for this actor` | 503 | Otro workflow sostenía el lease del actor por todo el presupuesto de parking. | [4.4](#s-request-parking), [8.1](#s-postgres-and-the-object-store) |
| `actor X authentication required` | 401 | `ate-api-server` no aceptó la identidad del router. | [5.2](#s-access-policies) |
| `actor X access denied` | 403 | `ate-api-server` rechazó la llamada de resume del router. | [5.2](#s-access-policies) |
| `actor X request timed out` | 504 | El resume no terminó antes de su deadline. | [8.2](#s-when-a-dependency-is-down) |
| `request for actor X canceled by client` | 408 | El cliente cerró la petición mientras el router esperaba. El cliente no ve esta respuesta, y el log del router sí. | [4.4](#s-request-parking) |

## De un handshake TLS con el router

| Texto | Dataplane | Significado | Sección |
|---|---|---|---|
| `tlsv13 alert certificate required` | agentgateway | El cliente no envió certificado. | [5.1](#s-client-authentication) |
| `certificate unknown` | Envoy | El certificado de cliente tiene una identidad que la allowlist no sostiene. | [5.1](#s-client-authentication) |
| `Connection reset by peer` | agentgateway | La misma causa que la fila de arriba. | [6.6](#s-the-dataplane-choice) |
| `SSL: no alternative certificate subject name matches target hostname 'atenet-router.ate-system.svc.cluster.local'` | ambos | El cliente usó el nombre largo del Service. El certificado del router es válido para `atenet-router.ate-system.svc`. | [6.1](#s-the-router-and-ingress) |

## Desde dentro de un actor, en la salida

| Texto | Dataplane | Significado | Sección |
|---|---|---|---|
| `actor egress policy denied` | agentgateway, HTTP 403 | Ninguna regla de la política de egress permite el destino. | [6.2](#s-egresspolicy-and-default-deny) |
| `egress denied` | Envoy, HTTP 403 | Ninguna regla de la política de egress permite el destino. | [6.2](#s-egresspolicy-and-default-deny) |
| `status: NXDOMAIN` | ambos | El relay DNS responde solo para nombres que una regla permite. | [6.3](#s-the-dns-relay) |
| `curl: (6) Could not resolve host: drip.egress-target.svc.cluster.local` | ambos | La misma causa, como la reporta `curl`. | [6.3](#s-the-dns-relay) |
| `upstream connection failed` | agentgateway, HTTP 503 | El host de una regla `https` tiene un certificado que el gateway no confía, como uno de una CA privada. El log del gateway tiene `invalid peer certificate: UnknownIssuer`. | [6.4](#s-tls-interception) |
| `upstream connect error or disconnect/reset before headers. reset reason: remote connection failure` | Envoy, HTTP 503 | La misma causa. El log del gateway tiene `CERTIFICATE_VERIFY_FAILED`. | [6.4](#s-tls-interception) |

## De kubectl ate y el instalador

| Texto | Significado | Sección |
|---|---|---|
| `actor "f-deny" in atespace "lab-f" has no egress policy` | `get egress-policy` sobre un actor que no tiene ninguna. El actor está en default deny. | [6.2](#s-egresspolicy-and-default-deny) |
| `egress_policy.rules[2].tls_passthrough.ports: Required value` | Una regla pass-through necesita `ports`. | [6.2](#s-egresspolicy-and-default-deny) |
| `Error: failed to connect to ate-api-server: no ready api pods in ate-system` | Ningún pod `ate-api-server` está listo. En una ejecución la causa fue Postgres. En otro fue un reinicio de nodo, antes de que `ate-api-server` estuviera listo. | [8.2](#s-when-a-dependency-is-down), [4.3](#s-placement) |
| `Error: failed to create actor: rpc error: code = AlreadyExists desc = Actor d2 already exists` | Un create con el nombre de un actor que un delete fallido dejó en `ACTOR_STATE_DELETING`. Su nodo estaba caído. | [8.2](#s-when-a-dependency-is-down) |
| `Error: failed to create actor: rpc error: code = FailedPrecondition desc = Tag not found` | `create actor --template` para un template cuyo golden tag fue borrado. `get actor-templates` aún lista el id del tag. | [3.4](#s-snapshot-fidelity-and-where-a-snapshot-lives) |
| `Error: failed to create tag: rpc error: code = Aborted desc = another operation is in progress for this actor` | `create tag` sobre un actor con un resume en progreso en un nodo que se había detenido. | [8.2](#s-when-a-dependency-is-down) |
| `Error: failed to create tag: rpc error: code = FailedPrecondition desc = Actor lab-n/t1 must be ACTOR_STATE_SUSPENDED to be tagged (got: ACTOR_STATE_RESUMING)` | `create tag` sobre un actor que no está suspendido. También lo vimos con `got: ACTOR_STATE_CRASHED`. | [3.4](#s-snapshot-fidelity-and-where-a-snapshot-lives), [8.2](#s-when-a-dependency-is-down) |
| `Error: failed to create actor template: rpc error: code = InvalidArgument desc = actor_template.golden_egress_policy: Forbidden` | El template tiene un campo preview, y falta el flag del servidor o el flag del cliente `--preview`. | [8.5](#s-limits-at-v1-0-0) |
| `Error: failed to list actors: rpc error: code = PermissionDenied desc = permission denied: principal "user:system%3Aserviceaccount%3Aate-users%3Aalice" lacks "can_list_actors" on "atespace:lab-v"` | El token es válido, y ninguna política de acceso permite la llamada. La misma sentencia nombra `can_create_actor`, `can_list_workers`, `can_list_atespaces`, o `can_create_access_policy` para otras llamadas. | [5.2](#s-access-policies) |
| `Error: failed to list actors: rpc error: code = Unauthenticated desc = invalid bearer token` | El archivo de token no tiene token válido para la audiencia `api.ate-system.svc`. | [5.1](#s-client-authentication) |
| `Error: failed to resume actor: rpc error: code = Unavailable desc = while calling atelet Restore` | Un resume en los primeros segundos después de que el control plane regresó de un reinicio de nodo. El worker no se había registrado de nuevo. | [4.3](#s-placement) |
| `Error: failed to resume actor: rpc error: code = Unavailable desc = worker b17a6492-9643-42f1-bfdb-8bb88ee46772 assigned to actor lab-c/w1 is unavailable` | Un resume unos segundos más tarde. El worker de antes del reinicio fue marcado unavailable. Obtuvimos el mismo texto desde `resume actor` para un actor en un nodo que se había detenido. | [4.3](#s-placement), [8.2](#s-when-a-dependency-is-down) |
| `Error: failed to revert actor: rpc error: code = Aborted desc = another operation is in progress for this actor` | Un revert mientras un resume estaba en progreso en un nodo que se había detenido. | [3.5](#s-crashed-and-revertactor) |
| `Error: failed to revert actor: rpc error: code = FailedPrecondition desc = Actor lab-n/p3 is not in a revertable state (got: ACTOR_STATE_RESUMING, want one of [ACTOR_STATE_RUNNING ACTOR_STATE_CRASHED]` | Un revert de un actor que se quedó en `ACTOR_STATE_RESUMING` en un nodo detenido. Nuestra traza cortó el final del texto. En el código el texto termina con `, or ACTOR_STATE_SUSPENDED with a node-local snapshot)`, que es el tercer estado que un revert acepta. | [3.5](#s-crashed-and-revertactor) |
| `Error: failed to revert actor: rpc error: code = Unavailable desc = while calling atelet Terminate` | Un revert de un actor cuyo nodo se había detenido. El actor se quedó en `ACTOR_STATE_REVERTING`, y cada revert posterior durante la caída falló con el mismo texto. Un revert más funcionó en 0.2 s después de que el nodo y su `atelet` regresaron. | [3.5](#s-crashed-and-revertactor), [8.2](#s-when-a-dependency-is-down) |
| `Error: failed to suspend actor: rpc error: code = FailedPrecondition desc = MarkSuspending prerequisite not met for Actor: lab-n/d2 (got: ACTOR_STATE_RESUMING, want ACTOR_STATE_RUNNING)` | Un suspend de un actor que no está en ejecución. El nuestro estaba en `ACTOR_STATE_RESUMING` en un nodo que se había detenido. | [8.2](#s-when-a-dependency-is-down) |
| `Error: failed to suspend actor: rpc error: code = Internal desc = internal server error: workflow failed at step CallAteletSuspend: actor lab-c/j1 crashed` | Un suspend encontró una sandbox muerta. El actor ahora está crashed. | [8.3](#s-symptom-cause-fix) |
| `Error: failed to update actor: rpc error: code = FailedPrecondition desc = actor must be ACTOR_STATE_SUSPENDED to change its actor template (got: ACTOR_STATE_RUNNING)` | `update actor --template` sobre un actor en ejecución. Suspendelo primero. | [3.1](#s-actortemplate-and-the-golden-snapshot) |
| `Error: manifest for actor "f-main" in atespace "lab-f" lacks the metadata.uid and metadata.version preconditions that "get egress-policy -o yaml" prints` | Una actualización debe nombrar la versión que reemplaza. | [6.2](#s-egresspolicy-and-default-deny) |
| `Error: rpc error: code = Unavailable desc = while calling atelet Terminate` | Un `delete actor` para un actor cuyo nodo se había detenido. El actor se quedó en `ACTOR_STATE_DELETING`. | [8.2](#s-when-a-dependency-is-down) |
| `Error: unknown flag "-A"` | `get workers` no tiene flag de todos los atespaces. Lista cada namespace por defecto. | [2.2](#s-kubectl-ate) |
| `Error: while building the envoy-dataplane image: exit status 125` | La instalación desde fuente necesita `docker buildx`. | [2.1](#s-install-with-ate-setup) |
| `global has no access policy` | `get access-policy --global` en una instalación nueva. Solo los bootstrap owners tienen un rol global. | [5.2](#s-access-policies) |
| `Unable to connect to the server: EOF` | `kubectl` no pudo alcanzar el API server de Kubernetes. Los actores aún servían peticiones. | [8.2](#s-when-a-dependency-is-down) |
| `unknown flag: --platform` | Docker no tiene plugin buildx. Esta línea viene antes del error de build de arriba. | [2.1](#s-install-with-ate-setup) |
| `Warning: no --token-file given; acting as the shared identity system:serviceaccount:ate-system:ate-client rather than as yourself. Pass --token-file to act as yourself.` | No se dio `--token-file`, así que el CLI usa la identidad compartida. | [5.1](#s-client-authentication) |

## De la API, como códigos de status

| Código | Cuándo | Sección |
|---|---|---|
| `FAILED_PRECONDITION` | una llamada de lifecycle desde un estado que no acepta, como un resume de un actor crashed, o un delete de un atespace que no está vacío | [la referencia de estados](#s-ref-states) |
| `ABORTED` | una escritura que nombró una `version` vieja, o dos workflows sobre un objeto. Los textos en el código son `concurrent update conflict, please retry` para un actor o un worker, `EgressPolicy version conflict`, y `another operation is in progress for this actor`. | [la referencia de API](#s-ref-api-methods) |
| `InvalidArgument` | un manifest que falla la validación, como una regla sin ports | [6.2](#s-egresspolicy-and-default-deny) |
| `Internal` | un paso de workflow falló. El texto nombra el paso. | [8.3](#s-symptom-cause-fix) |

## Del CLI de kagent

| Texto | Significado | Sección |
|---|---|---|
| `bind: address already in use` | Dos llamadas del CLI abrieron un port-forward en el puerto 8083 al mismo tiempo. | [7.1](#s-kagent-on-substrate) |
| `kubectl port-forward exited before the server became ready` | La primera línea del mismo fallo. | [7.1](#s-kagent-on-substrate) |

Sources: capture/lab/P-node-loss/40-balt-suspend-resume-delete.tsv, capture/lab/P-node-loss/60-d-running.tsv, capture/lab/P-node-loss/74-second-revert.tsv, capture/lab/P-node-loss/80-tag-rescue.tsv, capture/lab/P-node-loss/96-golden-tag-deleted.txt, capture/lab/Q-network/g-dependency-loss-agw/12-probe-incluster.tsv, capture/lab/Q-network/i-model-gateway/20-results-agentgateway.txt, capture/lab/Q-network/i-model-gateway/20-results-envoy.txt, capture/lab/Q-network/i-model-gateway/41-egress-503-line.log, capture/lab/Q-network/i-model-gateway/44-envoy-egress-503.excerpt.log, capture/lab/Q-network/m-router-ports/agentgateway/10-port-probes.tsv, capture/lab/Q-network/m-router-ports/agentgateway/11-port-probes-supplement.txt, capture/lab/V-validation/06-template-move/10-move.tsv, capture/lab/V-validation/07-cross-namespace-pool/10-cross.tsv, capture/lab/V-validation/08-access-control/10-access.tsv, capture/lab/V-validation/10-preview-feature/10-preview.tsv, capture/lab/V-validation/11-process-exit-long-watch/10-watch.tsv, capture/lab/V-validation/12-suspend-during-request/10-inflight.tsv, capture/lab/N-demos/failure-drill/drill-run.log, capture/lab/L-gaps/multinode/70-stop-after-upload.tsv, capture/lab/L-gaps/multinode/75-stop-after-upload-revert.tsv, capture/lab/L-gaps/multinode/80-stop-before-upload.tsv, capture/lab/L-gaps/multinode/90-stop-while-running.tsv, capture/lab/L-gaps/multinode/93-after-node-return.tsv, capture/lab/L-gaps/restart/10-poll.tsv, capture/lab/I-capacity/01-unplanned-full-pool-503.tsv, capture/lab/B-lifecycle/20-trace-ops.tsv, capture/lab/D-durability/30-local-loss.tsv, capture/lab/D-durability/40-node-reboot.tsv, capture/lab/D-durability/44-r1-after-reboot.yaml, capture/lab/J-container-death/10-trace.tsv, capture/lab/E-dependency-loss/12-probe-incluster.tsv, capture/lab/E-dependency-loss/12-probe-proxy.tsv, capture/lab/E-dependency-loss/14-T1-cli-during.txt, capture/lab/E-dependency-loss/16-T3-kubectl-during.txt, capture/lab/G-dataplane/envoy/ingress-auth/, capture/lab/G-dataplane/agentgateway/ingress-auth/, capture/lab/F-egress/envoy/20-results.txt, capture/lab/F-egress/agentgateway/20-results.txt, capture/lab/F-egress/envoy/19-first-run-update-refused.txt, capture/lab/F-egress/envoy/19b-second-run-passthrough-ports-required.txt, capture/lab/A-quickstart/20-deploy-ate-system.FAILED-no-buildx.log, capture/lab/A-quickstart/60-state.log, capture/lab/A-quickstart/50-create-actor.log, capture/lab/K-kagent/latency/D-par-5.err; api/ateapi/v1/ateapi.proto (the status codes in the method comments), cmd/atenet/internal/router/ingress/errors.go, cmd/ateapi/internal/controlapi/workflow.go, workflow_revert.go, actor.go, worker.go and egress_policy.go at v1.0.0; agentgateway v1.7.0 crates/agentgateway/src/proxy/mod.rs and crates/agentgateway/src/http/substrate/ingress.rs.