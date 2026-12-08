# Fuentes

> Un árbol de fuente fijado, sus páginas de documentación, una captura registrada, y las especificaciones, papers y estatutos, ordenados por autoridad.

El pin es `rea-agents` 6.7.0, el paquete npm publicado el 2026-10-18, cuyo tag `rea-agents-6.7.0` es el commit `27dc42d10249f0410904a75c0997842eb03b931c` de `github.com/morluto/rea`. El proveedor es Ghidra 12.1.4 con OpenJDK 21.0.12.1. Los hechos se verificaron el 2026-10-18 contra un checkout de solo lectura de ese commit. Los archivos fuente de cada sección son rutas dentro de él.

## Las fuentes ordenadas

Cuando dos fuentes discrepan, gana la de mayor rango y la sección lo dice.

| Rango | Fuente | Se usa para | Source key |
|---|---|---|---|
| 1 | el fuente de rea en `27dc42d` | toda afirmación sobre cómo funciona rea | el archivo |
| 2 | la documentación de rea en `27dc42d` | comportamiento documentado, límites y reglas de uso responsable | `{{mcp ...}}`, `{{cli ...}}`, `{{install ...}}`, y las otras claves de abajo |
| 3 | [la captura](manuals/reverse-engineering-101/capture/out), registrada el 2026-10-18 | cada listado y cada número de una figura | el nombre del archivo |
| 4 | las especificaciones de formato y arquitectura | ELF, Mach-O, x86-64, AArch64, convenciones de llamada | `{{spec ...}}` |
| 5 | papers sobre análisis de programas y evaluación de descompiladores | desensamblado, lifting, recuperación de tipos y las mediciones de 2026 | `{{paper ...}}` y un enlace |
| 6 | estatutos y decisiones judiciales | la ley del análisis y la interoperabilidad | `{{law ...}}` |
| 7 | release notes de herramientas | versiones de Ghidra y de otras herramientas | el archivo |

Cada source key se declara sin un archivo local, porque ningún archivo fuente se copia a este repositorio. Los hechos se contrastaron contra el tag fijado cuando se escribió el manual, y el tag no cambia.

## La documentación de rea

Cada quote key nombra una página del repositorio de rea en el tag `rea-agents-6.7.0`. El repositorio está bajo la licencia MIT, copyright 2026 morluto.

| Clave | Ruta en el repositorio de rea |
|---|---|
| `readme` | `README.md` |
| `cli` | `docs/cli.md` |
| `mcp` | `docs/mcp-contracts.md` |
| `ghidra` | `docs/ghidra-provider.md` |
| `native` | `docs/native-investigation.md` |
| `install` | `docs/installation.md` |
| `readiness` | `docs/reconstruction-readiness.md` |
| `ledgers` | `docs/reconstruction-obligation-ledgers.md` |
| `jsgraph` | `docs/javascript-application-graph.md` |
| `design` | `docs/tool-design.md` |

`DISCLAIMER.md` está en la raíz del tag. [La sección 2.1](#s-the-readme-use-rule-and-the-law) lo lee.

## La captura

[El kit de captura](manuals/reverse-engineering-101/capture) manejó rea 6.7.0 y su servidor MCP en un Mac con Apple silicon. Escribió 69 archivos en [su carpeta de salida](manuals/reverse-engineering-101/capture/out). El host corrió macOS 26.2, Node 22.22.0, Ghidra 12.1.4 de Homebrew, OpenJDK 21.0.12.1, Apple clang 17.0.0 y WABT 1.0.42, que corre `inspect-wasm-artifact` ([la captura](manuals/reverse-engineering-101/capture/out/00-versions.txt)). Los objetivos son [programas escritos para este manual](manuals/reverse-engineering-101/capture/fixtures), y [la lista de fixtures](manuals/reverse-engineering-101/capture/out/00-fixtures.txt) guarda el SHA-256 de cada uno.

`python3 capture/run.py --check` volvió a registrar el set completo en un directorio temporal y lo comparó con el set registrado. La comparación enmascara timestamps, duraciones, ids y rutas temporales, y los 69 archivos coincidieron. Los ids de Evidence son hashes de contenido y se compararon sin enmascarar. Los archivos de prueba no son salida de rea. Guardan las dos pruebas de [la lección 36](phases/13-tools-and-protocols/36-rebuild-and-prove-equal), ejecutadas por el kit sobre `ledger-x86_64-O1.o` con el clang del host.

## Fuentes externas

Dos estudios externos se citan en las Partes 7 y 8 con sus URLs. El primero es Liu, Raff y Micinski, When LLM Decompilers Recompile More and Preserve Less, arXiv 2609.05370, 2026. El segundo es Santos-Grueiro, When Binaries Talk Back, arXiv 2607.12507, 2026. La Parte 7 cita dos especificaciones. Son el Intel 64 and IA-32 Architectures Software Developer's Manual, Volume 2, y el Arm Architecture Reference Manual for A-profile, DDI 0487.

Sources: manual.json (pin, sources, quoteSources, capture); rea LICENSE; capture/README.md; capture/out/00-versions.txt, 00-fixtures.txt