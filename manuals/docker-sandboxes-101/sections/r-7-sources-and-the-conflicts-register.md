# Fuentes y el registro de conflictos

> Dos árboles de ayuda, un schema, una especificación de kits, las docs vendorizadas, las release notes y un kit de captura, con un veredicto para cada conflicto que toca una sección.

El pin es sbx 0.47.0 y docker-agent 1.149.0. El schema del agent file está en la versión 16, y la Sandbox Kit Spec en el milestone v3.0.0-m.8. La fecha del pin es 2026-10-07, y los hechos se verificaron el 2026-10-08. Cada archivo nombrado abajo está [vendorizado en el repositorio](manuals/docker-sandboxes-101/research/sources), y [su README](manuals/docker-sandboxes-101/research/sources/README.md) registra su origen, commit, conteo de líneas y licencia.

## El pin

| Ítem | Valor |
|---|---|
| sbx | v0.47.0, commit `0411f50ee4700fe7bd37e6e7e3aced563e850ca9`, cask de Homebrew, released 2026-10-05 |
| docker-agent | v1.149.0, build de Homebrew, tag commit `bf4169cdd31229d52385410c52c3dcc59b497858`, released 2026-10-07 |
| schema del agent file | versión 16, el `agent-schema.json` en la tag v1.149.0 |
| Sandbox Kit Spec | v3.0.0-m.8, tag commit `129be2ff45e8f9463450eb3cf04ddcb52c2b76e5`, 2026-10-02, una pre-release |
| docs.docker.com | 252 páginas servidas el 2026-10-08, repositorio fuente docker/docs en `2c8a358489b56cd24069cc9e3a3d9a7b376dcfe7` |
| máquina de captura | un Mac, macOS, con las sondas grabadas entre las 06:55Z y las 06:58Z del 2026-10-08 |

## Las fuentes rankeadas

Cuando dos fuentes no coinciden, gana la de rango más alto y la sección lo dice. La tabla repite el ranking del manual con sus source keys.

| Rango | Fuente | Source key | Para qué se usa |
|---|---|---|---|
| 1 | el texto de ayuda que imprimen sbx 0.47.0 y docker-agent 1.149.0 | `help-sbx`, `help-agent` con el comando | cada comando, flag, default y ruta |
| 2 | el schema del agent file en v1.149.0 | `schema` con la definición | cada key, tipo y default del agent file |
| 3 | Sandbox Kit Spec v3 en la tag v3.0.0-m.8 | `kitspec` con la sección, `kitspec-main` para cambios sin publicar, `kitcap` para una página de capacidad | el descriptor del kit y cada capacidad |
| 4 | la documentación de Docker, obtenida el 2026-10-08 | `docs-sbx`, `docs-agent`, `docs-dmr`, `docs-mcp`, `docs-sbx-api`, `docs-desktop` con la página | reglas y límites que el texto de ayuda no declara |
| 5 | las release notes | `rel-sbx`, `rel-agent` con la versión | cuándo apareció, cambió o se eliminó un comportamiento |
| 6 | posts de blog y charlas de Docker, a través de los archivos de research | `blog`, `talk` con una fecha, declarados `null` | solo historia y posicionamiento, nunca una regla |
| 7 | el kit de captura | [la salida capturada](manuals/docker-sandboxes-101/capture/out) | cada salida de comando, archivo y registro mostrado |

## Los archivos vendorizados

| Archivo | Origen | Commit, tag o versión |
|---|---|---|
| `help-sbx.md`, `help-sbx-cloud.md` | el árbol completo de `sbx --help` y `sbx --cloud --help`, salida del programa | sbx v0.47.0 `0411f50ee4700fe7bd37e6e7e3aced563e850ca9` |
| `help-docker-agent.md` | el árbol completo de `docker-agent --help` | docker-agent v1.149.0, Commit: Homebrew |
| `help-legacy-docker-sandbox.md`, `help-legacy-docker-agent.md` | los árboles de plugin de `docker sandbox` y `docker agent`, conservados para comparación | plugin v0.12.0 `f13b3c1a96a8be40b06473bb3db0c26dbfe1878c`, plugin v1.32.4 `bd55840ec12b55874dd9fccf88912f9b6bb3e3f3` |
| `agent-schema.json` | `agent-schema.json` de docker/docker-agent | tag v1.149.0 `bf4169cdd31229d52385410c52c3dcc59b497858` |
| `docker-agent-CHANGELOG.md` | `CHANGELOG.md` de docker/docker-agent, entrada más nueva v1.149.0, sin entrada de v1.146.0 | tag v1.149.0 `bf4169cdd31229d52385410c52c3dcc59b497858` |
| `docker-agent-README.md` | `README.md` de docker/docker-agent | main `7a69c316f03c635d8d1951bc4677c59b47beedc7` |
| `SPEC-v3-at-v3.0.0-m.8.md` | `docs/spec/SPEC-v3.md` de docker/sandbox-kit-spec en la tag | tag v3.0.0-m.8 `129be2ff45e8f9463450eb3cf04ddcb52c2b76e5` |
| `SPEC-v3.md`, `kit-capabilities.md`, `kit-spec-extras.md`, `kit.schema.json` | la misma especificación en main, 20 páginas de capacidades, el README y los archivos de gobernanza, y el schema de kits | main `4be7f4dff4d647f10c51dcdb392ce3fa18dc3e96`, 2026-10-07 |
| `docs-sandboxes.md` | 79 páginas bajo `/ai/sandboxes/` | main de docker/docs `2c8a358489b56cd24069cc9e3a3d9a7b376dcfe7`, servidas el 2026-10-08 |
| `docs-docker-agent.md` | 108 páginas bajo `/ai/docker-agent/` | la misma |
| `docs-model-runner.md`, `docs-mcp.md`, `docs-compose-models.md`, `docs-sandboxes-api.md`, `docs-desktop-release-notes.md` | 8, 10, 3 y 44 páginas, y las release notes de Desktop hasta 4.94.0 | la misma |
| `sbx-releases.md` | las GitHub releases de docker/sbx-releases, solo tags estables de v0.21.0 a v0.47.0, cuerpos sin conservar | API leída el 2026-10-08, main del repositorio `2329d12106fee653c0890152947fdd827e00cfd0` |
| `mcp-gateway-README.md`, `model-runner-README.md`, `compose-for-agents-README.md` | el README de cada repositorio | main `a34df45d4ec0e941a9853ad768c4f6cd818966b3`, `ed3e67a8205b8d068b9c65b30d3708132a231bba`, `bfd4fe952591495af757a1a737c7eacc78c75c15` |
| `probes/` | 21 corridas de comandos de solo lectura con timestamps y códigos de salida | sbx v0.47.0, docker-agent v1.149.0, 2026-10-08 |

El texto de ayuda de sbx y las release notes son salida propietaria del programa de Docker Inc., citadas como citas cortas. Los repositorios docker/docker-agent, docker/sandbox-kit-spec, docker/docs y docker/model-runner son Apache-2.0. El repositorio docker/mcp-gateway es MIT, y docker/compose-for-agents es Apache-2.0 o MIT ([nuestro registro de fuente](manuals/docker-sandboxes-101/research/sources/LICENSES.md)).

## El registro de conflictos

[El registro de conflictos](manuals/docker-sandboxes-101/research/conflicts-register.md) guarda 122 conflictos, C1 a C122, en nueve grupos, y 30 consejos obsoletos, S1 a S30. La tabla de abajo conserva cada fila C que cita una entrada de sección del plan o cuyo veredicto nombra una sección. Son 94 filas, cada una con el veredicto que sigue el manual. Las 28 filas que ninguna sección usa se cortan para mantener la tabla corta, y la tabla siguiente las nombra por grupo. Su sustancia aparece en las filas S de abajo o en el registro mismo. Kind es la etiqueta propia del registro.

| Grupo | Filas cortadas |
|---|---|
| A, sbx | C1, C2, C3, C5, C6, C8, C10, C11, C14, C22, C23, C24, C30 |
| B, docker-agent | C55, C57, C74 |
| C, Docker Model Runner | C78, C80, C81, C82, C85 |
| D, MCP gateway y Toolkit | C86, C87 |
| E, Compose | C94, C95, C97 |
| F, Offload | C100 |
| G, Cloud Sandboxes | C102 |

| Id | Kind | Qué no coincide | Veredicto |
|---|---|---|---|
| C4 | charla vs docs | libkrun o Firecracker como VMM, contra un VMM escrito por Docker | Un VMM escrito por Docker, sobre Hypervisor.framework, WHP y KVM. libkrun queda sin verificar |
| C7 | eliminado | API keys exportadas en el shell, contra el almacén de secretos desde v0.35.0 | Los secretos vienen del almacén de secretos. `-e KEY` es una variable simple, no un secreto |
| C9 | docs vs CLI | de cinco a nueve nombres de agente en blogs, contra 11 en `sbx run --help` | Los 11 nombres de la ayuda, los 8 subcomandos de `create` y `cagent` como alias |
| C12 | docs vs repo | un volumen de kit default de 512 MB, contra 20 GiB en las docs de la spec | Ambos números con sus fuentes, sin un solo default |
| C13 | docs vs CLI | kits v1, v2 y v3, contra los comandos `sbx kit` que solo nombran v1 y v2 | Los comandos de artefacto `sbx kit` son herramienta v1 y v2. Un kit v3 es una imagen OCI construida con herramienta Docker |
| C15 | comunidad vs docs | no se necesita Docker Desktop, contra un inicio de sesión requerido | Ambas verdaderas. Sin Desktop, pero con inicio de sesión de una cuenta Docker |
| C16 | sin documentar | `sbx mount`, `sbx ssh proxy`, `sbx policy approval`, `--model`, `--provider`, `--usb` en texto, ausentes del árbol | Solo lo que imprime `--help`, y una nota sobre los nombres ocultos |
| C17 | sin documentar | directorios de estado de la era del plugin, contra el directorio de estado de sbx | No existe migración de estado |
| C18 | docs vs CLI | `platform.allowExperimentalFeatures` en `false` de default en las docs, `true` en la CLI | El valor y la columna SOURCE de la captura |
| C19 | docs vs CLI | keys `feature.*` en las docs, ausentes de `sbx settings list` | Solo las keys que devuelve la CLI, más una nota sobre las documentadas |
| C20 | sin documentar | cuatro keys `ssh.*` en la CLI, ausentes de las docs: `ssh.autoCreate`, `ssh.defaultAgent`, `ssh.defaultTemplate` y `ssh.workspaceRoot` | Incluidas, con las descripciones completas de `sbx settings list --json` |
| C21 | docs vs CLI | 11 servicios de secreto integrados en las docs, 13 en la CLI | 13 servicios |
| C25 | renombrado | la regla de nombres del plugin, contra la regla de sbx | La regla de sbx: de 2 a 63 caracteres, letras, dígitos, guiones, puntos, `default` reservado |
| C26 | sin documentar | `host.docker.internal:3128` o `gateway.docker.internal:3128`, contra docs sin dirección | La dirección y las variables que muestra la captura |
| C27 | blog obsoleto | UDP e ICMP bloqueados para siempre, contra UDP detrás de `feature.udp-egress` | Las reglas de UDP existen detrás de la flag experimental. ICMP está bloqueado. DNS se controla por política |
| C28 | experimental | políticas de filesystem en `ls` y audit, contra `policy log` que no las soporta | Las reglas de filesystem se listan pero no se loguean en v0.47.0 |
| C29 | charla vs docs | arranque casi instantáneo, contra segundos | El timing propio del manual en una máquina, sin número de proveedor |
| C31 | eliminado | `docker sandbox exec -d`, contra `sbx exec -d` no soportado | Decirlo en 2.2 |
| C32 | renombrado | `docker sandbox save` al daemon del host, contra el almacén de imágenes del runtime | Decirlo en 2.3 y en la tabla de migración |
| C33 | sin documentar | Gordon corre en el host, contra `sbx reset` borrando sesiones de Gordon | La línea de ayuda, nada más |
| C34 | comunidad vs docs | reglas de match de header para secretos personalizados, contra `--header` y `--format` solo en cloud | La request capturada en el receptor. `--header` y `--format` solo en cloud |
| C35 | docs vs CLI | centinelas `proxy-managed`, contra `GHO_SBX_PROXY_MANAGED` y `docker-placeholder-value` | Los valores capturados |
| C36 | docs vs docs | el cloud necesita 0.45.0, contra 0.45.1 | 0.45.1 |
| C37 | sin documentar | el JSONL de audit necesita 0.39.0, contra nada que diga sobre suscripciones | Lo que guarda el directorio después de los runs |
| C38 | eliminado | helpers `--command` relativos, contra un directorio temporal nuevo desde v0.46.0 | Rutas de helper absolutas fuera de los mounts writes |
| C39 | eliminado | `-p` une ambos loopbacks, contra `tcp4` desde v0.42.0 | La regla de `tcp4` |
| C40 | eliminado | kits de cualquier registry, contra `kit.allowedSources` desde v0.34.0 | El setting se cambia para un registry local y se muestra el error sin él |
| C41 | eliminado | solo reglas globales, contra políticas por sandbox desde v0.29.0 | Los dos scopes `global` y `local` |
| C42 | docs vs CLI | `ssh <name>.sbx` por un bloque administrado, contra los detalles de `sbx setup ssh` | Los hechos del texto de ayuda |
| C43 | docs vs CLI | templates y kits como cosas distintas, contra un kit como el agente posicional | Tres palabras definidas una vez en 2.1 |
| C44 | sin documentar | la TUI como dashboard, contra `sbx` sin comando | Ambos puntos de entrada |
| C45 | comunidad vs docs | páginas de guest de 16K, contra la línea de `sbx diagnose` | La línea de diagnose |
| C46 | docs vs CLI | `sbx kit ls`, contra `unknown command` | Los diez subcomandos de `sbx kit` que lista la ayuda |
| C47 | docs vs CLI | los mismos verbos con `--cloud`, contra verbos ocultos y solo de cloud | Cada verbo marcado local, cloud o ambos |
| C48 | docs vs CLI | plugin v1.32.4, contra el v1.149.0 de Homebrew | v1.149.0 de Homebrew, ambas versiones capturadas |
| C49 | docs vs docs | Docker Agent en Desktop 4.63, contra la primera nota de release en 4.64.0 | 4.63 según las docs, primera nota 4.64.0 |
| C50 | sin documentar | un bundle declarado por release de Desktop, contra releases que no dicen ninguno | Una nota al pie en 7.3 |
| C51 | renombrado | comandos y docs de `cagent`, contra `docker agent` y `/ai/docker-agent/` | Filas de migración S5 a S9 |
| C52 | eliminado | `cagent config`, `feedback`, `build`, `catalog`, `exec`, contra la reestructura de v1.23.4 | Filas de migración S6 y S7 |
| C53 | renombrado | variables `CAGENT_*`, contra `DOCKER_AGENT_*` desde v1.30.0 | Los nombres nuevos con los alias heredados |
| C54 | renombrado | un cambio de nombre completo, contra directorios que siguen llamándose `cagent` | Las rutas tal como son |
| C56 | docs vs repo | `handoff` y `transfer_task` como tipos, contra 27 tipos sin ellos | No son un tipo. Filas aparte marcadas implícitas |
| C58 | renombrado | `fireworks`, `together`, `moonshot`, `opencode-zen`, contra ids canónicos | Ids canónicos con una columna de alias |
| C59 | renombrado | `--yolo` como la forma, contra `--safety autonomous` | `--safety autonomous`, con `--yolo` como su alias |
| C60 | docs vs CLI | `--sandbox` necesita Desktop, contra `--sbx` en true por defecto | `--sbx=false` no tiene destino funcional en Desktop 4.80.0 o posterior |
| C61 | docs vs docs | `docker/docker-agent-sbx-templates:latest`, contra `docker/sandbox-templates:docker-agent` | Dos imágenes para dos rutas de lanzamiento |
| C62 | sin documentar | `--yolo` dentro de `--sandbox`, contra un default cortado | El modo queda desconocido en esta edición. El run se detuvo en "attempt to write a readonly database (1032)" antes de imprimir uno (`27-sandbox-run.txt`) |
| C63 | docs vs CLI | `<data-dir>/session.db`, contra `session.db` en el directorio actual para `serve api` | Ambos defaults |
| C64 | renombrado | `serve a2a -a` usa `root` por defecto, contra el primer agente del equipo | El texto de v1.149.0 |
| C65 | docs vs CLI | `eval -c` como el conteo de CPUs y un juez Anthropic, contra 10 y `openai/gpt-5.6-terra` | 10 y `openai/gpt-5.6-terra` |
| C66 | docs vs CLI | `new --model` con 30 providers, contra cuatro nombrados en la ayuda | `new` auto-selecciona entre esos, `run --model` toma cualquier provider |
| C67 | docs vs repo | telemetría apagada por `DOCKER_AGENT_*`, contra `TELEMETRY_ENABLED=false` | Ambos impresos |
| C68 | sin documentar | una referencia de CLI en `/reference/cli/docker/agent/`, contra un 404 | La página de features y el árbol de ayuda |
| C69 | sin documentar | N built-ins de hook, contra ocho nombres confirmados | Solo los built-ins confirmados |
| C70 | docs vs docs | `serve a2a` como A2A completo, contra limitaciones listadas | La card capturada y cada limitación que muestra la captura |
| C71 | sin documentar | la card en `/.well-known/agent-card.json`, contra ninguna ruta declarada | La ruta que respondió y el campo `protocolVersion` |
| C72 | sin documentar | Gordon como algo aparte, contra `docker ai` llamando a Docker Agent | Una frase en 1.1 |
| C73 | sin documentar | `ref: docker:<name>` por el gateway, contra nada que diga del Toolkit | Ambos resultados |
| C75 | sin documentar | `docker agent` sin argumentos ejecuta `run`, contra `getting-started` listado primero | Lo que dice su ayuda |
| C76 | docs vs docs | los agentes servidos reenvían presupuestos, contra ningún reenvío | Los presupuestos no aplican a agentes servidos |
| C77 | docs vs CLI | `docker model configure`, contra un comando ausente | El que exista. Docker Agent fija `context_size` por `_configure` |
| C79 | docs vs docs | `/anthropic/v1/messages`, contra `/v1/messages` | La que respondió 200 |
| C83 | sin documentar | `context_size` aplicado, contra issue #4522 | El body de la request que recibió el runner |
| C84 | docs vs docs | no hace falta llave, contra una API sin autenticación | El mismo hecho, dicho en 6.5 |
| C88 | docs vs repo | un gateway invite-only, contra un gateway MIT | Dos cosas comparten nombre, separadas en 6.5 |
| C89 | docs vs repo | sin default para `--verify-signatures`, contra `true` | El default de la ayuda |
| C90 | docs vs repo | referencias a registry como soportadas, contra parcialmente implementadas | Marcado parcialmente implementado en el Toolkit |
| C91 | docs vs docs | un gateway para todo, contra un gateway de sandbox separado | Tres gateways nombrados |
| C92 | sin documentar | una versión de gateway incluida conocida, contra 0.42.2 declarada por última vez | Ambas salidas |
| C93 | docs obsoleta | la Action instala v0.22.0, contra v0.44.1 | Una frase en 7.3 |
| C96 | comunidad vs docs | Compose inicia sandboxes, contra ninguna tal función | Una frase en 6.5 |
| C98 | blog obsoleto | 300 minutos de GPU gratis, contra ningún precio público | Offload queda fuera de scope |
| C99 | docs vs docs | Offload como la ruta de cloud, contra `sbx --cloud` | Decirlo en 7.1 |
| C101 | docs vs docs | precios documentados, contra precios en un blog y `template load --help` | Las formas de la ayuda, los precios del blog con su fecha |
| C103 | docs vs docs | pago por uso en una cuenta Personal, contra Personal y Pro | Personal o Pro, el resto sin verificar |
| C104 | docs vs docs | `docker exec` y healthchecks funcionan en el cloud, contra que se alcanza el filesystem de la VM | Una limitación documentada |
| C105 | charla vs docs | Warp Oz en las cloud sandboxes de Docker, contra ninguna confirmación | Omitido |
| C106 | blog obsoleto | la primitiva de sandbox dentro de Kubernetes, contra ninguna otra mención | Omitido |
| C107 | eliminado | el plugin todavía en Desktop, contra su eliminación en 4.80.0 | El texto de error que muestra la captura |
| C108 | eliminado | `--mount-docker-socket`, `--load-local-template`, `--pull-template`, contra ninguno en sbx | Filas de migración S1 a S4 |
| C109 | renombrado | las flags de `network proxy`, contra los subcomandos `policy` sin bypass | Filas de migración S10 y S11, bypass sin reemplazo encontrado |
| C110 | eliminado | los hosts permitidos default heredados, contra tres presets | La lista heredada solo en 7.3 |
| C111 | eliminado | `cagent` en Desktop, contra su eliminación en 4.81.0 | Fila de migración S8 |
| C112 | eliminado | llaves del entorno del daemon y estado bajo `~/.docker/sandboxes/`, contra el almacén de sbx | Una tabla en 7.3 |
| C113 | docs vs CLI | anotaciones del index que el frontend promueve (kitspec §9.3), contra un index con un manifiesto de attestation y sin anotaciones | 4.1 imprime ambas. Las anotaciones van en el manifiesto de plataforma (`28-index.json`, `28-manifest.json`), que un consumidor lee cuando el index no las tiene |
| C114 | docs vs CLI | un `docker/sandbox-kit:3` flotante que nunca se mueve en un milestone, contra una resolución a 3.0.0-m.8 | 4.1 imprime ambas (`28-buildx.txt`). Un build que necesita siempre el mismo frontend nombra la tag de versión exacta |
| C115 | docs vs CLI | `docker buildx build -f kit.yaml --push` como comando de publicación, contra un manifiesto de schema 2 sin anotaciones del driver `docker` default | 4.1 dice construir con un builder `docker-container` (`28-manifest-docker-driver.json`, `28-manifest.json`). Una imagen sin la anotación no es un kit |
| C116 | docs vs CLI | un directorio de fuentes local pasado a `sbx` durante el desarrollo, contra `sbx kit inspect` fallando en Desktop 4.94.0 | 4.1 imprime ambas (`13-kit-v3-inspect.txt`, `28-kit-inspect-source.txt`). Ninguna captura corrió `sbx run` sobre un directorio |
| C117 | docs vs CLI | builds de fuente en la sandbox `sbx-kit-builder`, contra un build por el daemon Docker del host y un builder "not created" | 4.1 y 4.3 imprimen la línea de ayuda y el estado (`13-kit-builder-status.txt`). Dónde corre un build de fuente exitoso sigue sin declararse |
| C118 | docs vs repo | la versión 15 de config del agent file como actual, contra un enum de schema hasta `"16"` y archivos capturados que cargan | `"16"` del schema (5.2, R.4). La página de docs todavía nombra `15` |
| C119 | docs vs CLI | títulos de sesión armados del primer mensaje, contra cinco sesiones tituladas `Running agent` | 5.6 imprime las cinco filas (`21-session-db.txt`) |
| C120 | docs vs CLI | un nombre de skill y listas de modos que A2A 1.0.1 requiere, contra una card con nombre de skill vacío y dos listas de modos vacías | 6.3 imprime la card contra las reglas (`23-agent-card.json`). Un cliente acepta los valores vacíos |
| C121 | docs vs CLI | "A2A artifact support not yet integrated", contra una tarea cuyos artifacts llevan la respuesta | 6.3 dice que la captura contradice la limitación (`23-a2a.http`) |
| C122 | docs vs CLI | una nota de release que apunta a `docker sbx`, contra un aviso que apunta a la página del producto y una lista de plugins que todavía muestra `sandbox v0.13.0` | 7.3 imprime el aviso (`29-docker-sandbox.txt`, `29-docker-plugins.txt`). La entrada del plugin queda, y el comando solo imprime el aviso |

## Consejos obsoletos

La sección de migración imprime cada fila. La última columna es lo que el registro dice que hay que hacer ahora.

| Id | El consejo tal como se imprime | Dejé de ser cierto | Haz esto en su lugar |
|---|---|---|---|
| S1 | `docker sandbox run <agent>` | Desktop 4.80.0, 2026-06-29 | `sbx run <agent>` |
| S2 | `docker sandbox run --mount-docker-socket kiro` | Desktop 4.58.0, 2026-01-26 | Cada sandbox trae un Docker Engine privado |
| S3 | `--load-local-template` | Desktop 4.61, 2026-02-18 | `sbx template load FILE`, y después `--pull never -t TAG` |
| S4 | `--pull-template missing` | v0.21.0, 2026-03-31 | `--pull always`, `missing` o `never`, default `always` |
| S5 | `docker sandbox create cagent .` | Desktop 4.80.0 | `sbx create docker-agent .`, con `cagent` conservado como alias |
| S6 | `cagent run agent.yaml`, `cagent new`, `cagent exec` | v1.23.4, 2026-02-19, y Desktop 4.81.0 | `docker agent run`, `docker agent new`, `docker agent run --exec` |
| S7 | `cagent push`, `pull`, `acp`, `api`, `mcp`, `a2a` | v1.23.4 | `docker agent share push` o `pull`, `docker agent serve acp`, `api`, `mcp`, `a2a` |
| S8 | `cagent version`, `brew install cagent` | v1.30.0, 2026-03-09, y Desktop 4.81.0 | `docker agent version`, `brew install docker-agent`, `winget install Docker.Agent` |
| S9 | `cagent config`, `feedback`, `build`, `catalog` | v1.23.4 | Eliminados. El catálogo es el namespace del Hub `agentcatalog/*` |
| S10 | `docker sandbox network proxy S --allow-host api.example.com` | Desktop 4.80.0 | `sbx policy allow network api.example.com [--sandbox S]` |
| S11 | `docker sandbox network log --json` | Desktop 4.80.0 | `sbx policy log [S] --json` |
| S12 | `docker sandbox save S TAG` a Docker del host | Desktop 4.80.0 | `sbx template save S TAG [-o FILE]` al almacén del runtime |
| S13 | un proxy fijado a mano en `host.docker.internal:3128` | sbx, donde el daemon configura el proxy | Nada. La captura imprime lo que ve la sandbox |
| S14 | API keys en `~/.zshrc` y un reinicio de Desktop | v0.35.0, 2026-07-10 | `sbx secret set SERVICE` o `sbx secret import` |
| S15 | `sbx run claude --branch` | v0.31.0, 2026-05-28 | `sbx run claude --clone` |
| S16 | la gramática de kit v1 con `schemaVersion: "1"` | v2 recomendado el 2026-09-09, v3 publicado el 2026-09-24 | `spec.yaml` v2 para artefactos `sbx kit`, `kit.yaml` v3 con `# syntax=docker/sandbox-kit:3` para kits OCI |
| S17 | `sbx mcp catalog` | v0.45.0, 2026-09-21 | `sbx mcp add --url <URL de registry o manifest>` |
| S18 | `sbx mcp enable github-official --sandbox my-project` | nunca en un árbol de ayuda | `sbx mcp add`, y después `--static-mcp` o `sbx mcp load` |
| S19 | Docker Agent v2.x renombró la CLI | nunca fue cierto | La más nueva es v1.149.0 |
| S20 | `docs.docker.com/ai/cagent/` | el cambio de nombre de v1.30.0 | `docs.docker.com/ai/docker-agent/` |
| S21 | `CAGENT_MODELS_GATEWAY`, `CAGENT_CONFIG_DIR`, `CAGENT_PPROF_ADDR` | v1.30.0, aún se aceptan | `DOCKER_AGENT_MODELS_GATEWAY`, `DOCKER_AGENT_CONFIG_DIR`, `DOCKER_AGENT_PPROF_ADDR` |
| S22 | `docker/sandbox-templates:cagent` | el cambio de nombre | `docker/sandbox-templates:docker-agent` |
| S23 | un helper `--command` escrito como `./helper` o `cat token` | v0.46.0, 2026-09-28 | Una ruta absoluta fuera de los mounts writes de la sandbox |
| S24 | `-p 3000:8080` une IPv4 e IPv6 | v0.42.0, 2026-09-07 | Default `tcp4`. Escribe `3000:8080/tcp` para los dos |
| S25 | kits de cualquier registry | v0.34.0, 2026-06-26 | Agrega el prefijo a `kit.allowedSources` |
| S26 | `docker cp` del binario del agente y `agent run dev-team.yaml` dentro | sbx y la plantilla `docker-agent` | `sbx run docker-agent .` o `docker agent run --sandbox agent.yaml` |
| S27 | una sandbox por workspace | los nombres usan `<agent>-<workdir>` por defecto | Nombra las sandboxes con `--name` |
| S28 | Windows 10 está soportado | v0.35.0, 2026-07-10 | Windows 11 con la Windows Hypervisor Platform |
| S29 | el gateway del Toolkit en `host.docker.internal:8811` en cinco pasos | v0.38.0, 2026-08-06 | `sbx mcp add` y `sbx mcp load`. El gateway del Toolkit es aparte |
| S30 | un modelo juez Anthropic de pago para `eval` | v1.147.0, 2026-10-05 | Default `openai/gpt-5.6-terra`, cualquier `provider/model` funciona |

Sources: manual.json (pin, sources, quoteSources); research/sources/README.md (origins, commits, tags, versions, and the trim of 2026-10-08); research/sources/LICENSES.md; research/conflicts-register.md (rows C1 to C122 and S1 to S30, with the plan's citations in research/plan.md used to pick the rows); research/sources/probes/ (the probe timestamps); capture/out/13-kit-builder-status.txt, 13-kit-v3-inspect.txt, 21-session-db.txt, 23-a2a.http, 23-agent-card.json, 27-sandbox-run.txt, 28-buildx.txt, 28-index.json, 28-kit-inspect-source.txt, 28-manifest.json, 28-manifest-docker-driver.json, 29-docker-plugins.txt, 29-docker-sandbox.txt (the files that rows C62 and C113 to C122 name)