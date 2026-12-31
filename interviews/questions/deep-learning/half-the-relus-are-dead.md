---
id: half-the-relus-are-dead
title: Two layers where most ReLU outputs are exactly zero
card: deep-learning
kind: debug
level: 3
roles: [applied-ai-engineer, inference-engineer, ai-evaluation-reliability-engineer]
rounds: [debugging, ml-depth]
tags: [dead-relu, activation-functions, learning-rate, debugging]
minutes: 12
lessons: [phases/03-deep-learning-core/04-activation-functions, phases/03-deep-learning-core/13-debugging-neural-networks]
manuals: []
practice: []
cheatsheet: [nn-debugging]
related: [deep-learning/sigmoid-gradient-after-ten-layers, deep-learning/zero-init-symmetry]
updated: 2026-11-03
---

Después de unos cientos de pasos con una learning rate alta, la pérdida de una red ReLU deja de caer. Registras las activaciones después de cada ReLU, y en dos capas más de la mitad de ellas son exactamente cero en cada lote. Explica qué le pasó a esas unidades, por qué no pueden volver por su cuenta, y qué cambias.

## Respuesta corta

Primero confirma que las unidades están muertas y no solo dispersas: sobre una muestra grande, una unidad muerta es cero en cada entrada. Una unidad ReLU cuya pre-activación es negativa para cada input produce cero y tiene una derivada cero, así que no recibe gradiente y sus pesos nunca se mueven de nuevo. Un update grande, empujado por la tasa de aprendizaje alta, empujó los pesos y sesgos de esas unidades lo bastante negativo como para que ningún input las traiga de vuelta. Baja la tasa de aprendizaje, re-inicializa las unidades muertas o las capas muertas, y muévete a una activación con gradiente en el lado negativo, como una variante leaky o GELU.

## Respuesta completa

### Qué es una unidad muerta

ReLU es max(0, x). Su derivada es 1 para inputs positivos y 0 en otro caso. Una unidad cuya entrada es negativa en toda muestra produce 0, pasa gradiente 0 a sus pesos, y nada más en la pérdida toca esos pesos. Está muerta por el resto del entrenamiento. La lección de activaciones reporta que entre 10 y 40 por ciento de las unidades pueden morir en una red ReLU en la práctica. El umbral de la lección de debugging es más de la mitad de ceros después de una capa ReLU: en ese punto cambia la activación o reduce la tasa de aprendizaje.

### Cómo lo hizo la tasa de aprendizaje alta

Un paso desmedido mueve el sesgo o los pesos de una unidad lejos hacia lo negativo. Después de ese paso cada input aterriza por debajo de cero. La demo de la lección de debugging construye el estado directamente llenando los pesos con -1.0 y los sesgos con -5.0, y muestra una pérdida plana con la mayoría de las activaciones en cero. Una learning rate alta llega al mismo estado por accidente.

### Distingue muerto de disperso

Algunos ceros son normales; ReLU está hecha para ser dispersa. Cuenta, sobre una muestra grande, la fracción de entradas en los que cada unidad es positiva. Muerto significa cero en todos. El detector de la lección de activaciones reporta unidades muertas, apenas vivas y sanas desde ese conteo.

### Qué cambiar

1. Baja la tasa de aprendizaje, y agrega gradient clipping para que un lote malo no pueda producir el paso de nuevo.
2. Re-inicializa los pesos de entrada de las unidades muertas con un draw de Kaiming y continúa; el resto de la red conserva su progreso. Este es el ejercicio de resurrección de neuronas muertas de la lección de debugging.
3. Cambia la activación. Un leaky ReLU mantiene una pendiente pequeña en el lado negativo, así que una unidad puede recuperarse. GELU es suave y evita la falla por completo; la lección de activaciones lo prefiere sobre la variante leaky a menos que haya una razón específica.
4. Revisa la inicialización. Un draw de Kaiming mantiene las pre-activaciones centradas al inicio, así que menos unidades empiezan la vida negativas.

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué la unidad se queda muerta en vez de derivar de vuelta? Esperado: la salida cero da gradiente cero a sus pesos, y nada más en la pérdida los toca.
- **Nivel 3:** ¿Cómo distingues una unidad muerta de una esparcidamente activa? Esperado: cuenta la fracción de entradas en los que es positiva sobre una muestra grande; muerto es cero en todos, disperso es positivo en una pequeña fracción.
- **Nivel 4:** ¿Qué enlaza la tasa de aprendizaje alta con la muerte? Esperado: un paso grande mueve el sesgo o los pesos lejos hacia lo negativo para que cada input aterrice por debajo de cero; el clipping y una rate menor acotan el paso.
- **Nivel 4:** ¿Puedes revivir las unidades muertas sin re-entrenar desde cero? Esperado: re-inicializa sus pesos de entrada con un draw de Kaiming y continúa; el resto de la red conserva su progreso.

## Respuestas equivocadas

- "Media mitad de ceros es la dispersión normal de ReLU." Algunos ceros son normales; una unidad que es cero en cada input está muerta y no contribuye nada, y la lección señala una capa por encima de media mitad de ceros.
- "Sube la learning rate para que las unidades salten de vuelta." El gradiente es cero independientemente de la rate; ningún paso las alcanza.
- "Cambia a sigmoid para evitar ceros." Sigmoid cambia unidades muertas por gradientes que se desvanecen a través de la profundidad; una variante leaky o GELU conserva los beneficios de ReLU.

## Enseñado en

La [lección de funciones de activación](../../../phases/03-deep-learning-core/04-activation-functions/) explica las unidades muertas y construye el detector, y la [lección de debugging](../../../phases/03-deep-learning-core/13-debugging-neural-networks/) reproduce la falla y fija el umbral.