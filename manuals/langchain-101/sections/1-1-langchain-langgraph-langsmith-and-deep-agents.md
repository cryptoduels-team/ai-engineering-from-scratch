# LangChain, LangGraph, LangSmith y Deep Agents

> LangChain construye el agente, LangGraph lo ejecuta como un grafo con checkpoints, LangSmith lo registra y Deep Agents agrega una harness, cada una en paquetes con sus propias versiones.

Buscas cómo construir un agente con LangChain y encuentras cuatro nombres de producto, tres comandos de instalación y código viejo. Una respuesta importa `AgentExecutor`, otra `create_react_agent`, una tercera `create_deep_agent`. Los tres nombres siguen existiendo en el pin. Solo `create_react_agent` está deprecado, y `AgentExecutor` sigue vivo en `langchain-classic` {{code libs/langchain/langchain_classic/agents/agent.py}}.

Al terminar esta sección puedes decir qué hace cada uno de los cuatro proyectos y qué paquete lo contiene. También puedes poner cada afirmación destacada del proyecto al lado de lo que mostraron nuestras ejecuciones. Y puedes encontrar la sección que lo prueba.

## Cuatro proyectos, cuatro números de versión

La documentación describe el stack en cuatro líneas, una por proyecto {{docs oss/python/langgraph/overview}}:

- Deep Agents es una harness que agrega planificación, subagentes, herramientas de archivos y gestión de contexto sobre LangGraph.
- LangChain es el framework, con las interfaces y las integraciones para modelos, herramientas y el bucle del agente.
- LangGraph es el runtime que da ejecución duradera, streaming, revisión humana y persistencia.
- LangSmith es la plataforma para traces, evaluaciones, prompts y deployments, para cualquier framework.

**LangChain:** el framework de agentes, en los paquetes `langchain` y `langchain-core`. `langchain` contiene `create_agent`, el middleware y `init_chat_model`. `langchain-core` contiene los mensajes, las herramientas, el chat model base y los modelos fake.

**LangGraph:** el runtime que ejecuta un agente como un grafo de nodos, en el paquete `langgraph`. Contiene `StateGraph`, el bucle que lo ejecuta, checkpoints, interrupts y streaming.

**LangSmith:** la plataforma hospedada para traces, evaluaciones, prompts y deployments, y su paquete cliente `langsmith`. Agent Server, el servidor que ejecuta un grafo detrás de una API HTTP, pertenece a LangSmith.

**Deep Agents:** una harness construida sobre `create_agent`, en el paquete `deepagents`. Agrega herramientas de archivos, subagentes y resumición a un agente.

Los cuatro conjuntos de paquetes no comparten números de versión. En el pin, `langchain` es 1.5.0, `langchain-core` es 1.8.0, `langgraph` es 1.2.22, `deepagents` es 0.7.38 y `langsmith` es 0.14.17. Una frase que dice "LangChain 1.5" sin un nombre de paquete es ambigua: `langchain-core` tuvo antes su release 1.5.0, según el historial de PyPI. [La figura](#fig-1-1) muestra en qué paquete está cada capa.

```figure
id: fig-1-1
kind: layers
title: los cuatro proyectos y sus paquetes en el pin
claim: Un agente de create_agent es un grafo de LangGraph, así que todo agente de LangChain depende de LangGraph, y LangSmith se sienta al lado del stack.
caption: Cada banda es un proyecto, con sus paquetes y versiones en el pin. Léelo de arriba hacia abajo: cada capa importa la que tiene debajo. LangSmith se sienta al lado porque langchain-core importa su cliente, y el tracing permanece apagado hasta que lo enciendes. Las flechas numeradas siguen una llamada a través de las capas. De capture/out/00-versions.txt, capture/out/05-agent-graph.txt y capture/out/42-langsmith.txt.
```

Las capas son visibles en un agente compilado. `create_agent` devuelve un `CompiledStateGraph` de `langgraph.graph.state`, con los nodos `model` y `tools`:

```listing
title: el tipo y los nodos de un agente
source: capture/out/05-agent-graph.txt
lang: text
note: Cortado a la lista de nodos y la línea del tipo. Las aristas, el texto de Mermaid y la config están cortados.
---
[
  "__start__",
  "model",
  "tools",
  "__end__"
]
…
type langgraph.graph.state.CompiledStateGraph
```

`langsmith` es una dependencia de `langchain-core`, así que se instala con cada agente {{code libs/core/pyproject.toml}}. Un agente no envía nada hasta que una variable de entorno enciende el tracing {{code langsmith/utils.py}}. Dos partes de `langsmith` envían sin esa variable: `evaluate` y el plugin de pytest, como muestra [la sección 7.7](#s-evaluation-with-langsmith). El capture kit pone `LANGSMITH_TRACING=false`, y un árbol de ejecución de LangSmith se construye solo en memoria.

## Lo que el stack estandariza

LangChain te da cinco cosas con nombres y formas fijas.

- **Un formato de mensaje.** `SystemMessage`, `HumanMessage`, `AIMessage` y `ToolMessage`, con content blocks estándar entre proveedores. [La sección 3.3](#s-messages-and-content-blocks) los muestra.
- **Una interfaz de herramienta.** Una función con type hints se convierte en una herramienta con un JSON schema. [La sección 3.4](#s-tools-toolruntime-and-tool-errors) muestra el schema que ve el modelo.
- **Un bucle de agente.** `create_agent` construye un grafo que llama al modelo, ejecuta las herramientas que pide y se detiene cuando el modelo no pide ninguna. [La sección 1.3](#s-one-create-agent-run) sigue una ejecución.
- **Una interfaz de checkpoint.** Un checkpointer guarda el estado del grafo después de cada paso, en memoria, en SQLite o en Postgres.
- **Un conjunto de stream modes.** `updates`, `values`, `messages`, `custom` y cuatro más nombran lo que un stream entrega en cada paso.

## Lo que te deja a ti

### El modelo y su paquete

LangChain no llama a ningún modelo por sí solo. Instalas un paquete de proveedor, como `langchain-openai` o `langchain-ollama`, y pasas un modelo o un string de modelo. Cada paquete de proveedor tiene su propia versión y sus propios valores de retry por defecto. [La sección 3.2](#s-init-chat-model-and-model-profiles) cuenta los reintentos de uno de ellos.

### Persistencia

Un agente no guarda conversación a menos que pases un checkpointer. Las release notes de v1 dicen que las conversaciones persisten entre sesiones por sí solas, mediante checkpoints integrados {{docs oss/python/releases/langchain-v1}}. La página de agents dice que un thread guarda su historial solo con un checkpointer, que pasas tú mismo cuando corres en local {{docs oss/python/langchain/agents}}. El código concuerda con la página de agents: el parámetro `checkpointer` de `create_agent` vale `None` por defecto {{code langchain/agents/factory.py}}. En Agent Server, el servidor provee el checkpointer.

### Efectos secundarios que se ejecutan dos veces

Un checkpointer hace que una ejecución sea retomable. No hace que una llamada a herramienta ocurra una sola vez. Una herramienta que corrió antes de un crash puede correr de nuevo en la reanudación, y la herramienta debe hacer eso seguro.

**Medimos** esto en el Mac con un grafo de tres nodos cuyo nodo intermedio agrega una línea a un archivo. Pusimos un kill en cinco puntos, para tres durability modes y dos savers, cinco veces en cada celda. En 10 de los 150 trials el punto de kill nunca llegó. En 80 de 150 trials la línea se escribió dos veces. Con una idempotency key en el nodo, se escribió dos veces en 0 de 150.

**Medimos** los mismos cinco puntos en el guest del servidor x86, en un agente `create_agent` con Qwen3 4B cuya herramienta inserta un cobro en PostgreSQL. Sin key, 331 de 560 trials con kill cobraron la orden dos veces. Con una key en el thread y en el order id, 0 de 140 lo hizo. [La sección 5.3](#s-durability-modes-and-a-crash-between-two-steps) muestra cada celda, y [la sección 2.3](#s-the-checkpoint-write-path-and-durability) muestra el camino del código.

### Reintentos

Dos capas reintentan una llamada a modelo fallida: el cliente del paquete de proveedor, y `ModelRetryMiddleware`. Se multiplican. [La sección 3.2](#s-init-chat-model-and-model-profiles) muestra 9 intentos con un relay delante de Ollama para una llamada a modelo con ambas capas por defecto. `ChatOllama` hizo 1 intento sin middleware.

### El servidor

Agent Server, que ejecuta un grafo detrás de una API HTTP con una cola de tareas, es parte de LangSmith. `langgraph dev` lo ejecuta en memoria en tu máquina sin key. El stack completo bajo `langgraph up`, con Postgres y Redis, se negó a arrancar para nosotros sin una LangSmith API key o una license key:

```listing
title: el contenedor de API bajo langgraph up, sin key
source: capture/lab/T15-agent-server-x86/10-up-license-excerpt.txt
lang: text
note: Las dos primeras líneas del error.
---
ValueError: License verification failed. Please ensure proper configuration:
- For local development, set a valid LANGSMITH_API_KEY for an account with LangGraph Cloud access in the environment defined in your langgraph.json file.
```

## Lo que dice el proyecto, y lo que medimos

El proyecto hace afirmaciones cortas en su documentación y en sus páginas de producto. La mayoría no trae condiciones. La tabla pone cada afirmación al lado de nuestro resultado.

**Medimos** cada resultado de esta tabla en el Mac o en el guest del servidor x86, o lo registramos con el capture kit. Cada fila nombra su máquina y el conteo. Las dos máquinas difieren, así que no compares un número de una fila con un número de otra.

| Lo que dice el proyecto | Nuestro resultado | Sección |
|---|---|---|
| LangChain v1 es una base enfocada para agentes, lista para producción {{docs oss/python/releases/langchain-v1}} | Probamos el comportamiento, no esta frase. Una regla de su propia release policy no se sostuvo: `langchain` 1.5.0, un release menor, subió el piso de Python a 3.11. | [3.1](#s-install-and-the-package-map) |
| Los chat models reintentan una llamada fallida hasta 6 veces por errores de red, 429 y 5xx {{docs oss/python/langchain/models}} | No en el pin para `ChatOpenAI` de `langchain-openai` 1.8.0: 3 intentos a través de un relay delante de Ollama, y luego un error. `ChatOllama`: 1. El guest del servidor x86, 3 ejecuciones para cada uno de una conexión caída, un puerto rechazado y un timeout. | [3.2](#s-init-chat-model-and-model-profiles) |
| `ModelRetryMiddleware` hace 3 intentos en total con sus valores por defecto {{docs oss/python/langchain/middleware/built-in}} | Confirmado: 3 intentos con los reintentos del cliente apagados. Con el defecto del cliente encendido, las capas hicieron 9 intentos. El guest del servidor x86, 3 ejecuciones cada uno. | [3.2](#s-init-chat-model-and-model-profiles) |
| Desde `langgraph` 1.1.4, el límite de recursión por defecto es de 10,007 pasos {{docs oss/python/langgraph/graph-api}} | Confirmado para un `StateGraph`: el kit se detiene en 10007. `create_agent` pone su propio límite de 9999. Un agente Qwen3 4B hizo 121 llamadas a modelo sin detenerse, hasta que el script lo detuvo en 1200 s, en una ejecución en el guest del servidor x86. | [1.3](#s-one-create-agent-run) |
| El límite de recursión por defecto de Agent Server es `10011` {{docs langsmith/env-var-cloud}} | No visto. Bajo `langgraph dev`, un grafo en bucle se detuvo en 10007 pasos, en una ejecución en el guest del servidor x86. | [8.1](#s-agent-server-langgraph-dev-up-and-deploy) |
| Las conversaciones persisten entre sesiones por sí solas {{docs oss/python/releases/langchain-v1}} | Solo con un checkpointer que pases. El defecto de `create_agent` es ningún checkpointer, como dice la página de agents. | [1.3](#s-one-create-agent-run) |
| Con `durability="sync"`, LangGraph escribe cada checkpoint antes de que la ejecución continúe {{docs oss/python/langgraph/checkpointers}} | Se sostiene solo en el límite del paso. Sin key, un kill después del paso de herramienta repitió el cobro en 0 de 40 trials de agente. Un kill después de que la herramienta devolvió y antes de que sus escrituras se guardaron lo repitió en 24 de 40. Qwen3 4B, el guest del servidor x86. | [5.3](#s-durability-modes-and-a-crash-between-two-steps) |
| Con `durability="async"`, un crash tiene una pequeña chance de perder checkpoints {{docs oss/python/langgraph/checkpointers}} | Confirmado. Sin key, un kill después del paso de herramienta repitió el cobro en 38 de 40 trials de agente. Qwen3 4B, el guest del servidor x86. | [5.3](#s-durability-modes-and-a-crash-between-two-steps) |
| En una reanudación, el nodo que llamó a `interrupt()` corre de nuevo desde su primera línea {{docs oss/python/langgraph/interrupts}} | Confirmado en el kit: el código antes de `interrupt()` corrió dos veces. | [6.4](#s-interrupt-and-resume) |
| Un replay ejecuta los nodos de nuevo y no los lee de una caché {{docs oss/python/langgraph/use-time-travel}} | Confirmado en el kit: un replay desde el checkpoint antes de la herramienta ejecutó la herramienta de nuevo. | [6.6](#s-time-travel-replay-update-state-and-forks) |
| La salida estructurada viene del bucle principal, sin una llamada extra al modelo {{docs oss/python/releases/langchain-v1}} | Se sostiene en Claude, y falla en Ollama cuando el agente tiene herramientas. En Qwen3 4B con herramientas de lookup, `ToolStrategy` no devolvió objeto en 39 de 39 tareas, y `ProviderStrategy` lanzó error en 10 de 10. Una llamada de extracción extra funcionó en ambos proveedores. El Mac y la API de Anthropic. | [4.3](#s-structured-output-which-strategy-on-which-provider) |
| Un queue worker ejecuta hasta `N_JOBS_PER_WORKER` runs a la vez, y el defecto es 10 {{docs langsmith/agent-server-scale}} | No bajo `langgraph dev`, cuyo defecto es 1. 20 ejecuciones en background de 2 s tomaron 41.0 s con 1 ejecución a la vez, y 5.1 s con el setting en 10. Con Qwen3 4B en CPU, 10 ejecuciones de agente en background tomaron 47.1 s con 1 job y 44.4 s con 10, porque el modelo atendió una llamada a la vez. El guest del servidor x86, una ejecución cada uno. | [8.1](#s-agent-server-langgraph-dev-up-and-deploy) |
| La cola de tareas de Postgres de Agent Server ejecuta cada tarea exactamente una vez {{docs langsmith/deploy-standalone-server}} | Viene en la próxima edición. El servidor completo necesita una license key. Nuestras ejecuciones de solo la librería no mostraron ningún efecto secundario exactly-once: 80 de 150 trials escribieron dos veces, y 10 de ellos nunca recibieron kill. | [8.8](#s-limits-at-the-pin-and-what-comes-in-the-next-edition) |
| Agent Server se recupera de caídas cortas de Redis o Postgres en ambos tipos de deployment {{docs langsmith/cloud-platform-features}} | Viene en la próxima edición, por la misma razón. | [8.8](#s-limits-at-the-pin-and-what-comes-in-the-next-edition) |
| Una ejecución en un worker interrumpido se reanuda desde su último checkpoint {{docs langsmith/agent-server}} | Viene en la próxima edición, por la misma razón. | [8.8](#s-limits-at-the-pin-and-what-comes-in-the-next-edition) |
| Redis no guarda datos de usuarios ni de ejecuciones {{docs langsmith/agent-server}} | Viene en la próxima edición, por la misma razón. | [8.8](#s-limits-at-the-pin-and-what-comes-in-the-next-edition) |
| La página de producto de LangChain dice que LangChain corre sobre un runtime duradero con persistencia y checkpointing integrados {{site langchain.com/langchain}} | Integrado solo cuando pasas un checkpointer, como arriba. | [1.3](#s-one-create-agent-run) |

Cinco afirmaciones coinciden con nuestras ejecuciones tal como están escritas. Cuatro se sostienen solo bajo una condición que la página no declara: un checkpointer que pases, el punto del crash, o el proveedor. Cuatro no coincidieron en el pin. Son: conteo de reintentos, límite de recursión del servidor, defecto de jobs y regla de Python de la release policy. Cuatro necesitan el Agent Server completo, y [la sección 8.8](#s-limits-at-the-pin-and-what-comes-in-the-next-edition) los lista con las ejecuciones planeadas para la próxima edición.

Tres de estos resultados cambian cómo construyes. Cuenta los reintentos de tu propio paquete de proveedor. Haz que cada efecto secundario sea seguro de repetir. Prueba la salida estructurada en tu propio proveedor con herramientas vinculadas.

## Cuándo esta es la herramienta equivocada

LangChain encaja para un agente que llama herramientas en un bucle y necesita pausar, transmitir o reanudar. Cuesta algo de tiempo de Python en cada llamada a modelo, y espacio en disco.

**Medimos** ambos en el Mac. En una ejecución real de Qwen3 4B con tres llamadas a modelo, `create_agent` agregó 15.6 ms a una ejecución de 1.8 s. Son unos 5 ms por llamada, de 40 ejecuciones mezclados. Una instalación fresca de `langchain` con `langchain-openai` contenía 44 paquetes en 54,312 KiB. `openai` solo contenía 14 paquetes en 26,356 KiB. [La sección 3.1](#s-install-and-the-package-map) tiene los tiempos de instalación y de import.

Si tu programa llama a un modelo sin herramientas y sin estado, el SDK del proveedor solo hace el mismo trabajo con menos código.

```takeaways
- Nombra el paquete con cada versión que anotes, porque los cuatro proyectos numeran sus paquetes por separado.
- Pasa un checkpointer cuando necesites que una conversación sobreviva un turno.
- Haz que cada herramienta con efecto secundario sea segura de correr dos veces.
- Cuenta las capas de retry de tu modelo antes de fijar un timeout.
- Comprueba cada afirmación de la tabla en tu propio proveedor antes de depender de ella.
```

Sources: docs.langchain.com at docs commit 04d4d4a (oss/python/langgraph/overview, oss/python/releases/langchain-v1, oss/python/langchain/agents, oss/python/langchain/models, oss/python/langchain/middleware/built-in, oss/python/langgraph/graph-api, oss/python/langgraph/checkpointers, oss/python/langgraph/interrupts, oss/python/langgraph/use-time-travel, langsmith/env-var-cloud, langsmith/agent-server-scale, langsmith/deploy-standalone-server, langsmith/cloud-platform-features, langsmith/agent-server); capture/out/00-versions.txt, capture/out/05-agent-graph.txt, capture/out/07-structured-output.txt, capture/out/30-state-history-forks.txt, capture/out/32-interrupt-resume.txt, capture/out/38-recursion-limit.txt, capture/out/42-langsmith.txt; capture/lab/summary/crash-resume-mac.json, capture/lab/summary/retries-x86.json, capture/lab/summary/recursion-mac.json, capture/lab/summary/recursion-x86.json, capture/lab/summary/overhead-mac-real.json, capture/lab/summary/agent-server-x86.json, capture/lab/summary/agent-server-x86-real.json, capture/lab/summary/install-size-mac.json, capture/lab/T15-agent-server-x86/10-up-license-excerpt.txt, capture/lab/summary/crash-resume-x86.json, capture/lab/T02-crash-resume-x86/10-summary.txt, capture/lab/bench/summary-mac.json, capture/lab/bench/runs/structured.jsonl; libs/langchain_v1/langchain/agents/factory.py, libs/core/pyproject.toml, libs/langchain/langchain_classic/agents/agent.py at langchain==1.5.0; libs/prebuilt/langgraph/prebuilt/chat_agent_executor.py at langgraph 1.2.22; src/langsmith/utils.py at langsmith v0.14.17; the product page www.langchain.com/langchain, read 2026-11-14.