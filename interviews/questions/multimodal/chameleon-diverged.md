---
id: chameleon-diverged
title: An early-fusion run that diverges at scale
card: multimodal
kind: debug
level: 3
roles: [applied-ai-engineer, inference-engineer]
rounds: [debugging, ml-depth]
tags: [early-fusion, training-stability, qk-norm, divergence]
minutes: 12
lessons: [phases/12-multimodal-ai/11-chameleon-early-fusion-tokens, phases/12-multimodal-ai/13-transfusion-autoregressive-diffusion]
manuals: []
practice: []
cheatsheet: [unified-multimodal]
related: [multimodal/vq-tokenizer-ceiling]
updated: 2026-11-03
---

Entrenas un modelo early-fusion sobre códigos de texto e imagen intercalados. Las ejecuciones pequeñas van bien, pero en la ejecución grande la pérdida tiene picos y diverge con el tiempo, y las puntuaciones de atención crecen capa tras capa. ¿Qué está pasando, y qué cambió la receta publicada para que una ejecución así converja?

## Respuesta corta

El entrenamiento early-fusion a escala es inestable porque los códigos de imagen y los tokens de texto comparten un softmax y un residual stream, y sus gradientes y normas difieren; los logits de atención crecen con la profundidad hasta que el softmax satura y la pérdida explota. La receta publicada a 34 mil millones de parámetros divergió en varios checkpoints sin tres cambios: la normalización de las proyecciones de consulta y key antes del producto punto, el dropout después de cada suma residual y no solo después de la atención y el MLP, y la pre-normalización en la rama residual más una normalización adicional en la skip connection del último bloque. La receta de entrenamiento aporta tanto como la arquitectura.

## Respuesta completa

### La firma

Crecimiento de las normas. Los vectores de consulta y key crecen en magnitud a través de las capas, los logits de atención crecen con ellos, el softmax se convierte en algo cercano a one-hot y los gradientes se vuelven picudos. Las ejecuciones pequeñas no alcanzan la profundidad ni la cantidad de pasos donde esto se acumula; la ejecución grande sí.

### Por qué el early fusion lo empeora

Un vocabulario compartido de 65,536 entradas contiene los tokens de texto y 8192 códigos de imagen, y una imagen son 1024 códigos en fila. Las secuencias largas de códigos de imagen llevan gradientes en una escala distinta a la del texto, y pueden dominar una actualización. Las dos modalidades además ocupan regiones diferentes del espacio oculto, lo que empuja las normas hacia extremos opuestos.

### Los tres cambios

1. QK-Norm. Aplica layer normalization a las proyecciones de consulta y key dentro de la atención, antes del producto punto. Acota la magnitud del logit a cada profundidad, y varios modelos grandes posteriores lo adoptaron.
2. Ubicación del dropout. Dropout después de cada suma residual, no solo después de la atención y después del MLP. Más regularización allí donde los gradientes de códigos de imagen pueden dominar.
3. Orden de las normalizaciones. Pre-normalización en la rama residual, que es lo estándar, más una normalización adicional en la skip connection del último bloque, que estabiliza el flujo de gradiente en la capa final.

### Cómo lo confirmarías en tu ejecución

- Registra la norma de las consultas y keys y el logit máximo de atención por capa durante el entrenamiento; la divergencia debería seguir al crecimiento en las capas profundas.
- Registra la norma del gradiente dividida por la modalidad del token; un dominio de los gradientes de códigos de imagen apunta al segundo cambio.
- Reinicia desde un checkpoint antes del pico con QK-Norm activado, y compara las curvas de logit.

### La familia alternativa

Un diseño continuo que entrena una pérdida de difusión sobre parches de imagen junto a la pérdida de texto evita el softmax compartido sobre códigos de imagen, pero tiene un problema de balance propio: las dos pérdidas viven en escalas distintas, y los pesos entre ellas son una búsqueda por su cuenta.

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué normalizar las consultas y keys acota los logits? Esperado: el producto punto de dos vectores normalizados está acotado por su escala, así que los logits no pueden crecer sin límite a medida que crece el residual stream.
- **Nivel 3:** ¿Por qué no bajar la tasa de aprendizaje en vez de eso? Esperado: una tasa más baja frena el crecimiento pero no elimina el mecanismo; las normas siguen derivando con la profundidad, y la ejecución paga en pasos un problema que la normalización elimina.
- **Nivel 4:** ¿Qué reportó el paper a 34B sin los cambios? Esperado: divergencia repetida en varios checkpoints, impulsada por el crecimiento de los logits de atención, una explosión de normas, que los tres cambios eliminaron.
- **Nivel 4:** ¿Cómo el diseño continuo de doble pérdida cambia este problema por otro? Esperado: elimina el softmax compartido sobre códigos de imagen pero introduce dos pérdidas de magnitud distinta, donde una cabeza puede dominar sin pesos de pérdida y schedules cuidados.

## Respuestas incorrectas

- "El early fusion es inestable por naturaleza; usa modelos más pequeños." La receta publicada convergió a 34B con los tres cambios; la inestabilidad es un problema de receta.
- "Clipea los gradientes más fuerte." El clipping acota la actualización, no el crecimiento del logit que causa la saturación; las normas siguen derivando bajo un clip.
- "Usa post-normalización en todas partes; es más estable." La receta mantuvo la pre-normalización en la rama residual y añadió normalización donde crecían las normas: las consultas, las claves y la skip del último bloque.

## Enseñado en

La [lección de Chameleon](../../../phases/12-multimodal-ai/11-chameleon-early-fusion-tokens/) documenta los tres cambios de estabilidad y la divergencia a escala, y la [lección de Transfusion](../../../phases/12-multimodal-ai/13-transfusion-autoregressive-diffusion/) da la alternativa continua y su propio problema de balance.