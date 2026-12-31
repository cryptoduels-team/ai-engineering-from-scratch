Docker Sandboxes en `sbx` v0.47.0 y Docker Agent en `docker-agent` v1.149.0, desde el primer sandbox hasta un agente que sirves y compartes. La edición web está en [aiengineeringfromscratch.com/manual-docker-sandboxes-101.html](https://aiengineeringfromscratch.com/manual-docker-sandboxes-101.html), y cada release del curso adjunta el PDF como `aiefs-manual-docker-sandboxes-101.pdf`.

## Qué contiene

- 33 secciones en 7 partes, y luego ocho secciones de referencia. Las partes 1 a 4 cubren ambos productos en una página, el sandbox y su daemon, las capas de aislamiento, y los kits con archivos de entorno. Las partes 5 a 7 cubren el archivo de agente y su ejecución, el agente servido y compartido, y la operación.
- 34 figuras y una lámina de portada, dibujadas con el kit de figuras a partir de los archivos de captura. Se animan en la web y muestran el cuadro final en impresión.
- Un kit de captura en `capture/`, en Python solo con la biblioteca estándar. Ejecuta los binarios reales `sbx`, `docker-agent` y `docker` y escribe lo que imprimen en `capture/out/`.
- 111 listados. 94 provienen de `capture/out/`, 11 de `capture/fixtures/`, uno de `capture/run.py` y cinco de las fuentes incluidas.
- Un registro de 122 conflictos entre el texto de ayuda, la documentación, los repositorios, las notas de release, las publicaciones de blog, las charlas y los hilos de la comunidad. Cada conflicto tiene la resolución que imprime el manual. El registro también enumera 30 consejos obsoletos, y la sección de migración imprime cada uno con su forma actual.
- Un libro mayor de 22 afirmaciones de páginas de Docker y de la comunidad, cada una con un veredicto y el archivo de captura que la respalda.
- 21 comportamientos que mostró la ejecución grabada y que la documentación no mencionaba, enumerados en `capture/README.md`.

## Archivos

| Ruta | Contiene |
|---|---|
| `manual.json` | el manifiesto: el pin, las partes, la paleta, las fuentes |
| `front.md`, `sections/` | el texto, un archivo por sección |
| `figures/src/` | las fuentes de las figuras, convertidas en `figures/*.svg` |
| `capture/` | el kit, sus fixtures, sus casetes de modelo y su salida grabada en `capture/out/` |
| `research/sources/` | el texto de ayuda, el esquema de archivo de agente, la especificación de kit, las páginas de documentación y las notas de release incluidas, con sus licencias |
| `research/*.md` | el plan, el plan de captura y el registro de conflictos que citan las secciones |

## La máquina de grabación

El kit se grabó en una Mac con macOS 26.2 sobre Apple silicon, con estas versiones:

| Elemento | Versión |
|---|---|
| `sbx` | v0.47.0, revisión `0411f50e`, del cask de Homebrew |
| `docker-agent` | v1.149.0, de Homebrew, commit del tag `bf4169c` |
| Docker Desktop | 4.94.0, con Engine 29.8.2, buildx v0.37.2 y Compose v5.5.1 |
| Docker Model Runner | `docker model` v1.2.6 en el puerto TCP 12434, con el modelo `ai/qwen3:4b` |
| plantilla de sandbox | `docker/sandbox-templates:shell-docker`, Ubuntu 26.04.1 |
| Python | 3.14 |

El modelo por defecto documentado, `ai/qwen3:latest`, falló dos veces al descargarse en esa Mac con una discrepancia de digest. Por eso cada archivo de agente nombra `ai/qwen3:4b`. El kit no usa ningún proveedor alojado ni ninguna clave de API.

## Los niveles de captura

`sbx` inicia microVM reales a partir de imágenes en Docker Hub, y las ejecuciones de agente necesitan un modelo. Por eso el kit no puede correr sin conexión en CI. Graba tres niveles:

| Nivel | Qué necesita | Qué graba |
|---|---|---|
| A | `sbx`, `docker-agent` y el cliente `docker`, sin daemon, red, modelo ni clave | versiones, ayuda raíz, `docker-agent doctor`, `toolsets`, `models list`, una ejecución en seco y los comandos heredados de Desktop (archivos 00, 01, 16, 29) |
| B | `sbx` con sesión iniciada, el daemon sandboxd, descargas de imágenes de Docker Hub y HTTPS a `example.com` y `mcp.deepwiki.com` | el ciclo de vida del sandbox, puertos, `cp`, plantillas, `--clone`, política, secretos, MCP, kits, `env plan` y habilidades (archivos 02 a 15) |
| M | Docker Desktop 4.94.0 con Docker Model Runner en el puerto TCP 12434 y `ai/qwen3:4b` descargado, más contenedores, Compose, buildx y un registro local | ejecuciones de agente, equipos, permisos, sesiones, eval, cinco servidores, `share`, Model Runner, Compose, `run --sandbox` y la compilación del kit v3 (archivos 17 a 28, 98) |

El nivel C necesita Cloud Sandboxes, un token de GitHub o un cambio en `~/.ssh/config`. El kit no lo graba, y las secciones que lo necesitan citan la documentación.

La mayoría de las ejecuciones del nivel M reproducen un casete grabado de `capture/cassettes/` con `--fake`. El eval, tres de los servidores, una ejecución con `base_url` explícita y `run --sandbox` llaman al modelo en vivo con `temperature: 0`.

## Ejecutar el kit

```bash
cd manuals/docker-sandboxes-101
python3 capture/run.py --check
```

La comprobación captura de nuevo en un directorio temporal. Luego compara cada archivo con `capture/out/` después de enmascarar los valores que cambian en cada ejecución. Si `sbx`, `docker-agent` o `docker` no están instalados, la comprobación imprime `skipped` con el motivo y sale con 0. Si falta Docker Model Runner o `ai/qwen3:4b`, la comprobación ejecuta los niveles A y B e imprime `tier m skipped`.

Ejecuta `python3 capture/run.py` para grabar los archivos de nuevo. Antes de una ejecución completa, inicia sesión con `sbx login`, arranca Docker Desktop y descarga el modelo con `docker model pull ai/qwen3:4b`. El kit nunca inicia sesión ni descarga el modelo. Una ejecución completa de los tres niveles tarda unos 17 minutos en una laptop de la serie M cuando las imágenes ya están presentes.

El kit elimina los sandboxes, plantillas, contenedores y secretos que crea. La política de red global y las imágenes descargadas permanecen. `capture/README.md` enumera los requisitos previos, los puertos, las máscaras y cada fixture.

## Compilar y comprobar

Desde la raíz del repositorio:

```bash
node manuals/_shared/figkit.js build manuals/docker-sandboxes-101
node site/build-manuals.js
node scripts/audit_manuals.js --manual docker-sandboxes-101
```

En un host con los binarios, la auditoría ejecuta la comprobación completa de captura, que necesita la sesión iniciada y el modelo. Define `AIEFS_CAPTURE_SKIP=1` para omitir esa comprobación. La auditoría debe informar `TOTAL 0`. Consulta [manuals/AUTHORING.md](../AUTHORING.md) para el contrato.
