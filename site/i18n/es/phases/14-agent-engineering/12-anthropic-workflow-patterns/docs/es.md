# Los patrones de workflow de Anthropic: lo simple sobre lo complejo

> Schluntz y Zhang (Anthropic, dic. 2024) distinguen los workflows (rutas predefinidas) de los agentes (uso dinámico de herramientas). Cinco patrones de workflow cubren la mayoría de los casos. Empieza con llamadas directas a la API. Añade agentes solo cuando los pasos no se pueden predecir.

**Type:** Learn + Build
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 14 · 01 (Agent Loop)
**Time:** ~60 minutos

## Objetivos de aprendizaje

- Nombrar los cinco patrones de workflow de Anthropic: prompt chaining, routing, parallelization, orchestrator-workers, evaluator-optimizer.
- Explicar la distinción entre agente y workflow, y el coste de ingeniería de cada uno.
- Identificar cuándo elegir un workflow en lugar de un agente (y viceversa).
- Implementar los cinco patrones con la stdlib frente a un LLM simulado.

## El problema

Los equipos recurren a frameworks multiagente para problemas que en realidad solo requieren una llamada a una función. El coste es real: los frameworks añaden capas que oscurecen los prompts, esconden el flujo de control e invitan a una complejidad prematura. El post de Schluntz y Zhang de diciembre de 2024 es la objeción más citada de la industria: empieza simple y añade complejidad solo cuando justifica su coste.

## El concepto

### Workflows vs agentes

- **Workflow.** LLMs y herramientas orquestados mediante rutas de código predefinidas. El grafo lo controlan los ingenieros.
- **Agent.** Los LLMs dirigen dinámicamente sus propias herramientas y dan sus propios pasos. El grafo lo controla el modelo.

Ambos tienen su lugar. Los workflows son más baratos, más rápidos y más fáciles de depurar. Los agentes desbloquean problemas abiertos, pero hacen más difícil razonar sobre los modos de fallo.

### El LLM aumentado

La base de los cinco patrones: un LLM con tres capacidades integradas — búsqueda (recuperación), herramientas (acciones) y memoria (persistencia). Cualquier llamada a la API puede usarlas.

### Los cinco patrones

1. **Prompt chaining.** La salida de la llamada 1 es la entrada de la llamada 2. Úsalo cuando una tarea tiene una descomposición lineal limpia. Comprobaciones programáticas opcionales entre pasos.

2. **Routing.** Un LLM clasificador elige qué LLM downstream o herramienta invocar. Úsalo cuando entradas de categorías distintas necesitan un tratamiento diferente (soporte de primer nivel vs reembolso vs bug vs ventas).

3. **Parallelization.** Ejecuta N llamadas a LLMs concurrentemente y agrega los resultados. Dos formas: seccionado (fragmentos distintos) y votación (mismo prompt, N ejecuciones, mayoría/síntesis).

4. **Orchestrator-workers.** Un LLM orquestador decide dinámicamente qué workers (también LLMs) ejecutar y sintetiza su salida. Similar a los bucles de agente, pero el orquestador no itera indefinidamente.

5. **Evaluator-optimizer.** Un LLM propone una respuesta y otro LLM la evalúa. Se itera hasta que el evaluador aprueba. Es Self-Refine (Lección 05) generalizado.

### Cuándo los workflows superan a los agentes

- **Tareas predecibles.** Si puedes enumerar los pasos, deberías hacerlo.
- **Tareas con límite de coste.** Los workflows tienen un número acotado de pasos; los agentes pueden entrar en espiral.
- **Tareas sujetas a cumplimiento.** Los auditores quieren leer el grafo, no inferirlo a partir de trayectorias.

### Cuándo los agentes superan a los workflows

- **Investigación abierta.** Cuando el siguiente paso depende de lo que devolvió el paso anterior.
- **Tareas de duración variable.** De minutos a horas de trabajo donde el número de pasos es desconocido.
- **Dominios novedosos.** Cuando aún no sabes cuál es el workflow correcto — primero explorar, codificar después.

### El complemento de context engineering

"Effective context engineering for AI agents" (Anthropic 2025) formaliza la disciplina adyacente: la ventana de 200k es un presupuesto, no un contenedor. Qué incluir, cuándo compactar, cuándo dejar crecer el contexto. Se cubre en detalle en la lección de la Phase 14 sobre compresión de contexto (la anterior lección 06 de la Phase 14 en este currículo, antes de la renumeración).

```figure
workflow-chain
```

## Constrúyelo

`code/main.py` implementa los cinco patrones de workflow frente a un `ScriptedLLM`:

- `prompt_chain(input, steps)` — secuencial.
- `route(input, classifier, handlers)` — clasificación + despacho.
- `parallel_vote(prompt, n, aggregator)` — N ejecuciones, agregación.
- `orchestrator_workers(task, workers)` — el orquestador elige workers.
- `evaluator_optimizer(task, proposer, evaluator, max_iter)` — bucle hasta aprobar.

Ejecútalo:

```
python3 code/main.py
npx tsx code/main.ts
```

Cada patrón imprime su traza. El total de líneas de código por patrón es de ~10-15; el coste de un framework se mide en miles.

## Úsalo

- Llamadas directas a la API para la mayoría de las tareas.
- Framework solo cuando el patrón necesita genuinamente estado persistente (LangGraph), concurrencia de modelo de actores (AutoGen v0.4) o plantillas de roles (CrewAI).
- Recurre al Claude Agent SDK cuando quieres la forma del harness de Claude Code sin reconstruirlo.

## Ponlo en producción

`outputs/skill-workflow-picker.md` elige el patrón adecuado para una descripción de tarea dada, incluyendo la justificación de la decisión y la ruta de refactorización hacia un agente si los workflows se quedan cortos.

## Ejercicios

1. Implementa routing con un umbral de confianza. Por debajo del umbral -> escala a un humano. ¿Dónde queda el umbral para un caso de uso de soporte de primer nivel?
2. Añade un timeout a `parallel_vote`. ¿Qué pasa cuando una llamada se cuelga? ¿Cómo haces la agregación si faltan votos?
3. Convierte `evaluator_optimizer` en un bandit: conserva las top-2 salidas entre iteraciones para que un buen resultado tardío no quede sobrescrito por uno malo tardío.
4. Combina prompt chaining con routing: un router elige una de tres cadenas. Mide el coste de tokens frente a la alternativa de un único prompt grande.
5. Elige una de tus funcionalidades en producción. Dibuja el grafo del workflow. Cuenta los pasos. ¿Realmente sería mejor un agente aquí?

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|----------------|------------------------|
| Workflow | "Flujo predefinido" | Grafo de llamadas a LLMs y herramientas, controlado por ingenieros |
| Agent | "IA autónoma" | Grafo controlado por el modelo; dirección dinámica de herramientas |
| Augmented LLM | "LLM con herramientas" | LLM + búsqueda + herramientas + memoria; la unidad atómica |
| Prompt chaining | "Llamadas secuenciales" | La salida de la llamada N es la entrada de la llamada N+1 |
| Routing | "Despacho por clasificador" | Elegir qué cadena/modelo procesa la entrada |
| Parallelization | "Fan out" | N llamadas concurrentes; agregación por seccionado o votación |
| Orchestrator-workers | "Agente despachador" | El LLM orquestador elige dinámicamente LLMs especializados |
| Evaluator-optimizer | "Proponente + juez" | Iterar hasta que el evaluador aprueba; Self-Refine generalizado |

## Lecturas adicionales

- [Anthropic, Building Effective Agents (dic. 2024)](https://www.anthropic.com/research/building-effective-agents) — los cinco patrones de workflow
- [Anthropic, Effective context engineering for AI agents](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents) — la disciplina complementaria
- [Visión general de LangGraph](https://docs.langchain.com/oss/python/langgraph/overview) — cuándo los grafos con estado justifican su coste
- [OpenAI Agents SDK](https://openai.github.io/openai-agents-python/) — el patrón orchestrator-workers, convertido en producto