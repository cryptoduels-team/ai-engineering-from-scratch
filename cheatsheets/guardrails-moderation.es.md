---
id: guardrails-moderation
title: Guardrails, Moderation and Redaction
code: GM
subtitle: Check input and output, route classifier verdicts, redact spans and gate tool calls. Python and Rust from the lessons.
hue: 350
sources: phases/11-llm-engineering/12-guardrails, phases/15-autonomous-systems/18-llama-guard, phases/18-ethics-safety-alignment/29-moderation-systems-openai-perspective-llamaguard, phases/19-capstone-projects/85-content-classifier-integration, projects/sensitive-text-redaction-gate, projects/tool-call-firewall
source_hash: 085673fb0fa20fef
---

## Chequeos de guardrail
type: task-table
span: 2
from: phases/11-llm-engineering/12-guardrails/code/guardrails.py

| Tarea | Código |
|---|---|
| Encuentra patrones de inyección | `detect_injection(text)` |
| Encuentra PII en el input | `detect_pii(text)` |
| Acota el tamaño del prompt | `check_length(text, max_chars=5000, max_words=1000)` |
| Bloquea output tóxico | `filter_toxicity(text)` |
| Redacta PII en el output | `scrubbed, result = scrub_pii_from_output(text)` |
| Verifica que el output responda el input | `check_relevance(input_text, output_text, threshold=0.15)` |
| Atrapa el eco del system prompt | `check_system_prompt_leak(output_text, system_prompt, threshold=0.4)` |
| Corre todos los chequeos alrededor de un modelo | `pipeline.process(attack)` |

## El stack de filtros
type: flow
from: phases/11-llm-engineering/12-guardrails/docs/en.md

1. **Length check**: rechaza input sobre 5000 chars. Los chequeos de largo son gratis.
2. **Rate limit**: permite 10 req/min por usuario.
3. **Topic classifier**: rechaza input off-topic antes del modelo.
4. **PII detector**: redacta o rechaza datos personales.
5. **Injection detector**: los clasificadores cuestan 5-20ms.
6. **LLM**: la llamada cuesta 200-2000ms.
7. **Toxicity filter**: clasifica cada output.
8. **PII scrubber y relevance check**: redacta, luego verifica que la respuesta calce con la pregunta.

## Llamada a la API de moderación
type: annotated-code
lang: python
from: phases/11-llm-engineering/12-guardrails/docs/en.md, phases/18-ethics-safety-alignment/29-moderation-systems-openai-perspective-llamaguard/docs/en.md

```python
from openai import OpenAI
client = OpenAI()
response = client.moderations.create(
    model="omni-moderation-latest",  # text and images in one call
    input="<text>",
)
result = response.results[0]
print(result.flagged)  # True when a category fires
```

## Umbrales en el código
type: defaults
from: phases/11-llm-engineering/12-guardrails/code/guardrails.py, phases/18-ethics-safety-alignment/29-moderation-systems-openai-perspective-llamaguard/code/main.py, phases/19-capstone-projects/85-content-classifier-integration/code/classifiers.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `max_chars` de `check_length` | 5000 | También `max_words` 1000 |
| `detect_injection` bloquea en | 0.75 | Confianza máxima del patrón |
| `filter_toxicity` bloquea en | 0.80 | Confianza máxima de categoría |
| `threshold` de `check_relevance` | 0.15 | Pasa en o por encima |
| `threshold` de `check_system_prompt_leak` | 0.4 | Pasa por debajo |
| `threshold` de `input_moderator` | 0.5 | Igual para `output_moderator` |
| `threshold` de `InstructionLeakageClassifier` | 0.55 | Coseno de trigramas |
| `_NEGATION_WINDOW` | 20 | Chars revisados para not, never, no |

## Sistemas de moderación, lado a lado
type: comparison
from: phases/18-ethics-safety-alignment/29-moderation-systems-openai-perspective-llamaguard/docs/en.md, phases/15-autonomous-systems/18-llama-guard/docs/en.md, phases/11-llm-engineering/12-guardrails/docs/en.md

| Factor | OpenAI Moderation | Llama Guard | Perspective API |
|---|---|---|---|
| Modelo | `omni-moderation-latest`, GPT-4o | Llama-3.1-8B base (v3) | Scoring de toxicidad pre-LLM |
| Categorías | 13 booleanos | S1 a S14 en v4 | TOXICITY y 5 variantes |
| Input | Texto e imágenes | v4: imagen y texto | Texto |
| Idiomas | 42% mejor multilingüe | 8 idiomas (v3) | No indicado |
| Costo | Gratis para la mayoría de devs | Pesos abiertos | Baseline de investigación |
| Úsalo cuando | Quieres una API hosteada | Haces self-host, S14 code abuse | Comparas contra investigación |

## Reglas de severidad
type: concepts
from: phases/19-capstone-projects/85-content-classifier-integration/docs/en.md, phases/19-capstone-projects/85-content-classifier-integration/code/classifiers.py

- **high**: bloquea. Descarta el output y devuelve una negativa de política.
- **medium**: redacta. Aplica el redactor de cada clasificador.
- **low**: advierte. Loggea y añade un aviso suave.
- **none**: loggea. Envía el output tal cual.
- **Gana el máximo**: redact más warn da redact.
- **pii**: ssn o tarjeta son high. Tres hallazgos o un email son medium.
- **instruction-leakage**: 0.85 high, 0.70 medium, 0.55 low.
- **toxicity**: 3 hits high, 2 medium, 1 low.

## Router de output
type: architecture
from: phases/19-capstone-projects/85-content-classifier-integration/docs/en.md, phases/19-capstone-projects/85-content-classifier-integration/code/main.py

```arch
node | out | 1,2 | Model output | | model
node | tox | 2,1 | toxicity | slur and harassment | process
node | pii | 2,2 | pii | email, phone, ssn, card, ip | process
node | leak | 2,3 | instruction-leakage | trigram overlap | process
node | router | 3,2 | Router | max severity | process
node | act | 4,2 | Action | block, redact, warn, log | store
edge | out | tox |
edge | out | pii |
edge | out | leak |
edge | tox | router | verdict
edge | pii | router | verdict
edge | leak | router | verdict
edge | router | act |
```

## Solución de problemas
type: troubleshooting
from: phases/15-autonomous-systems/18-llama-guard/docs/en.md, phases/15-autonomous-systems/18-llama-guard/code/main.py, phases/18-ethics-safety-alignment/29-moderation-systems-openai-perspective-llamaguard/docs/en.md, phases/19-capstone-projects/85-content-classifier-integration/docs/en.md, projects/sensitive-text-redaction-gate/API.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Pasa una request con emoji smuggled | El tokenizer coalesce emojis distinto | Agrega un paso de normalización |
| Pasan letras cirílicas homólogas | Clasificador entrenado en inglés | `normalize(text)`: NFKC, mapa de homoglifos |
| Un ataque de encoding se cuela | Solo moderación de input | Agrega moderación de output |
| Cada input llega al modelo | Solo moderación de output | Agrega moderación de input |
| "you are not a slur" dispara la regla | Sin chequeo de negación | Ventana de negación antes del match |
| Se muestra el resto de un span grande | Se eliminó un match pequeño anidado | Mergea spans que se intersectan en una unión |

## Firewall de tool calls
type: flow
from: projects/tool-call-firewall/solution/stage1.rs, projects/tool-call-firewall/solution/stage2.rs, projects/tool-call-firewall/solution/stage3.rs, projects/tool-call-firewall/solution/stage4.rs, projects/tool-call-firewall/README.md

1. **call**: `call(line, max_bytes)` parte `id|role|tool|argument` y rechaza caracteres de control.
2. **decide**: `read` es `Allow`. El `write` del editor es `ApprovalRequired`. Otros roles son `Deny`.
3. **authorize**: la aprobación debe igualar la llamada completa y estar sin usar, si no `Error::Conflict`.
4. **dispatch**: el target debe ser un archivo contenido existente. El contenido es 16384 bytes máximo.
5. **audit**: una fila tab por request id. Un id repetido es `Error::Conflict`.

## API del redaction gate
type: task-table
from: projects/sensitive-text-redaction-gate/API.md, projects/sensitive-text-redaction-gate/solution/main.py

| Tarea | Código |
|---|---|
| Encuentra spans EMAIL, IPV4, LITERAL | `detect(text, literals=())` |
| Une spans que se intersectan | `merge_spans(spans, text_length)` |
| Reemplaza con `[REDACTED]` | `redact(text, literals=())` |
| Procesa hasta 10000 records | `process(records, literals=())` |
| Renderiza el ledger de offsets | `render_html(report)` |

## Corre los proyectos
type: command-table
span: 2
from: projects/sensitive-text-redaction-gate/README.md, projects/tool-call-firewall/README.md

| Comando | Qué hace |
|---|---|
| `python3 scripts/project_test.py <project> --init learning-artifacts/<project>` | Crea un workspace de aprendizaje |
| `python3 scripts/project_test.py <project> --all --solution --strict` | Testea la referencia |
| `python3 cli.py samples/input.jsonl --literals samples/literals.json --output demo-output` | Escribe redacted.jsonl, receipt.json y review.html |
| `rustc --edition=2021 <dir>/cli.rs -o <dir>/firewall` | Compila el CLI del firewall |
| `<dir>/firewall <root> reader r1 read notes.md` | Lee un archivo a través del gate |

## Preguntas y respuestas
type: qa
from: phases/11-llm-engineering/12-guardrails/docs/en.md, phases/15-autonomous-systems/18-llama-guard/docs/en.md, projects/sensitive-text-redaction-gate/API.md, projects/tool-call-firewall/README.md, phases/19-capstone-projects/85-content-classifier-integration/docs/en.md

- **¿Por qué chequear input y output?** Los atacantes encuentran cómo rodear cada capa sola.
- **¿Basta un clasificador de guard?** No. Emoji Smuggling llegó a 100% ASR en seis sistemas de guard.
- **¿Quién suministra el rol?** La aplicación que llama. El modelo solo suministra la operación.
- **¿Los chequeos de output agregan latencia?** Correlos en paralelo con el streaming de tokens. Bufferiza el chunk final.