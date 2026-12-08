---
id: agent-benchmarks
title: Agent Benchmarks: SWE-bench to OSWorld
code: AB
subtitle: Pick the benchmark, gate on the right tests, check contamination and compare runs on equal denominators.
hue: 28
sources: phases/14-agent-engineering/19-benchmarks-swebench-gaia, phases/14-agent-engineering/20-benchmarks-webarena-osworld, phases/16-multi-agent-and-swarms/24-evaluation-coordination-benchmarks, projects/harness-bench
source_hash: 7ff044c00ba88674
---

## Benchmarks de un agente lado a lado
type: comparison
span: 2
from: phases/14-agent-engineering/19-benchmarks-swebench-gaia/docs/en.md, phases/14-agent-engineering/20-benchmarks-webarena-osworld/docs/en.md

| Factor | SWE-bench | GAIA | WebArena | OSWorld |
|---|---|---|---|---|
| Tests | Parcheo de código | Uso de herramientas generalista | Tareas web, largo horizonte | Tareas de computadora reales |
| Tamaño | 2,294 issues, 12 repos Python | 466 preguntas, 300 privadas | 812 tareas, 4 apps | 369 tareas, 3 SO |
| Input del agente | Codebase en el commit previo al arreglo + issue | Pregunta. Web, multimodal | Apps self-hosted + utilidades | Screenshots 1920×1080 |
| Evaluador | Tests FAIL_TO_PASS y PASS_TO_PASS | No se da | Basado en ejecución, gym APIs | No se da |
| Mejor al lanzamiento | SWE-agent 12.5% | GPT-4 con plugins 15% | Agente GPT-4 14.41% | Mejor modelo 12.24% |
| Humano | No se da | 92% | 78.24% | 72.36% |
| Trampa principal | Contaminación | Confusión con benchmarks de código | Versiones de apps fijadas y desactualizadas | GUI grounding |

## Benchmarks multi-agente lado a lado
type: comparison
span: 2
from: phases/16-multi-agent-and-swarms/24-evaluation-coordination-benchmarks/docs/en.md

| Factor | MARBLE | COMMA | MedAgentBoard | SWE-bench Pro |
|---|---|---|---|---|
| Mide | Topologías star, chain, tree, graph | Información multimodal asimétrica | 4 categorías de tareas médicas | Sin contaminación, cutoffs posteriores |
| Scoring | KPIs de milestone, progreso parcial | Colaboración agente-agente | Multi-agente vs single-LLM vs reglas | 1865 problemas, 41 repos |
| Titular | Graph es el mejor para research | Los modelos frontier sufren contra random | Multi-agente NO domina | ~23% en Pro vs 70%+ en Verified |
| Lección | La planificación cognitiva agrega ~3% | Mide antes de afirmar | Muchos sistemas están sobre-ingenierizados | Verified solo no es evidencia |

## Cuándo usar X
type: tips
from: phases/14-agent-engineering/19-benchmarks-swebench-gaia/docs/en.md, phases/14-agent-engineering/20-benchmarks-webarena-osworld/docs/en.md, phases/16-multi-agent-and-swarms/24-evaluation-coordination-benchmarks/docs/en.md

- SWE-bench Verified: un agente de código. Reporta siempre scores de Verified.
- SWE-bench Pro: un reality check de contaminación. Pro es el gate actual.
- GAIA: un agente generalista. Usa el split del leaderboard privado.
- AgentBench: una comparación multi-entorno entre 8 entornos.
- WebArena Verified: un agente web. Hostéalo tú para evaluación continua.
- OSWorld: un agente de escritorio. córrelo en una flota de VMs.
- MARBLE: comparas topologías de coordinación manzanas con manzanas.
- AgentArch: debes justificar cada capa de un stack empresarial.
- Evals propios: los flujos de tu producto. Captura trayectorias gold para tus 20 tareas principales.

## Gate de SWE-bench: run_task
type: flow
from: phases/14-agent-engineering/19-benchmarks-swebench-gaia/code/main.py, phases/14-agent-engineering/19-benchmarks-swebench-gaia/docs/en.md

1. **Harness**: copia `state_before`. Cuenta los checks FAIL_TO_PASS y PASS_TO_PASS que pasan.
2. **Agent**: aplica el patch a una copia del estado.
3. **Harness**: vuelve a contar los checks que pasan sobre el nuevo estado.
4. **Gate de arreglo**: todos los tests FAIL_TO_PASS deben pasar tras el patch.
5. **Gate de no-regresión**: `ptp_broke` debe ser 0.
6. **Resultado**: `resolved` es true solo cuando pasan ambos gates.
7. **Reporte**: la tasa de resolución es tareas resueltas sobre todas las tareas.

## Pipeline de Harness Bench
type: architecture
from: projects/harness-bench/solution, projects/harness-bench/README.md

```arch
node | cases | 1,1 | Cases JSON | ID, Prompt, Expected | store
node | load | 2,1 | Cases() | strict decode, max 1000
node | eval | 3,1 | EvaluatePolicy() | 3 policies, call budget | process
node | board | 4,1 | Leaderboard() | equal denominators
node | rec | 2,2 | Recording | authored_fixture | store
node | http | 3,2 | HTTPModel() | chat-completions | model
node | score | 4,2 | Correct() | exact answer contract
edge | cases | load |
edge | load | eval | cases
edge | rec | eval | NewModel
edge | http | eval | ContextModel
edge | eval | score | answer
edge | eval | board | Result
```

## Corre las lecciones y el proyecto
type: command-table
span: 2
from: phases/14-agent-engineering/19-benchmarks-swebench-gaia/docs/en.md, phases/14-agent-engineering/20-benchmarks-webarena-osworld/docs/en.md, phases/16-multi-agent-and-swarms/24-evaluation-coordination-benchmarks/docs/en.md, projects/harness-bench/README.md, projects/harness-bench/stages

| Comando | Qué hace |
|---|---|
| `python3 code/main.py` | Corre el harness de juguete de las lecciones 14.19, 14.20 y 16.24 |
| `python3 scripts/project_test.py harness-bench --init /tmp/harness-bench-work` | Crea el workspace del aprendiz |
| `python3 scripts/project_test.py harness-bench --stage 1 --path /tmp/harness-bench-work --strict` | Califica una etapa |
| `python3 scripts/project_test.py harness-bench --all --solution --strict` | Califica la solución de referencia |
| `go run . --budget 2 --out /tmp/orchard-budget.json` | Replays Orchard con 2 llamadas por policy |
| `go run . --cases <cases.json> --endpoint <url> --model <model>` | Llama a un modelo chat-completions en vivo |
| `--key-env <VAR>` | Nombra la variable de entorno que guarda la key |

## Métricas del harness de juguete en Python
type: annotated-code
lang: python
from: phases/14-agent-engineering/19-benchmarks-swebench-gaia/code/main.py, phases/14-agent-engineering/20-benchmarks-webarena-osworld/code/main.py, phases/16-multi-agent-and-swarms/24-evaluation-coordination-benchmarks/code/main.py

```python
resolved = (ftp_post == len(task.fail_to_pass)) and (ptp_broke == 0)
score = steps + modalities + tools    # GAIA level: <=2 is 1, <=5 is 2, else 3
efficiency = steps / task.gold_steps  # trajectory efficiency, 1.0 is gold
delta = r["accuracy_seen"] - r["accuracy_held"]
contam_flag = "*" if delta > 0.1 else " "  # held-set accuracy is canonical
vs_random = r["accuracy_held"] - rand_baseline  # baseline 0.15
r = run_bench(sys, n_seen=40, n_held=160, seed=17)
```

## Valores por defecto del CLI
type: defaults
from: projects/harness-bench/solution/main.go, projects/harness-bench/README.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `--cases` | fixtures/orchard-cases.json | Array JSON de casos |
| `--recording` | fixtures/orchard-recording.json | Se ignora cuando `--endpoint` está definido |
| `--budget` | 4 | Llamadas al modelo por policy, máx 10000 |
| `--timeout` | 30s | Deadline por policy, máx 5 minutos |
| `--temperature` | 0 | Temperatura de muestreo HTTP |
| `--max-tokens` | 128 | Techo de tokens de output HTTP |
| Límite de casos | 1000 | Los archivos están limitados a un MiB |
| Tope de request HTTP | diez segundos | Se rechazan redirects y endpoints de query |

## Solución de problemas
type: troubleshooting
span: 2
from: projects/harness-bench/stages, projects/harness-bench/solution, projects/harness-bench/README.md, phases/14-agent-engineering/19-benchmarks-swebench-gaia/docs/en.md, phases/14-agent-engineering/20-benchmarks-webarena-osworld/docs/en.md, phases/16-multi-agent-and-swarms/24-evaluation-coordination-benchmarks/code/main.py

| Síntoma | Causa | Arreglo |
|---|---|---|
| `Cases` devuelve `ErrConflict` | Dos casos comparten un ID | Dale un ID único a cada caso |
| `Cases` devuelve un error con una respuesta válida | La clave `Expected` está mal escrita | Corrige la clave. Los campos desconocidos se rechazan |
| `Leaderboard` devuelve `ErrConflict` | Difieren el digest del dataset, el digest del modelo o el budget | Re-corré todas las policies con una sola config |
| `15 min` falla contra `15 minutes` | Contrato de respuesta exacta | Declara las variantes en un contrato aparte |
| El estado es `budget-exhausted` | Un retry gastó el budget | Los casos posteriores quedan en `Total`. Sube `--budget` |
| `recording exhausted for requested prompt` | Falta el prompt o el array se agotó | Agrega el prompt exacto de la policy a `responses` |
| SWE-bench 50% cae a 35% en SWE-bench+ | Fuga de la solución en el texto del issue | Reporta scores de Verified y de SWE-bench+ |
| Delta sobre 0.1, flag `*` | Las tareas vistas puntúan más que las held | Cita solo la accuracy del held-set |

## Números para recordar
type: concepts
from: phases/14-agent-engineering/19-benchmarks-swebench-gaia/docs/en.md, phases/14-agent-engineering/20-benchmarks-webarena-osworld/docs/en.md, phases/16-multi-agent-and-swarms/24-evaluation-coordination-benchmarks/docs/en.md, projects/harness-bench/README.md

- **SWE-bench+**: el 32.67% de los patches exitosos filtraban soluciones. El 31.08% tenía tests débiles.
- **Cutoffs**: más del 94% de los issues de SWE-bench son anteriores a la mayoría de cutoffs de modelos.
- **OSWorld-Human**: los mejores agentes usan 1.4-2.7x más pasos que el gold.
- **OSWorld-G**: 564 muestras solo de grounding. Separa grounding de planificación.
- **Ganancia de equipo de agentes**: ~30-40 puntos de delta en SWE-bench Pro.
- **Impuesto de coordinación**: aparece pasados ~4 agentes en topología graph.
- **Replay de Orchard**: baseline 1/3 en 3 llamadas, error-retry 2/3 en 4, evidence 3/3 en 3.
- **No medido**: costo, seguridad adversarial, tu dominio y el peor 1% de las colas.

## Checklist de afirmaciones
type: qa
from: phases/16-multi-agent-and-swarms/24-evaluation-coordination-benchmarks/docs/en.md, phases/14-agent-engineering/19-benchmarks-swebench-gaia/docs/en.md, projects/harness-bench/README.md

- **¿Qué benchmark y split?** Verified vs Pro es un gran gap. Un número en el split equivocado no vale nada.
- **¿Chequeo de contaminación?** ¿El benchmark se lanzó después del cutoff de entrenamiento? Si no, trata con cautela.
- **¿Qué baseline?** Single-LLM, random y trabajos multi-agente previos. No una copia sin ajustar del mismo sistema.
- **¿Significancia?** N ensayos, p-value y un intervalo de confianza. Los runs únicos engañan.
- **¿Costo discloseado?** Tokens por tarea y wall-clock. Reporta P50/P75/P95, no un solo número.
- **¿Recibos comparables?** Mismo SHA-256 del dataset, SHA-256 de la config del modelo y budget de llamadas.
- **¿Retry con respuesta equivocada?** No. Los retries de error nunca inspeccionan la respuesta esperada.