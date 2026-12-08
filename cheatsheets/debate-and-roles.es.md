---
id: debate-and-roles
title: Debate, Roles and Review Panels
code: DR
subtitle: Run N agents for R rounds, split work into planner, executor, critic and verifier, and gate reviews with a quorum.
hue: 285
sources: phases/16-multi-agent-and-swarms/07-society-of-mind-debate, phases/16-multi-agent-and-swarms/08-role-specialization, phases/14-agent-engineering/25-multi-agent-debate, phases/19-capstone-projects/10-multi-agent-software-team, projects/multi-agent-code-review-panel
source_hash: 5dd0d12b5d9d7748
---

## Protocolo de debate
type: flow
from: phases/16-multi-agent-and-swarms/07-society-of-mind-debate/docs/en.md, phases/14-agent-engineering/25-multi-agent-debate/docs/en.md

1. **Cada uno de N agentes**: produce una respuesta inicial a la pregunta.
2. **Round r = 2..R**: cada agente lee las respuestas del round r-1 de los demás agentes.
3. **Cada agente**: critica a los peers y da una respuesta actualizada.
4. **Cada round**: re-inyecta la pregunta para detener el topic drift.
5. **Tras R rounds**: vote por mayoría las respuestas finales.
6. **Costo**: N agentes × R rounds = N·R llamadas LLM con contexto creciente.

## Topologías de debate
type: comparison
from: phases/14-agent-engineering/25-multi-agent-debate/docs/en.md, phases/14-agent-engineering/25-multi-agent-debate/code/main.py

| Factor | Full mesh | Sparse star |
|---|---|---|
| Quién lee a quién | Cada debator lee a cada peer | Los spokes solo leen al hub |
| Runner | `full_mesh_round` | `sparse_star_round` |
| Ops por round | `ops += len(peers)` por debator | Los spokes solo leen al hub |
| N=5, R=3 | 60 ops de crítica | 12 ops de crítica |
| Propuestas con N=5, R=3 | 15 | 15 |
| Riesgo principal | Colapso de convergencia | Fallo del hub |
| Arreglo del riesgo | Rounds de desacuerdo requerido | Rota o usa múltiples hubs |

## Cuatro roles canónicos
type: concepts
from: phases/16-multi-agent-and-swarms/08-role-specialization/docs/en.md

- **Planner**: lee el goal. El output es un plan o spec estructurado.
- **Executor**: lee un paso del plan a la vez. El output es el artefacto.
- **Critic**: lee el artefacto contra el plan. El output es accept/reject con razones.
- **Verifier**: corre un chequeo determinista. El output es pass/fail con evidencia.
- **Critic vs verifier**: un critic es subjetivo y basado en LLM. Un verifier es código. No son el mismo rol.
- **Dehallucination comunicativa**: el executor pregunta al rol relevante por nombre cuando falta un detalle.
- **Patrón SOP**: `Code = SOP(Team)`. Cada rol tiene un schema input/output estricto.

## Pipeline de roles en código
type: annotated-code
lang: python
from: phases/16-multi-agent-and-swarms/08-role-specialization/code/main.py

```python
spec = planner(user_wish)            # Spec with signature and 3 tests
art = executor(spec)                 # Artifact holds a code string
crep = critic(spec, art)             # checks def, return, task name
vrep = verifier(spec, art)           # runs the tests
exec(art.code, ns, ns)               # verifier sandbox namespace
fn = ns.get(spec.task_name)          # no callable gives a failure
got = fn(*args)                      # compare with expected
if crep.approved and vrep.passed:    # ship only when both pass
```

## Arquitectura de software team
type: architecture
from: phases/19-capstone-projects/10-multi-agent-software-team/docs/en.md

```arch
node | issue | 1,1 | GitHub issue URL | | client
node | arch | 2,1 | Architect | plan with subtasks + interfaces | model
node | board | 3,1 | Task board | file / Redis | queue
node | coders | 4,1 | Coders A to D | worktree + Daytona each | process
node | merge | 4,2 | Merge coordinator | three-way merge | process
node | rev | 3,2 | Reviewer | approve or request changes | model
node | test | 2,2 | Tester | clean sandbox | process
node | pr | 1,2 | Open PR | | client
edge | issue | arch |
edge | arch | board | plan_request
edge | board | coders | subtask
edge | coders | merge | diff_ready
edge | merge | rev | review_needed
edge | rev | test | approved
edge | test | pr | test_passed
```

## Mensajes del task board
type: command-table
from: phases/19-capstone-projects/10-multi-agent-software-team/code/main.py, phases/19-capstone-projects/10-multi-agent-software-team/docs/en.md

| Comando | Qué hace |
|---|---|
| `plan_request` | El architect publica el plan con un DAG de subtasks |
| `subtask` | El architect manda una subtask y sus archivos a un coder |
| `diff_ready` | El coder publica el patch a `merge_coord` |
| `review_needed` | El merge coordinator manda los diffs mergeados al reviewer |
| `review_feedback` | El reviewer rutea los change requests de vuelta al coder |
| `approved` | El reviewer pasa el diff al tester |
| `test_passed` | El tester le dice a `pr_opener` que abra el PR |
| `test_failed` | El tester manda los stacktraces de vuelta al coder |

## API del review panel
type: task-table
from: projects/multi-agent-code-review-panel/API.md, projects/multi-agent-code-review-panel/solution/main.ts, projects/multi-agent-code-review-panel/solution/cli.ts, projects/multi-agent-code-review-panel/README.md

| Tarea | Código |
|---|---|
| Rechaza localizaciones falsas | `validateFinding(raw, files)` |
| Agrupa por file, line, rule | `aggregate(reviews, files, quorum = 2)` |
| Corre los reviewers con límites | `runPanel(reviewers, budget, timeoutMs = 1000)` |
| Pontúa contra etiquetas | `evaluate(predicted, expected)` |
| Key de grupo | `JSON.stringify([f.file, f.line, f.rule])` |
| Corre la demo | `node cli.ts --input samples/review.json` |
| Importa un reporte de PR | `--pr-report /path/review.json` |

## Código de quorum y budget
type: annotated-code
lang: typescript
from: projects/multi-agent-code-review-panel/solution/main.ts

```typescript
if (ids.has(review.reviewer)) throw new Error("duplicate reviewer");
if (seen.has(key)) continue;       // one vote per reviewer per group
status: g.supporters.length >= quorum ? "consensus" : "needs-review",
disagreement: new Set(g.severities).size > 1,
if (spent + r.cost > budget) {     // trace status "budget-skipped"
controller.abort();                // deadline hit, status "timeout"
precision: p.size ? hits / p.size : 0,  // zero predictions give 0
```

## Valores por defecto y números
type: defaults
from: phases/16-multi-agent-and-swarms/07-society-of-mind-debate/docs/en.md, phases/16-multi-agent-and-swarms/08-role-specialization/docs/en.md, phases/14-agent-engineering/25-multi-agent-debate/docs/en.md, projects/multi-agent-code-review-panel/solution/cli.ts, phases/19-capstone-projects/10-multi-agent-software-team/code/ts/src/coordinator.ts

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| Tope de rounds de debate | 3 | 3 rounds capturan la mayor parte de la ganancia |
| Tope de agentes de debate | 5 | Más de 5, el bloat de contexto y el costo dominan |
| Setup original de Du et al. | N=3, R=2 | Elegido por costo |
| Rounds de revisión del critic | 2 | Luego escala a humano |
| `quorum` del CLI | 2 | Supporters necesarios para consenso |
| `budget` del CLI | 3 | Unidades de costo de reviewer |
| `timeout` del CLI | 1000 | Milisegundos por reviewer |
| `maxTurns` | 12 | Límite de turns del coordinator |

## Modos de fallo
type: troubleshooting
from: phases/16-multi-agent-and-swarms/07-society-of-mind-debate/docs/en.md, phases/14-agent-engineering/25-multi-agent-debate/docs/en.md, phases/16-multi-agent-and-swarms/08-role-specialization/docs/en.md, phases/19-capstone-projects/10-multi-agent-software-team/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Todos los agentes hacen eco del más ruidoso | Cascada de sycophancy | Un agente debe argumentar la posición contraria |
| Las respuestas salen de la pregunta | Topic drift entre muchos rounds | Re-inyecta la pregunta cada round |
| Costo sobre 10× una llamada CoT | Blowup de compute, N·R llamadas | Topa los rounds en 3 y los agentes en 5 |
| Todos coinciden en la misma respuesta equivocada | Mismo prompt y modelo para todos | Usa prompts y modelos diversos |
| Un agente malo corrompe a todos | Hub malo en una topología de star | Rota o usa múltiples hubs |
| Código plausible hace ship con un bug | Pipeline todo-LLM, sin verifier | Agrega un chequeo pass/fail basado en código |
| Un reviewer aprueba un bug conocido | Aprobación falsa | Probea con un bug inyectado, tunea bajo 5% |

## Números para recordar
type: concepts
from: phases/16-multi-agent-and-swarms/07-society-of-mind-debate/docs/en.md, phases/16-multi-agent-and-swarms/08-role-specialization/docs/en.md, phases/19-capstone-projects/10-multi-agent-software-team/docs/en.md

- **5 agentes, 5 rounds**: 25 llamadas con contexto creciente.
- **NLSOM**: sociedades de 129 miembros.
- **MAST**: 1642 fallos trazados. 21.3% eran gaps de verificación.
- **Loop de validación**: accuracy de 10% a 70%. Una ganancia 7× de un solo rol.
- **Amplificación de tokens**: un run single-agente de 40 turns se vuelve 160 turns en cuatro roles.
- **Rúbrica**: 25 pass@1, 20 speedup, 20 review quality, 20 token efficiency, 15 coordination.

## Preguntas
type: qa
from: phases/16-multi-agent-and-swarms/07-society-of-mind-debate/docs/en.md, phases/14-agent-engineering/25-multi-agent-debate/docs/en.md, projects/multi-agent-code-review-panel/README.md, projects/multi-agent-code-review-panel/stages/02-agreement/docs/en.md

- **¿Por qué debate sobre self-consistency?** Las muestras de un modelo comparten errores. El debate las decorrelaciona.
- **¿Agentes o rounds?** Cada uno solo se estanca. Juntos dan los grandes saltos.
- **¿Cuándo perjudica el debate?** UX sensible a latencia, escala sensible a costo y lookups simples.
- **¿El consenso es verdad?** No. El consenso mide apoyo, no verdad.
- **¿Cinco reportes de un solo reviewer?** El apoyo cuenta reviewer ids distintos, no reportes.

## Checklist de ship
type: tips
from: phases/16-multi-agent-and-swarms/07-society-of-mind-debate/docs/en.md, phases/16-multi-agent-and-swarms/08-role-specialization/docs/en.md, phases/19-capstone-projects/10-multi-agent-software-team/docs/en.md

- Usa al menos dos modelos base distintos en el pool de debate.
- Loguea cada round. Los rounds ocultos no se pueden depurar ni auditar.
- Conserva al menos un verifier determinista. Nunca todo-LLM.
- Corre el critic primero y el verifier segundo.
- Congela el plan cuando arrancan los coders. Un replan es un evento aparte.
- El reviewer no puede aprobar sus propios cambios.