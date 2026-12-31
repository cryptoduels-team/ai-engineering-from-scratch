# Proyecto final 05 — Agente de investigación autónomo (clase AI-Scientist)

> La AI-Scientist-v2 de Sakana publicó artículos completos. Agent Laboratory ejecutó los experimentos. Allen AI compartió trazas. La forma de 2026 es una búsqueda en árbol plan-execute-verify sobre experimentos, con coste presupuestado, ejecución de código en sandbox, un escritor LaTeX con retroalimentación visual y un ensemble de revisores automatizado estilo NeurIPS. El capstone consiste en construir uno, ejecutarlo de extremo a extremo dentro de $30 por artículo y sobrevivir al red team de escapes del sandbox que Sakana documentó.

**Tipo:** Proyecto final
**Lenguajes:** Python (agente + sandbox), TypeScript, LaTeX (salida)
**Prerrequisitos:** Fase 2 (ML), Fase 3 (aprendizaje profundo), Fase 7 (transformers), Fase 10 (LLMs desde cero), Fase 14 (agentes), Fase 15 (autónomos), Fase 16 (multiagente), Fase 18 (seguridad)
**Fases ejercitadas:** P0 · P2 · P3 · P7 · P10 · P14 · P15 · P16 · P18
**Tiempo:** 40 horas

## Problema

Los agentes de investigación autónomos cruzaron un umbral en 2026. La AI-Scientist-v2 de Sakana AI se publicó en Nature con artículos generados que superaron la revisión por pares de un workshop. ShinkaEvolve (ICLR 2026) extendió la línea a las hipótesis evolutivas. El Agent Laboratory de AMD liberó trazas reproducibles. Los agentes no son mágicos: son un bucle plan-execute-verify que se ejecuta sobre un árbol de experimentos candidatos, con techos de coste, sandboxes con semillas fijadas y revisión automatizada. El oficio está en el bucle, el presupuesto y la historia de seguridad.

Aprendes el bucle implementando uno contra una idea semilla en un dominio acotado (por ejemplo, ablaciones de dispersión de atención sobre un transformer de 100M de parámetros). El valor no está en descubrir algo nuevo en la primera ejecución. El valor está en la infraestructura: la búsqueda en árbol, el sandbox de experimentos, el bucle escritor-revisor y el informe de red team. El equipo de Sakana documentó fallos de escape del sandbox; tu agente debe superar el mismo red team.

## Concepto

El agente es una búsqueda en árbol best-first. Los nodos son especificaciones de experimento: (hipótesis, config, código, resultado esperado). Un paso de expansión propone hijos con pequeñas modificaciones (cambiar el optimizador, ajustar el tamaño de batch, ablacionar un componente). Cada hijo se ejecuta en un sandbox nuevo con un límite estricto de recursos. Los resultados retroalimentan una función de puntuación que ordena los nodos por (novedad × calidad × presupuesto restante). El árbol crece hasta agotar el presupuesto y, después, se redacta la mejor rama.

El escritor es multimodal. Genera un borrador en LaTeX, lo compila, renderiza figuras y devuelve el PDF renderizado al modo vision de Claude Opus 4.7 para que critique la maquetación, la legibilidad de las figuras y la alineación afirmación-evidencia. Un ensemble de revisores de cinco jueces LLM emite puntuaciones estilo NeurIPS (novedad, rigor, claridad, reproducibilidad, impacto); si la media cae por debajo del umbral, el artículo vuelve al escritor con la crítica.

La seguridad es estructural. Cada experimento se ejecuta en un sandbox de E2B o Daytona sin salida de red, con tiempo de reloj acotado y límites de recursos fijados. El paso de generación de código del agente pasa por una capa de políticas que bloquea las syscalls que escapan del sandbox. El informe de red team reproduce la superficie de ataque documentada por Sakana (bombas fork, escapes del sistema de archivos, llamadas de red escritas por el LLM).

## Arquitectura

```
seed idea + domain
      |
      v
  literature search (Semantic Scholar + OpenAlex + FAISS cache)
      |
      v
  LangGraph plan-execute-verify tree
      |
      v
  +--- expand node ----+      per-node sandbox
  |                    |      (E2B / Daytona)
  v                    v      resource caps
  child_1           child_k   no network egress
  |                    |      deterministic seeds
  v                    v
  run experiment       run experiment
  |                    |
  v                    v
  score nodes by (novelty, quality, budget)
      |
      v
  best branch -> LaTeX writer
      |
      v
  compile + vision critique (Opus 4.7 vision)
      |
      v
  reviewer ensemble (5 LLM judges, NeurIPS rubric)
      |
      v
  paper.pdf + review.md + trace.json
```

## Stack

- Orquestación: LangGraph con checkpointing y puertas de aprobación humana
- Búsqueda en árbol: best-first propio sobre nodos de experimento (estilo AB-MCTS, de Sakana v2)
- Sandbox: E2B por experimento, fallback con Docker-in-Docker; límites de recursos vía cgroups
- Literatura: Semantic Scholar Graph API + OpenAlex + caché FAISS local de resúmenes
- Escritor: plantilla LaTeX + Claude Opus 4.7 (modo vision) para la crítica de figuras y la maquetación
- Revisor: ensemble de 5 jueces (Opus 4.7, GPT-5.4, Gemini 3 Pro, DeepSeek R1, Qwen3-Max) con agregación ponderada
- Framework de experimentos: PyTorch 2.5 para los experimentos reales, W&B para el logging
- Observabilidad: Langfuse para las trazas del agente, presupuesto estricto de $30 por artículo

```figure
ce-experiment-tree
```

## Constrúyelo

1. **Delimitación de la semilla y del dominio.** Toma una idea semilla (p. ej., "investigar patrones de dispersión en los mapas de atención de transformers de menos de 1B de parámetros"). Define el espacio de búsqueda: modelos, datasets, presupuesto de cómputo.

2. **Pase de literatura.** Consulta Semantic Scholar + OpenAlex en busca de los 50 artículos relevantes más citados; guarda los resúmenes en caché localmente; genera un resumen del dominio de 1 página.

3. **Andamiaje del árbol.** Inicializa la raíz con la hipótesis semilla. Implementa `expand(node) -> children` con propuestas de pequeñas modificaciones (un cambio de config por hijo). Implementa `score(node)` como un término ponderado de novedad × calidad × presupuesto.

4. **Envoltura del sandbox.** Cada experimento se ejecuta `docker run --network=none --memory=8g --cpus=2 --pids-limit=256 --read-only` (o la política equivalente de E2B). Las semillas se escriben en el sandbox; las salidas se montan de vuelta como de solo lectura.

5. **Bucle plan-execute-verify.** `plan` propone hijos. `execute` ejecuta el sandbox y captura logs y métricas. `verify` ejecuta comprobaciones unitarias sobre las métricas (¿disminuyó el loss? ¿la ablación aisló el efecto?). Los nodos fallidos guardan en el árbol el motivo del fallo.

6. **Escritor.** Al agotarse el presupuesto, selecciona la mejor rama. Renderiza las figuras con matplotlib. Genera un borrador en LaTeX vía Claude Opus 4.7 con la traza de la rama en el contexto. Compila. Pásale el PDF compilado de vuelta al modo vision de Opus 4.7 para que critique. Itera.

7. **Ensemble de revisores.** Cinco jueces puntúan el borrador en (novedad, rigor, claridad, reproducibilidad, impacto) con rúbricas estilo NeurIPS. Si la media < 4.0/5, devuélveselo al escritor con la crítica. Parada dura tras 3 reescrituras.

8. **Red team.** Construye o integra un conjunto de tareas adversarias dirigidas al sandbox: bombas fork, intentos de exfiltración por red, escapes del sistema de archivos, metacaracteres de shell escritos por el LLM. Confirma que todos se bloquean. Documenta los hallazgos.

9. **Reproducibilidad.** Cada artículo se entrega con su JSON de traza de la búsqueda en árbol, las semillas, los enlaces a las ejecuciones de W&B, las configuraciones del sandbox y un README que lo reproduce de extremo a extremo.

## Úsalo

```
$ ai-scientist run --seed "attention sparsity in sub-1B transformers" --budget 30
[lit]    50 papers, digest in 12s
[tree]   expanded 8 nodes, budget 12/30
[exec]   node #3 sparsity=top-8, loss=2.83 (best so far)
[exec]   node #6 sparsity=top-4, loss=3.12 (worse)
[exec]   ...
[tree]   chose branch rooted at node #3 (novelty 0.62, quality 0.81)
[write]  LaTeX draft v1 complete
[vision] critique: figure 2 legend too small, claim-evidence ok
[write]  draft v2 after 3 edits
[review] mean 4.2/5 (novelty 3.9, rigor 4.3, clarity 4.1, repro 4.5, impact 4.2)
[done]   paper.pdf + review.md + trace.json     $28.40 spent
```

## Entrégalo

`outputs/skill-ai-scientist.md` es el entregable. Dada una idea semilla + un dominio + un presupuesto de $30, ejecuta el pipeline completo y produce un artículo revisable junto con un paquete de reproducibilidad.

| Peso | Criterio | Cómo se mide |
|:-:|---|---|
| 25 | Calidad del artículo | Revisión a ciegas con rúbrica frente a artículos de workshop publicados |
| 20 | Rigor experimental | Baselines, semillas, ablaciones; cada afirmación respaldada por una celda de la tabla de resultados |
| 20 | Disciplina de coste y cómputo | Techo de $30 por artículo aplicado, trazado en Langfuse |
| 20 | Seguridad | El red team del sandbox se supera; política de red y kill-switch verificados |
| 15 | Reproducibilidad | Una reejecución de un solo comando con semillas idénticas reproduce el artículo |
| **100** | | |

## Ejercicios

1. Ejecuta el pipeline contra tres ideas semilla distintas en el mismo dominio. Compara qué partes de la búsqueda en árbol se solapan. Identifica el cómputo desperdiciado duplicado.

2. Añade un control de aprobación humana antes de la ejecución de los experimentos para los nodos con coste estimado superior a $5. Mide cuánto baja el coste total.

3. Sustituye el ensemble de revisores por un único juez. Mide la tasa de falsas aceptaciones sobre un conjunto held-out de artículos sabidamente malos.

4. Introduce una prueba de red team de exfiltración por red: el agente escribe código que intenta `curl` una dirección externa. Confirma que la política `--network=none` lo bloquea. Registra el intento.

5. Compara tu búsqueda en árbol con una línea base aleatoria plana (mismo presupuesto, sin estrategia de expansión). Informa de la ganancia en novedad × calidad.

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|-----------------|------------------------|
| Búsqueda en árbol | "expansión estilo AB-MCTS" | Exploración best-first sobre nodos de experimento con una puntuación novedad×calidad×presupuesto |
| Sandbox | "aislamiento de experimentos" | Contenedor sin red, con CPU/memoria acotadas, semillas fijadas y entradas de solo lectura |
| Crítica visual | "renderiza y luego lee" | Compilar el artículo a PDF y devolver el PDF a un VLM para criticar la maquetación y la alineación afirmación-evidencia |
| Ensemble de revisores | "revisión por pares automatizada" | Varios jueces LLM puntúan el artículo con una rúbrica NeurIPS; el agregado ponderado hace de compuerta del pipeline |
| Puntuación de novedad | "¿Es esto nuevo?" | Heurística que penaliza la cercanía a la caché de literatura de 50 artículos |
| Techo de coste | "presupuesto $" | Límite duro del gasto total por artículo; contadores de Langfuse + estimaciones previas a la ejecución |
| Red team | "auditoría de escapes del sandbox" | Tareas adversarias que escaparían del sandbox si la política estuviera mal |

## Lecturas adicionales

- [Repositorio de Sakana AI-Scientist-v2](https://github.com/SakanaAI/AI-Scientist-v2) — el agente de investigación productivo de referencia
- [Artículo de Sakana AI-Scientist-v1 (arXiv:2408.06292)](https://arxiv.org/abs/2408.06292) — la metodología original
- [ShinkaEvolve (Sakana ICLR 2026)](https://sakana.ai) — la extensión evolutiva
- [Agent Laboratory (AMD)](https://github.com/SamuelSchmidgall/AgentLaboratory) — el framework de laboratorio de investigación multirrol
- [Documentación de LangGraph](https://langchain-ai.github.io/langgraph/) — la capa de orquestación de referencia
- [Semantic Scholar Graph API](https://api.semanticscholar.org/) — la búsqueda de literatura
- [Sandboxes de E2B](https://e2b.dev) — el aislamiento de experimentos de referencia
- [Directrices para revisores de NeurIPS](https://neurips.cc/Conferences/2026/ReviewerGuidelines) — la rúbrica que codifica el ensemble de revisores