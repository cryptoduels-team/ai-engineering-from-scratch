---
id: eval-driven-agents
title: Eval-Driven Agent Development
code: ED
subtitle: Ejecuta pruebas, valida integraciones, aplica rúbricas y revisa prompts e informes con la biblioteca estándar de Python.
hue: 140
sources: phases/14-agent-engineering/30-eval-driven-agent-development, phases/14-agent-engineering/38-verification-gates, phases/14-agent-engineering/39-reviewer-agent, projects/prompt-regression-tester, projects/report-judge
source_hash: 59650a4ecbe2d8fb
---

## Solución de problemas
type: troubleshooting
span: 2
from: phases/14-agent-engineering/30-eval-driven-agent-development/docs/en.md, phases/14-agent-engineering/38-verification-gates/code/main.py, phases/14-agent-engineering/38-verification-gates/docs/en.md, projects/prompt-regression-tester/solution/cli.py, projects/prompt-regression-tester/stages/02-score-recordings/docs/en.md, projects/report-judge/stages/02-support/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Puntuaciones difíciles de interpretar | Sin referencia | Guarda el último resultado válido |
| El juez aprueba errores | LLM sin verificación | Contrasta con herramientas externas |
| Solo falla en producción | Sobreajuste a las pruebas | Rota los casos |
| Falsas alarmas en CI | Pruebas inestables | Fija semillas y guarda el estado inicial |
| `refused to start: VERIFY_OVERRIDE_SECRET is unset` | Falta el secreto de autorización | Define la variable de entorno o usa `VERIFY_DEMO_MODE=1` en la demostración |
| `recording does not match cases` | La lista de casos cambió tras grabar | Haz grabaciones nuevas |
| `model/settings changed; explicitly allow this experiment` | Las configuraciones difieren | Pasa `--allow-configuration-change` |
| `order_requires_review` en una afirmación válida | La regla léxica rechaza una paráfrasis | Solicita revisión humana |

## Tres capas de evaluación
type: comparison
from: phases/14-agent-engineering/30-eval-driven-agent-development/docs/en.md

| Factor | Pruebas estáticas | Evaluación propia sin conexión | En producción |
|---|---|---|---|
| Ejemplos | SWE-bench Verified, GAIA, BFCL V4 | LLM como juez, ejecución, trayectoria | Reproducción de sesiones y alertas |
| Uso | Comparar modelos | Evaluar el producto | Observar el uso real |
| Mide | Capacidad general | Cambios correctos para el producto | Costo y latencia por paso |
| Riesgo | Contaminación: 32.67% de fuga | El juez puede alucinar | Convierte cada fallo en una prueba |

## Ciclo de evaluación y optimización
type: flow
from: phases/14-agent-engineering/30-eval-driven-agent-development/code/main.py, phases/14-agent-engineering/30-eval-driven-agent-development/docs/en.md

1. **Propuesta**: `case.proposer(feedback)` genera un candidato.
2. **Evaluación**: `case.judge(candidate)` devuelve ok y el motivo.
3. **Mejora**: usa el motivo para orientar la siguiente propuesta.
4. **Límite**: si se agotan `max_rounds`, el caso falla.
5. **Control de CI**: `ci_gate` bloquea las regresiones que superan el umbral.

## Ejecuta las lecciones y los proyectos
type: command-table
span: 2
from: phases/14-agent-engineering/30-eval-driven-agent-development/docs/en.md, phases/14-agent-engineering/38-verification-gates/code/main.py, projects/prompt-regression-tester/README.md, projects/prompt-regression-tester/solution/cli.py, projects/report-judge/README.md, projects/report-judge/solution/cli.py

| Comando | Qué hace |
|---|---|
| `python3 code/main.py` | Ejecuta el ejemplo. Las lecciones 38 y 39 generan informes JSON |
| `VERIFY_DEMO_MODE=1 python3 code/main.py --strict` | Usa el secreto de prueba y eleva cada warn a block |
| `python3 code/main.py --floor <value>` | Prueba otro mínimo de cobertura |
| `python3 scripts/project_test.py <project> --init learning-artifacts/<project>` | Crea el entorno de aprendizaje |
| `python3 scripts/project_test.py <project> --stage <n> --path learning-artifacts/<project>` | Prueba una etapa en tu entorno |
| `python3 scripts/project_test.py <project> --all --solution --strict` | Revisa la solución de referencia |
| `python3 <dir>/cli.py <cases> <baseline> <candidate> --out <json> --markdown <md>` | Compara prompts. Añade `--allow-configuration-change` para un cambio de modelo |
| `python3 <dir>/cli.py <claims> --out <json> --html <html>` | Audita el informe. Usa `--research-payload` para los datos de investigación |

## Verifica una tarea
type: annotated-code
lang: python
from: phases/14-agent-engineering/38-verification-gates/code/main.py

```python
art = Artifacts(task_id="T-001",
    acceptance_commands=accept,              # código 0 indica éxito
    feedback=[{"command": accept[0], "exit_code": 0}],
    scope_report={"forbidden_writes": [], "off_scope_writes": []},
    rule_report=[{"slug": "done/tests-pass", "passed": True}],
    coverage_report={"current": 0.84, "previous": 0.85},
    head_commit="a1b2c3d")
report = verify(art, strict=False, coverage_floor=0.80)
report.passed                                # False si hay algún bloqueo
record_override(task_id, finding_code, reason, user_id, head_commit)
verify_signature(entry)                      # verifica la excepción con HMAC
```

## Rúbrica de revisión
type: concepts
from: phases/14-agent-engineering/39-reviewer-agent/docs/en.md, phases/14-agent-engineering/39-reviewer-agent/code/main.py

- **Ajuste al problema**: ¿resolvió la tarea pedida?
- **Alcance**: ¿los cambios se limitan a lo acordado?
- **Supuestos**: ¿están documentados?
- **Calidad de verificación**: ¿la aceptación prueba el objetivo?
- **Traspaso**: ¿se puede continuar en la siguiente sesión?
- **Puntuación**: de 0 a 2 por criterio, hasta 10.
- **Veredicto**: `pass` con 7+, si no `soft_fail`.
- **`hard_fail`**: total bajo 5 o cualquier 0.

## Valores por defecto y números
type: defaults
from: phases/14-agent-engineering/30-eval-driven-agent-development/code/main.py, phases/14-agent-engineering/38-verification-gates/code/main.py, projects/prompt-regression-tester/solution/main.py, projects/report-judge/solution/support.py, projects/report-judge/solution/compare.py, projects/report-judge/solution/metrics.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `max_rounds` | 3 | Rondas de evaluación y mejora por caso |
| `regression_threshold` | 0.05 | `ci_gate` bloquea por encima |
| `COVERAGE_FLOOR_DEFAULT` | 0.80 | Bloquea si no se alcanza |
| `COVERAGE_REGRESSION_DELTA` | 0.01 | Bloquea si se supera esta caída desde la última integración |
| `min_pass` de `release_gate` | 1.0 | Proporción de éxitos en [0,1] |
| `max_regressions` de `release_gate` | 0 | Presupuesto de regresiones |
| `threshold` de `judge_claim` | 0.8 | Coincidencia mínima para aceptar una afirmación |
| `samples` de `compare` | 2000 | Remuestreos bootstrap, `seed=7` |

## Pruebas de regresión de prompts
type: task-table
from: projects/prompt-regression-tester/solution/main.py, projects/prompt-regression-tester/solution/cli.py, projects/prompt-regression-tester/stages/03-pair-revisions/docs/en.md

| Tarea | Código |
|---|---|
| ID únicos y pruebas reconocidas | `validate_cases(cases)` |
| Tipos de prueba | `contains`, `excludes`, `json` |
| Puntúa una respuesta registrada | `score_response(response, checks)` |
| Empareja revisiones por id de caso | `compare(cases, baseline, candidate)` |
| Empareja estados | `stable_pass`, `regressed`, `improved` |
| Autoriza o bloquea la entrega | `release_gate(report)` |
| Vincula el registro a los casos | `case_sha256 == case_digest(cases)` |
| Carga una ejecución con su origen | `load_run(raw, cases)` |

## Juez de informes
type: task-table
from: projects/report-judge/solution/claims.py, projects/report-judge/solution/support.py, projects/report-judge/solution/metrics.py, projects/report-judge/solution/compare.py

| Tarea | Código |
|---|---|
| Una afirmación por oración | `parse_claims(text)` |
| Soporte léxico | `support(claim, source)` |
| Contrasta las citas con la evidencia | `judge_claim(claim, evidence)` |
| Motivos para asignar cero | `negation`, `number`, `uncited` |
| Precisión, exhaustividad y cobertura | `score_report(text, evidence)` |
| Pesos de la puntuación | `precision` 0.5, `recall` 0.25 |
| Estados | `no_evidence`, `needs_review` |
| Bootstrap pareado | `compare(baseline, candidate)` |

## De la implementación a la aprobación
type: architecture
from: phases/14-agent-engineering/38-verification-gates/docs/en.md, phases/14-agent-engineering/39-reviewer-agent/docs/en.md

```arch
node | builder | 1,1 | Agente constructor | escribe el diff | model
node | arts | 2,1 | Artefactos | diff, alcance, reglas y comentarios | store
node | gate | 3,1 | Verificación | determinista, sin LLM | process
node | report | 4,1 | verification_report.json | passed vale true o false | store
node | refuse | 4,2 | Rechazar el cierre | avisa al responsable | client
node | rev | 3,2 | Agente revisor | solo lectura, con rúbrica | model
node | human | 2,2 | Aprobación humana | lee review_report.json | client
edge | builder | arts |
edge | arts | gate |
edge | gate | report |
edge | report | refuse | no
edge | report | rev | sí
edge | rev | human |
```

## Preguntas
type: qa
from: phases/14-agent-engineering/38-verification-gates/docs/en.md, phases/14-agent-engineering/39-reviewer-agent/docs/en.md, projects/prompt-regression-tester/stages/03-pair-revisions/docs/en.md, projects/prompt-regression-tester/stages/04-gate-releases/docs/en.md, projects/report-judge/stages/03-metrics/docs/en.md

- **¿Por qué verificar sin un LLM?** Los mismos artefactos deben dar siempre el mismo veredicto.
- **¿Quién puede levantar un bloqueo?** Solo una persona, con `override_reason` y `overridden_by`.
- **¿Por qué separar la revisión?** Requiere otro prompt, otras entradas y acceso de solo lectura.
- **¿Por qué emparejar casos por id?** Un promedio puede ocultar una regresión seria.
- **¿Por qué recall vale null?** Sin etiquetas no se pueden calcular la exhaustividad ni la cobertura.

## Consejos
type: tips
from: phases/14-agent-engineering/30-eval-driven-agent-development/docs/en.md, phases/14-agent-engineering/38-verification-gates/docs/en.md, phases/14-agent-engineering/39-reviewer-agent/docs/en.md

- Guarda las evaluaciones con el código. Ejecútalas en CI para cada PR.
- Asocia cada salvaguarda y cada regla aprendida a una prueba.
- Escribe un informe por tarea en `outputs/verification/<task_id>.json`.
- Usa `--strict` solo en ramas de publicación. No lo actives por defecto.
- Tras cambiar el prompt, calibra al revisor con 10-20 tareas.
- Si el acuerdo no alcanza el 80%, revisa la rúbrica antes de usar el revisor.

## Códigos de verificación
type: concepts
from: phases/14-agent-engineering/38-verification-gates/code/main.py

- **`acceptance.missing`**: block. No se ejecutó un comando.
- **`acceptance.failed`**: block. Código de salida distinto de cero.
- **`feedback.null_exit`**: block. Sin código de salida.
- **`scope.forbidden`**: block. **`scope.off_scope`**: warn.
- **`coverage.below_floor`**: block. **`coverage.missing`**: warn.