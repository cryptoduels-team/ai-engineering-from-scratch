# LangSmith tracing

> Las trazas añadieron unos 6 ms por ejecución real del agente y LangChain envió todas las ejecuciones a la API de LangSmith incluso con `enabled="local"`.

Enciendes el tracing para ver por qué un agente llamó la herramienta equivocada. Más tarde el endpoint de LangSmith se cae, y tu script nocturno espera en la salida, y no sale si el endpoint se cuelga. Cambias a `tracing_context(enabled="local")` para mantener los datos en tu máquina, y el cliente aún envía las ejecuciones del agente a tu cuenta.

Al terminar esta sección puedes encender y apagar el tracing, y leer el árbol de ejecuciones que guarda el servidor. También puedes predecir qué le cuesta el tracing a una ejecución, cuándo un trace se vuelve legible, y qué mantiene un trace.

## Cómo se enciende el tracing

**Trace:** un árbol de ejecuciones de una llamada de más alto nivel. Cada ejecución tiene un nombre, un run type, entradas, salidas, un error y sus ejecuciones hijas.

**Run tree:** el objeto en memoria de una ejecución, `RunTree` en `langsmith`. El cliente envía cada run tree a la API de LangSmith.

Las docs encienden el tracing para LangChain con dos variables: `LANGSMITH_TRACING=true` y `LANGSMITH_API_KEY` {{docs langsmith/observability-quickstart}}. Una cuenta fuera de EE. UU. también fija `LANGSMITH_ENDPOINT`. El SDK decide en cada llamada con `tracing_is_enabled()`, en este orden {{code src/langsmith/utils.py}}. Lee cada variable una vez por proceso y la cachea, así que fija las variables antes de la primera llamada:

1. El valor del `tracing_context` actual, cuando no es `None`.
2. True cuando hay un run tree padre activo.
3. Un valor global fijado con `langsmith.configure`.
4. La variable `LANGSMITH_TRACING_V2` o `LANGCHAIN_TRACING_V2`, y cuando ninguna esté fijada, `LANGSMITH_TRACING` o `LANGCHAIN_TRACING`. Solo el string exacto `true` enciende el tracing.

`langsmith` es una dependencia de `langchain-core`, así que todo agente tiene el SDK. Sin ninguna variable fijada, una función `traceable` es una llamada plana, y no existe run tree:

```listing
title: traceable con el tracing apagado
source: capture/out/42-langsmith.txt
lang: json
---
{
  "tracing_is_enabled()": false,
  "result": {
    "answer": "value-for-alpha"
  }
}

get_current_run_tree() inside the call: None
```

Dentro de `tracing_context(enabled="local")`, la misma función construye un run tree. El kit le da el árbol a un callback `on_end` y lo registra. La ejecución hija `lookup` comparte el trace id de su padre, y su `dotted_order` empieza con el orden del padre:

```listing
title: el run hijo de un trace local
source: capture/out/42-langsmith.txt
lang: json
note: El run hijo, cortado a sus campos de identidad.
---
      "name": "lookup",
      "run_type": "tool",
      "id": "<uuid-2>",
      "trace_id": "<uuid-1>",
      "parent_run_id": "<uuid-1>",
      "dotted_order": "<dotted-time><uuid-1>.<dotted-time><uuid-2>",
```

## El árbol que guarda el servidor

Una ejecución de LangChain genera un árbol más profundo. Cada nodo del grafo representa una ejecución de una cadena y cada hoja, una llamada. [La sección 1.3](#s-one-create-agent-run) ilustra el árbol de un turno del agente.

**Medimos** el árbol en la API hospedada con una cuenta nueva en el plan gratuito, desde el Mac. El agente fue `create_agent` con Qwen3 4B en Ollama y una herramienta `add`. Leímos un trace guardado de vuelta con el cliente. Sostuvo 7 ejecuciones, con los mismos nombres que había recibido el grabador local:

| Run | Tipo | Padre | Tags | Tokens |
|---|---|---|---|---|
| `LangGraph` | chain | ninguno | ninguno | 574 |
| `model` | chain | `LangGraph` | `graph:step:1` | 278 |
| `ChatOllama` | llm | `model` | `seq:step:1` | 278 |
| `tools` | chain | `LangGraph` | `graph:step:2` | 0 |
| `add` | tool | `tools` | `seq:step:1` | 0 |
| `model` | chain | `LangGraph` | `graph:step:3` | 296 |
| `ChatOllama` | llm | `model` | `seq:step:1` | 296 |

La raíz sostiene la suma de los tokens, 545 in y 29 out. `first_token_time` se fija en la raíz, en cada ejecución `model` y en cada ejecución `llm`. `total_cost` es null en cada ejecución, porque el servidor no tiene precio para un modelo de Ollama.

La metadata de una ejecución `llm` sostiene `ls_provider`, `ls_model_name`, `ls_temperature` y las claves `langgraph_*` de su nodo. El cliente también copia `LANGSMITH_PROJECT` y `LANGSMITH_TRACING` en la metadata de cada ejecución. `extra.runtime` sostiene las versiones del SDK y de la librería y el string de plataforma de la máquina.

El mismo árbol aparece en la vista de trace de la app web de LangSmith. [La figura](#fig-7-6d) redibuja uno de las 30 ejecuciones con trazas contra la API hospedada que se miden abajo. El agente pidió `add(a=305, b=18)` y respondió 323 en 6.13 s. Las dos llamadas a modelo tomaron 3.33 s y 2.79 s, y la llamada a herramienta tomó menos de 0.01 s.

```figure
id: fig-7-6d
kind: tree
title: un run de agente tracado en la vista de trace de LangSmith
claim: Un run de create_agent de Qwen3 4B, raíz LangGraph con 6 hijos: dos llamadas a modelo toman 3.33 y 2.79 s de 6.13 s.
caption: Lee el run tree de la izquierda de arriba hacia abajo, y los mensajes del run raíz a la derecha. Redibujado de una captura de la vista de trace en el plan gratuito hospedado. El run es la fila 58 de capture/lab/T21-langsmith-account-mac/02-e1-timing.jsonl.
```

## El valor "local" envía runs de LangChain

`tracing_context` acepta `True`, `False`, `None` y el string `"local"` para `enabled` {{code src/langsmith/run_helpers.py}}. El docstring de `langsmith.configure` describe los cuatro valores {{code src/langsmith/run_trees.py}}. `True` tracea y envía, `False` apaga el tracing, `None` lee el entorno, y `"local"` tracea y mantiene los datos locales. El código `traceable` de `langsmith` sostiene esa promesa. Envía una ejecución solo cuando el valor es `True` {{code src/langsmith/run_helpers.py}}.

El código de LangChain no lo hace. El callback manager de `langchain-core` pregunta `tracing_is_enabled()` y trata cualquier respuesta truthy como encendido {{code libs/core/langchain_core/callbacks/manager.py}}. El string `"local"` es truthy, así que el manager agrega un `LangChainTracer`, y ese tracer envía cada ejecución {{code libs/core/langchain_core/tracers/context.py}}. [La figura](#fig-7-6c) sigue ambos caminos.

```figure
id: fig-7-6c
kind: sequence
title: qué mantiene y qué envía tracing_context(enabled="local")
claim: Una función traceable en un contexto local conserva su run tree, un agente envía 14 peticiones, y enabled=False con collect_runs no envía ninguna.
caption: Lee las filas de arriba hacia abajo. Las filas 1 y 2 son una función traceable, y las filas 3 a 5 son un agente en el mismo contexto. Las filas 6 y 7 son el agente con el tracing apagado. De capture/out/42-langsmith.txt.
```

El kit envuelve un turno de agente en un trace local, con un cliente cuya HTTP session registra cada petición y nada más:

```listing
title: un turno de agente dentro de tracing_context(enabled="local")
source: capture/out/42-langsmith.txt
lang: json
note: Las peticiones de los runs traceables, y luego las peticiones del turno de agente.
---
HTTP requests the client received for the traceable runs:
{}
…
HTTP requests the client received, by method and path:
{
  "PATCH /runs/<run-id>": 7,
  "POST /runs": 7
}
```

**Medimos** el mismo caso contra la API hospedada en el Mac, con `langsmith` 0.14.17 y `langchain-core` 1.8.0. El proceso tenía una key y un nombre de proyecto, y `LANGSMITH_TRACING` estaba sin fijar. Tres ejecuciones de agente dentro de `"local"` también llamaron una función `traceable` cada uno. Las 21 ejecuciones de LangChain llegaron al servidor, en 7 multipart posts. El servidor creó el proyecto `aiefs-lc101-local` para ellos. La función `traceable` no envió nada:

```listing
title: lo que el servidor guardó por tres runs de agente dentro de enabled="local"
source: capture/lab/summary/langsmith-account-mac.json
lang: json
---
  "agent_runs": 3,
  "env": [
   "LANGSMITH_API_KEY",
   "LANGSMITH_PROJECT"
  ],
  "multipart_posts": 7,
  "project": "aiefs-lc101-local",
  "project_created": true,
  "stored_runs": {
   "chain LangGraph": 3,
   "chain model": 6,
   "chain tools": 3,
   "llm ChatOllama": 6,
   "tool add": 3
  },
  "traceable_name": "t21_local_traceable",
  "traceable_stored": 0
```

Así que `"local"` no mantiene nada local para un agente, ni siquiera en una cuenta real. Presentamos un reporte en `langchain-ai/langchain` como #41870.

**Medimos** el mismo caso antes contra un grabador local en el Mac, sin endpoint, sin key, y con `LANGSMITH_TRACING=false`. La ejecución del agente intentó llegar al host por defecto. Habíamos reemplazado la capa HTTP, así que nada salió de la máquina:

```listing
title: las peticiones de un run de agente local sin entorno
source: capture/lab/summary/tracing-mac-real.json
lang: json
---
   "case": "local:agent:patched-requests",
   "env": [
    "LANGSMITH_TRACING"
   ],
   "local_trees": 0,
   "request_count": 4,
   "requests": [
    "GET https://api.smith.langchain.com/info",
    "POST https://api.smith.langchain.com/runs/multipart",
    "POST https://api.smith.langchain.com/runs/multipart",
    "POST https://api.smith.langchain.com/runs/multipart"
   ],
   "tracing_is_enabled": "local"
```

Así que un proceso sin ninguna key aún intenta enviar. Envolver el agente en `traceable` no ayudó, porque las ejecuciones de LangChain debajo de él aún salieron.

## Qué mantiene un trace en tu máquina

En el pin, ninguna variable de entorno y ningún valor de `enabled` mantiene las ejecuciones de LangChain locales mientras el tracing está encendido. Usa una de estas en su lugar:

- **Apaga el tracing para el código de LangChain.** Envuelve la llamada en `tracing_context(enabled=False)`. El valor del contexto viene primero en el orden de arriba, así que gana sobre un contexto `"local"` externo y sobre cada variable. Dejar `LANGSMITH_TRACING` sin fijar no es suficiente, porque `LANGSMITH_TRACING_V2`, `LANGCHAIN_TRACING_V2` o un contexto externo aún pueden encender el tracing.
- **Colecciona las ejecuciones en memoria.** `collect_runs()` de `langchain_core.tracers.context` agrega un colector que conserva cada ejecución terminada, con el tracing encendido o apagado.
- **Corre tu propio endpoint.** Fija `LANGSMITH_ENDPOINT` a un servidor LangSmith en tu propia máquina o red. Entonces las ejecuciones salen del proceso y se quedan contigo.
- **Usa `"local"` solo para código `traceable`.** Mantiene las ejecución trees de funciones que no llaman código de LangChain.

El kit corre el agente con el tracing apagado dentro de un contexto `"local"` externo, y colecciona las ejecuciones:

```listing
title: tracing_context(enabled=False) con collect_runs
source: capture/out/42-langsmith.txt
lang: json
---
collect_runs().traced_runs:
[
  "llm ChatOllama",
  "tool add",
  "llm ChatOllama",
  "chain LangGraph"
]

HTTP requests the client received:
{}
```

`traced_runs` sostiene la ejecución top de cada árbol de callback en el orden en que terminaron. La ejecución `LangGraph` sostiene las ejecuciones de nodo como sus hijos. El cliente no recibió nada.

## Lo que le cuesta el tracing a una ejecución

La página de producto de LangSmith dice que el SDK envía traces en background y que el rendimiento nunca se ve afectado {{site langchain.com/langsmith/observability}}.

**Medimos** el agente contra la API hospedada en el Mac, 30 ejecuciones con el tracing encendido y 30 con él apagado, intercalados en un proceso. Cada ejecución respondió bien. Tomamos el tiempo fuera del modelo: el wall time menos el tiempo que Ollama reportó por sus dos respuestas. Dejamos fuera la primera ejecución con traza, que gastó 121 ms fuera del modelo.

- **Tracing apagado.** La ejecución mediana gastó 10.9 ms fuera del modelo.
- **Tracing encendido.** La ejecución mediana gastó 16.9 ms fuera del modelo.
- **La diferencia.** Las medianas difieren en 5.9 ms. Un bootstrap de 10,000 remuestreos da un intervalo del 95% de 3.5 a 8.6 ms.

El wall time mediano fue 11.66 s apagado y 11.78 s encendido. Otro agente usó el mismo modelo de Ollama durante el lote, así que el tiempo del modelo se movió por segundos. No leas ningún resultado del wall time.

**Medimos** el costo primero contra un grabador local en el Mac, que respondía al instante. Un proceso corrió 122 ejecuciones y encendió y apagó el tracing en cada ejecución alternada. Dejamos fuera los dos primeros, lo que deja 60 ejecuciones por condición. [La figura](#fig-7-6) muestra cada ejecución.

```figure
id: fig-7-6
kind: chart
title: tiempo fuera del modelo de un run de agente con el tracing apagado y encendido
claim: El tracing subió el tiempo mediano fuera del modelo de 17.7 ms a 26.3 ms, 7.4 ms en pares, unos 1.1 ms por cada run trazado.
caption: Cada punto es un run de agente en el Mac, 60 por condición, intercalados en un proceso. La línea negra es la mediana. El endpoint era un grabador local que respondía al instante. De capture/lab/summary/tracing-mac-real.json.
```

Con el grabador, el tracing agregó 7.4 ms en pares de ejecuciones. Eso está cerca de los 5.9 ms contra la API hospedada. Al lado de una llamada a modelo, 6 ms es poco. No es cero, y la primera llamada de un proceso de vida corta paga más.

Con el grabador, la primera ejecución de seis de siete procesos tracados gastó 83 a 243 ms fuera del modelo. En su primera ejecución con traza, el cliente arranca y pide al endpoint sus settings.

Una tercera condición tracada fijó `LANGCHAIN_CALLBACKS_BACKGROUND=false`, en tres procesos de 21 ejecuciones contra el grabador. Las docs dicen que `false` hace esperar los callbacks {{docs langsmith/trace-with-langchain}}, pero ningún código en `langchain-core` 1.8.0 ni `langsmith` 0.14.17 lo lee. Solo dos paquetes lo nombran. `langgraph-cli` lo lista como reservado en su comando de deploy {{code libs/cli/langgraph_cli/deploy.py:76}}, que es la línea 71 en el wheel 0.4.43. `langgraph-api` 0.18.0 lo fija en `true` para su worker JS {{code langgraph_api/js/remote.py:119}}. Ningún código Python lo lee.

Así que esa condición corrió el mismo código que el tracing encendido. Corrieron en procesos separados bajo una carga de 4.6 a 27.5, así que no leímos ningún efecto de sus tiempos. El registro guarda las docs y el código como D111.

## Cuándo un trace se vuelve legible

`invoke` devuelve antes de que el servidor tenga el trace. El cliente envía las ejecuciones desde un thread en background, y el servidor los guarda después.

**Medimos** el retraso en las 30 ejecuciones con trazas contra la API hospedada. Después de que cada `invoke` devolvió, el script llamó `read_run` sobre la raíz cada 0.25 s, más el tiempo de cada lectura. Así que la resolución la fijan el sondeo y las lecturas, y los números de abajo son estimaciones:

| Evento | Mediana | p90 | Max |
|---|---|---|---|
| la ejecución raíz se puede leer | 1.46 s | 2.06 s | 3.57 s |
| la raíz tiene su end time y sus outputs | 5.63 s | 7.78 s | 10.49 s |

Ningún sondeo expiró. Una prueba que lee su propio trace justo después de una ejecución debe esperar. Sondea el end time, y permite al menos 10 s.

## Qué envía el cliente

**Medimos** cada petición de las 30 ejecuciones con trazas contra la API hospedada. El cliente envió solo `POST /runs/multipart`, tres posts por ejecución con traza, y cada uno recibió status 202. No envió ningún `PATCH` ni ningún `POST /runs`. Las únicas otras peticiones fueron dos `GET /info`, una por cada cliente en el proceso:

```listing
title: las peticiones de 30 runs tracados a la API hospedada
source: capture/lab/summary/langsmith-account-mac.json
lang: json
---
  "requests": {
   "GET /info 200": 2,
   "POST /runs/multipart 202": 90
  },
  "responses_with_rate_limit_headers": 0,
```

Cada post llevaba `Content-Encoding` y los headers `X-Pre-Compressed-Size` y `X-Post-Compressed-Size`. El cliente comprime con zstd cuando el `/info` del servidor lo habilita {{code src/langsmith/_internal/_background_thread.py:572}} {{code src/langsmith/client.py:3599}}. El `/info` hospedado fijó `zstd_compression_enabled` en true. Ninguna respuesta llevaba un header de rate limit.

La página de usage de las docs dice que el SDK agrupa hasta 100 ejecuciones de una session en una llamada a API {{docs langsmith/usage-and-billing}}. Con el grabador local y un modelo real, cada post sostuvo 1 a 4 ejecuciones, sobre todo 3 o 4. El cliente envió lo que tenía mientras el modelo corría. Contra un grabador que tomó 2 s por petición, un post sostuvo hasta 18 ejecuciones.

El kit apaga el batching con `auto_batch_tracing=False`, así que muestra un `POST /runs` y un `PATCH` por cada ejecución. El cliente por defecto no envía esa forma.

## Cuando el endpoint falla

La misma página de producto dice que tu agente sigue corriendo normalmente durante un incidente de LangSmith {{site langchain.com/langsmith/observability}}. Las docs de tracing advierten que el proceso puede terminar antes de que se envíen todos los traces {{docs langsmith/trace-with-langchain}}.

**Medimos** un proceso de 50 ejecuciones de agente de Qwen3 4B, 350 ejecuciones con trazas, para cada estado de un grabador local en el Mac. Un grabador puede fallar a demanda, y la API hospedada no. [La figura](#fig-7-6b) muestra el tiempo desde la última ejecución hasta la salida del proceso.

```figure
id: fig-7-6b
kind: chart
title: segundos desde el último run hasta la salida del proceso, por endpoint
claim: Cada run de agente respondió en cada caso, un endpoint que falla sostuvo la salida por 9.9 a 17.1 segundos, y uno colgado mantuvo el proceso vivo.
caption: Cada punto es un proceso de 50 runs de agente de Qwen3 4B en el Mac. La fracción sobre un punto son los runs tracados que llegaron al endpoint. El endpoint colgado es una flecha, porque matamos ese proceso a los 300 s. De capture/lab/summary/tracing-mac-real.json.
```

- **Las ejecuciones.** En cada caso, las 50 ejecuciones de agente devolvieron la respuesta correcta y no lanzaron ningún error. El reclamo se sostiene para las ejecuciones.
- **Un endpoint que está caído.** La salida esperó 9.9 s, y ninguno de las 350 ejecuciones llegó.
- **Un endpoint que devuelve 500.** El cliente envió 132 posts, reintentos incluidos, y la salida esperó 17.1 s. Las 350 ejecuciones llegaron al endpoint, y este rechazó cada uno.
- **Un endpoint que acepta y nunca responde.** El proceso no salió por su cuenta. Lo matamos después de 300 s, 208 s después de su última ejecución. Para entonces 50 de las 350 ejecuciones habían llegado al endpoint, en 6 posts de esas mismas 50 ejecuciones.
- **Un endpoint lento.** Con 2 s por petición, la salida esperó 3.7 s, y llegaron las 350 ejecuciones.

En el pin, la salida esperó por los traces, así que la advertencia de las docs no aplicaba a un endpoint que funciona. El costo se movió a la salida, donde un script, una ejecución de prueba o un handler serverless lo paga. Llama `wait_for_all_tracers()` de `langchain_core.tracers.langchain` en un punto que elijas. Después de ella, la salida tomó 0.4 s. El flush mismo tomó 68 ms contra un grabador que funciona y 4.0 s contra uno lento.

## Los límites que reporta la cuenta

El cliente lee sus settings de batch de `GET /info`, y el servidor también reporta sus límites ahí. **Medimos** lo que la API hospedada devolvió a la cuenta nueva en el plan gratuito, con peticiones GET solo:

```listing
title: los settings de batch y los límites en GET /info de la API hospedada
source: capture/lab/summary/langsmith-account-mac.json
lang: json
note: Los settings de batch, y luego las flags de la instancia.
---
  "batch_ingest_config": {
   "scale_down_nempty_trigger": 4,
   "scale_up_nthreads_limit": 16,
   "scale_up_qsize_trigger": 1000,
   "size_limit": 100,
   "size_limit_bytes": 20971520,
   "use_multipart_endpoint": true
  },
…
   "max_longlived_ttl_days": 180,
   "per_project_retention_enabled": false,
   "trace_tier_duration_days": {
    "longlived": 400,
    "shortlived": 14
   },
   "trace_tree_max_runs": 1000,
```

- **Un batch.** Un post sostiene a lo más 100 ejecuciones y 20 MiB, y el cliente usa el endpoint multipart.
- **Un trace.** Un trace sostiene a lo más 1,000 runs. Un deep agent que buclea por mucho tiempo puede alcanzarlo.
- **Retention.** El tier por defecto de los traces nuevos es `shortlived`, fijado por el sistema. `/info` da 14 días para él y 400 para `longlived`. La flag `max_longlived_ttl_days` dice 180, y los valores permitidos van de 30 a 400. No encontramos cuál aplica. La retention por proyecto estaba apagada.
- **Rate limits.** Ninguna respuesta llevaba un header de rate limit. `/usage-limits` devolvió una lista vacía, y los campos de rate limit de la organización eran null.
- **El plan.** La organización permitía un workspace y una identidad.

`GET /sessions` respondió con un header `deprecation` y una fecha `sunset` de 1 de julio de 2027, y nombró `/api/v2/sessions` como sucesor. El SDK avisa que `list_runs` está deprecado después del 31 de enero de 2027, y el código marca `read_run` del mismo modo {{code src/langsmith/client.py:4063}}. El código que lee o lista runs necesita una llamada nueva antes de entonces. No enviamos datos suficientes para alcanzar ninguno de estos límites.

```takeaways
- Envuelve el código de LangChain en tracing_context(enabled=False) cuando sus traces deban quedarse en la máquina.
- Usa collect_runs para conservar los runs de un agente en memoria sin un endpoint de LangSmith.
- Llama wait_for_all_tracers() antes de que salga un script o un handler.
- Sondea el end time de un run raíz antes de que una prueba lea su trace.
- Espera que el primer run tracado de cada proceso nuevo gaste unos 120 ms fuera del modelo.
- Fija un timeout en el job que corre un script tracado, porque un endpoint colgado bloquea la salida.
```

Sources: capture/s_integrations.py, capture/out/42-langsmith.txt; capture/lab/summary/langsmith-account-mac.json, capture/lab/T21-langsmith-account-mac/02-e1-timing.jsonl, capture/lab/T21-langsmith-account-mac/02-e1-timing-requests.jsonl, capture/lab/T21-langsmith-account-mac/03-e1-tree.jsonl, capture/lab/T21-langsmith-account-mac/03b-e1-local.json, capture/lab/T21-langsmith-account-mac/01-account-probe.json, capture/lab/T21-langsmith-account-mac/_scripts/t21_e1_trace.py, capture/lab/T21-langsmith-account-mac/_scripts/t21_probe.py; capture/lab/summary/tracing-mac-real.json, capture/lab/TRC-tracing-mac-real/04-interleave-summary.jsonl, capture/lab/TRC-tracing-mac-real/03-latency-summary.jsonl, capture/lab/TRC-tracing-mac-real/01-failure-summary.jsonl, capture/lab/TRC-tracing-mac-real/02-tracing-context-local.jsonl, capture/lab/TRC-tracing-mac-real/trc_child_real.py, capture/lab/TRC-tracing-mac-real/trc_driver.py; src/langsmith/utils.py, src/langsmith/run_helpers.py, src/langsmith/run_trees.py, src/langsmith/client.py, and src/langsmith/_internal/_background_thread.py at langsmith v0.14.17; libs/core/langchain_core/callbacks/manager.py, libs/core/langchain_core/tracers/context.py, and libs/core/langchain_core/tracers/langchain.py at langchain==1.5.0; libs/cli/langgraph_cli/deploy.py at langgraph 1.2.22; langgraph_api/js/remote.py at langgraph-api 0.18.0; docs.langchain.com at docs commit 04d4d4a (langsmith/observability-quickstart, langsmith/trace-with-langchain, langsmith/usage-and-billing); the product page www.langchain.com/langsmith/observability, read 2026-11-14; issue langchain-ai/langchain#41870.