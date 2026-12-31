# Fuentes primarias incluidas para "Docker Sandboxes and Docker Agent 101"

Descargadas el 2026-10-08 (las páginas de documentación, los archivos de GitHub y las lecturas de API ese mismo día; los SHA de commit se volvieron a leer a las 11:11Z) para el manual en manuals/docker-sandboxes-101. El objetivo es que la auditoría pueda comprobar cada cita palabra por palabra contra una copia local.

Cómo se arman los archivos:

- Los archivos `docs-*.md` guardan el markdown crudo que docs.docker.com sirve en la URL de cada página con `.md` añadido. Cada página empieza con la línea `<!-- page: <url> fetched 2026-10-08 -->`, seguida del texto de la página tal como se sirvió (cada texto de página empieza con su propio encabezado `# Title`). El texto de las páginas no se edita.
- Los archivos de GitHub se descargaron de raw.githubusercontent.com en el SHA de commit fijado que se nombra abajo, no de una rama en movimiento. Las fuentes de un solo archivo (`agent-schema.json`, `SPEC-v3.md`, CHANGELOG, READMEs) son copias byte a byte del archivo del repositorio. Para docker/docker-agent y docker/sandbox-kit-spec cada archivo descargado se comprobó contra el tamaño en bytes del listado del árbol de git (0 discrepancias); los otros README no se comprobaron por tamaño.
- Los SHA de commit de la rama main de los siete repositorios se volvieron a leer al final de la ejecución; ninguno se había movido.
- Las copias locales de los archivos por página, los listados de árbol y las respuestas crudas de la API se guardan fuera de este directorio (cuaderno de la sesión, aiefs-docker-sources-work-20261008) y no forman parte del entregable. `manifest/` guarda las listas de URL y de archivos y el estado de descarga de cada página (252 páginas: 252 OK, 0 fallidas, 0 con respaldo de HTML).
- `SHA256SUMS.txt` tiene una suma de verificación de cada archivo de este directorio.

## SHA de commit y versiones en el momento de la descarga

| Elemento | Valor |
|---|---|
| docker/docs main | `2c8a358489b56cd24069cc9e3a3d9a7b376dcfe7` (2026-10-08T07:18:51Z); la página de índice de la documentación se sirvió con last-modified 2026-10-08T07:22:35Z (no se conoce el commit exacto de la compilación del sitio) |
| docker/docker-agent main | `7a69c316f03c635d8d1951bc4677c59b47beedc7` (2026-10-08T09:35:36Z); última release v1.149.0 (2026-10-07) |
| docker/sandbox-kit-spec main | `4be7f4dff4d647f10c51dcdb392ce3fa18dc3e96` (2026-10-07T17:26:27Z); último tag v3.0.0-m.8 (pre-release, 2026-10-02, commit del tag `129be2ff45e8f9463450eb3cf04ddcb52c2b76e5`); los 8 tags son pre-releases m.1 a m.8, no existe un v3.0.0 estable |
| docker/sbx-releases main | `2329d12106fee653c0890152947fdd827e00cfd0` (2026-10-05T14:36:51Z); última estable v0.47.0 (2026-10-05), última rc v0.48.0-rc4 (2026-10-08) |
| docker/mcp-gateway main | `a34df45d4ec0e941a9853ad768c4f6cd818966b3` (2026-09-16T18:47:05Z) |
| docker/model-runner main | `ed3e67a8205b8d068b9c65b30d3708132a231bba` (2026-10-08T09:10:52Z) |
| docker/compose-for-agents main | `bfd4fe952591495af757a1a737c7eacc78c75c15` (2026-09-02T19:09:37Z) |
| binario sbx usado para el texto de ayuda | v0.47.0 0411f50ee4700fe7bd37e6e7e3aced563e850ca9 |
| binario docker-agent usado para el texto de ayuda | v1.149.0, Commit: Homebrew |
| notas de release de Docker Desktop | entrada más reciente 4.94.0 |

## Archivos

| Archivo | Origen (URL o comando) | Commit, tag o versión | Líneas | Fecha de descarga | Licencia |
|---|---|---|---|---|---|
| `docs-sandboxes.md` | 79 páginas, todas las de https://docs.docker.com/ai/sandboxes/ (lista de https://docs.docker.com/sitemap.xml; cada página descargada como `<page URL without trailing slash>.md`; lista en manifest/pages-sandbox.txt) | sitio servido 2026-10-08 (cabecera last-modified de la página de índice 2026-10-08T07:22:35Z); repositorio fuente docker/docs main en el momento de la descarga 2c8a358489b56cd24069cc9e3a3d9a7b376dcfe7 | 15279 | 2026-10-08 | Apache-2.0 (docker/docs) |
| `docs-docker-agent.md` | 108 páginas, todas las de https://docs.docker.com/ai/docker-agent/ (manifest/pages-docker-agent.txt) | igual que arriba | 21284 | 2026-10-08 | Apache-2.0 (docker/docs) |
| `docs-model-runner.md` | 8 páginas, todas las de https://docs.docker.com/ai/model-runner/ (manifest/pages-model-runner.txt) | igual que arriba | 2414 | 2026-10-08 | Apache-2.0 (docker/docs) |
| `docs-mcp.md` | 10 páginas bajo https://docs.docker.com/ai/mcp-catalog-and-toolkit/ (MCP Toolkit, MCP Gateway, MCP Catalog; manifest/pages-mcp-catalog-and-toolkit.txt). La página del sandbox-side MCP gateway /ai/sandboxes/mcp-gateway está en docs-sandboxes.md | igual que arriba | 2302 | 2026-10-08 | Apache-2.0 (docker/docs) |
| `docs-compose-models.md` | 3 páginas: https://docs.docker.com/ai/compose/models-and-compose/ , https://docs.docker.com/reference/compose-file/models/ , https://docs.docker.com/compose/how-tos/provider-services/ (manifest/pages-compose-models.txt) | igual que arriba | 547 | 2026-10-08 | Apache-2.0 (docker/docs) |
| `docs-desktop-release-notes.md` | https://docs.docker.com/desktop/release-notes.md (la forma `/index.md` devuelve 404); archivo completo, entrada más reciente 4.94.0 | igual que arriba | 5994 | 2026-10-08 | Apache-2.0 (docker/docs) |
| `docs-sandboxes-api.md` | EXTRA (no está en la lista de captura): 44 páginas bajo https://docs.docker.com/ai/sandboxes-api/ (manifest/pages-sandboxes-api.txt) | igual que arriba | 5036 | 2026-10-08 | Apache-2.0 (docker/docs) |
| `agent-schema.json` | https://raw.githubusercontent.com/docker/docker-agent/7a69c316f03c635d8d1951bc4677c59b47beedc7/agent-schema.json (ruta agent-schema.json confirmada en el árbol del repositorio); literal | docker/docker-agent main = 7a69c316f03c635d8d1951bc4677c59b47beedc7 (confirmado 2026-10-08T09:35:36Z) | 3664 | 2026-10-08 | Apache-2.0 |
| `docker-agent-CHANGELOG.md` | CHANGELOG.md en la raíz de docker/docker-agent; literal; entrada más reciente v1.149.0 (2026-10-07); no hay entrada v1.146.0 | docker/docker-agent main = 7a69c316f03c635d8d1951bc4677c59b47beedc7 | 6867 | 2026-10-08 | Apache-2.0 |
| `docker-agent-releases.md` | https://api.github.com/repos/docker/docker-agent/releases?per_page=40; 40 releases de v1.149.0 (2026-10-07) hasta v1.110.0 (2026-07-15), tag, fecha, cuerpo; la lista de la API no tiene v1.146.0 | lectura de API 2026-10-08 | 2395 | 2026-10-08 | Apache-2.0 (notas de release de un proyecto Apache-2.0) |
| `docker-agent-README.md` | README.md en la raíz de docker/docker-agent; literal | docker/docker-agent main = 7a69c316f03c635d8d1951bc4677c59b47beedc7 | 100 | 2026-10-08 | Apache-2.0 |
| `docs-docker-agent-repo.md` | README.md más 126 archivos markdown bajo docs/ más 3 archivos que no son markdown (docs/data/nav.yml, docs/configuration/sandbox/kit/docker-agent.yaml, docs/configuration/sandbox/kit/docker-agent.dockerfile) de docker/docker-agent, 130 secciones de archivo con marcadores `<!-- file: ... -->` (manifest/files-docker-agent-repo.txt). No se incluyen de docs/: imágenes, gifs, mp4, svg y archivos del tema del sitio (layouts, css, js, hugo.yaml, configuración de lint) | docker/docker-agent main = 7a69c316f03c635d8d1951bc4677c59b47beedc7 | 26932 | 2026-10-08 | Apache-2.0 |
| `SPEC-v3.md` | docs/spec/SPEC-v3.md de docker/sandbox-kit-spec (ruta encontrada en el árbol del repositorio; no hay SPEC-v3.md en la raíz); literal, rama main | docker/sandbox-kit-spec main = 4be7f4dff4d647f10c51dcdb392ce3fa18dc3e96 (confirmado 2026-10-07T17:26:27Z). Último tag: v3.0.0-m.8 (pre-release, 2026-10-02, commit del tag 129be2ff45e8f9463450eb3cf04ddcb52c2b76e5). Main va por delante del tag. | 1145 | 2026-10-08 | Apache-2.0 |
| `SPEC-v3-at-v3.0.0-m.8.md` | EXTRA: docs/spec/SPEC-v3.md en el último tag v3.0.0-m.8; literal. Difiere de SPEC-v3.md en main en 29 líneas cambiadas (main añade la capacidad `agent-interactive-sessions@1`; el texto del tag no la nombra) | tag v3.0.0-m.8 = 129be2ff45e8f9463450eb3cf04ddcb52c2b76e5 | 1138 | 2026-10-08 | Apache-2.0 |
| `kit-capabilities.md` | 20 páginas de capacidades: docs/spec/capabilities/com.docker.sandbox/*.md de docker/sandbox-kit-spec, con marcadores `<!-- page: ... -->` (nombres: agent-context@1, agent-interactive-sessions@1, agent-sessions@1, agent-skill@1, agent-skills@1, credential@1, git-identity@1, host-mount@1, kit-registry@1, lifecycle@1, long-running@1, network-policy@1, network-policy@2, port@1, privileged@1, resources@1, sbx@1, ssh-agent@1, usb-device@1, volume@1) | docker/sandbox-kit-spec main = 4be7f4dff4d647f10c51dcdb392ce3fa18dc3e96 | 1976 | 2026-10-08 | Apache-2.0 |
| `kit-spec-extras.md` | EXTRA: README.md, docs/kit-intro.md, docs/spec/conformance.md, docs/agent-context-placement.md, RELEASES.md, GOVERNANCE.md, NOTICE, MAINTAINERS de docker/sandbox-kit-spec, con marcadores de archivo | docker/sandbox-kit-spec main = 4be7f4dff4d647f10c51dcdb392ce3fa18dc3e96 | 1412 | 2026-10-08 | Apache-2.0 |
| `kit.schema.json` | EXTRA: schema/kit.schema.json de docker/sandbox-kit-spec; literal (los esquemas por capacidad bajo schema/capabilities/ no se incluyen) | docker/sandbox-kit-spec main = 4be7f4dff4d647f10c51dcdb392ce3fa18dc3e96 | 827 | 2026-10-08 | Apache-2.0 |
| `sbx-releases.md` | https://api.github.com/repos/docker/sbx-releases/releases?per_page=100, páginas 1 a 3 (100 + 100 + 5), 205 releases, de más nueva a más antigua por fecha de publicación. Mezcla: 32 tags estables (v0.21.0 el 2026-03-31 a v0.47.0 el 2026-10-05), 54 release candidates, 11 compilaciones nightly, 108 compilaciones dev (tag `dev-<sha>`). Última estable: v0.47.0; última rc: v0.48.0-rc4 (2026-10-08) | lectura de API 2026-10-08; repositorio docker/sbx-releases main = 2329d12106fee653c0890152947fdd827e00cfd0 | 6343 | 2026-10-08 | Propietaria, Docker Inc. (las notas de release son texto de Docker, citadas como notas de release) |
| `mcp-gateway-README.md` | README.md de docker/mcp-gateway; literal | docker/mcp-gateway main = a34df45d4ec0e941a9853ad768c4f6cd818966b3 | 343 | 2026-10-08 | MIT |
| `model-runner-README.md` | README.md de docker/model-runner; literal | docker/model-runner main = ed3e67a8205b8d068b9c65b30d3708132a231bba | 501 | 2026-10-08 | Apache-2.0 |
| `compose-for-agents-README.md` | README.md de docker/compose-for-agents; literal | docker/compose-for-agents main = bfd4fe952591495af757a1a737c7eacc78c75c15 | 72 | 2026-10-08 | Apache-2.0 OR MIT (licencia dual, la usuaria elige) |
| `help-sbx.md` | copiado de $HOME/.cache/aiefs-manuals-wip/docker-research/cli/sbx.md; árbol completo de `sbx --help` (salida de programa, capturada el 2026-10-08) | sbx v0.47.0 0411f50ee4700fe7bd37e6e7e3aced563e850ca9 (cask de Homebrew) | 4989 | 2026-10-08 | Salida de programa del binario propietario sbx |
| `help-sbx-cloud.md` | copiado de .../docker-research/cli/sbx-cloud.md; `sbx --cloud --help` | sbx v0.47.0 | 55 | 2026-10-08 | Salida de programa del binario propietario sbx |
| `help-docker-agent.md` | copiado de .../docker-research/cli/docker-agent.md; árbol completo de `docker-agent --help` | docker-agent v1.149.0, Commit: Homebrew | 1734 | 2026-10-08 | Salida de programa del binario Apache-2.0 docker-agent |
| `help-legacy-docker-sandbox.md` | copiado de .../docker-research/cli/sandbox.md; `docker sandbox --help` del plugin heredado de la CLI de Docker | plugin Client Version v0.12.0 f13b3c1a96a8be40b06473bb3db0c26dbfe1878c (de cli/versions.txt) | 394 | 2026-10-08 | Salida de programa de un plugin de la CLI de Docker; licencia no comprobada (el binario del plugin, no el repositorio) |
| `help-legacy-docker-agent.md` | copiado de .../docker-research/cli/agent.md; `docker agent --help` del plugin heredado de la CLI de Docker | plugin v1.32.4, Commit bd55840ec12b55874dd9fccf88912f9b6bb3e3f3 (de cli/versions.txt) | 468 | 2026-10-08 | Salida de programa de la compilación del plugin docker-agent (docker/docker-agent es Apache-2.0) |
| `probes/` | copiado de .../docker-research/cli/probes/ (sondas de solo lectura sbx-*.txt, sondas docker-agent-*.txt; cada una empieza con la línea de comando y una marca de tiempo, y termina con el código de salida; capturadas el 2026-10-08 entre 06:57Z y 06:58Z). Contienen rutas locales de la máquina de captura (nombre de usuario en las rutas) y ningún valor de secreto | sbx v0.47.0; docker-agent v1.149.0 | 206 | 2026-10-08 | sbx-*: salida de binario propietario; docker-agent-*: salida de binario Apache-2.0 |
| `LICENSES.md` | escrito a partir de los archivos LICENSE, NOTICE y README de los repositorios de arriba | ver archivo | 283 | 2026-10-08 | no aplica |
| `README.md` | este archivo | no aplica | (este archivo) | 2026-10-08 | no aplica |
| `manifest/` | listas de URL, listas de archivos de repositorio, estado de descarga por página | no aplica | 692 | 2026-10-08 | no aplica |
| `SHA256SUMS.txt` | `shasum -a 256` de cada archivo aquí | no aplica | (generado) | 2026-10-08 | no aplica |

## Conclusiones sobre licencias (leídas en los archivos LICENSE de los repositorios; detalles y textos completos en LICENSES.md)

- docker/docs (origen de todos los docs-*.md): Apache-2.0. El apéndice de LICENSE dice "Copyright 2016 Docker, Inc."; README.md dice "Copyright 2013-2026 Docker, Inc., released under the Apache 2.0 license".
- docker/docker-agent: Apache-2.0. LICENSE conserva la línea de plantilla sin rellenar "Copyright [yyyy] [name of copyright owner]". Sin archivo NOTICE.
- docker/sandbox-kit-spec: Apache-2.0. LICENSE termina con "Copyright 2026 Docker, Inc."; NOTICE dice "Copyright 2026 Docker, Inc.".
- docker/model-runner: Apache-2.0, "Copyright 2025 Docker, Inc.".
- docker/compose-for-agents: dual, Apache-2.0 o MIT a elección de la usuaria; LICENSE.MIT dice "Copyright (c) 2025 Docker Inc.".
- docker/mcp-gateway: MIT, no Apache-2.0 ("Copyright (c) 2025 Docker"). Esto difiere del supuesto del informe de la tarea.
- docker/sbx-releases: propietaria. LICENSE dice "Copyright © 2026 Docker Inc. All rights reserved." y README.md dice "Proprietary — Docker Inc.". El binario sbx y su salida de ayuda siguen ese estado. Cita las notas de release y el texto de ayuda solo como citas breves.

## Hallazgos que importan para la auditoría

- La especificación de Sandbox Kit v3 es una pre-release (tags v3.0.0-m.1 a m.8); `SPEC-v3.md` en main difiere del tag m.8 (main nombra `agent-interactive-sessions@1`, el tag no). Decide cuál cita el manual y nómbrala.
- El plugin heredado `docker sandbox` (v0.12.0) y el plugin `docker agent` (v1.32.4) van muy por detrás del `sbx` actual (v0.47.0) y de `docker-agent` (v1.149.0); los archivos help-legacy-* se guardan para comparación, no como comportamiento actual.
- docker-agent no tiene v1.146.0 en el CHANGELOG ni en la lista de releases de la API (a v1.145.0 le sigue v1.147.0).
- sbx-releases mezcla compilaciones estables, rc, nightly y dev; la página de notas de release de la documentación (en docs-sandboxes.md) lista solo releases estables recientes.

## No descargados

Todos los elementos pedidos se descargaron. Ningún curl fue rechazado por el proxy del sandbox y ninguna URL necesitó un reintento con un host añadido. Lo siguiente no se incluyó a propósito (fuera de la lista de captura) o no existe:

- https://docs.docker.com/ai/ (la URL desnuda de la sección): no se pidió; las notas de investigación la registran como HTTP 404.
- Otras secciones /ai/: /ai/gordon (9 páginas) y /ai/skills (2 páginas) no se incluyen. La única página /ai/compose está en docs-compose-models.md.
- Páginas fuera de /ai/: /reference/cli/sbx (unos 115 páginas de referencia generadas), /reference/cli/docker/mcp/*, /reference/cli/docker/model/*, /offload, /agentic-platform, /compose/bridge/use-model-runner/. Los árboles de ayuda de sbx y de docker-agent (help-sbx.md, help-docker-agent.md) cubren en su lugar la superficie de la CLI.
- sandbox-kit-spec: esquemas JSON por capacidad (schema/capabilities/*), examples/, skills/, tck/ y fuentes Go.
- Repositorio docker-agent: fuentes Go, y las imágenes, gifs, mp4, svg y archivos del tema del sitio bajo docs/. Los archivos de raíz AGENTS.md, SECURITY.md, golang_developer.yaml se descargaron durante la ejecución pero no forman parte del entregable.
- Respaldos `.md` de páginas de docs.docker.com: no se necesitaron; `docs-html/` no se creó porque ninguna página necesitó el respaldo de HTML.

## Recortados el 2026-10-08

- agent-schema.json y docker-agent-CHANGELOG.md son ahora las copias del tag v1.149.0 (commit bf4169cdd31229d52385410c52c3dcc59b497858), que es el pin; las copias de main diferían en 22 y 55 líneas de diff.
- sbx-releases.md conserva solo las releases estables; se quitaron las compilaciones rc, nightly y dev.
- docs-docker-agent-repo.md y docker-agent-releases.md se eliminaron: el primero duplica docs-docker-agent.md, el segundo duplica el CHANGELOG.
- Las citas de Kit Spec usan SPEC-v3-at-v3.0.0-m.8.md (el tag fijado); SPEC-v3.md es la copia de main, citada solo para cambios no publicados.
- El texto de ayuda de sbx y las notas de release son salida de programa y texto de release propietarios de Docker. Las páginas de referencia de la CLI bajo docs.docker.com/reference/cli/sbx publican el mismo texto de ayuda bajo Apache-2.0.

## Añadidos el 2026-10-08 tras la actualización de Desktop

- help-desktop-4.94.md: la lista de plugins de Docker Desktop 4.94.0 en el host de grabación (agent v1.144.0, cliente model v1.2.6 con servidor v1.2.8, mcp v0.44.1, shim sandbox v0.13.0) y el aviso de eliminación que imprime `docker sandbox`. Salida de programa, capturada el 2026-10-08.
