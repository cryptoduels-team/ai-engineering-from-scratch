# Evaluación con LangSmith

> `evaluate` de `langsmith` 0.14.17 construye un experimento desde un dataset y tus evaluadores, y con `upload_results=False` aún envía cada ejecución de agente.

Cambias el system prompt de un agente y quieres saber si aún responde tus veinte preguntas de prueba. Las docs te mandan a LangSmith, que necesita una cuenta y una key. Quieres correr la misma comprobación en tu laptop primero, y luego como un experimento en tu cuenta.

Al terminar esta sección puedes correr `evaluate` con evaluadores locales y sin cuenta, y leer sus filas. También puedes predecir qué crea cada modo de `evaluate` en una cuenta, y qué necesita el plugin de pytest.

## Las partes de una evaluación

**Example:** una entrada con su output de referencia. Un `langsmith.schemas.Example` tiene `inputs`, `outputs`, un id y el id de su dataset.

**Target:** la función que pruebas. `evaluate` la llama con las entradas de cada ejemplo y registra lo que devuelve.

**Evaluador:** una función que puntúa una fila. Devuelve un dict con un `key` y un `score`.

**Summary evaluator:** una función que puntúa todas las filas de un experimento a la vez, como una accuracy.

**Experimento:** una llamada de `evaluate` sobre un conjunto de ejemplos. Las docs dicen que cada llamada crea un experimento {{docs langsmith/evaluate-llm-application}}.

La función es `evaluate(target, /, data=None, evaluators=None, summary_evaluators=None, ...)` {{code src/langsmith/evaluation/_runner.py}}. `data` puede ser el nombre de un dataset en LangSmith, una lista de ejemplos, o un generador de ejemplos. `max_concurrency` vale 0 por defecto, lo que corre las filas una por una. `num_repetitions` corre cada ejemplo más de una vez. `upload_results` vale `True` por defecto. Para jobs grandes, las docs recomiendan `aevaluate` con un `max_concurrency` más alto {{docs langsmith/evaluate-llm-application}}.

Un evaluador toma sus argumentos por nombre. Los nombres que puede usar son `run`, `example`, `inputs`, `outputs`, `reference_outputs` y `attachments` {{code src/langsmith/evaluation/evaluator.py}}. Un summary evaluator toma listas de los mismos valores para todas las filas.

## evaluate sin cuenta

Con `upload_results=False`, `evaluate` no crea ningún experimento en LangSmith y no envía resultados. El kit lo corre con una lista de tres ejemplos y su propio cliente. Ese cliente tiene `auto_batch_tracing=False`, y su HTTP session registra cada petición. El target suma dos números, y está mal a propósito cuando `a` es 4:

```listing
title: un target y dos evaluadores locales
source: capture/s_integrations.py
lang: python
---
    def adder(inputs: dict) -> dict:
        return {"sum": inputs["a"] + inputs["b"] + (1 if inputs["a"] == 4 else 0)}

    def exact(outputs: dict, reference_outputs: dict) -> dict:
        return {"key": "exact", "score": outputs["sum"] == reference_outputs["sum"]}

    def accuracy(outputs: list, reference_outputs: list) -> dict:
        hits = sum(o["sum"] == r["sum"] for o, r in zip(outputs, reference_outputs))
        return {"key": "accuracy", "score": hits / len(outputs)}
```

`evaluate` devuelve las filas a medida que lo iteras. Cada fila sostiene el ejemplo, la ejecución del target y el resultado de cada evaluador. La segunda fila falló, y el summary evaluator puntuó dos de tres:

```listing
title: la fila fallida, el summary y las peticiones
source: capture/out/42-langsmith.txt
lang: json
note: La segunda de tres filas, y luego el summary evaluator y el conteo de peticiones.
---
  {
    "inputs": {
      "a": 4,
      "b": 4
    },
    "outputs": {
      "sum": 9
    },
    "reference": {
      "sum": 8
    },
    "scores": {
      "exact": false
    }
  },
…
summary evaluators:
{
  "accuracy": 0.6666666666666666
}

HTTP requests the client received:
{}
```

El cliente del kit no recibió nada. `evaluate` avisó que `upload_results` está en beta. También imprimió `Starting evaluation of experiment: %s` con un nombre aleatorio después. El código pasa el string de formato y el nombre a `print` como dos argumentos {{code src/langsmith/evaluation/_runner.py}}. El kit enmascara el nombre aleatorio.

Ese conteo vacío pertenece al cliente del kit. Cuando no pasas cliente, `evaluate` toma el cliente por defecto cacheado {{code src/langsmith/evaluation/_runner.py:1084}}. Ese cliente envía una petición propia, como muestra la ejecución del lab abajo.

## Un target de agente envía sus ejecuciones

`evaluate` corre el target dentro de `tracing_context`, con `enabled` fijado en `"local"` cuando `upload_results` es false {{code src/langsmith/evaluation/_runner.py:1945}}. [La sección 7.6](#s-langsmith-tracing) muestra qué le hace `"local"` a LangChain: el callback manager lo lee como encendido y envía cada ejecución. Así que un target de agente envía sus ejecuciones incluso con `upload_results=False`. El cliente del kit envía cada ejecución sin batching, como un POST y un PATCH:

```listing
title: un target create_agent con upload_results=False y el cliente del kit
source: capture/out/42-langsmith.txt
lang: json
note: El conteo de peticiones después de una fila del target de agente.
---
HTTP requests the client received:
{
  "PATCH /runs/<run-id>": 7,
  "POST /runs": 7
}
```

La fila puntuó `false`. Qwen3 4B respondió `2 + 3 = 5.`, y el evaluador `same_answer` compara el texto con la referencia `The sum is 5.`. Una coincidencia exacta falla a un modelo real que está bien, así que puntúa el número, o usa un judge.

[La figura](#fig-7-7) pone los dos targets lado a lado, con el cliente del kit.

```figure
id: fig-7-7
kind: comparison
title: evaluate con upload_results=False en dos targets
claim: Con upload_results=False y el cliente del kit, una función plana no envía nada, mientras que un target create_agent envía sus siete runs de LangChain.
caption: Lee cada columna desde los ejemplos arriba hasta lo que recibió el cliente. La caja rosa son las peticiones que envió el target de agente. El cliente del kit envía un POST y un PATCH por cada run. De capture/out/42-langsmith.txt.
```

**Medimos** la misma llamada con el cliente por defecto en el guest del servidor x86 con un agente Qwen3 4B, contra un grabador local. No pasamos cliente y dejamos `LANGSMITH_TRACING` sin fijar. Cada condición corrió en 5 procesos nuevos, con un ejemplo cada uno. El agente produjo 7 ejecuciones de LangChain. Cada proceso de una condición envió las mismas peticiones:

| Target | Entorno | Peticiones en cada uno de 5 procesos |
|---|---|---|
| `create_agent` | `LANGSMITH_ENDPOINT` fijado a un grabador local | un `GET /info`, y luego tres `POST /runs/multipart` que llevaron las 7 ejecuciones y 5 updates |
| `create_agent` dentro de `tracing_context(enabled=False)` | lo mismo | un `GET /info` |
| una función plana | lo mismo | un `GET /info` |
| `create_agent` | sin ninguna variable `LANGSMITH_` o `LANGCHAIN_` | las mismas cuatro peticiones, a `api.smith.langchain.com` |
| `create_agent` dentro de `tracing_context(enabled=False)` | sin variable | un `GET /info` a `api.smith.langchain.com` |

Cada fila puntuó `true`. El cliente por defecto no envió ninguna petición PATCH ni ningún `POST /runs`. Los updates fueron como partes patch dentro de los posts multipart. Sin entorno, reemplazamos la capa HTTP del proceso hijo, así que ninguna petición llegó al host por defecto:

```listing
title: las peticiones de un target de agente sin entorno, en un proceso
source: capture/lab/summary/evaluate-x86.json
lang: json
---
   "requests": [
    [
     "GET https://api.smith.langchain.com/info",
     "POST https://api.smith.langchain.com/runs/multipart",
     "POST https://api.smith.langchain.com/runs/multipart",
     "POST https://api.smith.langchain.com/runs/multipart"
    ],
```

El `GET /info` viene del thread de batch del cliente por defecto, que pide al endpoint sus settings {{code src/langsmith/_internal/_background_thread.py:553}}. Salió también para una función plana, así que no depende del target.

Las ejecuciones enviadas tenían dos defectos. La ejecución `LangGraph` tenía un parent id en los 10 procesos de agente, y el cliente nunca envió ese padre. El nombre de proyecto en las ejecuciones enviadas también difería del nombre que imprimió `evaluate`. La próxima parte muestra qué hace un servidor real con ambos.

## evaluate en una cuenta real

**Medimos** tres llamadas en el Mac contra la API hospedada, con una cuenta nueva en el plan gratuito. El dataset sostenía 10 sumas, y el target fue un agente Qwen3 4B. Los evaluadores fueron `exact`, una comprobación de código, y `judge`, un prompt piping a `ChatOllama` y un parser:

| Llamada | Lo que sostiene la cuenta después | Agent runs |
|---|---|---|
| `evaluate`, `upload_results=True` | un experimento ligado al dataset, 10 roots `Target` que cada una apunta a su ejemplo, y 20 filas de feedback | 70, bajo las roots |
| `evaluate`, `upload_results=False` | ningún experimento, y un proyecto nuevo con un nombre automático | 70, sin root |
| `aevaluate`, `upload_results=True`, `max_concurrency=2` | un experimento ligado al dataset, 10 roots `AsyncTarget`, y 20 filas de feedback | 70, bajo las roots |

Ambos scores fueron 10 de 10 en cada llamada. Las filas de feedback tenían las keys `exact` y `judge`, y `model` como su tipo de source. El judge dijo `CORRECT` en cada fila, y cada respuesta estuvo bien. Así que esta ejecución no muestra que el judge pueda encontrar una respuesta incorrecta.

Las dos llamadas que subieron también crearon un proyecto nombrado `evaluators`, sin prefijo. Sostiene una ejecución root por cada llamada de evaluador, 20 para `exact` y 20 para `judge`. `evaluate` lo nombra, y no puedes fijar el nombre desde la llamada.

### Lo que upload_results=False aún envía

Con `upload_results=False`, el cliente no envió ningún `POST /sessions`, así que no creó ningún experimento. Aun así leyó el dataset, y envió 31 multipart posts:

```listing
title: las peticiones de evaluate con upload_results=False en la API hospedada
source: capture/lab/summary/langsmith-account-mac.json
lang: json
---
   "requests": {
    "GET /datasets 200": 2,
    "GET /examples 200": 1,
    "GET /info 200": 2,
    "GET /sessions 200": 5,
    "POST /runs/multipart 202": 31
   },
```

Los posts llevaban las 70 ejecuciones de agente. El servidor los guardó en un proyecto que nadie nombró. La llamada también dio tres nombres a un experimento:

```listing
title: tres nombres para una llamada de evaluate con upload_results=False
source: capture/lab/summary/langsmith-account-mac.json
lang: json
---
  "false_names": {
   "experiment_name_returned": "healthy-coast-30",
   "printed": "Starting evaluation of experiment: %s aiefs-lc101-eval-false-3afa8db2",
   "project_with_the_runs": "abandoned-drink-3"
  },
```

- **El nombre impreso** usó el prefijo de la llamada, después del `%s` literal.
- **El nombre devuelto** en `experiment_name` del resultado no nombra ningún proyecto en la cuenta.
- **El proyecto con las ejecuciones** tiene un nombre aleatorio que le dio el servidor. No tiene prefijo, así que un filter sobre tu prefijo no lo encuentra.

Presentamos los nombres y el print en `langchain-ai/langsmith-python` como #106. Las ejecuciones vienen del modo `"local"`, que muestra [la sección 7.6](#s-langsmith-tracing) y reporta #41870.

### Runs huérfanos en el servidor

**Medimos** dónde terminaron las ejecuciones de la llamada `upload_results=False`. En 10 de 10 traces, la ejecución `LangGraph` tenía un parent id. Ese padre es la ejecución `Target`, que el cliente nunca envió:

```listing
title: los runs huérfanos de evaluate con upload_results=False
source: capture/lab/summary/langsmith-account-mac.json
lang: json
---
  "false_orphans": {
   "is_root_count": 0,
   "langgraph_runs_with_unsent_parent": 10,
   "project_runs": 70,
```

Una lectura de la root del trace lanzó `LangSmithNotFoundError`. Una lista del proyecto con `is_root=True` devolvió 0 runs. Así que la vista de root del proyecto no muestra nada, y las 70 ejecuciones aparecen solo como runs hijos. El judge envió sus propias ejecuciones a `evaluators` con un padre no enviado también. Ese proyecto sostiene 30 ejecuciones `RunnableSequence` por sus 20 roots de judge.

Así que `upload_results=False` no mantiene a un target de agente fuera de tu cuenta. Guarda las ejecuciones donde la vista de trace no los muestra. Envuelve el target en `tracing_context(enabled=False)`, como muestra la próxima parte, cuando ninguna ejecución deba salir. Envuelve la llamada al modelo dentro de un evaluador judge del mismo modo, porque el judge envía sus propias ejecuciones.

## Mantén un target de agente sin conexión

Para mantener las ejecuciones de un target de agente dentro del proceso, apaga el tracing dentro del target. El kit envuelve el agente en `tracing_context(enabled=False)`. El cliente del kit entonces no recibió nada, y la fila puntuó igual que antes:

```listing
title: el target de agente con el tracing apagado dentro
source: capture/s_integrations.py
lang: python
---
    def quiet_target(inputs: dict) -> dict:
        with tracing_context(enabled=False):
            return agent_target(inputs)
```

Con el cliente por defecto y un grabador local, el mismo wrap detuvo las ejecuciones, pero el `GET /info` salió en 5 de 5 procesos. Sin entorno, fue a `api.smith.langchain.com`. Así que el wrap no es suficiente cuando ninguna petición puede salir de la máquina. Pasa también tu propio cliente a `evaluate`. Un cliente con `auto_batch_tracing=False` no arranca thread de batch, y el cliente del kit no recibió ninguna petición por la función plana.

## El plugin de pytest

`langsmith` registra un plugin de pytest a través del entry point `pytest11`, así que pytest lo carga siempre que ambos estén instalados {{code pyproject.toml}}. El plugin agrega el marker `langsmith`. Una prueba marcada con `@pytest.mark.langsmith` corre a través de `test` de `langsmith.testing._internal`, la función detrás del `langsmith.test` público. Registra sus entradas, salidas y feedback como un experimento en LangSmith {{code src/langsmith/pytest_plugin.py}}. Dentro de una prueba así, `log_inputs`, `log_outputs`, `log_reference_outputs` y `log_feedback` de `langsmith.testing` agregan a ese registro.

El registro está encendido a menos que `LANGSMITH_TEST_TRACKING` sea exactamente `false` {{code src/langsmith/utils.py:143-145}}. Con `false`, la prueba decorada llama tu función directamente, y cada llamada `log_*` registra un mensaje y devuelve {{code src/langsmith/testing/_internal.py}}. La página de pytest de las docs da el mismo switch para correr sin LangSmith {{docs langsmith/pytest}}. La opción `--langsmith-output` necesita el extra `langsmith[pytest]` para `rich`, y se niega a correr cuando el tracking está apagado {{code src/langsmith/pytest_plugin.py:311-317}}. El cache de `LANGSMITH_TEST_CACHE` necesita el extra `langsmith[vcr]`.

El archivo de prueba sostenía cinco pruebas. Tres estaban marcadas con `@pytest.mark.langsmith`, una usaba `@langsmith.test`, y una prueba sin marcar llamaba `log_outputs`. Una prueba marcada falló a propósito, y una corrió `create_agent` con Qwen3 4B en Ollama. El header de pytest listó `langsmith-0.14.17` como plugin, sin flag y sin línea en un archivo conftest.

### Tracking encendido necesita LANGSMITH_TRACING también

**Medimos** el plugin en el Mac contra la API hospedada, con `pytest` 8.4.2 en un entorno scratch. La key estaba fijada, con un nombre de suite y un nombre de experimento:

- **Tracking encendido, `LANGSMITH_TRACING` sin fijar.** Las cinco pruebas fallaron en 3 de 3 ejecuciones. Cada llamada `log_*` lanzó `ValueError`, que pide una prueba marcada y tracing. Cada ejecución aún creó un experimento vacío, y la primera ejecución creó el dataset.
- **Lo mismo con `--langsmith-output`.** La tabla mostró 3 filas, sin la prueba `@langsmith.test`. Cada fila fue `failed` con inputs `{}`, y la fila de promedios dijo `0%`. pytest salió con código 1.
- **Tracking encendido y `LANGSMITH_TRACING=true`.** Tres pruebas pasaron, y las dos esperadas fallaron, en 2 de 2 ejecuciones. Estas eran el fallo marcado y la llamada `log_outputs` sin marcar.

El mensaje nombra ambas condiciones. El código comprueba el tracing dentro de cada llamada `log_*` {{code src/langsmith/testing/_internal.py:1166-1168}}:

```listing
title: el error de log_inputs con tracking encendido y tracing sin fijar
source: capture/lab/summary/langsmith-account-mac.json
lang: json
---
  "errors_with_tracing_unset": [
   "ValueError: log_inputs should only be called within a pytest test decorated with @pytest.mark.langsmith, and with tracing enabled (by setting the LANGSMITH_TRACING environment variable to 'true').",
```

Con el tracing encendido, cada ejecución hizo un experimento de 11 ejecuciones. Cuatro eran roots de prueba que cada una apunta a un ejemplo. Las 7 ejecuciones de agente se sentaron bajo `test_marked_agent`. El feedback fue `pass` con 1 para tres pruebas y 0 para el fallo, y `exact` dos veces.

El plugin ignoró `LANGSMITH_PROJECT`, y no existe ningún proyecto de ese nombre. Las pruebas tracean dentro del experimento. Después de los 8 procesos, la cuenta sostenía un dataset `aiefs-lc101-pytest` con 3 ejemplos y la descripción `Test suite`. También sostenía 8 experimentos, 2 con ejecuciones y 6 vacíos. Presentamos la necesidad de tracing en `langchain-ai/langsmith-python` como #107.

### El plugin sin cuenta

**Medimos** el plugin antes en el guest del servidor x86, contra un grabador local y sin entorno, 3 procesos por condición:

- **Tracking encendido, sin ninguna variable `LANGSMITH_`.** Una ejecución plana de `pytest` envió `GET /info` y `GET /datasets` a `api.smith.langchain.com`. Rechazamos la conexión. Las cuatro pruebas tracadas fallaron con `LangSmithConnectionError`, y la prueba sin marcar lanzó `ValueError` desde `log_outputs`.
- **Tracking apagado.** Con `LANGSMITH_TEST_TRACKING=false`, cuatro pruebas pasaron y la intentada falló. Ninguna petición salió, con o sin `LANGSMITH_ENDPOINT`. Las llamadas `log_*` registraron a INFO, así que solo las ves con `log_cli` en ese nivel.
- **`--langsmith-output` con tracking apagado.** pytest se detuvo con `INTERNALERROR` y código de salida 3 antes de que corriera ninguna prueba. [Errores](#s-ref-errors) da el mensaje.
- **Tracking apagado y `LANGSMITH_TRACING=true`.** Las ejecuciones de LangChain de la prueba de agente aún fueron al endpoint, en tres `POST /runs/multipart` por ejecución, 3 de 3. El tracking apagado detiene solo el registro de prueba, y el tracing es un switch separado.

```listing
title: las peticiones de un run de pytest con tracking encendido, sin entorno, y un guard que responde 200
source: capture/lab/summary/pytest-plugin-x86.json
lang: json
note: El primero de tres procesos.
---
   "requests": [
    [
     "GET https://api.smith.langchain.com/datasets",
     "GET https://api.smith.langchain.com/info",
     "GET https://api.smith.langchain.com/sessions",
     "GET https://api.smith.langchain.com/datasets",
     "GET https://api.smith.langchain.com/sessions",
     "GET https://api.smith.langchain.com/datasets",
     "GET https://api.smith.langchain.com/sessions",
     "GET https://api.smith.langchain.com/datasets",
     "GET https://api.smith.langchain.com/sessions"
    ],
```

Así que una instalación que tiene tanto `pytest` como `langsmith` envía peticiones desde cada prueba marcada, a menos que fijes la variable. Fíjala en el entorno de prueba, junto con `LANGSMITH_TRACING`.

## El prompt hub en el plan gratuito

Las docs enseñan el hub a través de `langchain_classic`, y el registro lo guarda como D113. El cliente de `langsmith` tiene sus propios métodos, `push_prompt` y `pull_prompt`.

**Medimos** el hub una vez en el plan gratuito desde el Mac. Pusheamos un prompt privado dos veces, con los tags `v1` y `v2`:

- **Un pull.** Cada pull devolvió la versión correcta. Pullamos por tag, por los primeros 8 caracteres del hash, por el hash completo, y el latest.
- **Un push sin cambio.** Lanzó `LangSmithConflictError`, desde un 409 con el detalle `Nothing to commit: prompt has not changed since latest commit`.
- **Un tag que falta.** Lanzó `LangSmithNotFoundError`, desde un 404 con el detalle `Commit not found`.
- **El cache del cliente.** Un segundo pull por hash completo no hizo ninguna petición HTTP. Cada pull por tag hizo 2 peticiones, cada vez.

Así que fija un prompt por su hash completo en código de producción. Un tag es un nombre que puede moverse, y el cliente le pregunta al servidor cada vez.

## Aún abierto

Estas ejecuciones necesitan más de lo que esta edición hizo, y [la sección 8.8](#s-limits-at-the-pin-and-what-comes-in-the-next-edition) los lista:

- Versiones y splits de un dataset, dados a `evaluate` por nombre.
- Una comparación de dos experimentos, que `evaluate` corre cuando el target es un par de ids de experimento.
- Evaluadores online sobre traces de producción, y annotation queues.

```takeaways
- Corre evaluate con upload_results=False y una lista de ejemplos para probar sin cuenta.
- Escribe evaluadores que tomen outputs y reference_outputs y devuelvan un key y un score.
- Envuelve un target de agente en tracing_context(enabled=False) para mantener sus runs fuera de tu cuenta.
- Mira en el proyecto evaluators y en proyectos sin tu prefijo después de que corra evaluate.
- Fija LANGSMITH_TRACING=true con el tracking encendido, o cada llamada log en una prueba marcada lanza.
- Fija LANGSMITH_TEST_TRACKING=false para pruebas marcadas, y envuelve también el target y el judge en tracing_context(enabled=False).
- Pulla un prompt por su hash de commit completo cuando la versión no deba cambiar.
```

Sources: capture/s_integrations.py, capture/out/42-langsmith.txt; capture/lab/summary/langsmith-account-mac.json, capture/lab/T21-langsmith-account-mac/06-e2-true.json, capture/lab/T21-langsmith-account-mac/06-e2-false.json, capture/lab/T21-langsmith-account-mac/06-e2-false-stdout.txt, capture/lab/T21-langsmith-account-mac/06-e2-async.json, capture/lab/T21-langsmith-account-mac/06b-e2-false-where.json, capture/lab/T21-langsmith-account-mac/04-e3-pytest-runs.jsonl, capture/lab/T21-langsmith-account-mac/04-e3-inspect.json, the stdout files of T21, capture/lab/T21-langsmith-account-mac/05-e4-hub.json, capture/lab/T21-langsmith-account-mac/05b-e4-hub-fullhash.json, capture/lab/T21-langsmith-account-mac/_scripts/t21_e2_eval.py, capture/lab/T21-langsmith-account-mac/_scripts/t21_e3_pytest.py, capture/lab/T21-langsmith-account-mac/_scripts/t21_e4_hub.py, capture/lab/T21-langsmith-account-mac/_scripts/t21_tests/test_ls_plugin.py; capture/lab/summary/evaluate-x86.json, capture/lab/T18-evaluate-leak-x86/01-evaluate-requests.jsonl, capture/lab/T18-evaluate-leak-x86/02-evaluate-noflush.jsonl, capture/lab/T18-evaluate-leak-x86/t18_real.py, capture/lab/T18-evaluate-leak-mac/04-info-origin.txt; capture/lab/summary/pytest-plugin-x86.json, capture/lab/T19-pytest-plugin-x86/01-pytest-runs.jsonl, capture/lab/T19-pytest-plugin-x86/t19_tests/test_ls_plugin.py, the stdout files of T19; src/langsmith/evaluation/_runner.py, src/langsmith/evaluation/evaluator.py, src/langsmith/_internal/_background_thread.py, src/langsmith/pytest_plugin.py, src/langsmith/testing/_internal.py, src/langsmith/testing/__init__.py, src/langsmith/utils.py, src/langsmith/client.py, and pyproject.toml at langsmith v0.14.17; libs/core/langchain_core/callbacks/manager.py at langchain==1.5.0; docs.langchain.com at docs commit 04d4d4a (langsmith/evaluate-llm-application, langsmith/pytest, langsmith/usage-and-billing, langsmith/evaluation-concepts); issues langchain-ai/langsmith-python#106 and #107, and langchain-ai/langchain#41870.