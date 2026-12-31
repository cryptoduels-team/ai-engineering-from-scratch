# Clases de sandbox: gVisor y microVM

> Un pool ejecuta una clase de sandbox, y un actor se queda en la clase de su primer snapshot por el resto de su vida.

Un revisor de seguridad hace una pregunta sobre tu plataforma de agentes: ¿cada agente está en un contenedor o en una máquina virtual? Con Substrate la respuesta honesta es ninguna de las dos, y la elección es tuya. Un actor corre en un sandbox gVisor o en una pequeña máquina virtual. La elección es un campo del WorkerPool, y es difícil de cambiar después.

Al terminar esta sección puedes elegir una clase para un pool y comprobar que un nodo puede ejecutarla. También puedes nombrar los comportamientos que difieren entre las dos clases.

La mayoría de las mediciones de este manual vienen de la clase `gvisor`. En el guest de servidor x86 también ejecutamos un actor de prueba en ambas clases, a 0, 200, y 500 MiB de memoria. Esta sección reporta esa comparación, y nombra las ejecuciones que vienen después.

## Dos clases, un campo

**Clase de sandbox:** el tipo de aislamiento que los workers de un pool dan a cada actor. El valor es `gvisor` o `microvm`.

Fijas la clase en `spec.sandboxClasses[0].name` del [WorkerPool](#s-workerpool). El conjunto es cerrado. La API acepta solo esos dos nombres, y un contenedor Linux normal no es una opción {{code}}.

```figure
id: fig-4-2
kind: comparison
title: qué hay entre un actor y el nodo en cada clase de sandbox
claim: Un actor gVisor comparte el kernel del nodo mediante un kernel en user space, y un actor microVM corre en su propio kernel guest bajo KVM.
caption: Lee cada columna desde el nodo abajo hasta el actor arriba. El violeta es el lado del worker y el verde es el actor. Las dos líneas bajo cada columna son diferencias que encuentras en la práctica. De docs/reference/sandbox-classes.md en v1.0.0.
```

| Área | `gvisor` | `microvm` |
|---|---|---|
| Aislamiento | `runsc`, un kernel en user space | un guest KVM: Kata Containers sobre Cloud Hypervisor |
| El nodo necesita | cualquier nodo Linux | un nodo con `/dev/kvm` |
| CPUs que ve el actor | al menos 2, sea cual sea el límite | el límite, redondeado hacia arriba, al menos 1 |
| Límite de memoria más pequeño | ninguno | 128 MiB |
| Límites por contenedor | aceptados e ignorados | aplicados en el guest |
| Archivos en un snapshot | bundles de checkpoint de `runsc` | archivos tar |

## Qué debe proveer el nodo

Un worker gVisor corre en cualquier nodo Linux. Por eso corre en un laptop.

Un worker microVM necesita el dispositivo `/dev/kvm`. `atelet` ofrece el dispositivo a Kubernetes como el recurso `ate.dev/kvm`, solo en nodos que lo tienen. El controller agrega un request de ese recurso a cada pod worker microVM {{code}}. Así que un pool microVM en un cluster sin KVM no falla ruidosamente. Sus pods se quedan Pending.

El script que crea el cluster kind te dice en qué caso estás. En el laptop Apple silicon bajo Docker Desktop imprimió esto:

```listing
title: la sonda de KVM en el laptop
source: capture/lab/M-mac-arm64/10-kind-cluster.log
lang: text
---
Probing for /dev/kvm in the Docker environment...
/dev/kvm not available: micro-VM support disabled (gVisor still works).
```

En el guest de servidor x86, que tiene KVM anidado, el mismo script imprimió la otra respuesta:

```listing
title: la sonda de KVM en el guest de servidor x86
source: capture/lab/A-quickstart/10-kind-cluster.log
lang: text
---
Probing for /dev/kvm in the Docker environment...
/dev/kvm found: micro-VM (kata + cloud-hypervisor) support will be enabled.
```

En ese guest la instalación no necesitó ningún paso adicional para `microvm`. El script de kind había pasado `/dev/kvm` al nodo, y el instalador había creado el SandboxConfig.

Así que en un Mac bajo Docker Desktop tienes solo la clase `gvisor`. En una VM de nube, el tipo de instancia debe permitir virtualización anidada. Comprueba el tipo de nodo antes de planear `microvm`.

El instalador prepara ambas clases por defecto. Crea un SandboxConfig por cada clase y carga el kernel guest y los otros archivos microVM en el object store. Pasa `--sandbox-classes=gvisor` para omitir la parte microVM {{docs}}.

## Cómo se aplican los límites

El ActorTemplate declara un límite de CPU y un límite de memoria para el actor. Las dos clases los convierten en cosas distintas {{docs}}.

**CPU.** Un actor gVisor con un límite de 500 o 1000 milicores ve 2 CPUs, y el kernel del nodo lo ralentiza a su cuota. Un actor microVM con 500 milicores arranca con 1 CPU virtual y recibe media CPU de tiempo del nodo. Un programa que dimensiona su pool de threads desde el conteo de CPU se comporta distinto en cada clase.

**Memoria.** En `gvisor` el límite es la memoria que el sandbox puede usar. En `microvm` el límite es la RAM del guest, y el monitor de la máquina virtual necesita memoria extra encima. El worker cuenta ese overhead contra su capacidad, así que el mismo pool sostiene menos actores microVM de lo que sugieren los límites solos. En nuestra ejecución el overhead fue de 7.6 MiB para un actor con un límite de 456 MiB.

**Contenedores.** Un actor puede tener más de un contenedor. En `gvisor` un proceso Sentry ejecuta todos ellos, y un límite en un contenedor no tiene efecto. En `microvm` cada contenedor tiene su propio cgroup en el guest. Un contenedor que pasa su límite de memoria se mata solo, y los otros contenedores del actor continúan.

Ese último comportamiento tiene un costo que otros reportaron. En el issue 3615, un contenedor en un actor microVM fue matado por memoria. El actor se quedó `ACTOR_STATE_RUNNING` sin ninguna línea de log {{issue #3615}}. [Actor y sus siete estados](#s-actor-states) muestra el mismo silencio para un proceso que sale en `gvisor`, que sí medimos.

## Un snapshot fija la clase

La clase no es solo una propiedad del pool. El primer snapshot de un actor la registra, y cada restauración posterior de ese actor necesita un worker de la misma clase {{docs}}. Este es el registro de snapshot de nuestro actor contador después de un suspend síncrono.

```listing
title: el sandbox runtime en un registro de snapshot
source: capture/lab/B-lifecycle/23-actor-after-sync-suspend.yaml
lang: yaml
note: Líneas de una entrada de status.snapshots. Las líneas antes de fidelity y después de los atributos están recortadas.
---
    fidelity: SNAPSHOT_FIDELITY_MEMORY
    generation: 3
    locality: kind-control-plane
    owner: SNAPSHOT_OWNER_ACTOR
    sandboxRuntime:
      sandboxClass: gvisor
      version:
        attributes:
        - key: architecture
          value: amd64
        - key: cpu_features
          value: 8c0000002e500800008003f70000000f00400004219c01ab178bfbfffff83203
        - key: sandbox_bundle_hash
          value: sha256:88e9809119d7fa2204897a60f8bb155add102018b4b4947e7876c9bc447312fa
```

Un snapshot microVM registra atributos distintos. Esta es la misma parte del registro para el actor contador en un pool microVM.

```listing
title: el sandbox runtime en un registro de snapshot microVM
source: capture/lab/L-gaps/microvm/26-actor-suspended.yaml
lang: yaml
note: Líneas de una entrada de status.snapshots. Las líneas antes de fidelity y después de los atributos están recortadas.
---
    fidelity: SNAPSHOT_FIDELITY_MEMORY
    generation: 5
    locality: kind-control-plane
    owner: SNAPSHOT_OWNER_ACTOR
    sandboxRuntime:
      sandboxClass: microvm
      version:
        attributes:
        - key: architecture
          value: amd64
        - key: cpu_model
          value: "23:49"
        - key: cpu_vendor
          value: AuthenticAMD
        - key: sandbox_bundle_hash
          value: sha256:1d40aaaf66896731f227d4cfe129ab724721b592ff89c73df603e8e2372a67b8
```

Un snapshot gVisor nombra las features de CPU como una cadena de bits. Un snapshot microVM nombra el vendor de la CPU y un modelo de CPU. Tres consecuencias se siguen de esos registros:

- **No puedes mover un actor a la otra clase.** Un template que selecciona pools de ambas clases aún da a cada actor una sola clase, la clase de su golden snapshot.
- **Un snapshot de memoria está ligado a más que la clase.** Registra la arquitectura de CPU, las features de CPU o el modelo de CPU, y el build exacto del sandbox. Un worker restaura memoria solo cuando su runtime es compatible.
- **El resultado de una incompatibilidad es un arranque en frío.** Cuando ningún worker compatible tiene espacio, Substrate toma un snapshot del object store y restaura solo sus archivos. Usa otro worker de la misma clase. Los procesos vuelven a empezar, y el actor pierde lo que sostenía en memoria.

El tercer punto es el que hay que planificar. Un pool que mezcla tipos de nodo con CPUs distintas puede convertir un resume en un arranque en frío. También un rollout de un build de sandbox nuevo. [Placement](#s-placement) muestra dónde se toma esa decisión.

## Qué reportaron otros sobre la paridad

Las dos clases no se comportan igual en v1.0.0, y el proyecto rastrea los huecos en el issue 3226 {{issue #3226}}. Estos reportes vienen del issue tracker. Ninguno lo ejecutamos.

| Reporte | Clase | Qué se vio |
|---|---|---|
| Issue 3615 {{issue #3615}} | `microvm` | un contenedor matado por memoria deja al actor RUNNING, sin log |
| Issue 3720 {{issue #3720}} | `microvm` | las escrituras a archivos cuentan contra el límite de memoria, y un actor que escribió 2 GB fue matado |
| Issue 3801 {{issue #3801}} | `microvm` | el restore corre bajo el límite de CPU del actor, así que un límite pequeño ralentiza el resume |
| Issue 3153 {{issue #3153}} | `microvm` | cada operación pequeña de archivo cruza del guest al nodo, lo que ralentiza el trabajo con muchos archivos |
| Issue 3408 {{issue #3408}} | `gvisor` | a unos 6,000 actores en un nodo, los sandboxes murieron mientras sus actores se quedaron RUNNING |

## Las dos clases, medidas

Ejecutamos el actor de prueba de [SuspendActor y ResumeActor](#s-suspendactor-and-resumeactor) en un pool microVM. La máquina, el nodo, y la imagen del actor fueron los que había detrás de los números de gVisor. El actor sostiene una cantidad fija de memoria aleatoria.

```figure
id: fig-4-2b
kind: chart
title: tiempo de resume contra memoria sostenida, para ambas clases de sandbox
claim: A 0 MiB un resume microVM tomó 0.33 segundos contra 0.22 para gVisor, y a 500 MiB tomó 0.80 contra 1.07.
caption: Cada punto es un resume desde el snapshot en el nodo, y cada línea une las medianas de una clase. El violeta es la clase microvm, y la línea gris punteada es la clase gvisor. Medido en el guest de servidor x86. De capture/lab/summary/microvm-x86.json y capture/lab/summary/resume-x86.json.
```

| Memoria sostenida | Fase | `microvm` | `gvisor` |
|---|---|---|---|
| 0 MiB | primera llamada de un actor nuevo | 0.45 s | 0.23 s |
| 0 MiB | resume desde el nodo | 0.33 s | 0.22 s |
| 0 MiB | suspend, asíncrono | 0.39 s | 0.34 s |
| 0 MiB | suspend, síncrono | 0.72 s | 0.40 s |
| 200 MiB | primera llamada de un actor nuevo | 0.79 s | 0.62 s |
| 200 MiB | resume desde el nodo | 0.49 s | 0.47 s |
| 200 MiB | suspend, asíncrono | 0.80 s | 0.79 s |
| 200 MiB | suspend, síncrono | 1.89 s | 2.02 s |
| 500 MiB | primera llamada de un actor nuevo | 1.39 s | 5.76 s |
| 500 MiB | resume desde el nodo | 0.80 s | 1.07 s |
| 500 MiB | suspend, asíncrono | 1.17 s | 1.17 s |
| 500 MiB | suspend, síncrono | 3.35 s | 3.59 s |

**Medimos** ambas columnas en el guest de servidor x86 (24 vCPU, 47 GB, KVM anidado), con un nodo kind y el dataplane Envoy. Cada celda es una mediana. Cada tamaño tuvo 5 primeras llamadas, 10 resumes, 10 suspends asíncronos, y 5 suspends síncronos. La primera llamada y el resume se miden en el cliente, a través de `kubectl ate proxy`. Las 90 peticiones de la ejecución microVM devolvieron 200. Una petición a un actor en ejecución tomó 0.065 segundos en `microvm` y 0.064 segundos en `gvisor`.

La tabla tiene cuatro resultados:

- **Un actor pequeño paga un costo fijo en `microvm`.** A 0 MiB el resume fue 0.10 segundos más lento y la primera llamada fue 0.22 segundos más lenta. El restore inicia un guest con su propio kernel antes de que el actor corra.
- **La memoria cuesta menos en `microvm`.** De 0 a 500 MiB, un resume creció por unos 1 ms por cada MiB en `microvm` y por unos 2 ms en `gvisor`. Las medianas estaban separadas por 0.02 segundos a 200 MiB. Por encima de ese tamaño `microvm` fue la clase más rápida.
- **Un actor nuevo grande arranca mucho más rápido en `microvm`.** A 500 MiB las cinco primeras llamadas tomaron 1.26 a 2.96 segundos en `microvm` y 1.86 a 6.76 segundos en `gvisor`.
- **Un suspend asíncrono cuesta lo mismo.** Las medianas difieren en 0.06 segundos o menos en cada tamaño. Un suspend síncrono de un actor pequeño es más lento en `microvm`, porque su snapshot es más grande.

### Cuánto cuesta un actor en el nodo

| Ítem | `microvm` | `gvisor` |
|---|---|---|
| Procesos en el nodo por actor | un `cloud-hypervisor` y dos `virtiofsd` | un `runsc-sandbox` y un `runsc-gofer` |
| Memoria residente con 200 MiB sostenidos | 280 MiB | 237 MiB y 11 MiB |
| Snapshot en el nodo, 0 MiB sostenidos | 58.6 MiB | 1.3 MiB |
| Snapshot en el nodo, 200 MiB sostenidos | 264.0 MiB | 201.9 MiB |
| Snapshot en el nodo, 500 MiB sostenidos | 569.7 MiB | 502.2 MiB |
| Archivos de un snapshot de memoria | `memory-ranges`, `state.json`, `config.json`, un archivo tar por contenedor | `pages.img`, `checkpoint.img`, `pages_meta.img`, un directorio `rootfs` |
| Memoria reservada en el worker | 463.6 MiB para un límite de 456 MiB | 250 MiB para un límite de 250 MiB |

**Medimos** estos valores en el mismo guest de servidor x86, con una muestra por celda. La memoria residente es el valor que `ps` imprimió en el nodo. El tamaño del snapshot es el uso de disco del directorio de snapshot de un actor. La reserva de gVisor es del pool del segundo guest de servidor x86.

Un snapshot microVM sostiene todo el guest, con su kernel y su agente. Era 59 a 70 MiB más grande que la memoria que sostenía el actor. Suma esa cantidad por cada actor cuando dimensionas el disco del nodo y el bucket en [dimensionar un pool](#s-sizing-a-pool). El archivo `memory-ranges` es esparso. Su tamaño listado es la RAM del guest, y su uso de disco es lo que el guest tocó.

### El reloj dentro del actor

El actor de prueba reporta la edad de su proceso en cada respuesta. Las dos clases cuentan esa edad distinto.

**Medimos** tres ciclos de suspend y resume del actor de 0 MiB en cada clase, en el mismo guest. Un ciclo tomó 1.6 a 1.8 segundos. En `microvm` la edad creció en 1.8 o 1.9 segundos en cada ciclo: 28.4, 30.3, y 32.1 segundos. En `gvisor` creció en 0.2 o 0.3 segundos en cada ciclo: 0.5, 0.8, y 1.0 segundos.

Así que un actor microVM ve el tiempo que pasó mientras estaba suspendido. Un actor gVisor solo ve el tiempo que corrió. Un timeout, una vida de caché, o una comprobación de token dentro del actor da un resultado distinto en cada clase. Leímos solo el reloj de tiempo transcurrido del proceso, y no comparamos la hora de calendario.

### Lo que viene

Todos estos números vienen de una máquina x86 con un modelo de CPU. La próxima edición ejecuta `microvm` en estos casos:

- en arm64
- con el dataplane agentgateway
- con un resume desde el object store
- con más de 500 MiB sostenidos
- en un pool cuyos nodos tienen modelos de CPU distintos
- con la pérdida de un nodo

Los reportes del issue tracker en la tabla de arriba también siguen siendo reportes. Ninguno lo ejecutamos.

## Nuestra posición

Elige por la memoria que sostienen tus actores. Con actores pequeños, empieza con `gvisor`. Corre en cada nodo y restauró un actor pequeño 0.10 segundos más rápido. Su snapshot es tan grande como la memoria y no más. También es la clase que instala kagent.

Elige `microvm` en tres casos. Un revisor requiere virtualización por hardware entre inquilinos. Necesitas un límite por contenedor. O tus actores sostienen más de unos 200 MiB.

En el tercer caso `microvm` restauró tan rápido o más rápido en nuestra máquina. Un actor nuevo de 500 MiB arrancó cuatro veces más rápido. Pagas con un tipo de nodo que tenga KVM y con 59 a 70 MiB de snapshot extra por actor.

Luego prueba tu propia carga. Los reportes de arriba dicen que las dos clases difieren en los casos que duelen: presión de memoria y muchos archivos pequeños.

Ninguna clase convierte al pod worker en una frontera. Ambos tipos de worker corren como root con `SYS_ADMIN` y `NET_ADMIN`, y el modelo de amenaza de Substrate califica las dos clases como iguales {{docs}}.

```takeaways
- Comprueba /dev/kvm en el tipo de nodo antes de planear un pool microvm.
- Empieza con gvisor para actores que sostienen menos de unos 200 MiB.
- Mide microvm para actores más grandes, donde restauró más rápido en nuestra máquina.
- Agrega 59 a 70 MiB por cada snapshot microvm cuando dimensionas disco y bucket.
- Mantén un tipo de CPU y un build de sandbox en un pool para proteger las restauraciones de memoria.
- No planees mover un actor entre clases, porque su snapshot fija la clase.
- Prueba presión de memoria y trabajo con muchos archivos en microvm antes de depender de ella.
```

Sources: capture/lab/M-mac-arm64/10-kind-cluster.log, capture/lab/A-quickstart/10-kind-cluster.log, capture/lab/B-lifecycle/23-actor-after-sync-suspend.yaml, capture/lab/L-gaps/microvm/26-actor-suspended.yaml, capture/lab/L-gaps/microvm/40-microvm-local.tsv, capture/lab/L-gaps/microvm/49-summary.tsv, capture/lab/L-gaps/microvm/41-node-processes-v200-1.txt, capture/lab/L-gaps/microvm/50-gvisor-rss.txt, capture/lab/L-gaps/microvm/42-workers-v200-1.txt, capture/lab/L-gaps/multinode/71-workers.txt, capture/lab/L-gaps/multinode/32-tmpl-50.yaml, capture/lab/L-gaps/microvm/44-snapdir-v0-1.txt, capture/lab/L-gaps/microvm/44-snapdir-v200-1.txt, capture/lab/L-gaps/microvm/44-snapdir-v500-1.txt, capture/lab/L-gaps/microvm/23-node-processes-counter.txt, capture/lab/C-resume-vs-size/10-local.tsv, capture/lab/C-resume-vs-size/snapdir-b200-1.txt, capture/lab/summary/microvm-x86.json, capture/lab/summary/resume-x86.json, capture/lab/summary/suspend-x86.json, capture/lab/summary/footprint-x86.json, capture/lab/K-kagent/inventory/workerpools.yaml, capture/lab/K-kagent/inventory/worker-pod-spec.json; docs/reference/sandbox-classes.md, docs/reference/api-guide.md, docs/dev/microvm-local.md, docs/security/threat-model.md, cmd/ate-setup/commands.md at v1.0.0; cmd/atecontroller/internal/controllers/workerpool_apply.go, api/infra/k8s/ate/v1/sandboxconfig_types.go, cmd/ateapi/internal/scheduling/scheduling.go at v1.0.0; issues https://github.com/agent-substrate/substrate/issues/3226, https://github.com/agent-substrate/substrate/issues/3615, https://github.com/agent-substrate/substrate/issues/3720, https://github.com/agent-substrate/substrate/issues/3801, https://github.com/agent-substrate/substrate/issues/3153, https://github.com/agent-substrate/substrate/issues/3408.