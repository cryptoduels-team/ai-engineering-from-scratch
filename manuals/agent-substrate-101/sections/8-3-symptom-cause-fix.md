# Síntoma, causa, arreglo

> Cada fallo de Substrate que registramos tiene un texto fijo, y el texto, el código de status, y el retraso juntos nombran una causa y un arreglo.

Un agente falla y tu cliente registra un 503. Substrate devuelve un 503 por un pool lleno, un actor crashed, un proceso muerto, y un API server que está fuera. Los cuatro casos necesitan cuatro acciones diferentes. El código de status no los separa. El body y el retraso sí.

Al terminar esta sección puedes tomar un string de error de tu log, encontrar su fila aquí, y aplicar el arreglo. Cada string en las tablas vino de uno de nuestras ejecuciones, y cada fila nombra la sección que explica el mecanismo. [La referencia de errores](#s-ref-errors) lista los mismos strings en orden alfabético.

## Empieza por el código de status y el retraso

[La Figura 8.3](#fig-8-3) ordena los fallos de una petición a un actor. Mide cuánto tomó la petición fallida antes de leer el body. Un fallo en menos de 0.1 s vino de una decisión. Un fallo a los 5 s vino de una espera que se agotó.

```figure
id: fig-8-3
kind: decision
title: de una petición fallida a su causa
claim: El retraso y el body de una petición fallida separan seis causas que comparten los códigos de status 500 y 503.
caption: Lee de arriba abajo. Cada fila es un fallo como lo vio el cliente, luego la causa que probamos, luego el comando que lo arregla. De capture/lab/I-capacity/01-unplanned-full-pool-503.tsv, capture/lab/B-lifecycle/20-trace-ops.tsv, capture/lab/D-durability/30-local-loss.tsv, capture/lab/J-container-death/10-trace.tsv, y capture/lab/E-dependency-loss/20-analysis.txt.
```

## Falla una petición a un actor

Los bodies de error que registra este manual son del dataplane Envoy, a menos que una fila diga lo contrario. En agentgateway los códigos de status son los mismos y los bodies no, como explica la parte después de la tabla.

| Síntoma | Código y retraso | Causa que probamos | Arreglo | Sección |
|---|---|---|---|---|
| `actor lab-c/b0-5 unavailable: no worker has room for the actor` | 503 después de 5.06 s | Cada worker del pool tenía su CPU reservada por actores en ejecución. El router sostuvo la petición por su presupuesto de 5 s. | Suspende actores que no hacen trabajo, o agrega workers. Reintento: un worker que se volvió libre a los 2 s de la espera sirvió la petición. | [4.4](#s-request-parking), [4.5](#s-sizing-a-pool) |
| El mismo texto, poco después de un reinicio de nodo | 503 después de 5.06 s | El control plane había marcado como no disponibles a cada worker de antes del reinicio, y los workers no se habían registrado de nuevo. La ventana fue de 10 a 30 s en nuestra segunda ejecución. | Reintenta durante un minuto antes de agregar workers. | [4.3](#s-placement), [8.2](#s-when-a-dependency-is-down) |
| `actor xa/x2 unavailable: no worker has room for the actor`, para un actor de un template nuevo que no tiene golden tag | 503 después de 5.06 s | El `workerSelector` del template no hacía match con ningún WorkerPool. Substrate aceptó el template, y el texto es el texto de un pool lleno. | Compara el selector con los labels del pool. Crea un template nuevo con los labels correctos, porque un template no se puede cambiar. | [3.6](#s-atespaces) |
| 504 con body vacío, luego `actor lab-n/u1 unavailable` después de 5 a 8 s, con el actor en `ACTOR_STATE_RESUMING` | 504 después de 10 s, luego 503 | El nodo de un actor suspendido se había detenido. El actor se quedó ligado a ese nodo, en `ACTOR_STATE_RESUMING` por 5 min 33 s desde su primera petición. Quedó crashed 5 min 44 s después del comando de paro. No se movió a otro nodo. | No envíes `revert` durante la caída: fue rechazado 19 de 19 veces, o dejó al actor en `ACTOR_STATE_REVERTING`. Crea un actor nuevo desde un tag que hiciste antes del paro, lo que tomó 1.2 s. O trae el nodo de vuelta, luego revert. | [8.2](#s-when-a-dependency-is-down), [4.3](#s-placement) |
| 504 con body vacío en la primera petición a un actor suspendido, con el actor en `ACTOR_STATE_RESUMING` y su nodo arriba | 504 después de 10.05 s | El resume tomó más de 10 s, porque el snapshot era grande y el bucket estaba lejos o era lento. Envoy detuvo su espera por el router, y el resume siguió. | Reenvía la petición después de una pausa, y no envíes `revert`. En 32 de 32 ciclos una petición posterior devolvió 200 con el estado. | [4.4](#s-request-parking), [8.1](#s-postgres-and-the-object-store) |
| 504 con body vacío en cada petición a un actor en ejecución después de una caída de Postgres, mientras otros actores responden | 504 después de 10.01 s | No encontrado. El router registró `ResumeActor` para el actor y ningún resultado. Lo vimos en 1 de 2 caídas de una base de datos en otra máquina. | `kubectl rollout restart` del Deployment `atenet-router`. La siguiente petición devolvió 200 en 0.33 s con el estado. Un comando resume y un suspend no ayudaron. | [8.2](#s-when-a-dependency-is-down) |
| `AssignWorker prerequisite not met for Actor: lab-c/r1 (got: ACTOR_STATE_CRASHED, want ACTOR_STATE_SUSPENDED)` | 503 en 0.07 s | El actor está crashed. Substrate solo restaura a un actor suspendido. | `kubectl ate revert actor`, luego reenvía la petición. | [3.5](#s-crashed-and-revertactor) |
| `error resuming actor lab-c/x1` | 500 en 0.08 s | El snapshot estaba en un solo nodo, y la copia de nodo había desaparecido. La petición movió al actor a crashed. | `kubectl ate revert actor`. Las llamadas desde el último snapshot durable se pierden. | [3.4](#s-snapshot-fidelity-and-where-a-snapshot-lives), [3.5](#s-crashed-and-revertactor) |
| `error resuming actor lab-c/r1`, poco después de un reinicio de nodo | 500 en 0.41 s | La petición llegó antes de que los workers se hubieran registrado de nuevo. Movió a un actor suspendido a crashed. | `kubectl ate revert actor`. Sostén las peticiones hasta que los workers estén activos. | [8.2](#s-when-a-dependency-is-down) |
| `error resuming actor lab-e/e-run`, después de un timeout de cliente | 500 después de 0.3 a 8.3 s | Postgres estaba fuera. `ate-api-server` no podía leer al actor. | Restaura la base de datos. Las peticiones se recuperan en segundos, los resumes en medio minuto. | [8.2](#s-when-a-dependency-is-down) |
| `error resuming actor sc-lab/t-128`, en una ráfaga, después de que `ate-api-server` pasó a cuatro réplicas | 500 después de 0.66 a 1.35 s | El Postgres incluido se quedó sin sus 100 conexiones. El log del API server tiene `FATAL: remaining connection slots are reserved for roles with the SUPERUSER attribute (SQLSTATE 53300)` o `FATAL: sorry, too many clients already`. Algunos actores quedaron crashed. | Escala `ate-api-server` de vuelta a dos réplicas, y revert a los actores crashed. Un límite de conexiones más alto es una ejecución para la próxima edición. | [4.5](#s-sizing-a-pool) |
| `actor lab-e/e-run unavailable`, sin nada después | 503 después de 3 a 5 s | El router no recibió respuesta de `ate-api-server`. Vimos este texto con `ate-api-server` fuera, y también con Postgres fuera, para un actor en ejecución y para uno suspendido. | Comprueba ambos: que los pods `ate-api-server` estén listos, y que Postgres esté arriba. El texto no separa los dos. | [8.2](#s-when-a-dependency-is-down) |
| `upstream connect error or disconnect/reset before headers. reset reason: connection termination` | 503 en unos 0.06 s | El proceso en la sandbox salió. El actor aún lee `ACTOR_STATE_RUNNING`. | Suspende con `--mode sync`, lo que falla y marca al actor crashed. Luego revert. | [3.5](#s-crashed-and-revertactor) |
| El mismo texto, en una petición que estaba abierta, con el actor `ACTOR_STATE_SUSPENDED` después | 503 después de 2.2 s, en el momento del suspend | Algo suspendió al actor durante la petición. Un suspend no espera peticiones abiertas, y la llamada de suspend reporta éxito. | Reenvía la petición, y restaura al actor. Suspende solo a un actor que esté inactivo. | [3.3](#s-suspendactor-and-resumeactor) |
| El mismo texto, con el worker del actor en `WORKER_STATE_UNAVAILABLE` | 503 después de 0.50 a 5.07 s | El nodo de un actor en ejecución se había detenido. El retraso separa esta fila de un proceso que salió. El actor leyó `ACTOR_STATE_RUNNING` durante los 10 min de nuestra sonda. | No envíes `revert` ni `delete`. Un `revert` falló con `while calling atelet Terminate` y dejó al actor en `ACTOR_STATE_REVERTING`. Crea un actor nuevo desde un tag anterior, o trae el nodo de vuelta y luego revert. | [8.2](#s-when-a-dependency-is-down), [3.5](#s-crashed-and-revertactor) |
| `AssignWorker prerequisite not met for Actor: lab-n/q2 (got: ACTOR_STATE_REVERTING, want ACTOR_STATE_SUSPENDED)` | 503 en 0.06 s | Un revert inició mientras el nodo del actor estaba caído, y no terminó. | Trae el nodo de vuelta, espera su `atelet`, luego reenvía el revert. Eso funcionó en 0.2 s en una ejecución. Más reverts durante la caída fallaron todos, 3 a 28 de ellos en cinco ejecuciones. | [3.5](#s-crashed-and-revertactor), [8.2](#s-when-a-dependency-is-down) |
| El mismo texto con `got: ACTOR_STATE_DELETING` | 503 en 0.07 s | Un `delete` corrió mientras el nodo del actor estaba caído, y no terminó. Un actor nuevo con el mismo nombre recibe `AlreadyExists`. | Trae el nodo de vuelta. Hasta entonces el nombre está bloqueado. | [8.2](#s-when-a-dependency-is-down) |
| `ingress failed` en agentgateway, con status 500, 504, o 503 | 0.04 a 5.0 s | Postgres o `ate-api-server` estaba fuera. En agentgateway el body es el mismo para los dos, y para un actor desconocido. | Comprueba que los pods `ate-api-server` estén listos y que Postgres esté arriba. Un actor en ejecución respondió de nuevo 21 s después de que Postgres estuvo listo. | [8.2](#s-when-a-dependency-is-down) |
| `actor ate-demo-counter/does-not-exist not found` en Envoy, `ingress failed` en agentgateway | 404 en 0.02 s | Ningún actor tiene ese nombre en ese atespace. | Revisa el header `ate-target-actor`. | [6.1](#s-the-router-and-ingress) |

### En agentgateway, lee el código de status y el header

En el dataplane agentgateway, el body no nombra la causa. Cada fallo de ingress de Substrate devuelve el body `ingress failed`, con una excepción {{agentgateway}}. Un pool lleno devuelve `no worker has room for the actor`, sin el texto `actor ... unavailable:` delante.

| Lo que tienes en agentgateway | Dónde leerlo | Qué te dice |
|---|---|---|
| El código de status | la respuesta | Los códigos son los de la tabla arriba: 404, 503, 504, 500, 401, y 403. |
| El header de respuesta `ate-error-reason` | la respuesta | Un código de razón, cuando el gateway tiene uno. El código en v1.7.0 fija `LOT_FULL` para un parking lot lleno y `API_UNAVAILABLE` cuando `ate-api-server` no respondió. |
| La línea de log `substrate ResumeActor failed` | el log de `atenet-router` | El código gRPC y el mensaje completo de `ate-api-server`, como `Actor ate-demo-counter/does-not-exist not found`. |
| El estado del actor | `kubectl ate get actors` | Separa un actor crashed de un pool lleno, como en Envoy. |

La regla del header es del código. Nuestras grabaciones en agentgateway guardaron el código de status y el body, y no guardaron los headers de respuesta. La línea de log es de nuestra ejecución: el gateway registró el mensaje completo para el 404 que devolvió `ingress failed`. Así que en agentgateway, haz match por el código de status y el header, y nunca por el body.

Tres filas comparten el texto `error resuming actor`. Sepáralas con el estado del actor. Después de una copia de nodo perdida o una petición temprana después de un reinicio, el actor está en `ACTOR_STATE_CRASHED`. Después de una caída de base de datos, un actor en ejecución sigue en `ACTOR_STATE_RUNNING`, y la siguiente petición tiene éxito.

La salida del proceso es el caso que se esconde más tiempo. El estado se queda en RUNNING, así que una lista de actores no muestra problema.

```listing
title: un actor cuyo proceso salió
source: capture/lab/J-container-death/10-trace.tsv
lang: text
note: Tres líneas consecutivas. El actor j1 recibió una petición que hizo que su proceso saliera con código 3.
---
2026-11-12T11:30:45.229Z	j1	exit-request	200	0.065314	exiting with code 3
2026-11-12T11:30:47.441Z	j1	state	ACTOR_STATE_RUNNING	kind-control-plane	SNAPSHOT_OWNER_ACTOR:SNAPSHOT_STORAGE_STATE_COMPLETED:gen2:kind-control-plane
2026-11-12T11:30:47.518Z	j1	call	503	0.058459	upstream connect error or disconnect/reset before headers. reset reason: connection termination
```

**Medimos** esto en el guest de servidor x86 (24 vCPU, 47 GB, KVM anidado), con tres actores. El primero leyó RUNNING en 6 de 6 muestras sobre 14 s, y cada petición devolvió este 503. Dos más leyeron RUNNING por 20 minutos 36 s, en 81 y 80 muestras, y 20 de 20 peticiones devolvieron este 503. En cada caso un suspend falló entonces con `workflow failed at step CallAteletSuspend: actor lab-c/j1 crashed`, o el mismo texto para el otro actor, y solo entonces cambió el estado. Cada actor muerto sostuvo una CPU de su worker hasta ese suspend.

Un proceso que el kernel mató por memoria fue diferente. Ese actor leyó `ACTOR_STATE_CRASHED` en la segunda muestra, 4 s después del kill.

**Nuestra posición:** no esperes a que Substrate reporte un proceso muerto. Haz que tu harness compruebe dos cosas cuando vea este body de 503: el actor lee `ACTOR_STATE_RUNNING`, y su worker está activo. Luego el harness ejecuta el suspend y el revert él mismo. Con el worker en `WORKER_STATE_UNAVAILABLE` el nodo está caído, y un revert empeora el caso.

## Falla la instalación

| Síntoma | Causa que probamos | Arreglo | Sección |
|---|---|---|---|
| `unknown flag: --platform`, y luego `Error: while building the envoy-dataplane image: exit status 125` | La instalación desde el código construye la imagen Envoy con `docker buildx`. El paquete Docker estándar de Ubuntu 24.04 no tiene plugin buildx. | Instala desde las imágenes de release. Para construir desde el código, instala `docker-buildx` primero. | [2.1](#s-install-with-ate-setup) |
| `Error: unknown flag "-A"` desde `kubectl ate get workers -A` | Los workers no están acotados a un atespace. El comando lista los workers de todos los namespaces por defecto. Sus filtros son `-n`, `-l`, `-a` para los workers que sostienen actores de un atespace, y `--sandbox-class`. | Ejecuta `kubectl ate get workers` sin flag. | [2.2](#s-kubectl-ate) |

```listing
title: la instalación desde el código sin buildx
source: capture/lab/A-quickstart/20-deploy-ate-system.FAILED-no-buildx.log
lang: text
note: Dos líneas del final del log. El texto de uso de Docker entre ellas está recortado.
---
unknown flag: --platform
…
Error: while building the envoy-dataplane image: exit status 125
```

El paso falló después de 163 s, así que el error llega tarde. La lista documentada de herramientas es Go, kubectl, y Docker, y no nombra buildx.

## El actor no puede llegar a un host

| Síntoma | Dataplane | Causa que probamos | Arreglo | Sección |
|---|---|---|---|---|
| `status: NXDOMAIN` para cada nombre | ambos | Ninguna regla de la política de egress nombra ese host. El relay DNS responde solo por nombres permitidos. | Agrega una regla con el nombre completo del host. | [6.3](#s-the-dns-relay) |
| HTTP 403, `egress denied` | Envoy | La petición fue a una dirección que ninguna regla permite. | Agrega el host a la política, y llámalo por nombre. | [6.2](#s-egresspolicy-and-default-deny) |
| HTTP 403, `actor egress policy denied` | agentgateway | La misma causa. Los dos dataplanes usan textos diferentes. | El mismo arreglo. | [6.2](#s-egresspolicy-and-default-deny) |
| Un reset de conexión, sin respuesta HTTP | Envoy | El actor no tiene política de egress para nada. | Crea una política para el actor. | [6.2](#s-egresspolicy-and-default-deny) |
| `egress_policy.rules[2].tls_passthrough.ports: Required value` | CLI | Una regla pass-through no tiene puerto por defecto. | Agrega `ports` a la regla. | [6.2](#s-egresspolicy-and-default-deny) |
| `lacks the metadata.uid and metadata.version preconditions` | CLI | Una actualización debe nombrar la versión que reemplaza. | Copia ambos campos desde `get egress-policy -o yaml`. | [6.2](#s-egresspolicy-and-default-deny) |
| HTTP 503, `upstream connection failed`, para un host bajo una regla `https` | agentgateway | El host tiene un certificado de una CA privada. El gateway registró `invalid peer certificate: UnknownIssuer`. | Monta un archivo de raíces que sostenga tu CA sobre el archivo de raíces del contenedor proxy. Aplícalo de nuevo después de cada corrida del instalador. | [6.4](#s-tls-interception) |
| HTTP 503, `upstream connect error or disconnect/reset before headers. reset reason: remote connection failure` | Envoy | La misma causa. El log de Envoy tenía `CERTIFICATE_VERIFY_FAILED`. | El mismo arreglo. | [6.4](#s-tls-interception) |
| HTTP 403 en una conexión que funcionó hace un momento | ambos | Se removió una regla. La siguiente petición en una conexión reusada es rechazada, unos 1 s después en agentgateway y 5 a 9 s después en Envoy. | Pon la regla de vuelta, o acepta el rechazo. | [6.6](#s-the-dataplane-choice) |
| El upstream aún recibe el secret viejo después de que cambiaste el Kubernetes Secret | agentgateway | El gateway guarda una credencial obtenida por 300 s. El nuevo valor llegó después de 100.6 a 280.5 s en tres cambios. | Espera 5 minutos, y mantén el valor viejo válido en el upstream por ese tiempo. | [6.5](#s-credential-injection) |
| Una llamada de modelo toma 0.6 s más que la misma llamada desde un pod | ambos | El cliente abrió una conexión HTTPS nueva bajo una regla `https`. El handshake con el endpoint de interceptación tomó unos 0.6 s. | Reúsa la conexión. La misma petición tomó 10 a 12 ms en una abierta. | [6.4](#s-tls-interception), [7.2](#s-agentgateway) |

Un host bloqueado parece un fallo de DNS, y eso envía a la gente al equipo equivocado. En la ejecución con kagent un nombre de Service corto, `mock-llm.kagent:8080`, devolvió 403 mientras el nombre completo del mismo Service devolvió 200. La política hace match con el nombre que pide el actor, así que usa el nombre exactamente como lo tiene la regla.

## Un cliente no puede conectarse, o se rechaza un comando

| Síntoma | Causa que probamos | Arreglo | Sección |
|---|---|---|---|
| `tlsv13 alert certificate required` | El cliente no envió certificado al router de agentgateway. | Dale al cliente un certificado del firmante del cluster. | [5.1](#s-client-authentication) |
| `certificate unknown` en Envoy, un reset en agentgateway | La identidad del cliente no está en la lista de ingress permitidos. | Agrega el SPIFFE ID con `--ingress-allowed-spiffe-ids`. | [5.1](#s-client-authentication) |
| `Error: failed to connect to ate-api-server: no ready api pods in ate-system` | Ningún pod de API estaba listo. En una ejecución Postgres estaba fuera. En otro el nodo se había reiniciado, y el CLI imprimió este texto desde los 18 a 157 s después del reinicio. | Revisa Postgres antes del API server. Después de un reinicio de nodo, espera los pods de API. | [8.2](#s-when-a-dependency-is-down) |
| `Unauthenticated desc = invalid bearer token` | El archivo de `--token-file` tenía un texto que no es token, o un token de Kubernetes sin la audiencia `api.ate-system.svc`. | Crea el token con `--audience api.ate-system.svc`. | [5.1](#s-client-authentication) |
| `PermissionDenied desc = permission denied: principal "user:system%3Aserviceaccount%3Aate-users%3Aalice" lacks "can_list_actors" on "atespace:lab-v"` | El token es válido, y ninguna política de acceso le da a ese principal un role que permita la llamada. | Agrega el principal a la política de acceso del atespace. Un scope de `global:root` necesita un role global. | [5.2](#s-access-policies) |
| `FailedPrecondition desc = actor must be ACTOR_STATE_SUSPENDED to change its actor template (got: ACTOR_STATE_RUNNING)` | `kubectl ate update actor --template` corrió contra un actor en ejecución. | Suspende el actor, luego actualízalo. | [3.1](#s-actortemplate-and-the-golden-snapshot) |
| `InvalidArgument desc = actor_template.golden_egress_policy: Forbidden` | El template usa una característica preview, y falta el flag del servidor o el flag del cliente para ella. El error no nombra la característica. | Fija `--preview` con el nombre de la característica en el servidor y pasa `--preview` a `kubectl ate`. | [8.5](#s-limits-at-v1-0-0) |
| `FailedPrecondition desc = Tag not found`, desde `create actor --template` | El golden tag del template fue borrado con `kubectl ate delete tag`. `get actor-templates` aún lista el id del tag, con una columna `ERROR` vacía. | Crea un template nuevo. Nunca borres un tag con el scope `TAG_SCOPE_PUBLISHED` que lista un template. | [3.4](#s-snapshot-fidelity-and-where-a-snapshot-lives) |
| `failed to create tag: ... must be ACTOR_STATE_SUSPENDED to be tagged (got: ACTOR_STATE_RESUMING)` | El actor está ligado a un nodo que se detuvo. Un tag no se puede hacer después del hecho. | Haz tags mientras el actor está suspendido y su nodo está arriba. | [8.2](#s-when-a-dependency-is-down) |
| `failed to revert actor: ... while calling atelet Terminate` | El nodo del actor está caído. El revert necesita `atelet` en ese nodo, y el actor ahora está en `ACTOR_STATE_REVERTING`. | No envíes más reverts. Trae el nodo de vuelta, luego revert una vez. | [3.5](#s-crashed-and-revertactor), [8.2](#s-when-a-dependency-is-down) |
| `failed to suspend actor: ... MarkSuspending prerequisite not met ... (got: ACTOR_STATE_RESUMING, want ACTOR_STATE_RUNNING)`, o `failed to resume actor: ... worker ... assigned to actor ... is unavailable` | El actor está ligado a un worker en un nodo que se detuvo. | Ningún comando ayuda durante la caída. Usa un tag, o espera al nodo. | [8.2](#s-when-a-dependency-is-down) |
| `SSL: no alternative certificate subject name matches target hostname 'atenet-router.ate-system.svc.cluster.local'` | El cliente llamó al router por su nombre largo. El certificado del router es válido para el nombre corto. | Llama a `atenet-router.ate-system.svc`. | [6.1](#s-the-router-and-ingress) |
| `Unable to connect to the server: EOF` | El API server de Kubernetes estaba fuera. Los actores aún servían peticiones. | Espera, y sondea actores desde dentro del cluster. | [8.2](#s-when-a-dependency-is-down) |
| `bind: address already in use` desde el CLI de kagent | Cada llamada de CLI abre su propio port-forward en el puerto 8083. Las llamadas que inician juntos colisionan. | Mantén un port-forward abierto, y apunta el CLI a él. | [7.1](#s-kagent-on-substrate) |

```listing
title: el CLI de kagent cuando varias llamadas inician juntas
source: capture/lab/K-kagent/latency/D-par-5.err
lang: text
note: La primera línea del error está cortada hasta su fin. El mismo error ocurrió en cinco de ocho llamadas que iniciaron juntas.
---
… Error listen tcp4 127.0.0.1:8083: bind: address already in use unable to create listener: Error listen tcp6 [::1]:8083: bind: address already in use]
error: unable to listen on any of the requested ports: [{8083 8083}]): exit status 1
```

**Medimos** el CLI de kagent en un guest de servidor x86 (16 vCPU, 31 GB), en la ejecución con kagent. Con un port-forward permanente ninguna llamada falló. Un create de Session tomó 0.17 s en la mediana (n=32). Con un port-forward por cada llamada había tomado 0.39 s (n=20).

## Cuando ninguna fila coincide

Reúne cuatro cosas antes de pedir ayuda o abrir un issue. Toma el código de status, los segundos, y el body de la petición fallida. Toma el actor como lo imprime `kubectl ate get actor -o yaml`, lo que incluye el estado y cada snapshot. Toma el log de lifecycle desde `kubectl ate logs actor --source lifecycle`. Toma la lista de workers desde `kubectl ate get worker`, que muestra el espacio en cada pool.

```takeaways
- Registra los segundos y el body de cada petición fallida. El código de status se repite entre causas.
- Ejecuta `kubectl ate revert actor` cuando el body nombre `ACTOR_STATE_CRASHED`.
- Trata el body `upstream connect error` como un proceso muerto, y suspende luego revert al actor.
- Revisa primero el estado del worker: en un nodo detenido, no envíes suspend ni revert.
- Reintenta una respuesta `no worker has room` antes de agregar workers.
- Lee NXDOMAIN dentro de un actor como una regla de egress faltante antes de sospechar del DNS.
- Pasa `--context` a `kubectl ate` en una máquina con más de un cluster.
```

Sources: capture/lab/summary/node-loss-x86.json, capture/lab/summary/bursts-one-node-x86.json, capture/lab/Z-bursts/10-run/40-errors/10-ate-api-server-59dcf8d6bf-srn4n.log, capture/lab/Z-bursts/10-run/37-router-errors.log, capture/lab/summary/network-x86.json, capture/lab/summary/rotation-x86.json, capture/lab/summary/dependency-loss-agw-x86.json, capture/lab/P-node-loss/40-balt-suspend-resume-delete.tsv, capture/lab/P-node-loss/74-second-revert.tsv, capture/lab/P-node-loss/80-tag-rescue.tsv, capture/lab/P-node-loss/96-golden-tag-deleted.txt, capture/lab/Q-network/g-dependency-loss-agw/12-probe-incluster.tsv, capture/lab/Q-network/i-model-gateway/20-results-agentgateway.txt, capture/lab/Q-network/i-model-gateway/20-results-envoy.txt, capture/lab/Q-network/m-router-ports/agentgateway/10-port-probes.tsv, capture/lab/L-gaps/multinode/70-stop-after-upload.tsv, capture/lab/L-gaps/multinode/75-stop-after-upload-revert.tsv, capture/lab/L-gaps/multinode/80-stop-before-upload.tsv, capture/lab/L-gaps/multinode/90-stop-while-running.tsv, capture/lab/L-gaps/restart/10-poll.tsv, capture/lab/I-capacity/01-unplanned-full-pool-503.tsv, capture/lab/I-capacity/13-parking-trace.tsv, capture/lab/B-lifecycle/20-trace-ops.tsv, capture/lab/D-durability/30-local-loss.tsv, capture/lab/D-durability/40-node-reboot.tsv, capture/lab/D-durability/44-r1-after-reboot.yaml, capture/lab/J-container-death/10-trace.tsv, capture/lab/E-dependency-loss/20-analysis.txt, capture/lab/E-dependency-loss/14-T1-cli-during.txt, capture/lab/E-dependency-loss/16-T3-kubectl-during.txt, capture/lab/A-quickstart/20-deploy-ate-system.FAILED-no-buildx.log, capture/lab/A-quickstart/02-steps.tsv, capture/lab/A-quickstart/60-state.log, capture/lab/F-egress/envoy/20-results.txt, capture/lab/F-egress/agentgateway/20-results.txt, capture/lab/F-egress/envoy/19-first-run-update-refused.txt, capture/lab/F-egress/envoy/19b-second-run-passthrough-ports-required.txt, capture/lab/G-dataplane/envoy/ingress-auth/, capture/lab/G-dataplane/agentgateway/ingress-auth/, capture/lab/K-kagent/latency/D-par-5.err, capture/lab/K-kagent/latency/timings.tsv, capture/lab/K-kagent/probes/egress-errors-sample.txt, capture/lab/summary/failures-x86.json, capture/lab/summary/parking-x86.json, capture/lab/V-validation/06-template-move/10-move.tsv, capture/lab/V-validation/07-cross-namespace-pool/10-cross.tsv, capture/lab/V-validation/08-access-control/10-access.tsv, capture/lab/V-validation/10-preview-feature/10-preview.tsv, capture/lab/V-validation/11-process-exit-long-watch/10-watch.tsv, capture/lab/V-validation/12-suspend-during-request/10-inflight.tsv, capture/lab/N-demos/failure-drill/drill-run.log; cmd/kubectl-ate/internal/cmd/worker.go, cmd/kubectl-ate/internal/cmd/actor.go, cmd/atenet/internal/router/ingress/errors.go and cmd/ateapi/internal/controlapi/workflow_revert.go at v1.0.0; agentgateway v1.7.0 crates/agentgateway/src/proxy/mod.rs and crates/agentgateway/src/http/substrate/ingress.rs (the `ingress failed` body and the `ate-error-reason` header); capture/lab/G-dataplane/agentgateway/ingress-auth/51-rightid-results.txt, capture/lab/G-dataplane/agentgateway/ingress-auth/52-router-log-agentgateway.log., capture/lab/summary/remote-store-x86.json, capture/lab/summary/remote-postgres-x86.json, capture/lab/X-remote-store-pg/50-pg-tests/37-follow-up.txt, capture/lab/X-remote-store-pg/50-pg-tests/42-x-run-router-restart.txt