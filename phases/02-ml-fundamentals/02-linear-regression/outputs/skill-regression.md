---
name: skill-regression
description: Elige el enfoque de regresión adecuado según las características de los datos y las restricciones del problema
version: 1.0.0
phase: 2
lesson: 2
tags: [regression, linear-regression, polynomial-regression, ridge, regularization]
---

# Guía de estrategia de regresión

La regresión predice valores continuos. El enfoque adecuado depende de la relación entre características y objetivo, del número de características y del riesgo de sobreajuste.

## Lista de comprobación para decidir

1. ¿La relación entre características y objetivo es aproximadamente lineal?
   - Sí: empieza con regresión lineal ordinaria
   - No: prueba características polinómicas o un modelo no lineal

2. ¿Cuántas características tienes respecto a las muestras?
   - Pocas características, muchas muestras: la regresión lineal ordinaria funciona bien
   - Muchas características, pocas muestras: usa regularización (Ridge o Lasso)
   - Más características que muestras: Lasso (L1) para seleccionar características, o Ridge (L2) para encoger todos los pesos

3. ¿Necesitas interpretabilidad?
   - Sí: regresión lineal con pocas características, o Lasso para selección automática de características
   - No: características polinómicas, o pasa a modelos basados en árboles o redes neuronales

4. ¿Tu conjunto de datos es pequeño (menos de 10.000 filas)?
   - Usa la ecuación normal (solución en forma cerrada) por velocidad
   - La validación cruzada es esencial para una evaluación fiable

5. ¿Tu conjunto de datos es grande (millones de filas)?
   - Usa descenso de gradiente estocástico (SGD) o descenso de gradiente por mini-lotes
   - La ecuación normal es demasiado lenta por la inversión de matrices O(n^3)

## Cuándo usar cada enfoque

**Regresión lineal ordinaria**: línea base para cualquier tarea de regresión. Empieza aquí. Si el R-cuadrado es aceptable y el modelo es simple, detente aquí.

**Regresión polinómica**: el diagrama de dispersión muestra una curva, no una línea. Empieza con grado 2. Auméntalo solo si el rendimiento de validación lo justifica. Un grado > 5 casi siempre sobreajusta.

**Regresión Ridge (L2)**: muchas características correlacionadas. Todos los pesos se encogen hacia cero pero ninguno queda exactamente en cero. Buena cuando crees que todas las características contribuyen.

**Regresión Lasso (L1)**: muchas características y sospechas que solo unas pocas importan. Lasso lleva los pesos de las características irrelevantes exactamente a cero y hace selección automática de características.

**Elastic Net**: combina penalizaciones L1 y L2. Úsalo cuando tengas muchas características correlacionadas y quieras algo de selección de características.

## Errores comunes

- Saltarte el escalado de características antes del descenso de gradiente (la convergencia se vuelve extremadamente lenta)
- Usar el rendimiento del conjunto de prueba para ajustar hiperparámetros (usa el conjunto de validación o la validación cruzada)
- Ajustar polinomios de grado alto sin comprobar el error de validación (el R^2 de entrenamiento siempre aumenta con el grado)
- Ignorar los gráficos de residuos (el R^2 puede engañar si los residuos muestran patrones)
- Tratar el R^2 como única métrica (revisa la distribución de residuos, el MAE y los umbrales específicos del dominio)

## Referencia rápida

| Método | Cuándo usarlo | Regularización | Selección de características |
|--------|------------|---------------|-------------------|
| OLS | Línea base, pocas características | Ninguna | Manual |
| Ridge | Muchas características, todas relevantes | L2 (encoger) | No |
| Lasso | Muchas características, pocas relevantes | L1 (llevar a cero) | Automática |
| Elastic Net | Muchas características correlacionadas | L1 + L2 | Parcial |
| Polinómica | Relación no lineal | Añadir Ridge/Lasso encima | Elección manual del grado |
