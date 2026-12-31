# Flujos de trabajo de Anthropic: empieza por lo más sencillo

> En diciembre de 2024, Schluntz y Zhang (Anthropic) distinguieron los flujos de trabajo, que siguen rutas predefinidas, de los agentes, que deciden cómo usar sus herramientas. Cinco patrones cubren la mayoría de los casos. Empieza con llamadas directas a la API. Añade agentes solo cuando no puedas anticipar los pasos.

**Tipo:** Aprender + Construir
**Lenguajes:** Python (stdlib), TypeScript
**Prerrequisitos:** Fase 14 · 01 (Agent Loop)
**Tiempo:** ~60 minutos

## Objetivos de aprendizaje

- Nombrar los cinco patrones de Anthropic: encadenamiento de prompts, enrutamiento, paralelización, orquestación de tareas y evaluación con mejora iterativa.
- Explicar en qué se diferencian un agente y un flujo de trabajo y cuánto cuesta desarrollar cada uno.
- Identificar cuándo conviene un flujo de trabajo y cuándo un agente.
- Implementar los cinco patrones con la biblioteca estándar y un LLM simulado.

## El problema

Muchos equipos usan frameworks multiagente para problemas que se resuelven con una llamada a una función. Las capas adicionales ocultan los prompts y dificultan seguir el flujo de control. En su artículo de diciembre de 2024, Schluntz y Zhang proponen empezar con la solución más sencilla y añadir complejidad solo cuando el beneficio justifique el costo.

## El concepto

### ¿Qué diferencia hay entre un flujo de trabajo y un agente?

- **Flujo de trabajo.** El equipo de desarrollo define en el código las rutas que conectan los modelos y las herramientas. El programa decide qué pasos se pueden ejecutar.
- **Agente.** El modelo decide en cada paso qué herramienta usar y qué hacer con el resultado.

Los flujos de trabajo suelen ser más baratos, más rápidos y más fáciles de depurar. Los agentes permiten abordar problemas abiertos, pero es más difícil prever cómo pueden fallar.

### El LLM aumentado

Los cinco patrones parten de un LLM con tres capacidades: buscar información, usar herramientas y conservar datos en memoria. Cada llamada a la API puede aprovecharlas.

### Los cinco patrones

1. **Encadenamiento de prompts.** La salida de la llamada 1 es la entrada de la llamada 2. Usa este patrón si la tarea se divide en pasos consecutivos. Puedes añadir comprobaciones automáticas entre pasos.

2. **Enrutamiento.** Un LLM clasifica la solicitud y elige qué modelo o herramienta la procesa. Es útil cuando cada categoría requiere un tratamiento distinto, como soporte inicial, reembolsos, informes de errores y ventas.

3. **Paralelización.** Ejecuta N llamadas al LLM en paralelo y combina los resultados. Puedes repartir el trabajo en partes o repetir el mismo prompt N veces y votar o sintetizar las respuestas.

4. **Orquestación de tareas.** Un LLM elige en cada caso qué modelos especializados deben intervenir y resume sus resultados. Se parece al bucle de un agente, pero el orquestador no repite los pasos indefinidamente.

5. **Evaluación y mejora.** Un LLM propone una respuesta y otro la evalúa. El primero la revisa hasta que el evaluador la aprueba. Este patrón generaliza Self-Refine (lección 05).

### Cuándo conviene un flujo de trabajo

- **Tareas predecibles.** Si puedes enumerar los pasos, deberías hacerlo.
- **Tareas con presupuesto limitado.** Los flujos de trabajo acotan el número de pasos. Un agente puede seguir ejecutándolos y aumentar el costo.
- **Tareas sujetas a cumplimiento.** Los auditores quieren leer el grafo, no inferirlo a partir de trayectorias.

### Cuándo conviene un agente

- **Investigación abierta.** Cuando el siguiente paso depende de lo que devolvió el paso anterior.
- **Tareas de duración variable.** De minutos a horas de trabajo donde el número de pasos es desconocido.
- **Dominios nuevos.** Si aún no sabes cuál es el flujo adecuado, explora primero y escribe el código después.

### El papel de la ingeniería de contexto

«Effective context engineering for AI agents» (Anthropic, 2025) plantea que una ventana de 200 000 tokens es un presupuesto limitado. Hay que decidir qué incluir, cuándo compactar y cuándo dejar crecer el contexto. La lección sobre compresión de contexto de la fase 14 (antes numerada como 06) explica esas decisiones.

```figure
workflow-chain
```

## Constrúyelo

`code/main.py` implementa los cinco patrones de flujo de trabajo con un modelo simulado, `ScriptedLLM`:

- `prompt_chain(input, steps)` — secuencial.
- `route(input, classifier, handlers)` — clasificación + despacho.
- `parallel_vote(prompt, n, aggregator)` — N ejecuciones, agregación.
- `orchestrator_workers(task, workers)` — el orquestador elige los modelos especializados.
- `evaluator_optimizer(task, proposer, evaluator, max_iter)` — repite hasta obtener la aprobación o alcanzar el límite de iteraciones.

Ejecútalo:

```
python3 code/main.py
npx tsx code/main.ts
```

Cada patrón imprime su traza. El total de líneas de código por patrón es de ~10-15; el coste de un framework se mide en miles.

## Úsalo

- Llamadas directas a la API para la mayoría de las tareas.
- Usa un framework solo si necesitas estado persistente (LangGraph), concurrencia mediante actores (AutoGen v0.4) o plantillas de roles (CrewAI).
- Usa el SDK de agentes de Claude si necesitas el entorno de ejecución de Claude Code sin reconstruirlo.

## Ponlo en producción

`outputs/skill-workflow-picker.md` elige un patrón a partir de la descripción de la tarea, explica la elección e indica cómo pasar a un agente si el flujo de trabajo no basta.

## Ejercicios

1. Implementa un enrutamiento con un umbral de confianza. Si la confianza es menor, deriva la consulta a una persona. ¿Qué umbral elegirías para el soporte de primer nivel?
2. Añade un tiempo límite a `parallel_vote`. ¿Qué ocurre si una llamada no responde? ¿Cómo combinas los resultados si faltan votos?
3. Convierte `evaluator_optimizer` en un algoritmo de bandido: conserva las dos mejores respuestas entre iteraciones para que una respuesta peor no reemplace a una mejor.
4. Combina el encadenamiento de prompts y el enrutamiento: elige una de tres cadenas según la entrada. Compara el consumo de tokens con el de un único prompt largo.
5. Elige una función de tu producto que esté en uso. Dibuja su flujo de trabajo y cuenta los pasos. ¿Qué ventaja aportaría un agente?

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|----------------|------------------------|
| Flujo de trabajo (workflow) | «Flujo predefinido» | El equipo de desarrollo define las llamadas a los LLM y las herramientas |
| Agente | «IA autónoma» | El modelo decide cómo usar las herramientas y qué paso dar a continuación |
| LLM aumentado | «LLM con herramientas» | Modelo con búsqueda, herramientas y memoria |
| Encadenamiento de prompts | «Llamadas secuenciales» | La salida de la llamada N es la entrada de la llamada N+1 |
| Enrutamiento | «Clasificación» | Elección de la cadena o el modelo que procesa la entrada |
| Paralelización | «Reparto de tareas» | N llamadas concurrentes y combinación de resultados parciales o votos |
| Orquestación de tareas | «Agente coordinador» | El LLM coordinador elige modelos especializados según la tarea |
| Evaluación y mejora | «Proponente y juez» | Revisión iterativa hasta obtener la aprobación. Generaliza Self-Refine |

## Lecturas adicionales

- [Anthropic, Building Effective Agents (dic. 2024)](https://www.anthropic.com/research/building-effective-agents) — los cinco patrones de flujo de trabajo
- [Anthropic, Effective context engineering for AI agents](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents) — la disciplina complementaria
- [Visión general de LangGraph](https://docs.langchain.com/oss/python/langgraph/overview) — cuándo los grafos con estado justifican su coste
- [OpenAI Agents SDK](https://openai.github.io/openai-agents-python/) — una implementación del patrón de orquestación de tareas