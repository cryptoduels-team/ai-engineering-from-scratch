---
id: product-discovery
title: Outcomes, Workflows, Risks and Specs
code: OW
subtitle: Define el resultado y el flujo de trabajo, prioriza supuestos y concreta el alcance, los requisitos y las métricas.
hue: 330
sources: phases/14-agent-engineering/47-outcomes-before-output, phases/14-agent-engineering/48-discover-the-real-workflow, phases/14-agent-engineering/49-map-assumptions-and-risk, phases/14-agent-engineering/50-choose-the-smallest-testable-slice, phases/14-agent-engineering/51-write-specifications-that-preserve-judgment, phases/14-agent-engineering/52-design-success-metrics, phases/14-agent-engineering/53-prototype-pilot-or-production
source_hash: 9fddd57a6902430a
---

## Elige una etapa
type: architecture
from: phases/14-agent-engineering/53-prototype-pilot-or-production/docs/en.md, phases/14-agent-engineering/53-prototype-pilot-or-production/code/main.py

```arch
node | unk | 1,1 | Desconocido | la pregunta de aprendizaje | client
node | real | 2,1 | ¿Necesita usuarios o datos reales? | choose_stage |
node | proto | 3,1 | Prototipo | desechable, aislado | process
node | ready | 2,2 | ¿Consecuencia acotada, operaciones listas? | consequence below 4 |
node | pilot | 3,2 | Piloto | audiencia nombrada, rollback | process
node | prod | 4,2 | Producción | con dueño continuo | process
edge | unk | real |
edge | real | proto | no
edge | real | ready | sí
edge | ready | pilot | no
edge | ready | prod | sí
```

## De la petición a la etapa
type: flow
from: phases/14-agent-engineering/47-outcomes-before-output/docs/en.md, phases/14-agent-engineering/48-discover-the-real-workflow/docs/en.md, phases/14-agent-engineering/49-map-assumptions-and-risk/docs/en.md, phases/14-agent-engineering/50-choose-the-smallest-testable-slice/docs/en.md, phases/14-agent-engineering/51-write-specifications-that-preserve-judgment/docs/en.md, phases/14-agent-engineering/52-design-success-metrics/docs/en.md, phases/14-agent-engineering/53-prototype-pilot-or-production/docs/en.md

1. **Resultado**: enmarca el resultado sin nombrar una solución.
2. **Workflow**: registra los pasos que la gente realiza, con evidencia.
3. **Supuestos**: puntúa las apuestas. Prueba primero la abierta más arriesgada.
4. **Corte**: elige el corte más pequeño que cubre la prueba requerida.
5. **Especificación**: fija las invariantes. Marca cada modo de decisión.
6. **Métricas**: pon umbrales antes de que existan resultados.
7. **Etapa**: elige prototipo, piloto o producción.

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

## Fórmulas de los laboratorios
type: concepts
from: phases/14-agent-engineering/48-discover-the-real-workflow/code/main.py, phases/14-agent-engineering/49-map-assumptions-and-risk/code/main.py, phases/14-agent-engineering/50-choose-the-smallest-testable-slice/code/main.py, phases/14-agent-engineering/52-design-success-metrics/code/main.py

- **Riesgo**: $\mathrm{impact} \times \mathrm{uncertainty} + \mathrm{irreversibility}$
- **Puntaje del corte**: $\frac{\mathrm{value} + \mathrm{uncertainty\ reduced}}{\mathrm{effort} + \mathrm{risk\ penalty}}$
- **Penalización de riesgo**: la consecuencia por 2 si no es reversible; si no, por 0.5.
- **Corte elegible**: la prueba requerida es un subconjunto de `proves`.
- **Ratio de evidencia directa**: ítems directos sobre todos los ítems de evidencia.
- **`at-most`**: pasa cuando el valor está en o bajo el umbral.
- **`at-least`**: pasa cuando el valor está en o sobre el umbral.

## Supuestos y evidencia
type: concepts
from: phases/14-agent-engineering/49-map-assumptions-and-risk/docs/en.md, phases/14-agent-engineering/48-discover-the-real-workflow/docs/en.md

- **Valor**: ¿importará lo suficiente el resultado?
- **Usabilidad**: ¿podrá el usuario entenderlo y actuar sobre ello?
- **Viabilidad técnica**: ¿podrá el sistema producirlo con los datos y restricciones?
- **Sostenibilidad**: ¿podrá la organización sostener coste, propiedad y operación?
- **Seguridad**: ¿podrá fallar sin consecuencia inaceptable?
- **Escalera de evidencia**: comportamiento directo, artefacto, comportamiento reportado, inferencia.
- **Prueba del comportamiento actual**: solo los dos primeros peldaños.

## Tres modos de decisión
type: comparison
from: phases/14-agent-engineering/51-write-specifications-that-preserve-judgment/docs/en.md, phases/14-agent-engineering/51-write-specifications-that-preserve-judgment/code/main.py

| Factor | Locked | Bounded | Delegated |
|---|---|---|---|
| El agente puede | No elegir | Elegir dentro de límites | Ser dueño de la elección y explicarla |
| Úsalo para | Seguridad, autoridad, compatibilidad pública | Presupuestos de búsqueda, reintentos | Nombres, refactorizaciones reversibles |
| Paso siguiente | Checkpoint humano | El agente propone dentro de límites | El agente implementa y prueba |
| Justificación | Obligatorio | Obligatorio | Opcional |
| Clave de salida | `human_checkpoint` | `bounded_decisions` | `agent_may_decide` |

## Prototipo, piloto, producción
type: comparison
span: 2
from: phases/14-agent-engineering/53-prototype-pilot-or-production/docs/en.md, phases/14-agent-engineering/53-prototype-pilot-or-production/code/main.py

| Factor | Prototipo | Piloto | Producción |
|---|---|---|---|
| Pregunta | ¿Puede el mecanismo producir la evidencia en absoluto? | ¿Funciona seguro con una audiencia real acotada? | ¿Podemos poseerlo con la fiabilidad prometida? |
| Úsalo cuando | No necesites usuarios ni datos reales | Necesites comportamiento real, la consecuencia no está lista | Consecuencia acotada, operaciones listas |
| Controles | Entradas sintéticas o grabadas, desechable | Audiencia limitada, rollback, dueño humano, registro de auditoría | SLO, dueño de guardia, revisión de seguridad, monitorización |
| Salida | El mecanismo gana otra etapa | Expande, revisa o para | Vía de retiro |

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
               "entire pilot", "audit log", "guardrail"),  # tipo requerido
    ])
report(plan, values)          # sin valor da estado missing
```

## Funciones de los laboratorios
type: task-table
col: 4
from: phases/14-agent-engineering/47-outcomes-before-output/code/main.py, phases/14-agent-engineering/48-discover-the-real-workflow/code/main.py, phases/14-agent-engineering/49-map-assumptions-and-risk/code/main.py, phases/14-agent-engineering/50-choose-the-smallest-testable-slice/code/main.py, phases/14-agent-engineering/51-write-specifications-that-preserve-judgment/code/main.py, phases/14-agent-engineering/53-prototype-pilot-or-production/docs/en.md, phases/14-agent-engineering/53-prototype-pilot-or-production/code/main.py

| Tarea | Código |
|---|---|
| Correr un lab y sus pruebas | `python3 -m unittest discover code/tests -v` |
| Estado del marco | `decision(frame)` |
| Auditar la evidencia del workflow | `audit(steps)` |
| Ordenar supuestos | `prioritize(items)` |
| Riesgo abierto más alto | `next_experiment(items)` |
| Elegir un corte elegible | `choose(items, required_proof)` |
| Especificación a contrato | `compile_contract(specification)` |
| Etapa y sus controles | `plan(decision)` |

## Constantes de los laboratorios
type: defaults
from: phases/14-agent-engineering/48-discover-the-real-workflow/code/main.py, phases/14-agent-engineering/49-map-assumptions-and-risk/code/main.py, phases/14-agent-engineering/51-write-specifications-that-preserve-judgment/code/main.py, phases/14-agent-engineering/53-prototype-pilot-or-production/code/main.py

| Ajuste | Defecto | Nota |
|---|---|---|
| Dimensiones de riesgo | range(1, 6) | Impacto, incertidumbre, irreversibilidad |
| `confidence` de evidencia | 0 <= item.confidence <= 1 | si no, un issue |
| `order` del workflow | range(1, len(steps) + 1) | contiguo desde uno |
| `VALID_MODES` | {"locked", "bounded", "delegated"} | otros modos son inválidos |
| `consequence` de la etapa | 1 <= decision.consequence <= 5 | si no, un error |
| Piloto a consecuencia | 4 | o no reversible, o no listo |

## Mensajes del validador
type: troubleshooting
span: 2
from: phases/14-agent-engineering/47-outcomes-before-output/code/main.py, phases/14-agent-engineering/50-choose-the-smallest-testable-slice/code/main.py, phases/14-agent-engineering/51-write-specifications-that-preserve-judgment/code/main.py, phases/14-agent-engineering/52-design-success-metrics/code/main.py

| Síntoma | Causa | Arreglo |
|---|---|---|
| `desired outcome names the proposed output` | La solución se filtró al resultado | Escribe el resultado observable en su lugar |
| `non-goals are empty` | Sin límite en el slice | Añade no-objetivos concretos que rechacen trabajo |
| `no slice proves the required assumptions` | Los candidatos saltan la parte arriesgada | Diseña un corte que cubra el conjunto de prueba |
| `constrained decision lacks rationale` | Locked o bounded sin motivo | Escribe el motivo del límite |
| `guardrail metric is missing` | Solo métricas de resultado | Añade una guardrail `production_writes` |

## Preguntas
type: qa
from: phases/14-agent-engineering/50-choose-the-smallest-testable-slice/docs/en.md, phases/14-agent-engineering/51-write-specifications-that-preserve-judgment/docs/en.md, phases/14-agent-engineering/52-design-success-metrics/docs/en.md, phases/14-agent-engineering/53-prototype-pilot-or-production/docs/en.md, phases/14-agent-engineering/48-discover-the-real-workflow/docs/en.md

- **¿Un corte barato puntúa alto pero falla la prueba?** Sigue siendo inelegible.
- **¿Todos los resultados dicen seguir construyendo?** El corte no es un experimento.
- **¿Puede una capa baja probar una afirmación alta?** No. Una prueba unitaria solo prueba un contrato local.
- **¿Replay offline o piloto?** Ninguno sustituye al otro.
- **¿Cuándo empieza la producción?** Cuando la organización acepta la responsabilidad continua.

## Consejos
type: tips
from: phases/14-agent-engineering/50-choose-the-smallest-testable-slice/docs/en.md, phases/14-agent-engineering/52-design-success-metrics/docs/en.md, phases/14-agent-engineering/53-prototype-pilot-or-production/docs/en.md, phases/14-agent-engineering/49-map-assumptions-and-risk/docs/en.md

- Evita mínimos falsos: solo UI, solo infraestructura, happy path, demo, plataforma.
- Escribe una regla de parada antes de implementar.
- Escribe las vías pass, fail y ambigua antes de ver resultados.
- Marca la etapa en configuración, control de acceso, telemetría y docs.
