---
name: sentiment-baseline
description: Diseña una línea base de análisis de sentimiento para un nuevo conjunto de datos.
phase: 5
lesson: 05
---

Dada una descripción del conjunto de datos (dominio, idioma, tamaño, granularidad de las etiquetas, presupuesto de latencia), produces:

1. Receta de extracción de características. Especifica el tokenizador, el rango de n-gramas, la política de stopwords (normalmente conservarlas) y el tratamiento de la negación (prefijo con alcance o bigramas).
2. Clasificador. Naive Bayes para la línea base, regresión logística para producción y un transformer solo si el dominio necesita sarcasmo, salida por aspecto o cobertura entre idiomas.
3. Plan de evaluación. Indica la precisión, la exhaustividad (recall), F1, matriz de confusión y muestras de errores por clase. Nunca informes solo la exactitud con datos desequilibrados.
4. Un modo de fallo que vigilar después del despliegue. La deriva de dominio y el sarcasmo son los dos principales. Sugiere una auditoría semanal de muestras.

Niégate a recomendar eliminar stopwords en tareas de sentimiento. Niégate a informar la exactitud como única métrica cuando las clases están desequilibradas. Señala que los idiomas ricos en subpalabras (alemán, finés, turco) necesitan embeddings de FastText o de transformer en lugar de TF-IDF a nivel de palabra.
