# Comandos de kubectl ate

> El plugin `kubectl ate` en v1.0.0 tiene 11 verbos sobre siete recursos, y la mayoría de los comandos son una llamada a la API de Substrate.

El plugin es el binario `kubectl-ate`. Encuentra `ate-api-server` a través de tu kubeconfig y abre un port-forward por cada comando, a menos que pases `--endpoint`. [La sección 2.2](#s-kubectl-ate) muestra cómo instalarlo y usarlo. En nuestras ejecuciones lo construimos desde el checkout con `go install ./cmd/kubectl-ate`.

Tres clases de comando hacen más o menos que una llamada. `logs actor` también lee los logs del pod worker a través de la API de Kubernetes. `proxy actor` envía su tráfico a través de `atenet-router` y no a través de `ate-api-server`. Los comandos `admin` escriben Secrets de Kubernetes y no llaman a la API de Substrate.

## Flags globales

```listing
title: el texto de ayuda de un comando, con los flags globales
source: capture/lab/A-quickstart/60-state.log
lang: text
note: La salida de un comando incorrecto en nuestro primer run, kubectl ate get worker -A. El CLI imprimió el error y luego esta ayuda.
---
Error: unknown flag "-A"

Usage:
  kubectl-ate get worker [worker-name ...] [flags]

Aliases:
  worker, workers

Flags:
  -a, --atespace string        filter worker pods hosting actors in a specific atespace
  -h, --help                   help for worker
  -n, --namespace string       scope output to a specific Kubernetes namespace
      --sandbox-class string   filter by sandbox class (e.g. gvisor, microvm)
  -l, --selector string        filter by worker pool labels

Global Flags:
      --context string      kubeconfig context to use
      --endpoint string     manual override for the gRPC target (e.g., localhost:8080); if omitted, automatically port-forwards
      --kubeconfig string   path to the kubeconfig file
  -o, --output string       output format: table, json, or yaml (default "table")
      --preview             allow the use of preview features enabled on the server
      --token-file string   path to a bearer token for ate-api authentication, or - for stdin (defaults to a Kubernetes ServiceAccount token)
      --trace               enable tracing for the request
  -v, --verbose count       output verbosity; may be repeated (e.g. -v, -vv, -vvvvv)
```

| Flag | Úsalo cuando |
|---|---|
| `--context` | la máquina tiene más de un cluster. Un contexto incorrecto envía el comando a un cluster sin Substrate. |
| `--endpoint` | mantienes un port-forward abierto y ejecutas muchos comandos |
| `--token-file` | actúas como tu propia identidad. Sin él el CLI usa un ServiceAccount compartido e imprime una advertencia, como explica [la sección 5.1](#s-client-authentication). |
| `-o yaml` | necesitas el `uid`, la `version`, o los snapshots de un objeto |
| `--preview` | el servidor tiene una característica preview encendida y quieres usarla |
| `--version` | quieres la versión del plugin. Es un flag del comando root solamente, así que el texto de ayuda de un subcomando arriba no lo lista. No tiene forma corta `-v`, porque `-v` significa `--verbose`. |

## Actores

| Comando | Flags | Qué hace |
|---|---|---|
| `get actor [name ...]` | `-a`, `-A` | Lista actores en un atespace o en todos, o imprime los nombrados. |
| `create actor <name>` | `--template`, `-a`, `--tag` | Crea un actor suspendido desde un template o desde un tag. `--template` toma `atespace/name` o un nombre. |
| `update actor <name>` | `-a`, `--template`, `--worker-selector` | Apunta al actor hacia otro template, o cambia su worker selector. |
| `suspend actor <name>` | `-a`, `--mode` | Suspende. `--mode` es `async` por defecto, o `sync`. |
| `resume actor <name>` | `-a` | Restaura sin una petición. |
| `revert actor <name>` | `-a` | Devuelve al actor a su snapshot durable. |
| `delete actor <name>` | `-a` | Borra al actor en cualquier estado. |
| `logs actor <name>` | `-a`, `-f`, `-c`, `--source` | Imprime logs. `--source` es `all`, `containers`, o `lifecycle`. `-c _sandbox` imprime el log del runtime de sandbox. |
| `proxy actor <name> [[local:]remote ...]` | `-a`, `--address` | Abre un puerto local que reenvía al actor a través del router. Escucha en `127.0.0.1` por defecto. |

## Templates, tags, y atespaces

| Comando | Flags | Qué hace |
|---|---|---|
| `get actor-template [name ...]` | `-a`, `-A` | Lista o imprime templates. |
| `create actor-template -f <manifest>` | `-f` | Crea un template desde un archivo JSON o YAML, o desde entrada estándar con `-`. |
| `delete actor-template <name>` | `-a` | Borra el template y su golden snapshot. |
| `get tag [name ...]` | `-a`, `-A` | Lista o imprime tags. |
| `create tag <name>` | `-a`, `--actor`, `--scope` | Etiqueta el snapshot de un actor suspendido. `--scope` es `atespace` o `published`. |
| `update tag <name>` | `-a`, `--scope` | Cambia el scope. |
| `delete tag <name>` | `-a` | Borra el tag y su snapshot. |
| `get atespace [name ...]` | ninguno | Lista o imprime atespaces. |
| `create atespace <name>` | ninguno | Crea un atespace. |
| `delete atespace <name>` | ninguno | Borra un atespace vacío. |

El CLI no tiene un comando que actualice un template. Para cambiar uno, crea un template con un nombre nuevo y apunta los actores hacia él con `update actor --template`.

## Políticas de egress y políticas de acceso

| Comando | Flags | Qué hace |
|---|---|---|
| `get egress-policy <actor>` | `-a` | Imprime la política de un actor. |
| `create egress-policy <actor> -f <manifest>` | `-a`, `-f` | Crea la política. |
| `update egress-policy <actor> -f <manifest>` | `-a`, `-f` | Reemplaza la política. El manifest debe traer `metadata.uid` y `metadata.version`. |
| `delete egress-policy <actor>` | `-a`, `--uid`, `--version` | Borra la política, con precondiciones opcionales. |
| `get access-policy` | `-a` o `--global` | Imprime la política de acceso de un atespace, o la global. |
| `create access-policy -f <manifest>` | `-a` o `--global`, `-f` | Crea la política. |
| `update access-policy -f <manifest>` | `-a` o `--global`, `-f` | Reemplaza la política. |
| `delete access-policy` | `-a`, `--uid`, `--version` | Borra la política de un atespace. La política global no tiene borrado. |

## Workers

| Comando | Flags | Qué hace |
|---|---|---|
| `get worker [name ...]` | `-n`, `-a`, `-l`, `--sandbox-class` | Lista workers con estado, actores, CPU, y memoria contra la capacidad. |
| `top worker` | `-n`, `-a`, `-l`, `--sandbox-class` | Imprime el uso de CPU y de memoria de los workers. |

Los workers no tienen atespace. `get workers` lista los workers de todos los namespaces Kubernetes por defecto, y `get workers -A` falla con `unknown flag "-A"`. Los flags `-n` y `-l` angostan la lista, y `-a` conserva solo los workers que hospedan un actor de ese atespace.

## Comandos admin

Estos comandos leen y escriben Secrets de Kubernetes directamente. Toman `--name` y `--secret-namespace`.

| Comando | Flags | Qué hace |
|---|---|---|
| `admin make-ca-pool` | `--ca-id`, `--key-type`, `--validity` | Crea un pool con una CA. El tipo de clave es `ECDSAP256` por defecto, y la validez es 365 días. |
| `admin make-jwt-pool` | `--alg`, `--key-id` | Crea el pool que firma los JWT de actor. El algoritmo es `ES256` por defecto, o `RS256`. |
| `admin list-jwt-keys` | ninguno | Lista las claves de un pool. |
| `admin add-jwt-key` | `--alg`, `--key-id` | Agrega una clave que verifica y aún no firma. |
| `admin activate-jwt-key` | `--key-id` | Convierte una clave en la clave de firma. |
| `admin remove-jwt-key` | `--key-id` | Remueve una clave. |

[La sección 5.3](#s-actor-jwts) explica los tokens, y [la sección 8.5](#s-limits-at-v1-0-0) señala que la rotación es manual.

## Comandos que los textos viejos nombran y v1.0.0 no tiene

`kubectl ate pause actor` y el flag `--template-ref` no existen en v1.0.0. [La sección 8.4](#s-upgrade-and-stale-advice) lista los reemplazos.

Sources: cmd/kubectl-ate/internal/cmd/root.go, verbs.go, actor.go, revert_actor.go, proxy.go, actortemplate.go, tag.go, atespace.go, egress_policy.go, access_policy.go, worker.go and admin.go, and docs/reference/kubectl-ate.md at v1.0.0; capture/lab/A-quickstart/60-state.log (the captured help text), capture/lab/B-lifecycle/20-trace-ops.tsv (suspend, resume, revert as run).