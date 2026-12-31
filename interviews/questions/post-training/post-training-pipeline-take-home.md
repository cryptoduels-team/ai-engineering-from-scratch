---
id: post-training-pipeline-take-home
title: Plan the post-training of a support assistant
card: post-training
kind: take-home
level: 4
roles: [applied-ai-engineer, forward-deployed-ai-engineer]
rounds: [take-home, system-design]
tags: [sft, dpo, qlora, pipeline, evaluation]
minutes: 45
lessons: [phases/10-llms-from-scratch/06-instruction-tuning-sft, phases/11-llm-engineering/08-fine-tuning-lora, phases/10-llms-from-scratch/08-dpo, phases/09-reinforcement-learning/09-reward-modeling-rlhf, phases/19-capstone-projects/39-instruction-tuning-sft, phases/19-capstone-projects/40-dpo-from-scratch]
manuals: []
practice: [dpo-loss, lora-forward]
cheatsheet: [llm-pipeline-capstone, rlhf-dpo, lora-fine-tuning]
related: [post-training/dpo-or-rlhf, post-training/qlora-on-one-gpu, post-training/sft-learning-rate-gap]
updated: 2026-11-03
---

Take-home. Una empresa quiere un asistente de soporte construido desde un modelo base abierto de 8B. Tienen unas 50,000 conversaciones pasadas de soporte con calificaciones de clientes, dos GPUs de 24 GB, y tres semanas. Escribe el plan de post-entrenamiento en una página: las etapas, los datos de cada etapa, las settings con las que arrancas, qué mides después de cada etapa, y los tres modos de falla contra los que te resguardas.

## Respuesta corta

Tres etapas: primero, SFT con QLoRA sobre las conversaciones mejor calificadas en un chat template con la pérdida enmascarada a los turnos del asistente, con una tasa de aprendizaje bajo durante una a tres épocas con un pocos por ciento de texto crudo mezclado, medido por pérdida de instrucciones reservada, deriva de texto crudo y una lectura de muestras. Segundo, DPO contra el checkpoint SFT como referencia congelada, sobre pares construidos de respuestas alta y baja calificadas al mismo prompt con un beta conservador, medido por un eval ciego por pares y la log-probabilidad absoluta del chosen, no el margen de entrenamiento. Tercero, una puerta de lanzamiento: un set fijo de prompts evaluado a ciegas, un set de rechazos, y una comparación con el modelo base en tareas que los datos nunca cubrieron. Las guardas son el olvido catastrófico, las explotaciones de longitud y acuerdo en las calificaciones, y la sobreoptimización del proxy de preferencia.

## Respuesta completa

### Etapa 0: datos

- Convierte cada conversación a un solo chat template, con un system prompt fijo.
- Set de SFT: las respuestas mejor calificadas, filtradas por longitud, diversidad de vocabulario y una ratio limpia instrucción-a-respuesta. Decenas de miles de ejemplos limpios bastan; la etapa SFT de referencia en la lección usó unas 27,000.
- Set de preferencia: para prompts con una respuesta alta calificada y una baja calificada, construye tríos de prompt, chosen y rejected. Donde los datos sean escasos, muestrea el lado rejected desde el modelo SFT, para que los pares sean in-distribution para la referencia. Un evaluador o un juez debe confirmar que cada respuesta sampleada es peor que la chosen antes de que sea un par, porque el modelo SFT entrenado con respuestas mejor calificadas y sus samples pueden ser igual de buenos. Apunta a los 5,000 a 20,000 pares donde DPO funciona bien.
- Un set de eval ciego de prompts nunca usados en entrenamiento, más un set de olvido de tareas fuera de soporte, como código corto y aritmética.

### Etapa 1: SFT con QLoRA

Dos tarjetas de 24 GB no sostienen un update completo de este modelo; un update completo de 7B necesita unos 56 GB con gradientes y estados de optimizer. QLoRA mantiene la base en 4-bit y entrena adapters de rank 16 en las proyecciones de atención en unos 6 GB, así que cada tarjeta corre su propio experimento.

Arranca desde: la tasa de aprendizaje de SFT de la lección de 2e-5 para un update completo, con una tasa más alta para adapters como muestra el trainer de la lección de LoRA; una a tres épocas; de 2 a 5 por ciento de texto crudo de preentrenamiento mezclado en los lotes.

Mide: pérdida de instrucciones reservada, pérdida de texto crudo antes y después con un presupuesto de subida de 10 a 15 por ciento, exact match en las tareas templated donde aplica, y una lectura de cincuenta muestras.

### Etapa 2: DPO

Referencia: el checkpoint SFT fusionado, congelado. Política: una copia con adapters frescos. Beta en el rango de 0.1 a 0.3, unas pocas épocas, y las cuatro log-probabilidades por par solo sobre los tokens de respuesta.

Mide: un eval ciego por pares contra el modelo SFT en los prompts reservados, el margen de reward implícita, la log-probabilidad absoluta del chosen, la longitud de respuesta por checkpoint, y el set de olvido otra vez. Para en el eval, no en el margen.

### Etapa 3: puerta de lanzamiento

- Un set fijo de prompts evaluado a ciegas por personas, contra el checkpoint SFT y la base.
- Un set de rechazos y seguridad con el comportamiento esperado escrito.
- El set de olvido.
- Adapters mantenidos separados para un rollback; un merge solo para el artefacto que se envía.

### Las tres guardas

1. Olvido catastrófico: tasa baja, entrenamiento corto, un mix de preentrenamiento, y un presupuesto de pérdida de texto crudo.
2. Explotaciones de la señal de calificación: a los evaluadores les gustaban las respuestas largas y complacientes, así que vigila la longitud y el acuerdo con la premisa, y filtra pares donde solo la longitud los separa.
3. Sobreoptimización del proxy: la razón de DPO puede empujarse fuera de los datos, así que para temprano en el eval ciego y mantén beta conservador.

### Schedule

Semana uno: datos y SFT. Semana dos: DPO y el primer eval ciego. Semana tres: la puerta, una segunda semilla de la mejor configuración, y el plan de rollback.

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué DPO y no un reward model con PPO aquí? Esperado: decenas de miles de pares, dos GPUs pequeñas y tres semanas calzan con el régimen de DPO; un reward model y PPO necesitan tres loops y más memoria.
- **Nivel 4:** Las calificaciones son de una a cinco estrellas sobre respuestas individuales, no pares. ¿Qué cambia? Esperado: construye pares solo donde un prompt tiene respuestas en los dos extremos de la escala, o usa la pérdida sin pares que funciona con etiquetas buenas y malas y conserva los pares para el eval.
- **Nivel 4:** ¿Cómo pruebas que la etapa de DPO no degradó el comportamiento del SFT? Esperado: el eval ciego por pares contra el checkpoint SFT, el set de olvido, y la log-probabilidad absoluta del chosen; un margen que crece mientras esos caen es una señal de parada.
- **Nivel 4:** ¿Qué te haría añadir una etapa de RL con un verificador? Esperado: una parte de la tarea con una respuesta verificable, como un número de orden correcto o un fragmento de código que pasa, donde una reward binaria y advantages relativos al grupo dan una señal que las calificaciones no dan.

## Respuestas incorrectas

- "Sáltate SFT y corre DPO sobre el modelo base." DPO necesita una referencia que ya siga instrucciones; la pérdida de etapa única es otro método, y los pares del modelo base están fuera de distribución.
- "Haz fine-tuning completo del modelo 8B a través de las dos GPUs." Un update completo de un modelo de este tamaño necesita unos 56 GB con los estados de optimizer; dos tarjetas de 24 GB lo sostienen solo con adapters y una base de 4-bit.
- "Usa las calificaciones de estrellas como reward y corre PPO." Una regresión sobre scores absolutos es la etiqueta débil contra la que advierten las lecciones, y el stack completo no cabe en el compute ni en el timeline.

## Enseñado en

La [lección de SFT](../../../phases/10-llms-from-scratch/06-instruction-tuning-sft/) fija los datos y settings de SFT, la [lección de LoRA](../../../phases/11-llm-engineering/08-fine-tuning-lora/) dimensiona la memoria de QLoRA, la [lección de DPO](../../../phases/10-llms-from-scratch/08-dpo/) da el rango de beta y el eval, y la [lección de reward modeling](../../../phases/09-reinforcement-learning/09-reward-modeling-rlhf/) lista las guardas de sobreoptimización.