---
id: docker-sandboxes
title: Docker Sandboxes for Agents
code: DS
subtitle: Ejecuta un agente en una microVM, controla su red y sus claves, recupera sus commits. sbx 0.47.0, docker-agent 1.149.0.
hue: 210
sources: manuals/docker-sandboxes-101
source_hash: 27c0ba82cd494898
---

## Dónde se ejecuta cada componente
type: architecture
from: manuals/docker-sandboxes-101/sections/1-1-sbx-and-docker-agent.md, manuals/docker-sandboxes-101/sections/2-2-sbx-exec-cp-and-ports.md, manuals/docker-sandboxes-101/sections/3-4-sbx-policy-log-and-the-proxy.md, manuals/docker-sandboxes-101/sections/3-5-sbx-secret-set-import-and-set-custom.md, manuals/docker-sandboxes-101/sections/2-4-sandboxd-diagnose-and-reset.md

```arch
node | cli | 1,1 | CLI de sbx | anfitrión
node | daemon | 2,1 | sandboxd | sandboxd.sock, daemon.log
node | keys | 3,1 | Almacén de secretos | llavero de macOS
node | vm | 1,2 | MicroVM aislada | kernel propio y Docker Engine privado
node | agent | 2,2 | Agente | usuario agent, uid 1000
node | proxy | 3,2 | Proxy de salida | gateway.docker.internal:3128
node | ws | 1,3 | Espacio de trabajo | virtiofs, misma ruta absoluta
node | net | 3,3 | Hosts permitidos | reglas de la política
edge | cli | daemon | socket
edge | daemon | vm | inicia
edge | vm | agent | ejecuta
edge | agent | proxy | HTTPS_PROXY
edge | keys | proxy | sustituye
edge | proxy | net | permite
edge | vm | ws | monta
```

## Recorrido de una solicitud saliente
type: flow
from: manuals/docker-sandboxes-101/sections/2-1-sbx-run-create-stop-and-rm.md, manuals/docker-sandboxes-101/sections/3-3-sbx-policy-init-allow-deny-and-check-network.md, manuals/docker-sandboxes-101/sections/3-4-sbx-policy-log-and-the-proxy.md, manuals/docker-sandboxes-101/sections/3-5-sbx-secret-set-import-and-set-custom.md

1. **sbx create**: sandboxd descarga la plantilla e inicia la microVM.
2. **Agente**: envía la solicitud al proxy de salida del anfitrión.
3. **Autorización**: una denegación tiene prioridad. Si no hay un permiso aplicable, se deniega el acceso.
4. **Bloqueo**: el proxy responde por TLS con el código 403 y "Approval required".
5. **Permiso**: el proxy abre un túnel al destino con `forward-bypass`.
6. **Secreto vinculado**: el proxy sustituye el marcador por el valor almacenado.
7. **Registro de políticas**: una fila por host con el tipo de proxy y la regla.

## Ciclo de vida del entorno aislado
type: task-table
from: manuals/docker-sandboxes-101/capture/out/04-create.txt, manuals/docker-sandboxes-101/capture/out/07-template-save.txt, manuals/docker-sandboxes-101/capture/out/06-cp.txt, manuals/docker-sandboxes-101/capture/out/05-ports.txt, manuals/docker-sandboxes-101/capture/out/04-stop.txt, manuals/docker-sandboxes-101/capture/out/04-prune.txt, manuals/docker-sandboxes-101/capture/out/04-ls.txt, manuals/docker-sandboxes-101/sections/2-1-sbx-run-create-stop-and-rm.md

| Tarea | Código |
|---|---|
| Crear sobre un repositorio | `sbx create shell <path> --name <name>` |
| Volver a conectarse | `sbx run --name <name>` |
| Ejecutar un comando como root | `sbx exec -u root <name> sh -c '<cmd>'` |
| Copiar un archivo al entorno | `sbx cp <host-file> <name>:/tmp/in.txt` |
| Publicar un puerto | `sbx ports <name> --publish 18081:8080` |
| Detener y conservar el estado | `sbx stop <name>` |
| Eliminar entornos detenidos | `sbx prune --force` |

## Secretos, MCP y diagnóstico
type: task-table
from: manuals/docker-sandboxes-101/capture/out/10-set-custom.txt, manuals/docker-sandboxes-101/capture/out/10-import-dry-run.txt, manuals/docker-sandboxes-101/capture/out/11-mcp-add.txt, manuals/docker-sandboxes-101/capture/out/11-load.txt, manuals/docker-sandboxes-101/capture/out/02-daemon-status.txt, manuals/docker-sandboxes-101/capture/out/02-diagnose.txt, manuals/docker-sandboxes-101/capture/out/07-template-save.txt, manuals/docker-sandboxes-101/capture/out/27-sandbox-run.txt

| Tarea | Código |
|---|---|
| Vincular un secreto a varios hosts | `sbx secret set-custom --host <host> --env <VAR> --value <value>` |
| Buscar claves en el entorno del anfitrión | `sbx secret import --dry-run` |
| Registrar un servidor MCP | `sbx mcp add <name> --url <url>` |
| Añadirlo al entorno aislado | `sbx mcp load <name> --sandbox <sandbox>` |
| Ejecutar las 13 comprobaciones | `sbx diagnose` |
| Guardar una plantilla | `sbx template save <name> <tag> --output <file>.tar` |
| Ejecutar un agente en un entorno aislado | `docker-agent run --sandbox --exec <agent-file> '<prompt>'` |

## Flujo de trabajo con un clon
type: annotated-code
lang: bash
from: manuals/docker-sandboxes-101/capture/out/08-clone-create.txt, manuals/docker-sandboxes-101/capture/out/08-clone-host.txt, manuals/docker-sandboxes-101/capture/out/08-clone-rm.txt, manuals/docker-sandboxes-101/sections/3-2-clone-and-run-sandbox-source.md, manuals/docker-sandboxes-101/sections/2-1-sbx-run-create-stop-and-rm.md

```bash
sbx create --clone shell <repo> \  # clon privado, original de solo lectura
  --name <name>  # origen en /run/sandbox/source
sbx exec <name> sh -c '<edit and git commit>'  # el agente confirma cambios en el clon
git -C <repo> remote -v  # sbx añadió sandbox-<name>
git -C <repo> fetch sandbox-<name>  # recupera los commits
sbx rm --force <name>  # borra la VM, su estado y sus secretos
```

## Depura un host bloqueado
type: annotated-code
lang: bash
from: manuals/docker-sandboxes-101/capture/out/03-policy-init.txt, manuals/docker-sandboxes-101/capture/out/09-create.txt, manuals/docker-sandboxes-101/capture/out/09-blocked-by-rule.txt, manuals/docker-sandboxes-101/capture/out/09-policy-log.txt, manuals/docker-sandboxes-101/capture/out/09-allow.txt, manuals/docker-sandboxes-101/capture/out/09-rm-allow.txt, manuals/docker-sandboxes-101/capture/run.py

```bash
sbx policy init balanced  # una vez, antes del primer entorno
sbx create shell --name m101-policy  # sin montar el espacio de trabajo
sbx exec m101-policy sh -c \
  'curl -sS --max-time 10 https://example.com'  # Approval required
sbx policy log m101-policy  # proxy de salida, denegación predeterminada
sbx policy allow network \
  --sandbox m101-policy example.com  # regla para un solo entorno
sbx policy check network example.com \
  --sandbox m101-policy --verbose --json  # consulta allowed y rule
```

## Lo que el agente ve por dentro
type: command-table
from: manuals/docker-sandboxes-101/capture/out/04-env.txt, manuals/docker-sandboxes-101/capture/out/10-env-sentinel.txt, manuals/docker-sandboxes-101/capture/out/09-policy-log.txt, manuals/docker-sandboxes-101/sections/3-4-sbx-policy-log-and-the-proxy.md, manuals/docker-sandboxes-101/sections/3-3-sbx-policy-init-allow-deny-and-check-network.md

| Comando | Qué hace |
|---|---|
| `HTTPS_PROXY=http://gateway.docker.internal:3128` | Proxy de salida para HTTP y HTTPS |
| `ANTHROPIC_API_KEY=proxy-managed` | Marcador. La clave real queda en el anfitrión |
| `M101_RECV_KEY=sbx-cs-<rand>` | Marcador de un secreto personalizado |
| `SSH_AUTH_SOCK=/run/ssh-agent.sock` | Agente SSH del anfitrión, reenviado por defecto |
| `forward-bypass` | Túnel sin inspección |
| `transparent` | Otro tráfico TCP, sin inyección |
| `"deny_kind": "explicit"` | Denegación por regla. `implicit` indica falta de permiso |

## Valores por defecto
type: defaults
from: manuals/docker-sandboxes-101/sections/r-1-sbx-commands.md, manuals/docker-sandboxes-101/sections/r-3-settings-keys-environment-variables-and-paths.md

| Ajuste | Valor predeterminado | Nota |
|---|---|---|
| `--name` | `<agent>-<workdir>` | Distingue los agentes por nombre |
| `-m, --memory` | 50% de la memoria del host | Acotado entre 512 MiB y 32 GiB |
| `--pull` | `always` | También `missing` o `never` |
| `--skills` | `readonly` | También `off` o `readwrite` |
| `secret set --refresh` | `55m` | Actualización de una fuente dinámica |
| `ssh.agentForwardingEnabled` | `true` | Desactívalo si no confías en el agente |
| `sandbox.disk.dockerVolume` | `10g` | Tamaño de `/var/lib/docker` |
| `kit.allowedSources` | `["docker.io/"]` | Orígenes remotos de kit permitidos |

## Conceptos clave
type: concepts
from: manuals/docker-sandboxes-101/sections/r-8-glossary-and-index-of-figures.md, manuals/docker-sandboxes-101/sections/3-3-sbx-policy-init-allow-deny-and-check-network.md

- **Entorno aislado (sandbox)**: microVM con núcleo propio y Docker Engine privado.
- **Clonación**: con `--clone`, el agente trabaja en un clon privado. Recupera los commits desde un remoto.
- **Perfil**: configura `allow-all`, `balanced` o `deny-all` una vez con `sbx policy init`.
- **Alcance**: `global` para todos los entornos o `--sandbox` para uno solo.
- **Prioridad**: una regla deny prevalece sobre una regla allow para el mismo host.
- **Marcador**: valor que el agente ve en lugar del secreto.

## Solución de problemas
type: troubleshooting
from: manuals/docker-sandboxes-101/capture/out/09-blocked.txt, manuals/docker-sandboxes-101/capture/out/05-ports-curl.txt, manuals/docker-sandboxes-101/capture/out/06-cp.txt, manuals/docker-sandboxes-101/capture/out/09-deny-conflict.txt, manuals/docker-sandboxes-101/capture/out/09-rm-allow.txt, manuals/docker-sandboxes-101/capture/out/07-template-save.txt, manuals/docker-sandboxes-101/sections/2-2-sbx-exec-cp-and-ports.md, manuals/docker-sandboxes-101/sections/3-5-sbx-secret-set-import-and-set-custom.md, manuals/docker-sandboxes-101/sections/3-2-clone-and-run-sandbox-source.md, manuals/docker-sandboxes-101/sections/2-4-sandboxd-diagnose-and-reset.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| `Approval required for example.com:443.` | Ninguna regla allow coincide | `sbx policy allow network --sandbox <name> <host>` |
| curl a `::1` devuelve el código 7 | Puerto publicado como `tcp4` | Publica `8080/tcp` para ambas familias |
| `copying between sandboxes is not supported` | `cp` requiere el anfitrión | Copia a través del host |
| Deny `conflicts with existing allow rule` | Reglas opuestas en el mismo ámbito | Primero `sbx policy rm network --id <uuid>` |
| Falta la clave de API de `~/.zshrc` | Desde v0.35.0 no se lee el entorno del anfitrión | `sbx secret set` o `sbx secret import` |
| `ensure daemon: daemon exited unexpectedly` | Problema de sandboxd | `sbx daemon status --json`, lee `daemon.log` |

## Preguntas
type: qa
from: manuals/docker-sandboxes-101/sections/1-1-sbx-and-docker-agent.md, manuals/docker-sandboxes-101/sections/2-1-sbx-run-create-stop-and-rm.md, manuals/docker-sandboxes-101/sections/3-4-sbx-policy-log-and-the-proxy.md, manuals/docker-sandboxes-101/sections/3-5-sbx-secret-set-import-and-set-custom.md, manuals/docker-sandboxes-101/sections/3-2-clone-and-run-sandbox-source.md

- **¿Necesito Docker Desktop?** No. Necesitas `sbx login`. Los contenedores del agente nunca aparecen en el `docker ps` del host.
- **¿stop o rm?** `sbx stop` conserva el estado. `sbx rm` borra la sandbox, su estado y los secretos asociados.
- **¿Permitir un host impide subir archivos a Gist?** No. El permiso admite cualquier método, ruta y cuerpo de solicitud.
- **¿El agente ve mi clave?** No. Ve `proxy-managed`. El proxy añade la clave después de la VM.

## Consejos
type: tips
from: manuals/docker-sandboxes-101/sections/2-1-sbx-run-create-stop-and-rm.md, manuals/docker-sandboxes-101/sections/3-3-sbx-policy-init-allow-deny-and-check-network.md, manuals/docker-sandboxes-101/sections/3-5-sbx-secret-set-import-and-set-custom.md, manuals/docker-sandboxes-101/sections/2-4-sandboxd-diagnose-and-reset.md, manuals/docker-sandboxes-101/sections/2-2-sbx-exec-cp-and-ports.md

- Configura memoria, puertos, habilidades y servidores MCP estáticos al crear el entorno. Al reconectar no se aplican cambios.
- Ejecuta `sbx prune --dry-run` antes de eliminar entornos.
- Limita las reglas con `--sandbox`. Reserva las globales para los hosts que necesiten todos los agentes.
- Guarda claves con `sbx secret set`, nunca con `-e KEY`.
- Vincula cada secreto personalizado a hosts concretos. El proxy sustituye el marcador donde aparezca.
