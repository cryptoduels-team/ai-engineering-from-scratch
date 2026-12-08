# Cómo leer este manual

> Este manual explica el stack de LangChain Python en un pin, y cada listing en él viene de una captura de un run real que puedes comprobar tú mismo.

## Para quién es este manual

Escribes Python y has llamado una API de modelo de chat. Has visto código de LangChain, quizá de los años 0.x, con chains, `AgentExecutor`, e imports de `langchain_community`. Hoy `pip install langchain` en Python 3.11 te da la versión 1.5.0, y la mayor parte de ese código ya no importa.

Este manual es para quien debe decidir si el stack 1.x le sirve, y luego construir sobre él. Empieza con esa decisión, medida en una suite de tareas con modelos locales y de Claude. Cada parte luego abre con una posición que apoyan nuestros runs, y la mayoría termina con un programa pequeño que la aplica.

Cuatro proyectos comparten el nombre LangChain: LangChain, LangGraph, LangSmith, y Deep Agents. Sus paquetes tienen sus propios números de versión. Así que este manual nombra el paquete con cada versión, como `langchain` 1.5.0 y `langchain-core` 1.8.0. [La sección 1.1](#s-langchain-langgraph-langsmith-and-deep-agents) dice qué hace cada proyecto.

## Lo que puedes hacer después de este manual

- Instala el stack desde un lockfile en Python 3.11 o posterior, y di de qué paquete viene cada import.
- Construye un agente con `create_agent`, y predice cada llamada de modelo, tool call, y checkpoint de un run.
- Elige una estrategia de structured output y un conjunto de middleware, y predice el orden en que corren sus hooks.
- Transmite un run en el modo que necesites, y mantén una conversación entre turnos y reinicios con un checkpointer.
- Pausa un run para aprobación humana, reanúdalo, y di qué código corre de nuevo en la reanudación.
- Cuenta los intentos de cada capa de retry, y vuelve seguro un side effect cuando un crash lo reproduce.
- Conecta herramientas MCP, un retriever, Deep Agents, y tracing de LangSmith, y encuentra la causa de un fallo desde su mensaje.
- Sirve un agente desde FastAPI con Postgres, aprobaciones, spans, y evals, y diménsionalo a partir del model server.

## Cómo se hizo este manual

Fijamos el stack en el release de `langchain` 1.5.0 del 2026-11-11 y comprobamos cada hecho de nuevo el 2026-11-14. Leímos el código fuente de cada paquete en su tag. Leímos la documentación en un commit de su repositorio, y ejecutamos lo que ambos dicen.

| Paquete | Versión | Commit |
|---|---|---|
| `langchain` | 1.5.0 | `c2f4036e` |
| `langchain-core` | 1.8.0 | `a4b4a7b9`, el mismo árbol `libs/core` que `c2f4036e` |
| `langgraph` | 1.2.22 | `08a20169` |
| `langgraph-checkpoint`, `langgraph-prebuilt` | 4.3.2, 1.1.2 | `08a20169` |
| `langgraph-checkpoint-sqlite` | 3.1.3 | `5bd231cb` |
| `deepagents` | 0.7.38 | `c858b364` |
| `langsmith` | 0.14.17 | `15dd2a78` |
| `langchain-openai`, `langchain-anthropic`, `langchain-ollama` | 1.8.0, 1.7.10, 1.1.0 | sus propios tags |

Las fuentes tienen un rango. Cuando dos discrepan, gana la de mayor rango, y la sección lo dice.

| Rango | Fuente | Lo que el manual toma de ella | Citada como |
|---|---|---|---|
| 1 | El código fuente en los tags de arriba | cada clase, parámetro, default, y texto de error | `code` |
| 2 | La documentación en docs.langchain.com, construida desde el commit `04d4d4a` de su repositorio, licencia MIT | el comportamiento documentado, con nuestras palabras | `docs` |
| 3 | El changelog y las release notes de cada paquete | cuándo llegó un cambio, y en qué paquete | `docs` para la página del changelog, `code` para un release |
| 4 | El kit de captura en `capture/` | cada listing | el nombre del archivo |
| 5 | Las grabaciones del lab en `capture/lab/` | cada número medido | el nombre del archivo |

Los issues y pull requests de GitHub son evidencia de un comportamiento en el pin, y el texto nombra cada uno por su número. Las páginas de producto en www.langchain.com no tienen licencia abierta. La sección 1.1 dice sus afirmaciones con nuestras palabras y pone cada una junto a nuestro resultado.

El sitio de documentación sirve su rama main, y ningún tag de docs coincide con un release de paquete. Una página puede describir un comportamiento más nuevo o más viejo que el pin. Cuando una página y el código discrepan, gana el código, y la sección muestra ambos.

## El kit de captura y el lab

**Kit de captura:** el programa en `capture/` que maneja el stack en un proceso Python y escribe lo que ve en `capture/out/`. Cubre LangChain, LangGraph, Deep Agents, `langchain.mcp`, y el SDK de LangSmith.

El kit no usa un modelo de chat falso. Cuando un escenario necesita un modelo, llama a Qwen3 4B Instruct, `qwen3:4b-instruct-2507-q4_K_M`, por `ChatOllama`. Los ajustes son temperature 0, seed 42, `num_ctx` 16384, y `num_predict` 512. Grabamos esas capturas en el guest de servidor x86, en CPU, el 2026-11-14. Cada archivo nombra su modelo, sus ajustes, la máquina, y la fecha.

Las otras capturas no llaman a ningún modelo, como las versiones, los mensajes, la estructura del graph, y el store. Corren offline sin claves, y dan los mismos bytes en cada run. El kit enmascara valores que cambian en cada run, como los message ids y los tiempos en cada respuesta. Un modelo real responde con sus propias palabras. Así que un listing muestra lo que el modelo hizo en nuestro run, incluso donde el prompt pedía más.

**Grabación del lab:** un run contra un modelo real o una base de datos real en una de nuestras máquinas. Se guarda como archivos crudos en `capture/lab/`. `capture/run.py` calcula un resumen de cada set de datos en `capture/lab/summary/`, y cada gráfico lee un resumen.

Grabamos en dos máquinas. La Mac es una Apple M1 Max con 10 cores y 64 GiB, con Ollama y PostgreSQL 14. El guest de servidor x86 tiene 32 vCPU y 48 GiB, con PostgreSQL 16, Redis 7, y Ollama 0.31.1 en CPU. Las dos máquinas difieren, así que este manual nunca pone un número de una junto a un número de la otra.

La Mac es una laptop compartida, y otro trabajo corría en ella durante cada run cronometrado. Lee cada tiempo de la Mac como un límite superior para esa máquina. Los modelos locales del lab fueron Qwen3 0.6B, 1.7B, 4B, 8B, 14B, y 30B-A3B, y gpt-oss 20B, en Ollama, con `nomic-embed-text` para embeddings. El kit de captura usó Qwen3 4B Instruct en el guest de servidor x86. Igual que el drill de fallos de [la sección 8.7](#s-a-failure-drill) y la matriz de crashes de [la sección 5.3](#s-durability-modes-and-a-crash-between-two-steps). Igual que los runs del lab T05, T07, T08, T11, T17, T18, y T19.

**Bench de la suite de tareas:** las 99 tareas de [la sección 1.2](#s-do-you-need-langchain), cada una comprobada por el estado que dejan sus herramientas. Claude Haiku 5.5 (`claude-haiku-5-5`) y Claude Sonnet 5.5 (`claude-sonnet-5-5`) corrieron por la API de Anthropic desde la Mac. El presupuesto tenía un tope, y cada llamada está en un ledger de costos. [El método del bench](#s-ref-the-bench-method) da las tareas, los ajustes, y las filas que no se usan.

Claude Haiku 5.5 también corrió los 20 evals del servicio de producción en [la sección 9.6](#s-evals-that-check-state). Cada llamada está en el mismo tipo de ledger. También corrió 60 ataques sobre las reglas de archivo de [la sección 8.4](#s-security-deserialization-store-isolation-approvals-and-mcp-subprocesses), por $0.021. La matriz de reglas de esa sección no tiene modelo. Un caller con script maneja la capa de permisos, y la sección lo dice. Todo otro tiempo de modelo en este manual es el tiempo de un modelo local.

## Convenciones

- Una cita como `{{docs oss/python/langchain/models}}` se queda en el fuente de una sección y no renderiza nada. La vista del lector no muestra rutas de archivo.
- Cada fuente se dice con nuestras palabras. Las comillas guardan solo cadenas literales, como salida y texto de error.
- Una cita con la clave `docs` nombra la ruta de página en docs.langchain.com, leída en el commit de docs `04d4d4a`.
- Un listing se recorta de un archivo de captura. `…` en su propia línea marca líneas que recortamos, y la nota bajo el título dice cuáles.
- `<uuid-1>`, `<hex-1>`, y `<time>` en un listing son máscaras. El mismo token significa el mismo valor dentro de un archivo.
- Un párrafo que empieza con **Medimos** nombra la máquina y el número de runs. Sus números vienen de un archivo de resumen.
- Un run es una llamada de `invoke` o `stream`. Un step es un superstep del loop de LangGraph. Un turno es un mensaje humano y todo hasta la respuesta.

## Una primera ejecución, offline

Necesitas Python 3.13 para el kit, porque las capturas se hicieron con él. El stack mismo necesita Python 3.11 o posterior. Desde el directorio del manual, crea el entorno virtual y corre la comprobación:

```bash
python3.13 -m venv capture/.venv
capture/.venv/bin/pip install -r capture/requirements.txt
python3 capture/run.py --check
```

La comprobación ejecuta los 19 escenarios sin modelo de nuevo en una carpeta temporal y compara cada archivo con `capture/out/`. Comprueba que cada uno de los 36 archivos grabados nombre su modelo. También comprueba la estructura en la que el manual se apoya, como los tipos de mensaje y los nombres de herramienta. Luego reconstruye los resúmenes del lab desde las grabaciones crudas y los compara también. No llama a un modelo, así que imprime una línea `skipped:` por los escenarios grabados. `python3 capture/run.py --check --live` los graba de nuevo cuando Ollama corre en tu máquina.

Este es el escenario detrás de [la sección 1.3](#s-one-create-agent-run). Construye un agente con una herramienta y un system prompt, y hace una pregunta:

```listing
title: el agente de la primera ejecución
source: capture/s_start.py
lang: python
note: La función de escenario del kit. llm(), la herramienta add, y ASK vienen de capture/common.py.
---
def agent_run(cap):
    m = llm()
    agent = create_agent(m, tools=[add], system_prompt="You add numbers.")
    out = agent.invoke(ASK)
```

`llm()` construye `ChatOllama` sobre Qwen3 4B con los ajustes de arriba. El modelo llamó a `add` con 2 y 3 y luego dijo la suma. El run terminó con cuatro mensajes:

```listing
title: los mensajes al final de la primera ejecución
source: capture/out/06-agent-run.txt
lang: json
note: Cada mensaje se recorta a su tipo y contenido. Los ids y el tool call están recortados.
---
    "type": "HumanMessage",
    "content": "What is 2 + 3?",
…
    "type": "AIMessage",
    "content": "",
…
    "type": "ToolMessage",
    "content": "5",
…
    "type": "AIMessage",
    "content": "2 + 3 = 5.",
```

Para usar otro modelo, pasa un string de modelo como `"openai:gpt-4.1"` en lugar de `m`, e instala el paquete del provider. [La sección 3.2](#s-init-chat-model-and-model-profiles) muestra cómo resuelve el string.

## Cómo se ordenan las partes

La parte 1 es la decisión. Pone cada proyecto y sus afirmaciones junto a nuestros resultados. Compara harnesses en la suite de tareas, y sigue un run de agente hasta el último checkpoint. La parte 2 entra en el runtime: supersteps, channels, la ruta de escritura del checkpoint, interrupts, streams, y el crecimiento del checkpoint. Usa trazas de runs reales. La parte 3 instala el stack y explica el modelo, los mensajes, las herramientas, y el prompt.

La parte 4 es el agente que `create_agent` construye: su graph, structured output en cada provider, muchas herramientas, y middleware. La parte 5 es state, memory, y durability: streams, checkpointers, crashes, stores, threads largos, y serialization. La parte 6 es el control flow de LangGraph: state y reducers, `Send` y `Command`, la functional API. Cubre interrupts, aprobaciones, time travel, subgraphs, y error handlers.

La parte 7 conecta retrieval, MCP, Deep Agents, y LangSmith. La parte 8 opera y depura: Agent Server, Agent Chat UI, costo, seguridad, y migración desde 0.x. También cubre síntomas, un drill de fallos, y los límites en el pin. La parte 9 construye un servicio de producción end to end, con FastAPI, Postgres, aprobaciones, spans de OpenTelemetry, faultes, evals, y varios workers. Ejecuta ese servicio con Qwen3 4B, Qwen3 14B, y Claude Haiku 5.5. La tabla de abajo lista cada parte:

```parts
```

Cada sección termina con una lista corta de acciones. Léelas primero cuando necesites una respuesta hoy. Lee el resto cuando quieras el motivo.

Cuatro lecciones van más a fondo sobre las ideas que este manual aplica. [La lección de máquinas de estado de LangGraph](phases/11-llm-engineering/16-langgraph-state-machines) y [la lección de graphs con estado](phases/14-agent-engineering/13-langgraph-stateful-graphs) construyen graphs desde primeros principios. [La lección de tradeoffs de frameworks de agentes](phases/11-llm-engineering/17-agent-framework-tradeoffs) compara frameworks. [La lección de ejecución durable](phases/15-autonomous-systems/12-durable-execution) explica checkpoints y replay. Este manual se queda con LangChain.

## El color en las figuras

Cada tono mantiene un significado en todas las figuras:

```palette
```

[La figura](#fig-0-1) enseña los estilos de flecha con intercambios de nuestras capturas. Una flecha sólida es una llamada, y una flecha discontinua del mismo tono es su respuesta. Los otros seis estilos marcan cada uno un tipo de evento, y el color de la flecha coincide con la tabla de arriba.

```figure
id: fig-0-1
kind: sequence
title: cómo leer una figura de secuencia en este manual
claim: Cada estilo de flecha marca un tipo de intercambio, y cada etiqueta es un nombre, mensaje, o conteo real del kit de captura.
caption: Lee cada fila numerada desde la cola de la flecha hasta su cabeza. La nota bajo cada etiqueta nombra el estilo. Las filas provienen de capture/out/06-agent-run.txt, capture/out/03-tools.txt, capture/out/04-tool-errors.txt, capture/out/30-state-history-forks.txt, y capture/out/42-langsmith.txt.
```

Sources: manual.json; capture/README.md, capture/run.py, capture/s_start.py, capture/common.py, capture/out/06-agent-run.txt, capture/out/03-tools.txt, capture/out/04-tool-errors.txt, capture/out/30-state-history-forks.txt, capture/out/42-langsmith.txt; capture/lab/, capture/lab/bench/summary-mac.json, capture/lab/bench/runs/cost-ledger.jsonl, capture/lab/prodapp-mac/runs/cost-ledger.jsonl; docs.langchain.com at docs commit 04d4d4a.