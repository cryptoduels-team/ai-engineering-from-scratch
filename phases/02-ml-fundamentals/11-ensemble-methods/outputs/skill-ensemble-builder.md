---
name: skill-ensemble-builder
description: Elige el método de ensamble adecuado y configúralo para tu problema
version: 1.0.0
phase: 2
lesson: 11
tags: [ensemble, bagging, boosting, random-forest, xgboost, stacking]
---

# Guía de selección de métodos de ensamble

Los ensambles combinan varios modelos para producir predicciones mejores que cualquier modelo individual. La pregunta siempre es: ¿qué tipo de ensamble, y cuándo?

## Lista de comprobación para decidir

1. ¿Cuál es el problema principal de tu modelo actual?
   - Varianza alta (sobreajuste): usa bagging (Random Forest)
   - Sesgo alto (subajuste): usa boosting (Gradient Boosting, XGBoost)
   - Ambos, o quieres la máxima exactitud: usa stacking

2. ¿Cuántos datos tienes?
   - Menos de 1.000 filas: Random Forest (robusto, difícil de configurar mal)
   - De 1.000 a 100.000: XGBoost o LightGBM (lo mejor en conjunto para tabular)
   - Más de 100.000: LightGBM (el gradient boosting más rápido, maneja bien datos grandes)

3. ¿Cuánto tiempo de ajuste puedes invertir?
   - Mínimo: Random Forest con los valores por defecto (casi siempre funciona)
   - Moderado: XGBoost con learning_rate=0.1, ajusta n_estimators con parada temprana
   - Máximo: LightGBM o XGBoost con búsqueda bayesiana de hiperparámetros

4. ¿Necesitas interpretabilidad?
   - Sí: un solo árbol de decisión o un Random Forest pequeño con importancia de características
   - Parcial: gradient boosting con valores SHAP
   - No: stacking o ensambles profundos

5. ¿Los datos son ruidosos con muchos valores atípicos?
   - Sí: Random Forest (el bagging es robusto al ruido)
   - No: gradient boosting (puede empujar más la exactitud con datos limpios)

## Cuándo usar cada método

**Random Forest (bagging)**: tu primera opción segura. Entrena muchos árboles sobre muestras bootstrap y los promedia. Reduce la varianza sin aumentar el sesgo. Casi imposible de sobreajustar con datos moderados. Ajuste mínimo necesario: fija n_estimators=100-500 y deja los valores por defecto.

**AdaBoost**: boosting secuencial con reponderación de muestras. Funciona bien con aprendices base simples (tocones de decisión). Sensible a valores atípicos y etiquetas ruidosas porque aumenta el peso de los puntos mal clasificados. En la práctica ha sido sustituido en gran medida por gradient boosting.

**Gradient Boosting**: ajusta cada árbol nuevo a los residuos del ensamble hasta ese momento. Reduce el sesgo. El método más potente para datos tabulares. Requiere ajuste: learning_rate, n_estimators, max_depth, min_child_weight, subsample.

**XGBoost**: gradient boosting con regularización, optimización de segundo orden y aceleraciones a nivel de sistemas. Maneja los valores faltantes de forma nativa. La opción por defecto en competiciones de Kaggle y en ML de producción con datos tabulares.

**LightGBM**: gradient boosting con crecimiento por hojas (en lugar de por niveles). Más rápido que XGBoost en conjuntos de datos grandes. Usa divisiones por histograma. Lo mejor para conjuntos de datos de más de 50k filas.

**CatBoost**: gradient boosting con manejo nativo de características categóricas. No hace falta codificar one-hot. Bueno cuando tienes muchas características categóricas.

**Stacking**: entrena un meta-aprendiz con las predicciones de varios modelos base diversos. Úsalo cuando necesites la mejor exactitud absoluta y tengas cómputo de sobra. Genera siempre las predicciones de los modelos base mediante validación cruzada para evitar fuga.

**Voting**: el ensamble más simple. Votación dura (clase mayoritaria) o votación blanda (promedio de probabilidades). Forma rápida de combinar 2-3 modelos diversos sin meta-aprendiz.

## Errores comunes

- Usar gradient boosting sin parada temprana (sobreajustará si lo dejas correr demasiadas rondas)
- Fijar learning_rate demasiado alta (por encima de 0.3 suele causar inestabilidad)
- No ajustar max_depth en gradient boosting (el valor por defecto de árboles ilimitados o muy profundos sobreajusta)
- Hacer stacking con modelos todos del mismo tipo (la diversidad es el sentido del stacking)
- Usar AdaBoost con datos ruidosos (los atípicos reciben cada vez más peso en cada ronda)
- Esperar que Random Forest arregle el subajuste (reduce la varianza, no el sesgo)

## Prioridades de ajuste por método

**Random Forest:**
1. n_estimators: 100-500 (más rara vez es peor, solo más lento)
2. max_depth: None (deja que los árboles crezcan completos) o limítalo a 10-20 por velocidad
3. max_features: "sqrt" para clasificación, "log2" o n/3 para regresión

**XGBoost / LightGBM:**
1. learning_rate: 0.01-0.3 (más baja es mejor si tienes cómputo para más árboles)
2. n_estimators: usa parada temprana en un conjunto de validación en lugar de adivinar
3. max_depth: 3-8 (empieza con 6)
4. min_child_weight / min_data_in_leaf: 1-20 (más alto evita el sobreajuste)
5. subsample: 0.7-1.0
6. colsample_bytree: 0.7-1.0
7. reg_alpha (L1) y reg_lambda (L2): 0-10

## Referencia rápida

| Método | Reduce | Velocidad | Esfuerzo de ajuste | Mejor para |
|--------|---------|-------|--------------|----------|
| Random Forest | Varianza | Rápido | Bajo | Datos ruidosos, línea base rápida |
| AdaBoost | Sesgo | Rápido | Bajo | Aprendices base simples, datos limpios |
| Gradient Boosting | Sesgo | Medio | Alto | Datos tabulares, competiciones |
| XGBoost | Ambos | Rápido | Alto | ML tabular en producción |
| LightGBM | Ambos | El más rápido | Alto | Conjuntos de datos grandes (50k+ filas) |
| CatBoost | Ambos | Medio | Medio | Muchas características categóricas |
| Stacking | Ambos | Lento | Alto | Máxima exactitud, modelos diversos |
| Voting | Varianza | Rápido | Ninguno | Combinación rápida de 2-3 modelos |
