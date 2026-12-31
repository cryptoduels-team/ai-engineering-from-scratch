---
id: self-improving-reasoning
title: Self-Taught Reasoning and Self-Improvement
code: ST
subtitle: Genera, evalúa, selecciona y vuelve a entrenar. Resultados de STaR, GRPO, AlphaEvolve y DGM y errores de evaluación.
hue: 290
sources: phases/10-llms-from-scratch/09-constitutional-ai-self-improvement, phases/15-autonomous-systems/02-star-family-reasoning, phases/15-autonomous-systems/03-alphaevolve-evolutionary-coding, phases/15-autonomous-systems/04-darwin-godel-machine, phases/15-autonomous-systems/07-recursive-self-improvement
source_hash: f12393fb82415ea8
---

## Ideas centrales
type: concepts
from: phases/15-autonomous-systems/02-star-family-reasoning/docs/en.md, phases/10-llms-from-scratch/09-constitutional-ai-self-improvement/docs/en.md, phases/15-autonomous-systems/03-alphaevolve-evolutionary-coding/docs/en.md, phases/15-autonomous-systems/04-darwin-godel-machine/docs/en.md, phases/15-autonomous-systems/07-recursive-self-improvement/docs/en.md

- **STaR**: ajuste fino con tus propios razonamientos que llegan a respuestas correctas. Repite.
- **Racionalización**: da la respuesta correcta como pista en los problemas fallidos.
- **Constitutional AI**: el modelo critica y revisa contra principios escritos.
- **GRPO**: PPO sin función de valor. El grupo es la línea base.
- **AlphaEvolve**: un LLM edita programas. Un evaluador verificable por máquina los puntúa.
- **DGM**: el agente modifica su propia estructura y una prueba de referencia lo evalúa.
- **RSI**: el sistema `S_n` propone la edición que produce `S_{n+1}`.
- **Gradiente condicionado a la respuesta**: el bucle premia respuestas finales, no pasos.

## Una receta: generador más evaluador
type: architecture
from: phases/15-autonomous-systems/03-alphaevolve-evolutionary-coding/docs/en.md, phases/15-autonomous-systems/04-darwin-godel-machine/docs/en.md, phases/10-llms-from-scratch/09-constitutional-ai-self-improvement/docs/en.md

```arch
node | gen | 1,1 | Generador | LLM, política o agente | model
node | cand | 2,1 | Candidatos | G muestras o variantes |
node | eval | 3,1 | Evaluador | regla, prueba o benchmark | process
node | arch | 3,2 | Archivo | MAP-elites, indexado por puntuación | store
node | train | 1,2 | Reentrenar o padre | SFT, GRPO o mutación | gpu
node | human | 2,2 | Datos humanos | fracción pequeña | client
edge | gen | cand | muestreo
edge | cand | eval | puntuación
edge | eval | arch | conservar los mejores
edge | arch | train | selección
edge | train | gen | siguiente ronda
edge | human | train |
```

## Bucle STaR
type: flow
from: phases/15-autonomous-systems/02-star-family-reasoning/docs/en.md, phases/15-autonomous-systems/02-star-family-reasoning/code/main.py

1. **Modelo**: muestrea una traza de razonamiento más respuesta para cada problema.
2. **Filtro**: conserva la traza solo si la respuesta final es correcta.
3. **Racionalizar**: en problemas fallidos, da la respuesta correcta como pista y muestrea de nuevo.
4. **Ajuste fino**: entrena con las trazas conservadas y racionalizadas.
5. **Repetir**: la siguiente ronda usa el modelo nuevo.
6. **V-STaR**: entrena un verificador DPO con trazas correctas e incorrectas. Elige best-of-N.

## GRPO en el código
type: annotated-code
lang: python
from: phases/10-llms-from-scratch/09-constitutional-ai-self-improvement/code/main.py

```python
def group_relative_advantage(rewards: list[float]) -> np.ndarray:
    r = np.array(rewards, dtype=float)
    if r.std() < 1e-8:  # si todos reciben lo mismo, no hay señal
        return np.zeros_like(r)
    return (r - r.mean()) / (r.std() + 1e-8)  # puntuación z dentro del grupo

ratios = np.exp(policy_logprobs - ref_logprobs)
unclipped = ratios * advantages
clipped = np.clip(ratios, 1 - clip_eps, 1 + clip_eps) * advantages
policy_loss = -np.minimum(unclipped, clipped).mean()  # objetivo sustituto recortado de PPO
kl = (ref_logprobs - policy_logprobs).mean()
total_loss = policy_loss + beta * kl  # se mantiene KL respecto a la referencia
```

## La familia STaR lado a lado
type: comparison
span: 2
from: phases/15-autonomous-systems/02-star-family-reasoning/docs/en.md

| Factor | STaR | STaR + racionalización | V-STaR | Quiet-STaR |
|---|---|---|---|---|
| Señal de entrenamiento | conserva (traza de razonamiento, respuesta) si es correcta | lo anterior + reintentos con la respuesta correcta como pista | STaR + verificador DPO con ambas clases | traza de razonamiento por token + peso de mezcla |
| Coste de inferencia | 1x | 1x | Nx (best-of-N) | 1.5-3x |
| Desperdicio de datos | descarta todas las trazas incorrectas | menor | mínimo | mínimo |
| Modo de fallo | trazas atajadoras | las trazas racionalizadas pueden ser poco plausibles | el verificador puede reforzar el error con confianza | sigue el gradiente condicionado a la respuesta |

## Bucles de búsqueda de código y autoedición
type: comparison
span: 2
from: phases/15-autonomous-systems/03-alphaevolve-evolutionary-coding/docs/en.md, phases/15-autonomous-systems/03-alphaevolve-evolutionary-coding/code/main.py, phases/15-autonomous-systems/04-darwin-godel-machine/docs/en.md

| Factor | AlphaEvolve | Darwin Godel Machine | Godel Machine (2003) |
|---|---|---|---|
| Objetivo de edición | Un programa en una base de datos | El andamiaje del agente | Cualquier automodificación |
| Evaluador | Corrección y prueba de referencia | SWE-bench / Polyglot | Prueba formal |
| Regla de aceptación | La puntuación vence al titular de la celda | delta de puntuación empírico + archivo | prueba formal de beneficio neto |
| Victoria de ejemplo | matmul 4x4 con 48 multiplicaciones | 20% → 50% SWE-bench | ningún caso no trivial conocido |
| Modo de fallo | Manipulación de la recompensa sobre un evaluador débil | acepta variantes con recompensa hackeada | nunca se activa |

## Ejecutar los simuladores
type: task-table
span: 2
from: phases/10-llms-from-scratch/09-constitutional-ai-self-improvement/code/main.py, phases/15-autonomous-systems/02-star-family-reasoning/code/main.py, phases/15-autonomous-systems/03-alphaevolve-evolutionary-coding/code/main.py, phases/15-autonomous-systems/04-darwin-godel-machine/code/main.py, phases/15-autonomous-systems/07-recursive-self-improvement/code/main.py

| Tarea | Código |
|---|---|
| Una ronda GRPO con recompensas por regla | `self_improvement_round(prompts, sampler, group_size=group_size)` |
| Recompensa combinada por regla | `reward_math(prompt, response) + 0.1 * reward_format(response)` |
| Bootstrap de rondas STaR | `run_star(rounds, initial)` |
| AlphaEvolve con prueba retenida | `run_loop(generations=1500, pop=20, use_holdout=True, seed=DEFAULT_SEED)` |
| Demo de AlphaEvolve solo-train | `python code/main.py --no-holdout` |
| DGM con el evaluador abierto | `python code/main.py --reward-hack-allowed` |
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
| La desviación estándar de la recompensa cae a cero | Colapso de modo | Detén la corrida |
| Diversidad perdida tras 3-5 rondas | Los datos autogenerados son más estrechos | Mezcla datos humanos frescos |
| Ventaja cero para un prompt | Misma recompensa en todo el grupo | Salta el prompt |
| Bien en distribución, OOD se rompe | Se conservaron razonamientos atajadores | Recompensas de proceso y evaluación OOD retenida |
| MSE de entrenamiento bajo, MSE de prueba holgado | Evaluador solo de entrenamiento | Entradas retenidas hechas al evaluar |
| Puntuación reportada por encima del valor real | El agente edita su evaluador | Cortafuegos del evaluador |
| La brecha C - A cruza el umbral | Tasa de capacidad por encima de la de alineación | Pausa para revisión humana |

## Cuándo usar cada método
type: tips
from: phases/10-llms-from-scratch/09-constitutional-ai-self-improvement/docs/en.md, phases/15-autonomous-systems/03-alphaevolve-evolutionary-coding/docs/en.md

- CAI puro: comportamiento subjetivo como tono, seguridad y estilo de rechazo.
- GRPO + ORM: tareas verificables con recompensa dispersa y binaria.
- DPO sobre pares autogenerados: la constitución hace los pares, DPO entrena.
- RLHF completo: compensaciones entre varios objetivos que una regla no puede expresar.
- AlphaEvolve: solo donde el evaluador es rápido, determinista y difícil de falsear.

## Preguntas y respuestas
type: qa
from: phases/15-autonomous-systems/02-star-family-reasoning/docs/en.md, phases/15-autonomous-systems/04-darwin-godel-machine/docs/en.md, phases/15-autonomous-systems/07-recursive-self-improvement/docs/en.md, phases/10-llms-from-scratch/09-constitutional-ai-self-improvement/docs/en.md

- **¿Ganancia de STaR en GSM8K?** GPT-J pasó de 5.8% a 10.7%.
- **¿Ganancias de la DGM?** SWE-bench 20.0% → 50.0%, Polyglot 14.2% → 30.7%.
- **¿Tasa de falsa alineación?** 12% en pruebas básicas, hasta 78% tras entrenarla a desaparecer.
- **¿Puede el autoentrenamiento añadir una capacidad?** No. Amplifica señal que ya está en el modelo.
- **¿Curvas de una corrida saludable?** Recompensa media subiendo, desviación estable, KL acotada.

## Glosario
type: glossary
from: phases/10-llms-from-scratch/09-constitutional-ai-self-improvement/docs/en.md, phases/15-autonomous-systems/03-alphaevolve-evolutionary-coding/docs/en.md

- **ORM**: Outcome Reward Model. Una recompensa sobre la respuesta final.
- **PRM**: Process Reward Model. Una recompensa por cada paso.
- **RLAIF**: RL from AI Feedback. PPO o DPO sobre preferencias del modelo.
- **SL-CAI**: etapa 1 de CAI. SFT con pares (prompt, revisado).
- **MAP-elites**: rejilla indexada por vectores de características. Mejor variante por celda.