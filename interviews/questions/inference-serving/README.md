# Sistemas y servicios de inferencia

Archivo generado por `node scripts/interviews/validate.js --write`. No lo edites a mano.

Procesamiento por lotes, caché KV, caché de prefijos, planificación y medición del rendimiento de un motor de inferencia.

| Pregunta | Tipo | Nivel | Minutos |
|---|---|---|---|
| [Por qué 255 tokens por segundo es un eslogan](goodput-not-a-slogan.md) | Concepto | 1 Inicial | 6 |
| [Las dos fases de una solicitud](prefill-and-decode.md) | Concepto | 1 Inicial | 6 |
| [El codo que escondía el prefix cache](flush-before-you-compare.md) | Depuración | 2 Intermedio | 8 |
| [Qué gana y qué cuesta un KV cache en FP8](fp8-kv-cache.md) | Compromiso | 2 Intermedio | 10 |
| [Cómo la decodificación especulativa mantiene la salida idéntica](how-speculation-keeps-the-output.md) | Concepto | 2 Intermedio | 8 |
| [Cuántos usuarios caben en el pool de KV cache](kv-pool-users-fit.md) | Estimación | 2 Intermedio | 10 |
| [Tokens en caché a cero con una plantilla estable](low-hit-rate-with-a-stable-template.md) | Depuración | 2 Intermedio | 8 |
| [Cuánto le cuestan a un servidor muchos adaptadores LoRA](multi-lora-serving-cost.md) | Diseño | 2 Intermedio | 8 |
| [Un solo presupuesto de tokens en lugar de dos fases](one-token-budget-per-step.md) | Concepto | 2 Intermedio | 8 |
| [Por qué el KV cache es un pool de bloques de 16 tokens](paged-blocks-and-the-hash-chain.md) | Concepto | 2 Intermedio | 8 |
| [Por qué un ID al inicio del prompt invalida la caché](prefix-cache-order.md) | Depuración | 2 Intermedio | 8 |
| [Lee el clock de la GPU antes del throughput](read-the-clock-first.md) | Depuración | 2 Intermedio | 8 |
| [Lee tres líneas del log del scheduler](read-three-scheduler-lines.md) | Lectura de código | 2 Intermedio | 8 |
| [Por qué la parte compartida del prompt va primero](shared-prefix-first.md) | Concepto | 2 Intermedio | 8 |
| [Sleep, wake y actualizaciones de pesos para un bucle de RL](sleep-mode-for-rl-rollouts.md) | Concepto | 2 Intermedio | 8 |
| [La temperatura cero dio dos respuestas diferentes](temperature-zero-two-answers.md) | Concepto | 2 Intermedio | 8 |
| [Elige paralelismo de tensores, de pipeline o de datos](tensor-pipeline-or-data-parallel.md) | Diseño | 2 Intermedio | 10 |
| [Dos clientes, dos números, un servidor](the-client-is-part-of-the-measurement.md) | Concepto | 2 Intermedio | 8 |
| [Un límite de admisión decide quién espera](a-cap-only-chooses-who-waits.md) | Compromiso | 3 Avanzado | 10 |
| [Aceptación por posición del borrador, tokens por pasada](acceptance-length-on-long-answers.md) | Estimación | 3 Avanzado | 8 |
| [Elige la profundidad de borrador de EAGLE3 para tu concurrencia](eagle3-draft-depth.md) | Compromiso | 3 Avanzado | 10 |
| [Cuándo compensa un checkpoint en FP8](fp8-weights.md) | Compromiso | 3 Avanzado | 10 |
| [Elige un límite de concurrencia cuando el throughput sigue subiendo](goodput-sets-the-cap.md) | Compromiso | 3 Avanzado | 12 |
| [¿Debería ser más pequeño el chunk de prefill?](smaller-prefill-chunks.md) | Compromiso | 3 Avanzado | 10 |
| [La especulación ganó el benchmark y perdió en producción](speculation-on-real-prompts.md) | Depuración | 3 Avanzado | 10 |
| [Lo que le cuesta el determinismo a un servidor en producción](the-cost-of-batch-invariance.md) | Compromiso | 3 Avanzado | 10 |
| [Un presupuesto de tokens mayor con carga baja](token-budget-at-low-load.md) | Compromiso | 3 Avanzado | 10 |
| [Dos copias con paralelismo de datos, menos salida que con una sola tarjeta](two-copies-served-less-than-one.md) | Depuración | 3 Avanzado | 10 |
| [Cuándo compensa la desagregación prefill-decode](when-to-split-prefill-and-decode.md) | Diseño | 3 Avanzado | 12 |
| [Un benchmark de servidor dividido que contaba las respuestas vacías](a-benchmark-that-counted-empty-answers.md) | Lectura de código | 4 Principal | 10 |
| [Diseña un servicio de chat sobre una flota de tarjetas L4](design-a-chat-service-on-l4s.md) | Diseño | 4 Principal | 15 |
| [Mismo throughput, dos opciones en un pool lleno](same-throughput-two-choices.md) | Compromiso | 4 Principal | 12 |

[Todas las fichas](../../README.md)
