# Cómo leer este manual

> Instala Agent Substrate en un cluster kind desde las imágenes de release, despierta un actor con una petición, y aprende cada parte con sus números medidos.

Este manual es para quien ejecuta agentes en Kubernetes y debe decidir si Agent Substrate le sirve. Empieza con un cluster que responde una petición. Termina con una tabla que lleva de un texto de error a su causa.

Estos comandos crean un cluster kind, instalan Agent Substrate v1.0.0 desde las imágenes de release, y crean un actor:

```bash
git clone --branch v1.0.0 https://github.com/agent-substrate/substrate.git
cd substrate
hack/create-kind-cluster.sh
export ATE_INSTALL_KIND=true
go run ./cmd/ate-setup deploy ate-system \
  --credential-provider='{"name":"k8s.io"}' \
  --ingress-allowed-spiffe-ids=spiffe://cluster.local/ns/ate-system/sa/atenet-client \
  --image-repo ghcr.io/agent-substrate/substrate --image-tag v1.0.0
go run ./cmd/ate-setup deploy demo counter
go install ./cmd/kubectl-ate
export PATH="$(go env GOPATH)/bin:$PATH"
kubectl ate create actor my-counter-1 -a ate-demo-counter --template counter
kubectl ate proxy actor my-counter-1 -a ate-demo-counter
```

El último comando se queda en primer plano y escucha en el puerto 8000. En una segunda terminal, envíale una petición al actor:

```bash
curl -X POST http://localhost:8000/
```

El actor responde con un conteo, y cada petición nueva suma uno. [La sección 2.1](#s-install-with-ate-setup) ejecuta la instalación paso a paso, con la salida esperada y la solución para cada error. [La sección 2.3](#s-your-first-actor-and-the-proxy) explica el actor y el proxy.

Necesitas Go 1.27, Docker, `git`, y `kubectl`. El release no trae un binario `ate-setup`, así que el instalador corre con `go run` desde el checkout. El release sí trae binarios de `kubectl-ate`, y [la sección 2.2](#s-kubectl-ate) instala uno sin Go.

**Medimos** esta instalación una vez en un guest de servidor x86 (16 vCPU, 23 GB). El cluster kind tomó 55 s, `deploy ate-system` tomó 162 s, y `deploy demo counter` tomó 94 s. Todo el camino tomó unos cinco minutos.

**Medimos** la misma instalación una vez en una laptop Apple silicon bajo Docker Desktop, con 10 CPU y 8 GB para Docker. El cluster kind tomó 119 s, y `deploy ate-system` tomó 702 s. Suspend y resume funcionaron ahí con la clase de sandbox gVisor. La laptop y el guest del servidor son máquinas distintas, así que no compares sus segundos.

No compile desde el código fuente para una primera instalación. El comando sin `--image-repo` y `--image-tag` compila cada imagen, y necesita el plugin de Docker buildx y una compilación de Rust. En el guest de servidor x86 (24 vCPU, 47 GB, KVM anidado) falló una vez y después tomó 266 s. Ese guest es otra máquina que la de arriba, así que la diferencia de segundos es solo indicativa.

## Lo que puedes hacer después de este manual

- Instala Agent Substrate en un cluster kind desde las imágenes de release, crea un actor, y envíale una petición.
- Predice cuánto tarda un actor en reanudar desde la memoria que sostiene datos, y elige entre un suspend asíncrono y uno síncrono.
- Dimensiona un WorkerPool, y di qué ve un cliente cuando el pool está lleno.
- Escribe una política de egress, inyecta una credencial, y elige entre el dataplane de Envoy y el de agentgateway.
- Encuentra la causa de un 500 o un 503 desde su texto, y trae de vuelta un actor caído con `RevertActor`.

## Para quién es este manual

Ejecutas agentes en Kubernetes, o planeas hacerlo. Conoces pods, Services, y `kubectl`. No has usado Agent Substrate, y quieres saber qué hace y cuánto cuesta antes de depender de él.

La documentación de Agent Substrate describe cada objeto y cada flag. Este manual te cuenta qué pasó cuando los ejecutamos. Instalamos v1.0.0 en nuestros propios clusters, lo rompimos a propósito, y lo cronometramos. Cuando nuestra ejecución discrepa de una página de la documentación, lo decimos y mostramos la grabación.

Defendemos ocho posiciones, y cada una viene de una ejecución. [La sección 1.1](#s-what-substrate-does-and-what-it-leaves-to-you) las lista con el número detrás de cada una. La primera posición importa más: Substrate no suspende un actor inactivo, así que algo que tú ejecutas debe hacerlo.

## Lo que viene en la próxima edición

Todos nuestros clusters menos uno tenían un nodo kind. La clase de sandbox fue gVisor en cada run detrás de las partes 1 y 2. Nuestros object stores fuera del cluster corrían en el mismo guest y en un segundo guest del mismo servidor. Nuestros runs de escala usaron un nodo, con hasta 300 workers y 300 resumes a la vez. La próxima edición agrega un run en GKE, un bucket de la nube, y más de un nodo a escala.

El único modelo real en nuestros runs fue un modelo abierto pequeño en CPU, detrás de kagent y detrás de Agent Executor. Así que ningún tiempo de modelo en este manual es el tiempo de una GPU o de un modelo hospedado. Un run con un modelo hospedado y uno en una GPU están planeados para la próxima edición.

Cada sección lo dice cuando aplica uno de esos límites. [Cómo se hizo este manual](#s-ref-how-this-manual-was-made) describe las máquinas y el método. [Lo que viene en la próxima edición](#s-next-edition) lista cada run planeado.

## Cómo se ordenan las partes

La parte 1 es Substrate en una página: qué hace, y una petición desde el cliente hasta el actor. La parte 2 lo instala y crea tu primer actor. La parte 3 es el actor: su template, sus estados, suspend, resume, y lo que guarda un snapshot.

La parte 4 es capacidad: worker pools, clases de sandbox, y un pool lleno. La parte 5 es identidad, y la parte 6 es la red en ambas direcciones. La parte 7 conecta kagent y agentgateway, y dice cuándo Substrate es la mala elección. La parte 8 opera y depura un cluster. La referencia guarda las tablas de consulta:

```parts
```

Cada sección termina con una lista corta de acciones. Léelas primero cuando necesites una respuesta hoy. Lee el resto cuando quieras el motivo.

Cuatro lecciones van más a fondo sobre las ideas que este manual aplica. [La lección de runtimes de producción](phases/14-agent-engineering/29-production-runtimes) compara las formas de ejecutar un agente en producción. [La lección de ejecución durable](phases/15-autonomous-systems/12-durable-execution) y [la lección de checkpoints y rollback](phases/15-autonomous-systems/16-checkpoints-rollback) construyen las ideas detrás de suspend, resume, y revert. [La lección de gateways de IA](phases/17-infrastructure-and-production/19-ai-gateways) cubre el gateway delante de un modelo. Este manual se queda con Agent Substrate.

## El color en las figuras

Cada tono mantiene un significado en todas las figuras:

```palette
```

[La figura 0.1](#fig-0-1) enseña los estilos de flecha con intercambios de nuestras grabaciones. Una flecha sólida es una llamada, y una flecha discontinua del mismo tono es su respuesta. Los otros seis estilos marcan cada uno un tipo de evento, y el color de la flecha coincide con la tabla de arriba.

```figure
id: fig-0-1
kind: sequence
title: cómo leer una figura de secuencia en este manual
claim: Cada estilo de flecha marca un tipo de intercambio, y cada etiqueta es un nombre, mensaje, o número real de nuestros runs grabados.
caption: Lee cada fila numerada desde la cola de la flecha hasta su cabeza. La nota bajo cada etiqueta nombra el estilo. Las filas provienen de capture/lab/B-lifecycle/10-trace.tsv, capture/lab/I-capacity/01-unplanned-full-pool-503.tsv, capture/lab/F-egress/envoy/20-results.txt, y capture/lab/K-kagent/session1/egress-policy-actor.yaml.
```

Sources: manual.json; capture/lab/summary/install-steps.json, capture/lab/G-dataplane/00-install/steps.tsv, capture/lab/M-mac-arm64/02-steps.tsv, capture/lab/A-quickstart/02-steps.tsv, capture/lab/A-quickstart/20-deploy-ate-system.FAILED-no-buildx.log, capture/lab/_scripts/g2-install-envoy.sh, capture/lab/_scripts/m2-install.sh, capture/lab/B-lifecycle/10-trace.tsv; docs/get-started/quickstart.md, cmd/ate-setup/README.md, and cmd/ate-setup/commands.md at v1.0.0.