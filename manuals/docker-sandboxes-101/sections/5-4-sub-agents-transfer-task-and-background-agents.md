# sub_agents, transfer_task y background_agents

> `transfer_task` ejecuta un sub-agente en una sub-sesión limpia y devuelve su respuesta, `handoff` mueve toda la sesión a otro agente, y los agentes en segundo fondo necesitan aprobación para arrancar.

Quieres un coordinador que le pida una frase a un escritor y luego deje que un revisor responda al usuario. Un solo agent file puede decir ambas cosas: una delegación que regresa, y un traslado que no.

Al terminar esta sección puedes elegir entre `sub_agents`, `handoffs` y `background_agents`, y leer cada uno en un stream de eventos.

## El archivo de equipo

```listing
title: un coordinador, un escritor y un revisor
source: capture/fixtures/agents/team.yaml
lang: yaml
note: Las instrucciones del escritor y del revisor, y el bloque models, se cortan.
---
version: "16"

agents:
  root:
    model: local
    description: Coordinates a writer and a reviewer.
    instruction: |
      You coordinate two colleagues and never write text yourself.
      For every request: first call transfer_task to ask the writer for
      the text, then call handoff to pass the conversation to the reviewer.
    max_iterations: 6
    sub_agents: [writer]
    handoffs: [reviewer]
    toolsets:
      - type: background_agents

  writer:
    model: local
    description: Writes one sentence on a given topic.
…
    max_iterations: 3

  reviewer:
    model: local
    description: Reviews the sentence it receives.
…
```

Los tres agentes usan el modelo `local`, que es `dmr/ai/qwen3:4b`. Ni `transfer_task` ni `handoff` aparecen en `toolsets`, porque las dos listas los inyectan ([conflicto C56](#s-ref-sources-and-the-conflicts-register)).

## transfer_task: un hijo en una sub-sesión

**Delegación:** una llamada de `transfer_task` con `agent`, `task` y `expected_output`, que `sub_agents` agrega al padre. La llamada espera hasta que el sub-agente devuelve su resultado, y ese resultado se convierte en la respuesta de la herramienta {{docs-agent Transfer Task Tool}}.

```listing
title: una delegación y un traslado de sesión, como eventos
source: capture/out/19-transcript.txt
lang: text
note: La línea sub_session_completed se corta después de la tarea, y la larga respuesta de herramienta del traslado de sesión se corta después de su primera frase.
---
user: Ask the writer for one sentence about microVMs.
root -> tool_call transfer_task {"agent": "writer", "task": "Generate one sentence about microVMs", "expected_output": "A single sentence describing microVMs"}
agent_switching: {"agent_name": "writer", "switching": true, "from_agent": "root", "to_agent": "writer"}
writer: MicroVMs are lightweight virtual machines that provide strong isolation and security for applications with minimal resource overhead.
stream_stopped (stop, normal)
sub_session_completed: {"agent_name": "root", "parent_session_id": "<uuid>", "sub_session": {"id": "<uuid>", "origin": "run", "title": "Transferred task", "messages": [{"message": {"agent_name": "", "message": {"role": "system", "content": "You are a member of a team of agents. Your goal is to complete the following task:\n\n<task>\nGenerate one sentence about microVMs\n</task>…
agent_switching: {"agent_name": "root", "switching": false, "from_agent": "writer", "to_agent": "root"}
root <- tool_call_response Transfer Task: MicroVMs are lightweight virtual machines that provide strong isolation and security for applications with minimal resource overhead.
root -> tool_call handoff {"agent": "reviewer"}
root <- tool_call_response Handoff Conversation: The agent root handed off the conversation to you. …
reviewer: APPROVED: MicroVMs are lightweight virtual machines that provide strong isolation and security for applications with minimal resource overhead.
stream_stopped (stop, normal)
user: Now hand the conversation to the reviewer.
reviewer: APPROVED: MicroVMs are lightweight virtual machines that provide strong isolation and security for applications with minimal resource overhead.
stream_stopped (stop, normal)
```

El escritor nunca vio el mensaje del usuario. Su sub-sesión arranca con un mensaje de sistema que lleva `<task>` y `<expected_output>`. Luego sigue un mensaje de usuario implícito, "Please proceed." La sub-sesión corrió bajo el `max_iterations: 3` propio del escritor, con `"tools_approved": false`. Después `agent_switching` devolvió el control a `root`, y la frase regresó como la respuesta de la herramienta.

`transfer_task` es la única herramienta que se aprueba siempre sin prompt {{docs-agent Multi-Agent Systems}}, y la captura coincide: la llamada no lanzó ninguna confirmación bajo `--exec`. Una delegación a un agente que ya está en la cadena falla, y la profundidad tiene tope de 10 delegaciones anidadas {{docs-agent Transfer Task Tool}}. Una entrada de `sub_agents` también puede ser una referencia a un registry. Su tag se resuelve de nuevo en cada run salvo que la fijes a un digest {{schema AgentConfig}}.

## El traslado de sesión

**Traslado de sesión:** una llamada de `handoff` con un solo argumento, `agent`, que agrega `handoffs`. El agente nombrado pasa a ser el agente activo y ve todo el historial de la conversación {{docs-agent Multi-Agent Systems}}. En la captura, `root` lo llamó en su siguiente turno de modelo, después de que la frase regresó. La respuesta de la herramienta le dijo a `reviewer` qué herramientas y agentes puede usar, y `reviewer` respondió al usuario.

El segundo mensaje muestra el traslado. Fue directo a `reviewer`, y el transcript no tiene ninguna línea de `root` después del traslado. `force_handoff` hace el mismo traslado en cada respuesta final sin llamada a herramienta {{schema AgentConfig}}.

## background_agents

**Agente en segundo fondo:** una tarea de sub-agente que inicia `run_background_agent`, que devuelve un id de tarea de inmediato. La siguen `list_background_agents`, `view_background_agent` y `stop_background_agent`, y el objetivo debe estar en `sub_agents` de quien llama {{docs-agent Background Agents Tool}}.

```listing
title: un agente en segundo fondo que nunca arrancó
source: capture/out/19-background.txt
lang: text
note: Las líneas 4 a 13, cinco confirmaciones y rechazos más con los mismos argumentos, se cortan.
---
user: Run the writer as a background agent on the topic microVMs, wait for it, and repeat its sentence.
tool_call_confirmation: {"agent_name": "root", "tool_call": {"id": "<call-id>", "type": "function", "function": {"name": "run_background_agent", "arguments": "{\"agent\": \"writer\", \"task\": \"Write one sentence on the topic microVMs\", \"expected_output\": \"A single sentence about microVMs\"}"}}, "metadata": {"safety_label": "unknown"}}
root <- tool_call_response Run Background Agent: The user rejected the tool call.
…
stderr: Error: Agent terminated: detected 5 consecutive identical calls to run_background_agent. This indicates a degenerate loop where the model is not making progress.
```

Bajo `--exec` sin `--safety`, la llamada misma pidió aprobación, y sin terminal fue rechazada. El modelo envió la misma llamada otra vez hasta que el runtime detuvo el run con exit 1. El límite es `max_consecutive_tool_calls`, y 0 significa el default de 5 {{schema AgentConfig}}. Dentro de una tarea en marcha, una llamada a herramienta que normalmente pediría aprobación al usuario se deniega automáticamente {{docs-agent Background Agents Tool}}. Por eso un coordinador headless necesita una regla `allow` para `run_background_agent` y para las herramientas que llamen sus sub-agentes. La captura no probó eso.

El kit pide una llamada a herramienta por mensaje. Un turno con dos llamadas en paralelo no se puede reproducir desde un cassette, como explica [session.db, sessions diff y eval](#s-session-db-sessions-diff-and-eval).

```figure
id: fig-5-4
kind: sequence
title: una delegación que regresa y después un traslado que se queda
claim: `transfer_task` le manda a `writer` solo la tarea y devuelve su frase a `root`, mientras el traslado de sesión hace que `reviewer` responda todo mensaje posterior.
caption: Lee de arriba a abajo, un paso por beat. La tinta sólida es una llamada, la tinta discontinua una respuesta, y el ámbar discontinuo la llamada `handoff` que cambia qué agente posee la sesión. La caja ámbar es la sub-sesión del escritor. De capture/out/19-transcript.txt y 19-transfer-task.json.
```

```takeaways
- Usa `sub_agents` cuando el padre necesita el resultado de vuelta, y escribe la tarea para que el hijo no necesite historial.
- Usa `handoffs` cuando el siguiente agente deb poseer el resto de la conversación.
- Dale a un coordinador headless una regla `allow` para `run_background_agent` antes de depender de él.
- Fija las referencias externas de sub-agentes a un digest para que cada run no resuelva una tag.
```

Sources: docs-agent Multi-Agent Systems, Transfer Task Tool, Background Agents Tool (research/sources/docs-docker-agent.md, pages concepts/multi-agent, tools/transfer-task, tools/background-agents); schema AgentConfig (research/sources/agent-schema.json); conflict C56 (research/conflicts-register.md); capture/README.md; capture/fixtures/agents/team.yaml; capture/out/19-team.txt, 19-transcript.txt, 19-transfer-task.json, 19-handoff.json, 19-background.txt, 19-background.ndjson