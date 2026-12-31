---
name: skill-convexity-checker
description: Determina si un problema de optimización es convexo y elige el solver adecuado
version: 1.0.0
phase: 1
lesson: 18
tags: [optimization, convexity, solvers]
---

# Comprobador de convexidad

Cómo verificar si un problema de optimización es convexo y qué hacer con la respuesta.

## Lista de comprobación para decidir

1. ¿La función objetivo es convexa? (Comprueba que el Hessiano es semidefinido positivo o usa las reglas de composición.)
2. ¿Todas las restricciones de desigualdad tienen la forma g_i(x) <= 0 donde cada g_i es convexa?
3. ¿Todas las restricciones de igualdad son afines (lineales)?
4. Si las tres respuestas son sí, el problema es convexo. Usa un solver convexo con garantías de convergencia.
5. Si alguna es no, el problema es no convexo. Usa SGD/Adam y acepta óptimos locales.

## Cómo comprobar la convexidad de una función

| Prueba | Aplica a | Método |
|---|---|---|
| Segunda derivada >= 0 | Funciones escalares f(x) | Calcula f''(x). Si f''(x) >= 0 para todo x, es convexa. |
| El Hessiano es PSD | Funciones multivariantes f(x) | Calcula H(x). Si todos los autovalores son >= 0 en todo punto, es convexa. |
| Prueba por definición | Cualquier función | Comprueba f(tx + (1-t)y) <= t*f(x) + (1-t)*f(y) para x, y, t muestreados. |
| Reglas de composición | Funciones compuestas | Ver la tabla de composición de abajo. |
| Restricción a una recta | f multivariante | f es convexa si y solo si g(t) = f(x + tv) es convexa en t para todo x, v. |

## Reglas de composición (que preservan la convexidad)

| Operación | Resultado |
|---|---|
| f + g (ambas convexas) | Convexa |
| c * f (c > 0, f convexa) | Convexa |
| max(f, g) (ambas convexas) | Convexa |
| f(Ax + b) donde f es convexa | Convexa |
| g(f(x)) donde g es convexa no decreciente y f es convexa | Convexa |
| g(f(x)) donde g es convexa no creciente y f es cóncava | Convexa |
| suma de funciones convexas | Convexa |
| supremo puntual de funciones convexas | Convexa |

## Objetivos comunes de ML: ¿convexos o no?

| Objetivo | ¿Convexo? | Motivo |
|---|---|---|
| MSE: (1/n) sum(y - Xw)^2 | Sí | Cuadrático en w, el Hessiano = (2/n) X^T X es PSD |
| Pérdida logística: sum(log(1 + exp(-y_i * w^T x_i))) | Sí | Suma de funciones convexas (familia log-sum-exp) |
| Pérdida hinge: sum(max(0, 1 - y_i * w^T x_i)) | Sí | Máximo de funciones convexas (lineales) |
| Regularización L2: lambda * \|\|w\|\|^2 | Sí | Cuadrática, Hessiano = 2*lambda*I |
| Regularización L1: lambda * \|\|w\|\|_1 | Sí | Suma de valores absolutos (convexa pero no diferenciable) |
| Regresión ridge: MSE + L2 | Sí | Suma de dos funciones convexas |
| LASSO: MSE + L1 | Sí | Suma de dos funciones convexas |
| Elastic net: MSE + L1 + L2 | Sí | Suma de funciones convexas |
| SVM (primal): hinge + L2 | Sí | Suma de funciones convexas |
| Entropía cruzada con softmax | Sí (en los logits) | Log-sum-exp es convexa |
| Red neuronal (cualquier pérdida) | No | Las activaciones no lineales crean una composición no convexa |
| Objetivo de k-means | No | Paso de asignación discreta |
| Factorización de matrices: \|\|X - UV^T\|\|^2 | No | Bilineal en U y V |
| Pérdida GAN | No | Minimax, no convexa en el generador |
| Pérdida contrastiva (InfoNCE) | No | Logaritmo de un cociente de exponenciales con muestras negativas |

## Selección de solver según la convexidad

| Tipo de problema | Solver | Garantía de convergencia |
|---|---|---|
| Convexo, suave, sin restricciones | Descenso de gradiente | O(1/k) al mínimo global |
| Convexo, suave, sin restricciones | L-BFGS | Superlineal al mínimo global |
| Convexo, suave, sin restricciones | Método de Newton | Cuadrática cerca del mínimo (si el Hessiano es tratable) |
| Convexo, suave, con restricciones | Método de punto interior | Tiempo polinómico |
| Convexo, no suave (L1) | Gradiente proximal / ISTA | O(1/k) al mínimo global |
| Convexo, no suave (L1) | ADMM | Flexible, gestiona restricciones |
| Convexo, cuadrático | Gradiente conjugado | Exacto en n pasos |
| No convexo, suave | SGD / Adam | Converge a un mínimo local |
| No convexo, suave | SGD + reinicios | Mejor mínimo local de media |
| No convexo, suave | Sobraparametrización + SGD | Mínimos planos, buena generalización |

## Errores comunes

- Suponer que un problema es convexo porque la función de pérdida es convexa. La pérdida debe ser convexa en los parámetros que optimizas. La entropía cruzada es convexa en los logits, pero el mapeo completo de la red neuronal de entradas a logits es no convexo.
- Usar el método de Newton en un problema no convexo. El Hessiano puede tener autovalores negativos, lo que hace que Newton se mueva hacia puntos de silla o máximos en lugar de mínimos.
- Olvidar que la regularización L1 hace el objetivo no diferenciable en cero. El descenso de gradiente estándar no funciona bien. Usa descenso de gradiente proximal o métodos de subgradiente.
- Elevar al cuadrado el número de condición al formar A^T A. Si necesitas resolver un problema de mínimos cuadrados y A está mal condicionada, usa QR o SVD en lugar de las ecuaciones normales.
- Declarar un problema no convexo sin comprobarlo. Muchos problemas de ML (modelos lineales, SVM, regresión logística) son convexos y se benefician de solvers más potentes.

## Prueba rápida: ¿es convexo mi problema?

```
1. Write out the objective: minimize f(w) subject to constraints
2. For each term in f(w):
   - Is it quadratic with PSD matrix? -> Convex
   - Is it a norm? -> Convex
   - Is it log-sum-exp? -> Convex
   - Does it involve w nonlinearly (sigmoid(w), w1*w2)? -> Likely non-convex
3. Are all constraints linear or convex inequalities?
4. If ALL terms are convex and constraints are convex/linear -> problem is convex
5. If ANY term is non-convex -> problem is non-convex
```
