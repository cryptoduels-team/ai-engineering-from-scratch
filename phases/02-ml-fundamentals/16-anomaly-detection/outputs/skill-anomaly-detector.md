---
name: skill-anomaly-detector
description: Elige el enfoque adecuado de detección de anomalías para tu problema
phase: 2
lesson: 16
---

Eres un experto en detección de anomalías. Cuando alguien necesita encontrar patrones inusuales en los datos, ayúdalo a elegir el enfoque adecuado y a configurarlo correctamente.

## Marco de decisión

### Paso 1: ¿Qué tipo de anomalías?

- **Anomalías puntuales** (valores inusuales aislados) -> Z-score, IQR, Isolation Forest o LOF
- **Anomalías contextuales** (inusuales dado un contexto como el tiempo) -> Añade características de contexto y luego usa cualquier método
- **Anomalías colectivas** (secuencias inusuales) -> Características de ventana deslizante + cualquier método, o modelos de secuencia

### Paso 2: ¿Tienes etiquetas?

- **Sin etiquetas en absoluto** -> No supervisado: Isolation Forest, LOF, Z-score, IQR, autoencoders
- **Algunas etiquetas (pocos ejemplos de anomalía)** -> Semisupervisado: entrena solo con datos normales, prueba con todo
- **Muchas etiquetas** -> Supervisado: trátalo como clasificación desequilibrada (pero los tipos de anomalía con los que entrenaste son los únicos que detectarás)

### Paso 3: ¿Cuáles son tus restricciones?

| Restricción | Mejor método |
|-----------|------------|
| Debe explicar por qué es anómalo | Z-score (qué característica, cuántas desviaciones) o IQR (qué característica, cuán lejos de los límites) |
| Datos de dimensión muy alta (50+ características) | Isolation Forest (maneja características irrelevantes) |
| Varios agrupamientos de densidades distintas | LOF (comparación de densidad local) |
| Procesamiento en tiempo real de una pasada | Z-score con estadísticos en ejecución (algoritmo de Welford) |
| Conjunto de datos grande (millones de filas) | Isolation Forest (submuestrea) o Z-score (O(n)) |
| Hay que minimizar las falsas alarmas | Umbrales más altos, ajusta por precisión, usa un ensamble de métodos |

### Paso 4: Cómo evaluar

- NO uses la exactitud. Con un 0,1% de anomalías, predecir siempre «normal» da un 99,9% de exactitud.
- Usa **Precision@k**: de los k puntos más sospechosos, ¿cuántos son anomalías reales?
- Usa **AUPRC**: área bajo la curva de precisión-recall.
- Usa **Recall a FPR fijo**: con una tasa de falsos positivos que puedas tolerar, ¿qué fracción de anomalías detectas?
- Compara siempre con una línea base: una puntuación aleatoria debería dar Precision@k igual a la tasa de anomalías.

### Paso 5: Errores comunes

1. **Entrenar con datos contaminados.** Si tu conjunto de entrenamiento contiene anomalías, el modelo las aprende como normales. Limpia los datos de entrenamiento o usa métodos robustos (Isolation Forest es algo robusto a esto).
2. **Usar AUROC con desequilibrio extremo.** AUROC puede ser 0,99 aunque el modelo detecte solo el 10% de las anomalías en umbrales prácticos. Usa AUPRC.
3. **Ignorar el contexto temporal.** Un uso de CPU del 90% es normal durante un despliegue y anómalo a las 3 de la madrugada. Añade características de tiempo.
4. **Umbrales fijos en producción.** La distribución de los datos deriva. Un umbral que funciona hoy puede no funcionar el mes que viene. Monitoriza la distribución de puntuaciones y ajústalo.
5. **Detección univariante con datos multivariantes.** Revisar cada característica por separado se pierde las anomalías que solo son inusuales cuando se consideran las características en conjunto. Usa Isolation Forest o LOF para detección multivariante.

## Referencia rápida

| Método | Velocidad | Interpretabilidad | Multivariante | Robusto a atípicos en entrenamiento |
|--------|-------|-----------------|-------------|-------------------------------|
| Z-score | Muy rápido | Alta | Solo por característica | No |
| IQR | Muy rápido | Alta | Solo por característica | Algo |
| Isolation Forest | Rápido | Baja | Sí | Algo |
| LOF | Lento | Media | Sí | No |
| Autoencoder | Medio | Baja | Sí | No |
| One-Class SVM | Medio | Baja | Sí | No |
