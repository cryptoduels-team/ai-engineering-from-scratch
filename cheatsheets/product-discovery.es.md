---
id: product-discovery
title: Outcomes, Workflows, Risks and Specs
code: OW
subtitle: Frame the outcome, ground the workflow, rank assumptions, pick a slice, write the spec, set metrics, choose a stage.
hue: 330
sources: phases/14-agent-engineering/47-outcomes-before-output, phases/14-agent-engineering/48-discover-the-real-workflow, phases/14-agent-engineering/49-map-assumptions-and-risk, phases/14-agent-engineering/50-choose-the-smallest-testable-slice, phases/14-agent-engineering/51-write-specifications-that-preserve-judgment, phases/14-agent-engineering/52-design-success-metrics, phases/14-agent-engineering/53-prototype-pilot-or-production
source_hash: 9fddd57a6902430a
---

## De la petición al stage
type: flow
from: phases/14-agent-engineering/47-outcomes-before-output/docs/en.md, phases/14-agent-engineering/48-discover-the-real-workflow/docs/en.md, phases/14-agent-engineering/49-map-assumptions-and-risk/docs/en.md, phases/14-agent-engineering/50-choose-the-smallest-testable-slice/docs/en.md, phases/14-agent-engineering/51-write-specifications-that-preserve-judgment/docs/en.md, phases/14-agent-engineering/52-design-success-metrics/docs/en.md, phases/14-agent-engineering/53-prototype-pilot-or-production/docs/en.md

1. **Resultado**: enmarca el resultado sin nombrar una solución.
2. **Workflow**: registra los pasos que la gente realiza, con evidencia.
3. **Supuestos**: puntúa las apuestas. Testea primero la abierta más arriesgada.
4. **Slice**: elige el slice más pequeño que cubre la prueba requerida.
5. **Especificación**: fija las invariantes. Marca cada modo de decisión.
6. **Métricas**: pon umbrales antes de que existan resultados.
7. **Stage**: elige prototipo, piloto o producción.

## Elige un stage
type: architecture
from: phases/14-agent-engineering/53-prototype-pilot-or-production/docs/en.md, phases/14-agent-engineering/53-prototype-pilot-or-production/code/main.py

```arch
node | unk | 1,1 | Unknown | the learning question | client
node | real | 2,1 | Needs real users or data? | choose_stage |
node | proto | 3,1 | Prototype | discardable, isolated | process
node | ready | 2,2 | Consequence bounded, ops ready? | consequence below 4 |
node | pilot | 3,2 | Pilot | named audience, rollback | process
node | prod | 4,2 | Production | owned continuously | process
edge | unk | real |
edge | real | proto | no
edge | real | ready | yes
edge | ready | pilot | no
edge | ready | prod | yes
```

## Marco de resultado
type: concepts
from: phases/14-agent-engineering/47-outcomes-before-output/docs/en.md, phases/14-agent-engineering/47-outcomes-before-output/code/main.py

- **Usuario**: ¿quién experimenta el problema directamente?
- **Situación**: ¿cuándo y dónde ocurre?
- **Comportamiento actual**: ¿qué pasa hoy, con qué parches?
- **Resultado deseado**: ¿qué estado observable mejora?
- **Restricciones**: límites fijos de seguridad, política, coste o compatibilidad.
- **No-objetivos**: trabajo vecino tentador que queda excluido.
- **Fuga de solución**: una forma de producto, modelo o framework dentro del resultado.

## Fórmulas de los labs
type: concepts
from: phases/14-agent-engineering/48-discover-the-real-workflow/code/main.py, phases/14-agent-engineering/49-map-assumptions-and-risk/code/main.py, phases/14-agent-engineering/50-choose-the-smallest-testable-slice/code/main.py, phases/14-agent-engineering/52-design-success-metrics/code/main.py

- **Riesgo**: $\mathrm{impact} \times \mathrm{uncertainty} + \mathrm{irreversibility}$
- **Score del slice**: $\frac{\mathrm{value} + \mathrm{uncertainty\ reduced}}{\mathrm{effort} + \mathrm{risk\ penalty}}$
- **Penalización de riesgo**: la consecuencia por 2 si no es reversible; si no, por 0.5.
- **Slice elegible**: la prueba requerida es un subconjunto de `proves`.
- **Ratio de evidencia directa**: ítems directos sobre todos los ítems de evidencia.
- **`at-most`**: pasa cuando el valor está en o bajo el umbral.
- **`at-least`**: pasa cuando el valor está en o sobre el umbral.

## Supuestos y evidencia
type: concepts
from: phases/14-agent-engineering/49-map-assumptions-and-risk/docs/en.md, phases/14-agent-engineering/48-discover-the-real-workflow/docs/en.md

- **Valor**: ¿importará lo suficiente el resultado?
- **Usabilidad**: ¿podrá el usuario entenderlo y actuar sobre ello?
- **Viabilidad técnica**: ¿podrá el sistema producirlo con los datos y restricciones?
- **Sostenibilidad**: ¿podrá la organización sostener coste, ownership y operación?
- **Seguridad**: ¿podrá fallar sin consecuencia inaceptable?
- **Escalera de evidencia**: comportamiento directo, artefacto, comportamiento reportado, inferencia.
- **Prueba del comportamiento actual**: solo los dos primeros peldaños.

## Tres modos de decisión
type: comparison
from: phases/14-agent-engineering/51-write-specifications-that-preserve-judgment/docs/en.md, phases/14-agent-engineering/51-write-specifications-that-preserve-judgment/code/main.py

| Factor | Locked | Bounded | Delegated |
|---|---|---|---|
| El agente puede | No elegir | Elegir dentro de límites | Ser dueño de la elección y explicarla |
| Úsalo para | Seguridad, autoridad, compatibilidad pública | Budgets de búsqueda, reintentos | Nombres, refactorizaciones reversibles |
| Paso siguiente | Checkpoint humano | El agente propone dentro de límites | El agente implementa y prueba |
| Rationale | Obligatorio | Obligatorio | Opcional |
| Clave de salida | `human_checkpoint` | `bounded_decisions` | `agent_may_decide` |

## Prototipo, piloto, producción
type: comparison
span: 2
from: phases/14-agent-engineering/53-prototype-pilot-or-production/docs/en.md, phases/14-agent-engineering/53-prototype-pilot-or-production/code/main.py

| Factor | Prototipo | Piloto | Producción |
|---|---|---|---|
| Pregunta | ¿Puede el mecanismo producir la evidencia en absoluto? | ¿Funciona seguro con una audiencia real acotada? | ¿Podemos poseerlo con la fiabilidad prometida? |
| Úsalo cuando | No necesites usuarios ni datos reales | Necesites comportamiento real, la consecuencia no está lista | Consecuencia acotada, operaciones listas |
| Controles | Inputs sintéticos o grabados, desechable | Audiencia limitada, rollback, dueño humano, trail de auditoría | SLO, dueño on-call, revisión de seguridad, monitorización |
| Salida | El mecanismo gana otro stage | Expande, revisa o para | Vía de retiro |

## Contrato de métricas
type: annotated-code
lang: python
from: phases/14-agent-engineering/52-design-success-metrics/code/main.py, phases/14-agent-engineering/52-design-success-metrics/docs/en.md

```python
plan = MeasurementPlan(
    goal="Reduce time to identify the affected service without increasing unsafe actions",
    questions=["How quickly is the correct service identified?"],
    metrics=[
        Metric("median_identification_seconds", "at-most", 120,
               "ten incident replays", "replay log", "outcome"),
        Metric("correct_service_rate", "at-least", 0.9,
               "ten incident replays", "incident record", "outcome"),
        Metric("production_writes", "at-most", 0,
               "entire pilot", "audit log", "guardrail"),  # required kind
    ])
report(plan, values)          # missing value gives status missing
```

## Funciones de los labs
type: task-table
col: 4
from: phases/14-agent-engineering/47-outcomes-before-output/code/main.py, phases/14-agent-engineering/48-discover-the-real-workflow/code/main.py, phases/14-agent-engineering/49-map-assumptions-and-risk/code/main.py, phases/14-agent-engineering/50-choose-the-smallest-testable-slice/code/main.py, phases/14-agent-engineering/51-write-specifications-that-preserve-judgment/code/main.py, phases/14-agent-engineering/53-prototype-pilot-or-production/docs/en.md, phases/14-agent-engineering/53-prototype-pilot-or-production/code/main.py

| Tarea | Código |
|---|---|
| Correr un lab y sus tests | `python3 -m unittest discover code/tests -v` |
| Estado del frame | `decision(frame)` |
| Auditar la evidencia del workflow | `audit(steps)` |
| Ordenar supuestos | `prioritize(items)` |
| Riesgo abierto más alto | `next_experiment(items)` |
| Elegir un slice elegible | `choose(items, required_proof)` |
| Especificación a contrato | `compile_contract(specification)` |
| Stage y sus controles | `plan(decision)` |

## Constantes de los labs
type: defaults
from: phases/14-agent-engineering/48-discover-the-real-workflow/code/main.py, phases/14-agent-engineering/49-map-assumptions-and-risk/code/main.py, phases/14-agent-engineering/51-write-specifications-that-preserve-judgment/code/main.py, phases/14-agent-engineering/53-prototype-pilot-or-production/code/main.py

| Ajuste | Defecto | Nota |
|---|---|---|
| Dimensiones de riesgo | range(1, 6) | Impacto, incertidumbre, irreversibilidad |
| `confidence` de evidencia | 0 <= item.confidence <= 1 | si no, un issue |
| `order` del workflow | range(1, len(steps) + 1) | contiguo desde uno |
| `VALID_MODES` | {"locked", "bounded", "delegated"} | otros modos son inválidos |
| `consequence` del stage | 1 <= decision.consequence <= 5 | si no, un error |
| Piloto a consecuencia | 4 | o no reversible, o no listo |

## Mensajes del validator
type: troubleshooting
span: 2
from: phases/14-agent-engineering/47-outcomes-before-output/code/main.py, phases/14-agent-engineering/50-choose-the-smallest-testable-slice/code/main.py, phases/14-agent-engineering/51-write-specifications-that-preserve-judgment/code/main.py, phases/14-agent-engineering/52-design-success-metrics/code/main.py

| Síntoma | Causa | Arreglo |
|---|---|---|
| `desired outcome names the proposed output` | La solución se filtró al resultado | Escribe el resultado observable en su lugar |
| `non-goals are empty` | Sin límite en el slice | Añade no-objetivos concretos que rechacen trabajo |
| `no slice proves the required assumptions` | Los candidatos saltan la parte arriesgada | Diseña un slice que cubra el set de prueba |
| `constrained decision lacks rationale` | Locked o bounded sin motivo | Escribe el motivo del límite |
| `guardrail metric is missing` | Solo métricas de resultado | Añade una guardrail `production_writes` |

## Preguntas
type: qa
from: phases/14-agent-engineering/50-choose-the-smallest-testable-slice/docs/en.md, phases/14-agent-engineering/51-write-specifications-that-preserve-judgment/docs/en.md, phases/14-agent-engineering/52-design-success-metrics/docs/en.md, phases/14-agent-engineering/53-prototype-pilot-or-production/docs/en.md, phases/14-agent-engineering/48-discover-the-real-workflow/docs/en.md

- **¿Un slice barato puntúa alto pero falla la prueba?** Sigue siendo inelegible.
- **¿Todos los resultados dicen seguir construyendo?** El slice no es un experimento.
- **¿Puede una capa baja probar una afirmación alta?** No. Un test unitario solo prueba un contrato local.
- **¿Replay offline o piloto?** Ninguno sustituye al otro.
- **¿Cuándo empieza la producción?** Cuando la organización acepta la responsabilidad continua.

## Consejos
type: tips
from: phases/14-agent-engineering/50-choose-the-smallest-testable-slice/docs/en.md, phases/14-agent-engineering/52-design-success-metrics/docs/en.md, phases/14-agent-engineering/53-prototype-pilot-or-production/docs/en.md, phases/14-agent-engineering/49-map-assumptions-and-risk/docs/en.md

- Evita mínimos falsos: solo UI, solo infraestructura, solo happy path, demo, plataforma.
- Escribe una regla de parada antes de implementar.
- Escribe las vías pass, fail y ambigua antes de ver resultados.
- Marca el stage en configuración, control de acceso, telemetría y docs.
