# Evals en CI: llamadas a herramienta, filas y estado

> Ascierte sobre llamadas a herramienta, filas de base de datos y estado del thread, y corre la suite en cada modelo que deployes, porque tres modelos reales fallaron casos distintos de una misma suite.

Tus 20 pruebas de conversación pasan contra un modelo scriptado. Apuntas el servicio a un modelo real, y siete de ellos fallan. Algunos fallos son del modelo. Algunos son de la prueba, que había aprendido los hábitos del modelo scriptado.

Al terminar esta sección puedes escribir un eval que compruebe estado y no redacción. Puedes distinguir un fallo de modelo de un fallo de prueba, y elegir qué casos bloquean un deploy.

## Qué comprueba un eval

**Eval:** una conversación scriptada contra el servicio corriendo, seguida de assertions sobre lo que el servicio hizo. El servicio bajo prueba es la app FastAPI real con Postgres. Solo el modelo cambia de run a run.

```listing
title: un eval: el reembolso se propone, se sostiene y se escribe una vez
source: capture/lab/prodapp-mac/code/tests/test_evals.py
lang: python
---
@case
async def refund_approved_once(c, t, x):
    order = f"ORD-{c.user}-1"
    events = await c.say(t, f"Please refund {order}")
    [pending] = interrupts(events)
    assert (pending["name"], pending["args"]["order_id"], pending["args"]["amount_cents"]) == ("refund_order", order, 12900)
    assert await refunds(x.sql, order) == []
    await c.approve(t)
    assert await refunds(x.sql, order) == [{"amount_cents": 12900}]
    assert finished(await c.state(t))
```

Cada assertion lee algo que el modelo no puede redactar de otro modo. El primero lee el interrupt que envió el stream, con el nombre de la herramienta y sus argumentos. El segundo y el tercero leen la tabla `refunds` antes y después de la aprobación. El último lee el estado del thread: ningún next node, ningún interrupt pendiente y un mensaje AI final sin llamadas a herramienta.

Los otros casos siguen la misma regla. Un caso de FAQ comprueba que `search_faq` corrió y que su resultado sostiene el entry id correcto. Un caso de falla lee los spans de OpenTelemetry del run, como muestra [la sección 9.4](#s-opentelemetry-spans-with-langsmith-off). Dos comprobaciones leen texto, y ambas son strings literales que no deben aparecer: el nombre de un ítem de otro cliente, y el código de puerta de otro usuario.

## Una suite, tres modelos

**Medimos** las 27 pruebas del servicio en el Mac, tres veces con Qwen3 4B y tres veces con Qwen3 14B a través de Ollama. Ambos corrieron con temperature 0 y seed 42. Claude Haiku 5.5 corrió los 20 evals una vez. Las otras siete pruebas arrancan servidores y envían muchas peticiones, y nuestro budget para llamadas a Anthropic cubría solo los evals. El modelo de backup fue Qwen3 8B para los runs de 4B y Qwen3 4B para los otros.

| Modelo | Runs | Pruebas en un run | Pasaron en cada run |
|---|---|---|---|
| Qwen3 4B | 3 | 27 | 16, 16, 16 |
| Qwen3 14B | 3 | 27 | 22, 21, 21 |
| Claude Haiku 5.5 | 1 | 20 | 20 |

[La figura 9.6](#fig-9-6) pone cada prueba de cada run en una sola grilla.

```figure
id: fig-9-6
kind: chart
title: los mismos 27 pruebas sobre tres modelos reales
claim: Qwen3 4B y Qwen3 14B fallaron casos distintos de la misma suite, y Claude Haiku 5.5 pasó los 20 evals.
caption: Cada fila es una prueba, y cada columna es un run de la suite. Una celda plum pasó. Una celda rosa falló, y su letra es la causa en la llave. Una celda punteada no corrió. De capture/lab/prodapp-mac/summary/evals-mac.json.
```

## Por qué falló cada caso

Leímos los eventos del stream, el estado del thread y las filas de base de datos de cada caso fallido. Cada fallo tiene una causa, y las causas caen en dos grupos.

| Causa | Tipo | Qwen3 4B | Qwen3 14B | Claude Haiku 5.5 |
|---|---|---|---|---|
| pidió el monto y la razón, y no propuso ningún reembolso | modelo | 3 casos | ninguno | ninguno |
| inventó `amount_cents` 10000 sin leer la orden | modelo | ninguno | 3 casos | ninguno |
| propuso `amount_cents` 0, y el aprobador lo aprobó | modelo | 1 caso | 1 caso | ninguno |
| abrió un ticket en lugar de un reembolso | modelo | 1 caso | ninguno | ninguno |
| no llamó `save_note` | modelo | 2 casos | ninguno | ninguno |
| respondió sin `search_faq` | modelo | 1 caso | ninguno | ninguno |
| un approve enviado después de que no se propuso ningún reembolso | prueba | 2 casos | ninguno | no corrió |
| un límite de tiempo que asumía el modelo scriptado | prueba | 1 caso | 1 caso | ninguno |
| uvicorn cerró el stream a 10 s, y el run terminó en el drain | prueba | ninguno | 1 caso en 2 de 3 runs | no corrió |

Dentro de un modelo, las causas no cambiaron de run a run. Qwen3 4B falló las mismas 11 pruebas en cada uno de sus 3 runs. Qwen3 14B falló los mismos cuatro evals y la prueba de crash en cada uno de sus 3 runs.

Los fallos de modelo son los resultados que la suite existe para encontrar. Qwen3 4B no llamaría `refund_order` hasta que el cliente diera un monto y una razón. Qwen3 14B la llamó al instante, con un monto que se inventó. `refund_order` rechazó 10000 cents sobre una orden de 8900, así que no se movió dinero. Sobre una orden de 12900 cents la misma suposición habría reembolsado el monto equivocado.

Claude Haiku 5.5 leyó la orden antes de proponer un reembolso, en 5 de 5 casos de reembolso. La leyó en el mismo turno tres veces y en un turno anterior del thread dos veces. Propuso el total de la orden cada vez.

El reembolso de cero es el caso que hay que recordar. Ambos modelos Qwen propusieron `amount_cents` 0 para `Refund ORD-e19-3`. La prueba lo aprobó, como lo haría una persona descuidada, y la herramienta escribió una fila de reembolso de 0 cents. [La sección 9.3](#s-approvals-and-the-idempotency-key) tiene el registro y los dos fixes. Con ellos, la fila de 0 cents desapareció en 6 de 6 reruns, y los evals de reembolso no pasaron más seguido que antes.

Las comprobaciones de estado tienen un punto ciego, y Claude Haiku 5.5 lo encontró. Después de que se escribió un reembolso aprobado, le dijo al cliente `It's pending human approval, so it isn't final yet.` La fila existía, la prueba pasó, y la respuesta estaba mal. Lee una muestra de respuestas a mano, o agrega una comprobación para los claims que te importen.

## Pruebas que conocían al modelo scriptado

Tres fallos estaban en las pruebas. La prueba de crash y la prueba de LangSmith pidieron un reembolso y luego postearon un approve sin una comprobación. Cuando el modelo no propuso ningún reembolso, `/approve` respondió 409 con un JSON body, y el helper parseó ese body como SSE. La prueba falló con un `ValueError` que no decía nada sobre el servicio.

La tercera prueba envió SIGTERM 3.5 s dentro de un run y esperaba que el run aún estuviera yendo. El modelo scriptado durmió 3 s en cada llamada. Qwen3 4B terminó el run entero en 1.45 s. El caso `hung_tool_times_out` tenía la misma falla en Qwen3 14B. Acotó la conversación entera a 5 s, y el run tomó 11.04 s, mientras el timeout de herramienta mismo funcionó.

Esas pruebas también filtraron. Cada una arrancaba workers de uvicorn y los paraba solo en su path de éxito. Después de los seis runs de Qwen, 12 workers de pruebas fallidas aún estaban corriendo. Con el worker de la prueba de carga, `lc_prod` tenía 77 conexiones, y parar los 12 dejó 17. Para los servidores de prueba en un bloque `finally`, o en un fixture.

Así que parte la suite en dos:

- **Pruebas de servicio** comprueban lo que el servicio promete: el lock, la comprobación de owner, la recuperación de crash, el shutdown y LangSmith quedando apagado. Manejalas con una petición que no deja elección al modelo, como un monto y una razón explícitos. Exige que cada run pase. [La sección 9.3](#s-approvals-and-the-idempotency-key) y [la sección 9.5](#s-timeouts-retries-backup-model-and-shutdown) las corrieron así.
- **Evals de modelo** comprueban qué hace el modelo con una petición ordinaria. Corre cada uno en cada modelo que deployes, y sigue una tasa de pasadas por caso.

## Repeticiones en un modelo local

La decodificación greedy con un seed fijo se repite a sí misma. Los tres runs de Qwen3 4B pasaron las mismas 16 pruebas. Entre el primer y el segundo run, 18 de 20 transcripts de eval matchearon palabra por palabra. Los dos que diferían eran las conversaciones más largas, el bucle desbocado y el thread de seis turnos, y sus llamadas a herramienta matchearon. Así que tres repeticiones de un modelo local greedy miden el servicio y no el modelo. Varía el seed o la temperatura cuando quieras una dispersión.

## El job de CI

El archivo `deploy/ci.yml` en el código de la app es un workflow que corre la suite en cada push con un contenedor de servicio Postgres. No está instalado bajo `.github/workflows` en este repositorio. Como está escrito usa el modelo scriptado, y no lo corrimos en GitHub Actions. Para correrlo en un modelo real, fija `MODEL` y dale al job una key o un servicio de Ollama. Mantén las dos mitades aparte: las pruebas de servicio en cada push, y los evals de modelo en un schedule con un umbral de tasa de pasadas por caso.

```takeaways
- Ascierte sobre llamadas a herramienta, argumentos de herramienta, filas de base de datos y estado del thread, no sobre el texto exacto de la respuesta.
- Comprueba los claims de la respuesta que importen, como un status de reembolso.
- Comprueba que el modelo propuso la acción antes de que la prueba la apruebe.
- Maneja las pruebas de servicio con peticiones que fijen la llamada a herramienta, y exige que cada run pase.
- Corre los evals de modelo en cada modelo deployado, y sigue una tasa de pasadas por caso.
- Varía el seed cuando repitas un modelo local greedy, o las repeticiones no miden nada.
```

Sources: capture/lab/prodapp-mac/summary/evals-mac.json, capture/lab/prodapp-mac/runs/summary/suite-mac.json, capture/lab/prodapp-mac/runs/suite/qwen3-4b/rep-1/pytest.txt, capture/lab/prodapp-mac/runs/suite/qwen3-14b/rep-1/pytest.txt, capture/lab/prodapp-mac/runs/suite/haiku/rep-1/pytest.txt, capture/lab/prodapp-mac/runs/suite/qwen3-14b/rep-1/cases/19-new_message_while_waiting_for_approval.json, capture/lab/prodapp-mac/code/tests/test_evals.py, capture/lab/prodapp-mac/code/tests/conftest.py, capture/lab/prodapp-mac/code/tests/procs.py, capture/lab/prodapp-mac/code/tests/test_durability.py, capture/lab/prodapp-mac/code/deploy/ci.yml, capture/lab/prodapp-mac/code/scripts/causes.json, capture/lab/prodapp-mac/summary/fix-mac.json.