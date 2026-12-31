# Equipos de agentes basados en roles — Roles, Tasks, Processes

> Cuatro primitivas: Agent, Task, Crew, Process. Dos formas de primer nivel: Crews (colaboración autónoma basada en roles) y Flows (dirigidos por eventos, deterministas). CrewAI es la implementación de referencia en 2026, y su documentación es tajante: "para cualquier aplicación lista para producción, empieza con un Flow".

**Tipo:** Aprender + Construir
**Lenguajes:** Python (con numpy)
**Prerrequisitos:** Fase 14 · 12 (Patrones de flujo de trabajo), Fase 14 · 14 (Modelo de actores)
**Tiempo:** ~75 minutos

## Objetivos de aprendizaje

- Nombrar las cuatro primitivas de CrewAI (Agent, Task, Crew, Process) y qué posee cada una.
- Distinguir los procesos Sequential, Hierarchical y Consensus (planificado); elegir uno por cada carga de trabajo.
- Distinguir Crews (autonomía basada en roles) de Flows (dirigidos por eventos, deterministas) y explicar la recomendación de producción de la documentación.
- Conectar herramientas con el decorador `@tool` y la subclase `BaseTool`; razonar sobre salidas estructuradas frente a texto libre.
- Nombrar los cuatro tipos de memoria de CrewAI y cuándo compensa cada uno.
- Implementar un Crew de tres agentes (investigador, redactor, editor) en Python puro que produzca un brief.
- Detectar los cuatro modos de fallo de CrewAI: prompt-bloat, impuesto de tokens del manager-LLM, handoffs frágiles y Crew-as-prod.

## El problema

Los equipos que adoptan frameworks multiagente chocan contra la misma pared. La "colaboración autónoma" suena muy bien en una demo. Luego un cliente reporta un bug y necesitas replay determinista. O finanzas pregunta cuánto cuesta por ejecución un Crew enrutado por LLM. O quien está de guardia necesita saber qué agente se quedó atascado a las 3 AM.

Los Crews de formato libre enrutados por LLM no responden ninguna de esas preguntas de forma limpia. Los DAGs puros responden todas, pero pierden la forma exploratoria que un agente de brainstorming necesita.

La división de CrewAI es honesta con el trade-off. Crews para trabajo colaborativo, basado en roles y exploratorio. Flows para producción dirigida por eventos, controlada por código y auditable. Mismo framework, dos formas, elige según la superficie.

## El concepto

### Cuatro primitivas

La superficie de CrewAI es pequeña. Memoriza esto y el resto es configuración.

- **Agent.** `role + goal + backstory + tools + (optional) llm`. El backstory es un elemento estructural: moldea el tono, el criterio, cuándo se detiene el agente. Las herramientas son funciones que el agente puede llamar (más abajo).
- **Task.** `description + expected_output + agent + (optional) context + (optional) output_pydantic`. Una unidad de trabajo reutilizable. `expected_output` es el contrato. `context` lista las tareas previas cuyas salidas se pasan como entrada. `output_pydantic` fuerza una forma estructurada.
- **Crew.** Contenedor. Posee la lista de `agents`, la lista de `tasks`, el `process` y los ajustes opcionales `memory` + `verbose` + `manager_llm`.
- **Process.** Estrategia de ejecución. Sequential, Hierarchical, Consensus (planificado). Elige la forma de la ejecución.

Los Agents no se ven entre sí directamente. Los Tasks referencian agentes. El Crew secuencia las tareas. El Process decide quién elige la siguiente tarea. Ese es el modelo mental completo.

> **Validado contra** CrewAI 0.86 (2026-05). Las versiones más nuevas pueden renombrar o fusionar tipos de proceso; consulta la [documentación de CrewAI Processes](https://docs.crewai.com/concepts/processes) antes de confiar en una forma específica.

### Sequential vs Hierarchical vs Consensus

- **Sequential.** Las tareas se ejecutan en orden de declaración. La salida de la tarea N queda disponible como `context` para la tarea N+1. El costo más bajo. Lo más predecible. Úsalo cuando el orden está fijo.
- **Hierarchical.** Un Agent manager (una llamada LLM separada) enruta entre especialistas. CrewAI instancia el manager desde tu configuración `manager_llm` o de una por defecto. El manager elige la siguiente tarea en cada ronda y puede rechazar o reenrutar. Úsalo cuando tienes cuatro o más especialistas y el orden depende de verdad de la salida previa.
- **Consensus.** Planificado, no implementado actualmente en la API pública. La documentación reserva el nombre para un futuro proceso basado en votación. No dependas de él hoy.

Hierarchical añade una llamada LLM por ronda (el manager) encima de cada llamada a especialista. El costo en tokens puede triplicarse en una ejecución de cinco pasos. Págalo solo cuando necesitas el enrutamiento.

### Crews vs Flows

Este es el encuadre con el que la documentación abre en 2026.

- **Crew.** Autonomía guiada por el LLM. El framework elige la forma en tiempo de ejecución. Bueno para: investigación, generación de ideas, primeros borradores, cualquier caso donde el camino forma parte de la respuesta. Permite crear prototipos a bajo costo, pero resulta difícil reproducir la ejecución y hacer pruebas.
- **Flow.** Grafo dirigido por eventos que tú controlas. `@start` marca la entrada. `@listen(topic)` marca un paso que se dispara cuando otro paso emite ese topic. Cada paso es Python puro (puede llamar a un Crew internamente). Es útil en producción porque es determinista y fácil de observar y probar.

La recomendación de producción de la documentación en 2026: empezar con un Flow. Integra Crews como llamadas `Crew.kickoff()` desde dentro de los pasos del Flow cuando la autonomía justifica su costo. El Flow te da la pista de auditoría; el Crew te da la exploración. Compón, no elijas.

### Integración de herramientas

Tres maneras de dar una herramienta a un Agent. Elige la más simple que encaje.

1. **Decorador `@tool`.** Las funciones puras se convierten en herramientas. La firma es el schema; el docstring es la descripción que ve el LLM. Ideal para helpers puntuales.

   ```python
   from crewai.tools import tool

   @tool("Search the web")
   def search(query: str) -> str:
       """Return top results for the query."""
       return run_search(query)
   ```

2. **Subclase `BaseTool`.** Herramienta basada en clase con schema de argumentos explícito, soporte async y reintentos. Úsala cuando la herramienta tiene estado (un cliente, una caché) o necesita argumentos estructurados.

   ```python
   from crewai.tools import BaseTool
   from pydantic import BaseModel

   class SearchArgs(BaseModel):
       query: str
       limit: int = 10

   class SearchTool(BaseTool):
       name = "web_search"
       description = "Search the web and return top results."
       args_schema = SearchArgs

       def _run(self, query: str, limit: int = 10) -> str:
           return self.client.search(query, limit=limit)
   ```

3. **Toolkits integrados.** CrewAI trae adaptadores de primera parte: `SerperDevTool`, `FileReadTool`, `DirectoryReadTool`, `CodeInterpreterTool`, `RagTool`, `WebsiteSearchTool`. Se conectan con un solo import.

Las salidas estructuradas usan Pydantic. Pasa `output_pydantic=MyModel` en el Task. CrewAI valida la respuesta del LLM contra el modelo y coerciona o reintenta. Combina esto con una cadena `expected_output` ajustada. Las salidas de texto libre sirven para borradores; las salidas estructuradas son lo que los Flows aguas abajo pueden consumir.

### Ganchos de memoria

CrewAI trae cuatro tipos de memoria listos para usar. Se componen entre sí: un Crew puede activar los cuatro a la vez.

> **Validado contra** CrewAI 0.86 (2026-05). Las versiones recientes enrutan todo a través de un sistema unificado `Memory` que envuelve estos cuatro almacenes. El modelo conceptual de más abajo sigue siendo válido, pero la superficie pública de clases puede colapsar a un único punto de entrada `Memory` en versiones más nuevas; consulta la [documentación de memoria de CrewAI](https://docs.crewai.com/concepts/memory) para la API actual.

- **Short-term.** Búfer de conversación dentro de una sola ejecución. Se borra al final.
- **Long-term.** Persiste entre ejecuciones. Se almacena en una BD vectorial (Chroma por defecto, sustituible). Se recupera por similitud con la tarea actual.
- **Entity.** Hechos por entidad. "El cliente X está en el plan enterprise." Se accede por entidad, no por similitud. Sobrevive entre ejecuciones.
- **Contextual.** Recuperación en el momento del ensamblado. Extrae la memoria relevante justo cuando el Agent la necesita, no se precarga.

Se activa en el Crew con `memory=True` o mediante configuración por tipo. Respaldada por un proveedor de embeddings que tú configuras (por defecto OpenAI, sustituible por uno local). La memoria es uno de los puntos donde CrewAI demuestra su valor frente a frameworks más ligeros; LangGraph puro te obliga a cablear cada una de estas piezas por tu cuenta.

### Cuándo encajan los equipos basados en roles

- De tres a seis agentes con roles nombrados y un flujo de trabajo colaborativo. Redacción, revisión, planificación, brainstorming.
- Enrutamiento donde el criterio del LLM sobre el siguiente paso es parte del valor (Hierarchical).
- Cualquier caso donde al equipo le resulte más agradable leer `role + goal + backstory` que leer una definición de grafo.

### Cuándo no encajan

- DAGs deterministas con orden estricto. Usa LangGraph (Lección 13). La forma de grafo es la abstracción correcta; el encuadre de roles de CrewAI es fricción.
- Presupuestos de latencia por debajo del segundo. Hierarchical añade viajes de ida y vuelta. Incluso Sequential serializa prompts que incluyen backstories y salidas previas.
- Bucles de un solo agente. Omite el framework; un bucle de agente (Lección 1) más un registro de herramientas queda más corto.

La Lección 28 (Patrones de orquestación) compara las topologías lado a lado. La versión corta: CrewAI queda en la esquina "colaborativa y basada en roles".

### Forma de las dependencias

Independiente de LangChain. Python 3.10 a 3.13. Usa `uv`. Recuento de estrellas: ver [crewAIInc/crewAI](https://github.com/crewAIInc/crewAI) (instantánea a mayo de 2026). La integración con AWS Bedrock está documentada; los benchmarks del proveedor reportan una aceleración sustancial frente a LangGraph en cargas de trabajo de QA, pero la metodología (dataset, hardware, métrica de evaluación) no está publicada, así que trata los números del proveedor del framework como meramente orientativos.

### Dónde falla este patrón

- **Prompt-bloat por backstories.** Un backstory de 2000 palabras por agente y un Crew de cinco agentes queman el presupuesto de contexto antes de la primera llamada a herramienta. Mantén los backstories por debajo de 200 palabras. Reutiliza frases entre agentes; no repitas el estilo de la casa cinco veces.
- **Impuesto de tokens del manager-LLM.** El proceso Hierarchical añade una llamada al LLM manager antes de cada llamada a especialista. En un Crew de cinco tareas eso son diez llamadas LLM en lugar de cinco, y la llamada del manager carga la lista completa de tareas más las salidas previas. Cambia a Sequential a menos que el enrutamiento dependa de la salida.
- **Handoffs frágiles.** El `expected_output` de la tarea N es "un esquema". La tarea N+1 lo lee como `context` e intenta parsear tres secciones. El LLM produjo cuatro. El Agent aguas abajo improvisa. Arréglalo con `output_pydantic` en la tarea N para que la tarea N+1 lea un objeto tipado, no texto libre.
- **Crew-as-prod.** Un Crew en formato libre enviado a producción sin un Flow que lo envuelva. La variabilidad de salida es alta; el replay es imposible; quien está de guardia no puede hacer diff entre una ejecución mala y una buena. Envuélvelo en un Flow.

```figure
ae-crew-vs-flow
```

## Constrúyelo

`code/main.py` implementa versiones en Python puro de ambas formas más un Crew de tres agentes. La única dependencia fuera de la biblioteca estándar es numpy, para la similitud simulada.

Estructura:

- Dataclasses `Agent` y `Task` que replican la superficie de CrewAI.
- `SequentialCrew.kickoff(inputs)` ejecuta las tareas en orden de declaración, encadenando las salidas como `context`.
- `HierarchicalCrew.kickoff(topic)` añade un Agent manager que elige el siguiente especialista en cada ronda y se detiene en "done".
- `Flow` con los decoradores `@start` y `@listen(topic)`, un bucle de eventos mínimo y una traza.
- Decorador `tool(name)` que refleja la forma de `@tool` de CrewAI.
- `Memory` con los almacenes `short_term`, `long_term` y `entity`; la similitud simulada usa numpy.
- Las respuestas del LLM simuladas son cadenas fijas en el código (hardcoded), indexadas por rol más prefijo de la entrada. Sin red. Determinista.

Demo concreta: un Crew de investigador, redactor y editor que produce un brief sobre "agent engineering 2026". El investigador recupera fuentes (simuladas). El redactor redacta. El editor afina. El mismo Crew corre a través de un Flow para mostrar la forma determinista.

Ejecútalo:

```bash
python3 code/main.py
```

La traza cubre: el Crew secuencial encadenando salidas a través de `context`, el Crew jerárquico con las decisiones del manager (investigador, redactor, editor y luego "done"), el Flow ejecutando los mismos tres pasos con topics explícitos (`researched`, `drafted`, `edited`), las llamadas a herramientas enrutadas a través de `@tool`, y la memoria long-term sobreviviendo entre dos kickoffs.

La traza del Crew es fluida; el manager podría, en principio, reordenar. La traza del Flow es fija. Esa elección es la lección.

## Úsalo

- **CrewAI Flow** para producción. Incluso cuando el Flow es un solo paso que llama a `Crew.kickoff()`. El Flow da el límite de auditoría.
- **CrewAI Crew (Sequential)** para trabajo colaborativo con orden claro, especialmente primeros borradores y ciclos de revisión.
- **CrewAI Crew (Hierarchical)** cuando el enrutamiento depende de la salida y tienes cuatro o más especialistas.
- **LangGraph** (Lección 13) para máquinas de estados explícitas, reanudación duradera y orden estricto.
- **AutoGen v0.4** (Lección 14) para concurrencia basada en el modelo de actores y aislamiento de fallos.
- **OpenAI Agents SDK** (Lección 16) para productos OpenAI-first con handoffs y salvaguardas.
- **Claude Agent SDK** (Lección 17) para productos Claude-first con subagentes y almacén de sesiones.

## Ponlo en producción

`outputs/skill-crew-or-flow.md` elige Crew vs Flow para una tarea y genera el esqueleto de la implementación mínima. Rechazos duros ante Crew-sin-backstory, Flow-sin-topics-explícitos y Hierarchical con menos de tres especialistas.

## Errores comunes

- **Backstory como adorno.** Moldea las salidas. Prueba tres variantes por agente; la varianza es real. Elige una y congélala.
- **Omitir `expected_output`.** Sin un contrato por tarea, las tareas aguas abajo reciben cualquier cosa que produzca el LLM. El Crew corre; la auditoría falla.
- **Memoria siempre activa.** Long-term escribe en cada ejecución. La BD vectorial crece. La recuperación se vuelve ruidosa. Restringe las escrituras a las tareas donde el dato es persistente.
- **Deriva del prompt del manager.** El prompt del manager de Hierarchical es implícito. Si el enrutamiento actúa de forma extraña, vuélcalo en modo verbose y léelo.
- **Efectos secundarios de herramientas en los Crews.** Un Crew puede llamar a una herramienta más veces de lo esperado. POST, DELETE y pagos van en un paso del Flow, nunca en una herramienta del Crew.

## Ejercicios

1. Convierte el Crew secuencial en un Flow. Cuenta los puntos donde cae la variabilidad. Anota dónde cayó la legibilidad.
2. Añade memoria Entity al Crew: los hechos sobre un cliente persisten entre kickoffs. Verifica que la recuperación extrae la entidad correcta.
3. Implementa un proceso Hierarchical donde el manager se niegue a enrutar al editor hasta que la salida del redactor tenga al menos tres párrafos. Traza el reintento.
4. Conecta una subclase `BaseTool` para una búsqueda web (simulada). Compara la forma de la traza con la versión mediante el decorador `@tool`.
5. Añade `output_pydantic=Brief` a la tarea del editor, donde `Brief` tiene `title`, `summary` y `sections`. Haz que la tarea del redactor devuelva JSON malformado una vez; verifica el comportamiento de reintento de CrewAI en la traza.
6. Lee la introducción de la documentación de CrewAI. Migra el juguete a la API real `crewai`. ¿Qué garantías se saltó la versión con la stdlib?
7. Conecta AgentOps o Langfuse (Lección 24) a una ejecución real. ¿Qué trazas te faltaron en la versión con la stdlib?

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|----------------|------------------------|
| Agent | "Persona" | Rol + goal + backstory + herramientas |
| Task | "Unidad de trabajo" | Descripción + salida esperada + asignado + salida estructurada opcional |
| Crew | "Equipo de agentes" | Contenedor de Agents + Tasks + Process |
| Process | "Estrategia de ejecución" | Sequential / Hierarchical / Consensus (planificado) |
| Flow | "Flujo determinista" | Dirigido por eventos, controlado por código y fácil de probar |
| Backstory | "Prompt de persona" | Moldea el tono y el criterio del Agent |
| `@tool` | "Herramienta función" | Decorador que convierte una función en una herramienta que el Agent puede llamar |
| `BaseTool` | "Herramienta clase" | Herramienta basada en clase con schema de argumentos, reintentos y soporte async |
| Entity memory | "Hechos por entidad" | Memoria acotada a un cliente / cuenta / incidencia |
| Long-term memory | "Memoria entre ejecuciones" | Memoria respaldada por vectores que sobrevive entre kickoffs |
| Contextual memory | "Recuperación justo a tiempo" | Memoria extraída justo cuando el Agent la necesita |
| Manager LLM | "Agente enrutador" | LLM extra en el proceso Hierarchical que elige la siguiente tarea |
| `expected_output` | "Contrato de tarea" | Cadena que le indica al Agent (y a la auditoría) qué forma devolver |

## Lecturas adicionales

- [Introducción a la documentación de CrewAI](https://docs.crewai.com/en/introduction): conceptos y la ruta de producción recomendada
- [Guía de Flows de CrewAI](https://docs.crewai.com/en/concepts/flows): la forma dirigida por eventos, `@start`, `@listen`
- [Referencia de herramientas de CrewAI](https://docs.crewai.com/en/concepts/tools): `@tool`, `BaseTool`, toolkits integrados
- [Memoria de CrewAI](https://docs.crewai.com/en/concepts/memory): corto plazo, largo plazo, entidad, contextual
- [Anthropic, Building Effective Agents](https://www.anthropic.com/research/building-effective-agents): cuándo ayuda lo multiagente y cuándo no
- [Vista general de LangGraph](https://docs.langchain.com/oss/python/langgraph/overview): la alternativa de máquina de estados