---
id: debate-and-roles
title: Debate, Roles and Review Panels
code: DR
subtitle: Coordina N agentes en R rondas. Asigna planificación, ejecución, crítica y verificación. Valida por cuórum.
hue: 285
sources: phases/16-multi-agent-and-swarms/07-society-of-mind-debate, phases/16-multi-agent-and-swarms/08-role-specialization, phases/14-agent-engineering/25-multi-agent-debate, phases/19-capstone-projects/10-multi-agent-software-team, projects/multi-agent-code-review-panel
source_hash: 5dd0d12b5d9d7748
---

## Protocolo de debate
type: flow
from: phases/16-multi-agent-and-swarms/07-society-of-mind-debate/docs/en.md, phases/14-agent-engineering/25-multi-agent-debate/docs/en.md

1. **Cada uno de N agentes**: produce una respuesta inicial a la pregunta.
2. **Ronda r = 2..R**: cada agente lee las respuestas de los demás en la ronda r-1.
3. **Crítica**: evalúa las otras propuestas y actualiza la suya.
4. **En cada ronda**: repite la pregunta para evitar que se desvíe el debate.
5. **Tras R rondas**: elige por mayoría entre las respuestas finales.
6. **Costo**: N agentes × R rondas = N·R llamadas al LLM con contexto creciente.

## Topologías de debate
type: comparison
from: phases/14-agent-engineering/25-multi-agent-debate/docs/en.md, phases/14-agent-engineering/25-multi-agent-debate/code/main.py

| Factor | Malla completa | Estrella dispersa |
|---|---|---|
| Quién lee a quién | Cada agente lee a los demás | Los periféricos solo leen al central |
| Función | `full_mesh_round` | `sparse_star_round` |
| Operaciones por ronda | `ops += len(peers)` por agente | Una por agente periférico |
| N=5, R=3 | 60 críticas | 12 críticas |
| Propuestas con N=5, R=3 | 15 | 15 |
| Riesgo principal | Consenso prematuro | Fallo del agente central |
| Mitigación | Exigir opiniones contrarias | Rotar el centro o usar varios |

## Cuatro roles canónicos
type: concepts
from: phases/16-multi-agent-and-swarms/08-role-specialization/docs/en.md

- **Planificador**: convierte el objetivo en un plan o una especificación.
- **Ejecutor**: sigue el plan paso a paso y entrega el artefacto.
- **Crítico**: compara la entrega con el plan y justifica si la acepta o rechaza.
- **Verificador**: ejecuta pruebas deterministas y aporta evidencia del resultado.
- **Diferencia**: el crítico usa el criterio de un LLM. El verificador ejecuta código.
- **Evitar invenciones**: si falta un dato, el ejecutor lo pide al responsable por su nombre.
- **Patrón SOP**: `Code = SOP(Team)`. Cada rol tiene un esquema estricto de entrada y salida.

## Pipeline de roles en código
type: annotated-code
lang: python
from: phases/16-multi-agent-and-swarms/08-role-specialization/code/main.py

```python
spec = planner(user_wish)            # firma y 3 pruebas
art = executor(spec)                 # código como cadena de texto
crep = critic(spec, art)             # revisa def, return y nombre
vrep = verifier(spec, art)           # ejecuta las pruebas
exec(art.code, ns, ns)               # espacio de nombres aislado
fn = ns.get(spec.task_name)          # falla si no hay función
got = fn(*args)                      # compara con lo esperado
if crep.approved and vrep.passed:    # exige ambas aprobaciones
```

## Arquitectura del equipo de desarrollo
type: architecture
from: phases/19-capstone-projects/10-multi-agent-software-team/docs/en.md

```arch
node | issue | 1,1 | URL de incidencia en GitHub | | client
node | arch | 2,1 | Arquitecto | plan, subtareas e interfaces | model
node | board | 3,1 | Tablero de tareas | archivo o Redis | queue
node | coders | 4,1 | Programadores A a D | un worktree y Daytona por persona | process
node | merge | 4,2 | Integración | fusión de tres vías | process
node | rev | 3,2 | Revisor | aprueba o pide cambios | model
node | test | 2,2 | Pruebas | entorno aislado limpio | process
node | pr | 1,2 | Abrir PR | | client
edge | issue | arch |
edge | arch | board | plan_request
edge | board | coders | subtarea
edge | coders | merge | diff_ready
edge | merge | rev | review_needed
edge | rev | test | aprobado
edge | test | pr | test_passed
```

## Mensajes del tablero de tareas
type: command-table
from: phases/19-capstone-projects/10-multi-agent-software-team/code/main.py, phases/19-capstone-projects/10-multi-agent-software-team/docs/en.md

| Comando | Qué hace |
|---|---|
| `plan_request` | El arquitecto publica el plan y el grafo de subtareas (DAG) |
| `subtask` | El arquitecto asigna una subtarea y sus archivos a un programador |
| `diff_ready` | El programador envía el parche a `merge_coord` |
| `review_needed` | El coordinador envía los cambios integrados al revisor |
| `review_feedback` | El revisor solicita cambios al programador |
| `approved` | El revisor envía los cambios al responsable de pruebas |
| `test_passed` | El responsable de pruebas pide a `pr_opener` que abra el PR |
| `test_failed` | El responsable de pruebas envía las trazas de error al programador |

## API del panel de revisión
type: task-table
from: projects/multi-agent-code-review-panel/API.md, projects/multi-agent-code-review-panel/solution/main.ts, projects/multi-agent-code-review-panel/solution/cli.ts, projects/multi-agent-code-review-panel/README.md

| Tarea | Código |
|---|---|
| Rechaza ubicaciones incorrectas | `validateFinding(raw, files)` |
| Agrupa por archivo, línea y regla | `aggregate(reviews, files, quorum = 2)` |
| Limita la ejecución de los revisores | `runPanel(reviewers, budget, timeoutMs = 1000)` |
| Evalúa con etiquetas de referencia | `evaluate(predicted, expected)` |
| Clave del grupo | `JSON.stringify([f.file, f.line, f.rule])` |
| Ejecuta la demostración | `node cli.ts --input samples/review.json` |
| Importa un informe de PR | `--pr-report /path/review.json` |

## Cuórum y presupuesto en código
type: annotated-code
lang: typescript
from: projects/multi-agent-code-review-panel/solution/main.ts

```typescript
if (ids.has(review.reviewer)) throw new Error("duplicate reviewer");
if (seen.has(key)) continue;       // un voto por revisor y grupo
status: g.supporters.length >= quorum ? "consensus" : "needs-review",
disagreement: new Set(g.severities).size > 1,
if (spent + r.cost > budget) {     // registra el estado "budget-skipped"
controller.abort();                // plazo agotado, estado "timeout"
precision: p.size ? hits / p.size : 0,  // sin predicciones, devuelve 0
```

## Valores por defecto y números
type: defaults
from: phases/16-multi-agent-and-swarms/07-society-of-mind-debate/docs/en.md, phases/16-multi-agent-and-swarms/08-role-specialization/docs/en.md, phases/14-agent-engineering/25-multi-agent-debate/docs/en.md, projects/multi-agent-code-review-panel/solution/cli.ts, phases/19-capstone-projects/10-multi-agent-software-team/code/ts/src/coordinator.ts

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| Máximo de rondas | 3 | 3 rondas aportan casi toda la mejora |
| Máximo de agentes | 5 | Con más de 5, dominan el contexto y el costo |
| Configuración de Du et al. | N=3, R=2 | Elegida por su costo |
| Revisiones del crítico | 2 | Después interviene una persona |
| `quorum` de la CLI | 2 | Votos necesarios para el consenso |
| `budget` de la CLI | 3 | Unidades de costo de revisión |
| `timeout` de la CLI | 1000 | Milisegundos por revisor |
| `maxTurns` | 12 | Turnos máximos del coordinador |

## Modos de fallo
type: troubleshooting
from: phases/16-multi-agent-and-swarms/07-society-of-mind-debate/docs/en.md, phases/14-agent-engineering/25-multi-agent-debate/docs/en.md, phases/16-multi-agent-and-swarms/08-role-specialization/docs/en.md, phases/19-capstone-projects/10-multi-agent-software-team/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Todos imitan al más insistente | Conformismo en cadena | Asigna a un agente la postura contraria |
| Se desvían de la pregunta | Demasiadas rondas | Repite la pregunta en cada ronda |
| Costo superior a 10× una llamada CoT | N·R llamadas | Limita el debate a 3 rondas y 5 agentes |
| Todos coinciden en la misma respuesta equivocada | Mismo prompt y modelo para todos | Usa prompts y modelos diversos |
| Un agente perjudica a todos | Falla el centro de la estrella | Rota el centro o usa varios |
| Se entrega código defectuoso | Solo revisan los LLM | Añade una prueba determinista |
| Se aprueba un error conocido | Falsa aprobación | Introduce errores de prueba y reduce la tasa a menos del 5% |

## Números para recordar
type: concepts
from: phases/16-multi-agent-and-swarms/07-society-of-mind-debate/docs/en.md, phases/16-multi-agent-and-swarms/08-role-specialization/docs/en.md, phases/19-capstone-projects/10-multi-agent-software-team/docs/en.md

- **5 agentes, 5 rondas**: 25 llamadas con contexto creciente.
- **NLSOM**: sociedades de 129 miembros.
- **MAST**: de 1642 fallos analizados, el 21.3% se debió a una verificación insuficiente.
- **Bucle de validación**: un solo rol elevó la exactitud del 10% al 70% (7×).
- **Consumo de tokens**: 40 turnos de un agente pasan a 160 con cuatro roles.
- **Rúbrica**: 25 por pass@1, 20 por aceleración, 20 por revisión, 20 por eficiencia en tokens y 15 por coordinación.

## Preguntas
type: qa
from: phases/16-multi-agent-and-swarms/07-society-of-mind-debate/docs/en.md, phases/14-agent-engineering/25-multi-agent-debate/docs/en.md, projects/multi-agent-code-review-panel/README.md, projects/multi-agent-code-review-panel/stages/02-agreement/docs/en.md

- **¿Debate o autoconsistencia?** Las respuestas de un mismo modelo comparten errores. El debate reduce esa correlación.
- **¿Más agentes o más rondas?** Cada opción por separado se estanca. Combinarlas ayuda.
- **¿Cuándo conviene evitarlo?** En consultas sencillas o si importan el costo o la latencia.
- **¿El consenso es verdad?** No. El consenso mide apoyo, no verdad.
- **¿Cuentan cinco informes del mismo revisor?** Se cuentan identificadores distintos, no informes.

## Antes de entregar
type: tips
from: phases/16-multi-agent-and-swarms/07-society-of-mind-debate/docs/en.md, phases/16-multi-agent-and-swarms/08-role-specialization/docs/en.md, phases/19-capstone-projects/10-multi-agent-software-team/docs/en.md

- Incluye al menos dos modelos base distintos en el debate.
- Registra cada ronda para poder depurarla y auditarla.
- Incluye al menos un verificador determinista. No dependas solo de los LLM.
- Ejecuta primero el crítico y después el verificador.
- Fija el plan al empezar a programar. Registra cada cambio de plan por separado.
- Nadie puede aprobar sus propios cambios.