# Producción y MLOps

Archivo generado por `node scripts/interviews/validate.js --write`. No lo edites a mano.

Observabilidad, entrega progresiva, pruebas A/B, pruebas de caos y guardias para servicios de modelos.

| Pregunta | Tipo | Nivel | Minutos |
|---|---|---|---|
| [Qué debe existir antes del primer experimento de caos](chaos-before-you-start.md) | Concepto | 1 Inicial | 6 |
| [Por qué una puntuación de evaluación más alta todavía requiere un experimento](evals-or-ab-test.md) | Concepto | 1 Inicial | 5 |
| [Qué demuestra una semana en modo shadow](shadow-mode-is-a-smoke-test.md) | Concepto | 1 Inicial | 5 |
| [Qué spans de agente son CLIENT y cuáles son INTERNAL](span-kind-client-or-internal.md) | Concepto | 1 Inicial | 5 |
| [Cuántas muestras le da a un gate un canary del uno por ciento](canary-samples-at-one-percent.md) | Estimación | 2 Intermedio | 8 |
| [Ordenar las comprobaciones antes de una llamada de pago al modelo](checks-in-order-of-cost.md) | Diseño | 2 Intermedio | 10 |
| [Detectar que las preguntas cambiaron cuando las evaluaciones no](drift-score-on-prompts.md) | Concepto | 2 Intermedio | 8 |
| [Leer la asignación de experimento del router de prompts](hash-bucket-assignment.md) | Lectura de código | 2 Intermedio | 8 |
| [Retención de trazas cuando las trazas cuestan más que el modelo](keep-every-error-trace.md) | Diseño | 2 Intermedio | 10 |
| [¿Debe residir el prompt completo en el span?](prompts-in-span-attributes.md) | Compromiso | 2 Intermedio | 8 |
| [El panel de tokens marca cero tras una actualización del SDK](renamed-token-attribute.md) | Depuración | 2 Intermedio | 8 |
| [Haz que el próximo rollback tarde segundos](rollback-without-redeploy.md) | Diseño | 2 Intermedio | 10 |
| [Una división equilibrada que termina en 47 frente a 53](split-ratio-mismatch.md) | Depuración | 2 Intermedio | 8 |
| [Media respuesta y luego silencio](stream-fails-after-200.md) | Depuración | 2 Intermedio | 8 |
| [Cuándo el agente de triaje debería decir que no está seguro](two-models-disagree.md) | Concepto | 2 Intermedio | 8 |
| [Configurar gates canary que no se detengan por el ruido](canary-gates-above-noise.md) | Diseño | 3 Avanzado | 12 |
| [Elegir un stack de observabilidad sin quedar atado a un proveedor](dev-platform-or-telemetry-tool.md) | Compromiso | 3 Avanzado | 12 |
| [Detectar una fuga de prompt en menos de cinco minutos](five-minute-detection.md) | Diseño | 3 Avanzado | 15 |
| [Qué correcciones puede ejecutar por sí solo un agente de operaciones](narrow-auto-remediation.md) | Compromiso | 3 Avanzado | 12 |
| [Detener un experimento en la primera buena mañana](peeking-at-an-ab-test.md) | Compromiso | 3 Avanzado | 12 |
| [Revisa un span de una nueva rama de instrumentación](read-this-span.md) | Lectura de código | 3 Avanzado | 12 |
| [El proveedor se ralentizó y tu servicio se cayó](retries-that-amplify.md) | Depuración | 3 Avanzado | 12 |
| [Una sola traza a través de servidores de herramientas HTTP y stdio](trace-context-over-stdio.md) | Diseño | 3 Avanzado | 12 |
| [Evitar que un experimento de caos en producción se convierta en un incidente](budget-burn-pauses-chaos.md) | Diseño | 4 Principal | 18 |
| [Qué hace el sistema con una interrupción predicha](prediction-without-action.md) | Diseño | 4 Principal | 15 |
| [Simula un plan de shadow, canary y rollback](rollout-plan-take-home.md) | Tarea para casa | 4 Principal | 60 |

[Todas las fichas](../../README.md)
