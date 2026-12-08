# Human in the loop: HumanInTheLoopMiddleware, batched y per call

> `HumanInTheLoopMiddleware` pausa llamadas a herramientas para revisión, y el modo `per_call` es la elección segura, porque el modo batched deja que una edición cambie de herramienta y un middleware que salta se salte la revisión.

Tu agente puede enviar correo y borrar archivos, y una persona debe aprobar cada una de esas llamadas antes de que corra. Agregas un middleware con una lista de nombres de herramientas. El revisor edita una llamada para que apunte a una herramienta distinta, y en un modo esa herramienta corre. En el otro modo la misma edición lanza un error.

Al terminar esta sección puedes pausar llamadas a herramientas elegidas para revisión y responder cada pausa con una de cuatro decisiones. También puedes elegir los ajustes que mantienen la revisión en su lugar.

## Qué llamadas pausan

**HumanInTheLoopMiddleware:** el middleware que pausa un agente cuando el modelo pide una herramienta en su mapa `interrupt_on`. Espera una decisión por cada una de esas llamadas.

El mapa `interrupt_on` toma un nombre de herramienta y `True`, que permite las cuatro decisiones, o una config con `allowed_decisions`. El kit le da a `add` todas las decisiones y a `lookup_order` dos:

```listing
title: un agente con dos herramientas bajo revisión, modo batched
source: capture/s_middleware.py
lang: python
---
    agent = create_agent(m, tools=[add, lookup_order], middleware=[HumanInTheLoopMiddleware(interrupt_on={"add": True, "lookup_order": {"allowed_decisions": ["approve", "reject"]}})], checkpointer=checkpointer)
```

Una herramienta que no está en el mapa corre sin pausa. El middleware pausa con `interrupt`, así que el agente necesita un checkpointer, como mostró [la sección 6.4](#s-interrupt-and-resume). La página de human in the loop nombra `AsyncPostgresSaver` para producción {{docs oss/python/langchain/human-in-the-loop}}.

## Las cuatro decisiones

**Decisión:** la respuesta a una llamada a herramienta pausada. Su `type` es `approve`, `edit`, `reject` o `respond`.

| Decisión | Lo que envía el revisor | ¿Corre la herramienta? | El ToolMessage que recibe el modelo |
|---|---|---|---|
| `approve` | `{"type": "approve"}` | sí, con los argumentos del modelo | el resultado de la herramienta, status `success` |
| `edit` | un `edited_action` con un `name` y `args` | sí, con los argumentos editados | un aviso, y luego el resultado de la herramienta |
| `reject` | un `message` opcional | no | el motivo, status `error` |
| `respond` | un `message` | no | el mensaje, status `success` |

`respond` es para una herramienta cuya respuesta real viene de la persona. El modelo lee su mensaje como un resultado exitoso. Las docs dicen que no uses `respond` para rechazar una herramienta con efectos secundarios {{docs oss/python/langchain/human-in-the-loop}}. El kit muestra por qué: el modelo no puede distinguir la respuesta de un resultado de herramienta. Usa `reject` para rechazar.

## El modo batched

**Modo batched:** el `interrupt_mode` por defecto. Un interrupt sostiene todas las llamadas pausadas de un mensaje del modelo, y una reanudación responde todas en orden.

El kit le pidió a Qwen3 4B que llamara `add` y `lookup_order` en una sola respuesta, y lo hizo. El run pausó con un interrupt. Su valor lista las llamadas y las decisiones que cada una permite:

```listing
title: un interrupt para dos llamadas
source: capture/out/15-mw-hitl-batched.txt
lang: json
note: Las descripciones y los argumentos de lookup_order están cortados.
---
interrupts:
[
  {
    "value": {
      "action_requests": [
        {
          "name": "add",
          "args": {
            "a": 2,
            "b": 3
          },
…
        {
          "name": "lookup_order",
…
      "review_configs": [
        {
          "action_name": "add",
          "allowed_decisions": [
            "approve",
            "edit",
            "reject",
            "respond"
          ]
        },
        {
          "action_name": "lookup_order",
          "allowed_decisions": [
            "approve",
            "reject"
          ]
        }
      ]
```

Mientras el run espera, `next` es `HumanInTheLoopMiddleware.after_model`. La reanudación envía una lista de decisiones, una por cada llamada, en el orden de `action_requests`. El kit editó `add` a 20 y 30, y rechazó `lookup_order`:

```listing
title: la reanudación para dos llamadas en modo batched
source: capture/s_middleware.py
lang: python
note: El kit construye la lista desde el interrupt, así que sostiene una decisión por cada llamada que hizo el modelo.
---
    decisions = []
    for request in gated(result):
        if request["name"] == "add":
            decisions.append({"type": "edit", "edited_action": {"name": "add", "args": {"a": 20, "b": 30}}})
        else:
            decisions.append({"type": "reject", "message": "Do not look up orders."})
    result = agent.invoke(Command(resume={"decisions": decisions}), cfg, version="v2")
```

El modelo recibió dos objetos `ToolMessage`. La llamada rechazada vino primero. La llamada editada corrió con los nuevos argumentos, y su resultado empieza con un aviso que le dice al modelo qué corrió:

```listing
title: los dos ToolMessage después de la reanudación
source: capture/out/15-mw-hitl-batched.txt
lang: json
note: Los nombres y los ids están cortados.
---
    "type": "ToolMessage",
    "content": "User rejected the tool call for `lookup_order` with reason: Do not look up orders.",
…
    "tool_call_id": "<uuid-3>",
    "status": "error"
…
    "type": "ToolMessage",
    "content": "Note: a human reviewer replaced this tool call before it ran. The call recorded in your message is the one you produced, not the one that executed. This was intentional and authorized. Do not re-issue your original call. Executed instead: add with arguments {\"a\": 20, \"b\": 30}.\n\nTool response:\n50",
…
    "tool_call_id": "<uuid-2>",
    "status": "success"
```

El modelo luego respondió `The result of the addition is 50.`. El `AIMessage` en el estado aún sostiene la llamada original con 2 y 3. Una lista con una decisión para dos llamadas lanzó `ValueError: Number of human decisions (1) does not match number of hanging tool calls (2).`, y nada corrió.

## El modo per-call

**Modo per-call:** `interrupt_mode="per_call"`. Cada llamada pausada recibe su propio interrupt con un `response_schema`, y una reanudación responde cualquiera de ellos por su interrupt id.

```listing
title: un agente en modo per-call
source: capture/s_middleware.py
lang: python
---
    agent = create_agent(m, tools=[add], middleware=[HumanInTheLoopMiddleware(interrupt_on={"add": True}, interrupt_mode="per_call")], checkpointer=InMemorySaver())
```

El modelo pidió `add` dos veces en una respuesta, para 2 y 3, y para 4 y 5. El run pausó con dos interrupts, y `next` fue `["tools", "tools"]`. Cada interrupt nombra una llamada:

```listing
title: el interrupt para la primera llamada
source: capture/out/16-mw-hitl-per-call.txt
lang: json
note: La descripción está cortada.
---
interrupt for add(2, 3):
{
  "id": "<hex-1>",
  "value": {
    "type": "tool_approval",
    "tool_call_id": "<uuid-1>",
    "name": "add",
    "args": {
      "a": 2,
      "b": 3
    },
```

El `response_schema` de cada interrupt permite las cuatro decisiones. En su `EditedAction`, el nombre de la herramienta es una constante, así que una edición no puede nombrar una herramienta distinta:

```listing
title: la acción editada en el response schema
source: capture/out/16-mw-hitl-per-call.txt
lang: json
note: Una definición del schema del primer interrupt.
---
    "EditedAction": {
      "properties": {
        "name": {
          "const": "add",
          "title": "Name",
          "type": "string"
        },
```

El kit reanudó con un mapa de cada interrupt id a su decisión: aprobar la primera llamada, rechazar la segunda. El primer `add` devolvió `5`, y el segundo recibió el motivo con status `error`. El modelo no reportó el 5. Respondió `I see that the tool call was rejected.` y ofreció intentarlo de nuevo. Una respuesta que el schema rechaza lanza, y el run sigue esperando. El kit permitió solo `approve` en una herramienta y envió `reject`:

```listing
title: una decisión fuera de las decisiones permitidas
source: capture/out/16-mw-hitl-per-call.txt
lang: text
note: La línea de ayuda de pydantic está cortada.
---
raised pydantic_core._pydantic_core.ValidationError: 1 validation error for ApproveDecision
type
  Input should be 'approve' [type=literal_error, input_value='reject', input_type=str]
```

Después del error, `next` seguía siendo `["tools"]`. El modo per-call necesita `langchain` 1.4.6 o posterior. Las docs lo sugieren para agentes nuevos y planean hacerlo el defecto en el próximo major release {{docs oss/python/langchain/human-in-the-loop}}. [La figura](#fig-6-5) pone los dos modos lado a lado.

```figure
id: fig-6-5
kind: comparison
title: el modo batched y el modo per-call
claim: El modo batched responde una lista para todas las llamadas de un mensaje, y el modo per-call responde cada llamada por su interrupt id contra un schema.
caption: Lee cada fila a través de las dos columnas. Las filas son la pausa, la reanudación, una edición a otra herramienta, y un middleware que salta a tools. Las celdas rosa son donde una revisión no se sostuvo. De capture/out/15-mw-hitl-batched.txt, capture/out/16-mw-hitl-per-call.txt, y capture/lab/summary/approvals-x86.json.
```

## Lo que encontró el lab

**Medimos** el middleware en el guest del servidor x86 en 25 casos de modelo, 3 runs de cada uno. El modelo fue Qwen3 4B en Ollama (temperature 0, seed 42). Los casos de grafo G1 y G2 no tienen modelo y vienen del Mac. Las herramientas eran `send_email` y `delete_file`, ambas bajo revisión.

Cada inicio y cada reanudación corrió en un proceso nuevo contra `SqliteSaver`, así que cada reanudación fue un reinicio. Los 3 runs de cada caso dieron los mismos runs de herramientas. [La figura](#fig-6-5b) muestra cada run.

```figure
id: fig-6-5b
kind: chart
title: runs de herramientas en cada caso de aprobación
claim: Cada caso dio los mismos runs de herramientas en 3 de 3 runs, y solo los casos batched corrieron una herramienta que ninguna aprobación permitía.
caption: Lee una columna por cada uno de los 22 casos de middleware. Los casos de grafo y de reanudación estricta G1 a G3, S1 y S2 no están dibujados. Cada punto es un run en el guest del servidor x86. Un punto en la línea es un run cuyas herramientas coincidieron con las decisiones, y un punto rosa corrió una herramienta que ninguna aprobación permitía. De capture/lab/summary/approvals-x86.json.
```

La línea gris de la figura es el número de runs de herramientas que el revisor permitió en cada caso. El código de la figura sostiene estos conteos como constantes. Vienen de las decisiones en la tabla de abajo y de los scripts de casos en `capture/lab/T07-approvals-x86/`. Los casos tienen códigos cortos. `B` es batched, `P` es per call, `J` agrega un middleware que salta a `tools`, y `G` es un grafo plano.

| Caso | Lo que hizo el revisor | Resultado, en 3 de 3 runs |
|---|---|---|
| B2, P2 | editar los argumentos de `send_email` | solo corrió la llamada editada |
| B3 | editar `send_email` en una llamada de `delete_file` | corrió `delete_file` |
| P3 | la misma edición en modo per-call | `ValidationError`, nada corrió |
| B4, P4 | rechazar | nada corrió, status `error` |
| B5, P5 | respond | nada corrió, status `success` |
| P7 | responder dos llamadas una por una | cada llamada corrió una vez |
| P8 | un valor plano para dos llamadas en espera | `RuntimeError`, nada corrió |
| J1, J3 | batched, el middleware que salta después del middleware de revisión en la lista | `send_email` corrió al inicio, antes de cualquier decisión |
| J2 | batched, el middleware que salta primero, rechazar | `send_email` corrió, y el estado sostuvo dos ToolMessages para una llamada |
| J4, J5 | per call, cualquiera de los dos órdenes, rechazar | nada corrió |
| G1, G2 | dos interrupts paralelos en un grafo y un subgrafo, respondidos uno por uno | cada rama corrió su efecto secundario una vez |

En 10 peticiones de dos acciones, Qwen3 4B y Qwen3 8B hicieron dos o más llamadas en 9 de ellas, cada uno. Así que una revisión batched de varias llamadas es el caso común.

La fila B3 dirime el conflicto D102. Un ejemplo batched en las docs edita una llamada a un nombre de herramienta nuevo, y el texto per-call mantiene el nombre. El changelog de 1.4.6 dice que una edición no puede cambiar de herramienta {{docs oss/python/releases/changelog}}. En el pin, el modo batched aún permite el cambio, y el modo per-call lo rechaza.

Las filas J reproducen el issue langchain#40492 en modo batched {{issue langchain#40492}}. El middleware que salta devuelve `jump_to="tools"` desde `after_model`. Los hooks `after_model` corren en el orden inverso de la lista de middleware. Así que en J1 y J3 su hook corrió antes que el hook de revisión y lo saltó.

En J2 la revisión corrió, la llamada fue rechazada, y el jump aún corrió la herramienta. Los dos ToolMessages para una llamada en J2 rompen la regla de [la sección 3.4](#s-tools-toolruntime-and-tool-errors): una respuesta por cada llamada a herramienta. El modo per-call pone su pausa en la llamada a herramienta misma, y el jump no se la saltó.

Dos issues más viejos no se reprodujeron. El issue langchain#33787 dijo que una edición aún podía correr la llamada original {{issue langchain#33787}}. En B2 y P2 solo corrió la llamada editada. El issue langgraph#9106 dijo que una reanudación corría de nuevo una rama paralela que ya había terminado {{issue langgraph#9106}}. En G1 y G2 la rama terminada no corrió de nuevo. La rama que aún esperaba corrió su nodo hasta `interrupt` en cada reanudación, que es la regla de la sección 6.4.

## La configuración segura

Estos ajustes mantuvieron cada revisión en su lugar en los runs del lab:

1. Fija `interrupt_mode="per_call"`, así una edición se queda en su herramienta y un jump a `tools` no se salta la revisión.
2. Usa un checkpointer que sobreviva un reinicio, como `SqliteSaver` o `PostgresSaver`.
3. Permite solo las decisiones que necesitas para cada herramienta. Deja fuera `respond` y `edit` para una herramienta con efectos secundarios, y rechaza con `reject`.
4. Responde cada interrupt por su id, y comprueba `next` con `get_state` antes de reanudar.
5. No pongas ningún middleware que salte a `tools` en un agente con revisión, a menos que lo pruebes en tu modo.
6. Lista `HumanInTheLoopMiddleware` antes que los middlewares de retry y error de herramientas, como dicen las docs {{docs oss/python/langchain/human-in-the-loop}}.

Agent Chat UI responde solo aprobaciones batched, y un mensaje escrito cierra una aprobación pendiente como un éxito. Mira [la sección del chat UI](#s-agent-chat-ui-in-front-of-langgraph-dev).

Las docs también advierten sobre una respuesta inválida entre varias enviadas juntas. Las herramientas de las respuestas válidas pueden correr mientras sus interrupts aún se ven pendientes, y una segunda respuesta las corre dos veces {{docs oss/python/langchain/human-in-the-loop}}. Así que responde un interrupt a la vez, y haz que los efectos secundarios sean idempotentes. Después de una reanudación combinada fallida, comprueba qué hicieron las herramientas antes de enviar la respuesta de nuevo. El lab no corrió ese caso, ni ningún caso con `PostgresSaver`. Ambos vienen en la próxima edición, con los otros ítems abiertos de [la sección 8.8](#s-limits-at-the-pin-and-what-comes-in-the-next-edition).

```takeaways
- Fija interrupt_mode="per_call" en todo agente nuevo con revisión.
- Rechaza una llamada con reject, nunca con respond.
- Quita edit de allowed_decisions cuando un revisor no deba cambiar la llamada.
- Responde cada interrupt per-call por su id después de comprobar get_state().next.
- Mantén fuera de un agente con revisión a los middlewares que saltan a tools.
- Usa un checkpointer que sobreviva un reinicio, porque el revisor puede responder horas después.
```

Sources: capture/s_middleware.py, capture/out/15-mw-hitl-batched.txt, capture/out/16-mw-hitl-per-call.txt; capture/lab/summary/approvals-x86.json, capture/lab/T07-approvals-x86/00-survey.jsonl, capture/lab/T07-approvals-x86/01-cases.jsonl, capture/lab/T07-approvals-x86/02-g3-rerun.jsonl, capture/lab/T07-approvals-x86/t07_child_real.py; capture/lab/summary/approvals-mac.json, capture/lab/T07-approvals-mac/01-cases.jsonl; libs/langchain_v1/langchain/agents/middleware/human_in_the_loop.py at langchain==1.5.0; docs.langchain.com at docs commit 04d4d4a (oss/python/langchain/human-in-the-loop, oss/python/releases/changelog); issues langchain-ai/langchain#40492, #33787, and langchain-ai/langgraph#9106, read 2026-11-14.