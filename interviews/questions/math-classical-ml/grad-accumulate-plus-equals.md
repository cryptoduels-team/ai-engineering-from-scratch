---
id: grad-accumulate-plus-equals
title: Why autograd adds gradients instead of setting them
card: math-classical-ml
kind: code-reading
level: 2
roles: [applied-ai-engineer, ai-data-engineer, inference-engineer]
rounds: [coding, ml-depth]
tags: [autodiff, chain-rule, gradient-accumulation, gradient-checking]
minutes: 8
lessons: [phases/01-math-foundations/05-chain-rule-and-autodiff]
manuals: []
practice: [mlp-backprop]
cheatsheet: [calculus-optimization]
related: [math-classical-ml/reverse-mode-one-pass, math-classical-ml/gradient-check-step-size]
updated: 2026-11-03
---

Esta es la operación de multiplicación de un pequeño motor de autograd.

```python
def __mul__(self, other):
    other = other if isinstance(other, Value) else Value(other)
    out = Value(self.data * other.data, (self, other), '*')
    def _backward():
        self.grad += other.data * out.grad
        other.grad += self.data * out.grad
    out._backward = _backward
    return out
```

Un colaborador reemplaza ambos `+=` por `=`, con el comentario de que un gradiente debería fijarse, no sumarse. El bucle de entrenamiento XOR sigue corriendo y la pérdida sigue bajando. ¿Qué rompió el cambio, y cómo lo demuestras en un test pequeño?

## Respuesta corta

Un valor que alimenta dos o más operaciones recibe un gradiente de cada consumidor, y la regla de la cadena dice que esas contribuciones se suman. Con asignación, el último consumidor en correr sobreescribe a los otros, así que cada nodo compartido recibe un gradiente equivocado, incluidos cada peso que la pérdida sumada usa una vez por muestra. Una comprobación numérica de gradiente expone el error en una llamada.

## Respuesta completa

### Qué dice la regla de la cadena sobre los nodos compartidos

Cuando y depende de x a través de dos caminos, la derivada de y con respecto a x es la suma de las derivadas a lo largo de cada camino. En el motor, un nodo usado dos veces tiene dos closures que escriben en su `grad`. El orden topológico corre a cada consumidor antes de que el nodo pase su gradiente a sus propios hijos, así que corren ambos closures, y el segundo debe sumar al primero.

### Por qué el bucle aun corría

En el bucle XOR la pérdida es la suma de cuatro errores al cuadrado, uno por muestra, y cada peso participa en los cuatro forward passes. Con asignación, cada peso conserva solo la contribución de la muestra que corrió al final. Eso sigue siendo una dirección que a menudo apunta cuesta abajo, así que la pérdida se mueve. El gradiente está mal para cada parámetro aun así.

### La prueba de una línea

```python
x = Value(3.0)
y = x * x
y.backward()
```

Aquí `self` y `other` son el mismo objeto. El gradiente correcto de x al cuadrado en 3 es 6.0. Los dos closures suman 3.0 cada uno, lo que da 6.0. Con asignación el resultado es 3.0. El `gradient_check` de la lección hace el mismo trabajo para cualquier expresión: compara el motor con una diferencia finita centrada y reporta la diferencia, que debe estar muy por debajo de 1e-5.

### El otro lado de la misma regla

Como los gradientes se suman, el bucle de entrenamiento debe poner cada `grad` de vuelta en 0.0 antes de cada llamada a backward. La lección lo hace con un bucle sobre los parámetros. Un framework hace lo mismo con una llamada a zero_grad. Ambos hábitos vienen del mismo hecho: el almacenamiento de gradientes es un acumulador.

## Seguimientos

- **Nivel 2:** ¿Por qué hay que reiniciar cada gradiente a cero antes de backward? Esperado: los gradientes se acumulan, así que un segundo backward se apilaría sobre el primero; el bucle pone el grad de cada parámetro en 0.0.
- **Nivel 3:** Escribe la expresión más pequeña que falla con asignación. Esperado: un valor multiplicado por sí mismo; el gradiente en 3 debe ser 6.0, y la asignación da 3.0.
- **Nivel 3:** ¿Por qué importa el orden topológico para este bug? Esperado: todos los consumidores de un nodo deben correr antes de que el nodo pase gradiente; con asignación la respuesta depende de cuál consumidor corrió al final.
- **Nivel 4:** ¿Dónde aparece la misma regla de acumulación en un framework que uses? Esperado: el grad de un tensor se acumula a través de usos y a través de llamadas a backward, y por eso el zero_grad del optimizador corre antes de cada paso.

## Respuestas incorrectas

- "La asignación está bien porque cada nodo tiene un padre." Un nodo que alimenta dos operaciones tiene dos consumidores en el grafo, y un peso en una pérdida sumada tiene un consumidor por muestra.
- "La loss sigue bajando, así que los gradientes son correctos." Un gradiente equivocado aun puede apuntar en parte cuesta abajo. Solo una comprobación numérica lo prueba.
- "Usa un promedio móvil en vez de una suma." La regla de la cadena suma las contribuciones de los caminos. Un promedio divide el gradiente verdadero entre el número de consumidores.

## Enseñado en

La [lección de regla de la cadena y autodiff](../../../phases/01-math-foundations/05-chain-rule-and-autodiff/) construye la clase Value y la comprobación de gradiente que atrapa este bug.