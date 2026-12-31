# Instalación con ate-setup

> Instalar desde las imágenes de release: ese camino omite las compilaciones de imágenes, la compilación de Rust, y un fallo que el quickstart upstream no menciona.

Sigues un quickstart en una máquina limpia. El tercer comando corre durante casi tres minutos y luego se detiene con un error de Docker sobre una flag que nunca escribiste. Nosotros vimos ese error en nuestra primera instalación, y tú no necesitas verlo.

Al terminar esta sección puedes instalar Agent Substrate v1.0.0 en un cluster kind desde las imágenes de release. También puedes decir qué necesita la compilación desde fuente, y reparar los errores de instalación que encontramos.

## Qué necesitas

- Linux o macOS con Docker. En Apple silicon usamos Docker Desktop con 10 CPU y 8 GB.
- Go 1.27. El checkout pide la toolchain `go1.27.3`, y Go descarga kind por ti {{code}}.
- `git` y `kubectl`.
- Unos 13 GB de disco. Nuestro guest usó 13 GB en total después de esta instalación, incluido el sistema operativo.

**Installer:** `ate-setup` es el programa Go del checkout que instala y elimina Agent Substrate. El release no trae un binario `ate-setup`, así que lo ejecutas con `go run` desde un checkout del tag {{docs}}. Los manifests también vienen de ese checkout, así que haz checkout del tag que instalas.

En Linux subimos dos límites de inotify antes de la instalación, porque muchos pods en un nodo usan muchas watches:

```bash
sudo sysctl -w fs.inotify.max_user_instances=8192 fs.inotify.max_user_watches=1048576
```

## Crea el cluster kind

Clona el tag, luego ejecuta el script del cluster desde la raíz del repositorio:

```bash
git clone --branch v1.0.0 https://github.com/agent-substrate/substrate.git
cd substrate
hack/create-kind-cluster.sh
```

El script hace más que `kind create cluster`. Substrate necesita tres ajustes que un cluster kind normal no tiene {{code}}:

- Inicia un registry de imágenes local llamado `kind-registry` en `127.0.0.1:5001`.
- Activa tres features de preview de Kubernetes: `ClusterTrustBundle`, `ClusterTrustBundleProjection`, y `PodCertificateRequest`. Substrate les da a todos los pods su certificado a través de ellas.
- Busca `/dev/kvm`. Con KVM, el nodo puede ejecutar la clase de sandbox microVM. Sin KVM, solo funciona gVisor.

El script borra un cluster kind existente con el mismo nombre antes de crear el nuevo. El nombre por defecto es `kind`. Define `KIND_CLUSTER_NAME` si ya tienes un cluster con ese nombre.

## Instala el control plane desde las imágenes de release

Dile a `ate-setup` que el destino es kind, luego despliega:

```bash
export ATE_INSTALL_KIND=true
go run ./cmd/ate-setup deploy ate-system \
  --credential-provider='{"name":"k8s.io"}' \
  --ingress-allowed-spiffe-ids=spiffe://cluster.local/ns/ate-system/sa/atenet-client \
  --image-repo ghcr.io/agent-substrate/substrate --image-tag v1.0.0
```

Cada flag tiene una razón {{docs}}:

- `ATE_INSTALL_KIND=true` selecciona el perfil de kind: los overlays de kind, el registry local, y el object store dentro del cluster. Exportalo en cada shell que ejecute `ate-setup`.
- `--credential-provider` es obligatorio. El valor `{"name":"k8s.io"}` despliega el provider incluido que lee Secrets de Kubernetes. [La sección 6.5](#s-credential-injection) lo usa.
- `--ingress-allowed-spiffe-ids` lista los clientes que el router deja pasar. Sin valor, ningún cliente alcanza ningún actor. La identidad en este comando es la que presenta `kubectl ate proxy`.
- `--image-repo` y `--image-tag` instalan imágenes publicadas. Cada una necesita a la otra.

El instalador imprime todos los ajustes primero, y luego una línea por cada paso. Estas líneas te dicen que las imágenes vinieron del registry y que la instalación está completa:

```listing
title: la instalación desde las imágenes de release
source: capture/lab/G-dataplane/00-install/20-deploy-ate-system-prebuilt.log
lang: text
note: Siete líneas de 142. La tabla de ajustes, los secrets, y las otras líneas de rollout están recortadas.
---
>> Downloading kata-static 4.3.1 (amd64)...
>> Downloading cloud-hypervisor v53.0 (cloud-hypervisor-static)...
…
[step]: images: pre-built from ghcr.io/agent-substrate/substrate, tag v1.0.0
…
[step]: Waiting for ATE system components to be ready...
  (rollout status deployment/ate-api-server took 0.005s)
…
  (rollout status daemonset/atelet took 0.003s)
  (rollout status deployment/k8s-credential-provider took 0.003s)
```

Las dos primeras líneas muestran una descarga que las imágenes de release no eliminan. El instalador obtiene los archivos guest de la clase microVM desde GitHub en la primera instalación desde un directorio, y los conserva bajo `bin/microvm-assets`. Una instalación posterior desde el mismo directorio omite la descarga cuando los archivos y su sello de versión están presentes {{code}}. El instalador documenta `--sandbox-classes=gvisor` para instalar solo gVisor {{docs}}. Ejecutamos esa flag en una instalación, en un cluster con tres nodos kind.

Fue en el segundo guest de servidor x86 (16 vCPU, 23 GB). El paso del sistema tomó 114 s.

## Despliega el demo del contador

El demo te da un WorkerPool, un template, y un atespace para probar:

```bash
go run ./cmd/ate-setup deploy demo counter
```

Este paso compila dos imágenes con ko y las sube a `kind-registry`, también en el camino de release. Las imágenes de release omiten los demos {{docs}}. El paso termina cuando el golden snapshot del template `counter` está listo.

## Lo que medimos

[La Figura 2.1](#fig-2-1) muestra los pasos de ambas instalaciones x86.

```figure
id: fig-2-1
kind: chart
title: pasos de instalación desde las imágenes de release y desde fuente
claim: Desde las imágenes de release, deploy ate-system tomó 162 s en un guest, y desde fuente en un guest más grande falló, luego tomó 266 s.
caption: Cada barra es un paso de una instalación, en un eje en segundos. Las dos instalaciones corrieron en dos guests x86 de tamaños distintos, así que lee cada grupo por separado. La barra rosa es el paso fallido. De capture/lab/summary/install-steps.json.
```

**Medimos** la instalación desde imágenes de release una vez en un segundo guest de servidor x86 (16 vCPU, 23 GB). El cluster kind tomó 55 s, `deploy ate-system` tomó 162 s, y `deploy demo counter` tomó 94 s. El disco tenía 13 GB después.

**Medimos** la compilación desde fuente una vez en el guest de servidor x86 (24 vCPU, 47 GB, KVM anidado). El primer `deploy ate-system` falló tras 163 s. Después de instalar un paquete, el mismo comando tomó 266 s, y el demo tomó 47 s. El disco tenía 18 GB después.

**Medimos** la instalación desde imágenes de release una vez en un laptop Apple silicon bajo Docker Desktop. El cluster kind tomó 119 s, y `deploy ate-system` tomó 702 s. La espera más larga en su log fue de 178 s por el pod del object store. El nodo kind tenía 2.7 GiB de memoria después de la instalación.

Las dos instalaciones x86 corrieron en guests distintos, así que la diferencia de 104 s entre 162 s y 266 s es solo indicativa. No es una comparación controlada. Lo que podemos afirmar sin un número es lo que hace cada camino. El camino de imágenes de release omite las compilaciones de imágenes y la compilación de Rust. El siguiente encabezado muestra ambas en el log de fuente. El laptop es una tercera máquina en otra red, así que mantén sus segundos aparte de los segundos de los guests.

## Cuánto cuesta la compilación desde fuente

Deja fuera `--image-repo` y `--image-tag`, y `ate-setup` compila cada imagen desde el checkout. El quickstart upstream muestra esa forma. Lista Go, `kubectl`, y Docker como las cosas que necesitas {{docs}}. En Ubuntu 24.04 con el paquete stock de Docker, esa lista queda corta en un ítem:

```listing
title: la instalación desde fuente sin el plugin Docker buildx
source: capture/lab/A-quickstart/20-deploy-ate-system.FAILED-no-buildx.log
lang: text
note: El texto de uso de docker entre las dos líneas está recortado.
---
unknown flag: --platform
…
Error: while building the envoy-dataplane image: exit status 125
```

La imagen del dataplane de Envoy se compila desde un Dockerfile con `docker buildx`. Las otras imágenes se compilan con ko. En Ubuntu la reparación es un paquete:

```bash
sudo apt-get install -y docker-buildx
```

El segundo costo es una compilación de Rust. La imagen de Envoy contiene un módulo de Rust para la política de egress. La compilación clona el repositorio de Envoy y compila ese módulo:

```listing
title: el módulo de Rust en la compilación desde fuente
source: capture/lab/A-quickstart/22-deploy-ate-system-retry.log
lang: text
note: Cuatro líneas de la compilación de la imagen del dataplane de Envoy. Unas 90 líneas de dependencias están recortadas.
---
#11 0.323     Updating git repository `https://github.com/envoyproxy/envoy`
…
#11 53.04    Compiling proc-macro2 v1.0.107
…
#11 91.89     Finished `release` profile [optimized] target(s) in 1m 31s
…
#11 DONE 92.2s
```

Ese paso de compilación tomó 92 s de los 266 s. Lo pagas de nuevo cuando la caché de compilación está vacía. Compila desde fuente cuando cambies Substrate mismo. Para cualquier otra instalación, usa las imágenes de release.

## Cambia el dataplane después

El mismo comando cambia un cluster en ejecución de Envoy a agentgateway. Agrega una flag y ejecútalo de nuevo:

```bash
go run ./cmd/ate-setup deploy ate-system \
  --credential-provider='{"name":"k8s.io"}' \
  --ingress-allowed-spiffe-ids=spiffe://cluster.local/ns/ate-system/sa/atenet-client \
  --image-repo ghcr.io/agent-substrate/substrate --image-tag v1.0.0 \
  --atenet-dataplane=agentgateway
```

**Medimos** este cambio una vez en el segundo guest de servidor x86 (16 vCPU, 23 GB). Tomó 32 s y no necesitó un cluster nuevo. [La sección 6.6](#s-the-dataplane-choice) compara los dos dataplanes.

## Si la instalación falla

| Lo que ves | Causa | Reparación |
|---|---|---|
| `unknown flag: --platform`, luego `exit status 125` | Una compilación desde fuente sin el plugin Docker buildx | Instala el plugin, o instala desde las imágenes de release |
| El instalador se detiene e imprime `retry with: ate-setup deploy ate-system --config` y un archivo | Un paso falló, y el instalador guardó los ajustes de la ejecución | Repara la causa, luego ejecuta el comando impreso. Empieza con `go run ./cmd/ate-setup`, porque el release no trae un binario `ate-setup` |
| `kubectl` muestra pods que no conoces | El contexto de kubeconfig no es el de tu cluster kind | Ejecuta `kubectl config use-context kind-kind`. Con tu propio `KIND_CLUSTER_NAME`, el contexto es `kind-` y ese nombre |

La última fila nos pasó en el laptop. Tras un reinicio de Docker Desktop, `kubectl` apuntó al cluster que incluye Docker Desktop, y nuestra primera prueba corrió ahí.

Para eliminar todo, borra el cluster y el registry:

```bash
./hack/delete-kind-cluster.sh
```

Las guías antiguas de v0.x usan scripts de instalación que ya no existen. [La sección 8.4](#s-upgrade-and-stale-advice) lista lo que cambió.

```takeaways
- Haz checkout del tag v1.0.0 antes de ejecutar ate-setup, porque los manifests vienen del checkout.
- Pasa --image-repo y --image-tag juntos para instalar las imágenes de release.
- Exporta ATE_INSTALL_KIND=true en cada shell que ejecute ate-setup.
- Instala el plugin Docker buildx antes de compilar desde fuente.
- Fija el contexto de kubectl a kind-kind antes de probar.
```

Sources: capture/lab/L-gaps/multinode/02-steps.tsv, capture/lab/L-gaps/_scripts/g2a-multi-setup.sh, capture/lab/summary/install-steps.json, capture/lab/G-dataplane/00-install/steps.tsv, capture/lab/G-dataplane/00-install/20-deploy-ate-system-prebuilt.log, capture/lab/G-dataplane/00-install/60-state.log, capture/lab/G-dataplane/01-switch-in-place/11-timing.txt, capture/lab/A-quickstart/02-steps.tsv, capture/lab/A-quickstart/20-deploy-ate-system.FAILED-no-buildx.log, capture/lab/A-quickstart/21-install-buildx.log, capture/lab/A-quickstart/22-deploy-ate-system-retry.log, capture/lab/A-quickstart/30-deploy-counter.log, capture/lab/A-quickstart/60-state.log, capture/lab/M-mac-arm64/02-steps.tsv, capture/lab/M-mac-arm64/20-deploy-ate-system.log, capture/lab/M-mac-arm64/60-state.log, capture/lab/_scripts/a1-provision.sh, capture/lab/_scripts/a2-quickstart.sh, capture/lab/_scripts/a3-retry.sh, capture/lab/_scripts/g2-install-envoy.sh, capture/lab/_scripts/g6-switch-agw.sh, capture/lab/_scripts/m2-install.sh; docs/get-started/quickstart.md, cmd/ate-setup/README.md, cmd/ate-setup/commands.md, hack/create-kind-cluster.sh, and go.mod at v1.0.0.