# Agente revisor: separar el constructor del calificador

> El agente que escribió el código no puede calificarlo. Un revisor es un segundo bucle con un system prompt diferente, un objetivo diferente y acceso de solo lectura a todo lo que produjo el constructor. La brecha entre constructor y revisor es donde vive la mayor parte de la fiabilidad.

**Tipo:** Construir
**Lenguajes:** Python (stdlib), TypeScript
**Prerrequisitos:** Fase 14 · 38 (Compuerta de verificación)
**Tiempo:** ~55 minutos

## Objetivos de aprendizaje

- Explicar por qué el mismo agente no puede revisar con fiabilidad su propio trabajo.
- Construir un bucle de agente revisor que consuma los artefactos del constructor y emita un informe de revisión estructurado.
- Redactar una rúbrica de revisor que califique dimensiones específicas, no impresiones.
- Integrar el revisor en el banco de trabajo para que el paso de revisión humana parta de un artefacto real.

## El problema

Le pides al agente corregir un bug. Edita cuatro archivos, ejecuta los tests y informa que terminó. La compuerta de verificación (Fase 14 · 38) confirma que la aceptación se ejecutó y que el alcance se mantuvo. La compuerta dice `passed: true`. Haces el merge. Dos días después descubres que la corrección resolvió la mitad equivocada del bug.

La aceptación es necesaria, no suficiente. El revisor hace las preguntas que la aceptación no puede hacer: ¿esto resolvió el problema correcto? ¿Expandió el alcance sin señalarlo? ¿Documentó supuestos que deberían haberse cuestionado? ¿Dejó el banco de trabajo en un estado que la siguiente sesión pueda retomar?

## El concepto

```mermaid
flowchart LR
  Builder[Agente de implementación] --> Artifacts[Cambios, estado, resultados y dictamen]
  Artifacts --> Reviewer[Agente revisor]
  Reviewer --> Rubric[reviewer_checklist.md]
  Reviewer --> Report[review_report.json]
  Report --> Human[Aprobación humana]
```

### Rúbrica del revisor

Cinco dimensiones, cada una calificada de 0 a 2.

| Dimensión | Pregunta |
|-----------|----------|
| Ajuste al problema | ¿El cambio resolvió la tarea tal como se planteó, y no una tarea cercana? |
| Disciplina de alcance | ¿Las ediciones se limitaron al contrato o el contrato se amplió deliberadamente? |
| Supuestos | ¿Están todos los supuestos ocultos escritos en algún lugar revisable? |
| Calidad de la verificación | ¿El comando de aceptación realmente prueba el objetivo, o probó una versión más débil? |
| Preparación del handoff | ¿Podría la siguiente sesión retomar limpiamente desde el estado actual? |

Total sobre 10. Una ejecución por debajo de 7 es un fallo suave; una ejecución por debajo de 5, o cualquier dimensión en 0, es un fallo duro.

### El revisor es un rol separado, no un modelo separado

Puedes ejecutar el revisor con el mismo modelo que el constructor. La disciplina es la separación de roles: otro system prompt, otras entradas, sin acceso de escritura al diff. El cambio de postura es el cambio de señal.

### El revisor no puede editar el diff

El revisor lee el diff, el estado, el feedback y el veredicto. Escribe un informe. No aplica parches al diff. Si el informe dice "corrige esto", el siguiente turno del constructor hace la corrección; el revisor vuelve a revisar. Mezclar roles anula la brecha.

### Rúbrica del revisor frente a la compuerta de verificación

La compuerta (Fase 14 · 38) comprueba hechos deterministas: si la aceptación se ejecutó, si las reglas pasaron, si el alcance se mantuvo. El revisor hace juicios cualitativos: si este fue el trabajo correcto, si está documentado, si el handoff es utilizable. Se necesitan ambos.

```figure
wb-builder-marker
```

## Constrúyelo

`code/main.py` implementa:

- Una dataclass `ReviewerInputs` que agrupa los artefactos que lee el revisor.
- Un calificador de rúbrica con una función por dimensión. Cada función es determinista y de nivel stub para la lección; las implementaciones reales llamarían a un LLM.
- Un escritor `review_report.json` con las cinco calificaciones, el total y un veredicto (`pass`, `soft_fail`, `hard_fail`).
- Dos casos de demostración: un cambio limpio y un cambio de "tests correctos, problema equivocado".

Ejecútalo:

```
python3 code/main.py
npx tsx code/main.ts
```

Salida: dos informes de revisión escritos en disco y una tabla en consola con las calificaciones por dimensión.

## Patrones de producción en el mundo real

Las evidencias: el sistema AI Code Review de Cloudflare de abril de 2026 ejecutó 131,246 corridas de revisión en 48,095 merge requests en 5,169 repos en 30 días. La revisión mediana se completó en 3 minutos 39 segundos. Hasta siete revisores especialistas (seguridad, rendimiento, calidad de código, documentación, gestión de releases, cumplimiento, Engineering Codex) se ejecutaron en paralelo bajo un Review Coordinator que deduplicaba los hallazgos y juzgaba la severidad. El modelo de nivel superior reservado exclusivamente para el coordinador; los especialistas se ejecutaban en niveles más baratos.

Cuatro patrones hacen que esto funcione a escala.

**Grupo de especialistas, no un gran revisor único.** Un revisor con una rúbrica de 5 dimensiones funciona para repositorios individuales. Cuando la base de código tiene superficies críticas de seguridad, de rendimiento y de documentación, divide el trabajo en especialistas con prompts más pequeños. El coordinador hace la deduplicación; los especialistas nunca ejecutan la rúbrica completa. La separación por niveles de modelo se deriva naturalmente: especialistas baratos, coordinador caro.

**Mitigación de sesgos como requisito de diseño, no como optimización.** Los jueces LLM muestran cuatro sesgos reproducibles (Adnan Masood, abril de 2026): sesgo de posición (GPT-4 es ~40% inconsistente en el ordenamiento (A,B) vs (B,A)), sesgo de verbosidad (~15% de inflación de la calificación hacia salidas más largas), autopreferencia (los jueces prefieren salidas de la misma familia de modelos) y autoridad (los jueces sobrevaloran las referencias a autores conocidos). Mitigaciones: evaluar ambos ordenamientos y contar solo las victorias consistentes; usar escalas de 1 a 4 que recompensen explícitamente la concisión; rotar jueces entre familias de modelos; eliminar los nombres de los autores antes de calificar.

**Conjunto de calibración, no impresiones.** Un conjunto histórico de 10 a 20 tareas con veredictos correctos conocidos. Ejecuta el revisor sobre él en cada cambio de prompt. Si la concordancia con el registro histórico cae por debajo de 80%, la rúbrica necesita revisión antes de que el revisor pase a producción. Esto es lo que todo equipo acaba redescubriendo; mejor empezar con ello.

**Norma híbrida con la compuerta.** La compuerta de verificación (Fase 14 · 38) se encarga de las comprobaciones deterministas (si la aceptación se ejecutó, si los tests pasaron, si el alcance se mantuvo). El revisor se encarga de las comprobaciones semánticas (si este fue el trabajo correcto, si los supuestos están documentados, si el handoff es utilizable). La guía de Anthropic de 2026 es explícita sobre esta división: no le pidas al revisor rehacer lo que la compuerta ya demuestra.

## Úsalo

Patrones de producción:

- **Subagentes de Claude Code.** Un subagente revisor se ejecuta después de que el constructor cierra una tarea. Publica un comentario en el PR con las calificaciones de la rúbrica.
- **Handoffs del OpenAI Agents SDK.** El constructor hace un handoff al revisor al completar la tarea. El revisor puede devolverlo con una lista de hallazgos o escalar hasta un humano.
- **Emparejamiento de dos modelos.** El constructor se ejecuta en un modelo más rápido y barato. El revisor se ejecuta en un modelo más potente con un contexto más pequeño, centrado en el juicio.

El revisor es el segundo par de ojos que el banco de trabajo desarrolla cuando los humanos no pueden hacer cada revisión por sí mismos.

## Publícalo

`outputs/skill-reviewer-agent.md` genera una rúbrica de revisor específica del proyecto, un stub de agente revisor conectado a los artefactos del constructor y una integración con la compuerta de verificación para que la revisión humana parta de un informe escrito en lugar de una página en blanco.

## Ejercicios

1. Agrega una sexta dimensión específica de tu dominio de producto. Defiende por qué las cinco existentes no la absorben.
2. Ejecuta el revisor con dos system prompts distintos (escueto, verboso). ¿Cuál produce un informe que un humano tenga más probabilidades de leer?
3. Agrega un campo `confidence` por dimensión. Rehúsa publicar el informe cuando la confianza en la dimensión más baja esté por debajo de 0.6.
4. Construye un conjunto de calibración: 10 cierres históricos de tareas con veredictos correctos conocidos. Ejecuta el revisor sobre ellos. ¿En dónde discrepa del registro histórico?
5. Agrega una facilidad de "solicitar más evidencia": el revisor puede pedirle al constructor una ejecución específica de un test antes de calificar. ¿Cuál es el back-off adecuado para que esto no entre en bucle?

## Términos clave

| Término | Lo que la gente dice | Lo que realmente significa |
|------|------------------------|----------------------------|
| Rúbrica del revisor | "Checklist" | Calificación de 0 a 2 en cinco dimensiones con una pregunta escrita por dimensión |
| Fallo suave | "Necesita revisiones" | Total por debajo de 7; el constructor recibe hallazgos para atender |
| Fallo duro | "Rechazar" | Total por debajo de 5 o cualquier dimensión en 0; detener y escalar a un humano |
| Separación de roles | "Prompt diferente" | El mismo modelo puede asumir ambos roles; la disciplina está en las entradas y la postura |
| Umbral de confianza | "No publicar informes de baja señal" | Rehusar emitir un veredicto cuando la rúbrica es incierta |

## Lecturas adicionales

- [Handoffs de OpenAI Agents SDK](https://openai.github.io/openai-agents-python/handoffs/)
- [Subagentes de Claude Code de Anthropic](https://code.claude.com/docs/en/sub-agents)
- [Cloudflare, Orchestrating AI Code Review at Scale](https://blog.cloudflare.com/ai-code-review/) — arquitectura de 7 especialistas + coordinador, 131k ejecuciones / 30 días
- [Agent-as-a-Judge: Evaluating Agents with Agents (OpenReview / ICLR)](https://openreview.net/forum?id=DeVm3YUnpj) — benchmark DevAI, 366 requisitos jerárquicos de solución
- [Adnan Masood, Rubric-Based Evaluations and LLM-as-a-Judge: Methodologies, Biases, Empirical Validation](https://medium.com/@adnanmasood/rubric-based-evals-llm-as-a-judge-methodologies-and-empirical-validation-in-domain-context-71936b989e80) — los 4 sesgos y sus mitigaciones
- [MLflow, LLM-as-a-Judge Evaluation](https://mlflow.org/llm-as-a-judge) — herramientas de producción para constructor/evaluador separados
- [LangChain, How to Calibrate LLM-as-a-Judge with Human Corrections](https://www.langchain.com/articles/llm-as-a-judge) — flujo de trabajo del conjunto de calibración
- [Evidently AI, LLM-as-a-judge: a complete guide](https://www.evidentlyai.com/llm-guide/llm-as-a-judge)
- [Arize, LLM as a Judge — Primer and Pre-Built Evaluators](https://arize.com/llm-as-a-judge/)
- Fase 14 · 05 — Self-Refine y CRITIC (línea base de autorrevisión con un solo agente)
- Fase 14 · 30 — Desarrollo de agentes guiado por evals (generador de conjuntos de calibración)
- Fase 14 · 38 — la compuerta de verificación que lee el revisor
- Fase 14 · 40 — el paquete de handoff que alimenta el informe del revisor