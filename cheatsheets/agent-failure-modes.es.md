---
id: agent-failure-modes
title: Why Agents Fail
code: WA
subtitle: Detecta el fallo en la traza y evita que se repita. MAST, reintentos en cascada, PVE y depuración.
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
| Mensaje de éxito pese al error 400 | Éxito inventado | Comprueba si se creó el archivo |
| Una llamada errónea genera cuatro llamadas a la API | Error en cascada | Verifica cada paso automáticamente |
| La carga de los servicios dependientes se multiplica por 10 | Exceso de reintentos | Usa disyuntores y limita los reintentos por solicitud |
| La exactitud cae sin fallos visibles | Memoria contaminada | Registro de solo adición, procedencia y verificador protegido |
| Tres agentes se equivocan igual | Falta de diversidad | Varía los prompts o los modelos |
| Dos agentes asumen la revisión | Roles ambiguos | Define responsabilidades y pruebas por tarea |
| A cree que terminó y B sigue trabajando | Estados incoherentes | Versiona el estado compartido y sincronízalo |
| La página altera el prompt del desarrollador | Inyección indirecta | Trata el contenido recuperado como datos no fiables |

## Fallos recurrentes y cómo detectarlos
type: command-table
from: phases/14-agent-engineering/26-failure-modes-agentic/code/main.py, phases/14-agent-engineering/26-failure-modes-agentic/docs/en.md

| Comando | Qué hace |
|---|---|
| `detect_hallucinated_action` | Nombre de herramienta fuera de `KNOWN_TOOLS` |
| `detect_scope_creep` | Llamada `write_file` sin indicación de escritura en la solicitud |
| `detect_cascading_errors` | Tras un error se realizan 2 o más llamadas a herramientas |
| `detect_context_loss` | Aparece un token de "no" en los argumentos de la herramienta |
| `detect_tool_misuse` | Faltan argumentos obligatorios según el esquema |
| `detect_success_hallucination` | Afirmación de éxito, intención de escritura, estado sin cambios |
| `tag(trace)` | Ejecuta todos los `DETECTORS`, devuelve las etiquetas |
| `python3 code/main.py` | Etiquetas por traza y distribución agregada |

## Categorías raíz de MAST
type: concepts
from: phases/16-multi-agent-and-swarms/23-failure-modes-mast-groupthink/docs/en.md, phases/16-multi-agent-and-swarms/23-failure-modes-mast-groupthink/code/main.py, phases/14-agent-engineering/26-failure-modes-agentic/docs/en.md

- **Fuente**: 1642 trazas de 7 sistemas multiagente de código abierto. Tasa de fallos del 41 al 86.7%.
- **Problemas de especificación (41.77%)**: ambigüedad de rol, tarea poco clara, criterios de éxito implícitos.
- **Fallos de coordinación (36.94%)**: mensajes perdidos, estado compartido no sincronizado, divergencia de estados.
- **Brechas de verificación (21.30%)**: un agente afirma éxito y nadie verifica.
- **Costo**: las brechas de verificación son las más caras por fallo. Fallan en silencio.
- **Código**: `categorize_incident(symptoms)` devuelve `spec`, `coord`, `verify` o `unknown`.

## Pensamiento de grupo
type: glossary
from: phases/16-multi-agent-and-swarms/23-failure-modes-mast-groupthink/docs/en.md, phases/16-multi-agent-and-swarms/23-failure-modes-mast-groupthink/code/main.py

- **Colapso de monocultura**: el mismo modelo base da errores correlacionados. Señal `correlated_errors`.
- **Sesgo de conformidad**: los agentes siguen al agente más insistente. Señal `agreement_rate_spike`.
- **ToM deficiente**: los agentes no pueden modelarse entre sí. Señal `coordination_drop_long_horizon`.
- **Motivaciones contrapuestas**: la solución intermedia no satisface a nadie. Señal `compromise_outputs`.
- **Fallos de fiabilidad en cascada**: un patrón de error dispara otros. Señal `retry_amplification`.
- **STRATUS**: agentes de detección, diagnóstico y validación. 1.5x de éxito de mitigación.

## Tormenta de reintentos
type: flow
from: phases/16-multi-agent-and-swarms/23-failure-modes-mast-groupthink/docs/en.md

1. **Servicio de pagos**: falla el 10% de las solicitudes.
2. **Agente de pedidos**: cada reintento vuelve a comprobar el inventario.
3. **Inventario**: recibe el doble de carga y empieza a agotar el tiempo de respuesta.
4. **Pedidos**: todos reintentan. El inventario recibe 10 veces la carga habitual y el clúster falla.
5. **Solución**: un disyuntor corta las llamadas y devuelve datos en caché o valores predeterminados.

## Disyuntor y simulador de reintentos masivos
type: annotated-code
lang: python
from: phases/16-multi-agent-and-swarms/23-failure-modes-mast-groupthink/code/main.py

```python
breaker = CircuitBreaker()           # empieza en BreakerState.CLOSED
breaker.allow()                      # False en OPEN durante la espera
breaker.record(ok)                   # se abre si se supera el umbral de error
# HALF_OPEN: un éxito cierra y un fallo vuelve a abrir
service = DownstreamService()        # base_failure_rate 0.1
effective_rate = self.base_failure_rate + (self.load * 0.02)
while attempts_for_req < 4:          # límite de reintentos por solicitud
    ...
simulate_retry_storm(200, use_breaker=True, seed=0)
# devuelve total_calls, successes, short_circuits
```

## Valores por defecto y números
type: defaults
span: 1
from: phases/16-multi-agent-and-swarms/23-failure-modes-mast-groupthink/code/main.py, phases/16-multi-agent-and-swarms/23-failure-modes-mast-groupthink/docs/en.md, phases/14-agent-engineering/26-failure-modes-agentic/docs/en.md, phases/14-agent-engineering/25-multi-agent-debate/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `failure_threshold` | 0.5 | Tasa de error que abre el disyuntor |
| `window_size` | 20 | Resultados recientes en la tasa de error |
| `open_cooldown_s` | 0.5 | Tiempo antes de HALF_OPEN |
| Umbral de apertura en producción | 5-10% | Tasa de error en cada llamada saliente |
| Control de trazas en CI | >=5% | En el ejercicio, la compilación falla si se alcanza este porcentaje de trazas con fallos |
| Muestra de auditoría | ~1000 | Trazas reales por auditoría de fallos |
| Debate N, R | N=3, R=2 | Experimentos originales, por costo |

## PVE: Prompt-Validator-Executor
type: architecture
from: phases/14-agent-engineering/27-prompt-injection-defense/docs/en.md, phases/14-agent-engineering/27-prompt-injection-defense/code/main.py

```arch
node | user | 1,1 | Mensaje del usuario | fuente user_message | client
node | ret | 1,2 | Contenido recuperado | web, memoria, salida de herramientas | store
node | main | 2,1 | Modelo principal | propone una ToolCall | model
node | val | 3,1 | Validador | lista blanca + escaneo de marcadores | process
node | exec | 4,1 | Ejecutor | ejecuta la llamada aprobada | process
node | ref | 3,2 | Rechazo | prueba otro enfoque |
edge | user | main | intención
edge | ret | val | escaneado
edge | main | val | llamada candidata
edge | val | exec | permitir
edge | val | ref | rechazar
edge | ref | main | reintentar
```

## Topologías de debate
type: comparison
from: phases/14-agent-engineering/25-multi-agent-debate/docs/en.md, phases/14-agent-engineering/25-multi-agent-debate/code/main.py

| Factor | Malla completa | Estrella dispersa |
|---|---|---|
| Lectura | Cada agente lee a los demás | Los periféricos solo leen al central |
| N=5, R=3 propuestas | 15 | 15 |
| N=5, R=3 operaciones de crítica | 60 | 12 |
| Riesgo de fallo | Colapso por convergencia | Fallo del agente central |
| Mitigación | Exigir opiniones contrarias | Rotar el centro o usar varios |
| Código | `full_mesh_round` | `sparse_star_round` |

## Depurador de trazas del agente
type: task-table
span: 2
from: projects/agent-trace-debugger/README.md, projects/agent-trace-debugger/API.md, projects/agent-trace-debugger/solution/cli.ts

| Tarea | Código |
|---|---|
| Inicializar el entorno de trabajo | `python3 scripts/project_test.py agent-trace-debugger --init learning-artifacts/agent-trace-debugger` |
| Calificar una etapa | `python3 scripts/project_test.py agent-trace-debugger --stage 1 --path learning-artifacts/agent-trace-debugger --strict` |
| Comparar con una referencia | `node cli.ts --input samples/trace.jsonl --baseline samples/before.jsonl --output trace.html --json trace.json` |
| Importar OTLP JSON | `node cli.ts --format otlp --input samples/otlp.json --output otlp-trace.html --json otlp-trace.json` |
| API pública | `parseTrace`, `validateTree`, `unionDuration`, `analyze`, `render` |
| Campos de regresión | `wall_time_delta_ms`, `token_delta`, `error_delta` |

## Errores del depurador de trazas
type: troubleshooting
span: 1
from: projects/agent-trace-debugger/solution/main.ts, projects/agent-trace-debugger/solution/cli.ts, projects/agent-trace-debugger/stages/01-parse/docs/en.md, projects/agent-trace-debugger/README.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| `invalid JSON line <n>` | La línea no es JSON | Corrige la línea n. Las líneas en blanco cuentan |
| `invalid span line <n>` | Campo inválido, `end < start` o tokens negativos | Emite `ok` o `error` y tiempos finitos |
| `duplicate span id` | Dos tramos comparten un ID | Asigna identificadores únicos |
| `span cycle` | Ciclo entre antecesores | Corrige los ID de los tramos padre |
| `missing parent` | Falta el ID del padre | Exporta también el tramo padre |
| `child outside parent` | El intervalo del hijo excede al padre | Normaliza relojes entre máquinas |
| `format must be jsonl or otlp` | Valor de `--format` inválido | Usa `jsonl` u `otlp` |

## Preguntas
type: qa
from: phases/14-agent-engineering/26-failure-modes-agentic/docs/en.md, phases/14-agent-engineering/27-prompt-injection-defense/docs/en.md, phases/16-multi-agent-and-swarms/23-failure-modes-mast-groupthink/docs/en.md, projects/agent-trace-debugger/project.json, projects/agent-trace-debugger/README.md

- **¿Por qué no basta con detectar interrupciones?** La mayoría de los fallos produce resultados que parecen válidos.
- **¿Por qué no aplicar salvaguardas solo al final?** El agente ya pudo efectuar cambios.
- **¿Qué indica un deterioro gradual?** Las tasas de acuerdo y de reintentos y la distribución de la longitud de las respuestas.
- **¿Por qué restar la unión de los intervalos hijos?** Sumar intervalos solapados cuenta dos veces el mismo tiempo.
- **¿Por qué comparar también tokens y errores?** La duración sigue en 100 ms aunque el consumo aumente en 200 tokens.