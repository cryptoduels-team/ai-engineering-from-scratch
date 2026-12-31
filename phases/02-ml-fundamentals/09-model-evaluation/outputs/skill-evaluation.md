---
name: skill-evaluation
description: Lista de comprobación de la estrategia de evaluación para modelos de clasificación y regresión
version: 1.0.0
phase: 2
lesson: 9
tags: [evaluation, metrics, cross-validation, model-selection]
---

# Estrategia de evaluación de modelos

Una lista de comprobación para evaluar correctamente cualquier modelo de ML. Sigue esta secuencia para evitar los errores de evaluación más comunes.

## Paso 1: Divide los datos correctamente

- Divide antes de cualquier preprocesamiento (escalado, imputación, codificación)
- Usa divisiones estratificadas en tareas de clasificación
- Reserva un conjunto de prueba que toques exactamente una vez al final
- Para conjuntos de datos pequeños, usa validación cruzada de 5 o 10 folds en lugar de una única división
- Para series temporales, usa divisiones temporales (nunca mezcles)

## Paso 2: Elige la métrica adecuada

### Clasificación

| Situación | Usa esta métrica | Por qué |
|-----------|----------------|-----|
| Clases equilibradas, comparación simple | Exactitud | Fácil de interpretar, significativa cuando las clases están igualadas |
| Los falsos positivos son costosos (filtro de spam, alertas de fraude) | Precisión | Mide cuántos elementos marcados son positivos en realidad |
| Los falsos negativos son costosos (cribado de cáncer, seguridad) | Recall | Mide cuántos positivos reales capturas |
| Necesitas equilibrar precisión y recall | Puntuación F1 | Media armónica, penaliza el desequilibrio extremo |
| Comparar modelos entre umbrales | AUC-ROC | Calidad de ordenación independiente del umbral |
| Datos desequilibrados | F1, AUC-ROC o PR-AUC | La exactitud engaña con clases desequilibradas |

### Regresión

| Situación | Usa esta métrica | Por qué |
|-----------|----------------|-----|
| Regresión estándar, valores atípicos aceptables | RMSE | Mismas unidades que el objetivo, penaliza los errores grandes |
| Evaluación robusta a valores atípicos | MAE | Trata todos los errores por igual, no lo dominan los atípicos |
| Comparar modelos en escalas distintas | R-cuadrado | Escala normalizada 0-1 (fracción de varianza explicada) |
| El negocio exige importes en dinero | MAE o RMSE | Interpretables directamente como magnitud de error |

## Paso 3: Establece líneas base

Antes de evaluar tu modelo, calcula el rendimiento de la línea base:
- Clasificación: predictor de la clase mayoritaria (predecir siempre la clase más común)
- Regresión: predecir siempre la media del objetivo de entrenamiento
- Cualquier modelo que no supere estas líneas base no está aprendiendo

## Paso 4: Valida cruzadamente

- Usa K-fold (K=5 o K=10) para estimaciones estables
- Usa K-fold estratificado en clasificación
- Informa de la media y la desviación estándar entre folds
- Un modelo con media=0.85 y desviación=0.02 es más fiable que uno con media=0.87 y desviación=0.10

## Paso 5: Compara modelos estadísticamente

- No elijas el modelo con la puntuación media más alta sin comprobar la significación
- Usa una prueba t pareada entre los folds de validación cruzada
- Si |t| < 2.78 (para K=5, gl=4, p<0.05), la diferencia puede deberse al azar
- Considera el modelo más simple cuando las diferencias de rendimiento no son significativas

## Paso 6: Revisa los errores comunes

- Fuga de datos: ¿fluyó información del conjunto de prueba al entrenamiento? (escalar antes de dividir, características derivadas del objetivo)
- Desequilibrio de clases: ¿la exactitud esconde un mal rendimiento en la clase minoritaria?
- Sobreajuste: ¿es grande la brecha entre entrenamiento y validación?
- Demasiadas evaluaciones: ¿has mirado el conjunto de prueba más de una vez?

## Paso 7: Informa del rendimiento final

- Entrena con entrenamiento + validación combinados
- Evalúa en el conjunto de prueba reservado exactamente una vez
- Informa de la métrica elegida con intervalos de confianza si es posible
- Declara la comparación con la línea base (cuánto mejor que el azar/la media)
