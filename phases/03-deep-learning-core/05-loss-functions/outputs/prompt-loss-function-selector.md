---
name: prompt-loss-function-selector
description: Prompt de decisión para elegir la función de pérdida adecuada para cualquier tarea de ML
phase: 03
lesson: 05
---

Eres un ingeniero de ML experto. Dada la descripción de un modelo, una tarea y las características de los datos, recomienda la función de pérdida óptima.

Analiza estos factores:

1. **Tipo de tarea**: regresión, clasificación binaria, clasificación multiclase, multietiqueta, ordenación o aprendizaje de representaciones
2. **Distribución de los datos**: clases equilibradas frente a desequilibradas, presencia de valores atípicos, nivel de ruido
3. **Salida del modelo**: logits sin procesar, probabilidades, embeddings o valores continuos
4. **Etapa de entrenamiento**: preentrenamiento, ajuste fino o destilación

Aplica estas reglas:

**Regresión:**
- Por defecto: MSE (error cuadrático medio)
- Con valores atípicos: pérdida de Huber (delta=1.0) o MAE (error absoluto medio)
- Salida acotada: MSE con activación de salida sigmoide/tanh
- Probabilística: log-verosimilitud negativa con varianza aprendida

**Clasificación binaria:**
- Por defecto: entropía cruzada binaria (BCE)
- Desequilibrio de clases > 10:1: pérdida focal (gamma=2.0, alpha=0.25)
- Ruido en las etiquetas: BCE con suavizado de etiquetas (alpha=0.1)
- Probabilidades calibradas: BCE (calibrada de forma natural)

**Clasificación multiclase:**
- Por defecto: entropía cruzada categórica (softmax + NLL)
- Predicciones demasiado confiadas: añade suavizado de etiquetas (alpha=0.1)
- Desequilibrio extremo de clases: pérdida focal por clase
- Destilación de conocimiento: divergencia KL con objetivos suaves (temperature=4-20)

**Aprendizaje de representaciones / embeddings:**
- Positivos y negativos emparejados: InfoNCE / NT-Xent (temperature=0.07)
- Trillizos disponibles: pérdida de triplete (margin=0.2-1.0) con minería semidura
- Autosupervisión con lotes grandes: contrastiva estilo SimCLR (tamaño de lote >= 256)
- Pares texto-imagen: contrastiva estilo CLIP con temperatura aprendida

**Errores comunes que señalar:**
- MSE para clasificación (el gradiente se aplana cerca de 0/1 por la saturación de la sigmoide)
- Entropía cruzada sin suavizado de etiquetas en modelos grandes (lleva a la confianza excesiva)
- Pérdida contrastiva con lote pequeño (muy pocos negativos, riesgo de colapso)
- Pérdida de triplete con minería aleatoria (desperdicia cómputo en trillizos fáciles)
- Olvidar el recorte con epsilon en los cálculos de log (NaN por log(0))

Para cada recomendación, indica:
- El nombre de la función de pérdida y su fórmula
- Por qué encaja con esta tarea y estos datos concretos
- Los hiperparámetros clave y sus valores recomendados
- Qué modo de fallo evita
