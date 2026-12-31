# Fuentes y conflictos

> El manual jerarquiza el código sobre la documentación, usa sus propias ejecuciones registradas para cada listing y número medido, y registra 32 conflictos.

Los rangos son los mismos que en [Cómo leer este manual](#s-front). Cuando dos fuentes no coinciden, gana la de más arriba, y la sección lo dice. Leímos cada fuente y comprobamos cada hecho el 2026-11-14. [Cómo se hizo este manual](#s-ref-how-this-manual-was-made) describe las máquinas y el método.

## Las fuentes jerarquizadas

| Rango | Fuente | Qué toma el manual de ella |
|---|---|---|
| 1 | el código fuente de cada paquete en su release tag | cada clase, parámetro, defecto y texto de error, y las tablas de referencia |
| 2 | la documentación de LangChain, construida desde un commit de su repositorio | el comportamiento documentado, en nuestras propias palabras, comprobado contra el código y nuestras ejecuciones |
| 3 | el changelog y las release notes de cada paquete | cuándo vino un cambio, y qué versión de paquete lo sostiene |
| 4 | el capture kit, con Qwen3 4B en Ollama donde un escenario necesita un modelo | cada listing |
| 5 | las grabaciones del lab en dos máquinas, la ejecución de cuenta contra la API hospedada de LangSmith, el bench de la suite de tareas y el servicio de producción de la parte 9. Sus filas de Claude corrieron a través de la API de Anthropic | cada número en un párrafo que empieza con "Medimos" |

Los issues de GitHub, los pull requests y los advisories de seguridad son evidencia de un comportamiento en el pin. El texto nombra cada uno por su número, y nunca presenta un issue como nuestro resultado. Las páginas de producto del proyecto no tienen licencia abierta. [La sección 1.1](#s-langchain-langgraph-langsmith-and-deep-agents) declara sus claims en nuestras palabras y pone cada uno al lado de una ejecución.

## Rango 1: el código

| Paquete | Versión | Commit | Usado en |
|---|---|---|---|
| `langchain` | 1.5.0, release 2026-11-11 | `c2f4036e` | todas las partes |
| `langchain-core` | 1.8.0 | `a4b4a7b9`, el mismo árbol core que `c2f4036e` | todas las partes |
| `langgraph`, con `langgraph-checkpoint` 4.3.2 y `langgraph-prebuilt` 1.1.2 | 1.2.22 | `08a20169` | parte 2, partes 4 a 6, parte 8 |
| `langgraph-checkpoint-sqlite` | 3.1.3 | `5bd231cb` por el registro de release. Leímos su código en `08a20169`, que sostiene 3.1.3 | parte 2, parte 5 |
| `langgraph-checkpoint-postgres` | 3.2.1, del entorno del lab | el repositorio `langgraph` en `08a20169` | parte 5, parte 9 |
| `deepagents` | 0.7.38 | `c858b364` | [7.4](#s-deep-agents-0-7), [7.5](#s-a-deep-agent-with-a-subagent-and-files) |
| `langsmith` | 0.14.17 | `15dd2a78` | [7.6](#s-langsmith-tracing), [7.7](#s-evaluation-with-langsmith) |
| `langgraph-api`, `langgraph-cli` | 0.18.0, 0.4.43 | los paquetes publicados | [8.1](#s-agent-server-langgraph-dev-up-and-deploy) |
| `langchain-openai`, `langchain-anthropic`, `langchain-ollama` | 1.8.0, 1.7.10, 1.1.0 | sus propios tags | parte 3, [1.2](#s-do-you-need-langchain), [4.3](#s-structured-output-which-strategy-on-which-provider) |
| `fastmcp`, `mcp` | 4.2.0, 2.3.0 | los paquetes publicados | [7.3](#s-mcp-with-langchain-mcp) |
| `fastapi`, `starlette`, `uvicorn`, `psycopg`, `opentelemetry-sdk` | 0.162.7, 1.10.0, 0.54.0, 3.3.9, 1.45.2 | los paquetes publicados, desde el lockfile del servicio | parte 9 |
| `agent-chat-ui` | sin release ni tag, fijado a `main` | `0d21f7ff`, commiteado 2026-11-03, con `@langchain/langgraph-sdk` 1.12.8 | [8.2](#s-agent-chat-ui-in-front-of-langgraph-dev) |
| `wcmatch` | 12.0.1, del entorno del lab | el paquete publicado | [8.4](#s-security-deserialization-store-isolation-approvals-and-mcp-subprocesses) |
| `langchain-mcp-adapters` | 0.3.2, archivado | su último tag | [7.3](#s-mcp-with-langchain-mcp), [8.5](#s-migration-from-0-x-and-stale-advice) |

## Rango 2: la documentación

El sitio sirve su rama principal, y ningún tag de las docs coincide con un release de paquete. Leímos cada página en el commit de docs `04d4d4a` del 2026-11-13. Las secciones citan cada página por su path, y estos grupos de páginas son los que más usan:

| Páginas | Usado en |
|---|---|
| las páginas de agents, models, messages, tools e install de LangChain | parte 1, parte 3, parte 4 |
| structured output, el middleware integrado, middleware custom, guardrails y human in the loop | parte 4, parte 6 |
| streaming y event streaming de LangChain y LangGraph | parte 2, parte 5 |
| checkpointers, persistencia, stores, memoria de corto y largo plazo y tolerancia a fallas | parte 2, parte 5, parte 6 |
| la API del grafo, `Send` y `Command`, la API funcional, interrupts, time travel, subgrafos y Pregel | parte 2, parte 6 |
| las páginas de MCP, el overview de Deep Agents y las páginas de retrieval | parte 7 |
| tracing, el quickstart de observability, evaluation, pytest y usage and billing de LangSmith | parte 7 |
| Agent Server, su guía de scale, el CLI, double texting, las variables de entorno y el servidor standalone | parte 1, parte 8 |
| la release policy, el changelog, las release notes de v1 y las guías de migración | parte 3, parte 8 |

## Rango 3: releases

La página de changelog y el release de GitHub de cada paquete dan la versión de cada cambio. [La sección 8.5](#s-migration-from-0-x-and-stale-advice) los usa para fechar cada cambio desde 0.x.

Las marcas de LangChain, LangGraph y Python en las figuras pertenecen a sus dueños, y las usamos solo para identificar los proyectos.

## Rangos 4 y 5: el kit y el lab

El capture kit escribe 56 archivos: 19 sin modelo, 36 registrados y 1 sidecar. El lab sostiene 51 carpetas de experimento, 48 archivos de summary y el bench con su propio summary. El servicio de producción de la parte 9 conserva su código, sus ejecuciones raw y diez summaries en una carpeta. El bench y el servicio pricearon cada llamada de Claude a los precios de lista de Anthropic, leídos el 2026-11-14. [Cómo se hizo este manual](#s-ref-how-this-manual-was-made) lista cada experimento con su máquina y su conteo.

## Issues y advisories

| Issue | Qué reporta | Usado en |
|---|---|---|
| langgraph #9267 | `durability="sync"` sin checkpointer lanza `AttributeError` | [5.3](#s-durability-modes-and-a-crash-between-two-steps), [8.6](#s-symptom-cause-fix) |
| langgraph #8039 | `sync` no corrige el orden de `put_writes` y `put` | [5.3](#s-durability-modes-and-a-crash-between-two-steps) |
| langgraph #9185, #9240 | un nodo que lanzó corrió de nuevo en una reanudación, y una petición de documentar que durability no es exactly once | [5.3](#s-durability-modes-and-a-crash-between-two-steps) |
| langgraph #8757 | `SqliteStore` conserva filas vector después de un delete | [5.4](#s-stores-and-long-term-memory), [8.4](#s-security-deserialization-store-isolation-approvals-and-mcp-subprocesses) |
| langgraph #7714 | un costo de tokens medido de checkpoints, cerrado porque los checkpoints no se envían al modelo | [5.5](#s-context-engineering-and-summarization) |
| langchain #38352 | mensajes de herramienta huérfanos después de un resumen, que nuestras ejecuciones no reprodujeron | [5.5](#s-context-engineering-and-summarization) |
| langgraph #8388, #8184, #8826, #8938 | valores que el serializador no reconstruye, y filas en texto plano bajo encryption | [5.6](#s-serialization-of-state-and-what-does-not-round-trip) |
| langchain #38484, #38533 | un consumidor v3 recibe la respuesta final en una ráfaga, y un pull request cerrado que cambió `create_agent` y no el código de la proyección | [5.1](#s-streaming-v1-v2-stream-events-v3-and-the-tools-mode), [2.5](#s-where-each-stream-mode-comes-from) |
| langgraph #9712 | después de `InvalidUpdateError`, un thread guardado lanza en cada lectura hasta que se despliega un reducer, que reportamos | [6.1](#s-stategraph-state-and-reducers), [2.2](#s-channels-and-colliding-writes), [8.6](#s-symptom-cause-fix) |
| langchain #40492 | un jump de middleware puede saltarse una revisión batched | [4.5](#s-middleware-hooks-and-their-order), [6.5](#s-human-in-the-loop-batched-and-per-call), [8.4](#s-security-deserialization-store-isolation-approvals-and-mcp-subprocesses) |
| langchain #33787, langgraph #9106 | una edición que corrió la llamada vieja, y una reanudación que corrió una rama terminada, que no se reprodujeron | [6.5](#s-human-in-the-loop-batched-and-per-call) |
| langchain #40531, langgraph #7988 | llamadas a herramienta sin id, y dos herramientas con un nombre | [3.4](#s-tools-toolruntime-and-tool-errors) |
| langchain #40688 | un retry de herramienta vuelve a correr una herramienta que no es idempotente | [4.7](#s-retries-backup-models-rate-limits-and-caching) |
| langgraph #8517 | `ToolNode` bajo `ainvoke` ignora `max_concurrency` | [4.1](#s-create-agent-and-the-graph-it-builds) |
| langchain #40471 | un resultado de error de MCP pierde su `structuredContent` | [7.3](#s-mcp-with-langchain-mcp) |
| langchain #41870 | `tracing_context(enabled="local")` envía las ejecuciones del código de LangChain, que reportamos | [7.6](#s-langsmith-tracing), [7.7](#s-evaluation-with-langsmith) |
| langsmith-python #106 | `evaluate(upload_results=False)` imprime `%s` y da tres nombres a una llamada, que reportamos | [7.7](#s-evaluation-with-langsmith) |
| langsmith-python #107 | con tracking encendido, cada llamada `log_*` del plugin de pytest lanza a menos que `LANGSMITH_TRACING=true`, que reportamos | [7.7](#s-evaluation-with-langsmith) |

[La sección 8.4](#s-security-deserialization-store-isolation-approvals-and-mcp-subprocesses) da la tabla de advisories de seguridad, con el rango de cada uno y nuestro resultado en el pin.

## El registro de conflictos

Cada fila es un desacuerdo entre dos fuentes. La elección es lo que este manual te dice que hagas, y la última columna dice qué había hecho el proyecto al 2026-11-14.

| Id | Qué dicen las fuentes | El manual sigue | Secciones | Upstream |
|---|---|---|---|---|
| D2 | El docstring de `GenericFakeChatModel` dice que no hace stream, y la página de unit testing dice que sí. El código hace stream de texto y deja fuera las llamadas a herramienta. | el código: prueba el streaming contra un modelo real, o un fake que haga stream de llamadas a herramienta | [8.6](#s-symptom-cause-fix) | ningún issue encontrado |
| D3 | El ejemplo en el docstring de `ToolRuntime` llama `stream_writer.write`. El tipo es un callable plano. | el código: llama `runtime.stream_writer(value)` | [3.4](#s-tools-toolruntime-and-tool-errors) | sin comprobar |
| D4 | `StreamMode` y la página de streaming listan siete modes. El bucle también acepta `tools`. | el código y la captura: `tools` es un mode | [5.1](#s-streaming-v1-v2-stream-events-v3-and-the-tools-mode), [R.3](#s-ref-stream-modes-and-event-types) | sin comprobar |
| D6 | `durability="sync"` es un mode documentado. Sin checkpointer lanza `AttributeError`. | la ejecución: usa `sync` solo con checkpointer | [5.3](#s-durability-modes-and-a-crash-between-two-steps) | issue #9267 abierto en el pin. El PR fix #9268 cerrado sin merge |
| D8 | El docstring de `create_deep_agent` nombra `execute` y no `delete`. El backend por defecto liga `delete` y ningún `execute`. | la captura: `delete` es una herramienta por defecto | [7.4](#s-deep-agents-0-7) | sin comprobar |
| D101 | La página de install y la release policy dicen Python 3.10, y la policy cambia el piso solo en un major release. `langchain` 1.5.0 necesita 3.11. | los metadatos del paquete: Python 3.11 o posterior | [3.1](#s-install-and-the-package-map), [8.5](#s-migration-from-0-x-and-stale-advice) | abierto en docs `04d4d4a` |
| D102 | Un ejemplo batched edita una llamada a un nombre de herramienta nuevo. El texto per-call y el changelog 1.4.6 dicen que una edición conserva la herramienta. | el lab: el modo batched permite el cambio, y el modo per-call lo rechaza | [6.5](#s-human-in-the-loop-batched-and-per-call) | abierto |
| D104 | La página de agents llama a `messages` append only. La página de memoria remueve mensajes con `RemoveMessage`. | el código de `add_messages`: append, replace por id y remove | [6.1](#s-stategraph-state-and-reducers) | abierto |
| D105 | La página de la API del grafo da 10,007, y 10,000 para versiones más viejas. Las docs del servidor dan 10011. Un consejo viejo da 25. | el código y las ejecuciones: 10007 para un grafo, 9999 para `create_agent`, 10007 bajo `langgraph dev` | [6.8](#s-error-handlers-node-timeouts-and-the-recursion-limit), [8.1](#s-agent-server-langgraph-dev-up-and-deploy), [R.5](#s-ref-environment-variables) | abierto |
| D106 | La página de stores linkea `InMemoryStore` a una clase en `langchain_core.stores`. Su código importa `langgraph.store.memory`. | el código: importa desde `langgraph.store.memory` | [5.4](#s-stores-and-long-term-memory), [R.4](#s-ref-checkpointer-and-store-api) | abierto |
| D107 | Ambas páginas de release v1 linkean `create_react_agent` a la función del mismo nombre en `langchain-classic`. | el código: dos funciones comparten el nombre | [8.5](#s-migration-from-0-x-and-stale-advice) | abierto |
| D108 | Una tabla de FAQ de LangSmith llama a los checkpointers código community y al streaming básico. | las páginas actuales y el código | [8.5](#s-migration-from-0-x-and-stale-advice) | abierto |
| D109 | El overview de Deep Agents nombra la planificación como un defecto. El changelog 0.7.0 la hace opt in. | el changelog y la captura: agrega `TodoListMiddleware` | [7.4](#s-deep-agents-0-7), [8.5](#s-migration-from-0-x-and-stale-advice) | abierto |
| D111 | La página de producto dice que el tracing nunca afecta tu aplicación. Las docs de tracing dicen que `LANGCHAIN_CALLBACKS_BACKGROUND=false` hace esperar a los callbacks. Ningún código en el pin lee esa variable. | el lab y el código: unos 6 ms por ejecución de agente en Qwen3 4B contra la API hospedada, y ningún efecto de la variable en el pin | [7.6](#s-langsmith-tracing) | abierto en docs `04d4d4a` |
| D113 | La página del prompt hub enseña el hub a través de `langchain_classic`. | los métodos del cliente de LangSmith que la misma página recomienda | [7.7](#s-evaluation-with-langsmith), [8.5](#s-migration-from-0-x-and-stale-advice) | abierto |
| D114 | Una página de tracing abre con una chain LCEL. | tracea un agente `create_agent` | [8.5](#s-migration-from-0-x-and-stale-advice) | abierto |
| D116 | La página del servidor local imprime el nombre viejo LangGraph Studio. | los nombres actuales: LangSmith Studio y Agent Server | [8.5](#s-migration-from-0-x-and-stale-advice) | abierto |
| D117 | La página de release v1 tiene una lista congelada de proveedores con content blocks, y ningún `langchain.mcp`. | el changelog y las páginas actuales | [8.5](#s-migration-from-0-x-and-stale-advice) | abierto |
| D118 | La página de checkpointers dice que un thread debe crearse antes de una ejecución. Esa regla pertenece a Agent Server. | el código: el primer checkpoint crea el thread | [5.2](#s-checkpointers-and-threads) | abierto |
| D119 | La página de checkpointers no nombra el durability por defecto. Las páginas de Agent Server dicen `async`. | el código: `async` | [5.3](#s-durability-modes-and-a-crash-between-two-steps) | abierto |
| D121 | La página de salida estructurada dice que un agente usa tool calling cuando el modelo no tiene salida estructurada, también para `ProviderStrategy`. | el código: una strategy explícita se queda como está | [4.2](#s-structured-output-autostrategy-providerstrategy-toolstrategy) | abierto |
| D123 | El texto de ayuda de `langgraph dev` da 10 jobs por worker. El código usa 1. Las docs dan 1 para Python y 10 para JS. | el código y la ejecución: 1 | [8.1](#s-agent-server-langgraph-dev-up-and-deploy) | abierto |
| D124 | La página de streaming dice que el mode `tasks` necesita un checkpointer. El kit obtuvo chunks de `tasks` y `debug` sin uno. | la captura | [5.1](#s-streaming-v1-v2-stream-events-v3-and-the-tools-mode) | sin comprobar |
| D130 | La página de middleware integrado lista 22 clases. `langchain` tiene 19, y tres vienen de `deepagents`. | el código: 19 en `langchain` | [4.6](#s-the-built-in-middleware) | abierto |
| D131 | La página de backends dice que `virtual_mode` tiene por defecto `False`. El código lo fija en `True`. | el código y la ejecución: un backend construido sin `virtual_mode` dio los mismos 28 resultados que `virtual_mode=True` | [8.4](#s-security-deserialization-store-isolation-approvals-and-mcp-subprocesses) | sin comprobar |
| D132 | La página de permisos dice que una regla allow en `/workspace/**`, puesta primero, coincide con `.env`, así que un deny posterior nunca se dispara. | la ejecución: `/workspace/**` no coincide con un nombre de punto, así que ambos órdenes negaron `/workspace/.env` y ambos dejaron pasar `/.env` | [8.4](#s-security-deserialization-store-isolation-approvals-and-mcp-subprocesses) | sin comprobar |
| D133 | Los ejemplos de permisos "Deny all access", "Read-only" e "Isolate to a workspace directory" usan `/**`. | la ejecución: `/**` se salta nombres de punto, así que `.env`, `.git` y `.bashrc` quedan legibles o escribibles, y la lista isolate también niega el `ls` de `/workspace` | [8.4](#s-security-deserialization-store-isolation-approvals-and-mcp-subprocesses) | sin comprobar |
| D134 | La página de backends nombra un defecto legacy que lee `assistant_id`, y dice que un namespace es obligatorio desde v0.5.0. | el código y la ejecución: en 0.7.38 el namespace es obligatorio, y `StoreBackend(store=s)` lanzó `TypeError` | [5.4](#s-stores-and-long-term-memory) | sin comprobar |
| D135 | Los ejemplos del backend compuesto pasan `namespace=lambda _rt: ("memories",)`. | la ejecución: esa factory es un namespace para cada usuario, así que constrúyela desde el user id | [5.4](#s-stores-and-long-term-memory), [8.4](#s-security-deserialization-store-isolation-approvals-and-mcp-subprocesses) | sin comprobar |
| D136 | La página de backends permite un punto en una label de namespace y sugiere la identidad del usuario como label. El store rechaza un punto con `InvalidNamespaceError`. | la ejecución: una dirección de email como label falla en la escritura, así que mapéala a una label sin punto | [5.4](#s-stores-and-long-term-memory) | sin comprobar |
| D137 | La página de modelos de Deep Agents muestra un score general de 0.18 para `openai:gpt-5.4` y 0.26 para `anthropic:claude-opus-4-6`. | la página misma: cada score general iguala el score de tool use de su fila, mientras las celdas de file operations, retrieval y summarization son 0.92 a 1.00, y cada fila mezcla celdas de 3 ejecuciones de CI | [1.2](#s-do-you-need-langchain) | ningún ítem upstream |
| D209 | Usuarios reportan errores, sin switch a tool calling, desde un `ProviderStrategy` explícito en Bedrock y Ollama. Las docs dicen que sí hace switch. | el código y el lab: ningún switch | [4.2](#s-structured-output-autostrategy-providerstrategy-toolstrategy) | issue langchain #35119 |
| D211 | Una página web dice que el streaming de LangGraph agrega 100 a 300 ms al primer token, sin método. | el lab: menos de 3.5 ms en la mediana en Qwen3 4B | [5.1](#s-streaming-v1-v2-stream-events-v3-and-the-tools-mode) | ningún ítem upstream |

Los ids no son continuos. La investigación conservó un rango de ids para cada clase de fuente. D1 a D17 son el código, y D101 a D137 son las docs. D201 a D211 son posts e issues. Este registro sostiene cada id que cita una sección.

Sources: front.md; manual.json (pin, sources); the Sources line and the citations of every file under sections/; capture/README.md, capture/lab/README.md.