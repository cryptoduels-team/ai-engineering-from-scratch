# Contrato público de implementación

El paquete `binspect` tiene un módulo por etapa. Cada función recibe los bytes sin procesar del archivo o los valores que devolvieron las funciones anteriores. Ninguna función imprime. Todas las direcciones y los desplazamientos son enteros de Python. Toda tabla mal formada lanza `FormatError`, una subclase de `ValueError`, con un mensaje que nombra el desplazamiento o el campo.

El starter suministra `FormatError`, `unpack(fmt, data, offset)`, las tablas de nombres y la CLI. Los documentos de cada etapa dan los ejemplos resueltos y todas las reglas de campos.

### formats (etapa 1)

```python
def detect_format(data: bytes) -> str
def parse_header(data: bytes) -> dict
def load_commands(data: bytes) -> list[dict]
```

`detect_format` devuelve `"elf64"`, `"coff"`, `"pe"` o `"macho64"`. `parse_header` devuelve `{"format", "arch", "bits", "endian", "kind", "entry", "fields"}`. `load_commands` devuelve `{"cmd", "name", "offset", "size"}` por cada comando de carga de Mach-O.

### layout (etapa 2)

```python
def shannon_entropy(data: bytes) -> float
def sections(data: bytes) -> list[dict]
def segments(data: bytes) -> list[dict]
def section_at_offset(section_list: list[dict], offset: int) -> dict | None
def section_at_address(section_list: list[dict], address: int) -> dict | None
```

Una sección es `{"index", "name", "segment", "type", "addr", "offset", "size", "file_size", "perms", "code", "entropy"}`. Un segmento es `{"name", "addr", "size", "offset", "file_size", "perms", "max_perms", "entropy"}`. `perms` son tres caracteres tomados de `r`, `w`, `x` y `-`.

### symbols (etapa 3)

```python
def read_cstring(data: bytes, offset: int, end: int | None = None) -> str
def demangle(name: str) -> str | None
def symbols(data: bytes) -> list[dict]
```

Un símbolo es `{"index", "name", "demangled", "value", "size", "kind", "binding", "section", "defined", "table"}`. Los símbolos de Mach-O sin definir agregan `library_ordinal`.

### linkage (etapa 4)

```python
def uleb128(data: bytes, offset: int) -> tuple[int, int]
def relocations(data: bytes) -> list[dict]
def imports(data: bytes) -> list[dict]
def exports(data: bytes) -> list[dict]
def chained_fixups(data: bytes) -> dict
```

Una reubicación es `{"section", "offset", "type", "symbol", "addend"}`. Una importación es `{"name", "library", "slots", "hint", "ordinal"}`. Una exportación es `{"name", "address", "ordinal", "forwarder"}`. `chained_fixups` devuelve `{"header", "imports", "fixups"}`, y cada elemento de `fixups` es `{"offset", "address", "section", "raw", "next", "kind"}` más los campos de enlace o de rebase.

### discovery (etapa 5)

```python
def extract_strings(data: bytes, section_list: list[dict], segment_list=(), min_length: int = 4) -> list[dict]
def function_starts(data: bytes) -> dict
def score_starts(found, truth) -> dict
```

Una cadena es `{"offset", "text", "encoding", "section", "segment"}`. `function_starts` devuelve listas de direcciones ordenadas bajo `symbols`, `function_starts_table`, `prologues`, `call_targets`, `entry` y `recovered`. `score_starts` devuelve `{"found", "truth", "true_positives", "false_positives", "missed", "precision", "recall"}`.

### report (etapa 6)

```python
def byte_map(data: bytes, section_list: list[dict], segment_list=(), cells: int = 128) -> list[dict]
def build_report(data: bytes, name: str = "input", truth: bytes | None = None, min_string: int = 4, cells: int = 128) -> dict
def validate_report(report) -> list[str]
def render_html(report: dict) -> str
def diff_reports(old: dict, new: dict) -> dict
def render_diff_text(diff: dict) -> str
```

El nombre del esquema del informe es `binary-inspector/report/v1` y el del esquema de diferencias es `binary-inspector/diff/v1`. El archivo de esquema JSON del espacio de trabajo describe el informe para otras herramientas.

## CLI

```bash
python3 cli.py inspect FILE [--truth UNSTRIPPED] [--json PATH] [--html PATH] [--min-string N] [--cells N]
python3 cli.py diff OLD NEW [--json PATH]
```

Código de salida 0 si tiene éxito. Código de salida 2 con `error: <message>` en la salida estándar de errores cuando un archivo falta, no es admitido o está mal formado. El comando `inspect` valida el informe antes de escribir nada.

## Integración

Ejecuta `inspect` en CI en cada compilación de lanzamiento y conserva el informe JSON junto al artefacto compilado. Ejecuta `diff` contra el lanzamiento anterior para revisar el crecimiento de secciones, los símbolos movidos y eliminados y las importaciones nuevas. Un script que lee el informe comprueba primero `schema` y rechaza una versión que no conoce.
