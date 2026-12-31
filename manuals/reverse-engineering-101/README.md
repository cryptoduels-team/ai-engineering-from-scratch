# Reverse Engineering 101

rea, el paquete `rea-agents` en 6.7.0, con el proveedor de Ghidra 12.1.4, desde el primer `rea doctor` hasta un agente que mantiene un libro de evidencia por MCP. La edición web está en [aiengineeringfromscratch.com/manual-reverse-engineering-101.html](https://aiengineeringfromscratch.com/manual-reverse-engineering-101.html), y cada release del curso adjunta el PDF como `aiefs-manual-reverse-engineering-101.pdf`.

## Qué contiene

- 26 secciones en 8 partes, y luego seis secciones de referencia. La parte 1 pone rea en una página, la parte 2 cubre el derecho a analizar y la instalación, las partes 3 a 5 cubren el artefacto, el proveedor de Ghidra y el registro de Evidence, la parte 6 cubre JavaScript y WASM, la parte 7 demuestra que una reconstrucción es igual, y la parte 8 maneja rea desde un agente.
- Una lámina de portada y las figuras que enumera el índice de figuras, dibujadas con el kit de figuras a partir de los archivos de captura. Se animan en la web y muestran el cuadro final en impresión.
- Un kit de captura en `capture/`, en Python solo con la biblioteca estándar. Ejecuta la línea de comandos real de `rea` y su servidor MCP con Ghidra, y escribe lo que devuelven en `capture/out/`.
- Listados cortados de `capture/out/`, y citas comprobadas contra el README y la documentación de rea en el tag.
- Cuatro programas fixture escritos para este manual: `ledger.c` con cuatro funciones, `ledger-main.c`, una aplicación JavaScript de seis archivos, y un módulo de texto de WebAssembly. Los fixtures también guardan un paquete de Evidence que escribió rea 6.5.0 y dos archivos pequeños de configuración de Claude Code para `rea setup`.

## Archivos

| Ruta | Contiene |
|---|---|
| `manual.json` | el manifiesto: el pin, las partes, la paleta, las fuentes, la lámina de portada |
| `front.md`, `sections/` | el texto, un archivo por sección |
| `figures/src/` | las fuentes de las figuras, convertidas en `figures/*.svg` |
| `capture/` | el kit, sus fixtures y su salida grabada en `capture/out/` |
| `examples/` | `mcp-registration.json`, el registro MCP que enumera la sección 8.1 |

## El pin

| Elemento | Valor |
|---|---|
| rea | `rea-agents` 6.7.0, publicado el 2026-10-18, tag `rea-agents-6.7.0`, commit `27dc42d10249f0410904a75c0997842eb03b931c` |
| Ghidra | 12.1.4 PUBLIC, compilada el 2026-Sep-21 |
| JDK | OpenJDK 21.0.12.1 |
| Verificado | 2026-10-18 |

La release 6.7.0 lleva los cambios de 6.6.0, que se marcó con tag pero no se publicó en npm. Los proveedores de WebAssembly y Go, el formato de binario crudo y `DISCLAIMER.md` llegaron en 6.5.0. Cada afirmación de este manual describe 6.7.0, y cada captura se grabó de nuevo con ella.

## El host de grabación

El kit se grabó en una Mac con macOS 26.2 sobre Apple silicon, con estas versiones:

| Elemento | Versión |
|---|---|
| rea | `rea-agents` 6.7.0 de la caché de npx, Node 22.22.0 |
| Ghidra | 12.1.4 de Homebrew, `GHIDRA_INSTALL_DIR=/opt/homebrew/Cellar/ghidra/12.1.4/libexec` |
| JDK | OpenJDK 21.0.12.1 de Homebrew, `JAVA_HOME=/opt/homebrew/opt/openjdk@21` |
| clang | Apple clang 17.0.0 |
| WABT | 1.0.42 de Homebrew. `inspect-wasm-artifact` ejecuta sus herramientas a través de `REA_WABT_BIN_DIRECTORY`. |

## Ejecutar el kit

```bash
cd manuals/reverse-engineering-101
python3 capture/run.py --check
```

La comprobación captura de nuevo en un directorio temporal. Luego compara cada archivo con `capture/out/` después de enmascarar marcas de tiempo, duraciones, ids de ejecución, rutas temporales e ids de proceso. Si faltan rea 6.7.0, Ghidra 12.1.4 o JDK 21, la comprobación imprime `skipped` con el motivo y sale con 0. Una ejecución completa tarda unos 125 s en el host de grabación, y `capture/README.md` enumera cada archivo que escribe y cada corte que hace.

Ejecuta `python3 capture/run.py` para grabar los archivos de nuevo, y `python3 capture/run.py --build-fixtures` para reconstruir los binarios fixture. Otro clang cambia los ejecutables y los objetos, y con ellos cada SHA-256, cada `evidence_id` y cada digest de paquete en `capture/out/`, así que una reconstrucción necesita una grabación nueva.

## Compilar y comprobar

Desde la raíz del repositorio:

```bash
node manuals/_shared/figkit.js build manuals/reverse-engineering-101
node site/build-manuals.js
node scripts/audit_manuals.js --manual reverse-engineering-101
```

En un host con rea, Ghidra y el JDK, la auditoría ejecuta la comprobación completa de captura, que tarda unos dos minutos. Define `AIEFS_CAPTURE_SKIP=1` para omitir esa comprobación. La auditoría debe informar `TOTAL 0`. Consulta [manuals/AUTHORING.md](../AUTHORING.md) para el contrato.
