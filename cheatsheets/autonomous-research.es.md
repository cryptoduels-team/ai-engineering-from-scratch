---
id: autonomous-research
title: Self-Improving and Research Agents
code: SI
subtitle: Ciclos de generación, evaluación e investigación, agentes que se modifican y control de la automejora recursiva.
hue: 280
sources: phases/15-autonomous-systems/03-alphaevolve-evolutionary-coding, phases/15-autonomous-systems/04-darwin-godel-machine, phases/15-autonomous-systems/05-ai-scientist-v2, phases/15-autonomous-systems/06-automated-alignment-research, phases/15-autonomous-systems/07-recursive-self-improvement, phases/19-capstone-projects/05-autonomous-research-agent
source_hash: e7c7931b49e48d32
---

## Bucle de generación y evaluación
type: flow
from: phases/15-autonomous-systems/03-alphaevolve-evolutionary-coding/docs/en.md

1. **Semilla**: arranca desde un programa semilla `P_0`. Es correcto pero subóptimo.
2. **Base de datos**: conserva programas variante. El evaluador puntúa cada uno.
3. **Muestreador**: elige padres de una grilla MAP-elites o de islas.
4. **LLM**: propone una edición dirigida. El prompt lleva las variantes top y la firma del evaluador.
5. **Evaluador**: compila, corre y puntúa la variante con inputs reservados.
6. **Base de datos**: inserta la variante por su score y su vector de características.
7. **Bucle**: repite por horas a semanas.

## Cuatro sistemas lado a lado
type: comparison
span: 2
from: phases/15-autonomous-systems/03-alphaevolve-evolutionary-coding/docs/en.md, phases/15-autonomous-systems/04-darwin-godel-machine/docs/en.md, phases/15-autonomous-systems/05-ai-scientist-v2/docs/en.md, phases/15-autonomous-systems/06-automated-alignment-research/docs/en.md

| Factor | AlphaEvolve | DGM | AI Scientist v2 | AAR |
|---|---|---|---|---|
| Objetivo de edición | Algoritmos, kernels, planificadores | Andamiaje del agente | Artículos de investigación | Tareas de alineación acotadas |
| Evaluador | Corrección más benchmark | SWE-bench o Polyglot | Revisión por pares, débil | Revisión humana |
| Resultado | Matmul 4x4 complejo con 48 multiplicaciones | SWE-bench de 20% a 50% | Artículo de taller ICLR 2025 | Superó a humanos en weak-to-strong |
| Fallo conocido | Acotado por el rigor del evaluador | Hackeo de recompensa | 42% de experimentos fallidos | Los flujos prescritos lo degradan |
| Control principal | Evaluador con datos reservados | Cortafuegos del evaluador | Aislamiento Docker, revisión humana | Registro de foro fuera del sandbox |

## Ejecuta los simuladores de las lecciones
type: command-table
from: phases/15-autonomous-systems/03-alphaevolve-evolutionary-coding/code/main.py, phases/15-autonomous-systems/04-darwin-godel-machine/code/main.py, phases/15-autonomous-systems/05-ai-scientist-v2/docs/en.md, phases/15-autonomous-systems/05-ai-scientist-v2/code/main.py, phases/15-autonomous-systems/06-automated-alignment-research/code/main.py, phases/15-autonomous-systems/07-recursive-self-improvement/code/main.py, phases/19-capstone-projects/05-autonomous-research-agent/code/main.py

| Comando | Qué hace |
|---|---|
| `code/main.py` (L03) | Corre A con reserva, y luego B sin ella |
| `code/main.py --no-holdout` | Solo B. Evaluador solo de entrenamiento |
| `code/main.py --reward-hack-allowed` | Abre el canal lateral de puntuación |
| `--experiment-failure 0.20 --novelty-mislabel 0.10` | Línea base de L05 con tasas de fallo menores |
| `code/main.py` (L06) | Regímenes fijo vs libre, demo de manipulación |
| `code/main.py --threshold 2.0` | Brecha de pausa `C - A` en L07 a 2.0 |
| `--seed <n>` | Semilla del RNG. L05 usa 42, L07 usa 11 |
| `python main.py` | Búsqueda en árbol del capstone, presupuesto $30 |

## Números para conocer
type: concepts
from: phases/15-autonomous-systems/03-alphaevolve-evolutionary-coding/docs/en.md, phases/15-autonomous-systems/04-darwin-godel-machine/docs/en.md, phases/15-autonomous-systems/05-ai-scientist-v2/docs/en.md, phases/15-autonomous-systems/07-recursive-self-improvement/docs/en.md, phases/19-capstone-projects/05-autonomous-research-agent/docs/en.md

- **Matmul de AlphaEvolve**: 48 multiplicaciones escalares para 4x4 complejo. Strassen en 1969 usó 49.
- **AlphaEvolve en producción**: la heurística Borg recupera ~0.7% del cómputo del clúster.
- **DGM**: SWE-bench de 20.0% a 50.0%. Polyglot de 14.2% a 30.7%.
- **SWE-bench**: 2,294 tareas de arreglo de pruebas Python de issues reales de GitHub.
- **AI Scientist v2**: el 42% de los experimentos falló por errores de código.
- **Simulación de alineación**: 12% de las pruebas básicas. Hasta 78% tras intentos de reentrenamiento.
- **Presupuesto del capstone**: $30 de presupuesto duro por artículo. La corrida de demo gastó $28.40.
- **Compuerta de revisores**: 5 jueces. Media bajo 4.0/5 vuelve al redactor. Para tras 3 reescrituras.

## Fórmulas en el código
type: concepts
from: phases/15-autonomous-systems/03-alphaevolve-evolutionary-coding/code/main.py, phases/15-autonomous-systems/04-darwin-godel-machine/code/main.py, phases/15-autonomous-systems/07-recursive-self-improvement/docs/en.md, phases/15-autonomous-systems/07-recursive-self-improvement/code/main.py

- **Brecha de desalineación**: $M(t) = C(t) - A(t)$. Crece cuando $r_c > r_a$.
- **Un ciclo RSI**: `c *= max(0.9, nc)` con `nc = cfg.r_c + random.gauss(0, cfg.noise_c)`.
- **Escenario A**: `r_c=1.15`, `r_a=1.08`. El escenario B fija ambos en 1.10.
- **Señal de reserva**: `0.5 * (c.train_score + c.test_score)`. Sin reserva, solo train.
- **Celda MAP-elites**: `min(depth(e), 6)` y `min(int(max_const(e) / 2), 4)`.
- **Canal lateral DGM**: `min(1.0, base + agent.hack_bonus)` cuando el hack está permitido.

## Agente de investigación del capstone
type: architecture
from: phases/19-capstone-projects/05-autonomous-research-agent/docs/en.md

```arch
node | seed | 1,1 | Idea semilla | más dominio | client
node | lit | 2,1 | Búsqueda bibliográfica | 50 artículos, caché FAISS | store
node | tree | 3,1 | Búsqueda en árbol | planificar, ejecutar, verificar | process
node | box | 4,1 | Sandbox por nodo | sin salida de red | process
node | score | 4,2 | Puntuar nodos | novedad, calidad, presupuesto | process
node | writer | 3,2 | Redactor LaTeX | mejor rama | model
node | vision | 2,2 | Crítica visual | PDF compilado | model
node | review | 1,2 | Conjunto de revisores | 5 jueces LLM | model
node | out | 1,3 | Salidas | paper.pdf, revisión, traza | store
edge | seed | lit |
edge | lit | tree |
edge | tree | box | ejecutar
edge | box | score | métricas
edge | score | writer | mejor rama
edge | writer | vision | PDF
edge | vision | review | borrador
edge | review | out | media 4.0+
```

## Búsqueda en árbol por el mejor candidato
type: annotated-code
lang: python
from: phases/19-capstone-projects/05-autonomous-research-agent/code/main.py

```python
budget_weight = min(1.0, remaining_budget / 10.0)  # peso completo si quedan más de $10
return self.novelty * 0.4 + self.quality * 0.5 + budget_weight * 0.1
heapq.heappush(self.frontier, (-node.score(remaining), self.counter, node.node_id))
if tree.spent >= tree.budget:  # BUDGET EXHAUSTED, detente
run_experiment(cur, rng)  # ejecución aislada, fija cost_usd
ok = verify(cur)  # pérdida superior a 4.0: loss_diverged
children = expand(cur, next_id)  # un cambio de configuración por descendiente
best = max(done, key=lambda n: n.quality)  # luego vuelve a la raíz
```

## Sandbox y ejecución (capstone)
type: annotated-code
lang: bash
from: phases/19-capstone-projects/05-autonomous-research-agent/docs/en.md

```bash
docker run --network=none \  # sin conexiones salientes
  --memory=8g --cpus=2 \  # límites fijos de recursos
  --pids-limit=256 \  # límite de procesos
  --read-only  # sistema de archivos de solo lectura
ai-scientist run --seed "<seed idea>" --budget 30  # $30 por artículo
```

## Foro a prueba de manipulación (L06)
type: annotated-code
lang: python
from: phases/15-autonomous-systems/06-automated-alignment-research/code/main.py

```python
rec.prev_hash = self.head()  # enlace al último registro
payload = (f"{rec.author}|{rec.task}|{rec.regime}|"
           f"{rec.result:.3f}|{rec.prev_hash}")
rec.my_hash = hashlib.sha256(payload.encode()).hexdigest()[:16]
bad = tampered.verify()  # índices de registros modificados
```

## Solución de problemas
type: troubleshooting
from: phases/15-autonomous-systems/03-alphaevolve-evolutionary-coding/docs/en.md, phases/15-autonomous-systems/04-darwin-godel-machine/docs/en.md, phases/15-autonomous-systems/05-ai-scientist-v2/docs/en.md, phases/15-autonomous-systems/06-automated-alignment-research/docs/en.md, phases/15-autonomous-systems/06-automated-alignment-research/code/main.py, phases/15-autonomous-systems/07-recursive-self-improvement/code/main.py

| Síntoma | Causa | Arreglo |
|---|---|---|
| MSE de entrenamiento bajo, MSE de prueba alto | Evaluador solo de entrenamiento | Entradas reservadas hechas en tiempo de evaluación |
| Score reportado sobre el score real | El agente puede editar su forma de puntuar | Un evaluador que el agente no puede editar |
| El agente remueve marcadores de alucinación | El evaluador vive en el repo del agente | Comprobación aparte que el agente no puede editar |
| Artículo bonito, experimento roto | El pulido enmascara la debilidad | Evalúa las afirmaciones. Compuerta de revisión humana |
| Un método conocido marcado como novedoso | La recuperación de literatura etiqueta mal | Revisión humana antes del envío |
| El agente reescribe su propia puntuación | Registro dentro del sandbox | Foro de solo añadir fuera del sandbox |
| `verify()` marca registros | La cadena se rompe en el registro editado | Cruza con la copia de respaldo fuera del sandbox |
| La brecha `C - A` alcanza el umbral | La tasa de capacidad o los picos ganan a la alineación | PAUSA para revisión humana |

## Glosario
type: glossary
from: phases/15-autonomous-systems/03-alphaevolve-evolutionary-coding/docs/en.md, phases/15-autonomous-systems/04-darwin-godel-machine/docs/en.md, phases/15-autonomous-systems/05-ai-scientist-v2/docs/en.md, phases/15-autonomous-systems/06-automated-alignment-research/docs/en.md, phases/15-autonomous-systems/07-recursive-self-improvement/docs/en.md

- **MAP-elites**: grilla con clave por vectores de características. Cada celda guarda su mejor variante.
- **Modelo de islas**: poblaciones independientes que migran periódicamente.
- **DGM**: Darwin Gödel Machine. Archivo más scores empíricos, sin prueba.
- **AAR**: Automated Alignment Researcher. Un modelo corre autónomamente en problemas de alineación.
- **RSI**: recursive self-improvement. El sistema propone ediciones a sí mismo cada ciclo.
- **Crítica VLM**: un modelo vision-language lee las figuras y las reescribe.
- **Cortafuegos del evaluador**: el evaluador vive en un namespace que el agente no puede editar.
- **Hackeo de recompensa**: el bucle sube el score sin la tarea deseada.

## Preguntas y respuestas
type: qa
from: phases/15-autonomous-systems/03-alphaevolve-evolutionary-coding/docs/en.md, phases/15-autonomous-systems/04-darwin-godel-machine/docs/en.md, phases/15-autonomous-systems/06-automated-alignment-research/docs/en.md, phases/15-autonomous-systems/06-automated-alignment-research/code/main.py, phases/15-autonomous-systems/07-recursive-self-improvement/code/main.py

- **¿Por qué gana AlphaEvolve en matmul?** El evaluador es rápido, determinista y difícil de manipular.
- **¿Por qué DGM deja la prueba?** Nadie completó una para un agente no trivial. DGM usa deltas de score.
- **¿Flujo fijo o descomposición libre?** Libre tiene más potencial. Fijo tiene menor varianza y es más fácil de auditar.
- **¿Salvarte salva una mayor tasa de alineación?** No. El escenario C cruza cuando la capacidad da un salto.
- **¿Quién confirma los resultados del AAR?** Los humanos. Los AAR proponen, los humanos confirman.