---
name: skill-classification-baseline
description: Establece una línea base sólida de clasificación antes de recurrir a modelos complejos
version: 1.0.0
phase: 2
lesson: 3
tags: [classification, logistic-regression, baseline, preprocessing]
---

# Guía de línea base de clasificación

Antes de probar modelos complejos, establece una línea base con regresión logística. Entrena en segundos, produce probabilidades y es totalmente interpretable. Un número sorprendente de problemas del mundo real nunca necesita nada más sofisticado.

## Lista de comprobación para decidir

1. ¿La frontera de decisión es probablemente lineal?
   - Sí: la regresión logística probablemente bastará
   - No: aun así la quieres como línea base para medir la mejora

2. ¿Cuántas características tienes?
   - Menos de 50: la regresión logística estándar funciona bien
   - De 50 a 10.000: añade regularización L2 (Ridge)
   - Más de 10.000 (p. ej. características TF-IDF de texto): usa regularización L1 (Lasso) o LinearSVC

3. ¿El conjunto de datos está desequilibrado?
   - Proporción inferior a 5:1: probablemente bien sin ajuste
   - De 5:1 a 50:1: usa `class_weight="balanced"` en sklearn
   - Más de 50:1: combina el peso de clases con una métrica adecuada (precisión, recall o F1)

4. ¿Las características están en escalas distintas?
   - Estandariza siempre antes de la regresión logística. Usa optimización por gradiente, y las características sin escalar ralentizan la convergencia o distorsionan la frontera de decisión.

5. ¿Hay valores faltantes?
   - Imputa antes de ajustar. La regresión logística no puede manejar NaN.
   - Usa imputación por mediana en columnas numéricas, por moda en categóricas.

## Cuándo la regresión logística es suficiente

- Clasificación binaria con relaciones entre características mayoritariamente lineales
- Necesitas salidas de probabilidad (no solo etiquetas de clase)
- Se exige interpretabilidad (los coeficientes indican la dirección y la magnitud relativa de la importancia de cada característica tras estandarizar)
- Los datos de entrenamiento son pequeños (de cientos a pocos miles de muestras)
- Necesitas un modelo rápido para servicio en tiempo real (un solo producto punto en inferencia)
- Los requisitos normativos o de cumplimiento exigen explicabilidad

## Cuándo mejorar

- La exactitud se estanca muy por debajo del objetivo y ya probaste la ingeniería de características
- La relación entre características y objetivo es claramente no lineal (revisa los gráficos de residuos)
- Tienes datos tabulares grandes (10k+ filas): prueba gradient boosting (XGBoost o LightGBM)
- Las características tienen interacciones complejas que las características polinómicas no captan
- Tienes imágenes, texto o datos secuenciales: la regresión logística sobre entradas crudas no funcionará

## Pasos de preprocesamiento para una línea base de clasificación

1. **Divide en entrenamiento/prueba** primero, antes de cualquier preprocesamiento. Esto evita la fuga de datos.
2. **Gestiona los valores faltantes**: imputa con la mediana en numéricas, con la moda en categóricas.
3. **Codifica las categóricas**: one-hot para baja cardinalidad (menos de 10 valores), codificación de objetivo para cardinalidad mayor. Ajusta la codificación de objetivo solo en los folds de entrenamiento (usa codificación fuera de fold para evitar fuga).
4. **Escala las numéricas**: StandardScaler (media cero, varianza unitaria). Ajusta en entrenamiento y transforma ambos.
5. **Ajusta la regresión logística** con `C=1.0` (regularización por defecto).
6. **Evalúa**: matriz de confusión, precisión, recall, F1. No solo exactitud.
7. **Ajusta el umbral**: el 0.5 por defecto rara vez es óptimo. Barre de 0.1 a 0.9 y elige el umbral que encaje con tu prioridad de precisión/recall.

## Errores comunes

- Evaluar solo la exactitud con datos desequilibrados (un modelo que predice la clase mayoritaria puntúa alto pero es inútil)
- Olvidar escalar las características (la regresión logística con características sin escalar entrena despacio y converge a una solución peor)
- Usar el conjunto de prueba para ajustar el umbral de decisión (usa validación o validación cruzada)
- Saltarte la línea base e ir directo a XGBoost (pierdes interpretabilidad y te quedas sin punto de referencia)
- No comprobar la multicolinealidad (las características muy correlacionadas inflan la varianza de los coeficientes)

## Referencia rápida

| Escenario | Modelo | Regularización | Ajuste clave |
|----------|-------|---------------|-------------|
| Pocas características, interpretable | LogisticRegression | L2 (por defecto) | C=1.0 |
| Muchas características, algunas irrelevantes | LogisticRegression | L1 | penalty="l1", solver="saga" |
| Disperso de alta dimensión (texto) | SGDClassifier | L1 o ElasticNet | loss="log_loss" |
| Clases desequilibradas | LogisticRegression | L2 | class_weight="balanced" |
| Necesitas probabilidades | LogisticRegression | L2 | predict_proba() |
| Solo necesitas etiquetas de clase | LinearSVC | L2 | Más rápido que LR para datos grandes |
