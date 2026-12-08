---
id: dialogue-systems
title: Chatbots and Dialogue State Tracking
code: CS
subtitle: Route turns, run the agent loop, track slots across turns and budget the context window. Python from the lessons.
hue: 170
sources: phases/05-nlp-foundations-to-advanced/17-chatbots-rule-to-neural, phases/05-nlp-foundations-to-advanced/29-dialogue-state-tracking, phases/11-llm-engineering/05-context-engineering
source_hash: e4e39898a4e411b5
---

## Routing híbrido
type: architecture
from: phases/05-nlp-foundations-to-advanced/17-chatbots-rule-to-neural/docs/en.md

```arch
node | in | 1,1 | User input | | client
node | rule | 2,1 | Destructive check | danger words | process
node | flow | 3,1 | Structured flow | confirm first | process
node | faq | 2,2 | FAQ retrieval | threshold 0.6 | store
node | agent | 3,2 | LLM agent loop | RAG and tool calls | model
node | tools | 4,2 | Tools | callable functions | process
node | out | 4,1 | Reply | | client
edge | in | rule |
edge | rule | flow | destructive
edge | rule | faq | else
edge | faq | out | match
edge | faq | agent | None
edge | agent | tools | tool_call
edge | flow | out |
```

## El agent loop
type: flow
from: phases/05-nlp-foundations-to-advanced/17-chatbots-rule-to-neural/docs/en.md

1. **Start**: `history` sostiene un mensaje de usuario. El loop corre `max_steps` veces como máximo.
2. **LLM**: `llm(history, tools=tools)` devuelve content o un `tool_call`.
3. **Check**: un nombre de herramienta desconocido o argumentos no-dict agregan un mensaje de error. El loop continúa.
4. **Tool**: `fn(**args)` corre. La llamada y su resultado van a `history`.
5. **Stop**: una respuesta sin `tool_call` es la respuesta final.
6. **Budget**: tras `max_steps`, devuelve "I could not complete the task in the step budget.".

## Tareas en código
type: task-table
span: 2
from: phases/05-nlp-foundations-to-advanced/17-chatbots-rule-to-neural/docs/en.md, phases/05-nlp-foundations-to-advanced/29-dialogue-state-tracking/docs/en.md, phases/11-llm-engineering/05-context-engineering/code/main.py

| Tarea | Código |
|---|---|
| Respuesta de FAQ o `None` | `faq_respond(user_input, threshold=0.5)` |
| Detecta un request destructivo | `is_destructive_action(text)` |
| Agente con step budget | `agent_loop(user_message, tools, llm, max_steps=5)` |
| Pontúa un tracker | `joint_goal_accuracy(predicted_states, gold_states)` |
| Budget de la ventana | `ContextBudget(max_tokens=128000, generation_reserve=4000)` |
| Agrega un componente con tope | `budget.allocate("tools", tool_text, max_tokens=2000)` |
| Poda herramientas por intent | `select_tools(query, token_budget=2000)` |
| Mejores docs al inicio y al final | `reorder_lost_in_middle(items, scores)` |

## Update de estado rule-based
type: annotated-code
lang: python
from: phases/05-nlp-foundations-to-advanced/29-dialogue-state-tracking/code/main.py

```python
SLOT_EXTRACTORS = {"cuisine": extract_cuisine, "area": extract_area,
                   "price": extract_price, "people": extract_people}

def update_state(state, utterance):
    new_state = dict(state)                    # never reset untouched slots
    for slot, extractor in SLOT_EXTRACTORS.items():
        value = extractor(utterance)
        if value is not None:
            new_state[slot] = value            # a correction overwrites
            continue
        if is_negation(utterance, slot):
            new_state[slot] = None             # "never mind the cuisine"
    return new_state
```

## Tracker LLM con un schema
type: annotated-code
lang: python
from: phases/05-nlp-foundations-to-advanced/29-dialogue-state-tracking/docs/en.md

```python
class RestaurantState(BaseModel):
    cuisine: Optional[Literal["italian", "chinese", "indian", "thai", "any"]] = None
    area: Optional[Literal["north", "south", "east", "west", "center"]] = None
    price: Optional[Literal["cheap", "moderate", "expensive"]] = None
    people: Optional[int] = None
    day: Optional[str] = None                  # free-form slot

def llm_dst(history, llm):
    prompt = f"""...{render(history)}...Output only the JSON state."""
    return llm(prompt, response_model=RestaurantState)  # whole state each turn
```

## Arma el contexto por query
type: flow
from: phases/11-llm-engineering/05-context-engineering/docs/en.md, phases/11-llm-engineering/05-context-engineering/code/main.py

1. **System prompt**: va primero. Tope `max_tokens=1000`.
2. **Tools**: `classify_intent` y luego `select_tools`. Tope 2000.
3. **Retrieval**: `score_relevance` descarta docs bajo el umbral. Tope 3000.
4. **Reorder**: `reorder_lost_in_middle` pone los mejores docs al inicio y al final.
5. **Historial**: summaries más los turns recientes. Tope 5000.
6. **Query**: va último. Tope 500. El resto es la reserva de generación.

## Paradigmas y términos de DST
type: concepts
from: phases/05-nlp-foundations-to-advanced/17-chatbots-rule-to-neural/docs/en.md, phases/05-nlp-foundations-to-advanced/29-dialogue-state-tracking/docs/en.md

- **Rule-based**: patrones, intents y slot filling. Falla fuera de su scope.
- **Retrieval-based**: la respuesta almacenada más cercana. Sin generación, así que sin alucinación.
- **Neural seq2seq**: fluido, pero respuestas genéricas y drift factual.
- **LLM agent**: planea, llama la herramienta, observa el resultado, decide el siguiente paso.
- **Slot**: un parámetro con nombre que el backend necesita, como cuisine o date.
- **DST de clasificación**: sí o no por cada slot y valor candidato. Vocabulario cerrado.
- **DST de generación**: genera los valores de slot como texto. Vocabulario abierto. El default moderno.
- **JGA**: fracción de turns donde todos los slots son correctos. Todo o nada.

## Valores por defecto y números
type: defaults
from: phases/11-llm-engineering/05-context-engineering/code/main.py, phases/11-llm-engineering/05-context-engineering/docs/en.md, phases/05-nlp-foundations-to-advanced/17-chatbots-rule-to-neural/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `max_tokens` | 128000 | Tamaño de ventana de `ContextBudget` |
| `generation_reserve` | 4000 | Reserva 2,000-4,000 para la respuesta |
| `max_history_tokens` | 5000 | Por encima, sumariza los 2 turns más viejos |
| `token_budget` | 2000 | Definiciones de herramientas para una query |
| Umbral de relevancia | 0.05 | El texto de la lección usa 0.1 |
| Estimación de tokens | 1.3 | Tokens por palabra separada por whitespace |
| `max_steps` | 5 | Step budget del agente |
| `threshold` de FAQ | 0.5 | La ruta híbrida usa 0.6 |

## Solución de problemas
type: troubleshooting
from: phases/05-nlp-foundations-to-advanced/17-chatbots-rule-to-neural/docs/en.md, phases/05-nlp-foundations-to-advanced/29-dialogue-state-tracking/docs/en.md, phases/11-llm-engineering/05-context-engineering/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| El agente afirma una acción que no hizo | Fabricación confiada | Confía solo en un tool return exitoso |
| El input sobreescribe el system prompt | Prompt injection | Input no confiable, PVE, confirma lo destructivo |
| La misma herramienta llamada una y otra vez | Loop infinito | Step budget, dedupea tool calls |
| Los turns más tempranos se pierden | Ventana de contexto llena | Sumariza o recupera los turns viejos |
| Un fact en el medio ignorado | Lost in the middle | Facts clave primero o último |
| Una corrección limpia otros slots | Reset de slots no tocados | Sobrescribe solo el slot corregido |
| "Italian" e "italian" difieren | Case | Normaliza en todas partes |
| Los datos de training viejos rompen | Slots nuevos agregados después | Versiona el schema |

## Abreviaciones
type: glossary
from: phases/05-nlp-foundations-to-advanced/17-chatbots-rule-to-neural/docs/en.md, phases/05-nlp-foundations-to-advanced/29-dialogue-state-tracking/docs/en.md, phases/11-llm-engineering/05-context-engineering/docs/en.md

- **DST**: Dialogue State Tracking. Mantiene el dict slot-valor entre turns.
- **JGA**: Joint Goal Accuracy. Los sistemas top de MultiWOZ 2.4 llegan a 80-83%.
- **MultiWOZ**: dataset WOZ multi-dominio. El benchmark estándar de DST.
- **LDST**: LLaMA más LoRA, instruction-tuned con prompts de dominio-slot.
- **TripPy**: DST copy-based con encoding BERT. El estándar pre-LLM.
- **PVE**: Plan-Verify-Execute. Chequea cada acción contra el plan primero.
- **RAG**: recupera docs relevantes, y luego fundamenta la respuesta en ellos.
- **Lost-in-the-middle**: 85-90% de accuracy en los extremos, 60-70% en el medio.

## Preguntas
type: qa
from: phases/05-nlp-foundations-to-advanced/17-chatbots-rule-to-neural/docs/en.md, phases/05-nlp-foundations-to-advanced/29-dialogue-state-tracking/docs/en.md, phases/11-llm-engineering/05-context-engineering/docs/en.md

- **¿Por qué rutear, y no un solo modelo?** Ninguna arquitectura única maneja bien cada request.
- **¿Por qué reglas para pagos?** Las acciones destructivas necesitan flows deterministas y confirmados.
- **¿Update incremental o regenerar?** Regenera el estado completo desde el historial. Maneja las correcciones.
- **¿Cuánto cuesta regenerar?** $O(n^2)$ tokens totales. Topa o sumariza los turns viejos.
- **¿Basta una ventana más grande?** No. Un contexto curado de 10K a menudo gana a un volcado de 100K.

## Consejos
type: tips
from: phases/05-nlp-foundations-to-advanced/17-chatbots-rule-to-neural/docs/en.md, phases/05-nlp-foundations-to-advanced/29-dialogue-state-tracking/docs/en.md, phases/11-llm-engineering/05-context-engineering/docs/en.md

- Por debajo del umbral de FAQ, devuelve `None` y escala.
- Loguea cada paso del agente. Mide el off-task rate.
- Mezcla slots free-form (nombres, horas) con slots cerrados (cuisine, area).
- Pasa siempre el historial completo para que los slots anteriores queden fijados.
- La poda de herramientas recorta los tokens de herramientas en 60-80%.
- Dos o tres buenos ejemplos few-shot a menudo ganan a instrucciones largas.