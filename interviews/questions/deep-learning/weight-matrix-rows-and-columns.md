---
id: weight-matrix-rows-and-columns
title: Read the shapes of a 2-3-1 network from its Layer class
card: deep-learning
kind: code-reading
level: 2
roles: [applied-ai-engineer, ai-data-engineer, inference-engineer]
rounds: [coding, screen]
tags: [forward-pass, shapes, weight-matrix, debugging]
minutes: 8
lessons: [phases/03-deep-learning-core/02-multi-layer-networks]
manuals: []
practice: []
cheatsheet: [neural-net-basics]
related: [deep-learning/xor-needs-a-hidden-layer, deep-learning/missing-zero-grad]
updated: 2026-11-03
---

Esta clase Layer viene de un forward pass en Python puro.

```python
class Layer:
    def __init__(self, n_inputs, n_neurons, weights=None, biases=None):
        if weights is not None:
            self.weights = weights
        else:
            self.weights = [
                [random.uniform(-1, 1) for _ in range(n_inputs)]
                for _ in range(n_neurons)
            ]
        self.biases = biases if biases is not None else [0.0] * n_neurons

    def forward(self, inputs):
        self.last_output = []
        for neuron_idx in range(len(self.weights)):
            z = sum(w * x for w, x in zip(self.weights[neuron_idx], inputs))
            z += self.biases[neuron_idx]
            self.last_output.append(sigmoid(z))
        return self.last_output
```

Para una red 2-3-1, da la forma de cada matriz de pesos y sesgo. Luego di qué pasa cuando alguien construye la capa oculta como `Layer(n_inputs=3, n_neurons=2)` por error.

## Respuesta corta

Los pesos ocultos forman una matriz de 3 por 2, una fila por neurona y una columna por entrada, con un sesgo de longitud 3; los pesos de salida forman una matriz de 1 por 3 con un sesgo de longitud 1. La llamada invertida construye una matriz de 2 por 3: zip empareja los tres pesos de cada fila con los dos inputs y se detiene en el más corto, la capa retorna dos valores en vez de tres, y el zip de la capa de salida trunca de nuevo. Nada lanza una excepción, y la red computa la función equivocada.

## Respuesta completa

### La regla y la tabla

La matriz de pesos de una capa tiene forma (neuronas en esta capa, neuronas en la capa previa). Las filas coinciden con la capa actual, las columnas con la previa.

| Paso | Operación | Formas | Resultado |
|---|---|---|---|
| Input | x | | (2,) |
| Oculto lineal | W1 x + b1 | W1 (3, 2), b1 (3,) | (3,) |
| Oculto activación | sigmoid | | (3,) |
| Salida lineal | W2 h + b2 | W2 (1, 3), b2 (1,) | (1,) |
| Salida activación | sigmoid | | (1,) |

En la clase, `len(self.weights)` es el conteo de neuronas y cada fila tiene `n_inputs` entradas. El bucle del forward computa un producto punto por fila, suma el sesgo de esa fila, y aplica el sigmoid. La salida de una capa es la lista de entradas de la siguiente.

### Qué hace la llamada invertida

`Layer(n_inputs=3, n_neurons=2)` asigna dos filas de tres pesos. El forward pass recibe una entrada de dos elementos. El zip de Python se detiene en la secuencia más corta, así que cada fila usa solo sus dos primeros pesos y el tercero se ignora. La capa retorna dos valores. La capa de salida se construyó para tres entradas, así que su zip descarta un peso también. Sin excepción, sin advertencia, y un modelo cuyos parámetros están parcialmente muertos. Una biblioteca de matrices lanzaría un error por el desajuste de tamaño interno; este loop no, que es por lo que la lección llama al seguimiento de formas la habilidad de debugging más importante en deep learning.

### Haz que falle en voz alta

Agrega una aserción en forward de que la longitud del input iguala el número de columnas, o deja que la clase Network revise que el conteo de entrada de cada capa iguala el conteo de neuronas de la capa previa cuando se construye.

## Preguntas de seguimiento

- **Nivel 2:** ¿Cuántos parámetros tiene la red 2-3-1? Esperado: nueve en la capa oculta, seis pesos y tres sesgos, y cuatro en la capa de salida, tres pesos y un sesgo.
- **Nivel 2:** ¿Por qué el bucle no lanza un error con las formas invertidas? Esperado: zip se detiene en la secuencia más corta, así que los pesos extra se ignoran y no ocurre ningún error; una biblioteca de matrices lanzaría un error por el desajuste.
- **Nivel 3:** ¿Dónde pones una comprobación para que el bug falle de inmediato? Esperado: una aserción en forward de que la longitud del input iguala el conteo de columnas, o una comprobación de formas entre capas cuando se construye la Network.
- **Nivel 3:** Un modelo de texto tiene un estado oculto de 768 de ancho y su entrada es un token id. ¿La regla sigue en pie? Esperado: sí; el embedding mapea el token a un vector de 768, y cada matriz posterior tiene filas iguales a su propio ancho y columnas iguales al ancho previo.

## Respuestas equivocadas

- "La matriz de pesos es inputs por neuronas, así que 2 por 3 para la capa oculta." En esta clase cada fila sostiene los pesos de una neurona a través de todos los inputs, así que la matriz es neuronas por entradas.
- "Una forma equivocada siempre lanza un error." Un matmul de biblioteca lanza; este loop con zip no, y un framework puede hacer broadcast de una forma equivocada en silencio.
- "Hay un sesgo por input." Un sesgo pertenece a una neurona, así que hay uno por salida de la capa.

## Enseñado en

La [lección de redes multi-capas](../../../phases/03-deep-learning-core/02-multi-layer-networks/) construye esta clase Layer y traza las dimensiones de la red 2-3-1.