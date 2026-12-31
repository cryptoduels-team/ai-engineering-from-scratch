# Ajuste posterior al entrenamiento

Archivo generado por `node scripts/interviews/validate.js --write`. No lo edites a mano.

Ajuste supervisado, ajuste por preferencias, LoRA y aprendizaje por refuerzo sobre un modelo ya entrenado.

| Pregunta | Tipo | Nivel | Minutos |
|---|---|---|---|
| [Entrena solo la cabeza o haz fine-tuning de todo el modelo](classifier-head-or-full.md) | Compromiso | 1 Inicial | 8 |
| [Cuenta los parámetros de un adaptador LoRA](lora-parameter-count.md) | Estimación | 1 Inicial | 6 |
| [Un millón de pares obtenidos por scraping o un pequeño conjunto curado](sft-data-quality-wins.md) | Compromiso | 1 Inicial | 8 |
| [Por qué la pérdida de SFT omite los tokens de instrucción](sft-loss-mask.md) | Concepto | 1 Inicial | 6 |
| [Sustituir al etiquetador humano por un modelo fundamentado](constitutional-ai-not-cheaper.md) | Concepto | 2 Intermedio | 10 |
| [¿Adónde fue a parar el modelo de recompensa en DPO?](dpo-implicit-reward.md) | Concepto | 2 Intermedio | 12 |
| [Un trainer de DPO cuya loss nunca se mueve](dpo-reference-bug.md) | Lectura de código | 2 Intermedio | 12 |
| [Una recompensa plana de GRPO y los grupos que no enseñan nada](grpo-groups-teach-nothing.md) | Depuración | 2 Intermedio | 12 |
| [Qué protege la penalización KL en RLHF](kl-penalty-purpose.md) | Concepto | 2 Intermedio | 10 |
| [Encaja un fine-tuning de 7B en una GPU de 24 GB](qlora-on-one-gpu.md) | Estimación | 2 Intermedio | 10 |
| [Por qué los modelos de recompensa aprenden de pares y no de puntuaciones](reward-model-pairwise.md) | Concepto | 2 Intermedio | 10 |
| [La GPU está inactiva y el registro de RL sigue creciendo](rl-engine-died-silent.md) | Depuración | 2 Intermedio | 10 |
| [Reutilizar la tasa de aprendizaje del preentrenamiento para SFT](sft-learning-rate-gap.md) | Concepto | 2 Intermedio | 8 |
| [El margen sube y las respuestas elegidas bajan en una ejecución de DPO](dpo-chosen-logprob-falls.md) | Depuración | 3 Avanzado | 12 |
| [¿DPO o el stack completo de RLHF para un equipo pequeño?](dpo-or-rlhf.md) | Compromiso | 3 Avanzado | 12 |
| [Elimina una causa de la brecha antes de reponderarla](gap-remove-before-reweight.md) | Compromiso | 3 Avanzado | 15 |
| [Una brecha en el paso 0 varias veces mayor que el rango saludable](logprob-gap-at-step-zero.md) | Depuración | 3 Avanzado | 12 |
| [Elige una pérdida de preferencia para cuatro tipos de datos](preference-loss-picker.md) | Diseño | 3 Avanzado | 15 |
| [La recompensa sube y las valoraciones humanas no](reward-up-humans-flat.md) | Depuración | 3 Avanzado | 12 |
| [Escribe y demuestra una recompensa personalizada para GRPO](rl-custom-reward-take-home.md) | Tarea para casa | 3 Avanzado | 30 |
| [Revisa una aceleración de RL afirmada antes de que se convierta en el valor por defecto](rl-report-a-change.md) | Diseño | 3 Avanzado | 12 |
| [Diseña el rollout asíncrono de RL y controla la antigüedad de las muestras](async-rl-sample-age.md) | Diseño | 4 Principal | 15 |
| [¿Eliminar el modelo de recompensa acaba con el reward hacking?](daa-still-overoptimize.md) | Concepto | 4 Principal | 12 |
| [Planifica el ajuste de un asistente de soporte](post-training-pipeline-take-home.md) | Tarea para casa | 4 Principal | 45 |

[Todas las fichas](../../README.md)
