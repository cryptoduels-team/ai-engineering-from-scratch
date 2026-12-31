# Evaluación

Archivo generado por `node scripts/interviews/validate.js --write`. No lo edites a mano.

Métricas, sistemas de evaluación, jueces, calibración y cómo confiar en una puntuación.

| Pregunta | Tipo | Nivel | Minutos |
|---|---|---|---|
| [Dos puntos en un benchmark saturado](benchmarks-stop-discriminating.md) | Concepto | 1 Inicial | 6 |
| [El exact match le da cero a una respuesta correcta](exact-match-vs-token-f1.md) | Concepto | 1 Inicial | 5 |
| [Qué te dice una perplejidad de 10](perplexity-health-check.md) | Concepto | 1 Inicial | 5 |
| [Métrica de solapamiento, modelo juez o revisión humana](pick-the-eval-method.md) | Compromiso | 1 Inicial | 6 |
| [Dos ingenieros, un juez, promedios distintos](anchored-rubric.md) | Diseño | 2 Intermedio | 8 |
| [Una victoria por cuatro puntos en cincuenta casos](fifty-cases-is-not-enough.md) | Estimación | 2 Intermedio | 8 |
| [Antes de que una puntuación de un juez pueda bloquear un release](judge-calibration-before-trust.md) | Concepto | 2 Intermedio | 8 |
| [Todas las métricas se movieron y el producto no](judge-upgrade-moved-every-score.md) | Depuración | 2 Intermedio | 7 |
| [La media está en verde y los usuarios ven fallos](mean-hides-the-tail.md) | Depuración | 2 Intermedio | 8 |
| [Una prueba de aguja perfecta y un contrato largo](niah-is-not-enough.md) | Concepto | 2 Intermedio | 8 |
| [El ganador cambió cuando intercambiaste el orden](pairwise-position-bias.md) | Depuración | 2 Intermedio | 8 |
| [Un pass@1 de 0.6 y un pass@5 de 0.95](pass-at-k-reading.md) | Compromiso | 2 Intermedio | 8 |
| [El modelo que escribe la respuesta también la califica](same-model-judges-itself.md) | Compromiso | 2 Intermedio | 8 |
| [BLEU 28.3 en un artículo y 0.283 en otro](tokenizer-is-the-benchmark.md) | Depuración | 2 Intermedio | 8 |
| [Puntúa código generado sin una ejecución en el proceso de evaluación](code-exec-sandbox-contract.md) | Diseño | 3 Avanzado | 10 |
| [Un ECE de 0.02 con muy pocas predicciones](ece-or-brier.md) | Concepto | 3 Avanzado | 9 |
| [El juez falló al parsear y la media subió](nan-scores-raise-the-mean.md) | Depuración | 3 Avanzado | 8 |
| [Tres modelos, cincuenta tareas, un leaderboard](paired-difference-interval.md) | Diseño | 3 Avanzado | 10 |
| [La perplejidad mejora cuando el lote crece](perplexity-padding-and-shift.md) | Lectura de código | 3 Avanzado | 10 |
| [Una puerta de evaluación en cada pull request](regression-gate-ci.md) | Diseño | 3 Avanzado | 12 |
| [Dos harnesses, dos fórmulas de pass at k](two-pass-at-k-formulas.md) | Lectura de código | 3 Avanzado | 10 |
| [Barras de error para una tasa de acierto y para una media](wilson-or-bootstrap.md) | Concepto | 3 Avanzado | 8 |
| [El ganador del leaderboard es el peor en código](aggregate-hides-tradeoffs.md) | Compromiso | 4 Principal | 10 |
| [Ocho puntos tras un nuevo corpus de entrenamiento](benchmark-jump-capability-or-leak.md) | Diseño | 4 Principal | 12 |
| [Una batería de contexto largo para cada actualización del modelo](effective-context-spec-sheet.md) | Diseño | 4 Principal | 12 |
| [Construye un pipeline de evaluación offline para un modelo pequeño](eval-pipeline-take-home.md) | Tarea para casa | 4 Principal | 60 |

[Todas las fichas](../../README.md)
