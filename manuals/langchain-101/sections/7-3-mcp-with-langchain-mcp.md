# MCP con langchain.mcp

> `MCPAdapter` convierte las herramientas de un servidor MCP en herramientas de LangChain, rechaza las URL inválidas y termina la ejecución si falla el servidor.

Encuentras un servidor MCP para tu rastreador de issues y quieres sus herramientas en tu agente. Cada ejemplo que encuentras importa `MultiServerMCPClient` de `langchain_mcp_adapters`. Instalas ese paquete junto con `langchain[mcp]`, y pip baja la versión de `mcp` bajo el adaptador nuevo.

Al terminar esta sección puedes cargar herramientas MCP en un agente con `langchain.mcp`. También puedes predecir qué le hacen un error de herramienta, una herramienta lenta y un crash del servidor a una ejecución. Y puedes fijar el timeout que le falta al adaptador, y responder a un servidor que pide entrada.

## El paquete y su aviso de beta

**MCP adapter:** la clase `MCPAdapter` en `langchain.mcp`. Se conecta a un servidor MCP a través de FastMCP y devuelve las herramientas de ese servidor como herramientas de LangChain.

`langchain` 1.4.0 agregó `langchain.mcp` en lugar del paquete archivado `langchain-mcp-adapters` {{docs oss/python/releases/changelog}}. Lo instalas con el extra `langchain[mcp]`, que pide `fastmcp` 4.0.11 o posterior. El kit resolvió `fastmcp` 4.2.0 y `mcp` 2.3.0. El primer import avisa una vez por proceso:

```listing
title: importar langchain.mcp
source: capture/out/40-mcp.txt
lang: text
---
warning LangChainBetaWarning: `langchain.mcp` is in beta. It is actively being worked on, so the API may change.
```

El paquete exporta tres nombres: `MCPAdapter`, `MCPToolArtifact` y `as_langchain_tool`. No instales el adaptador viejo en el mismo entorno. `langchain-mcp-adapters` 0.3.2 requiere `mcp` por debajo de 2.0 {{code langchain-mcp-adapters pyproject.toml}}, y `fastmcp` 4.2.0 necesita `mcp` 2.3.0. En el entorno del adaptador viejo, el resolvió eligió `mcp` 1.30.0.

## De un servidor a un agente

El kit construye un servidor FastMCP nombrado `calc` en el mismo proceso y pasa el objeto del servidor a `MCPAdapter`. Un servidor in-process no necesita puerto ni subprocess. `list_tools()` devuelve una herramienta de LangChain por cada herramienta MCP:

```listing
title: una de las tres herramientas de list_tools
source: capture/out/40-mcp.txt
lang: json
note: La primera herramienta. divide y stats están cortados.
---
  {
    "name": "multiply",
    "description": "Multiply two integers.",
    "args": {
      "a": {
        "type": "integer"
      },
      "b": {
        "type": "integer"
      }
    },
    "response_format": "content_and_artifact"
  },
```

Cada herramienta tiene `response_format` fijado en `content_and_artifact`. El modelo ve el contenido, una lista de bloques de texto. En una llamada exitosa, el resultado estructurado del servidor se queda en el artifact, donde tu código puede leerlo y el modelo no:

```listing
title: el ToolMessage de multiply
source: capture/out/40-mcp.txt
lang: json
---
    "type": "ToolMessage",
    "content": [
      {
        "type": "text",
        "text": "42",
        "id": "lc_<uuid-5>"
      }
    ],
    "name": "multiply",
    "id": "<uuid-6>",
    "tool_call_id": "<uuid-2>",
    "status": "success",
    "artifact": {
      "structured_content": {
        "result": 42
      }
    }
```

`langchain.mcp` no tiene API para resources ni prompts de MCP. La guía de migración lista ambos como no soportados {{docs oss/python/migrate/langchain-mcp-adapters}}. El kit leyó un resource a través de `adapter.client`, que es el cliente FastMCP debajo, y obtuvo `calc server: multiply, divide, stats`.

## Un target string debe ser una URL

**Target:** el primer argumento de `MCPAdapter`. Puede ser una URL `http` o `https`, un `Path` a un script, o un transport de FastMCP. También puede ser un servidor `FastMCP` in-process, un dict `MCPConfig`, o un `fastmcp.Client`.

El tipo del target elige el transport. Un `Path` arranca el script como subprocess por stdio. Un `str` debe ser una URL `http` o `https`. Cualquier otro string lanza cuando construyes el adaptador:

```listing
title: un string que nombra un archivo
source: capture/out/40-mcp.txt
lang: text
---
MCPAdapter('server.py'):

raised builtins.ValueError: MCP target 'server.py' is not a valid URL. To run a local MCP server over stdio, ask for it explicitly with `Path('server.py')`, a `fastmcp` transport, or an `MCPConfig` — a bare string is read as a URL so that it cannot silently become a subprocess.
```

La comprobación es `_validate_url_target`, que corre antes de que el adaptador construya un cliente FastMCP {{code libs/langchain_v1/langchain/mcp/adapter.py}}. También rechaza una URL `file://`, porque su scheme no es `http` ni `https`.

La página de MCP advierte que un string que nombre un archivo `.py` o `.js` existente arrancaría ese archivo como subprocess {{docs oss/python/langchain/mcp}}. Eso describe `fastmcp.Client`, y el mismo párrafo dice que `MCPAdapter` rechaza ese string. Nuestra ejecución concuerda en ambos puntos.

En el Mac, le dimos a `MCPAdapter` tres strings para un script de servidor existente: una path relativa, una path absoluta, y una URL `file://`. Cada uno lanzó `ValueError` y no lanzó nada. `fastmcp.Client` con la misma path relativa arrancó el script. El script del lab filtró los warnings, así que la ejecución no registró ninguno. Así que el peligro es real solo cuando construyes un `fastmcp.Client` desde un string tú mismo, y luego se lo pasas al adaptador.

Un target que viene de configuración o de un modelo es un string. Déjalo como string, y el adaptador lo alcanza solo por HTTP. Para arrancar un servidor local, escribe `Path("server.py")` en tu propio código.

## Errores, timeouts y crashes

**Error de herramienta MCP:** un resultado de herramienta con `isError` fijado en true. Un servidor FastMCP lo envía cuando la herramienta lanza `ToolError` o cualquier otra excepción.

El adaptador convierte un error de herramienta en un `ToolMessage` con `status` `error` {{code libs/langchain_v1/langchain/mcp/tools.py}}. El modelo lee el texto del servidor, y la ejecución continúa. Aquí el modelo reportó cada resultado, y dijo que la división dio `division by zero`. En el kit, Qwen3 4B llamó `multiply`, `divide` y `stats` en una sola respuesta. `divide` con un divisor cero lanzó `ToolError`:

```listing
title: un error de herramienta se vuelve un ToolMessage de error
source: capture/out/40-mcp.txt
lang: json
---
    "type": "ToolMessage",
    "content": [
      {
        "type": "text",
        "text": "division by zero",
        "id": "lc_<uuid-7>"
      }
    ],
    "name": "divide",
    "id": "<uuid-8>",
    "tool_call_id": "<uuid-3>",
    "status": "error"
```

Un fallo del transport es distinto. No es un `ToolException`, así que se salta el manejo de errores y lanza fuera de la ejecución. Las docs dicen lo mismo: un error del servidor llega al modelo, y un fallo de transport o de sesión lanza {{docs oss/python/langchain/mcp/tools}}. El kit no puede crashear un servidor in-process, así que probamos los otros casos con un servidor real en el Mac.

**Medimos** cada fallo en el Mac, Apple M1 Max, 10 cores, 64 GiB, con `langchain` 1.5.0 y `fastmcp` 4.2.0. El servidor FastMCP corrió por stdio y por Streamable HTTP, y corrimos cada caso una vez. [La figura](#fig-7-3) muestra el resultado de cada caso.

```figure
id: fig-7-3
kind: decision
title: qué le hace cada fallo de MCP a un run
claim: Un error de herramienta se vuelve un ToolMessage de error y el run sigue, pero una herramienta lenta no tiene timeout y un crash del servidor aborta.
caption: Lee cada fila del caso de la izquierda al resultado de la derecha. Las filas verdes continúan hacia la siguiente llamada a modelo, la gris espera, y las filas rosas lanzan. De capture/lab/summary/mcp-mac.json.
```

- **Una herramienta que lanza.** `ToolError` y un `RuntimeError` plano dentro de la herramienta se volvieron cada uno un `ToolMessage` con `status` `error`. Dentro de `create_agent`, la ejecución continuó hacia la siguiente llamada a modelo.
- **Una herramienta lenta.** `MCPAdapter` solo toma el target, así que no tiene ajuste de timeout {{code libs/langchain_v1/langchain/mcp/adapter.py}}. Una herramienta que durmió 2 s devolvió después de 2.0 s. Para fijar un límite, construye `fastmcp.Client(target, timeout=1)` y pásale el cliente al adaptador. Una herramienta que durmió 5 s lanzó entonces `MCPError: Request 'tools/call' timed out` después de 1.0 s, y la siguiente llamada en el mismo cliente funcionó.
- **Un crash por stdio.** El servidor llamó `os._exit(3)` a mitad de una llamada. La llamada lanzó `MCPError: Connection closed` dentro de 0.01 s, y la ejecución del agente terminó con esa excepción. La siguiente llamada arrancó el servidor de nuevo, lo que tomó 1.66 s.
- **Un crash por HTTP.** La llamada directa lanzó `RemoteProtocolError`. La ejecución del agente después de ella, y cada llamada posterior, lanzó `RuntimeError: Client failed to connect`, porque nada arranca de nuevo un servidor HTTP por ti.

Un crash termina la ejecución entera, y el modelo nunca ve un mensaje de error. Una herramienta local que lanza termina una ejecución del mismo modo, como muestra [la sección 3.4](#s-tools-toolruntime-and-tool-errors). Envuelve la llamada al agente en tu propio retry cuando un servidor puede morir, y reanudalo desde su checkpoint. Un servidor puede terminar una escritura y morir antes de responder. Reintenta solo herramientas idempotentes, o envía una idempotency key durable.

## El costo de una llamada

**Medimos** 50 llamadas de una herramienta `add` en cada transport en el Mac, con `langchain` 1.5.0. El archivo raw conserva la mediana y el percentil 95 de cada bloque de 50 llamadas, no cada llamada. La laptop hacía otro trabajo al mismo tiempo, así que lee los tiempos como cotas superiores.

| Transport | Mediana, adaptador no abierto | Percentil 95 | Mediana, dentro de `async with adapter` | Percentil 95 |
|---|---|---|---|---|
| stdio | 9.5 ms | 27.3 ms | 5.9 ms | 15.0 ms |
| Streamable HTTP | 24.7 ms | 52.5 ms | 10.7 ms | 19.6 ms |

El servidor stdio arrancó una vez, para `list_tools`, que tomó 1.54 s. Todas las llamadas posteriores usaron el mismo proceso. Abre el adaptador con `async with` alrededor de la ejecución completa del agente cuando haga muchas llamadas, así la session queda abierta entre ellas.

El adaptador archivado se comporta distinto. Corrimos `langchain-mcp-adapters` 0.3.2 en un entorno separado, con `mcp` 1.30.0, contra el mismo servidor:

```listing
title: arrances de servidor bajo langchain-mcp-adapters 0.3.2
source: capture/lab/T12-mcp-mac/03-adapters-launch-count.txt
lang: text
note: La primera, la tercera y la cuarta líneas del conteo.
---
Server launch markers in T12/_marks after the langchain-mcp-adapters 0.3.2 run: 57.
02 stdio: 1 (get_tools) + 3 single calls + 50 timed calls + crash + call after crash = 56 stdio launches, plus 1 HTTP server process = 57.
So langchain-mcp-adapters 0.3.2 starts one stdio subprocess per tool call (MultiServerMCPClient without an explicit session).
```

Cada llamada stdio arrancó un servidor nuevo, y la llamada mediana tomó 1,887 ms en 50 llamadas. Por HTTP, un crash del servidor a mitad de una llamada nunca devolvió, y nuestro script lo cortó después de 40 s. El código viejo que usa el adaptador arrastra ambos comportamientos. Muévelo a `langchain.mcp`.

## Elicitation, errores estructurados y progress

**Elicitation:** una petición de un servidor MCP por entrada del usuario durante una llamada a herramienta, como un formulario con un campo.

`MCPAdapter` arma cada cliente que construye para elicitation. Para un cliente que le pasas, arma una copia hecha con `client.new()`. Deja un cliente solo cuando ese cliente ya tiene su propio `elicitation_handler` {{code libs/langchain_v1/langchain/mcp/adapter.py:173-187}}. Cuando un servidor devuelve sus preguntas como un `InputRequiredResult`, el adaptador las pregunta con un `interrupt()` de LangGraph {{code libs/langchain_v1/langchain/mcp/elicitation.py:311-364}}. Así que una herramienta MCP puede pausar una ejecución del agente, como la revisión de [la sección 6.4](#s-interrupt-and-resume).

**Medimos** estos casos en el Mac, sin modelo, con `langchain` 1.5.0, `fastmcp` 4.2.0, `mcp` 2.3.0 y `langgraph` 1.2.22. Cada caso corrió 3 veces, cada una en un proceso nuevo, y las 3 ejecuciones de cada caso dieron el mismo resultado. El servidor corrió en el mismo proceso, y cinco casos corrieron de nuevo por Streamable HTTP. La herramienta del servidor `ask_name` pidió un campo de formulario, `name`. El adaptador por defecto negoció el protocolo `2026-07-28`.

Dentro de `create_agent` con un `InMemorySaver`, la ejecución se detuvo con `__interrupt__`, y el estado tenía `next` fijado en `tools`. El valor del interrupt nombra la herramienta y cada petición:

```listing
title: el valor del interrupt de una elicitation de MCP
source: capture/lab/summary/mcp-edges-mac.json
lang: json
note: El schema del campo está cortado.
---
       "value": {
        "requests": [
         {
          "key": "name",
          "message": "What is your name?",
          "mode": "form",
          "requested_schema": {
…
        "tool_name": "ask_name",
        "type": "mcp_elicitation"
       }
```

Reanudas con un `Command` cuyos `responses` mapean la clave de cada petición a una respuesta:

```listing
title: tres respuestas a la petición, y la reanudación
source: capture/lab/T20-mcp-edges-mac/t20_mcp.py
lang: python
---
                    action = {"accept": {"action": "accept", "content": {"name": "Ada"}}, "decline": {"action": "decline"}, "cancel": {"action": "cancel"}}
…
                    out = await agent.ainvoke(Command(resume={"responses": {"name": action[which]}}), cfg)
```

- **Accept.** La herramienta devolvió un `ToolMessage` de éxito con el saludo, y la ejecución terminó normalmente, in-process y por HTTP.
- **Decline y cancel.** El servidor recibió la acción y eligió su propia respuesta, `no name (decline)` o `no name (cancel)`. El adaptador no terminó la llamada en un cancel.
- **El costo de una reanudación.** El servidor corrió `ask_name` 3 veces para una pregunta respondida. En una reanudación, el adaptador llama a la herramienta de nuevo desde la primera ronda {{code libs/langchain_v1/langchain/mcp/elicitation.py:318-320}}. Haz que una herramienta que pide entrada lo pida antes de hacer cualquier trabajo.
- **Sin checkpointer.** El stream entregó `__interrupt__`, y la ejecución terminó sin excepción y sin nada que reanudar.
- **Fuera de un grafo.** Un `ainvoke` directo de la herramienta lanzó `KeyError: '__pregel_scratchpad'`, porque `interrupt()` lee el config de un grafo en ejecución {{code libs/langgraph/langgraph/types.py:1030}}. Eso no es un `ToolException`, así que no es un `ToolMessage` de error.
- **Tu propio handler.** Un `fastmcp.Client` con un `elicitation_handler`, pasado a `MCPAdapter`, respondió la pregunta él mismo. El handler corrió una vez, la herramienta devolvió success, y no hubo interrupt, en ambas versiones de protocolo y por HTTP.
- **Un servidor legacy.** Con el protocolo `2025-11-25`, un servidor que llamó `ctx.elicit` no recibió respuesta del adaptador por defecto. La herramienta devolvió un `ToolMessage` de error, y el agente continuó hacia su siguiente llamada a modelo. [Errores](#s-ref-errors) da el texto.

Dos casos más lanzaron `MCPError` fuera de la herramienta en lugar de devolver un `ToolMessage` de error. Un `fastmcp.Client` sin handler, dado a `as_langchain_tool` con el protocolo `2026-07-28`, lanzó `Elicitation not supported`. Un cliente legacy sin handler, preguntado a través de `ctx.elicit`, devolvió un `ToolMessage` de error con ese texto. Una conexión legacy a una herramienta que devuelve un `InputRequiredResult` también lanzó, porque ese resultado solo existe en `2026-07-28`. Corrimos ambos casos que lanzan fuera de un agente solo. Una excepción que no es un `ToolException` termina una ejecución del agente, como muestran los casos de crash de arriba.

**Structured content en un error.** El issue langchain#40471 reporta que un resultado de error pierde su `structuredContent` {{issue langchain#40471}}. Nuestra herramienta del servidor devolvió `is_error` con el texto `quota exceeded, retry in 30 s` y un payload estructurado. El resultado `fastmcp` raw conservó ambos. El `ToolMessage` del adaptador conservó solo el texto:

```listing
title: un resultado de error, a través del adaptador y a través de fastmcp
source: capture/lab/summary/mcp-edges-mac.json
lang: json
note: El primer evento es el ToolMessage, y el segundo es el resultado raw de fastmcp.Client.call_tool.
---
      {
       "artifact": null,
       "status": "error",
       "step": "direct",
       "text": [
        "quota exceeded, retry in 30 s"
       ],
       "type": "ToolMessage"
      },
      {
       "is_error": true,
       "step": "raw-fastmcp",
       "structured_content": {
        "code": 429,
        "retry_after": 30
       },
```

La causa está en `_convert_call_tool_result`, que lanza en un resultado de error antes de construir el artifact {{code libs/langchain_v1/langchain/mcp/tools.py:168-179}}. El error handler luego devuelve solo los bloques de contenido {{code libs/langchain_v1/langchain/mcp/tools.py:104-117}}. El mismo resultado sin `is_error` conservó su artifact. La pérdida fue la misma en ambas versiones de protocolo y por HTTP. Así que un servidor que pone `retry_after` solo en su contenido estructurado no le da nada que leer a tu código. Pídele al servidor que lo repita en el texto.

**Progress.** Una herramienta del servidor reportó progress tres veces. Con el adaptador por defecto, nada sobre progress llegó a quien llama. Dentro de un agente, `stream_mode="custom"` entregó 0 chunks, así que progress no se vuelve un evento de stream. Un `fastmcp.Client(target, progress_handler=...)` pasado al adaptador recibió los 3 reportes, in-process, por HTTP y dentro de un agente. Progress, como el timeout, necesita un cliente que construyas tú.

Esta edición no registró OAuth, elicitation en modo URL, ni varias peticiones de entrada en una ronda. [La sección 8.8](#s-limits-at-the-pin-and-what-comes-in-the-next-edition) los lista.

```takeaways
- Instala langchain[mcp] y quita langchain-mcp-adapters del mismo entorno.
- Pasa un string URL para un servidor remoto y un Path para un script local.
- Pasa un fastmcp.Client con un timeout, porque MCPAdapter no tiene ninguno.
- Espera que un crash del servidor lance fuera del run, y reintenta el run en tu propio código.
- Lee resultados MCP estructurados desde el artifact de un ToolMessage exitoso, porque un resultado de error los descarta.
- Dale a un agente con herramientas MCP un checkpointer, para que un servidor que pide entrada pueda reanudar.
- Pasa un fastmcp.Client con un progress_handler cuando necesites el progress de un servidor.
- Mantén el adaptador abierto con async with durante todo el run del agente.
```

Sources: capture/s_integrations.py, capture/out/40-mcp.txt; capture/lab/summary/mcp-mac.json, capture/lab/T12-mcp-mac/01-langchain-mcp.jsonl, capture/lab/T12-mcp-mac/02-langchain-mcp-adapters-0.3.2.jsonl, capture/lab/T12-mcp-mac/03-adapters-launch-count.txt, capture/lab/T12-mcp-mac/00-venv-adapters-freeze.txt; capture/lab/summary/mcp-edges-mac.json, capture/lab/T20-mcp-edges-mac/01-mcp-edges.jsonl, capture/lab/T20-mcp-edges-mac/t20_mcp.py, capture/lab/T20-mcp-edges-mac/t20_server.py; libs/langchain_v1/langchain/mcp/adapter.py, libs/langchain_v1/langchain/mcp/elicitation.py, libs/langchain_v1/langchain/mcp/tools.py, and libs/langchain_v1/pyproject.toml at langchain==1.5.0; libs/langgraph/langgraph/types.py at langgraph 1.2.22; issue langchain#40471; pyproject.toml of langchain-mcp-adapters 0.3.2 (cc0f2843); docs.langchain.com at docs commit 04d4d4a (oss/python/releases/changelog, oss/python/langchain/mcp, oss/python/langchain/mcp/tools, oss/python/migrate/langchain-mcp-adapters).