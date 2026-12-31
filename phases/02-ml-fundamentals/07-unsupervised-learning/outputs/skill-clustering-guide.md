---
name: skill-clustering-guide
description: Elige el algoritmo de agrupamiento adecuado según la forma de los datos, el ruido y las restricciones
version: 1.0.0
phase: 2
lesson: 7
tags: [clustering, k-means, dbscan, hierarchical, gmm, unsupervised]
---

# Guía de selección de algoritmos de agrupamiento

El agrupamiento no tiene un único mejor algoritmo. La elección adecuada depende de la forma de los agrupamientos, de si conoces su número, de cuánto ruido contiene el conjunto de datos y de su tamaño.

## Lista de comprobación para decidir

1. ¿Conoces el número de agrupamientos?
   - Sí: K-Means o GMM
   - No: DBSCAN (encuentra los agrupamientos automáticamente) o jerárquico (corta el dendrograma a distintos niveles)

2. ¿Qué forma tienen los agrupamientos?
   - Aproximadamente esféricos (tipo nube): K-Means
   - Elípticos con tamaños distintos: GMM
   - Formas arbitrarias (medias lunas, anillos, cadenas): DBSCAN
   - Anidados o jerárquicos: agrupamiento jerárquico

3. ¿Contienen los datos ruido o valores atípicos?
   - Sí: DBSCAN (etiqueta explícitamente los puntos de ruido) o GMM (los puntos de baja probabilidad son atípicos)
   - No: K-Means está bien

4. ¿Necesitas asignaciones blandas (probabilidades)?
   - Sí: GMM da P(agrupamiento | punto) para cada agrupamiento
   - No: K-Means o DBSCAN dan asignaciones duras

5. ¿Cuán grande es el conjunto de datos?
   - Menos de 10.000: cualquier algoritmo funciona
   - De 10.000 a 1.000.000: K-Means (rápido), Mini-Batch K-Means (más rápido)
   - Más de 1.000.000: Mini-Batch K-Means o BIRCH. El jerárquico es demasiado lento.

## Cuándo usar cada enfoque

**K-Means**: el punto de partida por defecto. Rápido (O(n * k * iterations)), simple y suficiente para muchos problemas. Usa el método del codo o la puntuación de silueta para elegir K. Limitaciones: supone agrupamientos esféricos, es sensible a la inicialización (usa K-Means++ o ejecútalo varias veces) y no maneja bien tamaños de agrupamiento distintos.

**DBSCAN**: el mejor para descubrir agrupamientos de forma arbitraria y detectar valores atípicos automáticamente. Dos parámetros: eps (radio del vecindario) y min_samples (densidad mínima). No requiere especificar K. Limitaciones: le cuesta cuando los agrupamientos tienen densidades muy distintas, y ajustar eps puede ser complicado. Usa un gráfico k-distancia para estimar eps: calcula la distancia de cada punto a su k-ésimo vecino más cercano, ordena y busca un codo.

**Jerárquico (aglomerativo)**: construye un árbol de fusiones. Útil cuando quieres explorar la estructura de agrupamientos a múltiples granularidades (corta el dendrograma a distintas alturas). La vinculación de Ward funciona mejor para agrupamientos compactos. La vinculación simple encuentra agrupamientos alargados pero es sensible al ruido. Limitaciones: O(n^2) de memoria y O(n^3) de tiempo, así que no es práctico para conjuntos de datos grandes.

**GMM (modelos de mezcla gaussiana)**: agrupamiento blando con asignaciones probabilísticas. Modela cada agrupamiento como una distribución gaussiana con su propia media y covarianza. Mejor que K-Means cuando los agrupamientos son elípticos o se solapan. Usa BIC (criterio de información bayesiano) para seleccionar el número de componentes. Limitaciones: supone distribuciones gaussianas, puede fallar con formas no convexas y es sensible a la inicialización.

## Evaluación de la calidad del agrupamiento (sin etiquetas)

| Métrica | Qué mide | Rango | Cuándo usarla |
|--------|-----------------|-------|----------|
| Puntuación de silueta | Cohesión frente a separación | -1 a 1 (más alto es mejor) | Comparar valores de K o algoritmos |
| Inercia (SS intra-agrupamiento) | Compacidad de los agrupamientos | 0 a inf (más bajo es mejor) | Método del codo para K-Means |
| BIC / AIC | Ajuste del modelo con penalización por complejidad | Más bajo es mejor | Elegir el número de componentes GMM |
| Índice Calinski-Harabasz | Cociente entre varianza entre e intra | Más alto es mejor | Comparación rápida |
| Índice Davies-Bouldin | Similitud media entre agrupamientos | Más bajo es mejor | Penaliza agrupamientos solapados |

## Errores comunes

- Ejecutar K-Means sin escalar las características (las características en escalas mayores dominan el cálculo de distancia)
- Elegir K mirando los datos en 2D cuando los datos reales son de alta dimensión (usa puntuaciones de silueta)
- Usar K-Means con agrupamientos no esféricos (los datos en media luna o en anillo necesitan DBSCAN)
- Fijar el eps de DBSCAN demasiado grande (todo en un agrupamiento) o demasiado pequeño (todo es ruido)
- Tratar las etiquetas de agrupamiento como verdad de referencia (el agrupamiento es exploratorio; valídalo con conocimiento del dominio)
- Ejecutar agrupamiento jerárquico en conjuntos de datos con más de 20.000 puntos (memoria y tiempo se disparan)

## Referencia rápida

| Algoritmo | Forma del agrupamiento | ¿Encuentra K? | ¿Maneja ruido? | Asignaciones blandas | Escalabilidad |
|-----------|--------------|---------|---------------|-----------------|-------------|
| K-Means | Esférica | No (tú fijas K) | No | No | Millones |
| Mini-Batch K-Means | Esférica | No | No | No | Decenas de millones |
| DBSCAN | Arbitraria | Sí | Sí | No | Cientos de miles |
| Jerárquico | Cualquiera (según vinculación) | Flexible (cortar dendrograma) | Depende de la vinculación | No | Menos de 20k |
| GMM | Elíptica | No (tú fijas K) | Parcial (baja probabilidad) | Sí | Menos de 100k |
| HDBSCAN | Arbitraria | Sí | Sí | Parcial | Cientos de miles |
