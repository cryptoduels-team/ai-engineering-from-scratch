# Contrato público de implementación

Usa --diff - para stdin, --repo /path --base REF --head REF para un diff Git de solo lectura, o --candidates recorded-findings.json para validar hallazgos de otro revisor contra el parche suministrado.

Cuatro detectores léxicos son candidatos de revisión acotados, no un veredicto de explotación. Los diffs binarios y combinados quedan fuera de alcance. Las rutas Git entrecomilladas se decodifican antes de validar el recorrido y el anclaje. No se publica ningún comentario de PR remoto.

### diff_parser.py

```python
def decode_path(raw)
def parse(raw)
```

### main.ts

```typescript
export function parseDiff(raw: string): AddedLine[]
export function inspect(lines: AddedLine[]): Finding[]
export function verify(findings: unknown[], lines: AddedLine[]): { accepted: Finding[]; rejected: unknown[] }
export function merge(findings: Finding[]): Finding[]
export function escapeHTML(value: string): string
export function render(findings: Finding[], rejected = 0): string
```

Las interfaces de registro y de clase se proveen en el espacio de trabajo inicial. Los métodos lanzan excepciones a propósito hasta que se implementen.

La entrada de candidatos debe ser un arreglo. Conserva las entradas mal formadas sin cambios en `rejected`: rechaza nulos, arreglos, valores no objeto, `file`, `quote`, `rule` o `message` no cadena, y números de línea no positivos o no enteros antes de leer evidencia fuente. Exige quote, rule y message no vacíos tras recortar, una severidad admitida y la coincidencia exacta existente de ubicación y quote. Solo los hallazgos aceptados llegan al renderizado o a la exportación SARIF.

Las pruebas de etapa especifican resultados ordinarios y entradas rechazadas. No reemplaces las importaciones del aprendiz por importaciones de referencia. La etapa final también ejecuta el controlador de entrada provisto contra tu implementación acumulativa.
