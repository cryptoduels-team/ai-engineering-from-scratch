---
name: skill-gradient-computation
description: Calcula gradientes de las funciones de pérdida más comunes en ML y elige el enfoque correcto para derivar
version: 1.0.0
phase: 1
lesson: 4
tags: [calculus, gradients, backpropagation]
---

# Cálculo de gradientes para ML

Referencia práctica para calcular gradientes de funciones de pérdida, funciones de activación y operaciones de capa usadas en redes neuronales.

## Lista de comprobación para decidir

1. ¿La función se compone de primitivas simples (potencia, exp, log, trig)? Usa derivadas analíticas y la regla de la cadena.
2. ¿La función es una operación propia o de caja negra? Usa diferenciación numérica: `(f(x+h) - f(x-h)) / (2h)` con h = 1e-7.
3. ¿La función se construye con operaciones de tensores en PyTorch/JAX? Deja que el autograd se encargue. Verifícalo con una comprobación numérica.
4. ¿Necesitas el gradiente de una pérdida escalar respecto a una matriz de pesos? Aplica la regla de la cadena por el grafo de cómputo, un nodo cada vez.
5. ¿Hay una operación no diferenciable (argmax, redondeo, muestreo)? Usa un estimador directo o el truco de reparametrización.

## Cuándo usar cada enfoque

| Enfoque | Cuándo usarlo | Coste |
|---|---|---|
| Analítico (derivado a mano) | Funciones simples, verificar la salida de autograd | Gratis en tiempo de ejecución |
| Numérico (diferencias finitas) | Depuración, comprobación de gradientes, funciones de caja negra | 2n pases hacia adelante para n parámetros |
| Diferenciación automática | Cualquier grafo de cómputo diferenciable (la opción por defecto) | Un pase hacia atrás |
| Simbólico (SymPy, Mathematica) | Derivar gradientes en forma cerrada para artículos | Solo tiempo de compilación |

## Referencia rápida: derivadas comunes

| Función | f(x) | f'(x) | Contexto en ML |
|---|---|---|---|
| Pérdida MSE | (1/n) sum(y_hat - y)^2 | (2/n)(y_hat - y) | Regresión |
| Entropía cruzada (binaria) | -(y log(p) + (1-y) log(1-p)) | p - y (tras sigmoide) | Clasificación binaria |
| Entropía cruzada (multiclase) | -log(p_true_class) | p - one_hot(y) (tras softmax) | Clasificación multiclase |
| Sigmoide | 1 / (1 + e^(-x)) | sigma(x) * (1 - sigma(x)) | Puertas de salida, salida binaria |
| Tanh | (e^x - e^(-x)) / (e^x + e^(-x)) | 1 - tanh(x)^2 | Activaciones ocultas (heredado) |
| ReLU | max(0, x) | 1 si x > 0, 0 si x < 0 | Activación oculta por defecto |
| Leaky ReLU | max(0.01x, x) | 1 si x > 0, 0.01 si x < 0 | Evitar neuronas muertas |
| GELU | x * Phi(x) | Phi(x) + x * phi(x) | Transformers |
| Softmax_i | e^(x_i) / sum(e^(x_j)) | s_i(1 - s_i) para i=j, -s_i*s_j para i!=j | Capa de salida (Jacobiano) |
| Log-softmax | x_i - log(sum(e^(x_j))) | 1 - softmax(x_i) para la entrada i | Entropía cruzada numéricamente estable |
| Capa lineal | y = Wx + b | dL/dW = dL/dy * x^T, dL/db = dL/dy | Todas las capas |
| Regularización L2 | lambda * sum(w^2) | 2 * lambda * w | Decaimiento de pesos |
| Regularización L1 | lambda * sum(\|w\|) | lambda * sign(w) | Dispersión |

## Errores comunes

- Olvidar el factor 1/n en las pérdidas promediadas por lote (MSE, entropía cruzada). El gradiente queda escalado por el tamaño del lote.
- Calcular el gradiente de softmax como un vector cuando en realidad es una matriz jacobiana. Para entropía cruzada + softmax combinados, el gradiente se simplifica a (p - y), lo que evita el Jacobiano completo.
- Aplicar la regla de la cadena en el orden equivocado. Trabaja hacia atrás desde la pérdida: dL/dW = dL/dy * dy/dW.
- Usar un h demasiado grande (h = 0.1) o demasiado pequeño (h = 1e-15) en las derivadas numéricas. Quédate con h = 1e-7 para float64.
- Olvidar que ReLU tiene gradiente indefinido exactamente en x = 0. En la práctica, ponlo a 0 o a 0.5.

## Receta de comprobación de gradientes

```
For each parameter w:
  numeric_grad = (loss(w + h) - loss(w - h)) / (2h)
  auto_grad = backward pass value
  relative_error = |numeric - auto| / max(|numeric|, |auto|, 1e-8)
  assert relative_error < 1e-5
```

Un error relativo por encima de 1e-3 significa que algo va mal. Entre 1e-5 y 1e-3, investígalo.
