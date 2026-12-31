# Compromisos entre frameworks de agentes — Orquestación de grafos, roles y actores

> Cada framework vende la misma demo (un agente de investigación escribe un informe) y esconde el mismo bug (el esquema de estado choca con la capa de orquestación). Elige el framework cuyas abstracciones encajen con la forma de tu problema; todo lo demás es pegamento que acabas escribiendo dos veces.

**Tipo:** Aprender
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 11 · 09 (Function Calling), Fase 11 · 16 (LangGraph)
**Tiempo:** ~45 minutos

## El problema

Tienes una tarea que necesita más de una llamada al LLM. Puede ser un workflow de investigación (planificar, buscar, resumir, citar). Puede ser un pipeline de revisión de código (parsear el diff, criticar, parchear, validar). Puede ser un asistente multi-turno que reserva vuelos, escribe correos y registra informes de gastos. Eliges un framework.

Tres días después descubres que las abstracciones del framework tienen fugas. CrewAI te da roles, pero te pone obstáculos cuando el "investigador" necesita entregar un plan estructurado al "escritor". AutoGen te da chat entre agentes, pero no tiene estado de primera clase, así que tu checkpoint es un pickle de un registro de conversación. LangGraph te da un grafo de estado, pero te obliga a nombrar cada transición antes de saber lo que hará el agente. Agno te da una abstracción de agente único que se resiente cuando intentas hacer fan-out hacia tres workers concurrentes.

La solución no es "elegir el mejor framework". Es hacer coincidir la abstracción central del framework con la forma de tu problema. Esta lección traza ese mapa.

## El concepto

![Comparación de frameworks de agentes según su abstracción principal y el tipo de problema](../assets/framework-matrix.svg)

Cuatro frameworks dominan el panorama de 2026. Sus abstracciones centrales no son las mismas.

| Framework | Abstracción central | Mejor encaje | Peor encaje |
|-----------|------------------|----------|-----------|
| **LangGraph** | `StateGraph` — estado tipado, nodos, aristas condicionales, checkpointer. | Workflows con estado explícito e interrupciones para revisión humana; agentes en producción que necesitan depuración con time-travel. | Lluvia de ideas suelta y guiada por roles donde la topología es desconocida. |
| **CrewAI** | `Crew` — roles (goal, backstory), tasks, process (secuencial o jerárquico). | Workflows de role-playing o guiados por personas, con un plan lineal/jerárquico corto. | Cualquier cosa con estado más allá del historial de turnos de la crew; ramificación compleja. |
| **AutoGen** | Par `ConversableAgent` — dos o más agentes que hablan por turnos hasta cumplir una condición de salida. | *Diálogo* multiagente (profesor-alumno, proponente-crítico, actor-revisor) donde el razonamiento emerge del chat. | Workflows deterministas con un DAG conocido; cualquier cosa que necesite estado duradero entre reinicios. |
| **Agno** | `Agent` — un solo LLM + herramientas + memoria, combinables en equipos. | Agentes únicos de construcción rápida y equipos ligeros; buena multimodalidad y drivers de almacenamiento integrados. | Grafos profundos, con ramificación explícita y reducers personalizados. |

### Qué significa realmente "abstracción"

La abstracción central de un framework es lo que dibujas en la pizarra cuando presentas la arquitectura.

- **LangGraph** → dibujas un grafo. Los nodos son pasos, las aristas son transiciones, y el objeto de estado en cada punto está tipado. El modelo mental es una máquina de estados.
- **CrewAI** → dibujas un organigrama. Cada rol tiene una descripción de puesto y un manager enruta las tareas. El modelo mental es un pequeño equipo de especialistas.
- **AutoGen** → dibujas un DM de Slack. Dos agentes se envían mensajes; un tercero se une si necesitas un moderador. El modelo mental es el chat.
- **Agno** → dibujas una sola caja con herramientas colgando de ella. Pones cajas una junto a otra para tener un equipo. El modelo mental es "agente con baterías incluidas".

### La cuestión del estado

El estado es donde la mayoría de las decisiones de framework se vienen abajo en producción.

- **LangGraph.** Estado tipado (`TypedDict` o modelo Pydantic), reducers por campo, checkpointer de primera clase (SQLite/Postgres/Redis). Reanudación, interrupción y time-travel son gratis. *(Ver Phase 11 · 16.)*
- **CrewAI.** El estado fluye como cadenas entre tareas mediante el campo `context`, o estructurado a través de `output_pydantic`. No hay un almacén duradero por crew de serie; lo añades tú si la crew debe sobrevivir a un reinicio.
- **AutoGen.** El estado es el historial del chat y cualquier `context` definido por el usuario. Las transcripciones de conversación persisten; el estado arbitrario del workflow no, a menos que escribas adaptadores.
- **Agno.** Drivers de almacenamiento integrados (SQLite, Postgres, Mongo, Redis, DynamoDB) conectados a un `Agent` mediante `storage=` — las sesiones de conversación y las memorias de usuario persisten automáticamente. No es un checkpointer de grafo completo; es un almacén de sesiones.

### La cuestión de la ramificación

Todo agente no trivial se ramifica. Quién decide la rama importa.

- **LangGraph** — decides tú, mediante aristas condicionales. El enrutamiento es una función de Python con ramas nombradas. Las ramas son de primera clase en el grafo compilado; el checkpointer registra qué rama se tomó.
- **CrewAI** — el manager decide en modo jerárquico; en modo secuencial decides tú en tiempo de construcción. El enrutamiento queda implícito en la lista de tareas; no hay un "if" de primera clase más allá del prompt del manager.
- **AutoGen** — los agentes deciden mediante chat. La ramificación emerge de quién habla después. `GroupChatManager` selecciona el siguiente hablante; puedes escribir a mano un `speaker_selection_method`, pero por defecto es el LLM quien decide.
- **Agno** — el agente decide qué herramienta llamar a continuación. Los equipos tienen un modo coordinator/router/collaborator; la ramificación más allá de eso es responsabilidad del desarrollador.

### La cuestión de la observabilidad

- **LangGraph** — OpenTelemetry vía LangSmith o cualquier exporter de OTel. Cada transición de nodo es un span de traza; los checkpoints sirven además como trazas reproducibles. LangSmith es la opción de primera parte; Langfuse/Phoenix también tienen adaptadores.
- **CrewAI** — OpenTelemetry de primera clase desde finales de 2025; integraciones con Langfuse, Phoenix, Opik, AgentOps.
- **AutoGen** — integración con OpenTelemetry vía `autogen-core`; AgentOps y Opik tienen conectores. La granularidad del tracing es por mensaje de agente, no por nodo.
- **Agno** — flag `monitoring=True` integrado, más exporters de OpenTelemetry; integración estrecha con Langfuse para trazas de sesión.

### Coste y latencia

Los cuatro frameworks añaden sobrecoste por llamada (lógica del framework, validación, serialización). Orden aproximado de sobrecoste creciente: Agno ≈ LangGraph < CrewAI ≈ AutoGen. La diferencia está dominada por cuánto enrutamiento extra hace el framework mediante LLM. El manager jerárquico de CrewAI gasta tokens decidiendo quién va después; el `GroupChatManager` de AutoGen hace lo mismo. LangGraph solo gasta tokens donde escribes `llm.invoke`. El camino de agente único de Agno es ligero.

Cuando el coste por ejecución importa, prefiere el enrutamiento explícito (aristas de LangGraph, `speaker_selection_method` de AutoGen) al enrutamiento seleccionado por LLM.

### Interoperabilidad

- **LangGraph** ↔ herramientas, retrievers y LLMs de **LangChain**. Adaptador MCP de primera clase (herramientas importadas como servidores MCP).
- **CrewAI** ↔ las herramientas heredan de `BaseTool`; las herramientas de LangChain, las de LlamaIndex y las MCP se adaptan todas. Delegación entre crews vía `allow_delegation=True`.
- **AutoGen** → `FunctionTool` envuelve cualquier callable de Python; adaptador MCP disponible. Acoplamiento fuerte al ecosistema AG2 para patrones de agente a agente.
- **Agno** → decorador `@tool` o subclase de BaseTool; adaptador MCP; las herramientas pueden compartirse entre agentes y equipos.

## La habilidad

> Puedes explicar, en una sola frase, por qué un framework dado es el adecuado para un problema de agentes dado.

Checklist previa a la construcción:

1. **Dibuja la forma.** ¿Es un grafo (estado tipado, transiciones nombradas)? ¿Un juego de roles (especialistas que se pasan el trabajo)? ¿Un chat (agentes hablan hasta terminar)? ¿Un agente único con herramientas?
2. **Decide quién ramifica.** Ramificación decidida por el desarrollador → LangGraph. Decidida por el agente manager → CrewAI jerárquico. Emergente del chat → AutoGen. Decidida por la llamada a herramientas → Agno.
3. **Revisa el presupuesto de estado.** ¿Necesitas reanudar desde un checkpoint? ¿Time-travel? ¿Interrupciones humanas a mitad de ejecución? Si es así, LangGraph es la opción por defecto; las sesiones de Agno cubren el estado acotado a la conversación.
4. **Revisa el presupuesto de coste.** El enrutamiento seleccionado por LLM cuesta tokens extra por turno. Si el agente corre miles de veces al día, prefiere el enrutamiento explícito.
5. **Presupuesta el sobrecoste del framework.** Cada framework es otra dependencia. Si la tarea son dos llamadas al LLM y una herramienta, escribe 30 líneas de Python puro; ningún framework es más barato que no usar framework.

No recurras a un framework antes de poder dibujar el grafo, el organigrama, el chat o la caja del agente. No elijas uno que te obligue a pelear contra su modelo de estado para conseguir lo que realmente necesitas.

## La matriz de decisión

| Forma del problema | Framework preferido | Por qué |
|---------------|---------------------|-----|
| Workflow DAG con estado tipado, aprobaciones humanas, larga duración | LangGraph | Estado de primera clase, checkpointer, interrupciones, time-travel. |
| Pipeline de investigación / escritura con roles distintos | CrewAI (secuencial) o subgrafos de LangGraph | Un rol por tarea es barato de expresar en CrewAI; escala con LangGraph cuando la ramificación se complica. |
| Diálogo proponente-crítico o profesor-alumno | AutoGen | El chat de dos agentes es su forma nativa. |
| Agente único con herramientas, sesiones, memoria | Agno | Configuración más ligera, almacenamiento y memoria integrados. |
| Miles de fan-outs paralelos con reducers | LangGraph + `Send` | El único con una API de despacho paralelo de primera clase. |
| Prototipo rápido, sin compromiso con ningún framework | Python puro + SDK del proveedor | Ningún framework es el framework más rápido. |

```figure
l5-framework-fit
```

## Ejercicios

1. **Fácil.** Toma la misma tarea — "investigar la sede central de Anthropic, escribir un resumen de 200 palabras, citar fuentes" — e implémentala en LangGraph (cuatro nodos: plan, search, write, cite) y en CrewAI (tres roles: researcher, writer, editor). Informa del coste en tokens por ejecución y de las líneas de código.
2. **Media.** Construye la misma tarea en AutoGen (chat entre researcher y writer, con el editor uniéndose vía `GroupChat`) y en Agno (un único agente con `search_tools` y `write_tools`, más un almacén de sesiones). Clasifica las cuatro implementaciones según (a) coste por ejecución, (b) capacidad de reanudar tras un fallo, (c) capacidad de inyectar una aprobación humana antes del paso de escritura.
3. **Difícil.** Construye un script de árbol de decisión `pick_framework.py` que reciba una descripción breve del problema (JSON: `{has_typed_state, has_roles, has_dialogue, has_parallel_fanout, needs_resume}`) y devuelva una recomendación con una justificación de una sola frase. Verifícalo con seis casos que diseñes tú mismo.

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|-----------------|-----------------------|
| Orquestación | "Cómo se coordinan los agentes" | La capa que decide qué nodo/rol/agente se ejecuta a continuación. |
| Estado duradero | "Reanudar tras un reinicio" | Estado que sobrevive a la muerte del proceso, adjunto a un checkpoint o a un almacén de sesiones. |
| Enrutamiento seleccionado por LLM | "Deja que el modelo decida" | Un LLM planificador elige el siguiente paso en cada turno; flexible, pero paga tokens en cada decisión. |
| Enrutamiento explícito | "Lo decide el desarrollador" | Una función de Python o una arista estática elige el siguiente paso; barato y auditable. |
| Crew | "Un equipo de CrewAI" | Roles + tasks + process (secuencial o jerárquico) unidos en un único ejecutable. |
| GroupChat | "El chat multiagente de AutoGen" | Una conversación gestionada entre N agentes con un selector de hablante. |
| Team (Agno) | "Agno multiagente" | Modo route / coordinate / collaborate sobre un conjunto de agentes. |
| StateGraph | "El grafo de LangGraph" | Abstracción de estado tipado, nodo, arista condicional y checkpointer. |

## Lecturas adicionales

- [Documentación de LangGraph](https://langchain-ai.github.io/langgraph/) — StateGraph, checkpointers, interrupciones, time-travel.
- [Documentación de CrewAI](https://docs.crewai.com/) — Crews, Flows, Agents, Tasks, Processes.
- [Documentación de AutoGen](https://microsoft.github.io/autogen/) — ConversableAgent, GroupChat, teams, tools.
- [Documentación de Agno](https://docs.agno.com/) — Agent, Team, Workflow, storage, memory.
- [Anthropic — Building effective agents (dic. 2024)](https://www.anthropic.com/research/building-effective-agents) — biblioteca de patrones (prompt chaining, routing, paralelización, orchestrator-workers, evaluator-optimizer) agnóstica del framework.
- [Yao et al., "ReAct: Synergizing Reasoning and Acting" (ICLR 2023)](https://arxiv.org/abs/2210.03629) — el bucle que todo framework maquilla.
- [Wu et al., "AutoGen: Enabling Next-Gen LLM Applications via Multi-Agent Conversation" (2023)](https://arxiv.org/abs/2308.08155) — el artículo de diseño de AutoGen.
- [Park et al., "Generative Agents: Interactive Simulacra of Human Behavior" (UIST 2023)](https://arxiv.org/abs/2304.03442) — la base del role-play sobre la que se construyen las pilas de personas al estilo CrewAI.
- Phase 11 · 16 (LangGraph) — el framework contra el que esta lección hace benchmark.
- Phase 11 · 19 (Reflexion) — un patrón que mapea de forma limpia a LangGraph pero de forma torpe a CrewAI.
- Phase 11 · 22 (Observabilidad en producción) — cómo instrumentar el framework que elijas.