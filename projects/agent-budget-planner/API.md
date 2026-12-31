# Contrato público de implementación

Importa `execute_jobs` y proporciona `invoke(job) -> (value, actual_cost)`. Usa `unit=nano_dollars` solo cuando las tarifas y los recibos se hayan convertido de verdad a esa unidad.

Los costos son recibos enteros suministrados por quien llama. Una fecha límite monótona condiciona el despacho, pero no puede interrumpir un callback sincrónico. El libro mayor es de un solo proceso y vive en memoria.

Tanto la repetición (`schedule`) como la ejecución (`execute_jobs`) emiten `events[].status`. Los desenlaces de la repetición son `completed` o `rejected`; los eventos rechazados incluyen un `reason` de `deadline` o `budget exceeded`. La ejecución también puede devolver `needs_reconciliation` cuando el uso real se desconoce o supera la reserva. Los campos de costo y tiempo propios de cada modo conservan significados distintos.

### main.py

```python
def nonnegative(value)
def estimate(input_tokens, output_limit, input_rate, output_rate)
def ledger(limit)
def reserve(state, request_id, amount)
def settle(state, request_id, actual)
def schedule(jobs, limit, deadline_ms)
```

Las pruebas de etapa especifican resultados ordinarios y entradas rechazadas. No sustituyas las importaciones del aprendiz por importaciones de la solución de referencia. La etapa final también ejecuta el controlador de entrada provisto contra tu implementación acumulativa.
