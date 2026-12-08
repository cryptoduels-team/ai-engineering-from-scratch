# ToolRetryMiddleware, ModelFallbackMiddleware y shutdown

> Pon un límite de tiempo a cada herramienta, reintenta solo las herramientas que son seguras de repetir, y espera que el modelo decida qué le oye el cliente sobre una falla.

Una búsqueda del help-center falla una vez con un error de conexión. Un lookup de orden se cuelga. El sistema de tickets devuelve un error, y no puedes decir si escribió una fila. El proveedor de modelo primario está caído. Cada uno de estos necesita una respuesta distinta, y el stack de middleware de `create_agent` es donde la eliges.

Al terminar esta sección puedes ordenar el middleware para que cada intento de herramienta tenga su propio límite de tiempo. Puedes elegir qué herramientas reintentar, agregar un modelo de backup, y apagar un worker sin perder un run.

## El stack, de afuera hacia adentro

```listing
title: el stack de middleware del servicio
source: capture/lab/prodapp-mac/code/app/agent.py
lang: python
---
        middleware=[
            SummarizationMiddleware(model, trigger=("messages", settings.summarize_after), keep=("messages", 6)),
            ModelCallLimitMiddleware(run_limit=settings.model_calls_per_run, exit_behavior="end"),
            ModelFallbackMiddleware(backup),
            HumanInTheLoopMiddleware(
                {"refund_order": {"allowed_decisions": ["approve", "reject"], "description": refund_description}},
                interrupt_mode="per_call",
            ),
            ToolErrorMiddleware(tool_error_message),
            ToolRetryMiddleware(tools=IDEMPOTENT, max_retries=2, initial_delay=0.1, on_failure="error"),
            Tracing(),
            ToolTimeout(settings.tool_timeout, {"refund_order": settings.refund_timeout}),
            *extra,
        ],
```

El primer middleware de la lista envuelve a todos los demás. Para una llamada a herramienta, el orden de afuera hacia adentro es la aprobación, el texto de error, el retry, el span, el timeout y la herramienta. Tres resultados se siguen de ese orden.

- Cada intento recibe su propio límite de tiempo, porque el timeout está dentro del retry.
- Cada intento recibe su propio span, porque el span también está dentro del retry.
- El modelo ve un mensaje de error después del último intento, porque `ToolErrorMiddleware` está fuera del retry.

`ToolTimeout` es nuestro, y son cuatro líneas de `asyncio.wait_for`. En LangChain 1.5.0 solo el middleware de shell y el de búsqueda de archivos fijan límites de tiempo, y una llamada a herramienta general no tiene ninguno. `refund_order` recibe 15 s y las otras herramientas 5 s. Las pruebas fijan 0.5 s.

Un timeout cancela la espera de la herramienta. No deshace el efecto. Una herramienta de reembolso puede commitear su fila antes de que se dispare el límite. Después de un timeout en una herramienta que mueve dinero, lee la orden antes de decirle al cliente que no pasó nada.

**Herramienta idempotente:** una herramienta que da el mismo resultado y los mismos efectos secundarios cuando la llamas dos veces con los mismos argumentos. Solo `read_order`, `search_faq` y `recall_notes` están en la lista de retry. `create_ticket` y `save_note` escriben una fila con un id nuevo en cada llamada, así que un retry después de una respuesta perdida escribiría dos. `refund_order` tiene su propia key, que explica [la sección 9.3](#s-approvals-and-the-idempotency-key).

El texto de error le dice al modelo qué hacer con la falla.

```listing
title: el texto que lee el modelo después de una herramienta fallida
source: capture/lab/prodapp-mac/code/app/middleware.py
lang: python
---
def tool_error_message(exc, request):
    event("tool.error", tool=request.tool_call["name"], error=type(exc).__name__)
    if isinstance(exc, TimeoutError):
        return f"{request.tool_call['name']} timed out. Tell the customer and do not guess."
    return f"{request.tool_call['name']} failed with {type(exc).__name__}. Tell the customer and do not guess."
```

## Cinco fallas sobre tres modelos

La suite de evals inyecta cada falla con un middleware de prueba que se sienta dentro del timeout, donde estaría la herramienta. **Medimos** cada falla una vez por modelo en el Mac, en el primer run de la suite. El servicio hizo lo mismo en cada modelo. Los modelos difirieron en si llamaron la herramienta en absoluto, y en lo que le dijeron al cliente.

| Falla | Qué hizo el servicio, desde los spans | Qwen3 4B | Qwen3 14B | Claude Haiku 5.5 |
|---|---|---|---|---|
| `search_faq` falla una vez | 2 intentos, el primero un span de error | no llamó `search_faq` | 2 intentos, y luego la respuesta correcta | 2 intentos, y luego la respuesta correcta |
| `read_order` se cuelga | 3 intentos, cada uno cortado a unos 0.50 s | 3 intentos, y luego le dijo al cliente que la orden no se encontró | 3 intentos, y luego dijo que no podía buscar la orden ahora | 3 intentos, y luego dijo que el sistema de órdenes hizo timeout |
| `create_ticket` falla | 1 intento, sin retry, 0 filas de ticket | dijo que no podía abrir un ticket | dijo que no podía abrir un ticket | dijo que no podía abrir un ticket |
| modelo primario caído | cada llamada primaria un span de error, y luego respondió el backup | backup Qwen3 8B, 2 llamadas | backup Qwen3 4B, 2 llamadas | backup Qwen3 4B, 2 llamadas |
| el modelo pide `search_faq` por siempre | se detuvo en 8 llamadas a modelo y 8 llamadas a herramienta | el run tomó 29.61 s | el run tomó 151.34 s | el run tomó 20.89 s |

[La figura 9.5](#fig-9-5) pone los mismos runs como una tabla de decisiones.

```figure
id: fig-9-5
kind: decision
title: cinco fallas, qué hizo el middleware y qué dijo cada modelo
claim: El middleware manejó cada falla del mismo modo en cada modelo, y solo la respuesta al cliente difirió.
caption: Lee cada fila de izquierda a derecha: la falla, los intentos desde los spans y la respuesta de cada modelo. Una respuesta rosa confundió al cliente o se saltó la herramienta. De capture/lab/prodapp-mac/summary/faults-mac.json.
```

La fila que hay que recordar es el lookup de orden colgado en Qwen3 4B. El mensaje de herramienta dijo `read_order timed out. Tell the customer and do not guess.` El modelo le dijo al cliente `I couldn't find your order. Please check the order ID and try again`. Esa respuesta es falsa, y envía al cliente a corregir un order id que estaba bien. Ningún middleware puede detenerlo. Comprueba la respuesta a un timeout en tus evals, y elige un modelo que pase esa comprobación.

## El modelo de backup

`ModelFallbackMiddleware` prueba el siguiente modelo cuando una llamada lanza. **Medimos** la caída primaria en el Mac: cada llamada primaria lanzó un `ConnectionError` y dejó un span de error, y el backup hizo la llamada. El backup corrió en cada llamada a modelo del turno, así que el primario fue probado y falló dos veces. Nada recuerda que el primario está caído. Un circuit breaker que salta un proveedor fallido por un rato es código que agregas.

Un backup en otro proveedor es una opción. Para los runs de Claude Haiku 5.5 el backup fue Qwen3 4B en el Mac.

El mismo run de Haiku tenía una falla que no inyectamos. Mientras cargaba el modelo de backup, un intento de `read_order` tomó 0.70 s y golpeó el límite de 0.5 s de las pruebas. El retry volvió en 0.06 s, y el cliente recibió el estado de la orden. Así que el retry en una herramienta idempotente también cubrió un momento lento ordinario de la máquina.

## Un bucle que no termina

`ModelCallLimitMiddleware` con `run_limit=8` y `exit_behavior="end"` terminó los runs desbocados después de la octava llamada a modelo, en cada modelo. El run terminó con status `done` y un mensaje AI final, así que el cliente vio un fin normal. El límite cuenta llamadas a modelo en un run, así que fíjalo desde la tarea honesta más larga de tus evals.

## Shutdown

Uvicorn espera por las conexiones abiertas cuando recibe SIGTERM, hasta `--timeout-graceful-shutdown`. Luego el lifespan de FastAPI sale, y el servicio espera hasta `DRAIN_SECONDS` por cada run task y cancela el resto. Un run cancelado conserva los checkpoints que `durability="sync"` ya escribió.

**Medimos** ambos casos con Qwen3 14B en el Mac, cinco trials cada uno. Cada trial pidió una pregunta de FAQ, envió SIGTERM al worker durante el run, y leyó el thread desde un worker nuevo.

| Caso | Settings | Cliente | Thread después del reinicio |
|---|---|---|---|
| terminar | SIGTERM a 0.3 s, uvicorn 20 s, drain 20 s | `done` en 8.28 a 9.16 s en 4 de 5 trials | respondió en 5 de 5 |
| cancelar | SIGTERM a 0.3 s, uvicorn 1 s, drain 0.05 s | stream cerrado con un error en 5 de 5 | `next` fue `["model"]`, solo con el mensaje humano, en 5 de 5 |

En el primer trial de terminar, la primera llamada a modelo tomó 14.96 s, porque Qwen3 14B se cargó después de los trials de 4B. A 20 s uvicorn loggeó `Cancel 1 running task(s), timeout graceful shutdown exceeded` y cerró el stream. La run task continuó, y terminó durante el drain a 21.58 s. El thread tenía su respuesta, y el cliente nunca vio `done`. La suite mostró lo mismo dos veces con un límite de 10 s.

El Mac estaba cargado para estos trials, con un load average de 15.6 a 28.7, así que lee los segundos como cotas superiores. Los conteos son el resultado.

Después de cada cancelación, un worker nuevo reanudó el thread con `/approve` y sin decisión. El run terminó en 7.27 a 9.10 s y respondió desde la FAQ, en 5 de 5 trials.

Así que un run sobrevive a su stream cuando el timer de uvicorn es más corto que el timer de drain. Fija el graceful timeout de uvicorn por encima de tu run más largo, y diles a los clientes que lean el estado del thread después de un stream cortado.

```takeaways
- Pon un timeout dentro del retry, para que cada intento tenga su propio límite y su propio span.
- Reintenta solo herramientas que sean seguras de llamar dos veces, y dale a una herramienta que escribe una idempotency key.
- Dile al modelo en el texto de error qué decir, y prueba qué dice.
- Agrega un modelo de backup, y agrega un circuit breaker si un primario muerto te cuesta tiempo.
- Fija el límite de llamadas a modelo desde tu tarea honesta más larga.
- Dale a los runs tiempo para terminar en SIGTERM, y reanuda un run cancelado desde su checkpoint.
```

Sources: capture/lab/prodapp-mac/code/app/agent.py, capture/lab/prodapp-mac/code/app/middleware.py, capture/lab/prodapp-mac/code/app/tools.py, capture/lab/prodapp-mac/code/app/server.py, capture/lab/prodapp-mac/code/tests/conftest.py, capture/lab/prodapp-mac/code/tests/test_evals.py, capture/lab/prodapp-mac/code/scripts/drain_real.py, capture/lab/prodapp-mac/summary/faults-mac.json, capture/lab/prodapp-mac/summary/drain-mac.json, capture/lab/prodapp-mac/runs/drain/drain-trials.json, capture/lab/prodapp-mac/runs/drain/finish-01.server.log, capture/lab/prodapp-mac/runs/drain/finish-01.log.jsonl, capture/lab/prodapp-mac/runs/suite/qwen3-4b/rep-1/cases/14-hung_tool_times_out.json; libs/langchain_v1/langchain/agents/middleware/tool_retry.py, model_fallback.py, model_call_limit.py, and tool_error.py at langchain==1.5.0.