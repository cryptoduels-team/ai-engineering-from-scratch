# Glosario

> Cada término abajo tiene un solo significado a través del manual, y la última columna nombra la sección que lo explica.

Los significados vienen del código fuente y la documentación de Agent Substrate en v1.0.0 y de nuestras ejecuciones. Los términos en fuente de código son nombres literales que escribes o lees en la salida.

| Término | Significado en este manual | Explicado en |
|---|---|---|
| Access policy | Una lista de bindings que otorga roles en la API, para un atespace o para toda la instalación | [5.2](#s-access-policies) |
| Actor | Un workload aislado con una identidad y un estado que Substrate puede suspender a un snapshot y restaurar en un worker adecuado. Mientras un nodo sostiene su último snapshot, restaura en ese nodo | [1.1](#s-what-substrate-does-and-what-it-leaves-to-you) |
| Actor JWT | Un token firmado que declara la identidad de un actor, que el egress gateway puede adjuntar a una petición saliente | [5.3](#s-actor-jwts) |
| `ACTOR_STATE_CRASHED` | El estado de un actor cuya sandbox, worker, o restauración se perdió. Solo un revert o un delete lo deja. | [3.5](#s-crashed-and-revertactor) |
| ActorTemplate | El registro que describe los contenedores, los límites de recursos, y la fidelidad de snapshot de los actores hechos desde él | [3.1](#s-actortemplate-and-the-golden-snapshot) |
| Agent (kagent) | El par de un AgentTemplate y un Harness, que kagent compila en un ActorTemplate | [7.1](#s-kagent-on-substrate) |
| agentgateway | Un proxy open-source que Substrate puede ejecutar como su dataplane en lugar de Envoy | [6.6](#s-the-dataplane-choice) |
| AgentTemplate | El objeto de kagent que sostiene el modelo, el prompt, y las herramientas de un agente | [7.1](#s-kagent-on-substrate) |
| Asynchronous suspend | Un suspend que regresa cuando el snapshot está en el nodo, antes de la subida al bucket. El por defecto. | [3.3](#s-suspendactor-and-resumeactor) |
| `ate-api-server` | El API server de Substrate. Sirve ambos servicios gRPC y es el único componente que lee y escribe Postgres. | [1.2](#s-one-request-from-client-to-actor) |
| `ate-controller` | El componente que convierte cada WorkerPool en pods worker y los registra como workers | [2.4](#s-what-the-install-created) |
| `ate-idp-server` | El componente que publica las claves públicas para los JWT de actor | [5.3](#s-actor-jwts) |
| `ate-setup` | El programa instalador en el repositorio de Substrate | [2.1](#s-install-with-ate-setup) |
| `atelet` | El agente de Substrate en cada nodo. Conduce los workers de su nodo y mueve snapshots hacia y desde el bucket. | [2.4](#s-what-the-install-created) |
| `atenet-egress` | El egress gateway: el pod de dataplane por el que pasa cada conexión saliente de un actor | [6.2](#s-egresspolicy-and-default-deny) |
| `atenet-router` | El router: el pod de dataplane que recibe cada petición para un actor y la reenvía al worker | [6.1](#s-the-router-and-ingress) |
| Atespace | Un nombre que agrupa actores, templates, y tags, y que lleva una política de acceso. Es un registro de Substrate y no tiene vínculo con un namespace de Kubernetes. | [3.6](#s-atespaces) |
| Ballast actor | Nuestro actor de prueba. Sostiene un número fijo de MiB de bytes aleatorios y lee un byte de cada MiB en una petición. | [3.3](#s-suspendactor-and-resumeactor) |
| Binding | Un rol con las identidades que lo sostienen, dentro de una política de acceso | [5.2](#s-access-policies) |
| Bootstrap owner | Un principal del flag del servidor `--authz-bootstrap-owners` que siempre sostiene el rol global owner | [5.2](#s-access-policies) |
| Bucket | La ubicación del object store que sostiene snapshots durables. En nuestros clusters es `ate-snapshots` en rustfs. | [8.1](#s-postgres-and-the-object-store) |
| Crashed | El estado de actor después de que se pierde una sandbox o un worker, o después de un resume fallido. Solo un revert o un delete lo deja. | [3.5](#s-crashed-and-revertactor) |
| Credential injection | El egress gateway reemplaza un header de una petición saliente con un secret que el actor nunca sostiene | [6.5](#s-credential-injection) |
| Credential provider | El servicio que devuelve ese secret al egress gateway | [6.5](#s-credential-injection) |
| Dataplane | El router y el egress gateway juntos, construidos sobre Envoy o sobre agentgateway | [6.6](#s-the-dataplane-choice) |
| Default deny | Un actor sin regla de egress coincidente no llega a ningún host y resuelve ningún nombre | [6.2](#s-egresspolicy-and-default-deny) |
| DNS relay | El resolver dentro de la red de sandbox que responde solo para nombres que la política de egress permite | [6.3](#s-the-dns-relay) |
| Durable snapshot | Un snapshot cuyos archivos están en el bucket, con el storage state completed | [3.4](#s-snapshot-fidelity-and-where-a-snapshot-lives) |
| EgressPolicy | Las reglas de un actor que nombran los hosts y puertos a los que puede llegar y los headers que el gateway reemplaza | [6.2](#s-egresspolicy-and-default-deny) |
| Epoch | Un número que recibe un proceso worker cuando inicia. Los actores de un epoch anterior del mismo worker se convierten en crashed. | [la referencia de API](#s-ref-api-methods) |
| Files-only snapshot | Un snapshot en fidelidad de volumes. Conserva los directorios durables, y los procesos inician de nuevo en un resume. | [3.4](#s-snapshot-fidelity-and-where-a-snapshot-lives) |
| First call | La primera petición a un actor nuevo, que incluye un resume desde el golden snapshot | [3.1](#s-actortemplate-and-the-golden-snapshot) |
| Golden snapshot | El snapshot que Substrate toma de un actor iniciado para cada template, y desde el cual restauran los actores nuevos | [3.1](#s-actortemplate-and-the-golden-snapshot) |
| Golden tag | El tag bajo el cual Substrate guarda el golden snapshot de un template | [3.1](#s-actortemplate-and-the-golden-snapshot) |
| gVisor | La sandbox class que ejecuta un actor bajo un kernel en user-space. La API no tiene class por defecto: cada WorkerPool nombra exactamente una. El pool de la demo contador nombra gVisor. | [4.2](#s-sandbox-classes) |
| Harness | El runtime que ejecuta un agente y decide cuándo suspender su actor. En kagent también es el objeto que nombra el WorkerPool y la ubicación de snapshots. | [7.1](#s-kagent-on-substrate) |
| Ingress allowlist | La lista de identidades de cliente que el router acepta | [5.1](#s-client-authentication) |
| Installer | El programa `ate-setup`, que instala y remueve Agent Substrate desde un checkout del tag | [2.1](#s-install-with-ate-setup) |
| Interception CA | La autoridad de certificados cuya clave firma los certificados que el egress gateway muestra a un actor para una regla `https` | [6.4](#s-tls-interception) |
| kagent | Un framework de agentes open-source para Kubernetes. La versión 1.0.0 instala su propia distribución de Substrate. | [7.1](#s-kagent-on-substrate) |
| `kubectl ate` | El plugin de línea de comandos para la API de Substrate | [2.2](#s-kubectl-ate) |
| Lease | Una fila en Postgres que le da a un workflow el derecho de cambiar un objeto. El workflow la renueva, y expira 30 segundos después de su última renovación. | [8.1](#s-postgres-and-the-object-store) |
| microVM | La sandbox class que ejecuta un actor en una máquina virtual pequeña. Necesita KVM en el nodo. | [4.2](#s-sandbox-classes) |
| Mock model | El servidor en nuestro cluster de kagent que responde llamadas de modelo con una respuesta fija, para que el tiempo de modelo sea cercano a cero | [7.1](#s-kagent-on-substrate) |
| Model gateway | Un modo de agentgateway que enruta peticiones a providers de modelos y aplica presupuestos y failover. Es separado del dataplane de Substrate. | [7.2](#s-agentgateway) |
| Node-local snapshot | La copia de un snapshot en el disco del nodo. Después de un suspend asíncrono es la única copia hasta la subida. | [3.4](#s-snapshot-fidelity-and-where-a-snapshot-lives) |
| Object store | El servicio que sostiene el bucket: rustfs en nuestros clusters, Google Cloud Storage o S3 en la documentación | [8.1](#s-postgres-and-the-object-store) |
| Parked request | Una petición que el router mantiene abierta mientras reintenta el resume del actor | [4.4](#s-request-parking) |
| Parking budget | El tiempo que el router sostiene una petición sin worker antes de devolver un 503. El por defecto es 5 s. | [4.4](#s-request-parking) |
| Placeholder header | El header que un actor envía con un valor que no es un secret, que le pide al gateway el cambio | [6.5](#s-credential-injection) |
| Placement | La elección de un worker para un actor que restaura | [4.3](#s-placement) |
| Plugin | El binario `kubectl-ate`, que `kubectl` ejecuta por cada comando que empieza con `kubectl ate` | [2.2](#s-kubectl-ate) |
| Preview feature | Una característica que está apagada a menos que el flag del servidor `--preview` y el header del cliente la permitan ambos | [la referencia de flags](#s-ref-flags-and-gates) |
| Principal | La identidad que `ate-api-server` deriva de una credencial, y el nombre al que las políticas de acceso otorgan roles | [5.1](#s-client-authentication) |
| Proxy | `kubectl ate proxy actor`: un listener local que reenvía TCP a un actor a través del router | [2.3](#s-your-first-actor-and-the-proxy) |
| Request parking | El router sostiene una petición y reintenta mientras ningún worker tiene espacio | [4.4](#s-request-parking) |
| Resume | Restaurar a un actor desde su último snapshot en un worker. El router lo pide en cada petición. | [3.3](#s-suspendactor-and-resumeactor) |
| `ResumeActor` | La llamada que coloca a un actor suspendido en un worker y restaura su snapshot más nuevo | [3.3](#s-suspendactor-and-resumeactor) |
| Revert | Devolver a un actor a su último snapshot durable y descartar lo que vino después | [3.5](#s-crashed-and-revertactor) |
| `RevertActor` | La llamada que descarta la ejecución actual de un actor y lo devuelve a suspendido en su último snapshot durable completado | [3.5](#s-crashed-and-revertactor) |
| Routing header | El header HTTP `ate-target-actor`, con el valor `<atespace>/<actor>`, que le dice al router adónde va una petición | [6.1](#s-the-router-and-ingress) |
| Sandbox | El entorno aislado que un worker inicia para un actor | [4.2](#s-sandbox-classes) |
| Sandbox class | El tipo de sandbox: `gvisor` o `microvm` | [4.2](#s-sandbox-classes) |
| SandboxConfig | El objeto de Kubernetes que nombra las versiones de runtime de una sandbox class y sus archivos | [4.2](#s-sandbox-classes) |
| Session | En kagent, una conversación. kagent mapea cada sesión a un actor. | [7.1](#s-kagent-on-substrate) |
| Shared identity | El ServiceAccount `ate-client` en `ate-system`, que `kubectl ate` usa cuando no das token | [5.1](#s-client-authentication) |
| Snapshot | El estado guardado de un actor en un suspend | [3.4](#s-snapshot-fidelity-and-where-a-snapshot-lives) |
| Snapshot cache | Un directorio en el nodo que conserva archivos de snapshot descargados para resumes posteriores | [8.1](#s-postgres-and-the-object-store) |
| Snapshot fidelity | Cuánto sostiene un snapshot: solo volumes, el root filesystem también, o la memoria de proceso también | [3.4](#s-snapshot-fidelity-and-where-a-snapshot-lives) |
| SPIFFE ID | La identidad en un certificado de cliente, como `spiffe://cluster.local/ns/ate-system/sa/atenet-client` | [5.1](#s-client-authentication) |
| Standing port-forward | Un `kubectl port-forward` que mantienes abierto, para que llamadas CLI paralelas no abran cada una la suya | [7.1](#s-kagent-on-substrate) |
| Suspend | Escribir un snapshot de un actor en ejecución y liberar su worker | [3.3](#s-suspendactor-and-resumeactor) |
| `SuspendActor` | La llamada que hace checkpoint de un actor en ejecución, detiene su sandbox, y libera su lugar en el worker | [3.3](#s-suspendactor-and-resumeactor) |
| Synchronous suspend | Un suspend que regresa después de que el snapshot está en el bucket | [3.3](#s-suspendactor-and-resumeactor) |
| Tag | Una copia con nombre del snapshot de un actor suspendido, desde la cual pueden iniciar actores nuevos | [3.4](#s-snapshot-fidelity-and-where-a-snapshot-lives), [la referencia de API](#s-ref-api-methods) |
| TLS interception | El egress gateway termina la conexión TLS del actor y abre la suya al host, para poder leer la petición | [6.4](#s-tls-interception) |
| TLS pass-through | El egress gateway reenvía la conexión TLS sin leer, después de comprobar el server name | [6.4](#s-tls-interception) |
| Trust bundle | El archivo que sostiene el certificado de la CA de interceptación, para que el actor pueda verificar conexiones interceptadas. Una sandbox lo tiene solo cuando su template monta un volume `systemInfo` con una fuente `trustBundle`. El código en el actor también debe configurarse para confiar en él. | [6.4](#s-tls-interception) |
| Turn | En kagent, un mensaje de usuario y la respuesta a él. kagent restaura al actor antes del turno y lo suspende después. | [7.1](#s-kagent-on-substrate) |
| Wakeup probe | Una comprobación HTTP en un template que un resume espera antes de que el actor cuente como en ejecución | [3.1](#s-actortemplate-and-the-golden-snapshot) |
| Warm call | Una petición a un actor que ya está en ejecución | [3.3](#s-suspendactor-and-resumeactor) |
| Worker | Un pod de un WorkerPool que se registró con la API. Hospeda actores hasta su capacidad. | [4.1](#s-workerpool) |
| Worker selector | Los labels en un template o un actor que eligen qué pools pueden hospedarlo | [4.3](#s-placement) |
| WorkerPool | El objeto de Kubernetes que pide un número de pods worker con una imagen y un tamaño de recursos | [4.1](#s-workerpool) |

Sources: api/ateapi/v1/ateapi.proto, api/infra/k8s/ate/v1/, docs/reference/glossary.md and docs/reference/api-guide.md at v1.0.0; the definitions in every file under sections/; capture/lab/C-resume-vs-size/main.go (the ballast actor), capture/lab/K-kagent/agent/ (the mock model).