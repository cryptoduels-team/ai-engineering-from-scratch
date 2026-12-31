---
name: skill-perceptron
description: Entiende el patrón del perceptrón y cuándo usar arquitecturas de una capa frente a multicapa
version: 1.0.0
phase: 3
lesson: 1
tags: [perceptron, neural-networks, classification, deep-learning]
---

# El patrón del perceptrón

Un perceptrón calcula una suma ponderada de las entradas más un sesgo y luego aplica una función escalón para producir una salida binaria. Es la unidad fundamental de las redes neuronales.

```
output = step(w1*x1 + w2*x2 + ... + wn*xn + bias)
```

## Cuándo basta un solo perceptrón

- El problema es linealmente separable: una línea recta (o hiperplano) puede dividir las dos clases
- Puertas lógicas: AND, OR, NOT, NAND
- Decisiones simples por umbral: «¿la puntuación supera X?»
- Clasificadores binarios sobre datos que se agrupan en dos regiones que no se solapan

## Cuándo necesitas varias capas

- El problema no es linealmente separable: ninguna línea recta puede separar las clases
- Los problemas XOR y de paridad
- Cualquier tarea que requiera razonamiento «esto pero no aquello» (combinaciones de condiciones)
- Clasificación del mundo real: imágenes, texto, audio, casi siempre no lineal

## Lista de comprobación para decidir

1. Grafica o inspecciona tus datos. ¿Puedes dibujar una única frontera recta entre las clases?
   - Sí: un solo perceptrón funciona
   - No: necesitas al menos dos capas
2. ¿Se puede descomponer el problema en AND/OR de decisiones lineales más simples?
   - Esta descomposición te dice la estructura mínima de la red
   - XOR = (A OR B) AND (NOT (A AND B)) = 3 perceptrones en 2 capas
3. Para problemas con más de dos clases, necesitas un nodo de salida por clase

## La regla de entrenamiento

```
error = expected - predicted
weight_new = weight_old + learning_rate * error * input
bias_new = bias_old + learning_rate * error
```

Si la predicción es correcta, nada cambia. Si es errónea, los pesos se desplazan para reducir el error. Esto solo funciona con perceptrones de una capa. Las redes multicapa requieren retropropagación.

## Errores comunes

- Intentar aprender patrones no lineales con un solo perceptrón (nunca convergerá)
- Fijar la tasa de aprendizaje demasiado alta (los pesos oscilan) o demasiado baja (el entrenamiento tarda una eternidad)
- Olvidar el término de sesgo (sin él, la frontera de decisión debe pasar por el origen)
- Confundir la convergencia del perceptrón (garantizada para datos linealmente separables) con la convergencia general de una red neuronal (no garantizada)
