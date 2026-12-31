---
id: transfusion-two-losses
title: Two losses, one transformer, one gradient step
card: multimodal
kind: concept
level: 4
roles: [applied-ai-engineer]
rounds: [ml-depth]
tags: [transfusion, two-loss, flow-matching, attention-mask]
minutes: 15
lessons: [phases/12-multimodal-ai/13-transfusion-autoregressive-diffusion, phases/12-multimodal-ai/14-show-o-discrete-diffusion-unified, phases/12-multimodal-ai/11-chameleon-early-fusion-tokens]
manuals: []
practice: []
cheatsheet: [unified-multimodal, image-generation-compared]
related: [multimodal/vq-tokenizer-ceiling, multimodal/show-o-parallel-decoding]
updated: 2026-11-03
---

Explica cómo un solo transformer puede entrenar el objetivo de texto de predicción next-token junto con una pérdida de denoising sobre imágenes en un paso de gradiente. Cubre la representación de entrada, la máscara de atención, cómo se enruta la pérdida por posición, y el problema de balance que sigue. Luego di qué cambió una arquitectura hermana.

## Respuesta corta

El texto entra como tokens discretos por la tabla de embeddings; las imágenes entran como parches continuos de 16 por 16 píxeles mediante una proyección lineal, entre etiquetas de inicio y fin de imagen. Un forward pass corre sobre la secuencia mixta, y la pérdida se escoge por posición: cross-entropy sobre la cabeza de vocabulario para posiciones de texto, y una regresión de flow-matching para parches de imagen, que predice la velocidad desde un parche ruidoso hacia el limpio en un tiempo muestreado. La máscara es block-triangular, causal sobre el texto y bidireccional entre los parches de una misma imagen, con texto atendiendo a imágenes que se cerraron antes que él y parches atendiendo al texto anterior. Ambas pérdidas hacen backpropagation por los mismos pesos, así que su magnitud relativa debe balancearse a mano; la arquitectura hermana mantiene la atención conjunta pero da a texto e imagen sus propios pesos en cada bloque.

## Respuesta completa

### La entrada

Dos clases de posiciones en una secuencia. Una posición de texto sostiene un id de token y pasa por la tabla de embeddings. Una posición de imagen sostiene un vector de parche de valor real, proyectado al tamaño oculto por una capa lineal, del modo en que un vision transformer embebe su entrada. Etiquetas marcan dónde empieza y termina una imagen.

### La máscara

```text
M[i, j] = 1 si
  i y j son texto y j <= i                            texto causal
  o i y j son parches de la misma imagen              atención bidireccional dentro de la imagen
  o i es texto, j es un parche y la imagen termina antes de i
  o i es un parche, j es texto y j precede al inicio de la imagen
```

El teacher forcing sobre texto requiere la parte causal. Una imagen es una sola instantánea, así que sus parches pueden verse todos entre sí.

### La pérdida por posición

- Texto: la cross-entropy de la cabeza de vocabulario contra el siguiente token.
- Imagen: muestrea un tiempo t, interpola entre el parche limpio y el ruido con peso t, alimenta el parche ruidoso, y regresa la velocidad, el ruido menos el parche limpio, con un error cuadrático medio.

Ambos términos se suman en una sola pérdida y un solo backward pass; el cuerpo compartido recibe ambos gradientes.

### Generación

El texto decodifica token por token. Cuando el modelo emite la etiqueta de inicio de imagen, la generación cambia a un bucle de denoising sobre los parches de imagen, condicionada en el texto hasta ahora, por unas pocas decenas de pasos, y luego vuelve al texto.

### El problema del balanceo

Las dos pérdidas viven en escalas distintas. El ejercicio de la lección plantea un mix de 70 por ciento de posiciones de texto y 30 por ciento de imagen donde la pérdida de imagen es unas diez veces la de texto en magnitud; sin pesos, una cabeza domina el gradiente compartido. Los pesos, y cualquier desajuste de schedules entre los dos objetivos, son una búsqueda por su cuenta, que es el precio de evitar un cuantizador. La recompensa es calidad de imagen por encima de un modelo discreto del mismo tamaño, de 3 a 5 puntos en la puntuación de imagen estándar en el paper.

### La hermana

El multimodal diffusion transformer detrás de un conocido generador de imágenes mantiene la atención conjunta entre modalidades pero da a texto e imagen sus propios pesos de consulta, key, value y MLP en cada bloque, entrena con rectified flow, y se envía en variantes de 2B y 8B de parámetros. Pesos separados eliminan parte de la presión de balanceo al costo de más parámetros.

### Dónde se sitúa

Los diseños de códigos discretos trocan esta plomería por una sola pérdida y un techo de tokenizer; el diseño discreto enmascarado mantiene una sola pérdida y decoding paralelo. Este diseño es la elección cuando la fidelidad es primordial y la receta de doble pérdida es aceptable.

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué los parches de imagen pueden atender bidireccionalmente cuando el texto no? Esperado: el texto se genera de izquierda a derecha bajo teacher forcing, así que un token no debe ver su objetivo; una imagen se produce como una sola instantánea, y sus parches no tienen orden.
- **Nivel 4:** ¿Cómo fijarías los pesos de pérdida? Esperado: mide la magnitud y la norma del gradiente de cada pérdida en un lote reservado, escálas a contribuciones comparables, y ajusta desde ahí contra un eval de texto y un eval de imagen juntos, porque uno puede mejorar mientras el otro retrocede.
- **Nivel 4:** ¿Qué hace el tiempo muestreado t en la pérdida de entrenamiento? Esperado: escoge cuánto ruido lleva el parche, así que el modelo aprende todo el camino del ruido al limpio; en generación cada paso se mueve a lo largo de ese camino.
- **Nivel 4:** ¿Qué cuesta y qué compra el conjunto de pesos por modalidad de la hermana? Esperado: más parámetros por bloque; compra capacidad separada para dos estadísticas de entrada muy distintas y alivia el balance, mientras la atención conjunta aún permite que las modalidades se condicionen entre sí.

## Respuestas incorrectas

- "Un transformer solo puede tener una pérdida." La pérdida es una función de las salidas por posición; enrutar una pérdida distinta a posiciones distintas es un objetivo sumado con un backward pass.
- "Usa una máscara causal en todas partes por simplicidad." La atención causal dentro de una imagen oculta parte de cada imagen de sus propios parches y daña la generación; la máscara debe ser bidireccional dentro de un bloque de imagen.
- "Las dos pérdidas se balancean solas porque comparten los pesos." Los pesos compartidos son el problema: la pérdida mayor domina el gradiente compartido hasta que las ponderas.

## Enseñado en

La [lección de Transfusion](../../../phases/12-multimodal-ai/13-transfusion-autoregressive-diffusion/) construye el trainer de doble pérdida y la máscara y nombra su diseño hermano, y la [lección de Show-o](../../../phases/12-multimodal-ai/14-show-o-discrete-diffusion-unified/) lo sitúa frente a los diseños discretos.