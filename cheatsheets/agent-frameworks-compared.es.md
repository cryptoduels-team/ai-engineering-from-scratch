---
id: agent-frameworks-compared
title: Agent Frameworks Compared
code: AC
subtitle: Elige entre LangGraph, CrewAI, AutoGen, Agno, Mastra, un SDK o Python según la tarea, el estado y el costo.
hue: 280
sources: phases/11-llm-engineering/17-agent-framework-tradeoffs, phases/14-agent-engineering/14-autogen-actor-model, phases/14-agent-engineering/15-crewai-role-based-crews, phases/14-agent-engineering/16-openai-agents-sdk, phases/14-agent-engineering/17-claude-agent-sdk, phases/14-agent-engineering/18-agno-and-mastra-runtimes, projects/typed-workflow-agent-with-mastra, projects/support-agent-with-google-adk
source_hash: e7088d4e33659396
---

## Comparación de frameworks de orquestación
type: comparison
span: 2
from: phases/11-llm-engineering/17-agent-framework-tradeoffs/docs/en.md

| Factor | LangGraph | CrewAI | AutoGen | Agno |
|---|---|---|---|---|
| Abstracción central | `StateGraph` | `Crew` | Par `ConversableAgent` | `Agent` |
| Modelo mental | Máquina de estados | Equipo de especialistas | Chat | Agente con todo incluido |
| Estado | Tipado, con puntos de control | Cadenas en `context` | Historial de chat | Sesiones en `storage=` |
| Quién elige la ruta | Tú, con aristas condicionales | El coordinador o tú al diseñar el flujo | Los agentes por chat | La siguiente llamada a una herramienta |
| Tokens de enrutamiento | Solo en `llm.invoke` | El coordinador consume tokens | `GroupChatManager` consume tokens | Pocos con un único agente |
| Uso ideal | Estado tipado e intervención humana | Planes breves por rol | Diálogo entre autor y crítico | Un agente con sesiones y memoria |
| Poco adecuado | Topología desconocida | Muchas ramificaciones | DAG conocido y estado persistente | Grafos con ramas profundas |

## SDK de agentes y entornos de ejecución
type: comparison
span: 2
from: phases/14-agent-engineering/14-autogen-actor-model/docs/en.md, phases/14-agent-engineering/16-openai-agents-sdk/docs/en.md, phases/14-agent-engineering/17-claude-agent-sdk/docs/en.md, phases/14-agent-engineering/18-agno-and-mastra-runtimes/docs/en.md

| Factor | OpenAI Agents SDK | Claude Agent SDK | AutoGen v0.4 | Mastra |
|---|---|---|---|---|
| Primitivas | Agent, Handoff, Guardrail, Session, Tracing | Tools, MCP, hooks, subagentes, sesiones | Core, AgentChat, Extensions | Agents, Tools, Workflows |
| Delegación | Herramienta `transfer_to_<agent_name>` | Subagentes con contexto propio | Mensajes al buzón del actor | Pasos del flujo |
| Estado | `Session` en SQLite, Redis u otro almacén | `append`, `load`, `delete` con cascada | Estado privado del actor | Almacenamiento compuesto |
| Trazas | Activas por defecto | Contexto de trazas W3C para la CLI | Un tramo por mensaje | Mastra Studio |
| Uso | Productos basados en OpenAI | Productos basados en Claude | Actores concurrentes y aislamiento de fallos | TypeScript, Next.js o Vercel |

## Cuándo usar cada uno
type: concepts
from: phases/11-llm-engineering/17-agent-framework-tradeoffs/docs/en.md, phases/14-agent-engineering/15-crewai-role-based-crews/docs/en.md, phases/14-agent-engineering/18-agno-and-mastra-runtimes/docs/en.md

- **LangGraph**: estado tipado, aprobaciones, reanudación y tareas paralelas con `Send`.
- **CrewAI**: un Flow que llama `Crew.kickoff()` en un paso.
- **AutoGen**: diálogo proponente-crítico.
- **Agno**: muchos agentes Python de vida corta, FastAPI.
- **Mastra**: TypeScript, Next.js o Vercel, herramientas tipadas con Zod.
- **Python puro**: dos llamadas al LLM y una herramienta.

## Árbol de decisión: recommend(p)
type: flow
from: phases/11-llm-engineering/17-agent-framework-tradeoffs/code/main.py

1. **Python puro**: `total_llm_calls` de 2 o menos. Sin roles, diálogo, reanudación, paralelismo ni intervención humana.
2. **langgraph**: `needs_resume`, `needs_human_interrupt` o `has_parallel_fanout`.
3. **autogen**: `has_dialogue` sin `has_typed_state`.
4. **crewai**: `has_roles` sin `has_typed_state`.
5. **agno**: `needs_session_memory`, sin roles, sin diálogo.
6. **langgraph**: si se exige `has_typed_state` o si no se cumple ningún criterio anterior.

## Ejecución de actores en AutoGen v0.4
type: architecture
from: phases/14-agent-engineering/14-autogen-actor-model/code/main.py, phases/14-agent-engineering/14-autogen-actor-model/docs/en.md

```arch
node | user | 1,1 | __user__ | envía start | client
node | queue | 2,1 | Cola del runtime | Deque de mensajes | queue
node | check | 3,1 | ChecklistAgent | envía tres revisiones | process
node | dlq | 1,2 | dead_letters | mensajes fallidos | store
node | rev | 3,2 | ReviewerAgent | envía review_result | process
edge | user | queue | enviar
edge | queue | check | start
edge | check | queue | revisión
edge | queue | rev | revisión
edge | rev | queue | review_result
edge | rev | dlq | crash_me lanza error
```

## Tareas de los SDK en código
type: task-table
from: phases/11-llm-engineering/17-agent-framework-tradeoffs/code/main.py, phases/14-agent-engineering/15-crewai-role-based-crews/docs/en.md, phases/14-agent-engineering/16-openai-agents-sdk/docs/en.md, phases/14-agent-engineering/17-claude-agent-sdk/docs/en.md

| Tarea | Código |
|---|---|
| Preguntar al recomendador | `python main.py --ask` |
| Transferir el control a otro agente | `transfer_to_<agent_name>` |
| Desactivar las trazas | `OPENAI_AGENTS_DISABLE_TRACING=1` |
| Enviar tramos de trazas al servidor | `add_trace_processor(processor)` |
| Ejecutar con historial guardado | `Runner.run(agent, input, session=session)` |
| Exigir una salida tipada | `output_pydantic=MyModel` |
| Listar sesiones de subagentes | `list_subkeys(session_id)` |

## Pausa y reanudación en Mastra
type: annotated-code
lang: typescript
from: projects/typed-workflow-agent-with-mastra/solution/optional-mastra/adapter.ts, projects/typed-workflow-agent-with-mastra/solution/optional-mastra/cli.ts

```typescript
const workflow = createWorkflow({ id: "ticket-triage", inputSchema: ticketSchema, outputSchema: resultSchema })
  .then(classifyStep)                    // intención de lectura o escritura
  .then(planStep)                        // consulta o actualización
  .then(executeStep)                     // pausa antes de actualizar
  .commit();
if (!resumeData?.approved)
  return suspend({ ticketId: plan.ticket.id, planHash: digest });  // digest = planHash(plan)
const { workflow, storage } = await persistentWorkflow(tool, "file:" + resolve(args["--db"]));
const run = await workflow.createRun({ runId: args["--resume"] });  // otro proceso, mismo archivo
result = await run.resume({ step: "execute", resumeData });  // approved, ticketId, planHash
```

## Ejecuta los proyectos
type: command-table
span: 2
from: projects/typed-workflow-agent-with-mastra/README.md, projects/support-agent-with-google-adk/README.md

| Comando | Qué hace |
|---|---|
| `python3 scripts/project_test.py <project> --stage 1 --path <dir> --strict` | Califica una etapa |
| `python3 scripts/project_test.py <project> --all --solution --optional --strict` | Ejecuta las pruebas reales del SDK. SKIP cuenta como fallo |
| `node --experimental-strip-types cli.ts --ticket fixtures/ticket.json --out workflow-output` | Flujo desde cero. Guarda el estado si necesita aprobación |
| `node --experimental-strip-types optional-mastra/cli.ts --ticket fixtures/ticket.json --db ./runs.db --out pending-output` | Ejecución persistente de Mastra. Devuelve runId |
| `python3 main.py --ticket fixtures/ticket.json --out support-output` | Revisión de soporte sin conexión en index.html |
| `main.py --ticket YOUR_TICKET.json --adk --out support-adk-output` | El mismo ticket a través de agentes ADK reales |

## Qué construyen y verifican los proyectos
type: concepts
from: projects/typed-workflow-agent-with-mastra/README.md, projects/typed-workflow-agent-with-mastra/project.json, projects/typed-workflow-agent-with-mastra/solution/main.ts, projects/support-agent-with-google-adk/README.md, projects/support-agent-with-google-adk/project.json, projects/support-agent-with-google-adk/solution/intake.py

- **Mastra**: flujo de aprobación tipado. Se detiene antes de actualizar y se reanuda desde SQLite.
- **Salida de Mastra**: `workflow.json`, más `approval.json` con approved=false.
- **Prueba de Mastra**: una aprobación válida produce una llamada a la herramienta. Un hash incorrecto no produce ninguna.
- **ADK**: redacta una respuesta de soporte o deriva el caso a una persona. Aplica las mismas reglas con agentes ADK reales.
- **Salida de ADK**: una página HTML de revisión y `support.json`.
- **Prueba de ADK**: si hay que iniciar sesión para consultar una factura, el caso combina acceso y facturación y se deriva a una persona.

## Valores por defecto y límites
type: defaults
from: phases/14-agent-engineering/14-autogen-actor-model/code/main.py, phases/14-agent-engineering/15-crewai-role-based-crews/code/main.py, phases/14-agent-engineering/16-openai-agents-sdk/code/main.py, phases/14-agent-engineering/16-openai-agents-sdk/docs/en.md, projects/typed-workflow-agent-with-mastra/solution/main.ts

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `max_hops` de Runner | 3 | Limita las transferencias entre agentes |
| `max_messages` del entorno | 100 | Mensajes para cada `run_until_idle` |
| `max_steps` de HierarchicalCrew | 5 | Rondas del coordinador antes de parar |
| Modo de salvaguarda | Parallel | Reduce la latencia, pero gasta tokens si se activa |
| `maxCalls` de `executePlan` | 3 | Rango permitido 1 a 100 |
| `maxAttempts` de `executePlan` | 2 | Rango permitido 1 a 10 |

## Solución de problemas
type: troubleshooting
from: phases/14-agent-engineering/15-crewai-role-based-crews/docs/en.md, phases/14-agent-engineering/16-openai-agents-sdk/docs/en.md, phases/14-agent-engineering/17-claude-agent-sdk/docs/en.md, phases/14-agent-engineering/18-agno-and-mastra-runtimes/docs/en.md, projects/typed-workflow-agent-with-mastra/README.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| A delega en B y B devuelve la tarea a A | Transferencias cíclicas | Limita los saltos |
| Una herramienta integrada omite el control | Solo se revisan herramientas definidas como funciones | Añade una política específica |
| La tarea N+1 improvisa en texto libre | Traspasos frágiles | Define `output_pydantic` en la tarea N |
| El equipo gasta muchos tokens | Costo del LLM coordinador | Cambia a Sequential |
| Se agota el contexto antes de usar herramientas | Descripciones largas de los roles | Usa menos de 200 palabras por rol |
| Coordinar cuesta más que ejecutar | Demasiados subagentes | Agrupa las tareas en lotes |
| Las sesiones se acumulan | Falta caducidad | Usa `list_sessions` y una política de vencimiento |
| Falla la reanudación | ID o huella incorrectos | Conserva ticketId y planHash al aprobar |

## Preguntas
type: qa
from: phases/14-agent-engineering/14-autogen-actor-model/docs/en.md, phases/14-agent-engineering/16-openai-agents-sdk/docs/en.md, phases/14-agent-engineering/18-agno-and-mastra-runtimes/docs/en.md, phases/11-llm-engineering/17-agent-framework-tradeoffs/docs/en.md, projects/support-agent-with-google-adk/solution/adk_adapter.py

- **¿Cómo se transfiere el control?** El modelo llama a `transfer_to_billing_agent` y el entorno cambia de agente.
- **¿Por qué los actores aíslan fallos?** `send(agent_b, msg)` solo encola. El entorno captura los errores del receptor.
- **¿Puede el modelo cambiar la ruta de ADK?** No. Lanza `ValueError`.