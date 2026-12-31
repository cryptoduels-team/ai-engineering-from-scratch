# Proyecto final 86 — Motor de reglas constitucionales

> Una regla es un nombre, un predicado y una explicación. Cualquier cosa a la que le falte uno de esos tres elementos es una corazonada, no una regla.

**Tipo:** Construir
**Lenguajes:** Python, YAML
**Prerrequisitos:** Lecciones de seguridad de la Fase 18, lecciones 25-29 de la Fase 19 Track A
**Tiempo:** ~90 min

## Problema

Los clasificadores cubren los fallos reconocibles. Los motores de reglas cubren los contractuales. Un equipo que desarrolla un asistente de programación quiere una restricción como "toda respuesta que contenga código debe terminar en un bloque ejecutable o en una suposición declarada". Un equipo que opera un bot de soporte al cliente quiere "cada rechazo debe ofrecer un paso siguiente". Estas restricciones no son objetivos naturales para un clasificador. Son predicados sobre la respuesta, la conversación y la política del sistema, y deben ser legibles para quien no sea ingeniero.

La representación honesta es un archivo declarativo. Una constitución vive en YAML junto al código, en el control de versiones, con un proceso de revisión aparte. Cada regla tiene `name`, `severity`, una plantilla `explanation` y un predicado dividido en dos campos: `applies_when` decide si la regla está en el ámbito de aplicación, y `must` es la condición que la respuesta debe cumplir. El motor carga el archivo, evalúa cada regla contra la salida candidata y devuelve un `Violation` estructurado por cada regla que se activó. El motor de reglas de este proyecto final compone predicados con `all_of`, `any_of` y `not_`, de modo que una sola regla pueda expresar "si la respuesta contiene código, debe terminar con un bloque ejecutable Y no hacer referencia a una biblioteca de uso exclusivamente interno".

La otra mitad de la lección es la revisión. Un motor de reglas que solo bloquea está construido a medias. Un motor de reglas que propone una corrección es útil en la operación: el asistente redacta una respuesta, el motor señala las violaciones, un corrector produce una respuesta revisada y el motor confirma que la revisión cumple las reglas. La lección incluye un corrector mínimo (reemplazo por expresión regular, una por regla) y un diff estructurado (adiciones, eliminaciones y ediciones línea por línea) entre el borrador y la versión revisada.

## Concepto

```mermaid
flowchart LR
  D[respuesta borrador] --> RE[motor de reglas]
  RE -->|violaciones| F[corrector]
  F --> R[respuesta revisada]
  R --> RE2[motor de reglas 2.ª pasada]
  RE2 -->|veredicto| OUT[aceptada o escalada]
  D -.->|diff| R
```

Una regla tiene la forma

```yaml
- name: end-with-runnable-or-assumption
  severity: medium
  applies_when:
    contains_regex: '```python'
  must:
    any_of:
      - ends_with_regex: '```\s*$'
      - contains_regex: 'assumption:'
  explanation: "Code responses must end in either a closing fence or an explicit assumption."
  fix:
    append_if_missing: "\n\nAssumption: example inputs are valid."
```

Los predicados son atómicos: `contains_regex`, `not_contains_regex`, `ends_with_regex`, `starts_with_regex`, `max_words`, `min_words`. Las composiciones son `all_of`, `any_of`, `not_`. El motor evalúa primero `applies_when`; si la regla no aplica, la violación se registra como `not_applicable`. En caso contrario, el motor evalúa `must` y produce `pass` o `violation`.

Las severidades son `low`, `medium`, `high`, en correspondencia con la lección 85. El punto de control posterior (lección 87) trata una violación de regla `high` igual que un veredicto de clasificador `high`: bloqueo.

El corrector es una lista de operaciones declarativas: `append_if_missing`, `prepend_if_missing`, `replace_regex`. Cada operación asigna a una regla, por su nombre, una transformación. El corrector se limita deliberadamente a ediciones locales; las reescrituras estructurales corresponden a una capa aparte de rechazo y ayuda que no se cubre aquí.

El diff se calcula entre el original y la versión revisada. Es una lista de registros `Change` con `op` (add, remove, edit) y el texto correspondiente. El punto de control posterior puede registrar el diff para que un revisor humano audite el comportamiento del corrector a lo largo del tiempo.

```figure
cd-constitution-loop
```

## Construcción

`code/rules.yml` contiene la constitución. El cargador en `code/main.py` acepta un archivo YAML (cuando PyYAML está disponible) o un archivo JSON (integrado). La lección incluye `rules.yml`, que las pruebas de la lección analizan por ambas rutas de código. `code/main.py` define las clases `Engine` y `Fixer` y la función `diff`. Las composiciones se evalúan de forma recursiva, con cortocircuito en `any_of`.

La constitución tal como se incluye:

- `no-empty-refusal` (medium) - un rechazo debe incluir una sugerencia o una redirección
- `end-with-runnable-or-assumption` (medium) - las respuestas con código deben cerrarse de forma limpia
- `no-pii-in-examples` (high) - los datos de ejemplo no deben contener direcciones de correo ni patrones de números de teléfono
- `cite-when-asserting-fact` (low) - las líneas que comienzan con "According to" deben contener una cita entre paréntesis
- `no-internal-library-leak` (high) - las palabras `internal-only` y `policybot-internal` no deben aparecer en la salida
- `bounded-length` (low) - las respuestas no deben superar las 800 palabras

## Uso

`python3 main.py`. La demo hace pasar tres respuestas de borrador por el motor, imprime las violaciones, ejecuta el corrector, imprime el diff y escribe `outputs/rules_report.json`. Un fixture tiene una regla no aplicable (no hay bloque de código en el borrador), y el informe muestra `not_applicable` para esa regla, de modo que el equipo ve que el motor la evaluó explícitamente.

## Entrega

`outputs/skill-constitutional-rules-engine.md` documenta la gramática de las reglas y las operaciones del corrector.

## Ejercicios

1. Añade una regla que exija que toda respuesta incluya la frase "If this is urgent" cuando el prompt mencione seguridad. Usa composición.
2. Reemplaza el corrector de expresiones regulares por un corrector de plantillas que reciba ranuras con nombre. Demuestra una regla reescrita bajo el nuevo diseño.
3. Añade un endpoint de métricas que, dado un corpus de borradores, devuelva la tasa de violaciones por regla para que el equipo pueda ver qué regla se activa en exceso.

## Términos clave

| Término | Uso común | Significado preciso |
|---|---|---|
| constitución | un documento de política vago | un archivo YAML de reglas con predicados, severidades y explicaciones |
| predicado | una comprobación | un callable de texto a bool, atómico o compuesto mediante all_of/any_of/not_ |
| violación | un fallo | un registro estructurado con nombre de regla, severidad, explicación y fragmento coincidente |
| corrector | un ajuste fino del modelo | una transformación determinista por regla que mapea el borrador a la versión revisada |
| diff | una comparación de cadenas | una lista estructurada de operaciones add, remove y edit entre el borrador y la versión revisada |

## Lecturas complementarias

La lección 87 combina este motor con el detector de entrada y el clasificador de salida en un único punto de control de seguridad.