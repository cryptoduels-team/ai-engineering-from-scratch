# El modelo de primitivas multiagente

> Cuatro primitivas y nada más — el agente, el handoff, el estado compartido y el orquestador — abarcan un espacio de diseño de cuatro dimensiones, y los principales frameworks multiagente que se lanzan en 2026 (AutoGen, LangGraph, CrewAI, OpenAI Agents SDK, Microsoft Agent Framework) son puntos en él. Esta lección los construye desde cero, ejecuta un sistema de juguete sobre las cuatro y luego mapea cada framework principal sobre los mismos ejes, de modo que puedas leer cualquier lanzamiento nuevo en un párrafo.

**Tipo:** Aprender
**Lenguajes:** Python (stdlib), TypeScript
**Prerrequisitos:** Fase 14 (Agent Engineering), Fase 16 · 01 (Why Multi-Agent)
**Tiempo:** ~60 minutos

## Problema

Cada seis meses se lanza un nuevo framework multiagente. AutoGen en 2023. CrewAI en 2024. LangGraph y OpenAI Swarm en 2024. Google ADK en abril de 2025. Microsoft Agent Framework RC en febrero de 2026. Cada nota de prensa afirma ser "la abstracción correcta".

Si intentas aprenderlos de uno en uno, te agotarás. Las API se ven distintas. Las documentaciones discrepan sobre qué es un "agente". Un framework llama "blackboard" a su memoria compartida, otro la llama "message pool" y un tercero la llama "StateGraph". Empiezas a sospechar que el campo solo está dando vueltas.

No es así. Bajo el marketing, las cuatro primitivas son estables. Aprendelas una vez y lee cada framework nuevo en un párrafo.

## Concepto

### Las cuatro primitivas

1. **Agente** — un system prompt más una lista de herramientas. Sin estado; cada ejecución parte de su system prompt y del historial de mensajes actual.
2. **Handoff** — una transferencia estructurada de control de un agente a otro. Mecánicamente, una llamada a herramienta que devuelve un nuevo agente o una arista de grafo que sigue una condición.
3. **Estado compartido** — cualquier estructura de datos que más de un agente puede leer (y a veces escribir). Pool de mensajes, blackboard, almacén clave-valor, memoria vectorial.
4. **Orquestador** — quien decide quién habla a continuación. Opciones: un grafo explícito (determinista), un selector de orador basado en LLM (soft), la llamada de handoff del último orador (OpenAI Swarm) o un planificador sobre una cola (arquitectura de enjambre).

Ese es todo el espacio de diseño. Cada framework elige valores por defecto para cada eje; el resto es sintaxis superficial.

### Cómo se mapea cada framework de 2026 en él

| Framework | Agente | Handoff | Estado compartido | Orquestador |
|-----------|-------|---------|--------------|--------------|
| OpenAI Swarm / Agents SDK | `Agent(instructions, tools)` | una herramienta devuelve el Agente | problema del llamador | la siguiente llamada de handoff del LLM |
| AutoGen v0.4 / AG2 | `ConversableAgent` | selector de orador en GroupChat | pool de mensajes | función selectora (LLM o round-robin) |
| CrewAI | `Agent(role, goal, backstory)` | `Process.Sequential / Hierarchical` | salidas de Task encadenadas | LLM manager u orden estático |
| LangGraph | función de nodo | arista de grafo + condición | `StateGraph` reducer | el grafo, determinista |
| Microsoft Agent Framework | agente + patrones de orquestación | específico del patrón | thread / contexto | específico del patrón |
| Google ADK | agente + tarjeta A2A | tarea A2A | artefactos A2A | el host decide |

Las diferencias superficiales parecen enormes. Por debajo: los mismos cuatro controles.

### Por qué importa

Una vez que ves las primitivas, comparar frameworks se convierte en una lista de verificación breve:

- ¿Confía el orquestador en el LLM para el enrutamiento (Swarm) o fija el enrutamiento en el código (LangGraph)?
- ¿Es el estado compartido de historial completo (GroupChat) o proyectado (reducer de StateGraph)?
- ¿Pueden los agentes modificar los prompts de los demás (manager de CrewAI) o solo hacer handoff (Swarm)?

Esas tres preguntas responden el 80% de qué framework encaja con un problema dado. Dejas de buscar "el mejor framework multiagente" y empiezas a diseñar en torno al eje que de verdad te importa.

### La idea clave: sin estado

Todas las primitivas salvo el estado compartido son sin estado. El Agente es una función de (prompt, herramientas). El Handoff es una llamada a función. El Orquestador es un planificador. **Lo único con estado en el sistema es el estado compartido.** Ahí viven todos los bugs interesantes: envenenamiento de memoria (Lección 15), orden de los mensajes, versionado, contención de escritura.

Los frameworks que ocultan el estado compartido (Swarm) empujan el problema al llamador. Los que lo centralizan (checkpoint de LangGraph, pool de AutoGen) lo hacen inspeccionable, pero trasladan el coste de coordinación a la implementación del estado compartido.

### Anatomía de cada primitiva

#### Agente

```
Agent = (system_prompt, tools, model, optional_name)
```

Sin memoria. Sin estado. Dos agentes con el mismo system prompt y las mismas herramientas son intercambiables. Todo lo que parece estado por agente está en realidad en el estado compartido o en el protocolo de handoff.

#### Handoff

```
Handoff = (from_agent, to_agent, reason, payload)
```

Tres implementaciones dominan:

- **Retorno de función** — la herramienta devuelve el siguiente agente. Este es el patrón de OpenAI Swarm. Los agentes llevan el enrutamiento en sus esquemas de herramientas.
- **Arista de grafo** — LangGraph. Las aristas son declarativas. El LLM produce un valor; una condición selecciona el siguiente nodo.
- **Selección de orador** — AutoGen GroupChat. Una función selectora (a veces, ella misma una llamada a un LLM) lee el pool y elige quién habla a continuación.

#### Estado compartido

```
SharedState = { messages: [], artifacts: {}, context: {} }
```

Como mínimo, una lista de mensajes. A menudo más: artefactos estructurados (salidas de Task de CrewAI), contexto tipado (reducers de LangGraph), memoria externa (MCP, base de datos vectorial).

Dos topologías: **pool completo** (cada agente ve todos los mensajes) y **proyectado** (los agentes ven una vista acotada por rol). Los pools completos son simples y escalan mal. Los pools proyectados escalan pero exigen diseñar el esquema por adelantado.

#### Orquestador

```
Orchestrator = ({state, last_speaker}) -> next_agent
```

Cuatro variantes:

- **Estático** — el grafo queda fijo en tiempo de construcción (LangGraph determinista, CrewAI Sequential).
- **Seleccionado por LLM** — un LLM lee el pool y elige al siguiente orador (AutoGen, CrewAI Hierarchical).
- **Dirigido por handoff** — el agente actual decide llamando a una herramienta de handoff (Swarm).
- **Dirigido por cola** — los workers toman trabajo de una cola compartida; sin orador siguiente explícito (arquitecturas de enjambre, Matrix).

### Qué cambia entre frameworks

Una vez fijadas las primitivas, las decisiones de diseño restantes son:

- **Estrategia de memoria** — checkpointing efímero vs duradero (checkpointer de LangGraph).
- **Límite de seguridad** — quién puede aprobar un traspaso con intervención humana.
- **Contabilidad de costes** — presupuestos de tokens por agente.
- **Observabilidad** — trazado de handoffs, persistencia del estado para replay.

Todos son implementables sobre las primitivas. Ninguno es una primitiva nueva.

```figure
a5-primitive-radar
```

## Constrúyelo

`code/main.py` implementa las cuatro primitivas en ~150 líneas de Python de stdlib. Sin LLM real — cada agente es una política programada para que el foco permanezca en la estructura de coordinación.

El archivo exporta:

- `Agent` — un dataclass con nombre, system prompt, herramientas y función de política.
- `Handoff` — una función que devuelve un nuevo agente.
- `SharedState` — un pool de mensajes seguro para hilos.
- `Orchestrator` — tres variantes: `StaticOrchestrator`, `HandoffOrchestrator`, `LLMSelectorOrchestrator` (simulado).

La demo ejecuta el mismo pipeline de tres agentes (investigar → escribir → revisar) a través de los tres tipos de orquestador e imprime el pool de mensajes al final. Puedes ver que las salidas difieren solo en *quién elige a continuación*; los agentes y el estado compartido son idénticos entre ejecuciones.

Ejecútalo:

```
python3 code/main.py
npx tsx code/main.ts
```

Salida esperada: tres ejecuciones del orquestador, una por patrón. Cada una imprime el pool de mensajes final. La ejecución dirigida por handoff alcanza a menos agentes si el investigador decide que ya terminó — ese es el compromiso del enrutamiento por LLM en miniatura.

## Úsalo

`outputs/skill-primitive-mapper.md` es una skill que lee cualquier base de código multiagente o documentación de un framework y devuelve el mapeo de las cuatro primitivas. Ejecútala sobre la nueva versión de un framework para obtener una comprensión en un párrafo antes de leer la documentación a fondo.

## Ponlo en producción

Antes de adoptar un framework nuevo, escribe su mapeo de primitivas. Si no puedes, la documentación está incompleta o el framework está inventando una quinta primitiva (raro — busca una variante de estado compartido que no hayas visto).

Fija el mapeo en tu documento de arquitectura. Cuando se incorpore alguien nuevo al equipo, envíale el mapeo antes que la documentación de la API. Cuando cambien las versiones del framework, haz un diff del mapeo, no del changelog.

## Ejercicios

1. Ejecuta `code/main.py` tres veces con diferentes políticas de agente. Observa cómo la elección del orquestador cambia qué agentes se ejecutan.
2. Implementa un cuarto tipo de orquestador: uno dirigido por cola donde los agentes consultan el estado compartido en busca de trabajo. ¿Qué interbloqueo puede ocurrir y cómo lo detectas?
3. Toma el quickstart de LangGraph (https://docs.langchain.com/oss/python/langgraph/workflows-agents) y reescríbelo en términos de las cuatro primitivas. ¿Qué abstracciones de LangGraph se mapean 1:1 y cuáles son envoltorios de conveniencia?
4. Lee el cookbook de OpenAI Swarm (https://developers.openai.com/cookbook/examples/orchestrating_agents). Identifica cuál de las cuatro primitivas hace Swarm más ergonómica y cuál empuja hacia el llamador.
5. Encuentra un framework en esta tabla que oculte por completo el estado compartido. Explica qué se rompe cuando los agentes necesitan coordinarse a través de handoffs sin releer el historial.

## Términos clave

| Término | Lo que dice la gente | Qué significa en realidad |
|------|----------------|------------------------|
| Agente | "Un LLM con herramientas" | Una tripleta `(system_prompt, tools, model)`. Sin estado. |
| Handoff | "Transferencia de control" | Una llamada estructurada que nombra al siguiente agente y un payload opcional. Tres implementaciones: retorno de función, arista de grafo, selección de orador. |
| Estado compartido | "Memoria" / "contexto" | La única parte con estado de un sistema multiagente. Pool de mensajes o blackboard. |
| Orquestador | "Coordinador" | Quien decide quién se ejecuta a continuación. Grafo estático, selector LLM, dirigido por handoff o dirigido por cola. |
| Primitiva | "Abstracción" | Uno de los cuatro ejes que todo framework parametriza. No es una característica de un framework. |
| Pool de mensajes | "Historial de chat compartido" | Estado compartido de historial completo. Fácil de razonar, escala mal. |
| Estado proyectado | "Vista acotada" | Vista específica por rol sobre el estado compartido. Escala, requiere diseño de esquema. |
| Selección de orador | "Quién habla a continuación" | Patrón de orquestador donde una función (a menudo un LLM) elige al siguiente agente de un grupo. |

## Lecturas adicionales

- [OpenAI cookbook: Orchestrating Agents — Routines and Handoffs](https://developers.openai.com/cookbook/examples/orchestrating_agents) — la articulación más clara de la orquestación dirigida por handoff
- [AutoGen stable docs](https://microsoft.github.io/autogen/stable/) — GroupChat + selección de orador es la referencia para la orquestación seleccionada por LLM
- [LangGraph workflows and agents](https://docs.langchain.com/oss/python/langgraph/workflows-agents) — orquestación por aristas de grafo y estado compartido basado en reducers
- [CrewAI introduction](https://docs.crewai.com/en/introduction) — agentes rol-meta-trasfondo, procesos Sequential / Hierarchical
- [AG2 (community AutoGen continuation)](https://github.com/ag2ai/ag2) — la línea AutoGen v0.2 activa tras el paso de v0.4 a mantenimiento por parte de Microsoft