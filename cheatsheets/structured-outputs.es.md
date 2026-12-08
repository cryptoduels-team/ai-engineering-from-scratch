---
id: structured-outputs
title: Structured Outputs and Constrained Decoding
code: SO
subtitle: Get valid JSON every time. Schemas, strict mode, logit masks, validators, retries and the output guard project.
hue: 215
sources: phases/05-nlp-foundations-to-advanced/20-structured-outputs-constrained-decoding, phases/11-llm-engineering/03-structured-outputs, phases/13-tools-and-protocols/04-structured-output, projects/json-schema-output-guard
source_hash: 85ee821939cf37d5
---

## Pipeline del output guard
type: architecture
from: projects/json-schema-output-guard/solution/main.ts, projects/json-schema-output-guard/README.md

```arch
node | gen | 1,1 | generate | feedback, attempt | model
node | parse | 2,1 | parseJSON | 100_000 byte cap | process
node | check | 2,2 | checkSchema | preflight, depth 32 | process
node | val | 3,1 | validate | Issue[] with paths | process
node | ok | 4,1 | accepted | value plus trace | client
node | rep | 3,2 | repair | maxAttempts budget | queue
node | out | 4,2 | exhausted | every attempt in trace | client
edge | gen | parse | raw string
edge | check | val | schema
edge | parse | val | value
edge | val | ok | no issues
edge | val | rep | issues
edge | rep | gen | Issue[]
edge | rep | out | budget spent
```

## Un paso de constrained decoding
type: flow
from: phases/05-nlp-foundations-to-advanced/20-structured-outputs-constrained-decoding/docs/en.md, phases/05-nlp-foundations-to-advanced/20-structured-outputs-constrained-decoding/code/main.py

1. **Modelo**: emite un vector de logits sobre el vocabulario completo (~100k tokens).
2. **FSM**: `fsm.valid_tokens(state, tokenizer)` lista los tokens que mantienen un camino aceptante.
3. **Máscara**: `mask_logits` pone todos los demás logits a `float("-inf")`.
4. **Muestreo**: el softmax pone toda la probabilidad en los tokens válidos. Elige uno.
5. **Avanzar**: `fsm.transition(state, tok)`. Para cuando `fsm.is_accept(state)`.

## Ejecutar el proyecto output guard
type: command-table
span: 2
from: projects/json-schema-output-guard/README.md, projects/json-schema-output-guard/stages/04-bounded-repair/docs/en.md

| Comando | Qué hace |
|---|---|
| `python3 scripts/project_test.py json-schema-output-guard --init <ws>` | Crea tu workspace una vez. Un starter nuevo falla |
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
| Pydantic más retries, cualquier provider | `client = instructor.from_anthropic(Anthropic())` |
| Modo schema del vendor | `client.beta.chat.completions.parse(..., response_format=Product)` |
| Validar un dict | `validate_schema(data, schema)` devuelve una lista de errores |
| Parsear, validar, reintentar | `extract_with_retry(text, schema, max_retries=3)` |
| Handler de tres ramas | `process_model_output(raw, INVOICE_SCHEMA)` |
| Guardar un string crudo | `guard(raw, schema)` devuelve `ok`, `value`, `issues` |
| Reparación acotada | `await repair(generate, schema, maxAttempts)` |

## Preguntas
type: qa
from: phases/05-nlp-foundations-to-advanced/20-structured-outputs-constrained-decoding/docs/en.md, phases/13-tools-and-protocols/04-structured-output/docs/en.md, projects/json-schema-output-guard/README.md, projects/json-schema-output-guard/stages/04-bounded-repair/docs/en.md

- **¿Un rechazo debe disparar un retry?** No. Regístralo y devuelve un rechazo tipado.
- **¿El constrained decoding es más lento?** A menudo más rápido. Los tokens forzados se saltan la generación.
- **¿Necesita un modelo grande?** No. Un modelo 3B con gramática gana a un 70B con prompts.
- **¿La aceptación prueba la respuesta?** No. No establece correctitud factual.
- **¿Por qué llamar checkSchema primero?** Un schema roto entonces no gasta presupuesto del provider.

## Consejos
type: tips
from: phases/05-nlp-foundations-to-advanced/20-structured-outputs-constrained-decoding/docs/en.md, phases/11-llm-engineering/03-structured-outputs/docs/en.md, projects/json-schema-output-guard/README.md, projects/json-schema-output-guard/stages/04-bounded-repair/docs/en.md

- Modelo local, schema plano: Outlines. Schema recursivo: XGrammar o llguidance.
- Servidor self-hosted: vLLM `guided_json`, `guided_regex`, `guided_choice`.
- Usa tool use cuando el modelo deba elegir entre muchos schemas.
- Devuelve al modelo `Issue[]` estructurados, no texto libre.
- Mantén cada intento en la traza. Un éxito tardío no oculta fallos anteriores.
- El guard rechaza `$ref`, format y combinadores.
- En los comandos del proyecto, `<ws>` es `learning-artifacts/json-schema-output-guard`.

## Schema Pydantic con Instructor
type: annotated-code
lang: python
from: phases/05-nlp-foundations-to-advanced/20-structured-outputs-constrained-decoding/docs/en.md

```python
class Invoice(BaseModel):
    vendor: str
    total_usd: float = Field(ge=0)       # numeric bound
    line_items: list[str]

client = instructor.from_anthropic(Anthropic())
invoice = client.messages.create(
    model="claude-opus-4-7",
    max_tokens=1024,
    response_model=Invoice,              # retries on validation failure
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
  additionalProperties: false,         // unknown property is an issue
};
await repair(async (_, i) => outputs[i - 1], schema)  // status and trace
```

## Niveles de control
type: concepts
from: phases/11-llm-engineering/03-structured-outputs/docs/en.md, phases/05-nlp-foundations-to-advanced/20-structured-outputs-constrained-decoding/docs/en.md, phases/13-tools-and-protocols/04-structured-output/docs/en.md

- **Basado en prompt**: "Respond in valid JSON". ~90% válido. Sin enforcement.
- **Modo JSON**: sintaxis JSON válida. Sin garantía de schema.
- **Modo schema**: la salida casa con el JSON Schema. Nativo en cada provider importante.
- **Constrained decoding**: enmascara tokens inválidos. 100% válido por construcción.
- **Instructor**: no toca los logits. Parsea, valida y reintenta.
- **Outlines**: compila schema o regex a un FSM. La recursión necesita aplanado.
- **XGrammar, llguidance**: motores CFG. Manejan schemas recursivos.
- **Modo strict**: todas las properties en `required`, `additionalProperties: false`, sin `$ref`.

## Valores por defecto y números
type: defaults
from: phases/11-llm-engineering/03-structured-outputs/docs/en.md, phases/05-nlp-foundations-to-advanced/20-structured-outputs-constrained-decoding/docs/en.md, phases/13-tools-and-protocols/04-structured-output/docs/en.md, projects/json-schema-output-guard/solution/main.ts, projects/json-schema-output-guard/solution/cli.ts

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `max_retries` | 3 | En `extract_with_retry` |
| Retries de Instructor | 3 | Ante fallo de validación |
| Límite de retries | 3x | Más retries apuntan a un schema malo |
| `maxAttempts` | 3 | El presupuesto debe ser 1..10 |
| Límite de profundidad | 32 | `checkSchema` y `validate` |
| Tope de tamaño de salida | 100_000 | Bytes, comprobado antes de `JSON.parse` |
| Exit code de la CLI | 2 | Resultado rechazado o agotado |
| JSON solo por prompt | 85 a 95 por ciento | Tasa de éxito en modelos frontier |

## Solución de problemas
type: troubleshooting
from: phases/05-nlp-foundations-to-advanced/20-structured-outputs-constrained-decoding/docs/en.md, phases/11-llm-engineering/03-structured-outputs/docs/en.md, phases/13-tools-and-protocols/04-structured-output/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| JSON válido, respuesta equivocada | `answer` antes de `reasoning` | Pon los campos de reasoning primero |
| El modelo inventa una fecha | Gramática demasiado estricta | Permite `null` o un sentinel |
| Enum de 10 000 opciones hace timeout | Enum enorme | Recupera top-k, restringe a esos |
| La salida en árbol falla en Outlines | El FSM aplana la recursión | Usa XGrammar o llguidance |
| JSON válido, forma equivocada | Modo JSON sin schema | Envía siempre un schema completo |
| La API devuelve 400 | Regla de modo strict rota | Arregla `required`, extras, `$ref` |
| Tipo correcto, valor inventado | Valor alucinado | El schema no lo atrapa. Comprueba valores |
| Campo opcional omitido | Campo no requerido | Hazlo requerido, permite `null` |

## Abreviaturas
type: glossary
from: phases/05-nlp-foundations-to-advanced/20-structured-outputs-constrained-decoding/docs/en.md, phases/13-tools-and-protocols/04-structured-output/docs/en.md, projects/json-schema-output-guard/solution/main.ts

- **FSM**: finite-state machine. Búsqueda $O(1)$ del siguiente token válido.
- **CFG**: grammar libre de contexto. Maneja recursión.
- **Logit processor**: `(logits, state) -> masked_logits`.
- **Guided decoding**: la misma idea dentro de un servidor de inferencia.
- **Rechazo**: un resultado tipado cuando la entrada no encaja en el schema.
- **Error de parseo**: la salida no es JSON. Imposible bajo modo strict.
- **Violación de schema**: la salida parsea pero rompe el schema.
- **Issue**: `{ path: string; message: string }` en el proyecto guard.