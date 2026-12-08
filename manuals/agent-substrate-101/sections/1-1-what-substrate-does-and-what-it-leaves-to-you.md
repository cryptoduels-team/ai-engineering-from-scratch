# Qué hace Substrate, y qué te deja a ti

> Substrate ejecuta muchos actores con estado sobre unos pocos pods worker y restaura uno cuando llega una petición, y te deja a ti la llamada de suspensión, el tamaño del pool, y el trabajo de GPU.

Ejecutas un pod por cada sesión de agente. La mayoría de las sesiones esperan a una persona o a un modelo, y cada pod en espera sigue sosteniendo su CPU y su memoria. Si eliminas el pod, la sesión pierde su memoria. Si conservas el pod, pagas por un proceso que no hace nada.

Al terminar esta sección puedes decir qué hace Agent Substrate sobre ese problema y nombrar los trabajos que te deja. También puedes encontrar la sección que demuestra cada una de nuestras ocho posiciones.

## El mecanismo: actores, workers, y snapshots

Substrate separa la sesión del pod que la ejecuta.

**Actor:** una carga de trabajo con estado y con nombre, como `my-counter-1`. Un actor tiene memoria, archivos, y un sistema de archivos raíz. Es una fila en Postgres, y no es un objeto de Kubernetes.

**Worker:** un pod que puede ejecutar actores dentro de un sandbox. Un WorkerPool es el objeto de Kubernetes que crea los pods worker, y el pool tiene una cantidad fija de ellos.

**Snapshot:** el estado guardado de un actor. Substrate lo escribe cuando el actor sesuspende y lo lee cuando el actor se restaura.

**Atespace:** el grupo con nombre al que pertenecen un actor, su template, y sus políticas. Un actor siempre se direcciona por su atespace y su nombre.

Un actor suspendido no usa ningún worker. Es un snapshot y una fila. Cuando llega una petición para él, Substrate elige un worker con espacio, restaura el snapshot ahí, y envía la petición. Cuando algo suspende de nuevo al actor, Substrate escribe un snapshot nuevo y libera el worker. [La Figura 1.1](#fig-1-1) muestra los tres pods worker de nuestro pool de demo con un actor que corre.

```figure
id: fig-1-1
kind: flow
title: qué hace Substrate y qué te deja a ti
claim: Substrate restaura un actor sobre un worker cuando llega una petición, y la llamada que lo suspende de nuevo debe venir de ti.
caption: La fila de arriba es el WorkerPool del demo del contador, y los pods punteados no ejecutan ningún actor. La flecha ámbar es el resume, que hace Substrate. La flecha gruesa turquesa es el suspend, que llamas tú. Las dos listas de abajo dividen el trabajo, con los segundos de nuestro run. De capture/lab/A-quickstart/60-state.log, capture/lab/B-lifecycle/13-workers.txt, capture/lab/B-lifecycle/10-trace.tsv, y capture/lab/B-lifecycle/20-trace-ops.tsv.
```

Así que un pool de tres workers puede sostener cientos de sesiones, con tal de que pocas corran al mismo tiempo. Esa es toda la oferta. El costo es el tiempo de restauración, y [la sección 3.3](#s-suspendactor-and-resumeactor) lo mide contra la memoria que sostiene datos en un actor.

## Lo que Substrate estandariza

Substrate te da cinco cosas con nombres fijos.

- **Una API.** `ate-api-server` sirve el servicio gRPC `Control` para atespaces, templates, actores, snapshots, workers, y políticas. El plugin `kubectl ate` es su cliente {{code}}. Un segundo servicio, `WorkerService`, es solo para `atelet`.
- **Un lifecycle.** Un actor tiene siete estados, y cinco operaciones lo mueven entre ellos: create, resume, suspend, revert, y delete. [La sección 3.2](#s-actor-states) los dibuja.
- **Una forma de alcanzar un actor.** Un cliente envía una petición a `atenet-router` con el header `ate-target-actor` y un certificado de cliente. El router encuentra el worker {{docs}}.
- **Dos clases de sandbox.** Un actor corre bajo gVisor o en una microVM, y el WorkerPool decide cuál {{docs}}. Ejecutamos ambas en una máquina, y [la sección 4.2](#s-sandbox-classes) las compara.
- **Una regla de egress.** Un actor no alcanza ningún host hasta que una política de egress nombre ese host. [La sección 6.2](#s-egresspolicy-and-default-deny) muestra la denegación.

El proyecto declara que mantiene esta API compatible desde v1.0.0 {{docs}}. Esa promesa cubre la API. No cubre los trabajos de abajo.

## Lo que te deja a ti

### La llamada de suspensión

Substrate no suspende un actor inactivo. No tiene temporizador de inactividad. Un actor que recibió una petición se queda en `ACTOR_STATE_RUNNING` y sostiene su worker hasta que un llamador envía `SuspendActor`.

**Medimos** esto en un guest de servidor x86 con 24 vCPU y 47 GB, en un solo run. Enviamos cinco peticiones a `my-counter-1` y luego no enviamos nada durante 900 s. Leímos el estado cada 15 s, y las 60 muestras fueron `ACTOR_STATE_RUNNING`.

La página de quickstart del proyecto dice que un actor inactivo se suspende por ti. La guía de API del mismo proyecto dice que no {{docs}}. Nuestro run coincide con la guía de API. Si planificas capacidad desde la frase del quickstart, tu pool se llenará de actores inactivos.

El programa que controla al actor tiene ese trabajo. kagent lo toma: en nuestro run con kagent, 98 de 98 turnos terminaron con un suspend. [La sección 7.1](#s-kagent-on-substrate) muestra ese run. Si escribes tu propio harness, la llamada de suspend es parte de tu harness.

### El tamaño del pool

Substrate no tiene autoscaler {{code}}. Un WorkerPool tiene un campo `spec.replicas` y un subrecurso de escala, así que un autoscaler de Kubernetes puede cambiarlo. Nada en Substrate lo hace. Cuando todos los workers están llenos, una petición para un actor más espera y luego falla.

**Medimos** ese fallo en el mismo guest, en ocho peticiones a cuatro actores de un run. Cada petición esperó 5.06 s en la mediana (n=8) y luego devolvió 503 con el texto `no worker has room for the actor`. [La sección 4.4](#s-request-parking) explica la espera, y [la sección 4.5](#s-sizing-a-pool) dimensiona un pool.

### Trabajo de GPU

Substrate v1.0.0 no le da un GPU a un actor. La guía de API marca los dispositivos como no soportados por ahora {{docs}}, así que esta edición no tiene run con GPU. Mantén la inferencia de modelos en un sistema de serving, y deja que el actor la llame a través de una política de egress.

### Recuperación

Substrate marca un actor como crashed, y luego espera por ti. Un actor crashed devuelve 503 en cada petición hasta que un llamador envía `RevertActor`. En un caso no se marca en absoluto: un proceso que sale deja al actor en `ACTOR_STATE_RUNNING`. [La sección 3.5](#s-crashed-and-revertactor) muestra ambos casos.

**Medimos** el caso de salida en el guest de servidor x86 (24 vCPU, 47 GB, KVM anidado), con dos actores. Ambos leyeron `ACTOR_STATE_RUNNING` durante 20 minutos después de la salida, hasta que llamamos a un suspend. Uno de ellos recibió 20 peticiones en ese tiempo, y las 20 devolvieron 503. Cada actor muerto conservó su CPU en el worker todo ese tiempo.

Substrate tampoco mueve un actor fuera de un nodo que se detiene.

**Medimos** esto en un segundo guest de servidor x86 (16 vCPU, 23 GB), en un cluster con dos nodos worker, un run por cada caso. Un actor suspendido tenía su snapshot en el object store. Se quedó en `ACTOR_STATE_RESUMING` en el nodo detenido durante 5 min 33 s desde su primera petición. Estuvo crashed 5 min 44 s después del comando de parada. Un actor running leyó `ACTOR_STATE_RUNNING` durante los 10 minutos de nuestra sonda. El otro nodo tenía workers libres todo el tiempo, y [la sección 4.3](#s-placement) tiene los cuatro casos.

**Medimos** 13 casos más en el mismo guest (16 vCPU, 23 GB), uno cada uno, para encontrar lo que puede hacer un operador. Ningún actor salió del nodo detenido por sí solo. Un `revert` liberó un actor en 7.1 s, y solo para un actor que estaba suspendido con `--mode sync` y no había recibido petición. En los otros casos un `revert` durante la caída dejó al actor en `ACTOR_STATE_REVERTING` hasta que el nodo volvió. Un actor nuevo de un tag que habíamos creado antes de la parada sirvió una petición 1.2 s después del comando de creación. Así que la recuperación ante pérdida de nodo es tuya, y [la sección 8.2](#s-when-a-dependency-is-down) tiene el runbook.

Substrate tampoco tiene opinión sobre el agente. No elige un modelo, ejecuta una herramienta, ni guarda una conversación. Eso pertenece al harness.

## Nuestras ocho posiciones

Cada posición viene de un run en nuestros propios clusters. La tabla es el mapa de este manual.

**Medimos** cada número de esta tabla en dos guests de servidor x86, un run cada uno salvo que la sección diga más. La sección de la última columna nombra la máquina y el conteo. Los guests son máquinas distintas, así que no compares un número de una fila contra un número de otra.

| Posición | El número detrás de ella | Sección |
|---|---|---|
| Substrate no suspende un actor inactivo | 60 de 60 muestras `RUNNING` en 900 s | [3.3](#s-suspendactor-and-resumeactor), [7.1](#s-kagent-on-substrate) |
| Un suspend es asíncrono, y su snapshot no es durable de inmediato | `PENDING` en un nodo durante 5 minutos | [3.4](#s-snapshot-fidelity-and-where-a-snapshot-lives), [3.5](#s-crashed-and-revertactor) |
| Postgres y `ate-api-server` están en cada ruta de petición, y el Kubernetes API server no está en ninguna | 103 de 103 peticiones desde un pod servidas mientras kube-apiserver estuvo caído 86 s en Envoy, y 106 de 106 en 87 s en agentgateway | [1.2](#s-one-request-from-client-to-actor), [8.2](#s-when-a-dependency-is-down) |
| El tiempo de resume crece con la memoria con datos en un actor | 0.22 s a 0 MiB, 2.16 s a 1000 MiB de bytes aleatorios, 0.23 s a 500 MiB de bytes cero | [3.3](#s-suspendactor-and-resumeactor) |
| agentgateway es una opción de dataplane de Substrate, y sí autentica clientes de ingress | 38 MB contra 91 MB en reposo | [6.6](#s-the-dataplane-choice), [7.2](#s-agentgateway) |
| Una política de egress permite hosts y puertos, y una regla eliminada no cierra una conexión abierta | una segunda petición pasó por una conexión pass-through abierta, 20 s después de que se eliminó la regla. Un suspend cerró una conexión abierta en 1.3 a 2.2 s | [6.2](#s-egresspolicy-and-default-deny) para la política, [6.6](#s-the-dataplane-choice) para la conexión abierta |
| Un actor crashed no siempre queda marcado como crashed | `RUNNING` durante 20 minutos después de que el proceso salió, en 81 de 81 muestras | [3.5](#s-crashed-and-revertactor) |
| Instalación desde las imágenes de release | 162 s en el segundo guest (16 vCPU, 23 GB). La compilación desde fuente tomó 266 s en el primer guest (24 vCPU, 47 GB), tras un paso fallido. Dos máquinas, así que los segundos son solo indicativos. | [2.1](#s-install-with-ate-setup) |

Lee las posiciones como una lista de cosas que comprobar en tu propio cluster. Tus segundos serán distintos. Los estados, los textos de error, y el orden de los eventos no deben serlo.

## Lo que dice el sitio del proyecto, y lo que medimos

El sitio del proyecto, ate.dev, llegó a la versión 1.0 con el release. Lo leímos el 2026-11-12. Sus páginas de documentación están construidas con los mismos archivos que el tag del release, y no encontramos diferencia en el contenido {{docs}}. Su primera página hace afirmaciones cortas, algunas con números y ninguna con condiciones. La tabla pone cada afirmación junto a nuestro resultado.

**Medimos** cada resultado de esta tabla en guests de servidor x86, un run cada uno salvo que la sección diga más. La sección de la última columna nombra la máquina y el conteo.

| El sitio dice | Nuestro resultado | Sección |
|---|---|---|
| Los agentes inactivos se suspenden | No observado. Un actor inactivo se quedó `RUNNING` durante 900 s. La página de arquitectura dice que el llamador solicita el suspend. | [3.3](#s-suspendactor-and-resumeactor), [9.1](#s-an-idle-suspender) |
| Un actor se restaura en menos de `500ms` | Cierto para un resume, y para 10 a la vez, hasta unos 200 MiB de datos, en gVisor, desde el nodo. 2.16 s a 1,000 MiB. 0.96 s a 200 MiB desde el object store. Con 50 resumes a la vez en un nodo, la mediana fue de 1.2 a 1.3 s, y con 300 fue de 7.3 a 7.4 s. | [3.3](#s-suspendactor-and-resumeactor), [4.2](#s-sandbox-classes), [4.5](#s-sizing-a-pool) |
| Un actor se restaura en cualquier worker listo | No observado para un nodo que se detiene. 5 de 5 resumes se quedaron en el nodo que sostenía el snapshot. Ningún actor salió de un nodo detenido por sí solo, en 17 casos. Un `revert` en el momento correcto liberó un actor en calma en 7.1 s. Tras un drain, 3 de 3 actores suspendidos sí se restauraron en el otro nodo. | [4.3](#s-placement), [8.2](#s-when-a-dependency-is-down) |
| La API de Kubernetes está fuera de la ruta de petición | Confirmado en ambos dataplanes. 103 de 103 peticiones desde un pod fueron servidas mientras kube-apiserver estuvo caído 86 s en Envoy, y 106 de 106 en 87 s en agentgateway. | [8.2](#s-when-a-dependency-is-down) |
| Kubernetes maneja la recuperación | Cierto para nodos y pods. Un actor en un nodo detenido necesitó a un operador: un tag, un revert en el momento correcto, o el nodo de vuelta. Tras un eviction, el nodo devuelto se quedó vacío hasta que movimos pods a mano. | [8.2](#s-when-a-dependency-is-down), [3.5](#s-crashed-and-revertactor) |
| La memoria y los archivos sobreviven a un suspend | Confirmado con la fidelidad de memoria. Con las otras dos fidelidades, el proceso vuelve a empezar. | [3.4](#s-snapshot-fidelity-and-where-a-snapshot-lives) |
| Sin acceso de entrada sin autenticación | Confirmado para los dos puertos del actor en ambos dataplanes. El puerto de stats del router agentgateway respondió `/metrics` sin credenciales. | [6.1](#s-the-router-and-ingress) |
| Sin acceso de salida sin una política | Confirmado. Un nombre recibe `NXDOMAIN`, y una IP recibe un reset o un 403. | [6.2](#s-egresspolicy-and-default-deny) |
| El actor no sostiene el secreto | Confirmado para el intercambio del placeholder. Un upstream que devuelve sus headers de petición le da el secreto al actor. | [6.5](#s-credential-injection) |
| `500+/s` activaciones de suspend y resume | No reproducido en un nodo. Un nodo con 24 vCPU completó 32 a 39 resumes por segundo, con 50 a 300 a la vez, en dos runs. El control plane no fue el límite, y nuestra lectura lo pone en los restores de gVisor en el nodo. Un run en más nodos está planeado para la próxima edición, así que esto aún no es un resultado para un cluster más grande. | [4.5](#s-sizing-a-pool) |
| `10×` la densidad de los runtimes de contenedores | Planeado para la próxima edición. Hasta ahora: un actor suspendido usó 0 workers y 12.9 MB de disco del nodo, y un worker inactivo usó 16.7 MB de memoria. No lo comparamos con ningún runtime de contenedores. | [4.5](#s-sizing-a-pool) |
| Millones de agentes | Planeado para la próxima edición, en más de un nodo. Hasta ahora: con 10,750 filas de actores en un nodo, la base de datos tenía 20 MB y un resume simple tomó los mismos 0.36 s. | [4.5](#s-sizing-a-pool) |
| El estado del worker se limpia entre runs | Planeado para la próxima edición. La página de seguridad lista esta garantía como en progreso. | ninguna sección |
| Los JWT se federan con cada proveedor de nube | Decodificamos un token. La federación está planeada para la próxima edición. | [5.3](#s-actor-jwts) |

Tres afirmaciones coinciden con nuestros runs tal como están escritas. Cuatro se sostienen bajo una condición que el sitio no declara. Dos no coincidieron con lo que vimos. Una no la reproducimos en un nodo, y cuatro están planeadas para la próxima edición. Las dos que no coincidieron son las que hay que planificar. Debes enviar el suspend, y debes actuar cuando un nodo se detiene.

## Cuándo esta es la herramienta equivocada

Substrate encaja con sesiones que guardan estado y están la mayor parte del tiempo inactivas. No encaja con un agente que corre todo el día, porque ese actor nunca libera su worker. No encaja con una carga que necesita un GPU en el sandbox. [La sección 7.4](#s-when-to-choose-substrate) compara las opciones, y [la sección 8.5](#s-limits-at-v1-0-0) lista los límites en v1.0.0.

```takeaways
- Cuenta cuántas de tus sesiones corren al mismo tiempo antes de dimensionar nada.
- Pon la llamada SuspendActor en tu harness, o usa un harness que la envíe.
- Planea el tamaño del WorkerPool tú mismo, porque Substrate no lo cambia.
- Mantén la inferencia de GPU fuera del actor en v1.0.0.
- Comprueba cada una de las ocho posiciones en tu propio cluster antes de depender de ella.
```

Sources: capture/lab/summary/scale-x86.json, capture/lab/summary/bursts-one-node-x86.json, capture/lab/summary/restore-limit-x86.json, capture/lab/summary/node-drain-x86.json, capture/lab/summary/node-loss-x86.json, capture/lab/summary/dependency-loss-agw-x86.json, capture/lab/summary/network-x86.json, capture/lab/P-node-loss/10-a-quiet-revert.tsv, capture/lab/P-node-loss/80-tag-rescue.tsv, capture/lab/Q-network/m-router-ports/agentgateway/11-port-probes-supplement.txt, capture/lab/summary/failures-x86.json, capture/lab/summary/validation-memory-x86.json, capture/lab/V-validation/11-process-exit-long-watch/10-watch.tsv, capture/lab/B-lifecycle/10-trace.tsv, capture/lab/B-lifecycle/13-workers.txt, capture/lab/A-quickstart/60-state.log, capture/lab/I-capacity/01-unplanned-full-pool-503.tsv, capture/lab/summary/parking-x86.json, capture/lab/summary/kagent-turns-x86.json, capture/lab/summary/resume-x86.json, capture/lab/summary/install-steps.json, capture/lab/E-dependency-loss/20-analysis.txt, capture/lab/J-container-death/10-trace.tsv, capture/lab/L-gaps/multinode/70-stop-after-upload.tsv, capture/lab/L-gaps/multinode/90-stop-while-running.tsv, capture/lab/summary/microvm-x86.json; api/ateapi/v1/ateapi.proto, docs/reference/api-guide.md, docs/get-started/quickstart.md, docs/reference/sandbox-classes.md, docs/concepts/architecture.md, docs/get-started/overview.md, docs/security/security.md, docs/guides/benchmarking.md, site/layouts/_shortcodes/home.html, and README.md at v1.0.0; the project site ate.dev, read 2026-11-12.