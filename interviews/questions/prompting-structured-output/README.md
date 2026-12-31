# Diseño de prompts y salida estructurada

Archivo generado por `node scripts/interviews/validate.js --write`. No lo edites a mano.

Diseño de prompts, ingeniería de contexto, esquemas, decodificación restringida y llamadas a funciones.

| Pregunta | Tipo | Nivel | Minutos |
|---|---|---|---|
| [Dónde ayuda el prompting paso a paso y dónde sale caro](cot-when-it-hurts.md) | Concepto | 1 Inicial | 7 |
| [Qué garantiza el modo JSON y qué no](json-mode-is-not-a-schema.md) | Concepto | 1 Inicial | 6 |
| [Las tres partes de una llamada de chat y el truco del prefill](system-user-prefill.md) | Concepto | 1 Inicial | 6 |
| [JSON válido, peor precisión y el orden de los campos como culpable](answer-before-reasoning.md) | Depuración | 2 Intermedio | 8 |
| [Cuántos ejemplos van en el prompt y cuáles](few-shot-example-count.md) | Compromiso | 2 Intermedio | 7 |
| [Dónde va cada parte del contexto, y por qué](lost-in-the-middle-order.md) | Concepto | 2 Intermedio | 8 |
| [Lee el bucle de generación restringida](read-the-constrained-decoder.md) | Lectura de código | 2 Intermedio | 8 |
| [Cinco votos, un camino, cinco veces la factura](self-consistency-at-temperature-zero.md) | Depuración | 2 Intermedio | 8 |
| [Datos tipados o una acción, y por qué importa la diferencia](structured-output-vs-function-call.md) | Compromiso | 2 Intermedio | 7 |
| [Las tres formas en que falla una llamada de salida estructurada](three-failure-modes-structured.md) | Concepto | 2 Intermedio | 7 |
| [Las lecturas de caché se mantienen en cero en cada petición](timestamp-kills-the-cache.md) | Depuración | 2 Intermedio | 8 |
| [Las descripciones de las herramientas deciden qué herramienta se invoca](tool-description-is-a-prompt.md) | Concepto | 2 Intermedio | 7 |
| [Elige el tiempo de vida de la caché para un lote de revisiones de código](cache-break-even.md) | Estimación | 3 Avanzado | 10 |
| [Diseña un servicio de extracción para correos electrónicos de órdenes de compra](design-extraction-with-refusals.md) | Diseño | 3 Avanzado | 20 |
| [Cero errores de validación y totales de factura equivocados](schema-valid-value-wrong.md) | Depuración | 3 Avanzado | 10 |
| [Mueve la consolidación de memoria fuera del camino crítico](sleep-time-consolidation.md) | Compromiso | 3 Avanzado | 10 |
| [Construye una memoria de agente de dos niveles con eviction y citas](take-home-two-tier-memory.md) | Tarea para casa | 3 Avanzado | 60 |
| [Cuánto cuestan cincuenta definiciones de herramientas en cada llamada](tool-budget-fifty-tools.md) | Estimación | 3 Avanzado | 9 |
| [Diseña el ejecutor detrás de las llamadas a herramientas de un agente](tool-call-security-rules.md) | Diseño | 3 Avanzado | 15 |
| [Haz que cada etapa de razonamiento justifique lo que cuesta](escalation-pipeline-cost.md) | Compromiso | 4 Principal | 15 |
| [Ajusta una memoria de tres almacenes para tres productos](fusion-weights-per-product.md) | Diseño | 4 Principal | 15 |
| [Revisa una escritura de estado que puede corromper la siguiente sesión](state-file-atomic-write.md) | Lectura de código | 4 Principal | 12 |

[Todas las fichas](../../README.md)
