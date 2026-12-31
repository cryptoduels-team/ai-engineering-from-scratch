---
id: inverted-dropout-scale
title: Why the dropout mask holds 1 over (1 minus p)
card: deep-learning
kind: code-reading
level: 2
roles: [applied-ai-engineer, inference-engineer, ai-data-engineer]
rounds: [coding, ml-depth]
tags: [dropout, regularization, backward-pass, eval-mode]
minutes: 8
lessons: [phases/03-deep-learning-core/07-regularization, phases/03-deep-learning-core/10-mini-framework]
manuals: []
practice: [inverted-dropout]
cheatsheet: [deep-learning-training]
related: [deep-learning/train-mode-and-eval-mode, deep-learning/layernorm-not-batchnorm]
updated: 2026-11-03
---

Este módulo de dropout viene de un mini framework.

```python
class Dropout(Module):
    def __init__(self, p=0.5):
        super().__init__()
        self.p = p
        self.mask = None

    def forward(self, x):
        if not self.training:
            return x
        self.mask = [0.0 if random.random() < self.p else 1.0 / (1 - self.p) for _ in x]
        return [v * m for v, m in zip(x, self.mask)]

    def backward(self, grad):
        if self.mask is None:
            return grad
        return [g * m for g, m in zip(grad, self.mask)]
```

¿Por qué las entradas conservadas del mask sostienen 1 sobre (1 menos p) en vez de 1, y por qué backward reutiliza el mismo mask? ¿Qué cambiaría si el forward conservara 1 y el escalado se moviera a tiempo de evaluación?

## Respuesta corta

Cada unidad se pone en cero con probabilidad p, así que el valor esperado de una unidad cae a (1 - p) veces su original. Dividir las unidades conservadas por (1 - p) restaura esa expectativa durante el entrenamiento, así que la evaluación corre la red plana sin cambio. Backward multiplica por el mismo mask porque el forward fue un scale por unidad, y la derivada de un scale es el scale. Mover el factor a tiempo de evaluación también funciona, pero entonces toda ruta de inferencia debe conocer la rate de dropout.

## Respuesta completa

### El argumento de la expectativa

Una entrada del mask es 0 con probabilidad p y 1 sobre (1 - p) en otro caso. Su valor esperado es (1 - p) por 1 sobre (1 - p), que es 1. Así que la salida esperada de cada unidad en entrenamiento iguala su salida con dropout apagado. La red ve la misma escala en ambos modos, y la ruta de evaluación no tiene código de dropout en absoluto. La lección lo llama inverted dropout. La forma original mantenía el mask en 1 y multiplicaba por (1 - p) en tiempo de prueba, lo que obliga al código de inferencia a conocer p.

### El backward pass

Dropout es un scale elemento a elemento por el mask. El gradiente de la entrada es el gradiente de la salida por el mismo mask: las unidades tiradas reciben 0, las conservadas reciben el gradiente escalado por 1 sobre (1 - p). El mask debe ser el del forward pass emparejado, porque el backward pass diferencia la función que corrió en el forward. Un mask nuevo pasaría gradiente a unidades que estaban apagadas y escalaría las que estaban encendidas. La guarda de un mask faltante cubre solo una llamada de backward antes de cualquier forward de entrenamiento. La rama de evaluación retorna antes de cambiar el mask, así que una llamada de backward después de un forward de evaluación reutiliza el mask del último forward de entrenamiento.

### Qué compra el dropout

Poner en cero unidades aleatorias detiene a las neuronas de depender de que otras neuronas específicas estén presentes, lo que la lección llama co-adaptación. Cada mask selecciona una subred, así que el entrenamiento muestrea de unas 2 a la N subredes de N unidades, y la evaluación las promedia en un solo pase corriendo la red completa en la expectativa escalada. Rates por defecto: 0.1 para transformers, 0.5 para MLPs, 0.2 a 0.3 para CNNs. Una p más alta es regularización más fuerte y más riesgo de underfitting.

## Preguntas de seguimiento

- **Nivel 2:** ¿Qué gradiente recibe una unidad tirada? Esperado: cero, porque su entrada de mask es 0.
- **Nivel 2:** ¿Por qué backward debe usar el mask del mismo forward pass? Esperado: el backward pass diferencia la función que corrió en el forward; un mask nuevo escalaría mal las unidades activas y pasaría gradiente a las inactivas.
- **Nivel 3:** ¿Cuál es la lectura de ensemble del dropout? Esperado: cada mask define una subred, así que el entrenamiento muestrea de unas 2 a la N subredes, y la evaluación las promedia corriendo la red completa en la expectativa escalada.
- **Nivel 3:** ¿Qué rate da la lección para un transformer, y por qué es menor que la de un MLP? Esperado: 0.1 contra 0.5; una rate más alta es regularización más fuerte con más riesgo de underfitting, y el valor por defecto del transformer es el más ligero.

## Respuestas equivocadas

- "El scale hace que las salidas sumen uno." Restaura el valor esperado de cada unidad, no una suma.
- "Backward debería dibujar un mask nuevo para exploración." El backward pass diferencia la función que corrió en el forward; un mask distinto da el gradiente de una función distinta.
- "En modo de evaluación multiplica también por (1 - p)." Con inverted dropout el escalado ya ocurrió en entrenamiento; escalar de nuevo en evaluación encoge cada activación.

## Enseñado en

La [lección de regularización](../../../phases/03-deep-learning-core/07-regularization/) deriva el inverted dropout, y la [lección del mini framework](../../../phases/03-deep-learning-core/10-mini-framework/) lo convierte en este módulo.