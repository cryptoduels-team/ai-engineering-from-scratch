---
id: docker-sandboxes
title: Docker Sandboxes for Agents
code: DS
subtitle: Run an agent in a microVM, control its network and keys, get its commits back. sbx 0.47.0, docker-agent 1.149.0.
hue: 210
sources: manuals/docker-sandboxes-101
source_hash: 27c0ba82cd494898
---

## Qué corre dónde
type: architecture
from: manuals/docker-sandboxes-101/sections/1-1-sbx-and-docker-agent.md, manuals/docker-sandboxes-101/sections/2-2-sbx-exec-cp-and-ports.md, manuals/docker-sandboxes-101/sections/3-4-sbx-policy-log-and-the-proxy.md, manuals/docker-sandboxes-101/sections/3-5-sbx-secret-set-import-and-set-custom.md, manuals/docker-sandboxes-101/sections/2-4-sandboxd-diagnose-and-reset.md

```arch
node | cli | 1,1 | sbx CLI | host
node | daemon | 2,1 | sandboxd | sandboxd.sock, daemon.log
node | keys | 3,1 | Secret store | macOS Keychain
node | vm | 1,2 | Sandbox microVM | own kernel, private Docker Engine
node | agent | 2,2 | Agent | user agent, uid 1000
node | proxy | 3,2 | Forward proxy | gateway.docker.internal:3128
node | ws | 1,3 | Workspace | virtiofs, same absolute path
node | net | 3,3 | Allowed hosts | policy rules
edge | cli | daemon | socket
edge | daemon | vm | starts
edge | vm | agent | runs
edge | agent | proxy | HTTPS_PROXY
edge | keys | proxy | swap
edge | proxy | net | allowed
edge | vm | ws | mount
```

## Una request sale de la sandbox
type: flow
from: manuals/docker-sandboxes-101/sections/2-1-sbx-run-create-stop-and-rm.md, manuals/docker-sandboxes-101/sections/3-3-sbx-policy-init-allow-deny-and-check-network.md, manuals/docker-sandboxes-101/sections/3-4-sbx-policy-log-and-the-proxy.md, manuals/docker-sandboxes-101/sections/3-5-sbx-secret-set-import-and-set-custom.md

1. **sbx create**: sandboxd tira la plantilla y arranca la microVM.
2. **Agente**: envía la request al forward proxy del host.
3. **Authorizer**: un deny que coincide gana. Sin allow coincidente es deny implícito.
4. **Bloqueada**: el proxy responde 403 dentro del TLS con "Approval required".
5. **Permitida**: el proxy tunela el host como `forward-bypass`.
6. **Secreto ligado**: el proxy cambia el sentinel por el valor guardado.
7. **policy log**: una fila por host con tipo de proxy y regla.

## Ciclo de vida de la sandbox
type: task-table
from: manuals/docker-sandboxes-101/capture/out/04-create.txt, manuals/docker-sandboxes-101/capture/out/07-template-save.txt, manuals/docker-sandboxes-101/capture/out/06-cp.txt, manuals/docker-sandboxes-101/capture/out/05-ports.txt, manuals/docker-sandboxes-101/capture/out/04-stop.txt, manuals/docker-sandboxes-101/capture/out/04-prune.txt, manuals/docker-sandboxes-101/capture/out/04-ls.txt, manuals/docker-sandboxes-101/sections/2-1-sbx-run-create-stop-and-rm.md

| Tarea | Código |
|---|---|
| Crear sobre un repositorio | `sbx create shell <path> --name <name>` |
| Volver a adjuntar | `sbx run --name <name>` |
| Correr un comando como root | `sbx exec -u root <name> sh -c '<cmd>'` |
| Copiar un archivo para adentro | `sbx cp <host-file> <name>:/tmp/in.txt` |
| Publicar un puerto | `sbx ports <name> --publish 18081:8080` |
| Detener y conservar el estado | `sbx stop <name>` |
| Quitar sandboxes detenidas | `sbx prune --force` |

## Secretos, MCP y salud
type: task-table
from: manuals/docker-sandboxes-101/capture/out/10-set-custom.txt, manuals/docker-sandboxes-101/capture/out/10-import-dry-run.txt, manuals/docker-sandboxes-101/capture/out/11-mcp-add.txt, manuals/docker-sandboxes-101/capture/out/11-load.txt, manuals/docker-sandboxes-101/capture/out/02-daemon-status.txt, manuals/docker-sandboxes-101/capture/out/02-diagnose.txt, manuals/docker-sandboxes-101/capture/out/07-template-save.txt, manuals/docker-sandboxes-101/capture/out/27-sandbox-run.txt

| Tarea | Código |
|---|---|
| Ligar un secreto a hosts | `sbx secret set-custom --host <host> --env <VAR> --value <value>` |
| Buscar claves en el env del host | `sbx secret import --dry-run` |
| Registrar un servidor MCP | `sbx mcp add <name> --url <url>` |
| Adjuntarlo a una sandbox | `sbx mcp load <name> --sandbox <sandbox>` |
| Correr las 13 comprobaciones | `sbx diagnose` |
| Guardar una plantilla | `sbx template save <name> <tag> --output <file>.tar` |
| Correr un archivo de agente en una sandbox | `docker-agent run --sandbox --exec <agent-file> '<prompt>'` |

## Ida y vuelta en modo clone
type: annotated-code
lang: bash
from: manuals/docker-sandboxes-101/capture/out/08-clone-create.txt, manuals/docker-sandboxes-101/capture/out/08-clone-host.txt, manuals/docker-sandboxes-101/capture/out/08-clone-rm.txt, manuals/docker-sandboxes-101/sections/3-2-clone-and-run-sandbox-source.md, manuals/docker-sandboxes-101/sections/2-1-sbx-run-create-stop-and-rm.md

```bash
sbx create --clone shell <repo> \  # private clone, host repo read-only
  --name <name>  # source at /run/sandbox/source
sbx exec <name> sh -c '<edit and git commit>'  # agent commits in the clone
git -C <repo> remote -v  # sbx added sandbox-<name>
git -C <repo> fetch sandbox-<name>  # bring the commits back
sbx rm --force <name>  # VM, state and scoped secrets go
```

## Depura un host bloqueado
type: annotated-code
lang: bash
from: manuals/docker-sandboxes-101/capture/out/03-policy-init.txt, manuals/docker-sandboxes-101/capture/out/09-create.txt, manuals/docker-sandboxes-101/capture/out/09-blocked-by-rule.txt, manuals/docker-sandboxes-101/capture/out/09-policy-log.txt, manuals/docker-sandboxes-101/capture/out/09-allow.txt, manuals/docker-sandboxes-101/capture/out/09-rm-allow.txt, manuals/docker-sandboxes-101/capture/run.py

```bash
sbx policy init balanced  # once, before the first sandbox
sbx create shell --name m101-policy  # no workspace mount
sbx exec m101-policy sh -c \
  'curl -sS --max-time 10 https://example.com'  # Approval required
sbx policy log m101-policy  # forward, default deny
sbx policy allow network \
  --sandbox m101-policy example.com  # rule for one sandbox
sbx policy check network example.com \
  --sandbox m101-policy --verbose --json  # read allowed, rule
```

## Lo que el agente ve por dentro
type: command-table
from: manuals/docker-sandboxes-101/capture/out/04-env.txt, manuals/docker-sandboxes-101/capture/out/10-env-sentinel.txt, manuals/docker-sandboxes-101/capture/out/09-policy-log.txt, manuals/docker-sandboxes-101/sections/3-4-sbx-policy-log-and-the-proxy.md, manuals/docker-sandboxes-101/sections/3-3-sbx-policy-init-allow-deny-and-check-network.md

| Comando | Qué hace |
|---|---|
| `HTTPS_PROXY=http://gateway.docker.internal:3128` | Forward proxy para HTTP y HTTPS |
| `ANTHROPIC_API_KEY=proxy-managed` | Sentinel. La clave real queda en el host |
| `M101_RECV_KEY=sbx-cs-<rand>` | Marcador de un secreto custom |
| `SSH_AUTH_SOCK=/run/ssh-agent.sock` | SSH agent del host, reenviado por defecto |
| `forward-bypass` | Tipo de proxy del log. Túnel, sin inspección |
| `transparent` | Tipo de proxy del log. Otro TCP, sin inyección |
| `"deny_kind": "explicit"` | Una regla lo denegó. `implicit` significa sin allow |

## Valores por defecto
type: defaults
from: manuals/docker-sandboxes-101/sections/r-1-sbx-commands.md, manuals/docker-sandboxes-101/sections/r-3-settings-keys-environment-variables-and-paths.md

| Ajuste | Defecto | Nota |
|---|---|---|
| `--name` | `<agent>-<workdir>` | Ponlo, para que dos agentes se separen |
| `-m, --memory` | 50% de la memoria del host | Acotado entre 512 MiB y 32 GiB |
| `--pull` | `always` | También `missing` o `never` |
| `--skills` | `readonly` | También `off` o `readwrite` |
| `secret set --refresh` | `55m` | Refresco para una fuente dinámica |
| `ssh.agentForwardingEnabled` | `true` | Apágalo para agentes que no confíes |
| `sandbox.disk.dockerVolume` | `10g` | Tamaño de `/var/lib/docker` |
| `kit.allowedSources` | `["docker.io/"]` | Orígenes remotos de kit permitidos |

## Conceptos clave
type: concepts
from: manuals/docker-sandboxes-101/sections/r-8-glossary-and-index-of-figures.md, manuals/docker-sandboxes-101/sections/3-3-sbx-policy-init-allow-deny-and-check-network.md

- **Sandbox**: una microVM con su propio kernel y un Docker Engine privado.
- **Modo clone**: `--clone`. El agente trabaja en un clone privado. Los commits vuelven por un remote.
- **Preset**: `allow-all`, `balanced` o `deny-all`, se pone una vez con `sbx policy init`.
- **Alcance de política**: `global` para todas las sandboxes, o una sandbox con `--sandbox`.
- **Deny gana**: una regla deny precede a un allow del mismo host.
- **Sentinel**: el marcador que el agente ve en lugar de un secreto.

## Solución de problemas
type: troubleshooting
from: manuals/docker-sandboxes-101/capture/out/09-blocked.txt, manuals/docker-sandboxes-101/capture/out/05-ports-curl.txt, manuals/docker-sandboxes-101/capture/out/06-cp.txt, manuals/docker-sandboxes-101/capture/out/09-deny-conflict.txt, manuals/docker-sandboxes-101/capture/out/09-rm-allow.txt, manuals/docker-sandboxes-101/capture/out/07-template-save.txt, manuals/docker-sandboxes-101/sections/2-2-sbx-exec-cp-and-ports.md, manuals/docker-sandboxes-101/sections/3-5-sbx-secret-set-import-and-set-custom.md, manuals/docker-sandboxes-101/sections/3-2-clone-and-run-sandbox-source.md, manuals/docker-sandboxes-101/sections/2-4-sandboxd-diagnose-and-reset.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| `Approval required for example.com:443.` | Ninguna regla allow coincide | `sbx policy allow network --sandbox <name> <host>` |
| curl a `::1` falla con exit 7 | Puerto publicado como `tcp4` | Publica `8080/tcp` para ambas familias |
| `copying between sandboxes is not supported` | `cp` necesita lado host | Copia a través del host |
| Deny `conflicts with existing allow rule` | Allow y deny en un mismo alcance | Primero `sbx policy rm network --id <uuid>` |
| Sin API key desde `~/.zshrc` | El env del host no se lee desde v0.35.0 | `sbx secret set` o `sbx secret import` |
| `ensure daemon: daemon exited unexpectedly` | Problema de sandboxd | `sbx daemon status --json`, lee `daemon.log` |

## Preguntas
type: qa
from: manuals/docker-sandboxes-101/sections/1-1-sbx-and-docker-agent.md, manuals/docker-sandboxes-101/sections/2-1-sbx-run-create-stop-and-rm.md, manuals/docker-sandboxes-101/sections/3-4-sbx-policy-log-and-the-proxy.md, manuals/docker-sandboxes-101/sections/3-5-sbx-secret-set-import-and-set-custom.md, manuals/docker-sandboxes-101/sections/3-2-clone-and-run-sandbox-source.md

- **¿Necesito Docker Desktop?** No. Necesitas `sbx login`. Los contenedores del agente nunca aparecen en el `docker ps` del host.
- **¿stop o rm?** `sbx stop` conserva el estado. `sbx rm` borra la sandbox, su estado y sus secretos con alcance.
- **¿Un allow del host bloquea un upload de gist?** No. Un allow del host deja pasar cualquier método, ruta y body.
- **¿El agente ve mi clave?** No. Ve `proxy-managed`. El proxy añade la clave después de la VM.

## Consejos
type: tips
from: manuals/docker-sandboxes-101/sections/2-1-sbx-run-create-stop-and-rm.md, manuals/docker-sandboxes-101/sections/3-3-sbx-policy-init-allow-deny-and-check-network.md, manuals/docker-sandboxes-101/sections/3-5-sbx-secret-set-import-and-set-custom.md, manuals/docker-sandboxes-101/sections/2-4-sandboxd-diagnose-and-reset.md, manuals/docker-sandboxes-101/sections/2-2-sbx-exec-cp-and-ports.md

- Pon memoria, puertos, skills y servidores MCP estáticos al crear. Un re-adjuntado los ignora.
- Corre `sbx prune --dry-run` antes de un prune.
- Añade reglas estrechas con `--sandbox`. Guarda las reglas globales para hosts que necesite cada agente.
- Guarda claves con `sbx secret set`, nunca con `-e KEY`.
- Liga un secreto custom a hosts exactos. El proxy reemplaza el marcador en cualquier parte.
