# Instalación y el mapa de paquetes

> Instala `langchain` 1.5.0 en Python 3.11 o posterior desde un lockfile, porque el stack son muchos paquetes con versiones separadas, y un release menor puede cambiar el comportamiento.

Copias `from langchain.chains import LLMChain` de una respuesta más vieja, y Python lanza `ModuleNotFoundError`. Instalas `langchain-community` para conseguir un loader, y luego lees que el paquete está sunset. Ejecutas el mismo `pip install` en Python 3.10 y en 3.12, y obtienes dos versiones distintas de `langchain`.

Al terminar esta sección puedes decir qué paquete contiene cada import e instalar el stack en el pin. También puedes decir por qué necesita un lockfile.

## El mapa de paquetes

**Distribución:** un paquete como lo nombra `pip`, como `langchain-core`. Su nombre de import tiene `_` en lugar de `-`, como `langchain_core`.

El stack se reparte entre estas distribuciones en el pin:

| Distribución | Versión | Import | Lo que contiene |
|---|---|---|---|
| `langchain` | 1.5.0 | `langchain` | `create_agent`, middleware, `init_chat_model`, `langchain.mcp` y paths de import cortos para mensajes y herramientas |
| `langchain-core` | 1.8.0 | `langchain_core` | mensajes y content blocks, `BaseChatModel`, herramientas, callbacks, documentos, retrievers, embeddings y los modelos fake |
| `langgraph` | 1.2.22 | `langgraph` | `StateGraph`, el bucle Pregel, `Command`, `Send`, `interrupt`, la API funcional y streaming |
| `langgraph-prebuilt` | 1.1.2 | `langgraph.prebuilt` | `ToolNode`, `ToolRuntime`, `InjectedState` y el deprecado `create_react_agent` |
| `langgraph-checkpoint` | 4.3.2 | `langgraph.checkpoint`, `langgraph.store` | la interfaz del saver, `InMemorySaver`, los serializers y `InMemoryStore` |
| `langgraph-checkpoint-sqlite` | 3.1.3 | `langgraph.checkpoint.sqlite` | `SqliteSaver` y `SqliteStore` |
| `langgraph-checkpoint-postgres` | 3.2.1 | `langgraph.checkpoint.postgres` | `PostgresSaver` y `PostgresStore` |
| `langsmith` | 0.14.17 | `langsmith` | el cliente de tracing, `traceable` y `evaluate` |
| `deepagents` | 0.7.38 | `deepagents` | `create_deep_agent`, sus backends y su middleware |
| `langchain-text-splitters` | 1.1.3 | `langchain_text_splitters` | los text splitters |
| `langchain-classic` | 1.0.8 | `langchain_classic` | el namespace 0.3: chains, agentes legacy, el módulo del prompt hub y las viejas clases de memoria |

Cada proveedor tiene su propio paquete, como `langchain-openai` 1.8.0, `langchain-anthropic` 1.7.10 y `langchain-ollama` 1.1.0. Viven en el mismo repositorio que `langchain`, pero cada uno se libera desde su propio tag. En el tag de `langchain` 1.5.0, el paquete de OpenAI en el árbol sigue siendo 1.7.4 {{code libs/partners/openai/pyproject.toml}}. Las versiones de `langchain-classic` 1.0.8 y `langchain-community` 0.4.2 vienen de PyPI, no de la captura de versiones.

`langgraph`, `langgraph-prebuilt`, `langgraph-checkpoint` y `langgraph-checkpoint-postgres` vinieron de un solo commit en el pin, con cuatro números de versión distintos. [La figura](#fig-3-1) muestra qué requiere cada paquete.

```figure
id: fig-3-1
kind: tree
title: qué requiere cada paquete en el pin
claim: Instalar deepagents arrastra langchain, dos paquetes de proveedor y langsmith, e instalar langchain arrastra langgraph, que necesita langchain-core.
caption: Lee cada flecha como requiere, con el rango que declara el paquete. Las cajas grises están fuera de LangChain. Las cajas discontinuas son extras opcionales. De las listas requires_dist en PyPI para cada versión, y capture/out/00-versions.txt.
```

## Qué se movió

Los imports viejos salieron de `langchain` en 1.0, y tres repositorios fueron archivados en 2026.

- **Chains y agentes legacy.** `LLMChain`, `AgentExecutor`, la API de indexing y el módulo del hub están en `langchain-classic`, bajo `langchain_classic` {{code libs/langchain/langchain_classic}}.
- **Integraciones de la comunidad.** `langchain-community` 0.4.2 es el último release, y su repositorio está archivado. Su README dice que el paquete está sunset {{issue langchain-community README}}. Todavía se instala, y todavía depende de `langchain-classic`.
- **El adaptador MCP.** `langchain-mcp-adapters` está archivado. El changelog dice que `langchain` 1.4.0 agregó `langchain.mcp` en su lugar {{docs oss/python/releases/changelog}}. En el pin, el extra `langchain[mcp]` lo instala. No instales ambos en un mismo entorno, porque el adaptador viejo requiere `mcp` por debajo de 2.
- **El repositorio del SDK de LangSmith.** `langsmith-sdk` está archivado, y el cliente Python ahora vive en `langsmith-python`. El nombre del paquete `langsmith` no cambió.

`create_react_agent` de `langgraph.prebuilt` todavía se importa, y avisa que se movió a `create_agent`. [La sección 1.3](#s-one-create-agent-run) muestra el agente que lo reemplaza.

## Python 3.11

**Piso de Python:** la versión de Python más antigua que un paquete declara en `requires-python`.

La documentación discrepa con los paquetes sobre el piso. La página de instalación muestra `pip install -U langchain` con un comentario de que necesita Python 3.10 o posterior {{docs oss/python/langchain/install}}. La entrada del changelog de `langchain` 1.5 dice que necesita Python 3.11 o posterior {{docs oss/python/releases/changelog}}. Los paquetes concuerdan con el changelog: `langchain` 1.5.0 y `langchain-core` 1.8.0 declaran Python 3.11 o posterior {{code libs/langchain_v1/pyproject.toml}}. `langgraph` 1.2.22 todavía declara 3.10.

El manual sigue los metadatos del paquete, que están por encima de ambas páginas. En Python 3.10, `pip install langchain` resuelve `langchain` 1.4.x, y nada te dice que obtuviste una línea más vieja. Usa Python 3.11 o posterior. El capture kit usa 3.13.

El mismo cambio rompe una regla de la página de release policy. Esa página dice que el piso de Python cambia solo en un release mayor {{docs oss/python/release-policy}}. `langchain` 1.5.0 es un release menor. El registro de este manual lista la discrepancia como conflicto D101.

## Un lockfile

Un release menor de un paquete puede cambiar lo que tu código ve. `langchain-core` 1.7.0 cambió los eventos de llamada a herramienta de un stream. Su entrada de changelog dice que fijes por debajo de 1.7 para conservar la forma vieja {{docs oss/python/releases/changelog}}. `langgraph` lanzó 1.2.20, 1.2.21 y 1.2.22 dentro de nueve días, según las fechas de release en PyPI.

Así que fija cada paquete del stack a una versión exacta. El capture kit fija 25 de ellos en `capture/requirements.txt`, y escribe lo que instaló:

```listing
title: las versiones que instaló el capture kit
source: capture/out/00-versions.txt
lang: text
note: Las catorce primeras líneas después de la versión de Python. Los pins transitivos están cortados.
---
python 3.13

langchain==1.5.0
langchain-core==1.8.0
langgraph==1.2.22
langgraph-checkpoint==4.3.2
langgraph-prebuilt==1.1.2
langgraph-checkpoint-sqlite==3.1.3
deepagents==0.7.38
langsmith==0.14.17
fastmcp==4.2.0
mcp==2.3.0
langchain-text-splitters==1.1.3
langchain-openai==1.8.0
langchain-anthropic==1.7.10
langchain-ollama==1.1.0
…
```

`deepagents` 0.7.38 requiere `langchain-anthropic` y `langchain-google-genai`. Su modelo por defecto deprecado es Claude {{code libs/deepagents/deepagents/graph.py}}. Instálalo solo cuando lo uses.

Para un agente con un modelo OpenAI, esta es la instalación en el pin:

```bash
python3.13 -m venv .venv
.venv/bin/pip install "langchain==1.5.0" "langchain-core==1.8.0" "langgraph==1.2.22" "langchain-openai==1.8.0"
.venv/bin/pip freeze > requirements.lock
```

Luego instala desde `requirements.lock` en todas las demás partes, para que cada máquina resuelva las mismas versiones.

## Tamaño de instalación y tiempo de import

**Medimos** dos instalaciones frescas en el Mac, con el mismo lockfile como constraints, antes de que ningún import escribiera bytecode. `openai` solo instaló 14 paquetes en 26,356 KiB. `langchain` con `langchain-openai` instaló 44 paquetes en 54,312 KiB.

**Medimos** el tiempo de import en el Mac, 10 ejecuciones de cada import en un proceso nuevo. [La figura](#fig-3-1b) muestra cada ejecución. Con bytecode ya escrito, `import openai` tomó 0.329 s en la mediana, y los imports para `create_agent` con `ChatOpenAI` tomaron 0.831 s. Sin bytecode, tomaron 1.064 s y 2.64 s. El Mac es una laptop compartida, así que lee estos como cotas superiores.

```figure
id: fig-3-1b
kind: chart
title: tiempo de import de cuatro imports, 10 runs cada uno
claim: Los imports para create_agent con ChatOpenAI toman unos 0.8 s en caliente y 2.6 s sin bytecode, unas dos veces y media el import openai solo.
caption: Cada punto es un run en un proceso Python nuevo en el Mac. Cada línea corta es la mediana de diez runs. El grupo de izquierda tenía bytecode en disco y el grupo de derecha no. De capture/lab/summary/import-times-mac.json.
```

Un import de 2.6 s importa en una función serverless o un CLI que arranca en cada llamada. Importa el stack una vez al inicio, y mantén el bytecode en la imagen.

```takeaways
- Usa Python 3.11 o posterior, porque langchain 1.5.0 no se instala en 3.10.
- Fija cada paquete del stack a una versión exacta en un lockfile.
- Importa chains y el hub desde langchain_classic solo mientras migras lejos de ellos.
- Instala langchain[mcp], y quita langchain-mcp-adapters del mismo entorno.
- Mantén el bytecode en tu imagen cuando el tiempo de arranque importe.
```

Sources: capture/out/00-versions.txt, capture/requirements.txt; capture/lab/summary/install-size-mac.json, capture/lab/summary/import-times-mac.json, capture/lab/T01-overhead-mac/07-install-size.txt, capture/lab/T01-overhead-mac/06-import-times.jsonl; docs.langchain.com at docs commit 04d4d4a (oss/python/langchain/install, oss/python/releases/changelog, oss/python/release-policy); libs/langchain_v1/pyproject.toml, libs/partners/openai/pyproject.toml, and libs/langchain/langchain_classic at langchain==1.5.0; libs/deepagents/deepagents/graph.py at deepagents==0.7.38; the PyPI JSON of each package and the archived READMEs of langchain-community, langchain-mcp-adapters, and langsmith-sdk, read 2026-11-14.