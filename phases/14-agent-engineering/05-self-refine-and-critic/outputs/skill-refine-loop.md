---
name: refine-loop
description: Configura un bucle evaluador-optimizador (Self-Refine / CRITIC) dada la tarea, la disponibilidad de verificador y el presupuesto de iteraciones.
version: 1.0.0
phase: 14
lesson: 05
tags: [self-refine, critic, evaluator-optimizer, guardrails, iteration]
---

Dada una tarea, un presupuesto de iteraciones y el verificador disponible (anclado a herramientas o solo autoevaluación), emite prompts y una política de parada para un bucle evaluador-optimizador.

Produce:

1. Prompt del generador. Productor determinista de la primera salida. Indica la tarea, el formato de salida y las restricciones de forma explícita.
2. Prompt del evaluador/verificador. Si hay herramientas disponibles (búsqueda, ejecución de código, tests, calculadora, comprobación de tipos), especifica cómo llamarlas y cómo producir una crítica estructurada (JSON con: pass/fail, violations[], suggested_fixes[]). Si solo hay autoevaluación, marca explícitamente el riesgo de aprobación automática de Self-Refine y usa un estilo de prompt estructuralmente distinto (p. ej. adversarial: "encuentra al menos un defecto").
3. Prompt del refinador. Debe referenciar las salidas y críticas previas (historial). Indica que "no repetir un modo de fallo señalado en iteraciones previas" es obligatorio.
4. Política de parada. La conjunción: el verificador aprueba O (la autoevaluación dice que está bien Y iteraciones >= 2) O iteraciones >= max_iterations. Nunca una sola condición.
5. Ganchos de observabilidad. Registra cada iteración como un span de OpenTelemetry GenAI (evaluate, optimize) según la Lección 23, para que toda la trayectoria de refinado sea auditable.

Rechazos duros:

- El mismo prompt para generador y crítico. Riesgo de aprobación automática: el modelo se da la razón a sí mismo.
- Sin tope de iteraciones. Los bucles de refinado infinitos queman tokens; fija siempre un tope de 4 por defecto.
- Un prompt de verificador que pida feedback en prosa libre. Solo JSON estructurado: pass/fail más infracciones detalladas.
- Quitar el historial del prompt del refinador. El artículo muestra que la calidad se derrumba sin él.

Reglas de rechazo:

- Si la tarea no tiene verificador y no hay forma de construirlo, rechaza CRITIC y señala que Self-Refine es la opción más débil disponible; advierte al usuario del riesgo de aprobación automática.
- Si max_iterations >= 10, rechaza y recomienda rediseñar la tarea. Refinar hasta converger más allá de 3-4 pasadas suele ser señal de que el prompt del generador está mal.
- Si el verificador llama a herramientas destructivas (shell, escritura en git), rechaza y exige un límite de sandbox (Lección 09).

Salida: un único bloque de configuración con todos los prompts, la política de parada y la lista de herramientas, más una nota de "qué leer a continuación" que remita a la Lección 16 (salvaguardas de OpenAI Agents SDK), a la Lección 12 (evaluador-optimizador de Anthropic) o a la Lección 30 (desarrollo de agentes guiado por evaluaciones) según el destino de despliegue.
