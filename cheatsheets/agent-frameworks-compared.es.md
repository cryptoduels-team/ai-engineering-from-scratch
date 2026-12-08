---
id: agent-frameworks-compared
title: Agent Frameworks Compared
code: AC
subtitle: Pick LangGraph, CrewAI, AutoGen, Agno, Mastra, an agent SDK or plain Python by problem shape, state and routing cost.
hue: 280
sources: phases/11-llm-engineering/17-agent-framework-tradeoffs, phases/14-agent-engineering/14-autogen-actor-model, phases/14-agent-engineering/15-crewai-role-based-crews, phases/14-agent-engineering/16-openai-agents-sdk, phases/14-agent-engineering/17-claude-agent-sdk, phases/14-agent-engineering/18-agno-and-mastra-runtimes, projects/typed-workflow-agent-with-mastra, projects/support-agent-with-google-adk
source_hash: e7088d4e33659396
---

## Frameworks de orquestación lado a lado
type: comparison
span: 2
from: phases/11-llm-engineering/17-agent-framework-tradeoffs/docs/en.md

| Factor | LangGraph | CrewAI | AutoGen | Agno |
|---|---|---|---|---|
| Abstracción central | `StateGraph` | `Crew` | Par `ConversableAgent` | `Agent` |
| Modelo mental | Máquina de estados | Equipo de especialistas | Chat | Agente con todo incluido |
| Estado | Estado tipado, checkpointer | Strings a través de `context` | Historial de chat | Session store a través de `storage=` |
| Quién ramifica | Tú, con aristas condicionales | El manager, o tú en build time | Los agentes, vía chat | La siguiente llamada de herramienta |
| Tokens de routing | Solo donde escribes `llm.invoke` | El manager jerárquico gasta tokens | `GroupChatManager` gasta tokens | Camino delgado de un solo agente |
| Mejor ajuste | Estado tipado, interruptores humanos | Planes cortos guiados por rol | Diálogo proponente-crítico | Agente único, sesiones, memoria |
| Peor ajuste | Topología desconocida | Ramificación compleja | DAG conocido, estado durable | Graphs con ramificación profunda |

## Agent SDKs y runtimes lado a lado
type: comparison
span: 2
from: phases/14-agent-engineering/14-autogen-actor-model/docs/en.md, phases/14-agent-engineering/16-openai-agents-sdk/docs/en.md, phases/14-agent-engineering/17-claude-agent-sdk/docs/en.md, phases/14-agent-engineering/18-agno-and-mastra-runtimes/docs/en.md

| Factor | OpenAI Agents SDK | Claude Agent SDK | AutoGen v0.4 | Mastra |
|---|---|---|---|---|
| Primitivas | Agent, Handoff, Guardrail, Session, Tracing | Tools, MCP, hooks, subagentes, session store | Core, AgentChat, Extensions | Agents, Tools, Workflows |
| Delegación | Herramienta nombrada `transfer_to_<agent_name>` | Subagentes con su propio contexto | Mensajes a un inbox de actor | Pasos de workflow |
| Estado | `Session` en SQLite, Redis, custom | `append`, `load`, `delete` con cascada | Estado privado del actor | Almacenamiento compuesto |
| Tracing | Activado por defecto | Trace context W3C hacia la CLI | Un span por cada mensaje | Mastra Studio |
| Úsalo para | Productos OpenAI-first | Productos Claude-first | Concurrency de actores, aislamiento de fallas | TypeScript, Next.js o Vercel |

## Cuándo usar X
type: concepts
from: phases/11-llm-engineering/17-agent-framework-tradeoffs/docs/en.md, phases/14-agent-engineering/15-crewai-role-based-crews/docs/en.md, phases/14-agent-engineering/18-agno-and-mastra-runtimes/docs/en.md

- **LangGraph**: estado tipado, aprobaciones, resume, fanout con `Send`.
- **CrewAI**: un Flow que llama `Crew.kickoff()` en un paso.
- **AutoGen**: diálogo proponente-crítico.
- **Agno**: muchos agentes Python de vida corta, FastAPI.
- **Mastra**: TypeScript, Next.js o Vercel, herramientas tipadas con Zod.
- **Python puro**: dos llamadas al LLM y una herramienta.

## Árbol de decisión: recommend(p)
type: flow
from: phases/11-llm-engineering/17-agent-framework-tradeoffs/code/main.py

1. **plain python**: `total_llm_calls` 2 o menos. Sin roles, diálogo, resume, fan-out ni interruptor humano.
2. **langgraph**: `needs_resume`, `needs_human_interrupt` o `has_parallel_fanout`.
3. **autogen**: `has_dialogue` sin `has_typed_state`.
4. **crewai**: `has_roles` sin `has_typed_state`.
5. **agno**: `needs_session_memory`, sin roles, sin diálogo.
6. **langgraph**: `has_typed_state`, y el fallback.

## Runtime de actores (forma de AutoGen v0.4)
type: architecture
from: phases/14-agent-engineering/14-autogen-actor-model/code/main.py, phases/14-agent-engineering/14-autogen-actor-model/docs/en.md

```arch
node | user | 1,1 | __user__ | sends start | client
node | queue | 2,1 | Runtime queue | Message deque | queue
node | check | 3,1 | ChecklistAgent | sends three reviews | process
node | dlq | 1,2 | dead_letters | failed messages | store
node | rev | 3,2 | ReviewerAgent | sends review_result | process
edge | user | queue | send
edge | queue | check | start
edge | check | queue | review
edge | queue | rev | review
edge | rev | queue | review_result
edge | rev | dlq | crash_me raises
```

## Tareas de los SDK en código
type: task-table
from: phases/11-llm-engineering/17-agent-framework-tradeoffs/code/main.py, phases/14-agent-engineering/15-crewai-role-based-crews/docs/en.md, phases/14-agent-engineering/16-openai-agents-sdk/docs/en.md, phases/14-agent-engineering/17-claude-agent-sdk/docs/en.md

| Tarea | Código |
|---|---|
| Preguntar al recomendador | `python main.py --ask` |
| Hand off a un agente | `transfer_to_<agent_name>` |
| Apagar el tracing | `OPENAI_AGENTS_DISABLE_TRACING=1` |
| Mandar spans a tu backend | `add_trace_processor(processor)` |
| Correr con historial almacenado | `Runner.run(agent, input, session=session)` |
| Forzar output tipado de la tarea | `output_pydantic=MyModel` |
| Listar sesiones de subagentes | `list_subkeys(session_id)` |

## Suspend y resume en Mastra
type: annotated-code
lang: typescript
from: projects/typed-workflow-agent-with-mastra/solution/optional-mastra/adapter.ts, projects/typed-workflow-agent-with-mastra/solution/optional-mastra/cli.ts

```typescript
const workflow = createWorkflow({ id: "ticket-triage", inputSchema: ticketSchema, outputSchema: resultSchema })
  .then(classifyStep)                    // intent read or write
  .then(planStep)                        // lookup or update action
  .then(executeStep)                     // suspends before an update
  .commit();
if (!resumeData?.approved)
  return suspend({ ticketId: plan.ticket.id, planHash: digest });  // digest = planHash(plan)
const { workflow, storage } = await persistentWorkflow(tool, "file:" + resolve(args["--db"]));
const run = await workflow.createRun({ runId: args["--resume"] });  // fresh process, same file
result = await run.resume({ step: "execute", resumeData });  // approved, ticketId, planHash
```

## Corre los proyectos
type: command-table
span: 2
from: projects/typed-workflow-agent-with-mastra/README.md, projects/support-agent-with-google-adk/README.md

| Comando | Qué hace |
|---|---|
| `python3 scripts/project_test.py <project> --stage 1 --path <dir> --strict` | Califica una etapa |
| `python3 scripts/project_test.py <project> --all --solution --optional --strict` | Corre los tests reales del SDK. Un SKIP falla |
| `node --experimental-strip-types cli.ts --ticket fixtures/ticket.json --out workflow-output` | Workflow de scratch. Escribe un checkpoint cuando se requiere aprobación |
| `node --experimental-strip-types optional-mastra/cli.ts --ticket fixtures/ticket.json --db ./runs.db --out pending-output` | Run durable de Mastra. Reporta un runId |
| `python3 main.py --ticket fixtures/ticket.json --out support-output` | Revisión de soporte offline en index.html |
| `main.py --ticket YOUR_TICKET.json --adk --out support-adk-output` | El mismo ticket a través de agentes ADK reales |

## Qué construyen y verifican los proyectos
type: concepts
from: projects/typed-workflow-agent-with-mastra/README.md, projects/typed-workflow-agent-with-mastra/project.json, projects/typed-workflow-agent-with-mastra/solution/main.ts, projects/support-agent-with-google-adk/README.md, projects/support-agent-with-google-adk/project.json, projects/support-agent-with-google-adk/solution/intake.py

- **Mastra construye**: un workflow de aprobación tipado. Suspende antes de un update y resume desde SQLite.
- **Output de Mastra**: `workflow.json`, más `approval.json` con approved=false.
- **Check de Mastra**: una aprobación coincidente da una llamada de herramienta. Un hash incorrecto da cero llamadas.
- **ADK construye**: una respuesta de soporte redactada o una escalación humana, y luego las mismas reglas en agentes ADK reales.
- **Output de ADK**: una página HTML de revisión y `support.json`.
- **Check de ADK**: un login de factura liga billing y acceso, así que escala.

## Valores por defecto y límites
type: defaults
from: phases/14-agent-engineering/14-autogen-actor-model/code/main.py, phases/14-agent-engineering/15-crewai-role-based-crews/code/main.py, phases/14-agent-engineering/16-openai-agents-sdk/code/main.py, phases/14-agent-engineering/16-openai-agents-sdk/docs/en.md, projects/typed-workflow-agent-with-mastra/solution/main.ts

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `max_hops` del Runner | 3 | Contador de hops contra drift de handoff |
| `max_messages` del runtime | 100 | Mensajes para cada `run_until_idle` |
| `max_steps` de HierarchicalCrew | 5 | Rondas del manager antes de parar |
| Modo de guardrail | Parallel | Menor latencia de cola, desperdicia tokens en un viaje |
| `maxCalls` de `executePlan` | 3 | Rango permitido 1 a 100 |
| `maxAttempts` de `executePlan` | 2 | Rango permitido 1 a 10 |

## Solución de problemas
type: troubleshooting
from: phases/14-agent-engineering/15-crewai-role-based-crews/docs/en.md, phases/14-agent-engineering/16-openai-agents-sdk/docs/en.md, phases/14-agent-engineering/17-claude-agent-sdk/docs/en.md, phases/14-agent-engineering/18-agno-and-mastra-runtimes/docs/en.md, projects/typed-workflow-agent-with-mastra/README.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| A hace hand off a B, B lo devuelve a A | Drift de handoff | Agrega un contador de hops |
| Una herramienta built-in se salta el check | Los guardrails de herramienta solo disparan en function tools | Agrega una política aparte |
| La tarea N+1 improvisa en texto libre | Handoffs frágiles | Define `output_pydantic` en la tarea N |
| Una crew gasta demasiados tokens | Impuesto de tokens del manager-LLM | Cambia a Sequential |
| El contexto se pierde antes de la primera llamada de herramienta | Backstories largas | Mantén los backstories bajo 200 palabras |
| El overhead domina tareas pequeñas | Subagentes sobre-generados | Agrupa las tareas en batch |
| Las sesiones crecen sin límite | Inflado de sesiones | Usa `list_sessions` y una política de expiración |
| El resume falla antes de la herramienta | Ticket o digest incorrectos en la aprobación | Mantén ticketId y planHash sin cambios |

## Preguntas
type: qa
from: phases/14-agent-engineering/14-autogen-actor-model/docs/en.md, phases/14-agent-engineering/16-openai-agents-sdk/docs/en.md, phases/14-agent-engineering/18-agno-and-mastra-runtimes/docs/en.md, phases/11-llm-engineering/17-agent-framework-tradeoffs/docs/en.md, projects/support-agent-with-google-adk/solution/adk_adapter.py

- **¿Por qué un handoff es una herramienta?** El modelo llama `transfer_to_billing_agent`. El runtime cambia de agente.
- **¿Por qué los actores aíslan fallas?** `send(agent_b, msg)` solo encola. El runtime atrapa los crashes del handler.
- **¿Puede el modelo cambiar la ruta de ADK?** No. Lanza `ValueError`.