# Dispatcher de llamadas a funciones

> El dispatcher es donde el harness paga por cada promesa que hizo el esquema. Timeouts, reintentos, deduplicación, mapeo de errores. Todo en una única costura.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 13 lecciones 01-07, Fase 14 lección 01
**Tiempo:** ~90 minutos

## Objetivos de aprendizaje
- Envolver el handler de una herramienta en un timeout por llamada que devuelva un error tipado en lugar de dejar el bucle colgado.
- Aplicar reintentos con backoff exponencial con jitter y un número máximo de intentos.
- Deduplicar reintentos mediante una clave de idempotencia para que un reintento que compite con un original lento no se ejecute dos veces.
- Mapear las excepciones del handler y los fallos de transporte a un único envelope de error que el bucle del harness ya entiende.
- Acotar el dispatch paralelo con un límite de concurrencia para que un fan-out de cuarenta llamadas a herramientas no agote el bucle de eventos.

```figure
cf-dispatch-retry
```

## Dónde se ubica el dispatcher

Entre el bucle del harness (lección veinte) y el registry de herramientas (lección veintiuno). El transport (lección veintidós) alimenta el bucle. El bucle entrega una llamada a herramienta al dispatcher. El dispatcher llama al registry, ejecuta el handler y devuelve un resultado o un envelope de error con formato JSON-RPC.

```mermaid
flowchart TD
    loop[Bucle del entorno de ejecución]
    disp[despachador]
    reg[registro de herramientas]
    handler[manejador]
    loop --> disp
    disp -->|obtener nombre| reg
    disp -->|validar args| reg
    disp -->|asyncio.wait_for manejador args timeout| handler
    handler -->|success| disp
    handler -->|TimeoutError -> reintentar o fallar| disp
    handler -->|Excepción: asignar un código de error| disp
    disp -->|Resultado ok o <br/>DispatchError| loop
```

El dispatcher es la única capa que sabe de temporizadores, reintentos e idempotencia. El bucle no. El registry no. El handler no. Ese aislamiento es el objetivo.

## Timeouts

Cada herramienta tiene un timeout por defecto. La entrada del registry contiene `timeout_ms`. El dispatcher lo sobrescribe con un override por llamada cuando el harness pasa uno. Usamos `asyncio.wait_for`. Al agotarse el timeout, se cancela la tarea del handler y el dispatcher devuelve `DispatchError(kind="timeout")`.

Un timeout no es un error reintentable por defecto en herramientas no idempotentes. Un `db.write` que agotó el timeout puede haberse confirmado o no. Reintentar duplica la escritura. El dispatcher respeta el flag `idempotent` de la entrada del registry. Las herramientas idempotentes se reintentan. Las no idempotentes no.

## Reintentos con backoff exponencial

La política de reintentos es de tres intentos como máximo. El backoff es exponencial con jitter.

```text
attempt 1  -> delay 0
attempt 2  -> delay 0.1s * (1 + random[0..0.5])
attempt 3  -> delay 0.4s * (1 + random[0..0.5])
```

Solo los errores `timeout` y `transient` se reintentan. Un error `schema`, un `not_found` o un error `internal` no se reintenta. Los errores de esquema son deterministas. Reintentar no cambia el resultado y quema presupuesto.

El bucle de reintentos respeta el presupuesto del harness. Si el presupuesto del llamante tiene cero llamadas a herramientas restantes, el dispatcher falla de inmediato en el primer intento y devuelve `kind="budget_exceeded"`.

## Deduplicación por clave de idempotencia

Un reintento que se dispara mientras el original sigue en curso es un bug real de producción. La primera llamada queda colgada a los cuatro coma nueve segundos (justo por debajo del timeout). El reintento se dispara a los cinco segundos. Ahora dos peticiones compiten contra el mismo backend. Si la herramienta es `payments.charge`, se cobra dos veces.

El dispatcher acepta opcionalmente `idempotency_key`. Si la misma clave está en curso cuando llega una llamada, el dispatcher espera el future en curso y devuelve su resultado. La caché conserva las claves durante sesenta segundos tras completarse, para absorber reintentos tardíos.

La clave es responsabilidad del llamante. El harness la deriva del planner: `f"{step_id}:{tool_name}:{hash(args)}"`. El dispatcher no inventa claves, porque derivar una clave solo a partir de los argumentos hace que dos llamadas semánticamente distintas parezcan iguales.

## Envelope de error

Un dispatch fallido devuelve una única estructura.

```text
DispatchError
  kind        : "timeout" | "transient" | "schema" | "not_found" | "internal" | "budget_exceeded"
  message     : str
  attempts    : int
  jsonrpc_code: int   (one of -32601, -32602, -32603)
```

El bucle del harness mapea `kind` al siguiente estado. `schema` y `not_found` van a `on_error` y activan una replanificación. `timeout` y `transient` van a `on_error` y pueden replanificar o no según los intentos. `budget_exceeded` activa `on_budget_exceeded`.

## Límite de concurrencia en el fan-out

`gather(*calls)` ejecuta todas las corrutinas simultáneamente. Con cuarenta llamadas a herramientas, eso son cuarenta sockets abiertos o cuarenta pipes de subprocess. A la mayoría de los backends no les gustan cuarenta conexiones paralelas desde un mismo cliente.

El dispatcher envuelve `gather` en un semáforo. El límite de concurrencia por defecto es ocho. Cada llamada adquiere el semáforo antes de despachar y lo libera al completarse. El llamante ve una salida con forma de `gather`, pero el scheduling real queda acotado.

## Flujo de una llamada

```mermaid
flowchart TD
    start([llamador: dispatch name, args, opts])
    validate[registry.validate name, args]
    schema_err[DispatchError kind=schema]
    idem_check{¿caché de idempotencia?}
    in_flight[esperar future existente]
    cached[devolver resultado en caché]
    attempt[asyncio.wait_for handler args, timeout]
    success[caché + devolver resultado]
    timeout_branch{¿TimeoutError + idempotente?}
    retry[reintentar con backoff]
    fail[DispatchError]
    transient_branch{¿TransientError?}
    other[mapear Exception a kind, sin reintento]
    exhausted[DispatchError]

    start --> validate
    validate -->|errores| schema_err
    validate -->|ok| idem_check
    idem_check -->|acierto en vuelo| in_flight
    idem_check -->|acierto reciente| cached
    idem_check -->|fallo de caché| attempt
    attempt --> success
    attempt --> timeout_branch
    timeout_branch -->|sí| retry
    timeout_branch -->|no| fail
    attempt --> transient_branch
    transient_branch -->|sí, intentos restantes| retry
    transient_branch -->|agotado| exhausted
    attempt --> other
    retry --> attempt
```

## Cómo leer el código

`code/main.py` define `Dispatcher`, `DispatchError` y `TransientError`. El dispatcher recibe un registry en su construcción. El async `dispatch(name, args, ...)` es el único punto de entrada. Los timeouts por intento se aplican en línea dentro de `_run_with_retries` usando `asyncio.wait_for`. `gather_bounded(calls)` ejecuta muchos dispatch respetando el límite de concurrencia.

`code/tests/test_dispatcher.py` cubre el disparo del timeout, el reintento ante errores transitorios, la ausencia de reintento ante un error de esquema, la deduplicación por idempotencia (dos llamadas concurrentes con la misma clave se colapsan en una sola invocación del handler) y el límite de concurrencia (el semáforo en acción).

Los tests usan `asyncio.sleep(0)` y handlers deterministas basados en `Counter`, así que terminan en milisegundos y no dependen del tiempo de reloj.

## Para profundizar

Dos extensiones que añaden los dispatchers de producción. Primero, logging estructurado en cada transición (lo que el flujo de eventos del bucle ya te da, pero el dispatcher también debería emitir los eventos `dispatch.attempt` y `dispatch.retry`). Segundo, circuit breakers: tras N fallos en una ventana, la herramienta obtiene un período de cooldown en el que los dispatch devuelven inmediatamente `kind="circuit_open"` en lugar de intentar el handler. Ambas encajan sobre este dispatcher sin cambiar el contrato.

La lección veinticuatro conecta el dispatcher a un agente plan-and-execute para que veas las cuatro piezas en movimiento.