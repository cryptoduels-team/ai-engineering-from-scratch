# Informe JSON, mapa de bytes en HTML y comparación de compilaciones

Etapa 6 de 6. Esta etapa compone las etapas 1 a 5 en tres artefactos: un informe JSON versionado, una página HTML independiente y un diff entre dos compilaciones. Las lecciones [32](../../../../../phases/13-tools-and-protocols/32-program-anatomy-elf-from-scratch/docs/en.md) y [40](../../../../../phases/13-tools-and-protocols/40-linking-loading-and-stripped-binaries/docs/en.md) comparan compilaciones a mano en sus laboratorios. Esta etapa convierte esa comparación en un solo comando.

## Qué vas a construir

Escribes seis funciones en el módulo `report`:

- `byte_map(data, section_list, segment_list=(), cells=128)` divide el archivo en porciones iguales y etiqueta cada una.
- `build_report(data, name="input", truth=None, min_string=4, cells=128)` devuelve el informe completo.
- `validate_report(report)` devuelve una lista de problemas, vacía cuando el informe es válido.
- `render_html(report)` devuelve una página HTML independiente.
- `diff_reports(old, new)` compara dos informes.
- `render_diff_text(diff)` imprime el diff como líneas.

La CLI suministrada las llama:

```bash
python3 cli.py inspect FILE [--truth UNSTRIPPED] [--json PATH] [--html PATH] [--min-string N] [--cells N]
python3 cli.py diff OLD NEW [--json PATH]
```

Sale con 0 si tiene éxito y con 2 y `error: ...` en la salida de error estándar para un archivo ilegible o no admitido.

## Por qué importa

Un informe que solo se imprime en una terminal no puede entrar en CI ni en un hilo de revisión. El informe JSON tiene un nombre de esquema, así que un script posterior puede rechazar un informe que no comprende. La página HTML muestra dónde están los bytes. En un mapa de bytes, un segmento grande de relleno de ceros, un bloque de alta entropía o una sección de código que creció se ven de inmediato. Cada cadena de la página viene del binario, así que la página las escapa todas. Un binario es una entrada que no controlas, incluso cuando lo compilaste tú.

## Resuelve un caso concreto

La compilación arm64 sin símbolos tiene 50.264 bytes. Con 128 celdas, la celda *i* cubre `[i × 50264 // 128, (i + 1) × 50264 // 128)`:

| Celda | Rango | Región | Entropía |
|---|---|---|---|
| 0 | 0 a 392 | `headers` | 2.1376 |
| 3 | 1178 a 1570 | `__text` | 3.4159 |
| 5 | 1963 a 2356 | `__text` | 5.9288 |
| 6 | 2356 a 2748 | `__cstring` | 2.4591 |
| 7 | 2748 a 3141 | `__TEXT` | 0.0 |
| 127 | 49871 a 50264 | `__LINKEDIT` | 5.9962 |

La regla de región: gana la sección con el mayor solapamiento. La celda 3 solapa `__text` (que empieza en 1512) en 58 bytes y ninguna otra sección, así que es `__text`. Una celda sin solapamiento de sección que termina en o antes de la primera sección es `headers`. En otro caso, la nombra el segmento con el mayor solapamiento, y sin segmento es `unmapped`. La celda 7 es el relleno de ceros al final de `__TEXT`. Las longitudes suman el tamaño del archivo, y cada celda empieza donde acaba la anterior.

La página HTML dibuja un cuadrado por celda. El matiz viene del nombre de la región y la opacidad es `0.25 + 0.75 × entropy / 8`, así que la celda 7 es tenue y la celda 5 es brillante.

El diff de las compilaciones `-O0` y `-O2`:

```text
tally-arm64-O0 -> tally-arm64-O2
section __TEXT,__text: 848 -> 768 (-80)
section __TEXT,__unwind_info: 104 -> 96 (-8)
symbol _tally_sum: 0x10000075c -> 0x100000740
...
recovered function starts: 6 -> 6
```

El optimizador eliminó 80 bytes de código, así que cada función después de `main` se movió. La lista de importaciones no cambió. El diff de las compilaciones con símbolos y sin símbolos lista ocho exportaciones eliminadas: strip reescribió el trie de exportaciones del ejecutable hasta dejar solo `__mh_execute_header`.

```figure
pj-binary-inspector-6
```

En el laboratorio, fija el tamaño de archivo, la cantidad de celdas y un rango de sección. El laboratorio calcula el rango de cada celda, el solapamiento y la región que elige la regla.

## Implementa el contrato

`byte_map(...) -> list[dict]`: lanza `ValueError` cuando `cells` es menor que 1. Usa `min(cells, len(data))` celdas, al menos 1. Cada elemento es `{"index", "offset", "length", "region", "entropy"}`.

`build_report(...) -> dict` con exactamente estas claves de nivel superior:

| Clave | Valor |
|---|---|
| `schema` | `"binary-inspector/report/v1"` (`REPORT_SCHEMA`) |
| `file` | `{"name", "size", "sha256"}` |
| `header` | `parse_header` |
| `sections`, `segments` | etapa 2 |
| `symbols` | etapa 3 |
| `imports`, `exports`, `relocations` | etapa 4 |
| `fixups` | la lista `fixups` de `chained_fixups` |
| `strings` | etapa 5 con `min_string` |
| `function_starts` | etapa 5. Cuando se dan los bytes de `truth`, añade `truth` (el método `symbols` del archivo de verdad) y `scores` (un `score_starts` por método). |
| `byte_map` | con `cells` |
| `summary` | recuentos: `format`, `arch`, `kind`, `sections`, `segments`, `symbols`, `defined_functions`, `imports`, `exports`, `relocations`, `fixups`, `strings`, `recovered_starts`, `file_entropy` |

El informe debe sobrevivir a `json.dumps` sin un codificador personalizado. El archivo JSON Schema suministrado en el espacio de trabajo documenta la misma forma para otras herramientas.

`validate_report(report) -> list[str]`: devuelve `["report must be an object"]` para algo que no es un diccionario. En otro caso, comprueba cada clave de `REPORT_FIELDS` con los mensajes `missing key <key>` y `<key> must be <type>`, cada elemento de lista de `ITEM_FIELDS` con `<key>[<i>] missing <field>`, los tres campos `file`, y `format`, `arch` y `kind` en `header`.

`render_html(report) -> str`: empieza con `<!doctype html>`. Incluye el resumen y el mapa de bytes, con exactamente un elemento con `class="cell"` por celda. Añade una tabla para cada uno de: secciones, segmentos, inicios de función y puntuaciones, símbolos, importaciones, exportaciones, reubicaciones, fixups y cadenas. Escapa cada valor con `html.escape`. No cargues scripts, estilos ni fuentes externas.

`diff_reports(old, new) -> dict`: lanza `ValueError` cuando cualquiera de los dos informes no pasa `validate_report`. Devuelve:

```python
{"schema": "binary-inspector/diff/v1", "old": {...}, "new": {...}, "identical": bool,
 "header_changes": {key: [old, new]},
 "sections": {"added", "removed", "changed": [{"name", "old_size", "new_size", "delta", "old_entropy", "new_entropy"}]},
 "symbols": {"added", "removed", "moved": [{"name", "old", "new"}]},
 "imports": {"added", "removed"}, "exports": {"added", "removed"}, "strings": {"added", "removed"},
 "function_starts": {"old", "new"}}
```

Nombra una sección Mach-O `segment,section`. Suma los tamaños de secciones con el mismo nombre, porque un objeto COFF tiene seis secciones llamadas `.rdata`. Compara solo símbolos definidos, sin símbolos de sección ni de archivo.

`render_diff_text(diff) -> str`: primera línea `old -> new`, luego líneas `section NAME: OLD -> NEW (+/-DELTA)`, `symbol NAME: 0xOLD -> 0xNEW`, `+ kind name` y `- kind name`, y por último `recovered function starts: OLD -> NEW`.

## Verifica y examina el resultado

```bash
python3 scripts/project_test.py binary-inspector --all --path learning-artifacts/binary-inspector --strict
cd learning-artifacts/binary-inspector
python3 cli.py inspect fixtures/tally-arm64-O2.stripped --truth fixtures/tally-arm64-O2 --json report.json --html report.html
python3 cli.py diff fixtures/tally-arm64-O0 fixtures/tally-arm64-O2 --json diff.json
```

La prueba de integración ejecuta tu CLI sobre el programa reservado y valida el JSON que escribe. También comprueba el código de salida para un archivo fuente C.

## Investiga en qué condiciones falla

- Sustituye la cadena `unknown bucket` en una copia del ejecutable por `<script>x</b>&` y renderiza la página. La página debe mostrar el texto y no ejecutar nada.
- Pide más celdas que bytes tiene el archivo. Cada celda debe contener aún al menos un byte.
- Pasa un informe al que le falta una clave a `diff_reports`. Debe rechazar el informe y nombrar el primer problema.
- Compara dos archivos idénticos byte a byte. `identical` es verdadero y cada lista está vacía.

## Posibles ampliaciones

- Añade reglas `--fail-on` para CI, como "ninguna sección escribible y ejecutable" o "sin importaciones nuevas".
- Renderiza el diff como HTML con dos mapas de bytes lado a lado.
- Añade un ejecutor opcional que compare tu tabla de secciones con `llvm-objdump -h` cuando esa herramienta esté instalada, y omitirlo cuando no lo esté.

## Referencias

- [JSON Schema 2020-12](https://json-schema.org/draft/2020-12/json-schema-core)
- [Python html.escape](https://docs.python.org/3/library/html.html#html.escape) y [json](https://docs.python.org/3/library/json.html)
- [OWASP Cross Site Scripting Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html)
