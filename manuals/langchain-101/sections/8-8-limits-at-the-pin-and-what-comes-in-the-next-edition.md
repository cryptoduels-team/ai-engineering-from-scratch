# Límites en el pin, y lo que viene en la próxima edición

> Esta edición probó el stack offline, en dos máquinas y en una cuenta LangSmith gratuita, sin license de Agent Server: los ítems de abajo no tienen run.

Lees una sección y descubres que un caso que te importa no se corrió. Esta sección reúne cada caso así en un solo lugar, agrupado por lo que cada uno necesita, con link a su sección.

Al terminar esta sección puedes decir qué claims de este manual se apoyan en una ejecución registrada. También puedes planear tu propia prueba de un caso abierto.

Un ítem tiene un trial en un ejemplo resuelto, y su línea lo dice. Hasta la próxima edición, este manual no da ningún resultado medido para los otros ítems.

## Por qué faltan estas ejecuciones

Tres límites decidieron qué pudo correr esta edición. El Agent Server completo con Postgres y Redis no arranca sin una LangSmith API key o una license key, como muestra [la sección 8.1](#s-agent-server-langgraph-dev-up-and-deploy).

Nuestra cuenta LangSmith fue una nueva en el plan gratuito. Corrió tracing, `evaluate`, el plugin de pytest y el prompt hub, y las listas de abajo sostienen lo que dejó fuera. Nuestros modelos locales fueron Qwen3 0.6B a 30B-A3B y gpt-oss 20B en Ollama. Claude Haiku 5.5 y Claude Sonnet 5.5 corrieron la suite de tareas de [la sección 1.2](#s-do-you-need-langchain), bajo un budget fijo. Claude Haiku 5.5 también corrió los 20 evals de [la sección 9.6](#s-evals-that-check-state). Los otros casos hospedados de abajo aún no tienen run.

Cada lista de abajo nombra el caso y la sección donde el texto se detiene. La mayoría de los casos de grafo no necesitan cuenta y solo un escenario nuevo en el capture kit.

## El servicio de producción

Estos necesitan una ejecución más del servicio de [la parte 9](#p-9), en el Mac.

- Los trials de crash explícito con Qwen3 14B: tres kills de un worker con un monto y una razón en la petición. Ollama no cargó ese modelo por 9.5 minutos mientras otro job tenía la memoria, así que los detuvimos. [La sección 9.3](#s-approvals-and-the-idempotency-key)
- Si una decisión enviada en la forma de reanudación plana sobrevive un crash en `checkpoint_writes`, y una reanudación sin decisión nueva. [La sección 9.3](#s-approvals-and-the-idempotency-key)
- La causa de la caída de output de Ollama con 4 u 8 peticiones a la vez. [La sección 9.7](#s-workers-the-advisory-lock-and-cost)
- El workflow de CI del servicio en GitHub Actions, con un modelo real. [La sección 9.6](#s-evals-that-check-state)

## Agent Server con Postgres y Redis

Estos necesitan `langgraph up` con una key, o un deployment.

- Exactly once en la cola de tareas de Postgres, con un worker matado a mitad de una ejecución. [La sección 1.1](#s-langchain-langgraph-langsmith-and-deep-agents)
- Recuperación de una caída corta de Redis y una caída corta de Postgres. [La sección 1.1](#s-langchain-langgraph-langsmith-and-deep-agents)
- Una ejecución en un worker interrumpido, y el checkpoint desde el que reanuda. [La sección 1.1](#s-langchain-langgraph-langsmith-and-deep-agents)
- Lo que guarda Redis durante una ejecución, y por cuánto tiempo. [La sección 1.1](#s-langchain-langgraph-langsmith-and-deep-agents)
- Agent Server bajo un crash en los puntos de la matriz de crashes de la librería. [La sección 5.3](#s-durability-modes-and-a-crash-between-two-steps)
- El piso de tiempo de una ejecución, los jobs por worker y el límite de recursión bajo `langgraph up`. [La sección 8.1](#s-agent-server-langgraph-dev-up-and-deploy)
- Los permisos de store de custom auth, y lecturas entre usuarios a través del servidor. [La sección 5.4](#s-stores-and-long-term-memory) y [la sección 8.4](#s-security-deserialization-store-isolation-approvals-and-mcp-subprocesses)
- `langgraph deploy`, sus tipos serverless y dedicated, y un cold start. [La sección 8.1](#s-agent-server-langgraph-dev-up-and-deploy)
- `langgraph up` con la key de una cuenta gratuita, y la comprobación de license dentro de la imagen del servidor, que Docker debe correr. [La sección 8.1](#s-agent-server-langgraph-dev-up-and-deploy)

## LangSmith con una cuenta

- Versiones y splits de un dataset, dados a `evaluate` por nombre. [La sección 7.7](#s-evaluation-with-langsmith)
- Una comparación de dos experimentos. [La sección 7.7](#s-evaluation-with-langsmith)
- Evaluadores online sobre traces de producción, y annotation queues. [La sección 7.7](#s-evaluation-with-langsmith)
- Un evaluador judge sobre respuestas incorrectas, porque cada respuesta en nuestra ejecución estuvo bien. [La sección 7.7](#s-evaluation-with-langsmith)
- Tráfico que alcance los límites de la cuenta: 100 ejecuciones por post, 1,000 runs por trace y los tiers de retención. [La sección 7.6](#s-langsmith-tracing)

## LangSmith sin una cuenta

Estos no necesitan cuenta, sola una ejecución de lab nuevo.

- `evaluate` con un cliente que tú pases, para ver si las ejecuciones del agente siguen a ese cliente o al por defecto. [La sección 7.7](#s-evaluation-with-langsmith)
- El plugin de pytest con `LANGSMITH_TEST_CACHE` y `vcrpy`, con pytest 7 y 9, con `pytest-xdist` y con pruebas async. [La sección 7.7](#s-evaluation-with-langsmith)

## MCP

- OAuth, elicitation en modo URL y varias peticiones de entrada en una ronda. [La sección 7.3](#s-mcp-with-langchain-mcp)
- Los dos casos de elicitation que lanzan `MCPError`, dentro de una ejecución de agente, y los casos de elicitation sobre stdio. [La sección 7.3](#s-mcp-with-langchain-mcp)

## Proveedores hospedados y modelos reales

- Una suite de tareas más difícil que separe a Claude Haiku 5.5 de Claude Sonnet 5.5, porque ambos pasaron cada tarea que corrieron. [La sección 1.2](#s-do-you-need-langchain)
- `ProviderToolSearchMiddleware` con un deferral real en Anthropic u OpenAI. [La sección 4.6](#s-the-built-in-middleware)
- `ModelFallbackMiddleware` sobre un 400 de una petición mala. [La sección 4.7](#s-retries-backup-models-rate-limits-and-caching)
- `set_llm_cache`, el cache de nodo de `create_agent` y el rate limiter contra un modelo. [La sección 4.7](#s-retries-backup-models-rate-limits-and-caching)

## Middleware

- `PIIMiddleware` sobre un stream con `apply_to_output=True`, y su hold-back de 128 caracteres. [La sección 4.8](#s-guardrails-pii-and-the-decision-middleware-beta)
- El costo de los hooks async, de `after_agent` y `dynamic_prompt`, y de los integrados cuando actúan, como un retry o un resumen. [La sección 8.3](#s-cost-the-framework-against-a-plain-sdk-loop)
- Una respuesta inválida entre varias aprobaciones enviadas juntas, de la cual las docs advierten que puede correr una herramienta dos veces. [La sección 6.5](#s-human-in-the-loop-batched-and-per-call)

## Persistencia

- `AsyncSqliteSaver` bajo un crash, y su costo de escritura. [La sección 5.3](#s-durability-modes-and-a-crash-between-two-steps)
- `AsyncPostgresSaver` bajo un crash en los puntos de kill de la matriz de la librería. [La sección 9.3](#s-approvals-and-the-idempotency-key) mató un worker en un solo punto.
- El stream mode `checkpoints`. [La sección 5.1](#s-streaming-v1-v2-stream-events-v3-and-the-tools-mode)
- `PostgresStore` y `AsyncPostgresStore` con un índice en pgvector. [La sección 5.4](#s-stores-and-long-term-memory) y [la sección 9.2](#s-postgres-checkpointer-store-and-owner-check) los corrió sin índice.
- El serializador a través de `PostgresSaver`, `EncryptedSerializer` y las filas en texto plano del issue #8938. [La sección 5.6](#s-serialization-of-state-and-what-does-not-round-trip)

## Features de grafo sin captura aún

Estos solo necesitan un escenario nuevo en el capture kit.

- `Overwrite` para saltarse un reducer. [La sección 6.1](#s-stategraph-state-and-reducers)
- `Command(graph=Command.PARENT)` desde un nodo dentro de un subgrafo. [La sección 6.2](#s-edges-send-and-command)
- `retry_policy`, `cache_policy` y `timeout` en un `@task`. [La sección 6.3](#s-the-functional-api-entrypoint-and-task)
- El `RuntimeError` de `Command(resume=...)` sin checkpointer. [La sección 6.4](#s-interrupt-and-resume)
- Time travel a un punto dentro de un subgrafo. [La sección 6.6](#s-time-travel-replay-update-state-and-forks)
- Un subgrafo llamado dentro de un nodo, un schema de subgrafo sin la clave compartida y un subgrafo con `add_messages`. [La sección 6.7](#s-subgraphs-and-multi-agent-patterns)
- Un subgrafo compilado con `checkpointer=True` y con `checkpointer=False`. [La sección 6.7](#s-subgraphs-and-multi-agent-patterns)
- El rechazo de un `timeout` en un nodo sync. [La sección 6.8](#s-error-handlers-node-timeouts-and-the-recursion-limit)

## Streaming y llamadas a herramienta paralelas

- Una tarea por cada proyección v3, como fix para el batching del issue langchain#38484. [La sección 5.1](#s-streaming-v1-v2-stream-events-v3-and-the-tools-mode)
- El timing de los tokens del agente interno, que el lab vio en eventos v3 raw pero no midió. [La sección 5.1](#s-streaming-v1-v2-stream-events-v3-and-the-tools-mode)
- Un argumento de herramienta de 2,000 tokens con `ChatOllama`, y el streaming de llamadas desde Ollama, que envía cada llamada entera. [La sección 5.1](#s-streaming-v1-v2-stream-events-v3-and-the-tools-mode)
- Llamadas a herramienta paralelas desde Qwen3 8B, y el timing de llamadas paralelas en modo `messages`. [La sección 4.1](#s-create-agent-and-the-graph-it-builds)
- Una ejecución con un thread pool más grande que el defecto. El código deja que `max_concurrency` fije el tamaño del pool, y nuestras ejecuciones usaron 8 como máximo. [La sección 4.1](#s-create-agent-and-the-graph-it-builds)

## Chat UI, reglas de archivos y namespaces de store

- Agent Chat UI con su telemetría por defecto encendida, como build de producción y como la copia hospedada. [La sección 8.2](#s-agent-chat-ui-in-front-of-langgraph-dev) corrió un build de dev con la telemetría apagada.
- Agent Chat UI contra `langgraph up`, con un grafo deployado y con tu propia auth delante de su ruta passthrough. [La sección 8.2](#s-agent-chat-ui-in-front-of-langgraph-dev)
- Más de un trial de cada respuesta de aprobación y de un mensaje escrito sobre una aprobación pendiente. Approve, edit y reject corrieron una vez cada uno, y el mensaje escrito corrió una vez en cada modo. [La sección 8.2](#s-agent-chat-ui-in-front-of-langgraph-dev)
- Una tasa para los ataques de reglas de archivos. Cada uno de los 20 prompts corrió una vez bajo cada lista de reglas, así que la tabla cuenta prompts y no trials repetidos. [La sección 8.4](#s-security-deserialization-store-isolation-approvals-and-mcp-subprocesses)
- Reglas de archivos con modo `interrupt`, con una persona que responde, y con un backend sandbox que no tiene route `execute`. [La sección 8.4](#s-security-deserialization-store-isolation-approvals-and-mcp-subprocesses)
- La factory de namespace de `StoreBackend` en otros modelos, y con prompts que no nombran `/memories/`. Una ejecución con un prompt más vago no llamó ninguna herramienta. [La sección 5.4](#s-stores-and-long-term-memory)

## Lo que se sostiene sin estas ejecuciones

Los ítems de arriba le agregan al manual. No cambian ningún resultado registrado. Cada número medido en las partes 1 a 9 viene de una ejecución en el Mac o en el guest del servidor x86. Los defectos, límites y versiones vienen del código o de las docs, y el texto los cita. Cada listing viene del capture kit en el pin. Cuando dependas de uno de los ítems abiertos, córrelo en tu propio stack antes de confiarte en las docs.

```takeaways
- Comprueba esta lista antes de confiarte en un claim que ninguna sección midió.
- Corre el caso abierto en tu propio stack cuando tu diseño dependa de él.
- Trata los claims de Agent Server sobre exactly once y caídas como no probados hasta que los pruebes.
```

Sources: sections 1.1, 3.1, 3.4, 3.5, 3.6, 4.1, 4.3, 4.4, 4.5, 4.6, 5.1 to 5.8, 6.2, 6.4, 6.5, 7.1, 7.2, 7.3, 7.6, 7.7, 8.1, 8.2, 8.4, and 9.1 to 9.7 of this manual; capture/lab/T15-agent-server-x86/10-up-license-excerpt.txt; capture/lab/T21-langsmith-account-mac/07-e5-up.txt; capture/lab/README.md.