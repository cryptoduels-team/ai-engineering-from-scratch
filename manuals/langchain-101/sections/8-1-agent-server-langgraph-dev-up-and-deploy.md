# Agent Server: langgraph dev, up y deploy

> Bajo `langgraph dev`, el servidor corre un job a la vez y agrega 0.6 a 1 s a cada ejecución, y `langgraph up` no arranca sin una key.

Mueves un agente de un script a `langgraph dev`, y le envías 16 peticiones a la vez. La ejecución mediana toma 71 s, y 66 s de él son de espera antes de que el modelo arranque. Las docs dicen que un worker corre 10 jobs a la vez, y el texto de `--help` dice lo mismo. El servidor corrió uno. Con un modelo en CPU, diez a la vez no es más rápido.

Al terminar esta sección puedes iniciar `langgraph dev`, configurar tareas por proceso y prever los límites de tiempo y recursión. Podrás decidir cómo tratar un segundo mensaje durante una ejecución y explicar los requisitos de `langgraph up` y `langgraph deploy`.

## Los tres comandos

**Agent Server:** el servidor de LangSmith que corre un grafo compilado detrás de una API HTTP de assistants, threads y runs. El paquete es `langgraph-api`, y leímos su código en el paquete instalado.

El CLI de LangGraph, `langgraph-cli` 0.4.43 en el pin, arranca el servidor de tres formas {{docs langsmith/cli}}:

| Comando | Qué corre | Qué necesita |
|---|---|---|
| `langgraph dev` | un proceso Python con el runtime en memoria, en `127.0.0.1:2024` | `pip install -U "langgraph-cli[inmem]"` y Python 3.11 o posterior |
| `langgraph up` | la imagen del servidor en Docker, con contenedores de Postgres y Redis | Docker, y una LangSmith API key para uso local o una license key para producción |
| `langgraph deploy` | un build y un push a LangSmith, que luego corre el servidor | una LangSmith API key, y Docker para un build local |

Cada comando lee `langgraph.json`, que mapea un id de grafo al archivo y a la variable de un grafo compilado {{docs langsmith/cli}}. La app del lab tiene tres grafos:

```listing
title: el langgraph.json de la app del lab
source: capture/lab/T15-agent-server-x86/t15app/langgraph.json
lang: json
---
{
  "dependencies": ["."],
  "graphs": {
    "agent": "./graphs.py:agent",
    "slow": "./graphs.py:slow",
    "loop": "./graphs.py:loop"
  },
  "python_version": "3.13",
  "env": {}
}
```

`slow` son dos nodos que cada uno duerme la mitad de los `seconds` de la entrada. `loop` es un nodo con una arista de vuelta a sí mismo. Ninguno llama a un modelo. El `agent` de esta app tenía un sustituto de modelo, y esta sección no usa ninguno de sus números.

Las ejecuciones de modelo usaron una segunda app, `t15rapp/`, con dos grafos. Su `agent` es un agente `create_agent` con Qwen3 4B en Ollama y una herramienta `add` (`t15rapp/graphs.py`). Su `loopagent` es un agente cuya herramienta siempre dice que lo llamen de nuevo. Ollama corrió en CPU y atendió una llamada a modelo a la vez.

En Agent Server no pasas un checkpointer. La página de agents dice que LangSmith provee uno cuando haces deploy, y que en local pasas uno tú mismo {{docs oss/python/langchain/agents}}. Así que la persistencia que un script necesitaba de un `SqliteSaver` viene con el servidor.

## El límite de recursión del servidor

La página de variables de entorno de Agent Server da `10011` como el defecto de `LANGGRAPH_DEFAULT_RECURSION_LIMIT` {{docs langsmith/env-var-cloud}}. El módulo de config de `langgraph-api` 0.18.0 fija el mismo número {{code langgraph_api/utils/config.py}}. El defecto de la librería de un `StateGraph` es 10007, como muestra [la sección 6.8](#s-error-handlers-node-timeouts-and-the-recursion-limit).

**Medimos** el grafo `loop` bajo `langgraph dev` en el guest del servidor x86, 32 vCPU y 48 GiB. Corrió una vez sin config y una vez con un límite de 50:

```listing
title: un grafo en bucle bajo langgraph dev, sin config
source: capture/lab/T15-agent-server-x86/02-recursion.jsonl
lang: text
note: La primera fila, cortada al texto del error y al conteo de steps.
---
{"exp": "T15", "part": "recursion_limit", "server": "dev-default", "config": null, …'Recursion limit of 10007 reached without hitting a stop condition. …"n_in_state": 10007, "run_status": "error"}
```

La ejecución se detuvo en 10007 steps después de 7.3 s, con status `error`. Con `{"recursion_limit": 50}` en el config, se detuvo en 50. Así que gana el límite que pasas, y el defecto que obtienes bajo `langgraph dev` es el defecto de la librería. No rastreamos por qué el valor del servidor no aplicó. Este manual registra los tres números como el conflicto D105. Pasa `recursion_limit` en cada ejecución, y no necesitas ningún defecto.

**Medimos** `loopagent` con Qwen3 4B bajo `langgraph dev` con `{"recursion_limit": 25}`, tres ejecuciones. Cada ejecución terminó con status `error` y `GraphRecursionError` después de 13 llamadas a modelo y 12 llamadas a herramienta, en 24 s. Sin config, una ejecución seguía después de 120 s y 58 llamadas a modelo, y lo cancelamos.

## Jobs por worker

**Jobs por worker:** el número de ejecuciones que un queue worker de Agent Server ejecuta al mismo tiempo. El setting es `N_JOBS_PER_WORKER`, o `--n-jobs-per-worker` para `langgraph dev`.

Las fuentes dan dos defectos para `langgraph dev`. El texto `--help` de la opción dice que el defecto es 10 {{code libs/cli/langgraph_cli/cli.py}}. La opción misma no tiene defecto, y `langgraph-api` 0.18.0 usa entonces 1 {{code langgraph_api/cli.py}}. La pestaña de Python del CLI da 1, y la de JS y la guía de scale dan 10 {{docs langsmith/cli}} {{docs langsmith/agent-server-scale}}. Este manual registra la diferencia como el conflicto D123 y sigue al código.

**Medimos** 20 ejecuciones en background del grafo `slow`, 2 s cada uno, en el guest del servidor x86, una ejecución de cada setting. Sin setting, una ejecución ejecutaba a la vez, y las 20 ejecuciones tomaron 41.0 s. Con `--n-jobs-per-worker 10`, diez corrieron a la vez, y tomaron 5.1 s. Con 100, los 20 corrieron a la vez, en 3.5 s.

Con el agente Qwen3 4B, 10 ejecuciones en background tomaron 47.1 s con un job por worker y 44.4 s con 10. Los 10 arrancaron a la vez con el setting, y Ollama luego atendió sus llamadas a modelo una por una.

```figure
id: fig-8-1
kind: chart
title: runs por segundo bajo langgraph dev con Qwen3 4B, por clientes concurrentes
claim: Con Qwen3 4B en CPU, el throughput se quedó en 0.22 runs por segundo desde 4 clientes arriba, con 1 o 10 jobs por worker.
caption: Cada punto es un run de carga en el guest x86, con 10 runs a 1 y 4 clientes y 32 runs a 16. Cada run es el agente Qwen3 4B a través de runs.wait en un thread nuevo. De capture/lab/summary/agent-server-x86-real.json.
```

**Medimos** una carga sobre el grafo `agent` de Qwen3 4B en el mismo guest. Cada petición creó un thread y esperó una ejecución. Cada nivel corrió una vez. [La figura](#fig-8-1) muestra el throughput. Las 104 ejecuciones (10, 10 y 32 por setting) devolvieron la respuesta correcta y ningún error.

| Jobs por worker | 1 cliente | 4 clientes | 16 clientes |
|---|---|---|---|
| defecto, 1 | 0.185 runs/s, p50 5,420 ms | 0.222 runs/s, p50 17,635 ms | 0.223 runs/s, p50 70,680 ms |
| 10 | 0.191 runs/s, p50 5,129 ms | 0.224 runs/s, p50 17,188 ms | 0.226 runs/s, p50 56,033 ms |

Con un job por worker, la cola está en el servidor. A 16 clientes, una ejecución esperó 66 s antes de su primera llamada a modelo. Con 10, la cola se movió a Ollama, y el tiempo de modelo de una ejecución creció de 4.4 s a 43.8 s. El modelo fija el throughput, unas 0.45 llamadas a modelo por segundo a 16 clientes, y el setting no lo cambia. Fíjalo en 10 de todos modos cuando el modelo pueda atender llamadas en paralelo.

## Sobre el segundo agregado a cada ejecución

A un cliente, una ejecución tomó 5.1 a 5.5 s, y las dos llamadas a modelo tomaron 4.4 s de eso. **Medimos** dos formas de arrancar una ejecución del agente Qwen3 4B en el guest del servidor x86. Cada una corrió 10 veces, una por una, con cada setting de jobs. La última columna es el tiempo de cliente menos el tiempo dentro de las llamadas a modelo:

| Cómo arrancó la ejecución | Tiempo de cliente, p50 | Tiempo de modelo, p50 | Agregado por el servidor, p50 |
|---|---|---|---|
| `runs.wait`, jobs por defecto | 5,486 ms | 4,473 ms | 1,014 ms |
| `runs.create`, luego `runs.join`, jobs por defecto | 5,443 ms | 4,429 ms | 1,015 ms |
| `runs.wait`, 10 jobs | 5,139 ms | 4,443 ms | 661 ms |
| `runs.create`, luego `runs.join`, 10 jobs | 5,087 ms | 4,385 ms | 651 ms |

Casi todo el tiempo agregado vino antes de la primera llamada a modelo. Esa espera fue de unos 1,003 ms con el defecto, y de 641 a 651 ms con 10 jobs. Parte es la cola del runtime en memoria, que duerme 0.5 s en cada poll cuando no encuentra ninguna ejecución {{code langgraph_runtime_inmem/ops.py}}. No rastreamos el resto. Lee este piso como una propiedad de `langgraph dev` en el pin. Un piso para `langgraph up` con Postgres y Redis viene en la próxima edición.

## Double texting

**Double texting:** una segunda ejecución en un thread mientras una primera ejecución de ese thread aún está corriendo. Agent Server elige una de cuatro estrategias multitask, y `enqueue` es el defecto {{docs langsmith/double-texting}}.

La página de las docs dice que el double texting es una feature del servidor, y el LangGraph open source no lo tiene {{docs langsmith/double-texting}}. [La sección 5.2](#s-checkpointers-and-threads) cubre los threads en un script.

El script del lab arranca la ejecución A del grafo `slow` por 4 s. Después de 1 s, envía la ejecución B de 2 s en el mismo thread, con una estrategia:

```listing
title: el segundo run de cada caso de double texting
source: capture/lab/T15-agent-server-x86/t15_drive.py
lang: python
note: Cortado a los dos runs y la espera entre ellos.
---
        r1 = await client.runs.create(tid, "slow", input={"seconds": 4, "label": f"{strategy}-A"})
        await asyncio.sleep(1.0)
…
            r2 = await client.runs.create(tid, "slow", input={"seconds": 2, "label": f"{strategy}-B"}, multitask_strategy=strategy)
```

**Medimos** cada estrategia una vez bajo `langgraph dev` en el guest del servidor x86. [La figura](#fig-8-1b) coloca cada nodo de ambas ejecuciones en un eje de tiempo.

```figure
id: fig-8-1b
kind: timeline
title: los nodos del run A y del run B bajo cada estrategia multitask
claim: reject rechazó el run B, enqueue lo corrió después de A, interrupt detuvo A y perdió su nodo sin terminar, y rollback borró A.
caption: Cada pista es un thread en el guest del servidor x86. Una barra llena es un nodo del run A, y una barra contorno es un nodo del run B. La línea rosa es el momento en que se envió el run B. De capture/lab/summary/agent-server-x86.json.
```

| Estrategia | Run B | Run A | Estado e historial al final |
|---|---|---|---|
| `reject` | rechazado con HTTP 409 | terminó con `success` | solo las escrituras de A, 4 entradas de historial |
| `enqueue` | esperó, y luego arrancó cuando A terminó | terminó con `success` | las escrituras de A, y luego de B, 8 entradas de historial |
| `interrupt` | arrancó al instante | status `interrupted` | solo las escrituras de B, 6 entradas de historial |
| `rollback` | arrancó al instante | borrado, y una lectura de él lanzó `NotFoundError` | solo las escrituras de B, 4 entradas de historial |

El rechazo de `reject` nombra las otras estrategias:

```listing
title: el rechazo de reject
source: capture/lab/T15-agent-server-x86/04-double-texting.jsonl
lang: text
note: La primera fila, cortada al segundo run.
---
{"exp": "T15", "part": "double_texting", "server": "dev-default", "strategy": "reject", "second_run": {"accepted": false, "type": "ConflictError", "http_status": 409, "body": "{\"detail\":\"Thread is already running a task. Wait for it to finish or choose a different multitask strategy.\"}"}, …
```

Las docs dicen que `interrupt` conserva el progreso de la primera ejecución hasta el punto del interrupt {{docs langsmith/double-texting}}. En nuestro caso, la ejecución A estaba dentro de su primer nodo, así que no tenía ningún step terminado que conservar. Su nodo nunca escribió, y el thread solo sostuvo la ejecución B. Una llamada a herramienta que hubiera arrancado en ese nodo no tendría resultado, de lo cual las docs también advierten. Elige `enqueue` para un thread de chat, y `reject` cuando un segundo mensaje deba esperar a que el usuario reintente.

## Qué envía langgraph dev a LangSmith

`langgraph dev` tracea cada ejecución cuando el entorno de la app enciende el tracing. **Medimos** esto en el Mac con una key de una cuenta LangSmith en el plan gratuito, en un entorno scratch. Las versiones fueron `langgraph-cli` 0.4.43, `langgraph-api` 0.18.0 y `langgraph-runtime-inmem` 0.38.0. Cinco ejecuciones de un agente Qwen3 4B a través del servidor respondieron todos bien.

- **Las ejecuciones.** La cuenta guardó 35 ejecuciones, 7 por cada ejecución del servidor. La root de cada trace se nombra `agent`, el id del grafo, y no `LangGraph`. Su id es el run id del servidor.
- **La metadata de la root.** Sostiene `thread_id`, `assistant_id`, `graph_id` y `run_attempt`. También sostiene `langgraph_api_version` 0.18.0, `langgraph_host` con el valor `self-hosted`, y `langgraph_plan` con el valor `enterprise`. `LANGSMITH_LANGGRAPH_API_VARIANT` es `local_dev`.
- **Las peticiones.** El proceso contactó un host, `api.smith.langchain.com`. Envizó 2 `GET /info` y 15 `POST /runs/multipart`, y ninguna petición para comprobar una license.

```listing
title: las peticiones de langgraph dev por cinco runs tracados
source: capture/lab/summary/langsmith-account-mac.json
lang: json
---
  "hosts": [
   "https://api.smith.langchain.com"
  ],
  "requests": {
   "GET /info 200": 2,
   "POST /runs/multipart 202": 15
  },
```

`langgraph-api` mete `truststore` en la capa SSL al importar, así que el servidor comprueba certificados con el trust store del sistema operativo {{code langgraph_api/server.py:11-17}}. En un sandbox que bloquea ese store, ningún trace llega a la API. `DISABLE_TRUSTSTORE=true` apaga la inyección, y nuestra ejecución registrada la usó. [La sección 8.2](#s-agent-chat-ui-in-front-of-langgraph-dev) pone un chat UI delante de este servidor, con el tracing apagado.

## langgraph up necesita una key

`langgraph up` construye la imagen de tu app desde `langchain/langgraph-api` y la arranca con Postgres y Redis. Antes de construir, imprime lo que necesita:

```listing
title: las primeras líneas de langgraph up
source: capture/lab/T15-agent-server-x86/08-up-start-excerpt.txt
lang: text
---
Starting Agent Server...
For local dev, requires env var LANGSMITH_API_KEY with access to LangSmith Agent Server.
For production use, requires a license key in env var LANGGRAPH_CLOUD_LICENSE_KEY.
```

En el guest del servidor x86, sin ninguna de las variables fijadas, la imagen se construyó, y ambas bases de datos reportaron healthy. El contenedor de API salió con código 3:

```listing
title: los contenedores después de langgraph up
source: capture/lab/T15-agent-server-x86/09-up-containers.txt
lang: text
---
t15app-langgraph-api-1 t15app-langgraph-api Exited (3) Less than a second ago
t15app-langgraph-redis-1 redis:6 Up 11 seconds (healthy)
t15app-langgraph-postgres-1 pgvector/pgvector:pg16 Up 11 seconds (healthy)
```

```listing
title: el log del contenedor de API
source: capture/lab/T15-agent-server-x86/10-up-license-excerpt.txt
lang: text
---
ValueError: License verification failed. Please ensure proper configuration:
- For local development, set a valid LANGSMITH_API_KEY for an account with LangGraph Cloud access in the environment defined in your langgraph.json file.
- For production, configure the LANGGRAPH_CLOUD_LICENSE_KEY environment variable with your LangGraph Cloud license key.
Review your configuration settings and try again. If issues persist, contact support for assistance.
```

Así que el servidor con Postgres y Redis no arranca sin una cuenta ni una license, ni siquiera en tu propia máquina.

Más tarde tuvimos una key de una cuenta LangSmith en el plan gratuito. Docker no estaba corriendo en el Mac, así que `langgraph up` se detuvo con `Error: Docker not installed or not running` y código de salida 2. Se detuvo antes de cualquier comprobación de la key.

El paquete `langgraph_license` de PyPI, que instala `langgraph-api` 0.18.0, devuelve true desde cada comprobación {{code langgraph_license/validation.py}}. La comprobación que falló arriba corre solo dentro de la imagen del servidor. Así que aún no sabemos si una key de una cuenta gratuita la pasa. La organización reportó `can_use_langgraph_cloud` como false y 0 deployments gratuitos. Eso es una pista de la API, no una prueba.

Las pruebas del stack completo del servidor vienen en la próxima edición, y [la sección 8.8](#s-limits-at-the-pin-and-what-comes-in-the-next-edition) las lista. Son un crash de worker, una caída de Redis o Postgres, exactly once en la cola de tareas, y lo que guarda Redis.

## langgraph deploy

Esta parte viene solo de las docs y del código. No corrimos `langgraph deploy`. El plan gratuito de nuestra cuenta reportó ningún deployment gratuito.

`langgraph deploy` crea la imagen, la sube a un registro administrado por LangSmith y crea o actualiza un Agent Server en un solo paso {{docs langsmith/cli}}. Sin Docker, sube el código fuente para que LangSmith cree la imagen. Según la documentación, el comando está en fase beta.

- **La key.** El comando lee `--api-key`, o `LANGGRAPH_HOST_API_KEY`, `LANGSMITH_API_KEY` o `LANGCHAIN_API_KEY` {{code libs/cli/langgraph_cli/deploy.py}}.
- **El tipo.** Un servidor nuevo es `serverless` a menos que pases `--agent-server-type dedicated` {{code libs/cli/langgraph_cli/deploy.py:116}}. Ese defecto está en el árbol del repo en langgraph 1.2.22, que es más nuevo que el wheel 0.4.43. El wheel fija su defecto en la opción de click. El árbol del repo también elige `dev` en un data plane sin scale to zero {{code libs/cli/langgraph_cli/deploy.py:1568-1570}}. El wheel no tiene esa regla. Solo aconseja `--agent-server-type dev` en un error 400 de AWS. La opción también acepta los nombres más viejos `dev` y `prod`. Las docs dicen que serverless escala a cero y tiene cold starts {{docs langsmith/cloud-platform-features}}.
- **Tu propio registry.** Un LangSmith self-hosted necesita `--push-to` para un registry que tú manejes, o `--image-uri` con un digest {{docs langsmith/cli}}.
- **Otros comandos.** `langgraph deploy list`, `deploy metrics` y `deploy listeners` leen lo que deployaste {{code libs/cli/langgraph_cli/deploy.py}}.

El advisory GHSA-8prr-f582-jqq3 dice que `langgraph deploy --verbose` imprimió el push token del registry en `langgraph-cli` 0.4.15 a 0.4.31. El pin, 0.4.43, está fuera de ese rango. Mantén `--verbose` fuera de los logs de CI de todos modos, porque imprime el output de build y push de Docker.

Sin una license, puedes servir el mismo agente desde tu propia app FastAPI. [La sección 9.1](#s-the-run-endpoint-and-its-stream) construye ese servicio, y [la sección 9.7](#s-workers-the-advisory-lock-and-cost) lo corre con varios workers y un lock de Postgres por thread.

```takeaways
- Arranca langgraph dev con --n-jobs-per-worker 10, y espera ninguna ganancia cuando el modelo atienda una llamada a la vez.
- Pasa recursion_limit en cada run, porque el defecto del servidor es 10007 bajo langgraph dev.
- Espera que langgraph dev agregue 0.6 a 1 s a cada run, antes de la primera llamada a modelo.
- Usa enqueue para threads de chat, y reject cuando un segundo mensaje deba esperar.
- Escribe nodos que puedan perder una escritura sin terminar antes de elegir interrupt o rollback.
- Fija LANGSMITH_API_KEY o LANGGRAPH_CLOUD_LICENSE_KEY antes de correr langgraph up.
- Busca el id del grafo, no LangGraph, para encontrar los traces de un run del servidor.
```

Sources: capture/lab/summary/langsmith-account-mac.json, capture/lab/T21-langsmith-account-mac/07-e5-dev-inspect.json, capture/lab/T21-langsmith-account-mac/07-e5-dev-netlog.jsonl, capture/lab/T21-langsmith-account-mac/07-e5-dev-runs.jsonl, capture/lab/T21-langsmith-account-mac/07-e5-up.txt, capture/lab/T21-langsmith-account-mac/07-e5-server-venv-freeze.txt, capture/lab/T21-langsmith-account-mac/01-account-probe.json, capture/lab/T21-langsmith-account-mac/_scripts/t21_e5_client.py, capture/lab/T21-langsmith-account-mac/_scripts/t21_e5_inspect.py; langgraph_api/server.py and langgraph_license/validation.py at langgraph-api 0.18.0; capture/lab/summary/agent-server-x86-real.json, capture/lab/T15-agent-server-x86-real/01-recursion.jsonl, capture/lab/T15-agent-server-x86-real/02-load.jsonl, capture/lab/T15-agent-server-x86-real/03-floor.jsonl, capture/lab/T15-agent-server-x86-real/04-workers.jsonl, capture/lab/T15-agent-server-x86-real/t15r_drive.py, capture/lab/T15-agent-server-x86-real/t15rapp/graphs.py, capture/lab/summary/agent-server-x86.json, capture/lab/T15-agent-server-x86/02-recursion.jsonl, capture/lab/T15-agent-server-x86/03-workers.jsonl, capture/lab/T15-agent-server-x86/04-double-texting.jsonl, capture/lab/T15-agent-server-x86/08-up-start-excerpt.txt, capture/lab/T15-agent-server-x86/09-up-containers.txt, capture/lab/T15-agent-server-x86/10-up-license-excerpt.txt, capture/lab/T15-agent-server-x86/t15_drive.py, capture/lab/T15-agent-server-x86/t15app/graphs.py, capture/lab/T15-agent-server-x86/t15app/langgraph.json; libs/cli/langgraph_cli/cli.py and libs/cli/langgraph_cli/deploy.py at langgraph-cli 0.4.43; langgraph_api/utils/config.py and langgraph_api/cli.py at langgraph-api 0.18.0; langgraph_runtime_inmem/ops.py at langgraph-runtime-inmem 0.38.0; docs.langchain.com at docs commit 04d4d4a (langsmith/cli, langsmith/env-var-cloud, langsmith/agent-server-scale, langsmith/double-texting, langsmith/cloud-platform-features, oss/python/langchain/agents); advisory GHSA-8prr-f582-jqq3.