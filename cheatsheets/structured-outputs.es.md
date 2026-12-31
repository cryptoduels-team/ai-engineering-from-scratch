---
id: structured-outputs
title: Structured Outputs and Constrained Decoding
code: SO
subtitle: Genera y valida JSON mediante esquemas, modo estricto, máscaras de logits y reintentos.
hue: 215
sources: phases/05-nlp-foundations-to-advanced/20-structured-outputs-constrained-decoding, phases/11-llm-engineering/03-structured-outputs, phases/13-tools-and-protocols/04-structured-output, projects/json-schema-output-guard
source_hash: 85ee821939cf37d5
---

## Proceso de validación de salidas
type: architecture
from: projects/json-schema-output-guard/solution/main.ts, projects/json-schema-output-guard/README.md

```arch
node | gen | 1,1 | generate | realimentación, intento | model
node | parse | 2,1 | parseJSON | límite de 100_000 bytes | process
node | check | 2,2 | checkSchema | preflight, profundidad 32 | process
node | val | 3,1 | validate | Issue[] con rutas | process
node | ok | 4,1 | aceptado | valor más traza | client
node | rep | 3,2 | reparar | presupuesto maxAttempts | queue
node | out | 4,2 | agotado | cada intento en la traza | client
edge | gen | parse | cadena sin procesar
edge | check | val | esquema
edge | parse | val | valor
edge | val | ok | sin problemas
edge | val | rep | problemas
edge | rep | gen | Issue[]
edge | rep | out | presupuesto agotado
```

## Un paso de decodificación restringida
type: flow
from: phases/05-nlp-foundations-to-advanced/20-structured-outputs-constrained-decoding/docs/en.md, phases/05-nlp-foundations-to-advanced/20-structured-outputs-constrained-decoding/code/main.py

1. **Modelo**: emite un vector de logits sobre el vocabulario completo (~100k tokens).
2. **FSM**: `fsm.valid_tokens(state, tokenizer)` lista los tokens que mantienen un camino aceptante.
3. **Máscara**: `mask_logits` pone todos los demás logits a `float("-inf")`.
4. **Muestreo**: el softmax pone toda la probabilidad en los tokens válidos. Elige uno.
5. **Avanzar**: `fsm.transition(state, tok)`. Para cuando `fsm.is_accept(state)`.

## Ejecuta el proyecto de validación de salidas
type: command-table
span: 2
from: projects/json-schema-output-guard/README.md, projects/json-schema-output-guard/stages/04-bounded-repair/docs/en.md

| Comando | Qué hace |
|---|---|
| `python3 scripts/project_test.py json-schema-output-guard --init <ws>` | Crea tu espacio de trabajo una vez. Un esqueleto nuevo falla |
| `python3 scripts/project_test.py json-schema-output-guard --stage 1 --path <ws> --strict` | Califica una etapa, de 1 a 4 |
| `python3 scripts/project_test.py json-schema-output-guard --all --solution --strict` | Califica la solución de referencia |
| `node cli.ts --schema samples/schema.json --attempts samples/attempts.json --output guard.json --html guard.html` | Reparación grabada. El intento 1 falla en `$/confidence` |

## Tareas en código
type: task-table
span: 2
from: phases/05-nlp-foundations-to-advanced/20-structured-outputs-constrained-decoding/docs/en.md, phases/11-llm-engineering/03-structured-outputs/docs/en.md, phases/13-tools-and-protocols/04-structured-output/code/main.py, projects/json-schema-output-guard/solution/main.ts

| Tarea | Código |
|---|---|
| JSON local con un FSM | `generator = outlines.generate.json(model, Review)` |
| Pydantic más reintentos, cualquier proveedor | `client = instructor.from_anthropic(Anthropic())` |
| Usa el esquema del proveedor | `client.beta.chat.completions.parse(..., response_format=Product)` |
| Valida un diccionario | `validate_schema(data, schema)` devuelve una lista de errores |
| Analiza, valida y reintenta | `extract_with_retry(text, schema, max_retries=3)` |
| Procesa tres casos | `process_model_output(raw, INVOICE_SCHEMA)` |
| Valida una cadena sin procesar | `guard(raw, schema)` devuelve `ok`, `value`, `issues` |
| Reparación acotada | `await repair(generate, schema, maxAttempts)` |

## Preguntas
type: qa
from: phases/05-nlp-foundations-to-advanced/20-structured-outputs-constrained-decoding/docs/en.md, phases/13-tools-and-protocols/04-structured-output/docs/en.md, projects/json-schema-output-guard/README.md, projects/json-schema-output-guard/stages/04-bounded-repair/docs/en.md

- **¿Un rechazo debe disparar un reintento?** No. Regístralo y devuelve un rechazo tipado.
- **¿La decodificación restringida es más lenta?** A menudo más rápido. Los tokens forzados se saltan la generación.
- **¿Necesita un modelo grande?** No. Un modelo 3B con gramática gana a un 70B con prompts.
- **¿La aceptación prueba la respuesta?** No. No establece corrección fáctica.
- **¿Por qué llamar primero a checkSchema?** Evitas gastar dinero en solicitudes con esquemas no válidos.

## Consejos
type: tips
from: phases/05-nlp-foundations-to-advanced/20-structured-outputs-constrained-decoding/docs/en.md, phases/11-llm-engineering/03-structured-outputs/docs/en.md, projects/json-schema-output-guard/README.md, projects/json-schema-output-guard/stages/04-bounded-repair/docs/en.md

- En local, usa Outlines para esquemas planos y XGrammar o llguidance para esquemas recursivos.
- Servidor autoalojado: vLLM `guided_json`, `guided_regex`, `guided_choice`.
- Recurre a las herramientas si el modelo debe elegir entre varios esquemas.
- Devuelve al modelo `Issue[]` estructurados, no texto libre.
- Mantén cada intento en la traza. Un éxito tardío no oculta fallos anteriores.
- El guard rechaza `$ref`, format y combinadores.
- En los comandos del proyecto, `<ws>` es `learning-artifacts/json-schema-output-guard`.

## Esquema de Pydantic con Instructor
type: annotated-code
lang: python
from: phases/05-nlp-foundations-to-advanced/20-structured-outputs-constrained-decoding/docs/en.md

```python
class Invoice(BaseModel):
    vendor: str
    total_usd: float = Field(ge=0)       # límite numérico
    line_items: list[str]

client = instructor.from_anthropic(Anthropic())
invoice = client.messages.create(
    model="claude-opus-4-7",
    max_tokens=1024,
    response_model=Invoice,              # reintenta si falla la validación
    messages=[{"role": "user", "content": "<text>"}],
)
```

## Reparación acotada en TypeScript
type: annotated-code
lang: typescript
from: projects/json-schema-output-guard/solution/main.ts

```typescript
const schema: Schema = {
  type: "object",
  properties: {
    answer: { type: "string", minLength: 1 },
    confidence: { type: "number", minimum: 0, maximum: 1 },
  },
  required: ["answer", "confidence"],
  additionalProperties: false,         // señala propiedades desconocidas
};
await repair(async (_, i) => outputs[i - 1], schema)  // estado y traza
```

## Niveles de control
type: concepts
from: phases/11-llm-engineering/03-structured-outputs/docs/en.md, phases/05-nlp-foundations-to-advanced/20-structured-outputs-constrained-decoding/docs/en.md, phases/13-tools-and-protocols/04-structured-output/docs/en.md

- **Basado en prompt**: "Respond in valid JSON". ~90% válido. Sin cumplimiento forzado.
- **Modo JSON**: garantiza la sintaxis JSON, no el cumplimiento del esquema.
- **Modo de esquema**: la salida se ajusta al esquema JSON. Los principales proveedores lo admiten.
- **Decodificación restringida**: enmascara tokens inválidos. 100% válido por construcción.
- **Instructor**: analiza, valida y reintenta sin modificar los logits.
- **Outlines**: convierte un esquema o una expresión regular en un autómata finito. Hay que eliminar la recursión.
- **XGrammar y llguidance**: admiten esquemas recursivos mediante gramáticas libres de contexto.
- **Modo strict**: todas las properties en `required`, `additionalProperties: false`, sin `$ref`.

## Valores por defecto y números
type: defaults
from: phases/11-llm-engineering/03-structured-outputs/docs/en.md, phases/05-nlp-foundations-to-advanced/20-structured-outputs-constrained-decoding/docs/en.md, phases/13-tools-and-protocols/04-structured-output/docs/en.md, projects/json-schema-output-guard/solution/main.ts, projects/json-schema-output-guard/solution/cli.ts

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `max_retries` | 3 | En `extract_with_retry` |
| Reintentos de Instructor | 3 | Ante fallo de validación |
| Límite de reintentos | 3x | Si necesitas más, revisa el esquema |
| `maxAttempts` | 3 | El presupuesto debe ser 1..10 |
| Límite de profundidad | 32 | `checkSchema` y `validate` |
| Tope de tamaño de salida | 100_000 | Bytes, comprobado antes de `JSON.parse` |
| Código de salida de la CLI | 2 | Resultado rechazado o agotado |
| JSON solo con prompt | 85 a 95 por ciento | Tasa de éxito en modelos de frontera |

## Solución de problemas
type: troubleshooting
from: phases/05-nlp-foundations-to-advanced/20-structured-outputs-constrained-decoding/docs/en.md, phases/11-llm-engineering/03-structured-outputs/docs/en.md, phases/13-tools-and-protocols/04-structured-output/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| JSON válido, respuesta equivocada | `answer` antes de `reasoning` | Pon los campos de razonamiento primero |
| El modelo inventa una fecha | Gramática demasiado estricta | Permite `null` o un valor centinela |
| Enum de 10 000 opciones agota el tiempo | Enum enorme | Recupera top-k, restringe a esos |
| La salida en árbol falla en Outlines | El FSM aplana la recursión | Usa XGrammar o llguidance |
| JSON válido con estructura incorrecta | Modo JSON sin esquema | Envía el esquema completo |
| La API devuelve 400 | Regla de modo strict rota | Arregla `required`, extras, `$ref` |
| Tipo correcto, dato inventado | Alucinación | Comprueba los valores además del esquema |
| Campo opcional omitido | Campo no requerido | Hazlo requerido, permite `null` |

## Abreviaturas
type: glossary
from: phases/05-nlp-foundations-to-advanced/20-structured-outputs-constrained-decoding/docs/en.md, phases/13-tools-and-protocols/04-structured-output/docs/en.md, projects/json-schema-output-guard/solution/main.ts

- **FSM**: máquina de estados finitos. Búsqueda $O(1)$ del siguiente token válido.
- **CFG**: gramática libre de contexto. Maneja recursión.
- **Procesador de logits**: `(logits, state) -> masked_logits`.
- **Decodificación guiada**: la misma idea dentro de un servidor de inferencia.
- **Rechazo**: resultado con tipo definido si la entrada no se ajusta al esquema.
- **Error de análisis**: la salida no es JSON válido. El modo estricto lo evita.
- **Incumplimiento del esquema**: el JSON es válido, pero no cumple el esquema.
- **Problema**: `{ path: string; message: string }` en el proyecto guard.