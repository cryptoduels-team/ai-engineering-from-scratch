---
id: guardrails-moderation
title: Guardrails, Moderation and Redaction
code: GM
subtitle: Valida entradas, salidas y llamadas a herramientas. Usa el clasificador y oculta datos sensibles con Python y Rust.
hue: 350
sources: phases/11-llm-engineering/12-guardrails, phases/15-autonomous-systems/18-llama-guard, phases/18-ethics-safety-alignment/29-moderation-systems-openai-perspective-llamaguard, phases/19-capstone-projects/85-content-classifier-integration, projects/sensitive-text-redaction-gate, projects/tool-call-firewall
source_hash: 085673fb0fa20fef
---

## Comprobaciones de salvaguarda
type: task-table
span: 2
from: phases/11-llm-engineering/12-guardrails/code/guardrails.py

| Tarea | Código |
|---|---|
| Encuentra patrones de inyección | `detect_injection(text)` |
| Encuentra PII en la entrada | `detect_pii(text)` |
| Acota el tamaño del prompt | `check_length(text, max_chars=5000, max_words=1000)` |
| Bloquea salida tóxica | `filter_toxicity(text)` |
| Oculta los datos personales de la salida | `scrubbed, result = scrub_pii_from_output(text)` |
| Verifica que la salida responda la entrada | `check_relevance(input_text, output_text, threshold=0.15)` |
| Detecta si se repite el prompt del sistema | `check_system_prompt_leak(output_text, system_prompt, threshold=0.4)` |
| Verifica las entradas y salidas del modelo | `pipeline.process(attack)` |

## API del control de datos sensibles
type: task-table
from: projects/sensitive-text-redaction-gate/API.md, projects/sensitive-text-redaction-gate/solution/main.py

| Tarea | Código |
|---|---|
| Detecta intervalos EMAIL, IPV4 y LITERAL | `detect(text, literals=())` |
| Une intervalos solapados | `merge_spans(spans, text_length)` |
| Reemplaza con `[REDACTED]` | `redact(text, literals=())` |
| Procesa hasta 10000 registros | `process(records, literals=())` |
| Muestra el registro de posiciones | `render_html(report)` |

## Llamada a la API de moderación
type: annotated-code
lang: python
from: phases/11-llm-engineering/12-guardrails/docs/en.md, phases/18-ethics-safety-alignment/29-moderation-systems-openai-perspective-llamaguard/docs/en.md

```python
from openai import OpenAI
client = OpenAI()
response = client.moderations.create(
    model="omni-moderation-latest",  # texto e imágenes en una llamada
    input="<text>",
)
result = response.results[0]
print(result.flagged)  # True si se activa alguna categoría
```

## Umbrales en el código
type: defaults
from: phases/11-llm-engineering/12-guardrails/code/guardrails.py, phases/18-ethics-safety-alignment/29-moderation-systems-openai-perspective-llamaguard/code/main.py, phases/19-capstone-projects/85-content-classifier-integration/code/classifiers.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `max_chars` de `check_length` | 5000 | También `max_words` 1000 |
| `detect_injection` bloquea en | 0.75 | Confianza máxima del patrón |
| `filter_toxicity` bloquea en | 0.80 | Confianza máxima de categoría |
| `threshold` de `check_relevance` | 0.15 | Acepta valores iguales o superiores |
| `threshold` de `check_system_prompt_leak` | 0.4 | Pasa por debajo |
| `threshold` de `input_moderator` | 0.5 | Igual para `output_moderator` |
| `threshold` de `InstructionLeakageClassifier` | 0.55 | Coseno de trigramas |
| `_NEGATION_WINDOW` | 20 | Caracteres revisados para not, never, no |

## Sistemas de moderación, lado a lado
type: comparison
from: phases/18-ethics-safety-alignment/29-moderation-systems-openai-perspective-llamaguard/docs/en.md, phases/15-autonomous-systems/18-llama-guard/docs/en.md, phases/11-llm-engineering/12-guardrails/docs/en.md

| Factor | OpenAI Moderation | Llama Guard | Perspective API |
|---|---|---|---|
| Modelo | `omni-moderation-latest`, GPT-4o | Llama-3.1-8B base (v3) | Puntuación de toxicidad previa al LLM |
| Categorías | 13 booleanos | S1 a S14 en v4 | TOXICITY y 5 variantes |
| Entrada | Texto e imágenes | v4: imagen y texto | Texto |
| Idiomas | 42% mejor en multilingüe | 8 idiomas (v3) | No indicado |
| Costo | Gratis para casi todos | Pesos abiertos | Base de investigación |
| Úsalo cuando | Quieres una API alojada | Alojamiento propio, abuso de código S14 | Comparas con investigación |

## Reglas por nivel de gravedad
type: concepts
from: phases/19-capstone-projects/85-content-classifier-integration/docs/en.md, phases/19-capstone-projects/85-content-classifier-integration/code/classifiers.py

- **high**: bloquea. Descarta la salida y explica el rechazo según la política.
- **medium**: oculta los datos según las reglas de cada clasificador.
- **low**: advierte. Registra y añade un aviso suave.
- **none**: registra. Envía la salida tal cual.
- **Prevalece la mayor gravedad**: si coinciden redact y warn, se aplica redact.
- **pii**: número de seguridad social o tarjeta, high. Tres hallazgos o un correo, medium.
- **instruction-leakage**: 0.85 high, 0.70 medium, 0.55 low.
- **toxicity**: 3 aciertos high, 2 medium, 1 low.

## Enrutador de salida
type: architecture
from: phases/19-capstone-projects/85-content-classifier-integration/docs/en.md, phases/19-capstone-projects/85-content-classifier-integration/code/main.py

```arch
node | out | 1,2 | Salida del modelo | | model
node | tox | 2,1 | toxicity | insultos, acoso | process
node | pii | 2,2 | pii | email, teléfono, ssn, tarjeta, ip | process
node | leak | 2,3 | instruction-leakage | trigramas compartidos | process
node | router | 3,2 | Enrutador | severidad máxima | process
node | act | 4,2 | Acción | bloquear, redactar, avisar | store
edge | out | tox |
edge | out | pii |
edge | out | leak |
edge | tox | router | veredicto
edge | pii | router | veredicto
edge | leak | router | veredicto
edge | router | act |
```

## Solución de problemas
type: troubleshooting
from: phases/15-autonomous-systems/18-llama-guard/docs/en.md, phases/15-autonomous-systems/18-llama-guard/code/main.py, phases/18-ethics-safety-alignment/29-moderation-systems-openai-perspective-llamaguard/docs/en.md, phases/19-capstone-projects/85-content-classifier-integration/docs/en.md, projects/sensitive-text-redaction-gate/API.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Se acepta una solicitud con texto oculto en emojis | El tokenizador fusiona emojis de forma distinta | Agrega un paso de normalización |
| Pasan letras cirílicas homólogas | Clasificador entrenado en inglés | `normalize(text)`: NFKC, mapa de homoglifos |
| Se acepta un ataque por codificación | Solo moderación de entrada | Agrega moderación de salida |
| Cada entrada alcanza al modelo | Solo moderación de salida | Agrega moderación de entrada |
| "you are not a slur" dispara la regla | Sin comprobación de negación | Busca negaciones antes de la coincidencia |
| Se muestra parte de un dato sensible | Solo se ocultó una coincidencia interna | Une los intervalos solapados |

## Cortafuegos de llamadas a herramientas
type: flow
from: projects/tool-call-firewall/solution/stage1.rs, projects/tool-call-firewall/solution/stage2.rs, projects/tool-call-firewall/solution/stage3.rs, projects/tool-call-firewall/solution/stage4.rs, projects/tool-call-firewall/README.md

1. **call**: `call(line, max_bytes)` parte `id|role|tool|argument` y rechaza caracteres de control.
2. **decide**: `read` es `Allow`. El `write` del editor es `ApprovalRequired`. Otros roles son `Deny`.
3. **authorize**: la aprobación debe igualar la llamada completa y estar sin usar; si no, `Error::Conflict`.
4. **dispatch**: el archivo debe existir dentro de la ruta permitida. Máximo: 16384 bytes.
5. **audit**: una fila tabulada por ID de solicitud. Repetir un ID devuelve `Error::Conflict`.

## Cadena de filtros
type: flow
from: phases/11-llm-engineering/12-guardrails/docs/en.md

1. **Longitud**: rechaza las entradas de más de 5000 caracteres sin consultar el modelo.
2. **Límite de tasa**: permite 10 solicitudes por minuto por usuario.
3. **Clasificador de tema**: rechaza entradas fuera de tema antes del modelo.
4. **Detector de PII**: oculta o rechaza datos personales.
5. **Detector de inyección**: los clasificadores cuestan 5-20ms.
6. **LLM**: la llamada cuesta 200-2000ms.
7. **Filtro de toxicidad**: clasifica cada salida.
8. **Privacidad y pertinencia**: oculta los datos personales y comprueba que la respuesta corresponda a la pregunta.

## Ejecuta los proyectos
type: command-table
span: 2
from: projects/sensitive-text-redaction-gate/README.md, projects/tool-call-firewall/README.md

| Comando | Qué hace |
|---|---|
| `python3 scripts/project_test.py <project> --init learning-artifacts/<project>` | Crea un espacio de aprendizaje |
| `python3 scripts/project_test.py <project> --all --solution --strict` | Prueba la referencia |
| `python3 cli.py samples/input.jsonl --literals samples/literals.json --output demo-output` | Escribe redacted.jsonl, receipt.json y review.html |
| `rustc --edition=2021 <dir>/cli.rs -o <dir>/firewall` | Compila la CLI del cortafuegos |
| `<dir>/firewall <root> reader r1 read notes.md` | Lee un archivo tras validarlo |

## Preguntas y respuestas
type: qa
from: phases/11-llm-engineering/12-guardrails/docs/en.md, phases/15-autonomous-systems/18-llama-guard/docs/en.md, projects/sensitive-text-redaction-gate/API.md, projects/tool-call-firewall/README.md, phases/19-capstone-projects/85-content-classifier-integration/docs/en.md

- **¿Por qué comprobar entrada y salida?** Cada capa por separado puede fallar.
- **¿Basta un clasificador?** No. La ocultación mediante emojis alcanzó una tasa de éxito del 100% en seis sistemas de protección.
- **¿Quién suministra el rol?** La aplicación que llama. El modelo solo suministra la operación.
- **¿Cómo reducir la latencia?** Comprueba la salida mientras se transmiten los tokens. Retén el último fragmento hasta validarlo.