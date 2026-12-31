# Variables de entorno

> Esta página lista las 23 variables de entorno que el stack o sus docs nombran en el pin, con el archivo y la línea que lee cada una.

Fija cada variable antes de que arranque el proceso. `LANGGRAPH_DEFAULT_RECURSION_LIMIT`, el setting delta y `LANGGRAPH_STRICT_MSGPACK` se leen cuando se importa su módulo. El SDK de LangSmith cachea cada valor después de su primera lectura {{code src/langsmith/utils.py:394}}. Lee cada nombre con el prefijo `LANGSMITH_` primero y luego `LANGCHAIN_` {{code src/langsmith/utils.py:377-381}}. El switch de tracing es la excepción: una variable `TRACING_V2` de cualquiera de los dos prefijos gana sobre `LANGSMITH_TRACING`. Una fila que solo respalda la documentación lo dice.

## LangGraph

| Variable | Defecto | Qué hace | Leído en | Sección |
|---|---|---|---|---|
| `LANGGRAPH_DEFAULT_RECURSION_LIMIT` | `10007` | el límite de recursión de una ejecución sin `recursion_limit` en su config | {{code libs/langgraph/langgraph/_internal/_config.py:42-43}} | [6.8](#s-error-handlers-node-timeouts-and-the-recursion-limit) |
| `LANGGRAPH_DELTA_MAX_SUPERSTEPS_SINCE_SNAPSHOT` | `5000` | los steps máximos que un `DeltaChannel` pasa sin un snapshot completo | {{code libs/langgraph/langgraph/_internal/_config.py:45-46}} | [5.5](#s-context-engineering-and-summarization) |
| `LANGGRAPH_STRICT_MSGPACK` | `false` | `1`, `true` o `yes` bloquea todo tipo msgpack que no esté en la allow list | {{code libs/checkpoint/langgraph/checkpoint/serde/_msgpack.py:12-16}} | [5.6](#s-serialization-of-state-and-what-does-not-round-trip), [8.4](#s-security-deserialization-store-isolation-approvals-and-mcp-subprocesses) |
| `LANGGRAPH_AES_KEY` | ninguno | la key de `EncryptedSerializer`, 16, 24 o 32 bytes. Sin ella y sin un argumento `key`, la clase lanza `ValueError` | {{code libs/checkpoint/langgraph/checkpoint/serde/encrypted.py:54-59}} | [R.4](#s-ref-checkpointer-and-store-api) |

El límite de recursión de un grafo `create_agent` es 9999, que su propio config fija, así que la variable no lo cambia. [La sección 6.8](#s-error-handlers-node-timeouts-and-the-recursion-limit) midió la variable: a 25, un bucle plano se detuvo en 25. Que deja a un agente en 9999 viene del código, no de una ejecución.

## LangChain

| Variable | Defecto | Qué hace | Leído en | Sección |
|---|---|---|---|---|
| `LC_OUTPUT_VERSION` | ninguno | el `output_version` por defecto de un chat model, `v0` o `v1` | {{code libs/core/langchain_core/language_models/chat_models.py:396-397}} | [3.3](#s-messages-and-content-blocks) |
| `LANGSMITH_GATEWAY` | ninguno | `true`, o una URL, rutea las integraciones de proveedor como `ChatOpenAI` y `ChatAnthropic` a través del model gateway de LangSmith. El proveedor `langsmith` de `init_chat_model` usa el gateway sin ella {{code libs/langchain_v1/langchain/chat_models/base.py:24-37}} | {{code libs/core/langchain_core/utils/_gateway.py:35}} {{code libs/core/langchain_core/utils/_gateway.py:95}} | [3.2](#s-init-chat-model-and-model-profiles) |
| `LANGSMITH_GATEWAY_API_KEY` | ninguno | la key para ese gateway. Sin ella, el código lee `LANGSMITH_API_KEY` | {{code libs/core/langchain_core/utils/_gateway.py:36-37}} {{code libs/core/langchain_core/utils/_gateway.py:165}} | [3.2](#s-init-chat-model-and-model-profiles) |

## Tracing y pruebas de LangSmith

| Variable | Defecto | Qué hace | Leído en | Sección |
|---|---|---|---|---|
| `LANGSMITH_TRACING_V2`, `LANGCHAIN_TRACING_V2` | ninguno | tracing encendido, cuando el valor es exactamente `true` | {{code src/langsmith/utils.py:138-140}} | [7.6](#s-langsmith-tracing) |
| `LANGSMITH_TRACING`, `LANGCHAIN_TRACING` | ninguno | el mismo switch, leído cuando ninguna variable `TRACING_V2` está fijada | {{code src/langsmith/utils.py:138-140}} | [7.6](#s-langsmith-tracing) |
| `LANGSMITH_API_KEY` | ninguno | la key del cliente de LangSmith | {{code src/langsmith/utils.py:803-805}} | [7.6](#s-langsmith-tracing) |
| `LANGSMITH_ENDPOINT` | la API cloud de LangSmith | dónde envía el cliente las ejecuciones. Un servidor en tu propia red conserva las ejecuciones contigo | {{code src/langsmith/utils.py:789-797}} | [7.6](#s-langsmith-tracing) |
| `LANGSMITH_PROJECT` | `default` | el proyecto de las ejecuciones con trazas. El servidor lo crea en la primera ejecución. El plugin de pytest lo usa como prefijo del experimento solo cuando `LANGSMITH_EXPERIMENT` está sin fijar | {{code src/langsmith/utils.py:420-436}} {{code src/langsmith/testing/_internal.py:428-431}} | [7.6](#s-langsmith-tracing), [7.7](#s-evaluation-with-langsmith) |
| `LANGSMITH_TEST_SUITE` | el nombre del repositorio y el módulo de la prueba | el nombre del dataset que crea el plugin de pytest | {{code src/langsmith/testing/_internal.py:437-448}} | [7.7](#s-evaluation-with-langsmith) |
| `LANGSMITH_EXPERIMENT` | ninguno | el prefijo de cada nombre de experimento del plugin de pytest, seguido de dos puntos y 8 caracteres hex aleatorios | {{code src/langsmith/testing/_internal.py:428-432}} | [7.7](#s-evaluation-with-langsmith) |
| `LANGSMITH_TEST_TRACKING` | ninguno, lo que mantiene el registro encendido | `false` corre pruebas marcadas para LangSmith sin registro. No apaga `LANGSMITH_TRACING`, que aún envía las ejecuciones dentro de una prueba. Con el registro encendido, cada llamada `log_*` lanza a menos que `LANGSMITH_TRACING` sea `true` | {{code src/langsmith/utils.py:143-145}} | [7.7](#s-evaluation-with-langsmith) |
| `LANGSMITH_TEST_CACHE` | ninguno | una carpeta donde el plugin de prueba cachea sus llamadas a la API | {{code src/langsmith/utils.py:513}} | [7.7](#s-evaluation-with-langsmith) |
| `LANGCHAIN_CALLBACKS_BACKGROUND` | ninguno | las docs dicen que `false` hace esperar a los callbacks. No encontramos ninguna lectura de él en `langchain-core` 1.8.0 ni `langsmith` 0.14.17. `langgraph-cli` lo lista como un nombre reservado para su comando de deploy, y `langgraph-api` lo fija en `true` para su worker JS | solo las docs, y {{code libs/cli/langgraph_cli/deploy.py:76}} (línea 76 en el árbol del repo, línea 71 en el wheel 0.4.43) {{code langgraph_api/js/remote.py:119}} | [7.6](#s-langsmith-tracing) |

El tracing tiene tres switches que ganan sobre estas variables. Un `tracing_context`, luego un run tree activo, y luego un setting global van primero {{code src/langsmith/utils.py:119-140}}. [La sección 7.6](#s-langsmith-tracing) lista el orden.

## Agent Server y su CLI

| Variable | Defecto | Qué hace | Leído en | Sección |
|---|---|---|---|---|
| `N_JOBS_PER_WORKER` | 10 en las docs, 1 bajo `langgraph dev` | las ejecuciones que un queue worker ejecuta al mismo tiempo | las docs, y el defecto de `langgraph dev` {{code langgraph_api/cli.py:273}} | [8.1](#s-agent-server-langgraph-dev-up-and-deploy) |
| `LANGGRAPH_CLOUD_LICENSE_KEY` | ninguno | la license de un servidor de `langgraph up` para producción | la captura `T15-agent-server-x86/08-up-start-excerpt.txt` | [8.1](#s-agent-server-langgraph-dev-up-and-deploy) |
| `LANGSMITH_API_KEY` | ninguno | la otra forma de arrancar `langgraph up`, para desarrollo local | la captura `T15-agent-server-x86/10-up-license-excerpt.txt` | [8.1](#s-agent-server-langgraph-dev-up-and-deploy) |
| `DISABLE_TRUSTSTORE` | ninguno | `true` detiene que `langgraph-api` meta `truststore` en la capa SSL, así que el servidor comprueba certificados sin el trust store del sistema operativo | {{code langgraph_api/server.py:11-17}} | [8.1](#s-agent-server-langgraph-dev-up-and-deploy) |
| `LANGGRAPH_HOST_API_KEY` | ninguno | la key de `langgraph deploy`, leída antes que `LANGSMITH_API_KEY` y `LANGCHAIN_API_KEY` | {{code libs/cli/langgraph_cli/deploy.py:96-100}} (líneas 96 a 100 en el árbol del repo, 91 a 95 en el wheel 0.4.43) | [8.1](#s-agent-server-langgraph-dev-up-and-deploy) |

Las docs dan al servidor un límite de recursión de 10011, y `langgraph-api` 0.18.0 fija ese valor {{code langgraph_api/utils/config.py:44}}. Nuestra ejecución bajo `langgraph dev` aún se detuvo en 10007, como muestra [la sección 8.1](#s-agent-server-langgraph-dev-up-and-deploy). El registro tiene los números como D105.

## El capture kit

`capture/run.py` fija un entorno fijo antes de que corra ningún escenario.

| Variable | Qué hace el kit |
|---|---|
| toda variable `LANGSMITH_`, `LANGCHAIN_`, `LANGGRAPH_`, `OPENAI_`, `ANTHROPIC_` y `LC_`, y `OLLAMA_HOST` | la remueve |
| `LANGSMITH_TRACING` | la fija en `false` |
| `TZ` | la fija en `UTC` |
| `PYTHONHASHSEED` | se reejecuta con `0` |
| `LANGCHAIN101_PYTHON` | la lee como el intérprete con los paquetes fijados |

El kit remueve las variables `LANGGRAPH_` porque un límite de recursión en el shell cambiaría las capturas.

Sources: libs/langgraph/langgraph/_internal/_config.py, libs/checkpoint/langgraph/checkpoint/serde/_msgpack.py, libs/checkpoint/langgraph/checkpoint/serde/encrypted.py, and libs/cli/langgraph_cli/deploy.py at langgraph 1.2.22; libs/core/langchain_core/language_models/chat_models.py and libs/core/langchain_core/utils/_gateway.py at langchain-core 1.8.0; libs/langchain_v1/langchain/chat_models/base.py at langchain==1.5.0; src/langsmith/utils.py and src/langsmith/testing/_internal.py at langsmith 0.14.17; langgraph_api/cli.py, langgraph_api/utils/config.py, langgraph_api/server.py, and langgraph_api/js/remote.py at langgraph-api 0.18.0; capture/run.py, capture/README.md; capture/lab/summary/pytest-plugin-x86.json, capture/lab/summary/langsmith-account-mac.json; capture/lab/T15-agent-server-x86/08-up-start-excerpt.txt, capture/lab/T15-agent-server-x86/10-up-license-excerpt.txt; docs.langchain.com at docs commit 04d4d4a (langsmith/trace-with-langchain, langsmith/agent-server-scale, langsmith/env-var-cloud).