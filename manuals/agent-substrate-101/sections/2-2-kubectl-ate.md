# kubectl ate

> `kubectl ate` habla con `ate-api-server` y lee Postgres, y sin `--token-file` cada llamador actúa como una identidad compartida.

Escribes `kubectl get actors` en un cluster que ejecuta Agent Substrate, y Kubernetes responde que no tiene ese recurso. El actor existe. Preguntaste al servidor equivocado. Los actores, templates, y workers son filas en la base de datos de Substrate, y un plugin las lee.

Al terminar esta sección puedes instalar `kubectl ate` y decir cómo cada comando alcanza al control plane. También puedes explicar la advertencia que imprime en cada llamada.

## Instala el plugin

**Plugin:** `kubectl-ate` es un solo binario. Cuando está en tu `PATH`, `kubectl` lo ejecuta para cada comando que empieza con `kubectl ate`.

El release publica el binario para Linux y macOS, en amd64 y arm64. No hay build para Windows {{docs}}. Descarga el archivo y su checksum, verifícalo, e instálalo:

```bash
BASE=https://github.com/agent-substrate/substrate/releases/download/v1.0.0
curl -LO $BASE/kubectl-ate-linux-amd64
curl -LO $BASE/kubectl-ate-linux-amd64.sha256
shasum -a 256 -c kubectl-ate-linux-amd64.sha256
mkdir -p ~/.local/bin
install -m 0755 kubectl-ate-linux-amd64 ~/.local/bin/kubectl-ate
```

En un Mac con Apple silicon, el archivo es `kubectl-ate-darwin-arm64`. Si tienes el checkout y Go, puedes compilar el plugin desde el tag:

```bash
go install ./cmd/kubectl-ate
```

`kubectl` encuentra el plugin solo en tu `PATH`. Comprueba que `~/.local/bin` esté en él, o el directorio `$(go env GOPATH)/bin` cuando uses `go install`.

**Medimos** la compilación una vez en un guest de servidor x86 con 16 vCPU y 23 GB. `go install` tomó 5 s después de la instalación del control plane, porque los módulos de Go ya estaban en disco. En nuestras ejecuciones siempre compilamos el plugin desde el tag. Verificamos que ambos archivos de release existen, y no medimos la descarga.

Comprueba la versión antes de seguir:

```bash
kubectl ate --version
```

## Cómo un comando alcanza al control plane

`kubectl ate` no le pide actores a la API de Kubernetes. Usa tu kubeconfig para abrir un port-forward al Service `api` en el namespace `ate-system`. Sin `--token-file`, también usa el kubeconfig para solicitar un token para la ServiceAccount compartida `ate-client`. Luego envía una petición gRPC a través de ese port-forward a `ate-api-server`, y `ate-api-server` responde desde Postgres {{code}}. [La Figura 2.2](#fig-2-2) muestra ese camino junto al camino de un comando `kubectl` normal.

```figure
id: fig-2-2
kind: flow
title: desde dónde leen kubectl ate y kubectl
claim: kubectl ate lee atespaces, templates, actores, y workers desde Postgres a través de ate-api-server, y kubectl lee solo tres custom resources desde etcd.
caption: La fila de arriba es cada comando kubectl ate excepto proxy. La fila de abajo es kubectl normal. La caja punteada es la identidad que la fila de arriba usa por defecto. De capture/lab/A-quickstart/50-create-actor.log y capture/lab/A-quickstart/60-state.log.
```

Dos hechos se siguen de la figura.

Primero, cada comando abre su propio port-forward. Así que `kubectl ate` necesita un Kubernetes API server funcional, y tu cuenta necesita el derecho de hacer port-forward dentro de `ate-system`. Con kube-apiserver caído, un comando falla así:

```listing
title: un comando kubectl ate mientras kube-apiserver está caído
source: capture/lab/E-dependency-loss/16-T3-cli-during.txt
lang: text
---
Error: failed to connect to ate-api-server: getting api service: Get "https://127.0.0.1:44015/api/v1/namespaces/ate-system/services/api": EOF
```

Los actores siguieron sirviendo peticiones durante esa caída. Solo el CLI y el proxy fallaron. [La sección 2.3](#s-your-first-actor-and-the-proxy) tiene los números.

Segundo, la flag `--endpoint` omite el port-forward. Un programa dentro del cluster pasa la dirección de `ate-api-server` y le conecta directamente. Su pod debe estar en un namespace con la etiqueta `ate.dev/api-access=true` {{docs}}. Nosotros no pusimos esa etiqueta, y sí vimos la regla de red detrás de ella en la ejecución con kagent. Un pod en `default` no podía alcanzar la API, y un pod en `kagent` sí. [La sección 5.1](#s-client-authentication) tiene esa sonda.

## La advertencia de la identidad compartida

Cada comando en nuestras grabaciones empieza con la misma línea:

```listing
title: el primer actor, creado sin un archivo de token
source: capture/lab/A-quickstart/50-create-actor.log
lang: text
---
Warning: no --token-file given; acting as the shared identity system:serviceaccount:ate-system:ate-client rather than as yourself. Pass --token-file to act as yourself.
ATESPACE           NAME           TEMPLATE                   STATE                   WORKER POD   WORKER IPS   VERSION   AGE
ate-demo-counter   my-counter-1   ate-demo-counter/counter   ACTOR_STATE_SUSPENDED   <none>                    1         0s
```

**Identidad compartida:** la ServiceAccount `ate-client` en `ate-system`. Cuando no pasas un token, el plugin le pide a Kubernetes un token de esa ServiceAccount y se lo envía a `ate-api-server` {{code}}.

La advertencia es correcta, y no debes ignorarla en un cluster compartido. Toda persona y todo script que pueda hacer port-forward dentro de `ate-system` es el mismo llamador para Substrate. Una política de acceso no puede distinguirlos, porque ve un solo nombre.

En un cluster kind en tu propia máquina, la identidad compartida está bien. En un cluster con más de un equipo, dale a cada llamador un token y pásalo con `--token-file`. [La sección 5.1](#s-client-authentication) muestra qué token usar, y [la sección 5.2](#s-access-policies) limita lo que un llamador puede hacer en un atespace.

Nuestros scripts quitaron esa línea de su salida con `grep -v '^Warning: no --token-file'`. Hazlo en un script que analiza una tabla. No lo hagas para personas.

## Los comandos del primer día

Un actor se direcciona por su atespace y su nombre, así que la mayoría de los comandos necesita `-a` con un atespace. No existe ningún atespace por defecto {{docs}}.

| Comando | Qué hace |
|---|---|
| `kubectl ate get actors -a ate-demo-counter` | lista los actores de un atespace |
| `kubectl ate get actors -A` | lista los actores de todos los atespaces |
| `kubectl ate get actor my-counter-1 -a ate-demo-counter -o yaml` | imprime un actor con sus snapshots |
| `kubectl ate create actor my-counter-1 -a ate-demo-counter --template counter` | crea un actor desde un template |
| `kubectl ate suspend actor my-counter-1 -a ate-demo-counter` | escribe un snapshot y libera el worker |
| `kubectl ate resume actor my-counter-1 -a ate-demo-counter` | restaura el actor sobre un worker |
| `kubectl ate revert actor my-counter-1 -a ate-demo-counter` | devuelve un actor crashed a su último snapshot durable |
| `kubectl ate logs actor my-counter-1 -a ate-demo-counter` | imprime los logs del actor en su worker |
| `kubectl ate get workers` | lista los workers con su CPU y memoria usadas |
| `kubectl ate proxy actor my-counter-1 -a ate-demo-counter` | reenvía un puerto local al actor |

`-o json` y `-o yaml` imprimen el objeto completo. Úsalos cuando depures, porque la tabla oculta los snapshots. Este es el actor nuevo como JSON:

```listing
title: el estado de un actor nuevo
source: capture/lab/B-lifecycle/00-actor-before.json
lang: json
note: Recortado del objeto actor. Los metadata y los atributos de versión del sandbox están recortados.
---
  "status": {
    "lastAssignedGeneration": 1,
    "snapshots": [
      {
…
        "durableSnapshot": {
…
          "state": "SNAPSHOT_STORAGE_STATE_COMPLETED"
        },
        "fidelity": "SNAPSHOT_FIDELITY_MEMORY",
        "generation": 1,
        "owner": "SNAPSHOT_OWNER_TAG",
…
    "state": "ACTOR_STATE_SUSPENDED"
```

El actor nunca ha corrido, y ya tiene un snapshot. El owner es un tag, y el tag pertenece al template. [La sección 3.1](#s-actortemplate-and-the-golden-snapshot) explica ese snapshot. [La referencia de comandos](#s-ref-kubectl-ate) lista cada comando y flag.

## Tres errores que cometimos

**`-A` en workers.** Un worker pertenece a un namespace de Kubernetes y no a un atespace. La flag que funciona para actores falla para workers:

```listing
title: -A no es una flag de get worker
source: capture/lab/A-quickstart/60-state.log
lang: text
note: El resto del texto de uso está recortado.
---
Error: unknown flag "-A"
…
  -a, --atespace string        filter worker pods hosting actors in a specific atespace
…
  -n, --namespace string       scope output to a specific Kubernetes namespace
```

Ejecuta `kubectl ate get workers` sin ninguna flag para ver todos los workers.

**`kubectl get` para un actor.** `kubectl get actor` y `kubectl get actortemplate` no devuelven nada, porque esos objetos no son custom resources. `kubectl get workerpool` sí funciona, porque un WorkerPool es uno {{docs}}.

**Una flag de una guía antigua.** Las guías de v0.x crean un actor con `--template-ref`. En v1.0.0 la flag es `--template` {{code}}. [La sección 8.4](#s-upgrade-and-stale-advice) lista los otros cambios.

```takeaways
- Instala el binario de release de kubectl-ate y verifica su checksum, o compílanlo desde el tag.
- Usa kubectl ate para actores, templates, y workers, y kubectl normal para WorkerPools.
- Pasa -a con un atespace en cada comando de actor.
- Pasa --token-file en cualquier cluster que use más de una persona.
- Usa -o yaml cuando depures un actor, porque la tabla oculta sus snapshots.
```

Sources: capture/lab/A-quickstart/50-create-actor.log, capture/lab/A-quickstart/60-state.log, capture/lab/A-quickstart/02-steps.tsv, capture/lab/summary/install-steps.json, capture/lab/B-lifecycle/00-actor-before.json, capture/lab/E-dependency-loss/16-T3-cli-during.txt, capture/lab/_scripts/g6-switch-agw.sh, capture/lab/_scripts/m1-crossbuild.sh; docs/reference/kubectl-ate.md, docs/dev/releasing.md, docs/guides/authentication.md, cmd/kubectl-ate/internal/cmd, and internal/ateclient/builder.go at v1.0.0.