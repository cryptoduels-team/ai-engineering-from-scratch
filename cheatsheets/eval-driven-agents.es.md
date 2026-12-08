---
id: eval-driven-agents
title: Eval-Driven Agent Development
code: ED
subtitle: Run eval cases, gate merges, review with a rubric, and gate prompt and report changes. Python stdlib.
hue: 140
sources: phases/14-agent-engineering/30-eval-driven-agent-development, phases/14-agent-engineering/38-verification-gates, phases/14-agent-engineering/39-reviewer-agent, projects/prompt-regression-tester, projects/report-judge
source_hash: 59650a4ecbe2d8fb
---

## Del builder al sign-off
type: architecture
from: phases/14-agent-engineering/38-verification-gates/docs/en.md, phases/14-agent-engineering/39-reviewer-agent/docs/en.md

```arch
node | builder | 1,1 | Builder Agent | writes the diff | model
node | arts | 2,1 | Artifacts | diff, scope, rules, feedback | store
node | gate | 3,1 | Verification gate | deterministic, no LLM | process
node | report | 4,1 | verification_report.json | passed true or false | store
node | refuse | 4,2 | Refuse done | surface to human | client
node | rev | 3,2 | Reviewer Agent | read only, rubric | model
node | human | 2,2 | Human sign-off | reads review_report.json | client
edge | builder | arts |
edge | arts | gate |
edge | gate | report |
edge | report | refuse | no
edge | report | rev | yes
edge | rev | human |
```

## Tres capas de evaluación
type: comparison
from: phases/14-agent-engineering/30-eval-driven-agent-development/docs/en.md

| Factor | Benchmarks estáticos | Offline custom | Online |
|---|---|---|---|
| Ejemplos | SWE-bench Verified, GAIA, BFCL V4 | LLM-as-judge, ejecución, trayectoria | Replays de sesión, alertas de guardrail |
| Uso | Comparación entre modelos | La forma de tu producto | Comportamiento en producción |
| Mide | Capacidad amplia | Los patches correctos para tu producto | Costo y latencia por paso |
| Vigila | Contaminación, 32.67% de fuga | Los judges también alucinan | Ata cada fallo a un caso nuevo |

## Loop evaluator-optimizer
type: flow
from: phases/14-agent-engineering/30-eval-driven-agent-development/code/main.py, phases/14-agent-engineering/30-eval-driven-agent-development/docs/en.md

1. **Proposer**: `case.proposer(feedback)` da un candidato.
2. **Judge**: `case.judge(candidate)` devuelve ok y una razón.
3. **Refina**: la razón se vuelve el siguiente feedback.
4. **Para**: tras `max_rounds` el caso falla.
5. **Gate de CI**: `ci_gate` bloquea una regresión por encima del umbral.

## Corre las lecciones y proyectos
type: command-table
span: 2
from: phases/14-agent-engineering/30-eval-driven-agent-development/docs/en.md, phases/14-agent-engineering/38-verification-gates/code/main.py, projects/prompt-regression-tester/README.md, projects/prompt-regression-tester/solution/cli.py, projects/report-judge/README.md, projects/report-judge/solution/cli.py

| Comando | Qué hace |
|---|---|
| `python3 code/main.py` | Corre la demo de la lección. Las lecciones 38 y 39 escriben reports JSON |
| `VERIFY_DEMO_MODE=1 python3 code/main.py --strict` | Demo del gate con el secreto demo. Cada warn se vuelve block |
| `python3 code/main.py --floor <value>` | Demo del gate con un piso de cobertura distinto |
| `python3 scripts/project_test.py <project> --init learning-artifacts/<project>` | Crea un workspace de aprendizaje |
| `python3 scripts/project_test.py <project> --stage <n> --path learning-artifacts/<project>` | Testea una etapa de tu workspace |
| `python3 scripts/project_test.py <project> --all --solution --strict` | Revisa la solución de referencia |
| `python3 <dir>/cli.py <cases> <baseline> <candidate> --out <json> --markdown <md>` | Diff de prompt. Agrega `--allow-configuration-change` para un cambio de modelo |
| `python3 <dir>/cli.py <claims> --out <json> --html <html>` | Auditoría de report. Agrega `--research-payload` para un payload de report |

## Gatea una tarea
type: annotated-code
lang: python
from: phases/14-agent-engineering/38-verification-gates/code/main.py

```python
art = Artifacts(task_id="T-001",
    acceptance_commands=accept,              # zero exit means done
    feedback=[{"command": accept[0], "exit_code": 0}],
    scope_report={"forbidden_writes": [], "off_scope_writes": []},
    rule_report=[{"slug": "done/tests-pass", "passed": True}],
    coverage_report={"current": 0.84, "previous": 0.85},
    head_commit="a1b2c3d")
report = verify(art, strict=False, coverage_floor=0.80)
report.passed                                # False on any block finding
record_override(task_id, finding_code, reason, user_id, head_commit)
verify_signature(entry)                      # HMAC check of the override
```

## Rubric del reviewer
type: concepts
from: phases/14-agent-engineering/39-reviewer-agent/docs/en.md, phases/14-agent-engineering/39-reviewer-agent/code/main.py

- **Ajuste al problema**: ¿resolvió la tarea como está planteada?
- **Disciplina de scope**: ¿edits dentro del contrato?
- **Suposiciones**: ¿escritas?
- **Calidad de verificación**: ¿la aceptación prueba el objetivo?
- **Preparación del handoff**: ¿la siguiente sesión puede continuar?
- **Scores**: 0 a 2 cada uno, total sobre 10.
- **Veredicto**: `pass` con 7 o más, si no `soft_fail`.
- **`hard_fail`**: total bajo 5 o cualquier 0.

## Valores por defecto y números
type: defaults
from: phases/14-agent-engineering/30-eval-driven-agent-development/code/main.py, phases/14-agent-engineering/38-verification-gates/code/main.py, projects/prompt-regression-tester/solution/main.py, projects/report-judge/solution/support.py, projects/report-judge/solution/compare.py, projects/report-judge/solution/metrics.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `max_rounds` | 3 | Rondas evaluator-optimizer por caso |
| `regression_threshold` | 0.05 | `ci_gate` bloquea por encima |
| `COVERAGE_FLOOR_DEFAULT` | 0.80 | Por debajo es un block |
| `COVERAGE_REGRESSION_DELTA` | 0.01 | Una caída mayor que la del último merge bloquea |
| `min_pass` de `release_gate` | 1.0 | Fracción de pass en [0,1] |
| `max_regressions` de `release_gate` | 0 | Presupuesto entero de regresiones |
| `threshold` de `judge_claim` | 0.8 | Score de overlap para contar como soportado |
| `samples` de `compare` | 2000 | Resamples de bootstrap, `seed=7` |

## Prompt Regression Tester
type: task-table
from: projects/prompt-regression-tester/solution/main.py, projects/prompt-regression-tester/solution/cli.py, projects/prompt-regression-tester/stages/03-pair-revisions/docs/en.md

| Tarea | Código |
|---|---|
| Ids únicos, kinds de check conocidos | `validate_cases(cases)` |
| Kinds de check | `contains`, `excludes`, `json` |
| Pontúa una respuesta grabada | `score_response(response, checks)` |
| Empareja revisiones por id de caso | `compare(cases, baseline, candidate)` |
| Empareja estados | `stable_pass`, `regressed`, `improved` |
| Ship o bloquea | `release_gate(report)` |
| Ata la grabación a los casos | `case_sha256 == case_digest(cases)` |
| Carga una corrida ligada a procedencia | `load_run(raw, cases)` |

## Report Judge
type: task-table
from: projects/report-judge/solution/claims.py, projects/report-judge/solution/support.py, projects/report-judge/solution/metrics.py, projects/report-judge/solution/compare.py

| Tarea | Código |
|---|---|
| Un claim por oración | `parse_claims(text)` |
| Soporte léxico de un claim | `support(claim, source)` |
| Juzga citas contra la evidencia | `judge_claim(claim, evidence)` |
| Razones para un score cero | `negation`, `number`, `uncited` |
| Precision, recall, coverage | `score_report(text, evidence)` |
| Pesos del score | `precision` 0.5, `recall` 0.25 |
| Estados | `no_evidence`, `needs_review` |
| Bootstrap emparejado | `compare(baseline, candidate)` |

## Solución de problemas
type: troubleshooting
span: 2
from: phases/14-agent-engineering/30-eval-driven-agent-development/docs/en.md, phases/14-agent-engineering/38-verification-gates/code/main.py, phases/14-agent-engineering/38-verification-gates/docs/en.md, projects/prompt-regression-tester/solution/cli.py, projects/prompt-regression-tester/stages/02-score-recordings/docs/en.md, projects/report-judge/stages/02-support/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Los scores de eval son ilegibles | Sin baseline | Guarda un baseline last-known-good |
| El judge aprueba output incorrecto | LLM judge sin grounding | Aterriza el judge en herramientas externas |
| Los evals pasan, producción falla | Over-fitting a los evals | Rota los casos |
| Falsas alarmas en CI | Casos flaky, no deterministas | Fija seeds, snapshot del estado |
| `refused to start: VERIFY_OVERRIDE_SECRET is unset` | Sin secreto de override | Define la env var, o `VERIFY_DEMO_MODE=1` para la demo |
| `recording does not match cases` | La lista de casos cambió tras la grabación | Haz grabaciones nuevas |
| `model/settings changed; explicitly allow this experiment` | Los configs de baseline y candidato difieren | Pasa `--allow-configuration-change` |
| `order_requires_review` en un claim verdadero | La regla léxica rechaza una paráfrasis | Un humano revisa el claim |

## Preguntas
type: qa
from: phases/14-agent-engineering/38-verification-gates/docs/en.md, phases/14-agent-engineering/39-reviewer-agent/docs/en.md, projects/prompt-regression-tester/stages/03-pair-revisions/docs/en.md, projects/prompt-regression-tester/stages/04-gate-releases/docs/en.md, projects/report-judge/stages/03-metrics/docs/en.md

- **¿Por qué sin LLM en el gate?** El gate da el mismo veredicto para los mismos artifacts todas las veces.
- **¿Quién hace override de un block?** Solo un humano, con `override_reason` y `overridden_by`.
- **¿Por qué un reviewer separado?** Separación de roles: prompt distinto, inputs distintos, sin acceso de escritura.
- **¿Por qué emparejar casos por id?** Un promedio puede ocultar una regresión seria.
- **¿Por qué el recall es null?** El recall y la coverage necesitan labels. Sin labels no están disponibles.

## Consejos
type: tips
from: phases/14-agent-engineering/30-eval-driven-agent-development/docs/en.md, phases/14-agent-engineering/38-verification-gates/docs/en.md, phases/14-agent-engineering/39-reviewer-agent/docs/en.md

- Mantén los evals junto al código. Correlos en CI en cada PR.
- Mapea cada guardrail y cada regla aprendida a un caso de eval.
- Escribe un report por tarea en `outputs/verification/<task_id>.json`.
- Usa `--strict` solo en ramas de release. No es el default global.
- Corre el reviewer en un set de calibración de 10-20 tareas tras cada cambio de prompt.
- Bajo 80% de acuerdo, revisa la rubric antes de que el reviewer haga ship.

## Códigos de finding del gate
type: concepts
from: phases/14-agent-engineering/38-verification-gates/code/main.py

- **`acceptance.missing`**: block. Un comando nunca corrió.
- **`acceptance.failed`**: block. Exit distinto de cero.
- **`feedback.null_exit`**: block. Sin exit code.
- **`scope.forbidden`**: block. **`scope.off_scope`**: warn.
- **`coverage.below_floor`**: block. **`coverage.missing`**: warn.