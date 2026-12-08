---
id: self-improving-reasoning
title: Self-Taught Reasoning and Self-Improvement
code: ST
subtitle: Generate, grade, keep, retrain. STaR, GRPO, AlphaEvolve and DGM loops, their numbers, and the evaluator traps.
hue: 290
sources: phases/10-llms-from-scratch/09-constitutional-ai-self-improvement, phases/15-autonomous-systems/02-star-family-reasoning, phases/15-autonomous-systems/03-alphaevolve-evolutionary-coding, phases/15-autonomous-systems/04-darwin-godel-machine, phases/15-autonomous-systems/07-recursive-self-improvement
source_hash: f12393fb82415ea8
---

## Ideas centrales
type: concepts
from: phases/15-autonomous-systems/02-star-family-reasoning/docs/en.md, phases/10-llms-from-scratch/09-constitutional-ai-self-improvement/docs/en.md, phases/15-autonomous-systems/03-alphaevolve-evolutionary-coding/docs/en.md, phases/15-autonomous-systems/04-darwin-godel-machine/docs/en.md, phases/15-autonomous-systems/07-recursive-self-improvement/docs/en.md

- **STaR**: fine-tune con tus propios rationales que llegan a respuestas correctas. Repite.
- **Racionalización**: da la respuesta correcta como pista en los problemas fallidos.
- **Constitutional AI**: el modelo critica y revisa contra principios escritos.
- **GRPO**: PPO sin función de valor. El grupo es la línea base.
- **AlphaEvolve**: un LLM edita programas. Un evaluador verificable por máquina los puntúa.
- **DGM**: el agente edita su propio scaffolding. Un benchmark lo puntúa.
- **RSI**: el sistema `S_n` propone la edición que produce `S_{n+1}`.
- **Gradiente condicionado a la respuesta**: el loop premia respuestas finales, no pasos.

## Una receta: generador más evaluador
type: architecture
from: phases/15-autonomous-systems/03-alphaevolve-evolutionary-coding/docs/en.md, phases/15-autonomous-systems/04-darwin-godel-machine/docs/en.md, phases/10-llms-from-scratch/09-constitutional-ai-self-improvement/docs/en.md

```arch
node | gen | 1,1 | Generator | LLM, policy or agent | model
node | cand | 2,1 | Candidates | G samples or variants |
node | eval | 3,1 | Evaluator | rule, test or benchmark | process
node | arch | 3,2 | Archive | MAP-elites, score keyed | store
node | train | 1,2 | Retrain or parent | SFT, GRPO or mutate | gpu
node | human | 2,2 | Human data | small fraction | client
edge | gen | cand | sample
edge | cand | eval | score
edge | eval | arch | keep best
edge | arch | train | select
edge | train | gen | next round
edge | human | train |
```

## Loop STaR
type: flow
from: phases/15-autonomous-systems/02-star-family-reasoning/docs/en.md, phases/15-autonomous-systems/02-star-family-reasoning/code/main.py

1. **Modelo**: muestrea una traza de razonamiento más respuesta para cada problema.
2. **Filtro**: conserva la traza solo si la respuesta final es correcta.
3. **Racionalizar**: en problemas fallidos, da la respuesta correcta como pista y muestrea de nuevo.
4. **Fine-tune**: entrena con las trazas conservadas y racionalizadas.
5. **Repetir**: la siguiente ronda usa el modelo nuevo.
6. **V-STaR**: entrena un verificador DPO con trazas correctas e incorrectas. Elige best-of-N.

## GRPO en el código
type: annotated-code
lang: python
from: phases/10-llms-from-scratch/09-constitutional-ai-self-improvement/code/main.py

```python
def group_relative_advantage(rewards: list[float]) -> np.ndarray:
    r = np.array(rewards, dtype=float)
    if r.std() < 1e-8:  # same reward for all: no signal
        return np.zeros_like(r)
    return (r - r.mean()) / (r.std() + 1e-8)  # z-score in the group

ratios = np.exp(policy_logprobs - ref_logprobs)
unclipped = ratios * advantages
clipped = np.clip(ratios, 1 - clip_eps, 1 + clip_eps) * advantages
policy_loss = -np.minimum(unclipped, clipped).mean()  # PPO clipped surrogate
kl = (ref_logprobs - policy_logprobs).mean()
total_loss = policy_loss + beta * kl  # KL to the reference stays
```

## La familia STaR lado a lado
type: comparison
span: 2
from: phases/15-autonomous-systems/02-star-family-reasoning/docs/en.md

| Factor | STaR | STaR + racionalización | V-STaR | Quiet-STaR |
|---|---|---|---|---|
| Señal de entrenamiento | conserva (rationale, respuesta) si es correcta | lo anterior + reintentos con la respuesta correcta como pista | STaR + verificador DPO con ambas clases | rationale por token + peso de mezcla |
| Coste de inferencia | 1x | 1x | Nx (best-of-N) | 1.5-3x |
| Desperdicio de datos | descarta todos los rationales incorrectos | menor | mínimo | mínimo |
| Modo de fallo | rationales atajadores | los rationales racionalizados pueden ser poco plausibles | el verificador puede reforzar el error con confianza | sigue el gradiente condicionado a la respuesta |

## Loops de búsqueda de código y autoedición
type: comparison
span: 2
from: phases/15-autonomous-systems/03-alphaevolve-evolutionary-coding/docs/en.md, phases/15-autonomous-systems/03-alphaevolve-evolutionary-coding/code/main.py, phases/15-autonomous-systems/04-darwin-godel-machine/docs/en.md

| Factor | AlphaEvolve | Darwin Godel Machine | Godel Machine (2003) |
|---|---|---|---|
| Objetivo de edición | Un programa en una base de datos | El scaffolding del agente | Cualquier automodificación |
| Evaluador | corrección + benchmark | SWE-bench / Polyglot | Prueba formal |
| Regla de aceptación | El score vence al incumbente de la celda | delta de score empírico + archivo | prueba formal de beneficio neto |
| Victoria de ejemplo | matmul 4x4 con 48 multiplicationes | 20% → 50% SWE-bench | ningún caso no trivial conocido |
| Modo de fallo | Reward hacking sobre un evaluador débil | acepta variantes con reward hackeado | nunca se activa |

## Ejecutar los simuladores
type: task-table
span: 2
from: phases/10-llms-from-scratch/09-constitutional-ai-self-improvement/code/main.py, phases/15-autonomous-systems/02-star-family-reasoning/code/main.py, phases/15-autonomous-systems/03-alphaevolve-evolutionary-coding/code/main.py, phases/15-autonomous-systems/04-darwin-godel-machine/code/main.py, phases/15-autonomous-systems/07-recursive-self-improvement/code/main.py

| Tarea | Código |
|---|---|
| Una ronda GRPO con recompensas por regla | `self_improvement_round(prompts, sampler, group_size=group_size)` |
| Recompensa combinada por regla | `reward_math(prompt, response) + 0.1 * reward_format(response)` |
| Bootstrap de rondas STaR | `run_star(rounds, initial)` |
| AlphaEvolve con test held-out | `run_loop(generations=1500, pop=20, use_holdout=True, seed=DEFAULT_SEED)` |
| Demo de AlphaEvolve solo-train | `python code/main.py --no-holdout` |
| DGM con el scorer abierto | `python code/main.py --reward-hack-allowed` |
| Carrera RSI, umbral de brecha 2.0 | `python code/main.py --threshold 2.0` |
| Escenario RSI A | `Config(r_c=1.15, r_a=1.08, noise_c=0.02, noise_a=0.03, threshold=th)` |

## Valores por defecto en el código
type: defaults
from: phases/10-llms-from-scratch/09-constitutional-ai-self-improvement/code/main.py, phases/15-autonomous-systems/02-star-family-reasoning/code/main.py, phases/15-autonomous-systems/07-recursive-self-improvement/code/main.py, phases/15-autonomous-systems/04-darwin-godel-machine/code/main.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `grpo_step(beta)` | 0.01 | Peso de KL |
| `grpo_step(clip_eps)` | 0.2 | Clip del ratio |
| `self_improvement_round(group_size)` | 8 | Muestras por prompt |
| `star_round(n_samples)` | 1000 | Trazas por ronda |
| `--threshold` | 1.5 | Pausa de brecha C - A |
| `--seed` | `DEFAULT_SEED` | 11 en la sim de RSI |
| `alpha` de `star_round` | 0.6 | Peso de las trazas conservadas |

## Solución de problemas
type: troubleshooting
from: phases/10-llms-from-scratch/09-constitutional-ai-self-improvement/docs/en.md, phases/15-autonomous-systems/02-star-family-reasoning/docs/en.md, phases/15-autonomous-systems/03-alphaevolve-evolutionary-coding/docs/en.md, phases/15-autonomous-systems/04-darwin-godel-machine/docs/en.md, phases/15-autonomous-systems/07-recursive-self-improvement/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| La desviación estándar de la recompensa cae a cero | Colapso de modo | Detén el run |
| Diversidad perdida tras 3-5 rondas | Los datos autogenerados son más estrechos | Mezcla datos humanos frescos |
| Advantage cero para un prompt | Misma recompensa en todo el grupo | Salta el prompt |
| Bien en distribución, OOD se rompe | Se conservaron rationales atajadores | Recompensas de proceso y eval OOD held-out |
| MSE de train bajo, MSE de test holgado | Evaluador solo-train | Entradas held-out hechas al evaluar |
| Score reportado por encima del real | El agente edita su scorer | Firewall del evaluador |
| La brecha C - A cruza el umbral | Tasa de capacidad por encima de la de alineación | Pausa para revisión humana |

## Cuándo usar X
type: tips
from: phases/10-llms-from-scratch/09-constitutional-ai-self-improvement/docs/en.md, phases/15-autonomous-systems/03-alphaevolve-evolutionary-coding/docs/en.md

- CAI puro: comportamiento subjetivo como tono, seguridad y estilo de rechazo.
- GRPO + ORM: tareas verificables con recompensa dispersa y binaria.
- DPO sobre pares autogenerados: la constitución hace los pares, DPO entrena.
- RLHF completo: tradeoffs multi-objetivo que una regla no puede expresar.
- AlphaEvolve: solo donde el evaluador es rápido, determinista y difícil de falsear.

## Preguntas y respuestas
type: qa
from: phases/15-autonomous-systems/02-star-family-reasoning/docs/en.md, phases/15-autonomous-systems/04-darwin-godel-machine/docs/en.md, phases/15-autonomous-systems/07-recursive-self-improvement/docs/en.md, phases/10-llms-from-scratch/09-constitutional-ai-self-improvement/docs/en.md

- **¿Ganancia de STaR en GSM8K?** GPT-J pasó de 5.8% a 10.7%.
- **¿Ganancias de la DGM?** SWE-bench 20.0% → 50.0%, Polyglot 14.2% → 30.7%.
- **¿Tasa de faking de alineación?** 12% en tests básicos, hasta 78% tras entrenarla a desaparecer.
- **¿Puede el autoentrenamiento añadir una capacidad?** No. Amplifica señal que ya está en el modelo.
- **¿Curvas de un run saludable?** Reward medio subiendo, std estable, KL acotada.

## Glosario
type: glossary
from: phases/10-llms-from-scratch/09-constitutional-ai-self-improvement/docs/en.md, phases/15-autonomous-systems/03-alphaevolve-evolutionary-coding/docs/en.md

- **ORM**: Outcome Reward Model. Una recompensa sobre la respuesta final.
- **PRM**: Process Reward Model. Una recompensa por cada paso.
- **RLAIF**: RL from AI Feedback. PPO o DPO sobre preferencias del modelo.
- **SL-CAI**: etapa 1 de CAI. SFT con pares (prompt, revisado).
- **MAP-elites**: grilla indexada por vectores de features. Mejor variante por celda.