# Normas y distancias

> Tu función de distancia define qué significa "similar". Elige mal y todo lo que viene después se rompe.

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Fase 1, Lecciones 01 (Intuición de Álgebra Lineal), 02 (Vectores, Matrices y Operaciones)
**Time:** ~90 minutos

## Objetivos de aprendizaje

- Implementar desde cero las funciones de distancia L1, L2, coseno, Mahalanobis, Jaccard y edición
- Seleccionar la métrica de distancia adecuada para una tarea de ML dada y explicar por qué las alternativas fallan
- Conectar las normas L1 y L2 con la regularización LASSO y Ridge y sus regiones de restricción geométricas
- Demostrar cómo el mismo conjunto de datos produce vecinos más cercanos distintos bajo diferentes métricas

## El problema

Tienes dos vectores. Quizá son embeddings de palabras. Quizá son perfiles de usuario. Quizá son arreglos de píxeles. Necesitas saber: ¿qué tan cerca están?

La respuesta depende por completo de qué función de distancia elijas. Dos puntos de datos pueden ser vecinos más cercanos bajo una métrica y estar muy alejados bajo otra. Tu clasificador KNN, tu motor de recomendación, tu base de datos vectorial, tu algoritmo de clustering, tu función de pérdida -- todos dependen de esta elección. Si te equivocas, tu modelo optimizará lo que no debe.

No existe una distancia mejor universal. L2 funciona para datos espaciales. La similitud de coseno domina en NLP. Jaccard maneja conjuntos. La distancia de edición maneja cadenas. Mahalanobis tiene en cuenta las correlaciones. Wasserstein mueve masa de probabilidad. Cada una codifica una suposición diferente sobre qué significa "similar".

Esta lección construye desde cero cada función de distancia principal, te muestra cuándo cada una es la herramienta adecuada y demuestra cómo los mismos datos producen vecinos más cercanos completamente diferentes según la métrica que uses.

## El concepto

### Normas: medir la magnitud de un vector

Una norma mide el "tamaño" de un vector. Toda función de distancia entre dos vectores puede escribirse como la norma de su diferencia: $d(a, b) = \lVert a - b \rVert$. Así que entender las normas es entender las distancias.

### Norma L1 (distancia de Manhattan)

La norma L1 suma los valores absolutos de todas las componentes.

```math
\lVert x \rVert_1 = |x_1| + |x_2| + \cdots + |x_n|
```

Se llama distancia de Manhattan porque mide cuánto caminas en una cuadrícula urbana donde solo puedes moverte a lo largo de los ejes. Sin diagonales.

```
Point A = (1, 1)
Point B = (4, 5)

L1 distance = |4-1| + |5-1| = 3 + 4 = 7

On a grid, you walk 3 blocks east and 4 blocks north.
```

Cuándo usar L1:
- Datos dispersos de alta dimensión (características de texto, codificaciones one-hot)
- Cuando quieres robustez frente a valores atípicos (una sola diferencia enorme no domina)
- Problemas de selección de características (la regularización L1 promueve la dispersión)

Conexión con la regularización L1 (Lasso): añadir $\lVert w \rVert_1$ a tu función de pérdida penaliza la suma de los valores absolutos de los pesos. Esto empuja los pesos pequeños exactamente a cero, realizando una selección automática de características. La penalización L1 crea regiones de restricción con forma de diamante en el espacio de pesos, y las esquinas de los diamantes están sobre los ejes, donde algunos pesos son cero.

Conexión con las funciones de pérdida: el Error Absoluto Medio (MAE) es la distancia L1 promedio entre predicciones y objetivos. Penaliza todos los errores de forma lineal, lo que lo hace robusto frente a valores atípicos en comparación con el MSE.

### Norma L2 (distancia euclidiana)

La norma L2 es la distancia en línea recta. La raíz cuadrada de la suma de las componentes al cuadrado.

```math
\lVert x \rVert_2 = \sqrt{x_1^2 + x_2^2 + \cdots + x_n^2}
```

Esta es la distancia que aprendiste en la clase de geometría. Pitágoras en $n$ dimensiones.

```
Point A = (1, 1)
Point B = (4, 5)

L2 distance = sqrt((4-1)^2 + (5-1)^2) = sqrt(9 + 16) = sqrt(25) = 5.0

The straight line, cutting diagonally through the grid.
```

Cuándo usar L2:
- Datos continuos de dimensión baja a media
- Cuando las escalas de las características son comparables
- Distancias físicas (datos espaciales, lecturas de sensores)
- Similitud de imágenes a nivel de píxel

Conexión con la regularización L2 (Ridge): añadir $\lVert w \rVert_2^2$ a tu función de pérdida penaliza los pesos grandes. A diferencia de L1, no empuja los pesos a cero. Encoge todos los pesos hacia cero proporcionalmente. La penalización L2 crea regiones de restricción circulares, por lo que no hay esquinas sobre los ejes. Los pesos se vuelven pequeños, pero rara vez exactamente cero.

Conexión con las funciones de pérdida: el Error Cuadrático Medio (MSE) es el promedio de las distancias L2 al cuadrado. Elevar al cuadrado penaliza los errores grandes con más fuerza que los pequeños.

```math
\begin{aligned}
\text{MAE (L1 loss):} \quad & |y - \hat{y}| && \text{Linear penalty. Robust to outliers.} \\
\text{MSE (L2 loss):} \quad & (y - \hat{y})^2 && \text{Quadratic penalty. Sensitive to outliers.}
\end{aligned}
```

### Normas Lp: la familia general

L1 y L2 son casos particulares de la norma Lp:

```math
\lVert x \rVert_p = (|x_1|^p + |x_2|^p + \cdots + |x_n|^p)^{1/p}
```

Diferentes valores de $p$ producen "bolas unitarias" de formas distintas (el conjunto de todos los puntos a distancia menor o igual que 1 del origen; las formas de abajo son sus fronteras):

```
p=1:    Diamond shape      (corners on axes)
p=2:    Circle/sphere      (the usual round ball)
p=3:    Superellipse       (rounded square)
p=inf:  Square/hypercube   (flat sides along axes)
```

### Norma L-infinito (distancia de Chebyshev)

A medida que $p$ tiende a infinito, la norma Lp converge al máximo de los valores absolutos de las componentes.

```math
\lVert x \rVert_\infty = \max(|x_1|, |x_2|, \ldots, |x_n|)
```

La distancia entre dos puntos está determinada por la única dimensión en la que más difieren. Todas las demás dimensiones se ignoran.

```math
\begin{aligned}
\text{Point } A &= (1, 1) \\
\text{Point } B &= (4, 5) \\[6pt]
L_\infty \text{ distance} &= \max(|4-1|, |5-1|) = \max(3, 4) = 4
\end{aligned}
```

Cuándo usar L-infinito:
- Cuando importa la desviación en el peor caso en cualquier dimensión individual
- Tableros de juego (un rey en ajedrez se mueve en L-infinito: un paso en cualquier dirección cuesta 1)
- Tolerancias de fabricación (cada dimensión debe estar dentro de la especificación)

### Similitud de coseno y distancia de coseno

La similitud de coseno mide el ángulo entre dos vectores, ignorando sus magnitudes.

```math
\text{cos\_sim}(a, b) = \frac{a \cdot b}{\lVert a \rVert_2 \, \lVert b \rVert_2}
```

Va de -1 (direcciones opuestas) a +1 (misma dirección). Los vectores perpendiculares tienen similitud de coseno 0.

La distancia de coseno lo convierte en una distancia: cosine_distance = 1 - cosine_similarity. Va de 0 (dirección idéntica) a 2 (dirección opuesta).

```math
\begin{aligned}
& a = (1, 0) \qquad b = (1, 1) \\[6pt]
& \text{cos\_sim} = \frac{1 \cdot 1 + 0 \cdot 1}{1 \cdot \sqrt{2}} = \frac{1}{\sqrt{2}} = 0.707 \\
& \text{cos\_dist} = 1 - 0.707 = 0.293
\end{aligned}
```

Por qué el coseno domina en NLP y embeddings: en texto, la longitud del documento no debería afectar la similitud. Un documento sobre gatos que sea el doble de largo que otro documento sobre gatos debería seguir siendo "similar". La similitud de coseno ignora la magnitud (longitud) y solo le importa la dirección. Dos documentos con la misma distribución de palabras pero longitudes distintas apuntan en la misma dirección y obtienen una similitud de coseno de 1.0.

Cuándo usar la similitud de coseno:
- Similitud de texto (vectores TF-IDF, embeddings de palabras, embeddings de oraciones)
- Cualquier dominio donde la magnitud sea ruido y la dirección sea señal
- Sistemas de recomendación (vectores de preferencias de usuario)
- Búsqueda con embeddings (las bases de datos vectoriales casi siempre usan coseno o producto punto)

### Similitud por producto punto vs similitud de coseno

El producto punto de dos vectores es:

```math
\begin{aligned}
a \cdot b &= a_1 b_1 + a_2 b_2 + \cdots + a_n b_n \\
&= \lVert a \rVert \, \lVert b \rVert \cos(\text{angle})
\end{aligned}
```

La similitud de coseno es el producto punto normalizado por ambas magnitudes. Cuando ambos vectores ya están normalizados a la unidad (magnitud = 1), el producto punto y la similitud de coseno son idénticos.

```math
\text{If } \lVert a \rVert = 1 \text{ and } \lVert b \rVert = 1: \quad a \cdot b = \cos(\text{angle between } a \text{ and } b)
```

Cuándo difieren: el producto punto incluye información de magnitud. Un vector con mayor magnitud obtiene una puntuación de producto punto más alta. Esto importa en algunos sistemas de recuperación donde quieres que los elementos "populares" queden mejor posicionados. La magnitud actúa como una señal implícita de calidad o importancia.

```
a = (3, 0)    b = (1, 0)    c = (0, 1)

dot(a, b) = 3     dot(a, c) = 0
cos(a, b) = 1.0   cos(a, c) = 0.0

Both agree on direction, but dot product also reflects magnitude.
```

En la práctica:
- Usa similitud de coseno cuando quieras similitud puramente direccional
- Usa producto punto cuando las magnitudes contengan información significativa
- Muchas bases de datos vectoriales (Pinecone, Weaviate, Qdrant) te permiten elegir entre ellas
- Si tus embeddings están normalizados en L2, la elección no importa

### Distancia de Mahalanobis

La distancia euclidiana trata todas las dimensiones por igual. Pero si tus características están correlacionadas o tienen escalas distintas, L2 da resultados engañosos.

La distancia de Mahalanobis tiene en cuenta la estructura de covarianza de los datos.

```math
d_M(x, y) = \sqrt{(x - y)^T S^{-1} (x - y)}
```

donde $S$ es la matriz de covarianza de los datos.

Intuitivamente: la distancia de Mahalanobis primero decorrelaciona y normaliza los datos (blanqueamiento), y luego calcula la distancia L2 en ese espacio transformado. Si $S$ es la matriz identidad (características sin correlación y con varianza unitaria), la distancia de Mahalanobis se reduce a la distancia euclidiana.

```
Example: height and weight are correlated.
Someone 6'2" and 180 lbs is not unusual.
Someone 5'0" and 180 lbs is unusual.

Euclidean distance might say they are equally far from the mean.
Mahalanobis distance correctly identifies the second as an outlier
because it accounts for the height-weight correlation.
```

Cuándo usar la distancia de Mahalanobis:
- Detección de valores atípicos (los puntos con una distancia de Mahalanobis grande respecto a la media son atípicos)
- Clasificación cuando las características tienen escalas y correlaciones distintas
- Cuando tienes suficientes datos para estimar una matriz de covarianza confiable
- Control de calidad en manufactura (monitoreo multivariado de procesos)

### Similitud de Jaccard (para conjuntos)

La similitud de Jaccard mide la superposición entre dos conjuntos.

```math
J(A, B) = \frac{|A \cap B|}{|A \cup B|}
```

Va de 0 (sin superposición) a 1 (conjuntos idénticos). Distancia de Jaccard = 1 - similitud de Jaccard.

```
A = {cat, dog, fish}
B = {cat, bird, fish, snake}

Intersection = {cat, fish}         size = 2
Union = {cat, dog, fish, bird, snake}  size = 5

Jaccard similarity = 2/5 = 0.4
Jaccard distance = 0.6
```

Cuándo usar Jaccard:
- Comparar conjuntos de etiquetas, categorías o características
- Similitud entre documentos basada en la presencia de palabras (no en su frecuencia)
- Detección de casi-duplicados (aproximación de Jaccard con MinHash)
- Comparar vectores de características binarios (datos de presencia/ausencia)
- Evaluar modelos de segmentación (Intersection over Union = Jaccard)

### Distancia de edición (distancia de Levenshtein)

La distancia de edición cuenta el número mínimo de operaciones de un solo carácter necesarias para transformar una cadena en otra. Las operaciones son: insertar, eliminar o sustituir.

```
"kitten" -> "sitting"

kitten -> sitten  (substitute k -> s)
sitten -> sittin  (substitute e -> i)
sittin -> sitting (insert g)

Edit distance = 3
```

Se calcula con programación dinámica. Se llena una matriz donde la entrada $(i, j)$ es la distancia de edición entre los primeros $i$ caracteres de la cadena A y los primeros $j$ caracteres de la cadena B.

```
        ""  s  i  t  t  i  n  g
    ""   0  1  2  3  4  5  6  7
    k    1  1  2  3  4  5  6  7
    i    2  2  1  2  3  4  5  6
    t    3  3  2  1  2  3  4  5
    t    4  4  3  2  1  2  3  4
    e    5  5  4  3  2  2  3  4
    n    6  6  5  4  3  3  2  3
```

Cuándo usar la distancia de edición:
- Verificación y corrección ortográfica
- Alineación de secuencias de ADN (con operaciones ponderadas)
- Coincidencia difusa de cadenas
- Deduplicación de datos de texto desordenados

### Divergencia KL (no es una distancia, pero se usa como tal)

La divergencia KL mide en qué se diferencia una distribución de probabilidad de otra. Se cubre en la Lección 09, pero pertenece a esta discusión porque la gente la usa como una "distancia" pese a no serlo.

```math
D_{KL}(P \,\|\, Q) = \sum_x p(x) \log\frac{p(x)}{q(x)}
```

Propiedad crítica: la divergencia KL NO es simétrica.

```math
D_{KL}(P \,\|\, Q) \ne D_{KL}(Q \,\|\, P)
```

Esto significa que no cumple el requisito básico de una métrica de distancia. Tampoco satisface la desigualdad triangular. Es una divergencia, no una distancia.

La KL hacia adelante $(D_{KL}(P \Vert Q))$ es "buscadora de medias": $Q$ intenta cubrir todos los modos de $P$.
La KL inversa $(D_{KL}(Q \Vert P))$ es "buscadora de modos": $Q$ se centra en un solo modo de $P$.

Dónde encontrarás la divergencia KL:
- VAEs (el término KL del ELBO empuja la distribución latente hacia una prior)
- Destilación de conocimiento (el estudiante intenta igualar la distribución del maestro)
- RLHF (la penalización KL mantiene el modelo ajustado cerca del modelo base)
- Métodos de gradiente de política (restringen las actualizaciones de la política)

### Distancia de Wasserstein (distancia del transportador de tierra)

La distancia de Wasserstein mide el "trabajo" mínimo necesario para transformar una distribución de probabilidad en otra. Piénsalo así: si una distribución es un montón de tierra y la otra es un agujero, ¿cuánta tierra tienes que mover y a qué distancia?

```math
W(P, Q) = \inf_{\gamma} \mathbb{E}[d(x, y)] \quad \text{(over all transport plans } \gamma\text{)}
```

Para distribuciones en 1D, se simplifica a la integral de la diferencia absoluta entre las funciones de distribución acumulativa:

```math
W_1(P, Q) = \int |\text{CDF}_P(x) - \text{CDF}_Q(x)| \, dx
```

Por qué importa Wasserstein:
- Es una métrica verdadera (simétrica, satisface la desigualdad triangular)
- Proporciona gradientes incluso cuando las distribuciones no se superponen (la divergencia KL tiende a infinito)
- Esta propiedad la hizo central en las Wasserstein GANs (WGANs), que resolvieron la inestabilidad de entrenamiento de las GANs originales

```
Distributions with no overlap:

P: [1, 0, 0, 0, 0]    Q: [0, 0, 0, 0, 1]

KL divergence: infinity (log of zero)
Wasserstein: 4 (move all mass 4 bins)

Wasserstein gives a meaningful gradient. KL does not.
```

Cuándo usar Wasserstein:
- Entrenamiento de GANs (WGAN, WGAN-GP)
- Comparar distribuciones que pueden no superponerse
- Problemas de transporte óptimo
- Recuperación de imágenes (comparación de histogramas de color)

### Por qué diferentes tareas necesitan diferentes distancias

| Tarea | Mejor distancia | Por qué |
|------|--------------|-----|
| Similitud de texto | Coseno | La magnitud es ruido, la dirección es el significado |
| Comparación de píxeles de imagen | L2 | Las relaciones espaciales importan, las características tienen escalas comparables |
| Características dispersas de alta dimensión | L1 | Robusta, no amplifica grandes diferencias poco frecuentes |
| Superposición de conjuntos (etiquetas, categorías) | Jaccard | Los datos son naturalmente conjuntos, no vectores |
| Coincidencia de cadenas | Distancia de edición | Las operaciones reflejan la intuición humana de edición |
| Detección de valores atípicos | Mahalanobis | Tiene en cuenta las correlaciones y escalas de las características |
| Comparación de distribuciones | Divergencia KL | Mide la información perdida al usar $Q$ en lugar de $P$ |
| Entrenamiento de GANs | Wasserstein | Proporciona gradientes incluso cuando las distribuciones no se superponen |
| Embeddings (base de datos vectorial) | Coseno o producto punto | Los embeddings se entrenan para codificar el significado en la dirección |
| Recomendación | Producto punto | La magnitud puede codificar popularidad o confianza |
| Secuencias de ADN | Distancia de edición ponderada | Los costos de sustitución varían según el par de nucleótidos |
| Control de calidad de manufactura | L-infinito | Importa la desviación en el peor caso en cualquier dimensión |

### Conexión con las funciones de pérdida

Las funciones de pérdida son funciones de distancia aplicadas a predicciones vs objetivos.

```
Loss function       Distance it uses       Behavior
MSE                 L2 squared             Penalizes large errors heavily
MAE                 L1                     Penalizes all errors equally
Huber loss          L1 for large errors,   Best of both: robust to outliers,
                    L2 for small errors    smooth gradient near zero
Cross-entropy       KL divergence          Measures distribution mismatch
Hinge loss          max(0, margin - d)     Only penalizes below margin
Triplet loss        L2 (typically)         Pulls positives close, pushes
                                           negatives away
Contrastive loss    L2                     Similar pairs close, dissimilar
                                           pairs beyond margin
```

### Conexión con la regularización

La regularización añade una penalización de norma sobre los pesos a la función de pérdida.

```
L1 regularization (Lasso):   loss + lambda * ||w||_1
  -> Sparse weights. Some weights become exactly zero.
  -> Automatic feature selection.
  -> Solution has corners (non-differentiable at zero).

L2 regularization (Ridge):   loss + lambda * ||w||_2^2
  -> Small weights. All weights shrink toward zero.
  -> No feature selection (nothing goes to exactly zero).
  -> Smooth solution everywhere.

Elastic Net:                  loss + lambda_1 * ||w||_1 + lambda_2 * ||w||_2^2
  -> Combines sparsity of L1 with stability of L2.
  -> Groups of correlated features are kept or dropped together.
```

Por qué L1 produce dispersión y L2 no: imagina la región de restricción en el espacio de pesos 2D. L1 es un diamante, L2 es un círculo. Las curvas de nivel de la función de pérdida (elipses) tienen más probabilidad de tocar el diamante en una esquina, donde uno de los pesos es cero. Tocan el círculo en un punto suave, donde ambos pesos son distintos de cero.

### Búsqueda de vecinos más cercanos

Toda función de distancia implica un problema de búsqueda de vecinos más cercanos: dado un punto de consulta, encontrar los puntos más cercanos de un conjunto de datos.

La búsqueda exacta de vecinos más cercanos cuesta $O(n \cdot d)$ por consulta en un conjunto de datos de $n$ puntos con $d$ dimensiones. Para conjuntos de datos grandes, esto es demasiado lento.

Los algoritmos de Vecino Más Cercano Aproximado (ANN) intercambian una pequeña cantidad de precisión por ganancias enormes de velocidad:

```
Algorithm         Approach                      Used by
KD-trees          Axis-aligned space partition   scikit-learn (low-dim)
Ball trees        Nested hyperspheres            scikit-learn (medium-dim)
LSH               Random hash projections        Near-duplicate detection
HNSW              Hierarchical navigable         FAISS, Qdrant, Weaviate
                  small-world graph
IVF               Inverted file index with       FAISS (billion-scale)
                  cluster-based search
Product quant.    Compress vectors, search       FAISS (memory-constrained)
                  in compressed space
```

HNSW (Hierarchical Navigable Small World) es el algoritmo dominante en las bases de datos vectoriales modernas. Construye un grafo multicapa donde cada nodo se conecta con sus vecinos más cercanos aproximados. La búsqueda comienza en la capa superior (dispersa, saltos largos) y desciende hasta la capa inferior (densa, saltos cortos).

```figure
norm-unit-balls
```

## Constrúyelo

### Paso 1: Todas las funciones de norma y distancia

Consulta `code/distances.py` para la implementación completa. Cada función está construida desde cero usando solo matemáticas básicas de Python. El archivo `code/distances.ts` es una adaptación a TypeScript con las mismas funciones y demos.

### Paso 2: Los mismos datos, distintas distancias, distintos vecinos

La demo en `distances.py` crea un conjunto de datos, elige un punto de consulta y muestra cómo cambia el vecino más cercano según la métrica de distancia. El punto que está "más cerca" bajo L1 puede no ser el más cercano bajo L2 o coseno.

### Paso 3: Búsqueda de similitud con embeddings

El código incluye una búsqueda de similitud de embeddings simulada que encuentra los "documentos" más similares a una consulta usando similitud de coseno vs distancia L2, mostrando que los rankings pueden diferir.

## Úsalo

El uso práctico más común: encontrar elementos similares en una base de datos vectorial.

```python
import numpy as np

def cosine_similarity_matrix(X):
    norms = np.linalg.norm(X, axis=1, keepdims=True)
    norms = np.where(norms == 0, 1, norms)
    X_normalized = X / norms
    return X_normalized @ X_normalized.T

embeddings = np.random.randn(1000, 768)

sim_matrix = cosine_similarity_matrix(embeddings)

query_idx = 0
similarities = sim_matrix[query_idx]
top_k = np.argsort(similarities)[::-1][1:6]
print(f"Top 5 most similar to item 0: {top_k}")
print(f"Similarities: {similarities[top_k]}")
```

Cuando llamas a `model.encode(text)` y luego buscas en una base de datos vectorial, esto es lo que sucede bajo el capó. El modelo de embeddings mapea el texto a vectores. La base de datos vectorial calcula la similitud de coseno (o el producto punto) entre tu vector de consulta y cada vector almacenado, usando algoritmos ANN para no tener que revisar todos.

## Ejercicios

1. Calcula las distancias L1, L2 y L-infinito entre (1, 2, 3) y (4, 0, 6). Verifica que $L_\infty \le L_2 \le L_1$ siempre se cumple para cualquier par de puntos. Demuestra por qué este orden está garantizado.

2. Crea dos vectores donde la similitud de coseno sea alta (> 0.9) pero la distancia L2 sea grande (> 10). Explica geométricamente qué está sucediendo. Luego crea dos vectores donde la similitud de coseno sea baja (< 0.3) pero la distancia L2 sea pequeña (< 0.5).

3. Implementa una función que tome un conjunto de datos y un punto de consulta, y devuelva el vecino más cercano bajo distancia L1, L2, coseno y Mahalanobis. Encuentra un conjunto de datos donde las cuatro discrepen sobre cuál es el punto más cercano.

4. Calcula a mano la distancia de Wasserstein entre [0.5, 0.5, 0, 0] y [0, 0, 0.5, 0.5] usando el método de la CDF. Luego calcúlala entre [0.25, 0.25, 0.25, 0.25] y [0, 0, 0.5, 0.5]. ¿Cuál es mayor y por qué?

5. Implementa MinHash para similitud de Jaccard aproximada. Genera 100 conjuntos aleatorios, calcula el Jaccard exacto para todos los pares y compáralo con la aproximación de MinHash usando 50, 100 y 200 funciones hash. Grafica el error de aproximación.

### Pistas

**Ejercicio 1.** El vector de diferencias es (-3, 2, -3), así que calcula las tres normas de ese vector con `l1_norm`, `l2_norm` y `linf_norm`. Para la demostración, compara el mayor $\lvert d_i \rvert$ con la suma de cuadrados, y compara la suma de cuadrados con el cuadrado de la suma de los valores absolutos.

**Ejercicio 2.** La similitud de coseno ignora la longitud, así que empieza con dos vectores que apunten casi en la misma dirección y haz uno de ellos mucho más largo. Para el segundo caso, usa dos vectores cortos cerca del origen que apunten en direcciones distintas, y luego verifica ambas condiciones con `cosine_similarity` y `l2_distance`.

**Ejercicio 3.** Llama a `find_nearest_neighbor(query, dataset, distance_fn)` una vez por cada uno de `l1_distance`, `l2_distance`, `cosine_distance` y `mahalanobis_distance`. `demo_different_neighbors` muestra un conjunto de datos donde las métricas discrepan, así que léelo primero y luego cambia los puntos hasta que las cuatro respuestas difieran.

**Ejercicio 4.** Escribe la suma acumulada de cada distribución, y luego suma las diferencias absolutas de las dos sumas acumuladas. Comprueba ambos resultados calculados a mano con `wasserstein_1d(p, q)` y luego explica el valor mayor por la distancia que debe desplazarse la masa de probabilidad.

**Ejercicio 5.** Para cada función hash, la firma de MinHash de un conjunto es el valor hash mínimo sobre sus elementos, y la fracción de funciones hash en las que dos conjuntos obtienen el mismo mínimo estima su similitud de Jaccard. Compara cada estimación con `jaccard_similarity`; el error debería decrecer aproximadamente como $1/\sqrt{k}$ para $k$ funciones hash.

## Términos clave

| Término | Lo que la gente dice | Lo que realmente significa |
|------|----------------|----------------------|
| Norma | "Tamaño de un vector" | Una función que mapea un vector a un escalar no negativo, que satisface la desigualdad triangular, la homogeneidad absoluta, y que vale cero solo para el vector cero |
| Norma L1 | "Distancia de Manhattan" | Suma de los valores absolutos de las componentes. Produce dispersión en optimización. Robusta frente a valores atípicos |
| Norma L2 | "Distancia euclidiana" | Raíz cuadrada de la suma de las componentes al cuadrado. La distancia en línea recta en el espacio euclidiano |
| Norma Lp | "Norma generalizada" | La raíz $p$-ésima de la suma de las potencias $p$-ésimas de los componentes en valor absoluto. L1 y L2 son casos particulares |
| Norma L-infinito | "Norma máx" o "distancia de Chebyshev" | El valor absoluto máximo entre las componentes. El límite de la norma Lp cuando $p$ tiende a infinito |
| Similitud de coseno | "Ángulo entre vectores" | Producto punto normalizado por ambas magnitudes. Va de -1 a +1. Ignora la longitud del vector |
| Distancia de coseno | "1 menos la similitud de coseno" | Convierte la similitud de coseno en una distancia. Va de 0 a 2 |
| Producto punto | "Coseno sin normalizar" | Suma de los productos componente a componente. Igual a la similitud de coseno por ambas magnitudes |
| Distancia de Mahalanobis | "Distancia consciente de la correlación" | Distancia L2 en un espacio que ha sido blanqueado (decorrelacionado y normalizado) usando la matriz de covarianza de los datos |
| Similitud de Jaccard | "Superposición de conjuntos" | Tamaño de la intersección dividido por el tamaño de la unión. Para conjuntos, no vectores |
| Distancia de edición | "Distancia de Levenshtein" | Mínimo de inserciones, eliminaciones y sustituciones para transformar una cadena en otra |
| Divergencia KL | "Distancia entre distribuciones" | No es una distancia verdadera (no es simétrica). Mide los bits extra que resultan de usar $Q$ para codificar $P$ |
| Distancia de Wasserstein | "Distancia del transportador de tierra" | Trabajo mínimo para transportar masa de una distribución a otra. Una métrica verdadera |
| Vecino más cercano aproximado | "Búsqueda ANN" | Algoritmos (HNSW, LSH, IVF) que encuentran los puntos aproximadamente más cercanos mucho más rápido que la búsqueda exacta |
| HNSW | "El algoritmo de las bases de datos vectoriales" | Grafo Hierarchical Navigable Small World. Grafo multicapa para búsqueda rápida y aproximada de vecinos más cercanos |
| Regularización L1 | "Lasso" | Añadir la norma L1 de los pesos a la pérdida. Lleva los pesos a cero (dispersión) |
| Regularización L2 | "Ridge" o "weight decay" | Añadir la norma L2 de los pesos al cuadrado a la pérdida. Encoge los pesos hacia cero sin dispersión |
| Elastic Net | "L1 + L2" | Combina las regularizaciones L1 y L2. Maneja mejor los grupos de características correlacionadas que cualquiera de las dos por separado |

## Lecturas adicionales

- [FAISS: A Library for Efficient Similarity Search](https://github.com/facebookresearch/faiss) - la librería de Meta para búsqueda ANN a escala de miles de millones
- [Wasserstein GAN (Arjovsky et al., 2017)](https://arxiv.org/abs/1701.07875) - el artículo que introdujo la distancia del transportador de tierra en las GANs
- [Locality-Sensitive Hashing (Indyk & Motwani, 1998)](https://dl.acm.org/doi/10.1145/276698.276876) - algoritmo ANN fundacional
- [Efficient Estimation of Word Representations (Mikolov et al., 2013)](https://arxiv.org/abs/1301.3781) - Word2Vec, donde la similitud de coseno se convirtió en el valor predeterminado para los embeddings
- [Documentación de sklearn.neighbors](https://scikit-learn.org/stable/modules/neighbors.html) - guía práctica de las métricas de distancia y los algoritmos de vecinos en scikit-learn