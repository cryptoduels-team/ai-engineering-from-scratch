# Un deep agent con un subagente y archivos

> Un deep agent en un modelo local planea, escribe y delega una revisión en siete llamadas a modelo, y su primera llamada envía 3,651 prompt tokens por una tarea corta.

Quieres un agente que redacte un documento, le pida a un segundo agente que lo revise y aplique las correcciones. Deep Agents te da las herramientas de archivos, la herramienta `task` y los subagentes en una sola llamada. Aún necesitas saber qué cuesta cada llamada, y qué parte de un mal resultado vino del modelo.

Al terminar esta sección puedes construir un deep agent con un subagente en un modelo local. También puedes registrar los tokens de cada llamada a modelo y leer un run llamada por llamada.

## Lo que construye la demo

El código es nuestro. Usa `deepagents` 0.7.38 con `ChatOllama` y Qwen3 8B, con temperature 0, seed 42 y el reasoning apagado.

La demo conserva el backend por defecto, que sostiene los archivos en el estado del agente, para que puedas leer cada llamada. En la suite de tareas de [la sección 1.2](#s-do-you-need-langchain), esa configuración perdió contra un bucle plano en Qwen3 4B y 8B, en tareas de archivos y de retrieval. Cuando el trabajo está en archivos reales, pasa `FilesystemBackend`, como muestra [la sección 7.4](#s-deep-agents-0-7).

La demo aplica estas secciones:

- [La sección 7.4](#s-deep-agents-0-7): las herramientas, el virtual filesystem y `TodoListMiddleware`, que 0.7 deja fuera.
- [Subgrafos y patrones multi-agente](#s-subgraphs-and-multi-agent-patterns): la herramienta `task` corre el subagente como un agente separado.
- [Costo: el framework contra un bucle SDK plano](#s-cost-the-framework-against-a-plain-sdk-loop): tokens por llamada, leídos de `usage_metadata`.

El agente tiene un subagente, `editor`. Un subagente es un dict con un nombre, una descripción que lee el agente principal, y un system prompt propio:

```listing
title: el deep agent y su editor
source: capture/demos/deep-agent/deep_agent.py
lang: python
---
    agent = create_deep_agent(
        model=model,
        system_prompt="You write clear technical documents. Keep the files you write in /notes/.",
        subagents=[{**EDITOR, "model": model}],
        middleware=[TodoListMiddleware()],
        checkpointer=InMemorySaver(),
    )
```

La tarea pide notas de lanzamiento de tres cambios, una revisión por el editor, las correcciones y el texto final. El system prompt del editor pide frases de más de 25 palabras y frases en voz pasiva. El editor devuelve correcciones y no edita nada.

Un callback registra cada llamada a modelo. Lee `usage_metadata` de la respuesta y `lc_agent_name` de la metadata de la llamada. Deep Agents fija ese nombre a `editor` para el subagente, así que el callback puede distinguir los dos agentes.

## El run registrado

El run hizo siete llamadas a modelo en 62.0 s. La primera llamada tomó 22.6 s, que incluye la carga del modelo en Ollama:

```listing
title: las siete llamadas a modelo
source: capture/lab/deep-agent/run.log
lang: text
---
  call  1  main    in  3651  out  120   22.6 s  -> write_todos
  call  2  main    in  3872  out  124    6.7 s  -> write_file
  call  3  main    in  4016  out   58    3.2 s  -> task
  call  4  editor  in  1977  out   27    8.4 s  -> read_file
  call  5  editor  in  2113  out  143    7.4 s  -> answer
  call  6  main    in  4225  out  104    6.3 s  -> write_todos
  call  7  main    in  4446  out  111    7.4 s  -> answer
```

El agente principal escribió una todo list, escribió `/notes/release-2.0.md` y llamó `task`. El editor leyó el archivo y respondió. El agente principal luego marcó sus todos y respondió con el texto del archivo. Nunca llamó `edit_file`, porque el editor no devolvió correcciones:

```listing
title: lo que devolvió el editor
source: capture/lab/deep-agent/run.log
lang: text
note: La copia del archivo dentro de la respuesta está cortada en la marca.
---
  result    task: The file `/notes/release-2.0.md` has been read successfully. Here is the content: ``` ## Version 2.0 Release Notes The sync command now resumes an interrupted upload from the last finished part, ensuring seamless continuity for large file transfers. … ``` No sentences in this file exceed 25 words, and there are no sentences in passive voice. Therefore, no fixes or improvements are needed.
```

El archivo que el run escribió sostiene dos frases en voz pasiva:

```listing
title: dos frases del archivo final
source: capture/lab/deep-agent/run.log
lang: text
---
The config file has been moved from ~/.tool.toml to the XDG config folder. The old path still works for one release, ensuring backward compatibility during the transition.

The --verbose flag has been removed. Use --log-level debug in its place for detailed logging and debugging information.
```

## Lo que muestra el run

**Medimos** un run en el Mac, Apple M1 Max, 10 cores, 64 GiB, con Ollama 0.31.1. El agente principal hizo 5 llamadas a modelo con 20,210 prompt tokens. El editor hizo 2 llamadas con 4,090 prompt tokens. Entre los dos enviaron 24,300 prompt tokens y recibieron 687 output tokens, por un archivo de 458 caracteres. [La figura](#fig-7-5) muestra cada llamada.

```figure
id: fig-7-5
kind: chart
title: prompt tokens de cada llamada a modelo del deep agent
claim: Cada llamada del agente principal envió más de 3,600 prompt tokens, y las llamadas del editor enviaron cerca de la mitad, con dos herramientas menos.
caption: Cada punto es una llamada a modelo de un run en el Mac con Qwen3 8B. Los puntos azules son el agente principal y los índigo el editor. La etiqueta en el eje es la herramienta que pidió la llamada. De capture/lab/summary/demos-mac.json.
```

La primera llamada del agente principal envió 3,651 tokens por una tarea de unas 100 palabras. La mayor parte es la harness: el system prompt de Deep Agents y los schemas de 9 herramientas. [La sección 7.4](#s-deep-agents-0-7) midió el costo extra de la harness en 2,075 a 2,251 tokens por llamada en Qwen3 8B. Cada llamada posterior agrega los mensajes del run encima.

El editor tenía 7 herramientas: las herramientas de archivos sin `task` y `write_todos`. Sus mensajes sostenían su propio system prompt y la descripción de la tarea del agente principal. Así que sus llamadas eran de la mitad de tamaño. Un subagente es un camino para mantener una tarea lateral larga fuera del contexto del agente principal.

El fallo de la revisión es un resultado del modelo. El editor se perdió dos frases en voz pasiva, y el agente principal confió en la revisión. LangChain corrió cada step que pidió el modelo: la escritura del archivo, la llamada `task`, la lectura y las actualizaciones de todo. Un modelo más fuerte, o una comprobación en código de la voz pasiva, podría cambiar el resultado. La primera es una elección de modelo, y la segunda es una herramienta que escribes tú.

```takeaways
- Registra usage_metadata y lc_agent_name en cada llamada a modelo de un deep agent.
- Espera más de 3,600 prompt tokens en cada llamada del agente principal, en este pin.
- Dale a un subagente un system prompt estrecho, porque solo ve la descripción de su tarea.
- Comprueba en código el trabajo de un subagente revisor cuando la regla sea mecánica.
- Pasa TodoListMiddleware cuando quieras write_todos en 0.7.
- Pasa FilesystemBackend en un modelo local de 8B o menos cuando los archivos sean reales.
```

Sources: capture/demos/deep-agent/deep_agent.py, capture/demos/deep-agent/run.sh, capture/demos/deep-agent/README.md; capture/lab/deep-agent/run.log, capture/lab/deep-agent/run.jsonl, capture/lab/summary/demos-mac.json; libs/deepagents/deepagents/graph.py and libs/deepagents/deepagents/middleware/subagents.py at deepagents 0.7.38; libs/langchain_v1/langchain/agents/factory.py at langchain==1.5.0.