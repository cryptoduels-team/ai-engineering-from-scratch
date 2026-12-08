---
id: loss-drops-to-zero-no-mask
title: The loss collapses and the samples are nonsense
card: transformers
kind: debug
level: 2
roles: [applied-ai-engineer, inference-engineer, ai-data-engineer]
rounds: [debugging, coding]
tags: [causal-mask, shift-by-one, training-loss, decoder, testing]
minutes: 8
lessons: [phases/19-capstone-projects/33-multihead-self-attention, phases/19-capstone-projects/34-transformer-block, phases/07-transformers-deep-dive/07-gpt-causal-language-modeling]
manuals: []
practice: [train-char-bigram]
cheatsheet: [gpt-from-scratch-training, nn-debugging]
related: [transformers/causal-mask-minus-infinity]
updated: 2026-11-03
---

Un modelo de lenguaje nuevo solo-decoder sobre un vocabulario de 64 tokens alcanza una pérdida de entrenamiento cercana a cero tras solo unos cientos de pasos, y el texto sampleado es sin sentido. Nombra las dos causas más probables y el chequeo que las distingue.

## Respuesta corta

Sobre texto real, una pérdida muy por debajo del logaritmo del tamaño del vocabulario tan temprano, con samples sin sentido, muy probablemente significa que el modelo puede ver su propio target. O falta la máscara causal, de modo que la posición i lee el token en i más uno a través de la atención, o los targets nunca fueron desplazados, de modo que el input y el target son la misma secuencia. Chequea las attention weights: si alguna masa se sienta arriba de la diagonal la máscara se fue; si las weights son triangulares, imprime un batch y compara las columnas de input y target.

## Respuesta completa

### Cómo se ve una corrida saludable

En el primer paso la pérdida debería sentarse cerca del logaritmo del tamaño del vocabulario, ~4.16 para 64 tokens. En la tarea de repetición de la lección cae a mucho menos de 1.0 en tres épocas porque el siguiente token iguala al previo. Una pérdida que alcanza cero en texto real no es aprendizaje; es copia.

### Causa uno: la máscara

La máscara reemplaza cada entrada arriba de la diagonal de la matriz de score con menos infinito antes del softmax. Olvídala y cada posición atiende a toda la secuencia, incluyendo la respuesta. La frase de la lección: olvida la máscara y entrenas un modelo que hace trampa. Maneras comunes de perderla: el buffer de máscara se construye para el máximo contexto y nunca se rebanza a la longitud corriente, la máscara se aplica después del softmax, o la llamada de atención toma un flag que defaultea a no causal.

### Causa dos: el shift

Dados los tokens `[t1, t2, t3, t4]`, el input es `[t1, t2, t3]` y el target es `[t2, t3, t4]`. Si el loader de datos devuelve la misma ventana dos veces, el modelo aprende la identidad. La pérdida colapsa incluso con una máscara perfecta.

### Los chequeos

1. **Test de causalidad.** Perturba un token en la posición j y asegura que los outputs en las posiciones antes de j no cambian. La suite de tests de la lección fija esta propiedad.
2. **Test del triángulo.** Devuelve las attention weights de un head y confirma que el triángulo superior es exactamente cero después del softmax.
3. **Inspección del batch.** Imprime un par de input y target y confirma que el target es el input desplazado a la izquierda por uno.
4. **Chequeo sellado.** Computa la pérdida sobre texto sellado con el mismo pipeline. Un modelo que memorizó un corpus pequeño tiene una pérdida sellada alta y samples que copian el texto de entrenamiento; una filtración da samples sin sentido.

### Por qué el muestreo lo expone

Durante el entrenamiento la respuesta filtra a través del input, así que la pérdida es baja. En tiempo de muestreo el modelo no tiene nada de qué copiar, así que emite ruido. Un modelo que aprendió la tarea real es bueno en ambos.

## Seguimientos

- **Nivel 2:** ¿Qué pérdida esperas en el paso cero, y por qué? Esperado: alrededor del logaritmo del tamaño del vocabulario, ~4.16 para 64, porque un modelo aleatorio dispersa la probabilidad uniformemente.
- **Nivel 2:** ¿Cómo haces imposible el error de shift en el loader? Esperado: rebanza una ventana de longitud T más 1 y devuelve `window[:-1]` y `window[1:]` desde el mismo slice, con un test sobre un ejemplo.
- **Nivel 3:** Escribe el unit test de causalidad en una oración. Esperado: cambia el token en la posición j, corre el bloque de nuevo, y asegura que cada output antes de j queda sin cambios.
- **Nivel 3:** La máscara y el shift están bien, y la pérdida sigue sospechosamente baja. ¿Qué más filtra? Esperado: una ventana de validación que se solapa con el stream de entrenamiento, o tokens de padding contados como targets fáciles; chequea el split y la máscara de pérdida.

## Respuestas equivocadas

- "El modelo simplemente está aprendiendo rápido." Una pérdida cercana a cero en texto natural no es posible sin ver el target.
- "Agrega dropout para regularizarlo." El dropout no detiene una filtración; solo hace la copia ligeramente más ruidosa.
- "Baja la learning rate." La optimización está bien; el objetivo está roto.

## Enseñado en

El [capstone de atención](../../../phases/19-capstone-projects/33-multihead-self-attention/) y el [capstone de bloque](../../../phases/19-capstone-projects/34-transformer-block/) construyen y testean la máscara, y la [lección de modelado causal de lenguaje](../../../phases/07-transformers-deep-dive/07-gpt-causal-language-modeling/) define la pérdida shift-by-one.