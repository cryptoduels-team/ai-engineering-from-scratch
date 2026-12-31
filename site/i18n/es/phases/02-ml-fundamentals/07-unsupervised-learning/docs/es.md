# Aprendizaje no supervisado

> Sin etiquetas, sin maestro. El algoritmo encuentra la estructura por sí solo.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 1 (Normas y distancias, Probabilidad y distribuciones), Lecciones 1-6 de la Fase 2
**Tiempo:** ~90 minutos

## Objetivos de aprendizaje

- Implementar K-Means, DBSCAN y modelos de mezcla gaussiana (GMM) desde cero y comparar su comportamiento de clustering
- Evaluar la calidad de los clústeres usando la puntuación de silueta y el método del codo para seleccionar la K óptima
- Explicar cuándo DBSCAN supera a K-Means e identificar qué algoritmo maneja los clústeres no esféricos y los valores atípicos
- Construir un pipeline de detección de anomalías con métodos de clustering para señalar los puntos que se desvían de los patrones normales

## El problema

Todas las lecciones de ML hasta ahora han asumido datos etiquetados: "aquí hay una entrada, aquí está la salida correcta". En el mundo real, las etiquetas son caras. Un hospital tiene millones de registros de pacientes, pero nadie ha etiquetado manualmente cada uno con una categoría de enfermedad. Un sitio de comercio electrónico tiene millones de sesiones de usuario, pero nadie ha etiquetado a mano los segmentos de clientes. Un equipo de seguridad tiene registros de red, pero nadie ha marcado cada anomalía.

El aprendizaje no supervisado encuentra patrones sin que nadie le diga qué buscar. Agrupa puntos de datos similares, descubre estructuras ocultas y saca a la luz anomalías. Si el aprendizaje supervisado es aprender de un libro de texto con solucionario, el aprendizaje no supervisado es mirar fijamente los datos en bruto hasta que los patrones se revelan solos.

El inconveniente: sin etiquetas, no puedes medir directamente lo que está "bien" o "mal". Necesitas herramientas distintas para evaluar si la estructura que encontró tu algoritmo es significativa.

## El concepto

### Clustering: agrupar cosas similares

El clustering asigna cada punto de datos a un grupo (clúster) de manera que los puntos dentro del mismo grupo sean más similares entre sí que con respecto a los puntos de otros grupos. La pregunta siempre es: ¿qué significa "similar"?

```mermaid
flowchart LR
    A[Datos sin procesar] --> B{Elige un método}
    B --> C[K-Means]
    B --> D[DBSCAN]
    B --> E[Agrupamiento jerárquico]
    B --> F[GMM]
    C --> G[Grupos esféricos sin jerarquía]
    D --> H[Formas arbitrarias y detección de ruido]
    E --> I[Árbol de grupos anidados]
    F --> J[Asignación probabilística y grupos elípticos]
```

### K-Means: el caballo de batalla

K-Means particiona los datos en exactamente K clústeres. Cada clúster tiene un centroide (su centro de masa), y cada punto pertenece al centroide más cercano.

Algoritmo de Lloyd:

1. Elegir K puntos aleatorios como centroides iniciales
2. Asignar cada punto de datos al centroide más cercano
3. Recalcular cada centroide como la media de sus puntos asignados
4. Repetir los pasos 2-3 hasta que las asignaciones dejen de cambiar

La función objetivo (inercia) mide la suma total de las distancias al cuadrado desde cada punto hasta su centroide asignado. K-Means la minimiza, pero solo encuentra un mínimo local. Distintas inicializaciones pueden dar resultados distintos.

### Elegir K

Dos métodos estándar:

**Método del codo:** Ejecutar K-Means para $K = 1, 2, 3, \ldots, n$. Graficar la inercia frente a K. Buscar el "codo" donde añadir más clústeres deja de reducir la inercia de forma significativa.

**Puntuación de silueta:** Para cada punto, medir cuán similar es a su propio clúster ($a$) frente al otro clúster más cercano ($b$). El coeficiente de silueta es $(b - a) / \max(a, b)$, y va de -1 (clúster equivocado) a +1 (bien agrupado). Promediar sobre todos los puntos para obtener una puntuación global.

### DBSCAN: clustering basado en densidad

K-Means asume que los clústeres son esféricos y exige que elijas K de antemano. DBSCAN no hace ninguna de las dos suposiciones. Encuentra los clústeres como regiones densas separadas por regiones dispersas.

Dos parámetros:
- **eps**: el radio de una vecindad
- **min_samples**: el número mínimo de puntos necesario para formar una región densa

Tres tipos de puntos:
- **Punto núcleo**: tiene al menos min_samples puntos dentro de la distancia eps
- **Punto frontera**: está dentro de eps de un punto núcleo, pero no es en sí mismo un punto núcleo
- **Punto de ruido**: no es núcleo ni frontera. Estos son los valores atípicos.

DBSCAN une en un mismo clúster los puntos núcleo que están dentro de eps entre sí. Los puntos frontera se unen al clúster de un punto núcleo cercano. Los puntos de ruido no pertenecen a ningún clúster.

Fortalezas: encuentra clústeres de cualquier forma, determina automáticamente el número de clústeres, identifica valores atípicos. Debilidad: tiene dificultades con clústeres de densidades variables.

### Clustering jerárquico

Construye un árbol (dendrograma) de clústeres anidados.

Aglomerativo (de abajo hacia arriba):
1. Empezar con cada punto como su propio clúster
2. Fusionar los dos clústeres más cercanos
3. Repetir hasta que quede un solo clúster
4. Cortar el dendrograma en el nivel deseado para obtener K clústeres

La "cercanía" entre clústeres puede medirse como:
- **Enlace simple**: la distancia mínima entre dos puntos cualquiera de los dos clústeres
- **Enlace completo**: la distancia máxima entre dos puntos cualquiera
- **Enlace promedio**: la distancia promedio entre todos los pares
- **Método de Ward**: la fusión que causa el menor aumento en la varianza total intra-clúster

### Modelos de mezcla gaussiana (GMM)

K-Means da asignaciones duras: cada punto pertenece exactamente a un clúster. GMM da asignaciones suaves: cada punto tiene una probabilidad de pertenecer a cada clúster.

GMM asume que los datos se generan a partir de una mezcla de K distribuciones gaussianas, cada una con su propia media y covarianza. El algoritmo Expectation-Maximization (EM) alterna entre:

- **E-step**: calcular la probabilidad de que cada punto pertenezca a cada gaussiana
- **M-step**: actualizar la media, la covarianza y el peso de mezcla de cada gaussiana para maximizar la verosimilitud de los datos

GMM puede modelar clústeres elípticos (no solo esféricos como K-Means) y maneja de forma natural los clústeres solapados.

### Cuándo usar cuál

| Método | Mejor para | Evitar cuando |
|--------|----------|------------|
| K-Means | Conjuntos de datos grandes, clústeres esféricos, K conocida | Formas irregulares, valores atípicos presentes |
| DBSCAN | K desconocida, formas arbitrarias, detección de valores atípicos | Densidades variables, dimensiones muy altas |
| Jerárquico | Conjuntos de datos pequeños, necesidad de un dendrograma, K desconocida | Conjuntos de datos grandes (memoria $O(n^2)$) |
| GMM | Clústeres solapados, asignaciones suaves necesarias | Conjuntos de datos muy grandes, demasiadas dimensiones |

### Detección de anomalías con clustering

El clustering se presta de forma natural a la detección de anomalías:
- **K-Means**: los puntos lejos de cualquier centroide son anomalías
- **DBSCAN**: los puntos de ruido son anomalías por definición
- **GMM**: los puntos con baja probabilidad bajo todas las gaussianas son anomalías

```figure
kmeans-step
```

## Constrúyelo

### Paso 1: K-Means desde cero

```python
import math
import random


def euclidean_distance(a, b):
    return math.sqrt(sum((ai - bi) ** 2 for ai, bi in zip(a, b)))


def kmeans(data, k, max_iterations=100, seed=42):
    random.seed(seed)
    n_features = len(data[0])

    centroids = random.sample(data, k)

    for iteration in range(max_iterations):
        clusters = [[] for _ in range(k)]
        assignments = []

        for point in data:
            distances = [euclidean_distance(point, c) for c in centroids]
            nearest = distances.index(min(distances))
            clusters[nearest].append(point)
            assignments.append(nearest)

        new_centroids = []
        for cluster in clusters:
            if len(cluster) == 0:
                new_centroids.append(random.choice(data))
                continue
            centroid = [
                sum(point[j] for point in cluster) / len(cluster)
                for j in range(n_features)
            ]
            new_centroids.append(centroid)

        if all(
            euclidean_distance(old, new) < 1e-6
            for old, new in zip(centroids, new_centroids)
        ):
            print(f"  Converged at iteration {iteration + 1}")
            break

        centroids = new_centroids

    return assignments, centroids
```

### Paso 2: método del codo y puntuación de silueta

```python
def compute_inertia(data, assignments, centroids):
    total = 0.0
    for point, cluster_id in zip(data, assignments):
        total += euclidean_distance(point, centroids[cluster_id]) ** 2
    return total


def silhouette_score(data, assignments):
    n = len(data)
    if n < 2:
        return 0.0

    clusters = {}
    for i, c in enumerate(assignments):
        clusters.setdefault(c, []).append(i)

    if len(clusters) < 2:
        return 0.0

    scores = []
    for i in range(n):
        own_cluster = assignments[i]
        own_members = [j for j in clusters[own_cluster] if j != i]

        if len(own_members) == 0:
            scores.append(0.0)
            continue

        a = sum(euclidean_distance(data[i], data[j]) for j in own_members) / len(own_members)

        b = float("inf")
        for cluster_id, members in clusters.items():
            if cluster_id == own_cluster:
                continue
            avg_dist = sum(euclidean_distance(data[i], data[j]) for j in members) / len(members)
            b = min(b, avg_dist)

        if max(a, b) == 0:
            scores.append(0.0)
        else:
            scores.append((b - a) / max(a, b))

    return sum(scores) / len(scores)


def find_best_k(data, max_k=10):
    print("Elbow method:")
    inertias = []
    for k in range(1, max_k + 1):
        assignments, centroids = kmeans(data, k)
        inertia = compute_inertia(data, assignments, centroids)
        inertias.append(inertia)
        print(f"  K={k}: inertia={inertia:.2f}")

    print("\nSilhouette scores:")
    for k in range(2, max_k + 1):
        assignments, centroids = kmeans(data, k)
        score = silhouette_score(data, assignments)
        print(f"  K={k}: silhouette={score:.4f}")

    return inertias
```

### Paso 3: DBSCAN desde cero

```python
def dbscan(data, eps, min_samples):
    n = len(data)
    labels = [-1] * n
    cluster_id = 0

    def region_query(point_idx):
        neighbors = []
        for i in range(n):
            if euclidean_distance(data[point_idx], data[i]) <= eps:
                neighbors.append(i)
        return neighbors

    visited = [False] * n

    for i in range(n):
        if visited[i]:
            continue
        visited[i] = True

        neighbors = region_query(i)

        if len(neighbors) < min_samples:
            labels[i] = -1
            continue

        labels[i] = cluster_id
        seed_set = list(neighbors)
        seed_set.remove(i)

        j = 0
        while j < len(seed_set):
            q = seed_set[j]

            if not visited[q]:
                visited[q] = True
                q_neighbors = region_query(q)
                if len(q_neighbors) >= min_samples:
                    for nb in q_neighbors:
                        if nb not in seed_set:
                            seed_set.append(nb)

            if labels[q] == -1:
                labels[q] = cluster_id

            j += 1

        cluster_id += 1

    return labels
```

### Paso 4: modelo de mezcla gaussiana (algoritmo EM)

```python
def gmm(data, k, max_iterations=100, seed=42):
    random.seed(seed)
    n = len(data)
    d = len(data[0])

    indices = random.sample(range(n), k)
    means = [list(data[i]) for i in indices]
    variances = [1.0] * k
    weights = [1.0 / k] * k

    def gaussian_pdf(x, mean, variance):
        d = len(x)
        coeff = 1.0 / ((2 * math.pi * variance) ** (d / 2))
        exponent = -sum((xi - mi) ** 2 for xi, mi in zip(x, mean)) / (2 * variance)
        return coeff * math.exp(max(exponent, -500))

    for iteration in range(max_iterations):
        responsibilities = []
        for i in range(n):
            probs = []
            for j in range(k):
                probs.append(weights[j] * gaussian_pdf(data[i], means[j], variances[j]))
            total = sum(probs)
            if total == 0:
                total = 1e-300
            responsibilities.append([p / total for p in probs])

        old_means = [list(m) for m in means]

        for j in range(k):
            r_sum = sum(responsibilities[i][j] for i in range(n))
            if r_sum < 1e-10:
                continue

            weights[j] = r_sum / n

            for dim in range(d):
                means[j][dim] = sum(
                    responsibilities[i][j] * data[i][dim] for i in range(n)
                ) / r_sum

            variances[j] = sum(
                responsibilities[i][j]
                * sum((data[i][dim] - means[j][dim]) ** 2 for dim in range(d))
                for i in range(n)
            ) / (r_sum * d)
            variances[j] = max(variances[j], 1e-6)

        shift = sum(
            euclidean_distance(old_means[j], means[j]) for j in range(k)
        )
        if shift < 1e-6:
            print(f"  GMM converged at iteration {iteration + 1}")
            break

    assignments = []
    for i in range(n):
        assignments.append(responsibilities[i].index(max(responsibilities[i])))

    return assignments, means, weights, responsibilities
```

### Paso 5: generar datos de prueba y ejecutar todo

```python
def make_blobs(centers, n_per_cluster=50, spread=0.5, seed=42):
    random.seed(seed)
    data = []
    true_labels = []
    for label, (cx, cy) in enumerate(centers):
        for _ in range(n_per_cluster):
            x = cx + random.gauss(0, spread)
            y = cy + random.gauss(0, spread)
            data.append([x, y])
            true_labels.append(label)
    return data, true_labels


def make_moons(n_samples=200, noise=0.1, seed=42):
    random.seed(seed)
    data = []
    labels = []
    n_half = n_samples // 2
    for i in range(n_half):
        angle = math.pi * i / n_half
        x = math.cos(angle) + random.gauss(0, noise)
        y = math.sin(angle) + random.gauss(0, noise)
        data.append([x, y])
        labels.append(0)
    for i in range(n_half):
        angle = math.pi * i / n_half
        x = 1 - math.cos(angle) + random.gauss(0, noise)
        y = 1 - math.sin(angle) - 0.5 + random.gauss(0, noise)
        data.append([x, y])
        labels.append(1)
    return data, labels


if __name__ == "__main__":
    centers = [[2, 2], [8, 3], [5, 8]]
    data, true_labels = make_blobs(centers, n_per_cluster=50, spread=0.8)

    print("=== K-Means on 3 blobs ===")
    assignments, centroids = kmeans(data, k=3)
    print(f"  Centroids: {[[round(c, 2) for c in cent] for cent in centroids]}")
    sil = silhouette_score(data, assignments)
    print(f"  Silhouette score: {sil:.4f}")

    print("\n=== Elbow Method ===")
    find_best_k(data, max_k=6)

    print("\n=== DBSCAN on 3 blobs ===")
    db_labels = dbscan(data, eps=1.5, min_samples=5)
    n_clusters = len(set(db_labels) - {-1})
    n_noise = db_labels.count(-1)
    print(f"  Found {n_clusters} clusters, {n_noise} noise points")

    print("\n=== GMM on 3 blobs ===")
    gmm_assignments, gmm_means, gmm_weights, _ = gmm(data, k=3)
    print(f"  Means: {[[round(m, 2) for m in mean] for mean in gmm_means]}")
    print(f"  Weights: {[round(w, 3) for w in gmm_weights]}")
    gmm_sil = silhouette_score(data, gmm_assignments)
    print(f"  Silhouette score: {gmm_sil:.4f}")

    print("\n=== DBSCAN on moons (non-spherical clusters) ===")
    moon_data, moon_labels = make_moons(n_samples=200, noise=0.1)
    moon_db = dbscan(moon_data, eps=0.3, min_samples=5)
    n_moon_clusters = len(set(moon_db) - {-1})
    n_moon_noise = moon_db.count(-1)
    print(f"  Found {n_moon_clusters} clusters, {n_moon_noise} noise points")

    print("\n=== K-Means on moons (will fail to separate) ===")
    moon_km, moon_centroids = kmeans(moon_data, k=2)
    moon_sil = silhouette_score(moon_data, moon_km)
    print(f"  Silhouette score: {moon_sil:.4f}")
    print("  K-Means splits moons poorly because they are not spherical")

    print("\n=== Anomaly detection with DBSCAN ===")
    anomaly_data = list(data)
    anomaly_data.append([20.0, 20.0])
    anomaly_data.append([-5.0, -5.0])
    anomaly_data.append([15.0, 0.0])
    anomaly_labels = dbscan(anomaly_data, eps=1.5, min_samples=5)
    anomalies = [
        anomaly_data[i]
        for i in range(len(anomaly_labels))
        if anomaly_labels[i] == -1
    ]
    print(f"  Detected {len(anomalies)} anomalies")
    for a in anomalies[-3:]:
        print(f"    Point {[round(v, 2) for v in a]}")
```

## Úsalo

Con scikit-learn, los mismos algoritmos se reducen a una sola línea:

```python
from sklearn.cluster import KMeans, DBSCAN, AgglomerativeClustering
from sklearn.mixture import GaussianMixture
from sklearn.metrics import silhouette_score as sklearn_silhouette

km = KMeans(n_clusters=3, random_state=42).fit(data)
db = DBSCAN(eps=1.5, min_samples=5).fit(data)
agg = AgglomerativeClustering(n_clusters=3).fit(data)
gmm_model = GaussianMixture(n_components=3, random_state=42).fit(data)
```

Las versiones hechas desde cero te muestran exactamente qué calculan estas bibliotecas. K-Means itera entre asignar y recalcular. DBSCAN hace crecer los clústeres desde semillas densas. GMM alterna entre esperanza y maximización. Las versiones de biblioteca añaden estabilidad numérica, una inicialización más inteligente (K-Means++) y aceleración por GPU, pero la lógica central es la misma.

## Publícalo

Esta lección produce implementaciones funcionales de K-Means, DBSCAN y GMM desde cero. El código de clustering puede reutilizarse como base para métodos no supervisados más avanzados.

## Ejercicios

1. Implementa la inicialización de K-Means++: en lugar de elegir centroides al azar, elige el primero aleatoriamente y cada centroide posterior con una probabilidad proporcional a su distancia al cuadrado respecto al centroide existente más cercano. Compara la velocidad de convergencia con la de la inicialización aleatoria.
2. Añade el clustering jerárquico aglomerativo al código. Implementa el enlace de Ward y genera un dendrograma (como una lista anidada de fusiones). Córtalo en distintos niveles y compara con los resultados de K-Means.
3. Construye un pipeline sencillo de detección de anomalías: ejecuta DBSCAN y GMM sobre los mismos datos y marca los puntos que ambos métodos coinciden en considerar valores atípicos (ruido en DBSCAN, baja probabilidad en GMM). Mide el solapamiento y discute cuándo los métodos discrepan.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|----------------|----------------------|
| Clustering | "Agrupar cosas similares" | Particionar los datos en subconjuntos donde la similitud intra-grupo supera la similitud inter-grupo, medida con una métrica de distancia específica |
| Centroide | "El centro de un clúster" | La media de todos los puntos asignados a un clúster; K-Means la usa como representante del clúster |
| Inercia | "Lo apretados que están los clústeres" | Suma de las distancias al cuadrado de cada punto a su centroide asignado; cuanto más baja, más compactos |
| Puntuación de silueta | "Lo bien separados que están los clústeres" | Para cada punto, $(b - a) / \max(a, b)$ donde $a$ es la distancia media intra-clúster y $b$ es la distancia media al clúster más cercano |
| Punto núcleo | "Un punto en una región densa" | Un punto con al menos min_samples vecinos dentro de la distancia eps, en DBSCAN |
| Algoritmo EM | "K-Means suave" | Expectation-Maximization: calcular iterativamente las probabilidades de pertenencia (E-step) y actualizar los parámetros de las distribuciones (M-step) |
| Dendrograma | "Un árbol de clústeres" | Un diagrama en árbol que muestra el orden y la distancia a la que se fusionaron los clústeres en el clustering jerárquico |
| Anomalía | "Un valor atípico" | Un punto de datos que no se ajusta al patrón esperado, identificado como ruido por DBSCAN o como baja probabilidad por GMM |

## Lecturas recomendadas

- [Stanford CS229 - Aprendizaje no supervisado](https://cs229.stanford.edu/notes2022fall/main_notes.pdf) - apuntes de clase de Andrew Ng sobre clustering y EM
- [Guía de clustering de scikit-learn](https://scikit-learn.org/stable/modules/clustering.html) - comparación práctica de todos los algoritmos de clustering con ejemplos visuales
- [Artículo original de DBSCAN (Ester et al., 1996)](https://www.aaai.org/Papers/KDD/1996/KDD96-037.pdf) - el artículo que introdujo el clustering basado en densidad