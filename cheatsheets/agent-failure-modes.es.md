---
id: agent-failure-modes
title: Why Agents Fail
code: WA
subtitle: Name the failure, find it in the trace, gate it. Detectors, MAST, retry storms, PVE and a trace debugger.
hue: 0
sources: phases/14-agent-engineering/25-multi-agent-debate, phases/14-agent-engineering/26-failure-modes-agentic, phases/14-agent-engineering/27-prompt-injection-defense, phases/16-multi-agent-and-swarms/23-failure-modes-mast-groupthink, projects/agent-trace-debugger
source_hash: 7b1f84213ea46a0a
---

## Síntomas, causas, arreglos
type: troubleshooting
span: 2
from: phases/14-agent-engineering/26-failure-modes-agentic/docs/en.md, phases/16-multi-agent-and-swarms/23-failure-modes-mast-groupthink/docs/en.md, phases/14-agent-engineering/27-prompt-injection-defense/docs/en.md, phases/14-agent-engineering/25-multi-agent-debate/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Mensaje de éxito con un error 400 | Alucinación de éxito | Re-sondea el estado. ¿Se creó realmente el archivo? |
| Una llamada incorrecta dispara cuatro llamadas de API | Error en cascada | Gates de verificación automatizados en cada paso |
| La carga downstream sube a 10x | Tormenta de retries | Circuit breakers y budgets de retry acotados por request |
| Decaimiento gradual de accuracy, sin crash | Envenenamiento de memoria | Log append-only, procedencia, verifier no escribible |
| Tres agentes dan la misma respuesta incorrecta | Colapso de monocultura | Usa prompts y/o modelos diversos |
| Dos agentes creen que ambos son el reviewer | Ambigüedad de rol | Contratos de rol explícitos y tests de aceptación por tarea |
| El agente A cree que terminó, el agente B sigue corriendo | Drift de estado | Estado compartido versionado, checkpoints de sincronización |
| La página recuperada sobreescribe el prompt del desarrollador | Inyección indirecta de prompt | Trata todo contenido recuperado como no confiable. Agrega PVE |

## Cinco modos recurrentes y sus detectores
type: command-table
from: phases/14-agent-engineering/26-failure-modes-agentic/code/main.py, phases/14-agent-engineering/26-failure-modes-agentic/docs/en.md

| Comando | Qué hace |
|---|---|
| `detect_hallucinated_action` | Nombre de herramienta fuera de `KNOWN_TOOLS` |
| `detect_scope_creep` | Llamada `write_file` sin palabra de escritura en el request |
| `detect_cascading_errors` | Un error, y luego 2 o más llamadas de herramientas después |
| `detect_context_loss` | Aparece un token de "no" en los args de la herramienta |
| `detect_tool_misuse` | Faltan args requeridos según el schema de la herramienta |
| `detect_success_hallucination` | Afirmación de éxito, intención de write, estado sin cambios |
| `tag(trace)` | Corre todos los `DETECTORS`, devuelve las etiquetas |
| `python3 code/main.py` | Etiquetas por trace y distribución agregada |

## Categorías raíz de MAST
type: concepts
from: phases/16-multi-agent-and-swarms/23-failure-modes-mast-groupthink/docs/en.md, phases/16-multi-agent-and-swarms/23-failure-modes-mast-groupthink/code/main.py, phases/14-agent-engineering/26-failure-modes-agentic/docs/en.md

- **Fuente**: 1642 traces de ejecución, 7 MAS open-source, 41-86.7% de tasa de fallo.
- **Problemas de especificación (41.77%)**: ambigüedad de rol, tarea poco clara, criterios de éxito implícitos.
- **Fallos de coordinación (36.94%)**: mensajes perdidos, estado compartido no sincronizado, drift de estado.
- **Brechas de verificación (21.30%)**: un agente afirma éxito y nadie verifica.
- **Costo**: las brechas de verificación son las más caras por fallo. Fallan en silencio.
- **Código**: `categorize_incident(symptoms)` devuelve `spec`, `coord`, `verify` o `unknown`.

## Familia groupthink
type: glossary
from: phases/16-multi-agent-and-swarms/23-failure-modes-mast-groupthink/docs/en.md, phases/16-multi-agent-and-swarms/23-failure-modes-mast-groupthink/code/main.py

- **Colapso de monocultura**: el mismo modelo base da errores correlacionados. Señal `correlated_errors`.
- **Sesgo de conformidad**: los agentes se alinean con el par más ruidoso. Señal `agreement_rate_spike`.
- **ToM deficiente**: los agentes no pueden modelarse entre sí. Señal `coordination_drop_long_horizon`.
- **Dinámicas de motivos mixtos**: el punto medio de compromisao no satisface a nadie. Señal `compromise_outputs`.
- **Fallos de fiabilidad en cascada**: un patrón de error dispara otros. Señal `retry_amplification`.
- **STRATUS**: agentes de detección, diagnóstico y validación. 1.5x de éxito de mitigación.

## Tormenta de retries
type: flow
from: phases/16-multi-agent-and-swarms/23-failure-modes-mast-groupthink/docs/en.md

1. **Servicio de pagos**: falla el 10% de los requests.
2. **Agente de órdenes**: cada retry es un nuevo chequeo de orden-inventario.
3. **Servicio de inventario**: ve 2x la carga normal y empieza a dar timeouts.
4. **Cada orden**: reintenta. Inventario ve 10x de carga. El cluster cae.
5. **Arreglo**: un circuit breaker cortocircuita con resultados en cache o por defecto.

## Circuit breaker y simulador de tormentas
type: annotated-code
lang: python
from: phases/16-multi-agent-and-swarms/23-failure-modes-mast-groupthink/code/main.py

```python
breaker = CircuitBreaker()           # starts BreakerState.CLOSED
breaker.allow()                      # False while OPEN, inside cooldown
breaker.record(ok)                   # opens when error rate > threshold
# HALF_OPEN: one success closes, one failure opens again
service = DownstreamService()        # base_failure_rate 0.1
effective_rate = self.base_failure_rate + (self.load * 0.02)
while attempts_for_req < 4:          # retry budget per request
    ...
simulate_retry_storm(200, use_breaker=True, seed=0)
# returns total_calls, successes, short_circuits
```

## Valores por defecto y números
type: defaults
span: 1
from: phases/16-multi-agent-and-swarms/23-failure-modes-mast-groupthink/code/main.py, phases/16-multi-agent-and-swarms/23-failure-modes-mast-groupthink/docs/en.md, phases/14-agent-engineering/26-failure-modes-agentic/docs/en.md, phases/14-agent-engineering/25-multi-agent-debate/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `failure_threshold` | 0.5 | Tasa de error que abre el breaker |
| `window_size` | 20 | Resultados recientes en la tasa de error |
| `open_cooldown_s` | 0.5 | Tiempo antes de HALF_OPEN |
| Umbral de apertura en producción | 5-10% | Tasa de error en cada llamada saliente |
| Gate de trace en CI | >=5% | Ejercicio de lección. Falla el build cuando los traces etiquetan un modo |
| Muestra de trace de auditoría | ~1000 | Traces reales por auditoría de modo de fallo |
| Debate N, R | N=3, R=2 | Experimentos originales, por costo |

## PVE: Prompt-Validator-Executor
type: architecture
from: phases/14-agent-engineering/27-prompt-injection-defense/docs/en.md, phases/14-agent-engineering/27-prompt-injection-defense/code/main.py

```arch
node | user | 1,1 | User message | source user_message | client
node | ret | 1,2 | Retrieved content | web, memory, tool output | store
node | main | 2,1 | Main model | proposes a ToolCall | model
node | val | 3,1 | Validator | allowlist + marker scan | process
node | exec | 4,1 | Executor | runs approved call | process
node | ref | 3,2 | Refusal | try a different approach |
edge | user | main | intent
edge | ret | val | scanned
edge | main | val | candidate call
edge | val | exec | allow
edge | val | ref | reject
edge | ref | main | retry
```

## Topologías de debate
type: comparison
from: phases/14-agent-engineering/25-multi-agent-debate/docs/en.md, phases/14-agent-engineering/25-multi-agent-debate/code/main.py

| Factor | Full mesh | Sparse star |
|---|---|---|
| Quién lee a quién | Cada debatientes lee a cada par | Los spokes solo leen al hub |
| N=5, R=3 propuestas | 15 | 15 |
| N=5, R=3 operaciones de crítica | 60 | 12 |
| Riesgo de fallo | Colapso por convergencia | Fallo del hub |
| Mitigación | Rondas de desacuerdo requeridas | Rota o usa múltiples hubs |
| Código | `full_mesh_round` | `sparse_star_round` |

## Agent Trace Debugger
type: task-table
span: 2
from: projects/agent-trace-debugger/README.md, projects/agent-trace-debugger/API.md, projects/agent-trace-debugger/solution/cli.ts

| Tarea | Código |
|---|---|
| Init del workspace | `python3 scripts/project_test.py agent-trace-debugger --init learning-artifacts/agent-trace-debugger` |
| Calificar una etapa | `python3 scripts/project_test.py agent-trace-debugger --stage 1 --path learning-artifacts/agent-trace-debugger --strict` |
| Comparar contra un baseline | `node cli.ts --input samples/trace.jsonl --baseline samples/before.jsonl --output trace.html --json trace.json` |
| Importar OTLP JSON | `node cli.ts --format otlp --input samples/otlp.json --output otlp-trace.html --json otlp-trace.json` |
| API pública | `parseTrace`, `validateTree`, `unionDuration`, `analyze`, `render` |
| Campos de regresión | `wall_time_delta_ms`, `token_delta`, `error_delta` |

## Errores del trace debugger
type: troubleshooting
span: 1
from: projects/agent-trace-debugger/solution/main.ts, projects/agent-trace-debugger/solution/cli.ts, projects/agent-trace-debugger/stages/01-parse/docs/en.md, projects/agent-trace-debugger/README.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| `invalid JSON line <n>` | La línea no es JSON | Corrige la línea n. Las líneas en blanco cuentan |
| `invalid span line <n>` | Campo malo, `end < start` o tokens negativos | Emite `ok` o `error` y tiempos finitos |
| `duplicate span id` | Dos spans comparten un id | Haz los ids únicos |
| `span cycle` | La cadena de ancestros da vuelta | Corrige los parent ids |
| `missing parent` | El parent id no está en el trace | Exporta el span parent |
| `child outside parent` | El intervalo del hijo excede al padre | Normaliza relojes entre máquinas |
| `format must be jsonl or otlp` | Valor de `--format` inválido | Usa `jsonl` u `otlp` |

## Preguntas
type: qa
from: phases/14-agent-engineering/26-failure-modes-agentic/docs/en.md, phases/14-agent-engineering/27-prompt-injection-defense/docs/en.md, phases/16-multi-agent-and-swarms/23-failure-modes-mast-groupthink/docs/en.md, projects/agent-trace-debugger/project.json, projects/agent-trace-debugger/README.md

- **¿Por qué no basta con etiquetar solo crashes?** La mayoría de fallos de agentes produce output de aspecto válido.
- **¿Por qué no guardrails solo al final?** El modelo ya tocó el mundo.
- **¿Qué proxies de fallo lento ayudan?** Tasa de acuerdo, tasa de retry, distribución de longitud de output.
- **¿Por qué restar la unión de los intervalos hijos?** Los hijos en paralelo se solapan. Su suma sobre-cuenta.
- **¿Por qué comparar tokens y errores, no solo wall time?** La muestra se queda en 100 ms mientras los tokens suben 200.