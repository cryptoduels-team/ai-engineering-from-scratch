# kit-tck, sbx diagnose y las afirmaciones que verificó este manual

> Toda afirmación que este manual repite de las páginas de Docker o de la comunidad se contrastó contra una captura o se marcó sin verificar, y esta sección es el libro de actas.

Una página de proveedor dice que los valores de credenciales nunca entran a la VM {{docs-sbx Security model}}. Un hilo de Hacker News del 2026-08-10 dice que el proxy vuelve a firmar cada certificado, y un podcast del 2026-09-26 dice que nadie auditó el límite.Quieres saber cuál de esas tres cosas verificó alguien. Al terminar esta sección puedes decir qué afirmaciones verificó este manual, con qué archivo, y cuáles solo reporta.

## El libro de actas

Cada fila nombra la afirmación y su fuente, el veredicto y el archivo de captura detrás del veredicto. Un veredicto de confirmado significa que un archivo grabado muestra el comportamiento. Contradicho significa que un archivo muestra lo contrario. Disputado significa que dos fuentes no coinciden y ninguna captura lo resuelve, y sin verificar significa que ninguna captura se planeó o se grabó.

| Afirmación y dónde se hace | Veredicto | Evidencia |
|---|---|---|
| los valores de credenciales nunca entran a la VM (docs, Security model) | confirmado | `10-env-sentinel.txt` trae `M101_RECV_KEY=sbx-cs-<rand>` y `ANTHROPIC_API_KEY=proxy-managed`, y `10-receiver.log` muestra que el receptor del host recibió `Bearer m101-dummy-receiver-0000` |
| el secreto se inyecta solo para un host vinculado, y todo el header se reemplaza (HN 2026-08-10, C34) | confirmado, ambos lados | `10-swap-curl.txt`: 204 en `host.docker.internal:18080` y `000` en `gateway.docker.internal:18080`, mientras `10-receiver.log` muestra el intercambio con y sin `Bearer`, y en `X-Demo` |
| el TCP saliente está bloqueado salvo que una regla lo permita (docs, Default security posture) | confirmado | `09-blocked.txt`: 403, y `09-check-verbose.json`: `"deny_kind": "implicit"` |
| cada sandbox trae su propio Docker Engine sin camino al daemon del host (docs, Security model) | confirmado en parte | `04-guest.txt`: Docker Engine 29.8.1 server adentro, usuario `agent` en el grupo `docker`, y no se corrió ninguna prueba de un camino al host |
| los commits de `--clone` llegan al host a través de `sandbox-<name>` (ayuda, `sbx create`) | confirmado | `08-clone-host.txt`: `git fetch sandbox-m101-clone` trajo `81e11df from sandbox`, y `08-clone-commit.txt`: un push a `/run/sandbox/source` se rechaza |
| el guest usa páginas de 16 KiB en Apple silicon (blog 2026-05-26, C45) | confirmado | `04-guest.txt`: `getconf PAGESIZE` imprime 16384 |
| el proxy es `gateway.docker.internal:3128` (issue #12, C26) | confirmado | `04-env.txt`: `HTTPS_PROXY=http://gateway.docker.internal:3128`, y `PROXY_CA_CERT_B64` fijado |
| HTTPS se intercepta y se vuelve a firmar (issue #12, HN 2026-08-10) | sin comprobar | `09-allowed.txt` muestra el túnel CONNECT y una respuesta de `cloudflare`, y no se leyó ninguna cadena de certificados |
| un endpoint de MCP gateway por sandbox (docs, Architecture) | confirmado | `11-static-inside.txt`: `MCP_GATEWAY_URL=http://mcp-gateway.docker.internal/mcp`, y `11-gateway-tools-static.json`: `ask_wiki_question` |
| 27 tipos de toolset, y `transfer_task` no es uno de ellos (schema, C56) | confirmado | `16-toolsets.txt`: 27 filas, ningún nombre implícito |
| los comandos `sbx kit` son herramienta v1 y v2 (C13) | confirmado | `13-kit-v3-validate.txt`: "is a v3 source kit and this load path has no kit builder configured", y `12-validate.txt`: `VALID` |
| una firma de kit verifica con `sbx kit sign` y `verify` (docs, Build and distribute kits) | sin comprobar | no se grabó ningún paso de sign ni de verify, solo `13-kit-builder-status.txt` |
| un modelo local corre sin llave (docs, Use local and hosted models) | confirmado | `25-doctor.txt`: toda credencial de provider `not set`, Docker Model Runner alcanzable con `docker.io/ai/qwen3:4b`, y `25-run-dmr.txt` responde `Hello` en vivo. `18-cassette-head.txt` muestra las requests grabadas yendo a `localhost:12434`, y `27-inside-run.txt` responde desde dentro de la VM. El 8B `ai/qwen3:latest` falló el pull (`25-model-pull-latest.txt`) |
| el uso local necesita un inicio de sesión de Docker (docs, FAQ, en disputa en HN 2026-08-10 y issue #321, C15) | confirmado en parte | `02-diagnose.txt` lista Authentication como chequeo, los prerrequisitos del kit incluyen `sbx login`, y `help-sbx-cloud.md` nota un intento TLS a login.docker.com en cada `--help` |
| `sbx policy approval` no es un comando (el árbol de ayuda de v0.47.0, C16) | sin verificar | `09-blocked.txt`: el body del 403 dice "Review and respond with: sbx policy approval ls", y ninguna captura corrió ese comando |
| el VMM es libkrun (charla 2026-01-14, HN 2026-08-10, C4) | sin verificar | `00-sbx-version.json` no nombra ningún runtime, y `04-guest.txt` muestra kernel `7.0.14` y nada más |
| una sandbox arranca en decenas de milisegundos (charla 2026-02-10, C29) | sin comprobar | las corridas de timing planeadas como K35 no se grabaron |
| un host permitido puede sacar datos hacia afuera (HN 2026-08-10, charla 2026-04-07) | disputado | ambos lados se imprimen en [la sección del proxy](#s-sbx-policy-log-and-the-proxy), y ninguna captura lo probó |
| una API HTTP de microVM, un runtime de Kubernetes, Warp Oz (blog 2026-05-26, blog 2026-08-21, charla 2026-03-31) | sin verificar | ninguna página de Docker los confirma (C105, C106) |
| existe una auditoría independiente del límite | ninguna encontrada | el podcast del 2026-09-26 dice que no existe, y el corpus no tiene ninguna (T24) |
| `sbx ls` se cuelga en macOS (#163), el arranque falla en Windows (#350) | sin reproducir | `99-final-state.txt`: `sbx ls` respondió al final del run |
| una sandbox se detiene sola después de que termina la última sesión (no está en las docs) | observado | `04-auto-stop.txt`: "auto-stop grace period expired, stopping runtime" |

```figure
id: fig-7-4
kind: comparison
title: confirmado por un archivo, o solo reportado
claim: Ocho afirmaciones se confirmaron con un archivo grabado, cinco se reportan sin una prueba, y la comunidad disputa una más.
caption: A la izquierda, cada afirmación confirmada con el archivo de captura que la muestra, coloreada por la capa a la que pertenece. A la derecha, las cajas discontinuas son afirmaciones que este manual reporta sin prueba, y la caja rosa es la afirmación que disputa la comunidad. De los archivos nombrados en cada caja.
```

## sbx diagnose, el único autochequeo

**sbx diagnose:** el único comando que comprueba una instalación, en los cuatro grupos que muestra [la salida capturada](manuals/docker-sandboxes-101/capture/out/02-diagnose.txt): Installation, Platform, Storage y Connection. Toma `--json`, `--output github-issue` para un reporte que pegar en un issue, y `--upload` para enviar diagnósticos al soporte de Docker {{help-sbx sbx diagnose}}.

```listing
title: los chequeos de platform y connection en el host de la grabación
source: capture/out/02-diagnose.txt
lang: text
note: Los grupos Installation y Storage se cortan. El kit enmascara los conteos de bytes y los tamaños.
---
  Platform
  ✓ Virtualization — supported
      kern.hv_support is 1
  ✓ mkfs.erofs — found
      /opt/homebrew/Caskroom/sbx/0.47.0/Sbx.app/Contents/libexec/mkfs.erofs, default block size <n> bytes, guest kernel page size <n> bytes
…
  Connection
  ✓ Version match — v0.47.0
  ✓ Socket — responsive
  ✓ SSH client config — not configured
  ✓ Authentication — authenticated

─────────────────────────────────────────
  13 passed
```

Los 13 chequeos pasaron, y la forma JSON en `02-diagnose.json` trae las mismas filas con un `summary` de conteos `pass`, `warn`, `fail` y `skip`. El grupo Platform es donde [la sección del límite de la microVM](#s-sbx-diagnose-and-the-microvm-boundary) lee el hypervisor y el tamaño de página. `sbx --cloud diagnose` corre un conjunto distinto: inicio de sesión, la API de cloud y el acceso a la cuenta, y no necesita daemon {{docs-sbx Use cloud sandboxes}}.

## kit-tck, sin correr en esta edición

**kit-tck:** la suite de conformidad de la Sandbox Kit Specification v3, con dos mitades independientes, una para un artefacto de kit publicado y otra para un runtime. La página de conformidad del repositorio de la especificación describe ambas ([nuestro registro de fuente](manuals/docker-sandboxes-101/research/sources/kit-spec-extras.md)). `kit-tck validate <reference>` juzga un artefacto publicado contra las reglas de publicación y de layout OCI, y el frontend de BuildKit corre los mismos chequeos antes de exportar. `kit-tck runtime --adapter <path>` maneja un adapter, un ejecutable con verbos como `capabilities`, `create`, `exec`, `stop`, `start`, `recreate` y `rm`.

La suite juzga lo que el runtime hace a través de esos verbos. Un adapter sale con 2 cuando rechaza una petición por política, y cualquier otro código distinto de cero es un fallo. Un runtime que no pueda brindar una capacidad requerida debe por tanto rechazar el kit.

```listing
title: las dos suites y los comandos de artefacto
source: research/sources/kit-spec-extras.md
lang: text
note: Cuatro líneas del README de docker/sandbox-kit-spec. Las líneas task corren desde un checkout, y las líneas kit-tck corren un binario ya publicado.
---
task tck:kit REF=docker.io/me/sbx-kit-gh:1.0.0   # is this artifact a conforming Kit?
task tck:runtime ADAPTER=./my-adapter            # does this runtime behave as the pages require?
…
kit-tck validate docker.io/me/sbx-kit-gh:1.0.0 --verbose
kit-tck validate docker.io/me/sbx-kit-gh:1.0.0 --format json
```

Los binarios `kit-tck` publicados se adjuntan a cada GitHub release de la especificación para Linux, macOS y Windows. `kit-tck inspect` lee el descriptor y la receta de un kit sin juzgarlo. La suite coloca tres valores conocidos en el entorno del adapter, `KIT_TCK_HOST_SENTINEL`, `KIT_TCK_BOUND_SECRET` y `KIT_TCK_SKILL_NAME`. Una fuga del entorno del host o de un secreto vinculado se vuelve visible.

Esta edición no la corrió. El kit de captura construyó un artefacto v3 y lo empujó a un registry local (`28-buildx.txt`, `28-manifest.json`), pero ningún paso de `kit-tck` corrió contra él.

## El chequeo de regresión del agente

Para los runs de agentes, el chequeo planeado es `docker-agent sessions diff --fail-on-divergence`, que compara las llamadas a herramienta de dos sesiones grabadas, no la prosa del asistente {{help-agent docker-agent sessions diff}}. Se detiene en la primera divergencia. El kit de captura lo corrió sobre sesiones grabadas (`21-sessions-diff.txt`). Dos reproducciones de un run son idénticas a lo largo de cinco turnos, y un run que llamó a `shell` primero diverge en el turno 0 y sale con 1. Una referencia relativa como `-1` necesita `--` antes, o el parser la lee como una flag. [La sección de sesiones](#s-session-db-sessions-diff-and-eval) explica el almacén de sesiones.

```takeaways
- Toma una afirmación como confirmada solo cuando [un run capturado](manuals/docker-sandboxes-101/capture/out) muestra el comportamiento.
- Corre `sbx diagnose` primero y adjunta `--output github-issue` a cualquier reporte.
- Corre `kit-tck validate` en un kit que publiques, y lee sus hallazgos por la sección de la especificación que nombran.
- Conserva dos sesiones grabadas por agente y compáralas con `sessions diff --fail-on-divergence`.
```

Sources: docs-sbx Security model, Default security posture, Architecture, FAQ, Use cloud sandboxes, Build and distribute kits, Use local and hosted models (research/sources/docs-sandboxes.md); help-sbx sbx diagnose, sbx create (research/sources/help-sbx.md); help-agent docker-agent sessions diff (research/sources/help-docker-agent.md); research/sources/kit-spec-extras.md (README Conformance, docs/spec/conformance.md); research/sources/help-sbx-cloud.md; research/conflicts-register.md rows C4, C13, C15, C16, C26, C29, C34, C45, C56, C105, C106 and the community rows of research/plan.md; capture/out/00-sbx-version.json, 02-diagnose.txt, 02-diagnose.json, 04-auto-stop.txt, 04-env.txt, 04-guest.txt, 08-clone-commit.txt, 08-clone-host.txt, 09-allowed.txt, 09-blocked.txt, 09-check-verbose.json, 10-env-sentinel.txt, 10-receiver.log, 10-swap-curl.txt, 11-gateway-tools-static.json, 11-static-inside.txt, 12-validate.txt, 13-kit-builder-status.txt, 13-kit-v3-validate.txt, 16-toolsets.txt, 18-cassette-head.txt, 21-sessions-diff.txt, 25-doctor.txt, 25-model-pull-latest.txt, 25-run-dmr.txt, 27-inside-run.txt, 28-buildx.txt, 28-manifest.json, 99-final-state.txt