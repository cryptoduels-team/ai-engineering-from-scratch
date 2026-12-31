---
id: unsupervised-anomaly
title: Clustering, Dimensionality Reduction and Anomalies
code: CD
subtitle: Agrupa datos, reduce dimensiones y detecta anomalías sin etiquetas. K-means, DBSCAN, GMM, PCA, Isolation Forest y LOF.
hue: 280
sources: phases/02-ml-fundamentals/07-unsupervised-learning, phases/02-ml-fundamentals/16-anomaly-detection, phases/01-math-foundations/10-dimensionality-reduction
source_hash: 3ccb116dd003a31f
---

## Tres trabajos sin etiquetas
type: architecture
from: phases/02-ml-fundamentals/07-unsupervised-learning/docs/en.md, phases/02-ml-fundamentals/16-anomaly-detection/docs/en.md, phases/01-math-foundations/10-dimensionality-reduction/docs/en.md

```arch
node | raw | 1,2 | Datos originales | sin etiquetas
node | pca | 2,1 | PCA | conserva 90-95% de varianza
node | clu | 3,1 | Agrupamiento | K-Means, DBSCAN, GMM
node | det | 2,3 | Detector | Isolation Forest, LOF
node | rec | 3,2 | Error de reconstrucción | alto indica un valor atípico
node | score | 3,3 | Puntuación de anomalía | ordena y aplica el umbral
node | flag | 4,2 | Casos señalados | revisión humana
edge | raw | pca |
edge | pca | clu | reducción
edge | pca | rec |
edge | raw | det |
edge | det | score |
edge | rec | flag |
edge | score | flag |
```

## Llamadas desde cero
type: task-table
from: phases/02-ml-fundamentals/07-unsupervised-learning/code/clustering.py, phases/01-math-foundations/10-dimensionality-reduction/code/dim_reduction.py, phases/02-ml-fundamentals/16-anomaly-detection/code/anomaly_detection.py

| Tarea | Código |
|---|---|
| K clusters, etiquetas duras | `kmeans(data, k=3)` |
| Inercia y silhouette por K | `find_best_k(data, max_k=6)` |
| Regiones densas, ruido es -1 | `dbscan(data, eps=1.5, min_samples=5)` |
| Etiquetas suaves con EM | `gmm(data, k=3)` |
| Proyectar a 2 ejes | `PCA(n_components=2).fit_transform(X)` |
| Separar anillos | `kernel_pca(X, n_components, kernel="rbf", gamma=1.0)` |
| Marcar por desviaciones estándar | `zscore_detect(X, threshold=3.0)` |
| Marcar fuera de las vallas | `iqr_detect(X, factor=1.5)` |

## Lo mismo en sklearn
type: annotated-code
lang: python
from: phases/02-ml-fundamentals/07-unsupervised-learning/docs/en.md, phases/02-ml-fundamentals/16-anomaly-detection/docs/en.md, phases/01-math-foundations/10-dimensionality-reduction/docs/en.md

```python
km = KMeans(n_clusters=3, random_state=42).fit(data)
db = DBSCAN(eps=1.5, min_samples=5).fit(data)
gmm_model = GaussianMixture(n_components=3, random_state=42).fit(data)
sklearn_pca = SklearnPCA(n_components=2)          # explained_variance_ratio_
tsne = TSNE(n_components=2, perplexity=30, random_state=42)
reducer = UMAP(n_components=2, n_neighbors=15, min_dist=0.1, random_state=42)
iso = IsolationForest(n_estimators=100, contamination=0.05, random_state=42)
iso.fit(X_train)                                  # ajusta con datos normales
lof = LocalOutlierFactor(n_neighbors=20, contamination=0.05, novelty=True)
oc_svm = OneClassSVM(kernel="rbf", gamma="auto", nu=0.05)
```

## Fórmulas
type: concepts
from: phases/02-ml-fundamentals/07-unsupervised-learning/docs/en.md, phases/02-ml-fundamentals/16-anomaly-detection/docs/en.md, phases/01-math-foundations/10-dimensionality-reduction/docs/en.md

- **Inercia**: suma de distancias cuadradas desde cada punto a su centroide. Menor es más apretado.
- **Silhouette**: $(b - a) / \max(a, b)$, de -1 (cluster equivocado) a +1.
- **Z-score**: $(x - \text{mean}) / \text{std}$. Marca cuando el valor absoluto pasa el threshold.
- **Vallas IQR**: $Q1 - \text{factor} \cdot IQR$ y $Q3 + \text{factor} \cdot IQR$, con $IQR = Q3 - Q1$.
- **Puntuación de aislamiento**: $2^{-\text{average\_path\_length}(x) / c(n)}$. Cerca de 1 es anomalía, cerca de 0.5 es normal.
- **c(n)**: `2 * H(n-1) - 2*(n-1)/n`, longitud de camino esperada de una búsqueda fallida.
- **Ratio explicado**: $\text{eigenvalue}_k / \sum \text{all eigenvalues}$
- **Fracción de PCA perdida**: eigenvalues descartados sobre todos los eigenvalues.

## Qué método de agrupamiento elegir
type: command-table
from: phases/02-ml-fundamentals/07-unsupervised-learning/docs/en.md

| Comando | Qué hace |
|---|---|
| K-Means | Datos grandes, clusters esféricos, K conocido. Le perjudican los valores atípicos |
| DBSCAN | K desconocido, cualquier forma, encuentra ruido. Falla con densidad variable |
| Hierarchical | Datos pequeños, necesita un dendrograma. Memoria $O(n^2)$ |
| GMM | Clusters elípticos solapados, asignaciones suaves |
| Linkage de Ward | Fusiona con el menor aumento de varianza intra-cluster |

## Reducir y detectar: usa X cuando
type: command-table
from: phases/01-math-foundations/10-dimensionality-reduction/docs/en.md, phases/02-ml-fundamentals/16-anomaly-detection/docs/en.md

| Comando | Qué hace |
|---|---|
| PCA | Preprocesamiento y compresión. Rápido, varianza global |
| t-SNE | Plots 2D de vecindarios locales. Bajo 10k muestras |
| UMAP | Plots 2D a escala. Algo de estructura global |
| Kernel PCA | Manifold no lineal. La matriz kernel es n por n |
| Z-score / IQR | Una característica a la vez. Muy rápido |
| Isolation Forest | Sin supuestos. Funciona en altas dimensiones |
| LOF | Anomalías locales, clusters de distinta densidad. Lento |
| One-Class SVM | Datos pequeños a medianos. La matriz kernel crece cuadráticamente |

## Pipeline de detección de anomalías
type: flow
from: phases/02-ml-fundamentals/16-anomaly-detection/docs/en.md

1. **Baseline**: recoge un periodo con pocas anomalías o ninguna.
2. **Características**: añade estadísticas móviles, características de tiempo y ratios.
3. **Entrenar**: ajusta el detector sobre la línea base. Aprende lo normal.
4. **Puntuar**: da a cada observación nueva una puntuación de anomalía.
5. **Umbral**: elige el corte según el coste de falsas alarmas y omisiones.
6. **Alerta**: manda los puntos marcados a revisión humana.
7. **Feedback**: registra anomalías verdaderas y falsas alarmas. Ajusta el threshold.

## Valores por defecto y números
type: defaults
from: phases/02-ml-fundamentals/16-anomaly-detection/docs/en.md, phases/02-ml-fundamentals/16-anomaly-detection/code/anomaly_detection.py, phases/01-math-foundations/10-dimensionality-reduction/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `threshold` de z-score | 3.0 | El 99.7% de datos gaussianos está dentro |
| `factor` de IQR | 1.5 | 3.0 marca menos puntos |
| `n_estimators` | 100 | Árboles de aislamiento. Normalmente suficiente |
| `max_samples` | 256 | Filas por árbol, del paper original |
| Umbral de `predict` | 0.5 | Puntuación por encima es anomalía |
| `contamination` | 0.05 | Fija el corte nada más, no los scores |
| Perplejidad de t-SNE | 30 | Rango típico 5-50 |
| Varianza conservada | 0.95 | O 0.90 para el corte de PCA |

## Fallos y arreglos
type: troubleshooting
from: phases/02-ml-fundamentals/07-unsupervised-learning/docs/en.md, phases/02-ml-fundamentals/16-anomaly-detection/docs/en.md, phases/01-math-foundations/10-dimensionality-reduction/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| K-Means parte mal las lunas | Los clusters no son esféricos | Usa DBSCAN con eps=0.3 |
| Los resultados de K-Means cambian por ejecución | Mínimo local de la inercia | Fija la semilla o usa K-Means++ |
| El z-score pierde puntos | Datos multimodales o valores atípicos en entrenamiento | Usa IQR o Isolation Forest |
| Los métodos por característica pierden un punto | Anómalo solo en el espacio conjunto | Usa Isolation Forest |
| 99.9% de exactitud, ninguna captura | 0.1% de anomalías, la exactitud no sirve | Precision@k y AUPRC |
| Los operadores ignoran las alertas | Demasiadas falsas alarmas | Empieza con un threshold alto |
| La mediana del score sube | Los datos cambiaron o el modelo está viejo | Reentrena con datos normales recientes |
| Los gaps entre clusters de t-SNE difieren | Las distancias entre clusters no significan nada | Lee solo los clusters |

## Abreviaturas
type: glossary
from: phases/02-ml-fundamentals/07-unsupervised-learning/docs/en.md, phases/02-ml-fundamentals/16-anomaly-detection/docs/en.md, phases/01-math-foundations/10-dimensionality-reduction/docs/en.md

- **DBSCAN**: agrupamiento por densidad. Puntos núcleo, borde y ruido.
- **GMM**: Gaussian Mixture Model. K gaussianas con asignaciones suaves.
- **EM**: Expectation-Maximization. Paso E de probabilidades, paso M de parámetros.
- **PCA**: Principal Component Analysis. Ejes de varianza máxima.
- **t-SNE**: t-Distributed Stochastic Neighbor Embedding. Conserva vecinos.
- **UMAP**: Uniform Manifold Approximation and Projection. Más rápido, más global.
- **LOF**: Local Outlier Factor. Sobre 1.0 hay menos densidad que los vecinos.
- **AUPRC**: área bajo la curva precision-recall. Mejor que AUROC aquí.

## Preguntas
type: qa
from: phases/02-ml-fundamentals/07-unsupervised-learning/docs/en.md, phases/02-ml-fundamentals/16-anomaly-detection/docs/en.md, phases/01-math-foundations/10-dimensionality-reduction/docs/en.md

- **¿Cómo elijo K?** Busca el codo en la inercia. Comprueba la puntuación de silueta.
- **¿Por qué modelar datos normales?** Las anomalías son raras y cambian. Las desviaciones de lo normal incluyen tipos nuevos.
- **¿Cuál es el mejor setup de entrenamiento?** Semi-supervisado: ajusta solo sobre un set limpio de datos normales.
- **¿Pocas anomalías etiquetadas?** Úsalas para evaluación, no para entrenamiento.
- **¿Por qué Isolation Forest es rápido?** Cada árbol usa una pequeña submuestra.
- **¿Por qué reducir dimensiones?** En altas dimensiones las distancias convergen. La búsqueda nearest-neighbor deja de funcionar.