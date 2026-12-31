# Workers, el advisory lock y el costo de una conversación

> Con un modelo real el techo es el servidor de modelo, así que agrega workers para disponibilidad, toma el lock del thread y precia una conversación desde tokens medidos.

El tráfico se duplica, y arrancas un segundo worker de uvicorn. Dos peticiones del mismo thread ahora llegan a dos procesos. Un lock in-process ya no los detiene, y ambas ejecuciones escriben a una sola cadena de checkpoints. La segunda pregunta es qué te compra el worker extra, y cuánto cuesta cada conversación.

Al terminar esta sección puedes correr varios workers con un lock de Postgres por thread. Puedes encontrar el recurso que limita el throughput, y estimar el precio de 1,000 conversaciones desde conteos de tokens que mediste.

## Una ejecución por thread, entre procesos

**Advisory lock:** un lock de Postgres sobre un número que elige tu código, sostenido por una session y liberado cuando la session termina. El servicio hashea el thread id a ese número con `hashtextextended`.

```listing
title: el lock del thread: un advisory lock de Postgres en una conexión dedicada
source: capture/lab/prodapp-mac/code/app/locks.py
lang: python
---
KEY = "select {fn}(hashtextextended(%s, 0))"
…
    async def acquire(self, thread_id):
        if thread_id in self.held:
            return False
        self.held.add(thread_id)
        if await self.call("pg_try_advisory_lock", thread_id):
            return True
        self.held.discard(thread_id)
        return False
```

Tres elecciones en esa clase importan.

- Cada worker sostiene sus locks en una conexión propia suya, fuera del pool. Con locks en conexiones del pool, 20 ejecuciones sostendrían las 20 conexiones. Sus escrituras de checkpoint esperarían entonces por una 21a conexión.
- Un advisory lock es reentrante dentro de una session, así que una segunda petición en el mismo worker recibiría el lock de nuevo. El set `held` lo rechaza primero.
- Cuando un worker muere, Postgres termina su session y libera sus locks. No se necesita ningún lease ni timer.

**Medimos** la prueba de race en el Mac en cada uno de las seis ejecuciones de Qwen de la suite, tres por modelo. Arranca dos procesos uvicorn, A y B, sobre una base de datos. El resultado fue el mismo en 6 de 6 ejecuciones.

- Una ejecución a A y otro a B en el mismo thread, a la vez: un 200, un 409 y un mensaje humano.
- Dos ejecuciones enviadas a A en el mismo thread: un 200 y un 409.
- Una ejecución enviada a B mientras A tenía el thread: 409.
- A matado con SIGKILL mientras tenía el thread, y luego una ejecución enviada a B: 200. El lock quedó libre en cuanto murió el proceso.

## Dónde está el techo

**Medimos** el servicio bajo carga en el Mac con Qwen3 4B, una ejecución de cada celda. Cada usuario tenía un thread y envió cuatro peticiones en orden. Eran una pregunta de orden, una pregunta de FAQ, un reembolso con el monto y la razón, y la aprobación. Todos los usuarios arrancaron a la vez. El generador de carga corrió en el mismo Mac con un read timeout de 120 s, y cada worker tenía un pool de 20. Las peticiones fueron a los workers por turno.

Como baseline, un usuario solo corrió 5 sessions de 4 peticiones. Una ejecución tomó una mediana de 3.0 s, y el usuario terminó 0.269 runs por segundo. Servidores de prueba que filtraron sostuvieron 66 conexiones de Postgres durante este baseline, así que trátalo como una referencia aproximada.

| Workers | Usuarios a la vez | Peticiones | Timeouts de cliente | 409 en approve | Runs por segundo | Mediana s por ejecución | Percentil 95 s | Conexiones de Postgres, máx |
|---|---|---|---|---|---|---|---|---|
| 1 | 10 | 40 | 0 | 2 | 0.259 | 36.0 | 51.1 | 11 |
| 2 | 10 | 40 | 0 | 2 | 0.242 | 38.3 | 48.6 | 15 |
| 4 | 10 | 40 | 0 | 2 | 0.258 | 35.6 | 46.7 | 26 |
| 1 | 50 | 157 | 48 | 2 | 0.208 | 164.7 | 192.5 | 22 |
| 2 | 50 | 163 | 46 | 4 | 0.216 | 152.5 | 188.7 | 35 |
| 4 | 50 | 159 | 49 | 1 | 0.220 | 145.6 | 181.4 | 48 |

[La figura 9.7](#fig-9-7) pone las tres mediciones lado a lado.

```figure
id: fig-9-7
kind: chart
title: workers contra el servidor de modelo, Qwen3 4B en el Mac
claim: Más workers de uvicorn no subieron el throughput, porque cada run esperaba al único servidor Ollama.
caption: El panel izquierdo son runs terminados por segundo, por workers. El panel central son segundos por run, con un punto en la mediana y una barra al percentil 95. El panel derecho es Ollama solo, con 1 a 8 peticiones a la vez. De capture/lab/prodapp-mac/summary/load-mac.json.
```

El throughput no se movió. Diez usuarios terminaron 0.242 a 0.259 runs por segundo, y cincuenta 0.208 a 0.220, con 1, 2 o 4 workers. Un usuario solo terminó 0.269. Cada usuario extra solo esperó más tiempo. Una ejecución mediana tomó 3.0 s solo, 36 a 38 s con diez usuarios y 146 a 165 s con cincuenta.

La espera estaba delante del modelo. En un probe de Ollama solo, ocho peticiones enviadas a la vez volvieron una tras otra, aproximadamente un segundo de diferencia. Una petición sola produjo 45 a 50 output tokens por segundo. Con 4 u 8 peticiones a la vez, todas juntas produjeron 17 a 20. Cada una de esas peticiones reportó 0.45 a 1.34 s de `load_duration`, contra 0.13 s sola. No encontramos la causa de esa caída.

Postgres estaba lejos de su límite. La celda más ocupada tenía 48 conexiones, con 4 workers, y cada ejecución escribió unos 20 KB de filas de checkpoint.

Cincuenta usuarios rompieron a los clientes primero. En cada celda de 50 usuarios, 46 a 49 de las 50 sessions terminaron con `ReadTimeout`. El stream no envió ningún byte por 120 s mientras la ejecución esperaba al modelo.

Las ejecuciones no se detuvieron con ellos. En la celda de 1 worker el servidor terminó 107 ejecuciones como `done`, 29 como `interrupted` y 19 como `cancelled` en el shutdown. Los clientes vieron 102 `done` y 5 `interrupted`. Con una línea de comentario SSE cada 15 s, la misma celda de 1 worker no perdió ninguna session. Tuvo 0 read timeouts en 200 peticiones, a 0.231 runs por segundo. [La sección 9.1](#s-the-run-endpoint-and-its-stream) tiene esa ejecución y su código.

**Nuestra posición:** en un servidor de modelo, los workers uvicorn extra te compran disponibilidad y nada más. Mide el servidor de modelo solo antes de dimensionar el servicio, y agrega capacidad de modelo para throughput. La columna 409 es el modelo: en cada celda 1 a 4 usuarios no recibieron propuesta, así que su approve no reanudó nada.

## El costo de una conversación

Un precio por conversación necesita tres números: las llamadas a modelo en una conversación, los input tokens y los output tokens. Cada uno debe venir del usage del proveedor de cada llamada, como mostró [la sección 9.4](#s-opentelemetry-spans-with-langsmith-off). Los spans se perdieron un quinto de los input tokens ahí.

**Medimos** los 20 evals en el Mac, con conteos de tokens desde un callback en cada llamada a modelo. Claude Haiku 5.5 corrió una vez. Las filas de Qwen son la primera ejecución de cada modelo. La fila de Qwen3 4B cuenta solo llamadas dentro de spans, porque su log de usage aún no estaba encendido. El caso 9 no llama modelo, así que cada fila tiene 19 conversaciones.

| Modelo | Llamadas a modelo por conversación, mediana y máx | Input tokens, mediana y media | Output tokens, mediana y media | Segundos de modelo por conversación, mediana |
|---|---|---|---|---|
| Claude Haiku 5.5 | 2, 14 | 1,989, 4,004 | 214, 394 | 4.01 |
| Qwen3 14B | 2, 12 | 992, 1,799 | 60, 113 | 12.97 |
| Qwen3 4B, solo spans | 2, 8 | 1,166, 1,344 | 50, 66 | 1.26 |

El recuento depende tanto del tokenizador como del comportamiento del modelo. Para una pregunta frecuente, la primera llamada a Claude Haiku 5.5 usó 912 tokens de entrada. La llamada a Qwen3 4B usó 557 y la de Qwen3 14B, 454. Ambos modelos Qwen usan el mismo tokenizador. La diferencia se debe a sus plantillas de conversación.

La suite de Haiku entera usó 64 llamadas, 76,076 input tokens y 7,493 output tokens. Al precio de lista eso fue $0.011353. Ese es el dinero que salió. El precio de 1,000 conversaciones así se sigue de los conteos por conversación y de los precios de lista del 2026-11-14.

| Modelo | $ por MTok, input y output | $ por 1,000 conversaciones | La conversación más costosa |
|---|---|---|---|
| Claude Haiku 5.5 | 0.10, 0.50 | 0.61 | $0.0028 |
| Claude Haiku 4.5 | 1.00, 5.00 | 6.06 | $0.0276 |
| Claude Sonnet 5.5 | 2.00, 10.00 | 12.11 | $0.0552 |
| Claude Sonnet 4.6 | 3.00, 15.00 | 18.17 | $0.0829 |
| Claude Opus 5.5 | 4.00, 20.00 | 24.22 | $0.1105 |

Solo la primera fila contiene mediciones directas. Las demás aplican otras tarifas a los recuentos de Haiku 5.5. Cada modelo puede hacer llamadas distintas. Según la página de precios, el tokenizador anterior de Sonnet 4.6 y versiones previas cuenta un 30% menos de tokens. Interpreta esas filas como estimaciones.

La media incluye las dos conversaciones más costosas: la que se descontroló y la de seis turnos. La proporción de cada tipo de conversación dependerá de tu tráfico.

Para los modelos locales el precio es la máquina. Qwen3 14B gastó una mediana de 12.97 s de tiempo de modelo por conversación, y Qwen3 4B 1.26 s. La prueba de carga de arriba muestra cuántos de esos sirve el Mac a la vez.

```takeaways
- Toma el lock del thread con pg_try_advisory_lock en una conexión dedicada por worker.
- Agrega workers para disponibilidad, y mide el servidor de modelo antes de agregar más.
- Dimensiona el pool de Postgres y max_connections por una conexión de lock más el pool, por worker.
- Envía un heartbeat en el stream, para que los clientes en cola no golpeen su read timeout.
- Cuenta tokens desde el usage del proveedor de cada llamada, incluidas las llamadas del summarizer.
- Calcula el coste de las conversaciones con los recuentos medidos. Si usas otro tokenizador, el coste por ejecución es una estimación.
```

Sources: capture/lab/prodapp-mac/code/app/locks.py, capture/lab/prodapp-mac/code/app/server.py, capture/lab/prodapp-mac/code/load/loadtest.py, capture/lab/prodapp-mac/code/scripts/ollama_parallel.py, capture/lab/prodapp-mac/code/scripts/cost_real.py, capture/lab/prodapp-mac/code/cost/prices.json, capture/lab/prodapp-mac/code/tests/test_workers.py, capture/lab/prodapp-mac/summary/load-mac.json, capture/lab/prodapp-mac/summary/cost-mac.json, capture/lab/prodapp-mac/summary/evals-mac.json, capture/lab/prodapp-mac/runs/load/load-summary.json, capture/lab/prodapp-mac/runs/load/ollama-parallel.json, capture/lab/prodapp-mac/summary/fix-mac.json, capture/lab/prodapp-mac/runs/fix/load/load-summary.json; the Anthropic pricing page, fetched 2026-11-14.