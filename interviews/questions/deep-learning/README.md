# Aprendizaje profundo

Archivo generado por `node scripts/interviews/validate.js --write`. No lo edites a mano.

Retropropagación, funciones de pérdida, optimizadores, inicialización y cómo depurar una red que no aprende.

| Pregunta | Tipo | Nivel | Minutos |
|---|---|---|---|
| [Diez capas sin activación son una capa](stacked-linear-layers-collapse.md) | Concepto | 1 Inicial | 5 |
| [Una precisión de test que cambia con los mismos pesos](train-mode-and-eval-mode.md) | Concepto | 1 Inicial | 5 |
| [Por qué un perceptrón nunca aprende XOR](xor-needs-a-hidden-layer.md) | Concepto | 1 Inicial | 5 |
| [Qué hace la corrección de sesgo de Adam en los primeros pasos](adam-bias-correction-first-steps.md) | Concepto | 2 Intermedio | 8 |
| [Weight decay en la pérdida o en el optimizador](adamw-not-adam-plus-l2.md) | Compromiso | 2 Intermedio | 8 |
| [Por qué la máscara de dropout lleva 1 entre (1 menos p)](inverted-dropout-scale.md) | Lectura de código | 2 Intermedio | 8 |
| [De dónde sale el 2 en la inicialización de Kaiming](kaiming-factor-of-two.md) | Concepto | 2 Intermedio | 8 |
| [Un clasificador que predice 0.5 y tiene una pérdida baja](mse-predicts-half-for-everything.md) | Concepto | 2 Intermedio | 8 |
| [Cuánto gradiente sobrevive a diez capas sigmoides](sigmoid-gradient-after-ten-layers.md) | Estimación | 2 Intermedio | 8 |
| [Tres líneas que diferencian la pérdida de entropía cruzada](softmax-cross-entropy-gradient.md) | Lectura de código | 2 Intermedio | 8 |
| [Lee las formas de una red 2-3-1 a partir de su clase Layer](weight-matrix-rows-and-columns.md) | Lectura de código | 2 Intermedio | 8 |
| [Una capa ancha que se comporta como una neurona](zero-init-symmetry.md) | Concepto | 2 Intermedio | 6 |
| [Dos capas donde la mayoría de las salidas de ReLU son exactamente cero](half-the-relus-are-dead.md) | Depuración | 3 Avanzado | 12 |
| [Por qué los transformers normalizan por características y no por el batch](layernorm-not-batchnorm.md) | Compromiso | 3 Avanzado | 12 |
| [Una pérdida que se queda en 2.3 en un problema de diez clases](loss-stuck-at-log-classes.md) | Depuración | 3 Avanzado | 12 |
| [Un bucle de entrenamiento cuya pérdida oscila tras unos pocos pasos](missing-zero-grad.md) | Lectura de código | 3 Avanzado | 10 |
| [La comprobación de 30 segundos antes de una ejecución de varios días](overfit-one-batch-first.md) | Diseño | 3 Avanzado | 10 |
| [Por qué una pila residual profunda necesita más que Kaiming](residual-scaling-deep-transformer.md) | Concepto | 3 Avanzado | 12 |
| [Qué protege un calentamiento de la tasa de aprendizaje](warmup-before-the-peak-rate.md) | Concepto | 3 Avanzado | 10 |
| [Warmup más programación coseno con límites fijados](cosine-warmup-schedule-boundaries.md) | Tarea para casa | 4 Principal | 25 |
| [Una pérdida suave que se vuelve inf y luego NaN al cabo de horas](loss-becomes-nan-mid-run.md) | Depuración | 4 Principal | 15 |
| [Elige una tasa de aprendizaje pico y una programación en unas horas](pick-the-peak-rate-and-schedule.md) | Diseño | 4 Principal | 15 |

[Todas las fichas](../../README.md)
