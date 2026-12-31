---
id: bfloat16-or-float16-for-training
title: Pick a 16-bit format for training and one for inference
card: math-classical-ml
kind: tradeoff
level: 3
roles: [inference-engineer, applied-ai-engineer, ai-data-engineer]
rounds: [ml-depth, system-design]
tags: [numerical-stability, bfloat16, float16, mixed-precision, loss-scaling]
minutes: 12
lessons: [phases/01-math-foundations/13-numerical-stability]
manuals: []
practice: []
cheatsheet: [information-numerics]
related: [math-classical-ml/variance-of-large-numbers, math-classical-ml/softmax-inf-at-large-logits]
updated: 2026-11-03
---

Tu stack de entrenamiento puede correr en float16 o en bfloat16. Un compañero escoge float16 porque conserva más dígitos. ¿Qué formato escoges para entrenamiento, cuál para inferencia, y qué mecanismo extra necesita uno de ellos?

## Respuesta corta

Escoge bfloat16 para entrenamiento. Tiene el mismo exponente de 8 bits que float32, así que cubre el mismo rango hasta unos 3.4e38, y las activaciones, los logits y los gradientes que se disparan pasado 65,504 no hacen overflow. float16 tiene 10 bits de mantisa y más precisión, pero su exponente de 5 bits se topa en 65,504 y hace underflow de gradientes por debajo de unos 6e-8, así que necesita loss scaling para entrenar. Para inferencia, donde los valores están acotados y la precisión importa más, float16 es la elección usual.

## Respuesta completa

### Los dos layouts

```text
float16:   [1 sign] [5 exponent]  [10 mantissa]   max about 65,504
bfloat16:  [1 sign] [8 exponent]  [7 mantissa]    max about 3.4e38
```

La mantisa fija la precisión, el exponente fija el rango. El entrenamiento necesita rango: un spike de loss, un logit grande o un gradiente diminuto viven todos lejos de 1. Los valores de inferencia están acotados por los pesos entrenados, así que los tres bits de mantisa extra de float16 valen más ahí.

### Qué se tuerce en float16

- Overflow: una activación por encima de 65,504 se vuelve inf, y inf envenena todo valor aguas abajo.
- Underflow: los gradientes suelen andar por 1e-8 o menos, y float16 redondea a cero cualquier cosa por debajo de unos 6e-8. Los pesos dejan de moverse, sin ningún error.

### Escalado de la pérdida

La precisión mixta mantiene una copia master en float32 de los pesos, corre los passes forward y backward en el formato de 16 bits, y computa la pérdida en float32. Para mantener los gradientes float16 por encima del piso de underflow, multiplica la pérdida por una constante grande como 1024 antes del backward, así que cada gradiente es 1024 veces más grande, luego divide los gradientes por la misma constante antes del update. El update no cambia. El dynamic loss scaling empieza alto, en 65536 en la lección, reduce la escala a la mitad en el primer gradiente inf, y la duplica de nuevo tras una racha de pasos limpios.

### Por qué bfloat16 se salta la mayor parte de esto

bfloat16 son los 16 bits altos de un float32: suelta los bits bajos de la mantisa y el exponente queda sin cambio. Su rango cubre el espectro de gradientes, así que el loss scaling usualmente es innecesario, y la conversión es una truncación. El costo es la precisión: unos 2 a 3 dígitos decimales, contra 3 a 4 para float16.

### Síntomas que apuntan aquí

La lista de bugs de la lección tiene tres entradas con esta causa: precisión de validación de 1 a 3 por ciento por debajo del paper tras pasarse a float16, normas de gradiente de 0.0 en algunas capas, y una ejecución que diverge tras moverse de float32 a float16. Los arreglos son loss scaling o bfloat16.

## Seguimientos

- **Nivel 3:** ¿Por qué los gradientes pequeños se desvanecen en float16 y no en bfloat16? Esperado: los valores normales más pequeños de float16 se sitúan cerca de 6e-8 y gradientes más pequeños redondean a 0; el exponente de bfloat16 alcanza el rango de float32.
- **Nivel 3:** ¿Qué hace el dynamic loss scaling cuando un gradiente se vuelve inf? Esperado: salta el paso, reduce la escala a la mitad, y la duplica de nuevo tras una racha de pasos limpios.
- **Nivel 4:** Te moviste de float32 a float16 y la precisión de validación cayó unos cuantos por ciento sin ningún error. ¿Qué pasó? Esperado: el underflow de gradientes puso a cero updates pequeños; habilita loss scaling o pásate a bfloat16.
- **Nivel 4:** ¿Por qué bfloat16 es barato de convertir desde float32? Esperado: son los 16 bits altos de un float32, así que la conversión suelta los bits bajos de la mantisa y el exponente queda sin cambio.

## Respuestas incorrectas

- "Más bits de mantisa significa mejor entrenamiento, así que gana float16." El entrenamiento está limitado por el rango; un spike de logit pasado 65,504 se vuelve inf en float16 y está bien en bfloat16.
- "Loss scaling cambia el resultado del entrenamiento." Dividir los gradientes por el mismo factor antes del update da el mismo update; la escala solo eleva los valores pequeños por encima del piso de underflow.
- "Usa bfloat16 en todas partes, inferencia incluida." Los valores de inferencia están acotados y la precisión extra de float16 ayuda ahí; la lección hace de float16 el valor predeterminado de inferencia.

## Enseñado en

La [lección de estabilidad numérica](../../../phases/01-math-foundations/13-numerical-stability/) compara los formatos, explica loss scaling, y lista los bugs de precisión mixta.