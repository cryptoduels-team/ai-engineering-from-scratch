# sbx secret set, sbx secret import y sbx secret set-custom

> Un secreto nunca entra a la VM: el agente ve un centinela, el keychain del host guarda el valor, y el proxy lo intercambia en las peticiones al host vinculado.

Exportaste `ANTHROPIC_API_KEY` en `~/.zshrc`, como decía un tutorial de 2026, y el agente dentro de la sandbox sigue sin llave. Desde v0.35.0 el entorno del host no se lee {{rel-sbx v0.35.0}} ([conflicto C7](#s-ref-sources-and-the-conflicts-register)). `-e KEY` pasa una variable simple, no un secreto, y los tres comandos `sbx secret` son la única puerta de entrada.

Al terminar esta sección puedes guardar el secreto de un servicio, vincular uno personalizado a un host y leer lo que el proxy envió.

## Secretos de servicio

**Secreto de servicio:** un valor guardado bajo uno de 13 nombres de servicio, `anthropic, copilot, cursor, devin, droid, github, google, groq, mistral, nebius, openai, openrouter, xai` {{help-sbx sbx secret set}}, dos más que la tabla de las docs ([conflicto C21](#s-ref-sources-and-the-conflicts-register)). El valor viene de `-t`, de stdin, de `--command` o de `--ref` con una referencia `op://` de 1Password o un ARN de AWS Secrets Manager. `--oauth` es la quinta fuente, y en local solo funciona para `openai` en el scope global {{help-sbx sbx secret set}} ([conflicto C22](#s-ref-sources-and-the-conflicts-register)). El OAuth de Anthropic viene del inicio de sesión del propio agente. Desde v0.46.0, un helper de comando corre desde un directorio temporal nuevo en el host {{help-sbx sbx secret set}}, así que una ruta relativa de helper ya no resuelve ([conflicto C38](#s-ref-sources-and-the-conflicts-register)). `--refresh` fija el tiempo de caché, 55 minutos por defecto.

El scope es global salvo que `--sandbox` lo estreche. `secret ls` filtra con `-g`, `--sandbox`, `--service` y `--json`, y `secret rm` toma `--all`, `--placeholder` y `--registry` {{help-sbx sbx secret rm}}. El almacén es el Keychain de macOS, el Credential Manager de Windows o el Secret Service de Linux {{docs-sbx Where secrets are stored}}. Sin keyring, Linux usa un archivo bajo `~/.config/com.docker.sandboxes` en modo `0700`. Las aprobaciones de kits viven aparte de los valores, en `~/.config/sbx/credentials.yaml` {{docs-sbx Credential bindings}}.

**secret import:** lee el entorno del host una sola vez, ofrece cada variable con una vista previa de los últimos 4 caracteres, y toma `--all`, `--force` y `--dry-run` {{help-sbx sbx secret import}}. Un servicio que ya tenga un token OAuth se salta. En el host de la captura no había nada exportado:

```listing
title: un import sin nada que importar
source: capture/out/10-import-dry-run.txt
lang: text
---
$ sbx secret import --dry-run
No credential env vars detected on the host. Set e.g. OPENAI_API_KEY in your shell and re-run, or use `sbx secret set` to enter a value directly.
```

Las credenciales de registry son una tercera clase, "host-only by default", y llegan a una sandbox solo con `--all-sandboxes` o `--sandbox` {{help-sbx sbx secret set}}.

## Lo que ve el agente

Toda variable de servicio dentro de una sandbox es un centinela, y la de GitHub tiene forma de token:

```listing
title: centinelas en el entorno de m101-demo
source: capture/out/04-env.txt
lang: text
note: Se corta toda línea que no sea un centinela o un modo de credencial.
---
ANTHROPIC_API_KEY=proxy-managed
…
GH_TOKEN=gho_sbxproxymanaged000000000000000000000
…
OPENAI_API_KEY=proxy-managed
…
SBX_CRED_ANTHROPIC_MODE=none
SBX_CRED_GITHUB_MODE=none
```

En v0.47.0 existen tres formatos ([conflicto C35](#s-ref-sources-and-the-conflicts-register)): `proxy-managed` para las ocho llaves de providers, `gho_sbxproxymanaged000000000000000000000` para `GH_TOKEN`, y `sbx-cs-<rand>` para secretos personalizados. El de GitHub va en minúsculas, mientras que una demo del 2026-09-04 mostró `GHO_SBX_PROXY_MANAGED` {{talk 2026-09-04 T02}}. No se capturó ninguna petición a GitHub: eso requiere un token real.

## Secretos personalizados y el receptor

**set-custom:** un secreto experimental ligado a objetivos `--host` y a un nombre `--env` en lugar de un servicio {{help-sbx sbx secret set-custom}}. El valor viene de `--value`, `--command` o `--ref`, y `--placeholder sk-{rand}` fija un prefijo a tu elección. Las flags `--header` y `--format` aplican solo con `--cloud`, como dice la ayuda de cada una ([conflicto C34](#s-ref-sources-and-the-conflicts-register)). La captura vinculó `M101_RECV_KEY` a `host.docker.internal` y `localhost`, y levantó un receptor en el host en `127.0.0.1:18080`. Permitió `localhost:18080` para `m101-secret` y encontró `M101_RECV_KEY=sbx-cs-<rand>` dentro ([la captura](manuals/docker-sandboxes-101/capture/out/10-env-sentinel.txt)). Luego envió tres peticiones HTTP simples:

```listing
title: lo que registró el receptor en el host
source: capture/out/10-receiver.log
lang: text
note: La segunda petición, enviada con el placeholder tecleado como literal, se corta. Coincidió con la primera.
---
GET /from-variable HTTP/1.1
Host: localhost:18080
User-Agent: curl/8.18.0
Accept: */*
Authorization: Bearer m101-dummy-receiver-0000
X-Demo: m101-dummy-receiver-0000
Accept-Encoding: gzip
…
GET /no-scheme HTTP/1.1
Host: localhost:18080
…
Authorization: m101-dummy-receiver-0000
```

El receptor vio el valor real en todos los lugares donde aparecía el placeholder: dentro de `Bearer`, en `X-Demo` y como el valor completo de `Authorization`. Su `Host` era `localhost:18080`: el proxy mapea `host.docker.internal` a `localhost` {{docs-sbx Accessing host services from a sandbox}}. Así que el intercambio ocurre sobre HTTP simple, y es un reemplazo de subcadena. Eso zanja [el conflicto C34](#s-ref-sources-and-the-conflicts-register) para los secretos personalizados. El planteamiento de Hacker News de que el secreto debe ser todo el header describe los secretos de servicio, donde el kit declara el header y su formato {{docs-sbx Services declared by kits}}.

La cuarta petición fue a `gateway.docker.internal:18080`, un nombre que está en `NO_PROXY`, así que se saltó el proxy forward. El proxy transparente la bloqueó con `Empty reply from server` y no intercambió nada ([la captura](manuals/docker-sandboxes-101/capture/out/10-swap-curl.txt)). [La figura](#fig-3-6) anima los cuatro pasos. La sandbox existente `m101-demo` no recibió `M101_RECV_KEY` ([la captura](manuals/docker-sandboxes-101/capture/out/10-env-existing.txt)), así que una variable personalizada llega solo a sandboxes nuevas. La eliminación es inmediata: `sbx secret rm --placeholder sbx-cs-<rand> -f` imprimió `Applied secret updates for <n> running sandbox(es)` ([la captura](manuals/docker-sandboxes-101/capture/out/10-secret-rm.txt)).

## El agente SSH

Un camino de credenciales sí cruza el límite. El forwarding del agente SSH viene activo por defecto {{docs-sbx Credential isolation}}, y el guest muestra `SSH_AUTH_SOCK=/run/ssh-agent.sock` con `SSH_AUTH_SOCK_GATEWAY=gateway.docker.internal:3129` ([la captura](manuals/docker-sandboxes-101/capture/out/04-env.txt)). Las llaves se quedan en el host, y cualquier proceso de adentro puede pedirle a ese agente que firme. `ssh.agentForwardingEnabled` en `sbx settings list` lo desactiva, seguido de `sbx daemon restart` {{docs-sbx SSH agent}}. Los secretos MCP también se quedan en el host, bajo `mcp:<server>:client_secret`, como explica [sbx mcp add](#s-sbx-mcp-add-load-and-static-mcp).

```figure
id: fig-3-6
kind: sequence
title: un secreto personalizado del keychain al receptor
claim: La sandbox solo guarda sbx-cs-<rand>; el proxy forward lo intercambia por el valor almacenado en el host vinculado, y una conexión directa no recibe ningún intercambio.
caption: Lee de arriba a abajo. Las líneas de vida son la CLI de sbx, el almacén de secretos, m101-secret, el proxy forward y el receptor en 127.0.0.1:18080. Las flechas sólidas en verde azulado son escrituras al almacén. La flecha discontinua en rosa es la conexión directa que bloquea el proxy transparente. De capture/out/10-set-custom.txt, 10-env-sentinel.txt, 10-swap-curl.txt y 10-receiver.log.
```

```takeaways
- Guarda llaves con `sbx secret set` o `sbx secret import`, nunca con `-e KEY`.
- Espera `proxy-managed` o `sbx-cs-<rand>` adentro, y prueba una vinculación contra un receptor del host.
- Vincula un secreto personalizado a hosts exactos, porque el proxy reemplaza el placeholder en cualquier parte de la petición.
- Desactiva `ssh.agentForwardingEnabled` para un agente al que no dejarías firmar con tu llave.
```

Sources: help-sbx sbx secret, sbx secret set, sbx secret import, sbx secret ls, sbx secret rm, sbx secret set-custom (research/sources/help-sbx.md); docs-sbx Manage credentials, Isolation layers, Usage (research/sources/docs-sandboxes.md); rel-sbx v0.35.0, v0.46.0 (research/sources/sbx-releases.md); research/conflicts-register.md rows C7, C21, C22, C34, C35, C38; talk T02 (2026-09-04), HN01 (2026-08-10) from research/plan.md; capture/out/04-env.txt, 10-set-custom.txt, 10-secret-ls.json, 10-env-existing.txt, 10-secret-create.txt, 10-env-sentinel.txt, 10-swap-curl.txt, 10-receiver.log, 10-policy-log.json, 10-placeholder.txt, 10-import-dry-run.txt, 10-secret-rm.txt