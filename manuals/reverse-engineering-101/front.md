# Cómo leer este manual

> Cada listing en este manual viene de un run grabado de rea 6.7.0 con Ghidra 12.1.4 sobre programas escritos para él, y cada regla remite a una fuente jerarquizada.

Este manual explica rea, el paquete `rea-agents` en la versión 6.7.0, con el provider de Ghidra 12.1.4. Sigue una pregunta desde un archivo que compilaste hasta un Evidence record que puedes comprobar. La pregunta es qué hace una función, y cómo lo sabe la herramienta.

## Para quién es este manual

Escribes C, Python, o JavaScript, y usas un agente de código como Claude, Cursor, Codex, OpenClaw, Hermes, o cualquier agente que lea SKILL.md. Nunca has leído código de máquina con un decompiler, y quieres comprobar lo que un agente te dice sobre un programa compilado.

Al terminar la última parte, podrás:

- Leer los headers del archivo, secciones, símbolos, y relocaciones de un programa compilado, y mapear una dirección a un offset del archivo.
- Ejecutar rea con el provider de Ghidra sobre un programa que construiste, y leer su Evidence record: confidence, authority, limitations, y unknowns.
- Encontrar una función, leer su assembly y pseudocódigo, seguir sus referencias, y decir dónde la salida del decompiler está incompleta.
- Probar una función reconstruida igual a la original ejecutando ambas sobre una grilla de entradas y comparando bytes después de enmascarar relocaciones.
- Manejar rea desde un agente por MCP, y mantener un ledger de evidencia que separe lo observado de lo inferido.

Cinco lecciones van más a fondo que rea. [La lección de ELF](phases/13-tools-and-protocols/32-program-anatomy-elf-from-scratch) construye un reader de archivo. [La lección de desensamblado](phases/13-tools-and-protocols/33-disassembly-and-control-flow) construye un decoder y un graph de control flow. [La lección de lifting](phases/13-tools-and-protocols/34-lifting-to-pseudocode) construye un lifter. [La lección de evidencia](phases/13-tools-and-protocols/35-evidence-confidence-and-unknowns) construye un ledger, y [la lección de prueba](phases/13-tools-and-protocols/36-rebuild-and-prove-equal) prueba un rebuild igual. Este manual se queda con rea y Ghidra.

## Cómo se hizo

El manual fija `rea-agents` 6.7.0, publicado el 2026-10-18, en el tag `rea-agents-6.7.0`, que es el commit `27dc42d10249f0410904a75c0997842eb03b931c`. Fija Ghidra 12.1.4 PUBLIC, compilado el 2026-Sep-21, y OpenJDK 21.0.12.1. Los hechos se verificaron el 2026-10-18. El release 6.7.0 también contiene los cambios de 6.6.0, que tuvo tag pero no se publicó en npm. El provider de WebAssembly, el provider de Go, el formato de raw-binary, y `DISCLAIMER.md` llegaron en 6.5.0. Este manual describe solo 6.7.0, y cada captura se grabó de nuevo para él.

Los hechos provienen de siete fuentes, jerarquizadas por autoridad. Cuando dos discrepan, gana la de mayor rango y el texto lo dice.

| Rango | Fuente | Lo que el manual toma de ella | Clave de fuente |
|---|---|---|---|
| 1 | el fuente de rea en el tag, `27dc42d` | cada afirmación sobre cómo funciona rea | los archivos fuente de cada sección, en el fuente del manual |
| 2 | la documentación de rea en el tag | comportamiento documentado, límites, y la regla de uso | `readme`, `cli`, `mcp`, `ghidra`, `native`, `install`, `readiness`, `ledgers`, `jsgraph`, o `design` y un encabezado |
| 3 | [las ejecuciones capturadas](manuals/reverse-engineering-101/capture/out) | cada listing y cada número en una figura | el nombre del archivo de captura |
| 4 | las especificaciones de ELF, Mach-O, x86-64, y AArch64 | formatos, encodings, y convenciones de llamada | `spec` y una sección |
| 5 | papers sobre análisis de programas | desensamblado, structuring, type recovery, y evaluación de decompilers | `paper` y un título |
| 6 | estatutos y decisiones judiciales | la ley del análisis y la interoperabilidad | `law` y una cita |
| 7 | release notes de herramientas | versiones de Ghidra y de otras herramientas | el release y su fecha |

Las citas del README de rea, `DISCLAIMER.md`, y la documentación se comprobaron contra las páginas en el tag `rea-agents-6.7.0`. Las citas de estatutos, especificaciones, y papers vienen de los textos oficiales. Ningún archivo fuente se copia a este repositorio.

## El kit de captura

[El kit de captura](manuals/reverse-engineering-101/capture) maneja la línea de comandos real de `rea` y su servidor MCP con el provider de Ghidra. Escribe lo que devuelven en [su carpeta de salida](manuals/reverse-engineering-101/capture/out), y usa solo la biblioteca estándar de Python. `python3 capture/run.py` graba todo. `python3 capture/run.py --check` graba de nuevo en un directorio temporal y compara con el set grabado después de enmascarar los valores que cambian en cada run.

El subject necesita Ghidra, un JDK, y Node, así que el kit no puede correr en el CI del repositorio. Cuando falta rea 6.7.0, Ghidra 12.1.4, o JDK 21, `--check` imprime `skipped` con el motivo y sale 0. Cada archivo capturado se grabó en una máquina:

| Ítem | Valor |
|---|---|
| Host | una laptop Apple silicon, macOS 26.2, build 25C56, arm64 |
| rea | `rea-agents` 6.7.0 desde el cache de npx, Node 22.22.0 |
| Ghidra | 12.1.4 PUBLIC desde Homebrew, `GHIDRA_INSTALL_DIR=/opt/homebrew/Cellar/ghidra/12.1.4/libexec` |
| JDK | OpenJDK 21.0.12.1 desde Homebrew, `JAVA_HOME=/opt/homebrew/opt/openjdk@21` |
| clang | Apple clang 17.0.0, target `arm64-apple-darwin25.2.0` |
| Grabado el | 2026-10-18 |

El kit graba cada comando one-shot en `00-commands.txt`, cada uno con su exit status y su tiempo. Graba una sesión MCP de 25 intercambios en `10-mcp-*.json`, y dos bundles de Evidence. Un run completo toma unos 125 s, y cada comando one-shot que necesita Ghidra toma 7 a 9 s. Dos runs en el host de grabación produjeron registros idénticos ([la captura](manuals/reverse-engineering-101/capture/README.md)). Cada fixture es un programa escrito para este manual, y `00-fixtures.txt` lista sus hashes.

## Convenciones

`rea` nombra la línea de comandos 6.7.0 en cada comando. El kit la inició desde el cache de npx como `node .../node_modules/rea-agents/scripts/rea.mjs`, y `rea mcp` nombra el servidor MCP del mismo paquete.

`$CAPTURE` representa el directorio de captura, `$OUT` para `capture/out/`, `$WORK` para el directorio de trabajo del kit, y `$HOME` para el directorio home. Los valores que cambian en cada run aparecen como tokens como `<hash>` y `<ts>`. Las direcciones son hexadecimales `0x` en minúscula, tal como las imprime rea. `_percent_change` con un `_` al frente es el símbolo de Mach-O, y `percent_change` es el nombre en C y el símbolo de ELF.

Cada sección registra sus fuentes en el código fuente del manual, donde la auditoría verifica cada cita y cada número. Las secciones no las muestran. La referencia de fuentes las lista.

Un listing copia líneas de un archivo de captura sin cambios, y un `…` marca un recorte que explica la nota.

Las figuras se animan en la web, donde un botón Replay reproduce los pasos de nuevo. La versión impresa y el movimiento reducido muestran el frame final.

## Una primera ejecución

Necesitas rea 6.7.0, Ghidra 12.1.4, y un JDK 21 en `PATH` o en `JAVA_HOME`. Después de la instalación, nada en este run usa la red. Exporta los dos paths, luego pregúntale al doctor:

```bash
export GHIDRA_INSTALL_DIR=/opt/homebrew/Cellar/ghidra/12.1.4/libexec
export JAVA_HOME=/opt/homebrew/opt/openjdk@21
rea doctor --provider ghidra --format json
```

En la Mac de captura el reporte empieza así:

```listing
title: el veredicto del doctor para el scope de Ghidra
source: capture/out/01-doctor-ghidra.json
lang: json
note: Recortado a los dos veredictos y el scope. Los nueve checks están recortados, y la sección 2.2 los lee.
---
{
  "healthy": true,
  "environment_healthy": false,
  "scope": {
    "mode": "explicit",
    "clients": [],
    "providers": [
      "ghidra"
    ],
    "skill": false,
    "target": null
  },
…
```

Luego construye el fixture. Copia `capture/fixtures/ledger.c` y `ledger-main.c` a un directorio scratch y compílalos:

```bash
clang -O1 -o ledger-arm64-O1 ledger.c ledger-main.c
rea function ledger-arm64-O1 _percent_change --provider ghidra --format json
```

Otro clang da otros bytes, y con ellos otro SHA-256 y otro `evidence_id`, así que tu registro diferirá de la captura en esos campos. La captura grabó su run así:

```listing
title: la primera pregunta
source: capture/out/00-commands.txt
lang: text
note: El tiempo está recortado, porque cambia con cada grabación y se queda entre 7 y 9 s.
---
$ rea function fixtures/ledger-arm64-O1 _percent_change --provider ghidra --format json
[exit 0] (… s) -> 06-function-percent-change.json
```

Abre `capture/out/06-function-percent-change.json` junto a tu propia salida. [La sección 1.2](#s-rea-function-end-to-end) lo lee campo por campo.

## Cómo se ordenan las partes

La parte 1 pone rea en una página. La parte 2 cubre el derecho a analizar y la instalación. Las partes 3 a 5 toman una investigación por partes: el archivo mismo, el provider de Ghidra, y el Evidence record. La parte 6 cubre JavaScript y WebAssembly. La parte 7 prueba un rebuild igual fuera de rea. La parte 8 maneja rea desde un agente, y la referencia guarda las tablas de consulta:

```parts
```

## El color en las figuras

Cada tono mantiene un significado en todas las figuras:

```palette
```

[La figura](#fig-0-1) enseña los ocho estilos de flecha con intercambios de la sesión MCP grabada.

```figure
id: fig-0-1
kind: sequence
title: cómo leer una figura de secuencia en este manual
claim: Cada estilo de flecha marca un tipo de intercambio, y toda etiqueta salvo la llamada al modelo es un nombre o mensaje real de la sesión grabada.
caption: Lee cada fila numerada desde la cola de la flecha hasta su cabeza, y la nota bajo cada etiqueta nombra el estilo. Las filas 1 a 8 provienen de las capturas de la sesión MCP y el log del servidor. La fila 9 es la llamada al modelo que el kit no graba.
```

La llamada al modelo en la fila 9 pertenece al agente, que [la parte 8](#p-8) dibuja con su propia lifeline.

Sources: manual.json; rea LICENSE, DISCLAIMER.md; capture/README.md; capture/run.py; capture/fixtures/ledger.c, ledger-main.c; capture/out/00-commands.txt, 00-fixtures.txt, 00-versions.txt, 01-doctor-ghidra.json, 06-function-percent-change.json, 10-mcp-03-open-binary-O1.json, 10-mcp-09-analyze-function-percent-change-O1.json, 10-mcp-13-analyze-function-missing.json, 10-mcp-14-export-evidence-bundle-O1.json, 10-mcp-server.log, 10-mcp-session.txt