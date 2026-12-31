---
id: production-agent-runtimes
title: Production Agent Runtimes and Queues
code: PA
subtitle: Elige un entorno de ejecución, recupera el estado, reserva tareas y limita los reintentos de lectura con Python y Go.
hue: 30
sources: phases/14-agent-engineering/29-production-runtimes, phases/15-autonomous-systems/12-durable-execution, phases/16-multi-agent-and-swarms/22-production-scaling-queues-checkpoints, projects/durable-agent-jobs, projects/cloud-agent-with-aws-strands, manuals/agent-substrate-101
source_hash: 5089cfb1618d666e
---

## Elige la forma del runtime
type: concepts
from: phases/14-agent-engineering/29-production-runtimes/docs/en.md, phases/15-autonomous-systems/12-durable-execution/docs/en.md, phases/16-multi-agent-and-swarms/22-production-scaling-queues-checkpoints/docs/en.md

- **Petición-respuesta**: HTTP síncrono. El usuario espera. Solo tareas cortas (<30s).
- **Streaming**: SSE o WebSocket. Vigila la latencia del primer token y la latencia de cola.
- **Ejecución durable**: estado en checkpoint tras cada paso. Reanuda automáticamente ante fallos.
- **Basada en colas**: productor, pool de workers, DLQ. Vigila la profundidad de la cola y el tamaño de la DLQ.
- **Dirigida por eventos**: el agente se suscribe a disparadores. Vigila la latencia de evento-a-inicio.
- **Programada**: forma de cron. Combínala con ejecución durable.
- **Workflow y actividad**: código de orquestación determinista. Cada llamada a LLM o herramienta es una actividad registrada.
- **Exactamente-una-vez efectivo**: entrega at-least-once más un consumidor idempotente.

## Almacén durable de jobs
type: architecture
from: projects/durable-agent-jobs/API.md, projects/durable-agent-jobs/README.md

```arch
node | enq | 1,1 | enqueue | --store, --input | client
node | lock | 2,1 | ledger.lock | bloqueo advisory | store
node | jobs | 3,1 | jobs.json | ID, State, Version | store
node | wrk | 1,2 | worker | claim, efecto, completar | process
node | inp | 2,2 | inputs/<id>.json | entrada inmutable | store
node | eff | 3,2 | effects/<id>.json | recibo inmutable | store
edge | enq | lock | leer-modificar-escribir
edge | lock | jobs | snapshot
edge | enq | inp | texto
edge | wrk | lock | ClaimNext
edge | wrk | eff | recibo
```

## Ciclo de vida del job en las etapas
type: flow
from: projects/durable-agent-jobs/solution/stage1.go, projects/durable-agent-jobs/solution/stage2.go, projects/durable-agent-jobs/solution/stage3.go, projects/durable-agent-jobs/solution/stage4.go

1. **NewJob**: el ID debe coincidir con `^[a-z][a-z0-9-]{0,63}$`. El estado es queued, versión 0.
2. **ClaimJob**: necesita la versión esperada y estado queued. Si no, `ErrConflict`.
3. **ClaimJob**: `Attempts >= maxAttempts` da `ErrLimit`.
4. **ClaimJob**: `Version++`, `Attempts++`, `LeaseUntil = now + ttl`, estado running.
5. **Finish**: versión actual, estado running y `now < LeaseUntil`. Estado completed.
6. **Reclaim**: running y `now >= LeaseUntil`. Estado queued, `Version++` excluye (vallada) al worker viejo.
7. **Save**: `ValidateJobs`, escribir temp, `f.Sync()`, `os.Rename`. Límite 4 MiB.

## CLI de jobs durables
type: command-table
from: projects/durable-agent-jobs/README.md, projects/durable-agent-jobs/API.md

| Comando | Qué hace |
|---|---|
| `go build -o /tmp/durable-jobs .` | Construye el binario de referencia en `solution` |
| `enqueue --store <dir> --input <file>` | Añade jobs. La reentrega idéntica es segura |
| `worker --store <dir> --max-jobs 100` | Reclama y ejecuta hasta 100 jobs |
| `status --store <dir>` | Muestra jobs, efectos disponibles y alcance |
| `--crash-after effect` | Sale con 86 después de que exista el recibo |
| `--crash-after claim` | Sale con 86 antes de que exista una salida |
| `--now-ms 111 --lease-ms 10` | Reloj lógico. El lease viejo expiró |
| `go run . demo` | Ejecuta la secuencia de caída con efecto |

## Ejecutar los demos
type: task-table
from: phases/14-agent-engineering/29-production-runtimes/docs/en.md, projects/durable-agent-jobs/README.md, projects/cloud-agent-with-aws-strands/README.md, projects/cloud-agent-with-aws-strands/requirements-framework.txt

| Tarea | Código |
|---|---|
| Ejecutar la demo de una lección | `python3 code/main.py` |
| Calificar una referencia de proyecto | `--all --solution --strict` |
| Ejecutar el lector cloud | `python3 cli.py samples/input.json` |
| Leer AWS en vivo en su lugar | `python3 cli.py <input> --mode aws` |
| Fijar el SDK opcional | `strands-agents==1.57.1` |

## Replay de actividades desde un registro de eventos
type: annotated-code
lang: python
from: phases/15-autonomous-systems/12-durable-execution/code/main.py

```python
@activity("call_llm")                    # cada llamada al LLM es una actividad
def call_llm(doc_count: int) -> str:
    return f"summary({doc_count}_docs)"
hit = log.lookup(name, args)             # evento done con los mismos args
if hit:
    return hit["result"]                 # replay, sin nueva ejecución
log.append({"name": name, "args": list(args), "status": "started"})
result = fn(*args)                       # corre solo si no está en el log
log.append({"name": name, "args": list(args),
            "status": "done", "result": result})
```

## Checkpoint por super-paso
type: annotated-code
lang: python
from: phases/16-multi-agent-and-swarms/22-production-scaling-queues-checkpoints/code/main.py

```python
store = CheckpointStore(db_path)         # tabla SQLite checkpoints
store.write(thread_id, super_step, dict(state))  # una fila por paso
restored = store.latest(thread_id)       # ORDER BY super_step DESC
super_step, state = restored
super_step += 1                          # reanuda tras el último paso
run_agent_with_checkpoint(store, "t-1", crash_at=3, goal=5)
final = run_agent_with_checkpoint(store, "t-1", goal=5)  # worker 2
await asyncio.gather(*(sim_llm_call_async() for _ in range(n)))
```

## Contrato del lector cloud con alcance
type: annotated-code
lang: python
from: projects/cloud-agent-with-aws-strands/API.md, projects/cloud-agent-with-aws-strands/solution/plan.py, projects/cloud-agent-with-aws-strands/solution/executor.py, projects/cloud-agent-with-aws-strands/solution/retry.py, projects/cloud-agent-with-aws-strands/solution/cli.py

```python
ALLOWED = {"inventory.list", "metrics.read", "logs.read"}
validate_plan(raw, scope)        # de una a diez acciones, solo lectura, en alcance
execute(plan, provider, max_steps=5, max_chars=4000)
# sobre presupuesto: estado budget_exhausted
request_key(operation, resource) # sha256 del par JSON
cached_read(operation, resource, provider, cache, retries=2)
# acierto de caché: intentos 0. Solo TimeoutError reintenta
run(payload, provider)           # añade recibos con cached, attempts
parse_model_plan(text, scope)    # el plan del modelo va a validate_plan
```

## Valores por defecto
type: defaults
from: projects/durable-agent-jobs/API.md, projects/durable-agent-jobs/solution/main.go, projects/cloud-agent-with-aws-strands/solution/executor.py, projects/cloud-agent-with-aws-strands/solution/retry.py, projects/cloud-agent-with-aws-strands/solution/cli.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `--lease-ms` | 30000 | Lease de claim en milisegundos |
| `--max-attempts` | 3 | Después el job espera reconciliación manual |
| `--max-jobs` | 1 | Jobs por invocación de worker |
| `--delay-ms` | 0 | Rango 0..60000 |
| `--now-ms` | -1 | -1 significa hora actual de pared |
| `max_steps` | 5 | Presupuesto de pasos. `max_chars` es 4000 |
| `retries` | 2 | En `cached_read`. El `run` de la CLI pasa 1 |

## Solución de problemas
type: troubleshooting
from: phases/14-agent-engineering/29-production-runtimes/docs/en.md, phases/15-autonomous-systems/12-durable-execution/docs/en.md, phases/16-multi-agent-and-swarms/22-production-scaling-queues-checkpoints/docs/en.md, projects/durable-agent-jobs/README.md, projects/durable-agent-jobs/API.md, projects/durable-agent-jobs/solution/stage3.go

| Síntoma | Causa | Arreglo |
|---|---|---|
| Los usuarios cuelgan, los reintentos se acumulan | Petición-respuesta para una tarea de 5 minutos | Usa una cola o la forma durable |
| Los jobs fallidos desaparecen | Workers de cola sin dead-letter | Añade una cola de mensajes muertos (DLQ) y expón su tamaño |
| Fallos invisibles hasta que un usuario los reporta | Corrida en segundo plano sin exportación de trazas | Exporta spans de OpenTelemetry GenAI |
| La caída reejecuta herramientas y vuelve a facturar llamadas LLM | Bucle `while True` ingenuo | Registra cada llamada como actividad y haz replay |
| La finalización devuelve conflicto | Worker obsoleto: cambió versión o lease | El nuevo claim termina el job |
| El job se queda en el tope de intentos | Se alcanzó `--max-attempts` | Reconcilia el job visible manualmente |
| El replay diverge | Reloj de pared dentro de una decisión del workflow | Regístralo como efecto secundario |
| 10 000 llamadas usan 10GB de stacks | Un hilo por cada llamada LLM | Usa async para la capa de I/O |

## Preguntas
type: qa
from: phases/15-autonomous-systems/12-durable-execution/docs/en.md, projects/durable-agent-jobs/README.md, projects/cloud-agent-with-aws-strands/README.md, phases/16-multi-agent-and-swarms/22-production-scaling-queues-checkpoints/docs/en.md

- **¿Qué backend de checkpoint?** PostgreSQL sobrevive a los despliegues. SQLite solo para desarrollo local. Redis es efímero salvo que configures AOF/snapshot.
- **¿Cuándo la ejecución durable es incorrecta?** Corridas más cortas que unos minutos sin entrada humana, o recuperación estrictamente de solo lectura.
- **¿Arregla la durabilidad la degradación de 35 minutos?** No. Añade HITL fresco en la reentrada y kill switches de presupuesto.
- **¿El recibo es exactamente una vez?** No. La ejecución es at-least-once. El recibo hace idempotente solo este efecto local.
- **¿Por qué dos lecturas del proveedor para tres pasos?** Un metrics.read repetido usa la caché local de la petición.
- **¿Qué muestra la recuperación?** `incident-summary` está completed v4, attempts 2, con `reused_effect: true`.

## Consejos
type: tips
from: phases/16-multi-agent-and-swarms/22-production-scaling-queues-checkpoints/docs/en.md, projects/durable-agent-jobs/README.md, projects/durable-agent-jobs/API.md

- Empieza con FastAPI + Postgres. Mejora cuando midas que falla.
- Pon una clave de deduplicación en cada llamada con efecto secundario.
- Usa el patrón outbox para pagos y llamadas a APIs externas.
- Usa despliegues rainbow. Nunca mates corridas de agentes en vuelo durante despliegues.
- Usa async para I/O. Usa hilos solo para posprocesamiento ligado a CPU.
- Mantén el almacén de jobs en un único sistema de archivos POSIX local. No lo pongas en NFS.
- No edites archivos de almacenamiento mientras los workers corren.