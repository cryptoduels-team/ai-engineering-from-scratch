---
id: dialogue-systems
title: Chatbots and Dialogue State Tracking
code: CS
subtitle: Enruta turnos, ejecuta el bucle del agente, conserva los campos del diálogo y gestiona el contexto con Python.
hue: 170
sources: phases/05-nlp-foundations-to-advanced/17-chatbots-rule-to-neural, phases/05-nlp-foundations-to-advanced/29-dialogue-state-tracking, phases/11-llm-engineering/05-context-engineering
source_hash: e4e39898a4e411b5
---

## Enrutamiento híbrido
type: architecture
from: phases/05-nlp-foundations-to-advanced/17-chatbots-rule-to-neural/docs/en.md

```arch
node | in | 1,1 | Entrada del usuario | | client
node | rule | 2,1 | Control de riesgo | palabras de alerta | process
node | flow | 3,1 | Flujo estructurado | confirmación previa | process
node | faq | 2,2 | Búsqueda en FAQ | umbral de 0.6 | store
node | agent | 3,2 | Bucle del agente | LLM, RAG y herramientas | model
node | tools | 4,2 | Herramientas | funciones invocables | process
node | out | 4,1 | Respuesta | | client
edge | in | rule |
edge | rule | flow | destructiva
edge | rule | faq | si no
edge | faq | out | coincide
edge | faq | agent | None
edge | agent | tools | tool_call
edge | flow | out |
```

## Bucle del agente
type: flow
from: phases/05-nlp-foundations-to-advanced/17-chatbots-rule-to-neural/docs/en.md

1. **Inicio**: `history` contiene el mensaje del usuario. Hay un máximo de `max_steps` pasos.
2. **LLM**: `llm(history, tools=tools)` devuelve texto o una llamada `tool_call`.
3. **Validación**: si la herramienta no existe o los argumentos no forman un diccionario, añade un error al historial y continúa.
4. **Herramienta**: ejecuta `fn(**args)` y guarda la llamada y el resultado en `history`.
5. **Fin**: una respuesta sin `tool_call` es definitiva.
6. **Límite**: tras `max_steps`, devuelve "I could not complete the task in the step budget.".

## Tareas en código
type: task-table
span: 2
from: phases/05-nlp-foundations-to-advanced/17-chatbots-rule-to-neural/docs/en.md, phases/05-nlp-foundations-to-advanced/29-dialogue-state-tracking/docs/en.md, phases/11-llm-engineering/05-context-engineering/code/main.py

| Tarea | Código |
|---|---|
| Respuesta de FAQ o `None` | `faq_respond(user_input, threshold=0.5)` |
| Detecta una solicitud destructiva | `is_destructive_action(text)` |
| Agente con límite de pasos | `agent_loop(user_message, tools, llm, max_steps=5)` |
| Evalúa el seguimiento del estado | `joint_goal_accuracy(predicted_states, gold_states)` |
| Presupuesto de contexto | `ContextBudget(max_tokens=128000, generation_reserve=4000)` |
| Agrega un componente con tope | `budget.allocate("tools", tool_text, max_tokens=2000)` |
| Filtra herramientas por intención | `select_tools(query, token_budget=2000)` |
| Mejores documentos al inicio y al final | `reorder_lost_in_middle(items, scores)` |

## Actualiza el estado con reglas
type: annotated-code
lang: python
from: phases/05-nlp-foundations-to-advanced/29-dialogue-state-tracking/code/main.py

```python
SLOT_EXTRACTORS = {"cuisine": extract_cuisine, "area": extract_area,
                   "price": extract_price, "people": extract_people}

def update_state(state, utterance):
    new_state = dict(state)                    # conserva los campos sin cambios
    for slot, extractor in SLOT_EXTRACTORS.items():
        value = extractor(utterance)
        if value is not None:
            new_state[slot] = value            # aplica la corrección
            continue
        if is_negation(utterance, slot):
            new_state[slot] = None             # "never mind the cuisine"
    return new_state
```

## Seguimiento con un LLM y un esquema
type: annotated-code
lang: python
from: phases/05-nlp-foundations-to-advanced/29-dialogue-state-tracking/docs/en.md

```python
class RestaurantState(BaseModel):
    cuisine: Optional[Literal["italian", "chinese", "indian", "thai", "any"]] = None
    area: Optional[Literal["north", "south", "east", "west", "center"]] = None
    price: Optional[Literal["cheap", "moderate", "expensive"]] = None
    people: Optional[int] = None
    day: Optional[str] = None                  # campo de texto libre

def llm_dst(history, llm):
    prompt = f"""...{render(history)}...Output only the JSON state."""
    return llm(prompt, response_model=RestaurantState)  # estado completo en cada turno
```

## Prepara el contexto de cada consulta
type: flow
from: phases/11-llm-engineering/05-context-engineering/docs/en.md, phases/11-llm-engineering/05-context-engineering/code/main.py

1. **Prompt del sistema**: va primero. Límite: `max_tokens=1000`.
2. **Herramientas**: aplica `classify_intent` y luego `select_tools`. Límite: 2000.
3. **Recuperación**: `score_relevance` excluye documentos bajo el umbral. Límite: 3000.
4. **Reordenación**: `reorder_lost_in_middle` sitúa los mejores documentos en los extremos.
5. **Historial**: resúmenes y turnos recientes. Límite: 5000.
6. **Consulta**: va al final. Límite: 500. Reserva el resto para la respuesta.

## Paradigmas y términos de DST
type: concepts
from: phases/05-nlp-foundations-to-advanced/17-chatbots-rule-to-neural/docs/en.md, phases/05-nlp-foundations-to-advanced/29-dialogue-state-tracking/docs/en.md

- **Reglas**: patrones, intenciones y campos. Fallan fuera de los casos previstos.
- **Recuperación**: elige la respuesta almacenada más cercana. No genera contenido nuevo.
- **Red seq2seq**: produce texto fluido, pero puede dar respuestas genéricas o alterar hechos.
- **Agente con LLM**: planifica, usa herramientas, observa y decide el siguiente paso.
- **Campo (slot)**: parámetro que necesita el sistema, como el tipo de cocina o la fecha.
- **DST por clasificación**: acepta o rechaza cada valor candidato. Vocabulario cerrado.
- **DST por generación**: genera el texto de cada campo. Vocabulario abierto. Es el enfoque habitual.
- **JGA**: proporción de turnos con todos los campos correctos. No hay crédito parcial.

## Valores por defecto y números
type: defaults
from: phases/11-llm-engineering/05-context-engineering/code/main.py, phases/11-llm-engineering/05-context-engineering/docs/en.md, phases/05-nlp-foundations-to-advanced/17-chatbots-rule-to-neural/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `max_tokens` | 128000 | Tamaño de ventana de `ContextBudget` |
| `generation_reserve` | 4000 | Reserva 2,000-4,000 para la respuesta |
| `max_history_tokens` | 5000 | Si se supera, resume los 2 turnos más antiguos |
| `token_budget` | 2000 | Definiciones de herramientas por consulta |
| Umbral de relevancia | 0.05 | El texto de la lección usa 0.1 |
| Estimación de tokens | 1.3 | Tokens por palabra delimitada por espacios |
| `max_steps` | 5 | Límite de pasos del agente |
| `threshold` de FAQ | 0.5 | La ruta híbrida usa 0.6 |

## Solución de problemas
type: troubleshooting
from: phases/05-nlp-foundations-to-advanced/17-chatbots-rule-to-neural/docs/en.md, phases/05-nlp-foundations-to-advanced/29-dialogue-state-tracking/docs/en.md, phases/11-llm-engineering/05-context-engineering/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Afirma haber actuado sin hacerlo | Inventa un resultado | Exige confirmación de la herramienta |
| La entrada anula el prompt del sistema | Inyección de prompts | Desconfía de la entrada, usa PVE y confirma acciones destructivas |
| Repite la misma llamada | Bucle infinito | Limita los pasos y elimina duplicados |
| Pierde turnos iniciales | Contexto lleno | Resume o recupera esos turnos |
| Ignora datos del centro | Sesgo hacia los extremos | Sitúa los datos clave al principio o al final |
| Una corrección borra otros campos | Reinicio innecesario | Actualiza solo el campo corregido |
| "Italian" e "italian" difieren | Mayúsculas | Normaliza de forma uniforme |
| Fallan datos antiguos | Campos nuevos | Versiona el esquema |

## Abreviaciones
type: glossary
from: phases/05-nlp-foundations-to-advanced/17-chatbots-rule-to-neural/docs/en.md, phases/05-nlp-foundations-to-advanced/29-dialogue-state-tracking/docs/en.md, phases/11-llm-engineering/05-context-engineering/docs/en.md

- **DST**: seguimiento del estado del diálogo. Conserva campos y valores entre turnos.
- **JGA**: exactitud conjunta de objetivos. Los mejores sistemas alcanzan el 80-83% en MultiWOZ 2.4.
- **MultiWOZ**: conjunto de diálogos de varios dominios. Referencia habitual para DST.
- **LDST**: LLaMA con LoRA, ajustado con instrucciones por dominio y campo.
- **TripPy**: copia valores con un codificador BERT. Referencia anterior a los LLM.
- **PVE**: planifica, verifica y ejecuta. Contrasta cada acción con el plan.
- **RAG**: recupera documentos pertinentes y basa la respuesta en ellos.
- **Pérdida de información en el centro**: exactitud del 85-90% en los extremos y del 60-70% en el centro.

## Preguntas
type: qa
from: phases/05-nlp-foundations-to-advanced/17-chatbots-rule-to-neural/docs/en.md, phases/05-nlp-foundations-to-advanced/29-dialogue-state-tracking/docs/en.md, phases/11-llm-engineering/05-context-engineering/docs/en.md

- **¿Por qué elegir la ruta según la solicitud?** Ningún modelo resuelve bien todos los casos.
- **¿Por qué usar reglas para pagos?** Las acciones irreversibles exigen pasos deterministas y confirmación.
- **¿Actualizar o regenerar?** Regenera el estado desde el historial para incorporar las correcciones.
- **¿Cuánto cuesta regenerar?** $O(n^2)$ tokens en total. Limita o resume los turnos anteriores.
- **¿Basta una ventana mayor?** No. Un contexto seleccionado de 10K suele superar a uno de 100K sin filtrar.

## Consejos
type: tips
from: phases/05-nlp-foundations-to-advanced/17-chatbots-rule-to-neural/docs/en.md, phases/05-nlp-foundations-to-advanced/29-dialogue-state-tracking/docs/en.md, phases/11-llm-engineering/05-context-engineering/docs/en.md

- Por debajo del umbral de FAQ, devuelve `None` y escala.
- Registra cada paso y mide la frecuencia con que el agente se desvía de la tarea.
- Combina campos libres (nombres y horas) con campos cerrados (tipo de cocina y zona).
- Envía el historial completo para conservar los valores de los campos anteriores.
- Filtrar las herramientas reduce entre un 60 y un 80% los tokens que ocupan.
- Dos o tres buenos ejemplos suelen funcionar mejor que unas instrucciones largas.