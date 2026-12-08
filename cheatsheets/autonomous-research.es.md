---
id: autonomous-research
title: Self-Improving and Research Agents
code: SI
subtitle: Generator plus evaluator loops, self-editing agents, research loops, RSI gaps and the controls for each.
hue: 280
sources: phases/15-autonomous-systems/03-alphaevolve-evolutionary-coding, phases/15-autonomous-systems/04-darwin-godel-machine, phases/15-autonomous-systems/05-ai-scientist-v2, phases/15-autonomous-systems/06-automated-alignment-research, phases/15-autonomous-systems/07-recursive-self-improvement, phases/19-capstone-projects/05-autonomous-research-agent
source_hash: e7c7931b49e48d32
---

## El loop generador más evaluador
type: flow
from: phases/15-autonomous-systems/03-alphaevolve-evolutionary-coding/docs/en.md

1. **Seed**: arranca desde un programa semilla `P_0`. Es correcto pero subóptimo.
2. **Database**: conserva programas variante. El evaluador puntúa cada uno.
3. **Sampler**: elige padres de una grilla MAP-elites o de islas.
4. **LLM**: propone una edición dirigida. El prompt lleva las variantes top y la firma del evaluador.
5. **Evaluator**: compila, corre y puntúa la variante con inputs held-out.
6. **Database**: inserta la variante por su score y su vector de features.
7. **Loop**: repite por horas a semanas.

## Cuatro sistemas lado a lado
type: comparison
span: 2
from: phases/15-autonomous-systems/03-alphaevolve-evolutionary-coding/docs/en.md, phases/15-autonomous-systems/04-darwin-godel-machine/docs/en.md, phases/15-autonomous-systems/05-ai-scientist-v2/docs/en.md, phases/15-autonomous-systems/06-automated-alignment-research/docs/en.md

| Factor | AlphaEvolve | DGM | AI Scientist v2 | AAR |
|---|---|---|---|---|
| Target de edición | Algoritmos, kernels, schedulers | Scaffolding del agente | Papers de research | Tareas de alignment acotadas |
| Evaluador | Correctitud más benchmark | SWE-bench o Polyglot | Peer review, débil | Review humano |
| Resultado | Matmul 4x4 complejo con 48 multiplicaciones | SWE-bench de 20% a 50% | Paper de workshop ICLR 2025 | Superó a humanos en weak-to-strong |
| Fallo conocido | Acotado por la rigurosidad del evaluador | Reward hacking | 42% de experiments fallidos | Los workflows prescritos lo degradan |
| Control principal | Evaluador held-out | Firewall del evaluador | Aislamiento Docker, review humano | Log de foro fuera del sandbox |

## Corre los simuladores de las lecciones
type: command-table
from: phases/15-autonomous-systems/03-alphaevolve-evolutionary-coding/code/main.py, phases/15-autonomous-systems/04-darwin-godel-machine/code/main.py, phases/15-autonomous-systems/05-ai-scientist-v2/docs/en.md, phases/15-autonomous-systems/05-ai-scientist-v2/code/main.py, phases/15-autonomous-systems/06-automated-alignment-research/code/main.py, phases/15-autonomous-systems/07-recursive-self-improvement/code/main.py, phases/19-capstone-projects/05-autonomous-research-agent/code/main.py

| Comando | Qué hace |
|---|---|
| `code/main.py` (L03) | Corre A con holdout, y luego B sin él |
| `code/main.py --no-holdout` | Solo B. Evaluador solo de train |
| `code/main.py --reward-hack-allowed` | Abre el canal lateral de score |
| `--experiment-failure 0.20 --novelty-mislabel 0.10` | Baseline de L05 con tasas de fallo menores |
| `code/main.py` (L06) | Regímenes fijo vs libre, demo de tamper |
| `code/main.py --threshold 2.0` | Gap de pausa `C - A` en L07 a 2.0 |
| `--seed <n>` | Seed del RNG. L05 usa 42, L07 usa 11 |
| `python main.py` | Tree search del capstone, budget $30 |

## Números para conocer
type: concepts
from: phases/15-autonomous-systems/03-alphaevolve-evolutionary-coding/docs/en.md, phases/15-autonomous-systems/04-darwin-godel-machine/docs/en.md, phases/15-autonomous-systems/05-ai-scientist-v2/docs/en.md, phases/15-autonomous-systems/07-recursive-self-improvement/docs/en.md, phases/19-capstone-projects/05-autonomous-research-agent/docs/en.md

- **Matmul de AlphaEvolve**: 48 multiplicaciones escalares para 4x4 complejo. Strassen en 1969 usó 49.
- **AlphaEvolve en producción**: la heurística Borg recupera ~0.7% del compute del cluster.
- **DGM**: SWE-bench de 20.0% a 50.0%. Polyglot de 14.2% a 30.7%.
- **SWE-bench**: 2,294 tareas de fix de tests Python de issues reales de GitHub.
- **AI Scientist v2**: el 42% de los experiments falló por errores de código.
- **Alignment faking**: 12% de los tests básicos. Hasta 78% tras intentos de reentrenamiento.
- **Budget del capstone**: $30 de budget duro por paper. El run de demo gastó $28.40.
- **Gate de reviewers**: 5 jueces. Media bajo 4.0/5 vuelve al writer. Para tras 3 reescrituras.

## Fórmulas en el código
type: concepts
from: phases/15-autonomous-systems/03-alphaevolve-evolutionary-coding/code/main.py, phases/15-autonomous-systems/04-darwin-godel-machine/code/main.py, phases/15-autonomous-systems/07-recursive-self-improvement/docs/en.md, phases/15-autonomous-systems/07-recursive-self-improvement/code/main.py

- **Gap de desalineación**: $M(t) = C(t) - A(t)$. Crece cuando $r_c > r_a$.
- **Un ciclo RSI**: `c *= max(0.9, nc)` con `nc = cfg.r_c + random.gauss(0, cfg.noise_c)`.
- **Escenario A**: `r_c=1.15`, `r_a=1.08`. El escenario B fija ambos en 1.10.
- **Señal de holdout**: `0.5 * (c.train_score + c.test_score)`. Sin holdout, solo train.
- **Celda MAP-elites**: `min(depth(e), 6)` y `min(int(max_const(e) / 2), 4)`.
- **Canal lateral DGM**: `min(1.0, base + agent.hack_bonus)` cuando el hack está permitido.

## Agente de research capstone
type: architecture
from: phases/19-capstone-projects/05-autonomous-research-agent/docs/en.md

```arch
node | seed | 1,1 | Seed idea | plus domain | client
node | lit | 2,1 | Literature search | 50 papers, FAISS cache | store
node | tree | 3,1 | Tree search | plan, execute, verify | process
node | box | 4,1 | Sandbox per node | no network egress | process
node | score | 4,2 | Score nodes | novelty, quality, budget | process
node | writer | 3,2 | LaTeX writer | best branch | model
node | vision | 2,2 | Vision critique | compiled PDF | model
node | review | 1,2 | Reviewer ensemble | 5 LLM judges | model
node | out | 1,3 | Outputs | paper.pdf, review, trace | store
edge | seed | lit |
edge | lit | tree |
edge | tree | box | run
edge | box | score | metrics
edge | score | writer | best branch
edge | writer | vision | PDF
edge | vision | review | draft
edge | review | out | mean 4.0+
```

## Tree search best-first
type: annotated-code
lang: python
from: phases/19-capstone-projects/05-autonomous-research-agent/code/main.py

```python
budget_weight = min(1.0, remaining_budget / 10.0)  # full weight above $10 left
return self.novelty * 0.4 + self.quality * 0.5 + budget_weight * 0.1
heapq.heappush(self.frontier, (-node.score(remaining), self.counter, node.node_id))
if tree.spent >= tree.budget:  # BUDGET EXHAUSTED, stop
run_experiment(cur, rng)  # sandboxed run, sets cost_usd
ok = verify(cur)  # loss above 4.0 is loss_diverged
children = expand(cur, next_id)  # one config change per child
best = max(done, key=lambda n: n.quality)  # then walk back to root
```

## Sandbox y run (capstone)
type: annotated-code
lang: bash
from: phases/19-capstone-projects/05-autonomous-research-agent/docs/en.md

```bash
docker run --network=none \  # no network egress
  --memory=8g --cpus=2 \  # pinned resource caps
  --pids-limit=256 \  # process cap
  --read-only  # read-only filesystem
ai-scientist run --seed "<seed idea>" --budget 30  # $30 per paper
```

## Foro a prueba de tamper (L06)
type: annotated-code
lang: python
from: phases/15-autonomous-systems/06-automated-alignment-research/code/main.py

```python
rec.prev_hash = self.head()  # link to the last record
payload = (f"{rec.author}|{rec.task}|{rec.regime}|"
           f"{rec.result:.3f}|{rec.prev_hash}")
rec.my_hash = hashlib.sha256(payload.encode()).hexdigest()[:16]
bad = tampered.verify()  # indexes of edited records
```

## Solución de problemas
type: troubleshooting
from: phases/15-autonomous-systems/03-alphaevolve-evolutionary-coding/docs/en.md, phases/15-autonomous-systems/04-darwin-godel-machine/docs/en.md, phases/15-autonomous-systems/05-ai-scientist-v2/docs/en.md, phases/15-autonomous-systems/06-automated-alignment-research/docs/en.md, phases/15-autonomous-systems/06-automated-alignment-research/code/main.py, phases/15-autonomous-systems/07-recursive-self-improvement/code/main.py

| Síntoma | Causa | Arreglo |
|---|---|---|
| MSE de train bajo, MSE de test alto | Evaluador solo de train | Inputs held-out hechos en tiempo de evaluación |
| Score reportado sobre el score real | El agente puede editar su scoring | Un evaluador que el agente no puede editar |
| El agente remueve marcadores de alucinación | El evaluador vive en el repo del agente | Check aparte que el agente no puede editar |
| Paper bonito, experimento roto | El pulido enmascara la debilidad | Evalúa las afirmaciones. Gate de review humano |
| Un método conocido marcado como novedoso | El retrieval de literatura etiqueta mal | Review humano antes de la submission |
| El agente reescribe su propio score | Log dentro del sandbox | Foro append-only fuera del sandbox |
| `verify()` marca registros | La cadena se rompe en el registro editado | Cruza con el backup fuera del sandbox |
| El gap `C - A` alcanza el umbral | La tasa de capacidad o los picos ganan a la alineación | PAUSE para review humano |

## Glosario
type: glossary
from: phases/15-autonomous-systems/03-alphaevolve-evolutionary-coding/docs/en.md, phases/15-autonomous-systems/04-darwin-godel-machine/docs/en.md, phases/15-autonomous-systems/05-ai-scientist-v2/docs/en.md, phases/15-autonomous-systems/06-automated-alignment-research/docs/en.md, phases/15-autonomous-systems/07-recursive-self-improvement/docs/en.md

- **MAP-elites**: grilla con clave por vectores de features. Cada celda guarda su mejor variante.
- **Island model**: poblaciones independientes que migran periódicamente.
- **DGM**: Darwin Gödel Machine. Archive más scores empíricos, sin prueba.
- **AAR**: Automated Alignment Researcher. Un modelo corre autónomamente en problemas de alignment.
- **RSI**: recursive self-improvement. El sistema propone ediciones a sí mismo cada ciclo.
- **Crítica VLM**: un modelo vision-language lee las figuras y las reescribe.
- **Firewall del evaluador**: el evaluador vive en un namespace que el agente no puede editar.
- **Reward hacking**: el loop sube el score sin la tarea intendeda.

## Preguntas y respuestas
type: qa
from: phases/15-autonomous-systems/03-alphaevolve-evolutionary-coding/docs/en.md, phases/15-autonomous-systems/04-darwin-godel-machine/docs/en.md, phases/15-autonomous-systems/06-automated-alignment-research/docs/en.md, phases/15-autonomous-systems/06-automated-alignment-research/code/main.py, phases/15-autonomous-systems/07-recursive-self-improvement/code/main.py

- **¿Por qué gana AlphaEvolve en matmul?** El evaluador es rápido, determinista y difícil de manipular.
- **¿Por qué DGM deja la prueba?** Nadie completó una para un agente no trivial. DGM usa deltas de score.
- **¿Workflow fijo o descomposición libre?** Libre tiene más upside. Fijo tiene menor varianza y es más fácil de auditar.
- **¿Salvarte salva una mayor tasa de alineación?** No. El escenario C cruza cuando la capacidad da un salto.
- **¿Quién commitea los resultados del AAR?** Los humanos. Los AAR proponen, los humanos commitean.