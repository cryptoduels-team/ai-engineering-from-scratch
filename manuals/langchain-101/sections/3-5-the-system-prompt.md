# El system prompt

> `create_agent` pone el system prompt primero en cada request al modelo y nunca lo guarda en el estado, así que un prompt nuevo se aplica a la siguiente llamada de cada thread.

Guardas una conversación con un checkpointer, cambias el system prompt en tu código y reanudas el thread. El modelo sigue el prompt nuevo. Buscas el prompt viejo en el estado guardado, y no está allí.

Al terminar esta sección puedes decir dónde vive el system prompt durante un run y fijarlo desde el runtime context. También puedes encontrar el prompt hub en el pin.

## Un string o un SystemMessage

**System prompt:** las instrucciones que van primero en cada request al modelo de un agente.

La página de agents dice que el parámetro toma un string o un `SystemMessage`, y que un prompt construido en tiempo de ejecución necesita middleware {{docs oss/python/langchain/agents}}. `create_agent` convierte un string en un `SystemMessage` una sola vez, cuando construye el grafo {{code libs/langchain_v1/langchain/agents/factory.py}}.

## Fuera del estado

El nodo del modelo agrega el system message al request en cada llamada. No lo escribe en `messages`. [La sección 1.3](#s-one-create-agent-run) mostró ambas mitades de esto. El modelo recibió `system: You add numbers.` primero en ambas llamadas, y el estado final contuvo cuatro mensajes sin `SystemMessage`:

```listing
title: lo que recibió el modelo en la segunda llamada
source: capture/out/06-agent-run.txt
lang: json
note: Cortado a la lista de mensajes de la llamada 2.
---
    "call": 2,
    "messages": [
      "system: You add numbers.",
      "human: What is 2 + 3?",
      "ai: calls add",
      "tool: 5"
    ],
```

[La figura](#fig-3-5) dibuja el request que construye el nodo del modelo. Tres cosas se siguen de ello.

```figure
id: fig-3-5
kind: flow
title: cómo el nodo del modelo construye cada request
claim: Cada request al modelo es el system prompt del agente más los mensajes del estado, y solo la respuesta del modelo vuelve al estado.
caption: Lee cada fila de izquierda a derecha, una fila por cada llamada al modelo. La línea violeta discontinua es el system prompt, enviado primero y nunca guardado. Las líneas teal son el estado guardado. La flecha plum es la llamada al modelo, y la flecha teal agrega solo su respuesta. De capture/out/06-agent-run.txt y capture/out/18-mw-selection-emulation.txt.
```

- Un checkpoint no contiene ningún prompt. Un thread reanudado por código nuevo usa el prompt nuevo desde su siguiente llamada al modelo.
- Dos agentes pueden compartir un thread con dos prompts. Cada uno envía su propio prompt con los mensajes compartidos.
- El prompt cuesta input tokens en cada llamada, porque se envía cada vez. Los prompts largos se multiplican con el número de pasos.

Un `SystemMessage` que pongas en los mensajes de entrada es distinto. Es un mensaje, así que `add_messages` lo guarda en el estado, y cada llamada posterior lo envía de nuevo.

## Un prompt desde el runtime context

El decorador `dynamic_prompt` convierte una función del request al modelo en middleware que fija el system prompt para cada llamada. El kit lee el nombre del usuario desde el runtime context:

```listing
title: un prompt dinámico
source: capture/s_middleware.py
lang: python
note: Cortado del escenario. El modelo es Qwen3 4B en Ollama.
---
    @dynamic_prompt
    def by_user(request):
        return f"You are helping {request.runtime.context['user']}."
…
    out = create_agent(m, middleware=[by_user]).invoke(ask("hi, who are you helping?"), context={"user": "Ada"})
```

El modelo recibió el prompt con el nombre completado:

```listing
title: el request con un prompt dinámico
source: capture/out/18-mw-selection-emulation.txt
lang: json
note: La última sección del archivo, cortada a los mensajes.
---
    "messages": [
      "system: You are helping Ada.",
      "human: hi, who are you helping?"
    ]
```

El modelo no usó el nombre. Respondió `Hi! I'm here to help you with any questions or tasks you might have.` y más. Un prompt fija lo que el modelo lee, no lo que dice.

Para más control, un middleware `wrap_model_call` puede leer y reemplazar el prompt de cada request. La página de middleware custom dice leer y cambiar el prompt a través del campo `system_message` de `ModelRequest` {{docs oss/python/langchain/middleware/custom}}. La Parte 4 explica los hooks de middleware y su orden.

## El prompt hub

La documentación de LangChain en el commit `04d4d4a` no tiene ninguna página sobre plantillas de prompt para agentes de Python. El prompt hub se mudó a LangSmith. Su página dice que el hub solía ser el paquete `langchainhub`, que ahora está deprecado {{docs langsmith/manage-prompts-programmatically}}. La misma página todavía muestra `from langchain_classic import hub`, que es el path legacy que [la sección 3.1](#s-install-and-the-package-map) lista. Usa el cliente `langsmith` para empujar y jalar prompts, y pasa el texto a `create_agent` como string.

```takeaways
- Pasa el system prompt a create_agent, no como mensaje en la entrada.
- Espera que un thread reanudado use el prompt del código que lo reanuda.
- Cuenta los prompt tokens una vez por cada llamada al modelo de un run.
- Usa dynamic_prompt para construir el prompt desde el runtime context.
- Jala prompts compartidos con el cliente langsmith, no con el módulo legacy del hub.
```

Sources: capture/out/06-agent-run.txt, capture/out/18-mw-selection-emulation.txt, capture/s_middleware.py; docs.langchain.com at docs commit 04d4d4a (oss/python/langchain/agents, oss/python/langchain/middleware/custom, langsmith/manage-prompts-programmatically); libs/langchain_v1/langchain/agents/factory.py at langchain==1.5.0.