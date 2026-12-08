# Teoría de grafos para Machine Learning

> Los grafos son la estructura de datos de las relaciones. Si tus datos tienen conexiones, necesitas teoría de grafos.

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Fase 1, Lecciones 01-03 (álgebra lineal, matrices)
**Time:** ~90 minutos

## Objetivos de aprendizaje

- Construir una clase de grafo con representaciones de matriz/lista de adyacencia e implementar recorridos BFS y DFS
- Calcular el Laplaciano del grafo y usar sus valores propios para detectar componentes conexas y agrupar nodos
- Implementar una ronda de paso de mensajes al estilo GNN como una multiplicación por la matriz de adyacencia normalizada
- Aplicar clustering espectral para particionar un grafo usando el vector de Fiedler

## El problema

Redes sociales, moléculas, bases de conocimiento, redes de citas, mapas de carreteras -- todos son grafos. El ML tradicional trata los datos como tablas planas. Cada fila es independiente. Cada característica es una columna. Pero cuando la estructura de las conexiones importa, las tablas fallan.

Considera una red social. Quieres predecir qué producto comprará un usuario. Su historial de compras importa. Pero el historial de compras de sus amigos importa más. Las conexiones contienen señal.

O considera una molécula. Quieres predecir si se une a una proteína. Los átomos importan, pero lo que realmente importa es cómo están enlazados los átomos entre sí. La estructura es el dato.

Las Graph Neural Networks (GNN) son el área de crecimiento más rápido en deep learning. Impulsan el descubrimiento de fármacos, la recomendación social, la detección de fraude y el razonamiento sobre grafos de conocimiento. Cada GNN se construye sobre la misma base: teoría de grafos básica.

Necesitas cuatro cosas:
1. Una forma de representar grafos como matrices (para poder multiplicarlas)
2. Algoritmos de recorrido para explorar la estructura del grafo
3. El Laplaciano -- la matriz más importante de la teoría espectral de grafos
4. El paso de mensajes -- la operación que hace funcionar a las GNN

## El concepto

### Grafos: nodos y aristas

Un grafo $G = (V, E)$ consta de vértices (nodos) $V$ y aristas $E$. Cada arista conecta dos nodos.

**Dirigido vs. no dirigido.** En un grafo no dirigido, la arista $(u, v)$ significa que $u$ se conecta con $v$ Y que $v$ se conecta con $u$. En un grafo dirigido (dígrafo), la arista $(u, v)$ significa que $u$ apunta a $v$, pero no necesariamente al revés.

**Ponderado vs. no ponderado.** En un grafo no ponderado, las aristas existen o no existen. En un grafo ponderado, cada arista tiene un peso numérico -- una distancia, un costo, una fuerza.

| Tipo de grafo | Ejemplo |
|-----------|---------|
| No dirigido, no ponderado | Red de amistades de Facebook |
| Dirigido, no ponderado | Red de seguidores de Twitter |
| No dirigido, ponderado | Mapa de carreteras (distancias) |
| Dirigido, ponderado | Enlaces entre páginas web (puntuaciones de PageRank) |

### La matriz de adyacencia

La matriz de adyacencia $A$ es la representación central. Para un grafo con $n$ nodos:

```math
A[i][j] = \begin{cases} 1 & \text{if there is an edge from node } i \text{ to node } j \\ 0 & \text{otherwise} \end{cases}
```

En los grafos no dirigidos, $A$ es simétrica: $A[i][j] = A[j][i]$. En los grafos ponderados, $A[i][j]$ = peso de la arista $(i, j)$.

**Ejemplo -- un triángulo:**

```
Nodes: 0, 1, 2
Edges: (0,1), (1,2), (0,2)

A = [[0, 1, 1],
     [1, 0, 1],
     [1, 1, 0]]
```

La matriz de adyacencia es la entrada de toda GNN. Las operaciones matriciales sobre $A$ corresponden a operaciones sobre el grafo.

### Grado

El grado de un nodo es el número de aristas conectadas a él. En los grafos dirigidos, tienes el grado de entrada (aristas que llegan) y el grado de salida (aristas que salen).

La matriz de grados $D$ es diagonal:

```math
\begin{aligned}
D[i][i] &= \text{degree of node } i \\
D[i][j] &= 0 \quad \text{for } i \ne j
\end{aligned}
```

Para el ejemplo del triángulo: $D = \mathop{\mathrm{diag}}(2, 2, 2)$ porque cada nodo se conecta con otros dos.

El grado te dice algo sobre la importancia del nodo. Grado alto = nodo hub. La distribución de grados de una red revela su estructura. Las redes sociales siguen leyes de potencia (pocos hubs, muchos nodos hoja). Los grafos aleatorios tienen grados con distribución de Poisson.

### BFS y DFS

Los dos algoritmos fundamentales de recorrido de grafos. Necesitas ambos.

**Breadth-First Search (BFS):** Explora primero todos los vecinos y luego los vecinos de los vecinos. Usa una cola (FIFO).

```
BFS from node 0:
  Visit 0
  Queue: [1, 2]        (neighbors of 0)
  Visit 1
  Queue: [2, 3]        (add neighbors of 1)
  Visit 2
  Queue: [3]           (neighbors of 2 already visited)
  Visit 3
  Queue: []            (done)
```

BFS encuentra los caminos más cortos en grafos no ponderados. La distancia desde el inicio hasta cualquier nodo es igual al nivel de BFS en el que ese nodo se descubre por primera vez. Por eso BFS se usa para distancias en número de saltos en redes sociales.

**Depth-First Search (DFS):** Avanza lo más profundo posible antes de retroceder. Usa una pila (LIFO) o recursión.

```
DFS from node 0:
  Visit 0
  Stack: [1, 2]        (neighbors of 0)
  Visit 2               (pop from stack)
  Stack: [1, 3]         (add neighbors of 2)
  Visit 3               (pop from stack)
  Stack: [1]
  Visit 1               (pop from stack)
  Stack: []             (done)
```

DFS es útil para:
- Encontrar componentes conexas (ejecuta DFS desde los nodos no visitados)
- Detección de ciclos (aristas de retroceso en el árbol de DFS)
- Ordenamiento topológico (orden de finalización de DFS invertido)

| Algoritmo | Estructura de datos | Encuentra | Caso de uso |
|-----------|---------------|-------|----------|
| BFS | Cola | Caminos más cortos | Distancia en redes sociales, recorrido de grafos de conocimiento |
| DFS | Pila | Componentes, ciclos | Conectividad, ordenamiento topológico |

### El Laplaciano del grafo

$L = D - A$. La matriz más importante de la teoría espectral de grafos.

Para el triángulo:

```math
D = \begin{bmatrix} 2 & 0 & 0 \\ 0 & 2 & 0 \\ 0 & 0 & 2 \end{bmatrix} \qquad A = \begin{bmatrix} 0 & 1 & 1 \\ 1 & 0 & 1 \\ 1 & 1 & 0 \end{bmatrix} \qquad L = \begin{bmatrix} 2 & -1 & -1 \\ -1 & 2 & -1 \\ -1 & -1 & 2 \end{bmatrix}
```

El Laplaciano tiene propiedades notables:

1. **$L$ es semidefinida positiva.** Todos los valores propios son $\ge 0$.

2. **El número de valores propios cero es igual al número de componentes conexas.** Un grafo conexo tiene exactamente un valor propio cero. Un grafo con 3 componentes desconectadas tiene tres valores propios cero.

3. **El valor propio distinto de cero más pequeño (valor de Fiedler) mide la conectividad.** Un valor de Fiedler grande significa que el grafo está bien conectado. Un valor de Fiedler pequeño significa que el grafo tiene un punto débil -- un cuello de botella.

4. **El vector propio del valor de Fiedler (vector de Fiedler) revela la mejor partición.** Los nodos con valores positivos van en un grupo y los nodos con valores negativos van en el otro. Esto es clustering espectral.

```mermaid
graph TD
    subgraph "Graph to Matrices"
        G["Graph G"] --> A["Adjacency Matrix A"]
        G --> D["Degree Matrix D"]
        A --> L["Laplacian L = D - A"]
        D --> L
    end
    subgraph "Spectral Analysis"
        L --> E["Eigenvalues of L"]
        L --> V["Eigenvectors of L"]
        E --> C["Connected components (zeros)"]
        E --> F["Connectivity (Fiedler value)"]
        V --> S["Spectral clustering"]
    end
```

### Propiedades espectrales

Los valores propios de la matriz de adyacencia y del Laplaciano revelan propiedades estructurales sin necesidad de ningún recorrido.

**El clustering espectral** funciona así:
1. Calcula el Laplaciano $L$
2. Encuentra los $k$ vectores propios más pequeños de $L$ (omite el primero, que es todo unos en los grafos conexos)
3. Usa esos vectores propios como nuevas coordenadas para cada nodo
4. Ejecuta $k$-means sobre esas coordenadas

¿Por qué funciona esto? Los vectores propios de $L$ codifican las funciones más "suaves" sobre el grafo. Los nodos bien conectados obtienen valores de vector propios similares. Los nodos separados por un cuello de botella obtienen valores distintos. Los vectores propios separan los clústeres de forma natural.

**Conexión con los paseos aleatorios.** El Laplaciano normalizado se relaciona con los paseos aleatorios sobre el grafo. La distribución estacionaria de un paseo aleatorio es proporcional al grado del nodo. El tiempo de mezcla (la velocidad con la que converge el paseo) depende del hueco espectral.

### Paso de mensajes

La operación central de las Graph Neural Networks. Cada nodo recoge mensajes de sus vecinos, los agrega y actualiza su propio estado.

```math
h_v^{(k+1)} = \text{UPDATE}\left(h_v^{(k)}, \text{AGGREGATE}\left(\{h_u^{(k)} : u \in \text{neighbors}(v)\}\right)\right)
```

En su forma más simple, AGGREGATE = media, y UPDATE = transformación lineal + activación:

```math
h_v^{(k+1)} = \sigma\left(W \cdot \text{mean}\left(\{h_u^{(k)} : u \in \text{neighbors}(v)\}\right)\right)
```

Esto es una multiplicación de matrices disfrazada. Si $H$ es la matriz de todas las características de los nodos y $A$ es la matriz de adyacencia:

```math
H^{(k+1)} = \sigma\left(A_{\text{norm}} H^{(k)} W\right)
```

donde $A_{\text{norm}}$ es la matriz de adyacencia normalizada (cada fila suma 1).

Una ronda de paso de mensajes permite que cada nodo "vea" a sus vecinos inmediatos. Dos rondas le permiten ver a los vecinos de los vecinos. $K$ rondas dan a cada nodo información de su vecindario de $K$ saltos.

```mermaid
graph LR
    subgraph "Round 0"
        A0["Node A: [1,0]"]
        B0["Node B: [0,1]"]
        C0["Node C: [1,1]"]
    end
    subgraph "Round 1 (aggregate neighbors)"
        A1["Node A: avg(B,C) = [0.5, 1.0]"]
        B1["Node B: avg(A,C) = [1.0, 0.5]"]
        C1["Node C: avg(A,B) = [0.5, 0.5]"]
    end
    A0 --> A1
    B0 --> A1
    C0 --> A1
    A0 --> B1
    C0 --> B1
    A0 --> C1
    B0 --> C1
```

### Conceptos y aplicaciones de ML

| Concepto | Aplicación de ML |
|---------|---------------|
| Matriz de adyacencia | Representación de entrada para las GNN |
| Laplaciano del grafo | Clustering espectral, detección de comunidades |
| BFS/DFS | Recorrido de grafos de conocimiento, búsqueda de caminos |
| Distribución de grados | Importancia de nodos, ingeniería de características |
| Paso de mensajes | Capas GNN (GCN, GAT, GraphSAGE) |
| Valores propios de L | Detección de comunidades, partición de grafos |
| Clustering espectral | Agrupamiento no supervisado de nodos |
| PageRank | Importancia de nodos, búsqueda web |

```figure
graph-degree-distribution
```

## Constrúyelo

### Paso 1: Clase de grafo desde cero

```python
class Graph:
    def __init__(self, n_nodes, directed=False):
        self.n = n_nodes
        self.directed = directed
        self.adj = {i: {} for i in range(n_nodes)}

    def add_edge(self, u, v, weight=1.0):
        self.adj[u][v] = weight
        if not self.directed:
            self.adj[v][u] = weight

    def neighbors(self, node):
        return list(self.adj[node].keys())

    def degree(self, node):
        return len(self.adj[node])

    def weighted_degree(self, node):
        return sum(self.adj[node].values())

    def adjacency_matrix(self):
        import numpy as np
        A = np.zeros((self.n, self.n))
        for u in range(self.n):
            for v, w in self.adj[u].items():
                A[u][v] = w
        return A

    def degree_matrix(self):
        import numpy as np
        D = np.zeros((self.n, self.n))
        for i in range(self.n):
            D[i][i] = self.weighted_degree(i)
        return D

    def laplacian(self):
        return self.degree_matrix() - self.adjacency_matrix()
```

La lista de adyacencia (`self.adj`) almacena los vecinos de forma eficiente. La conversión a matriz de adyacencia usa numpy porque todas las operaciones espectrales la necesitan.

### Paso 2: BFS y DFS

```python
from collections import deque

def bfs(graph, start):
    visited = set()
    order = []
    distances = {}
    queue = deque([(start, 0)])
    visited.add(start)
    while queue:
        node, dist = queue.popleft()
        order.append(node)
        distances[node] = dist
        for neighbor in graph.neighbors(node):
            if neighbor not in visited:
                visited.add(neighbor)
                queue.append((neighbor, dist + 1))
    return order, distances


def dfs(graph, start):
    visited = set()
    order = []
    stack = [start]
    while stack:
        node = stack.pop()
        if node in visited:
            continue
        visited.add(node)
        order.append(node)
        for neighbor in reversed(graph.neighbors(node)):
            if neighbor not in visited:
                stack.append(neighbor)
    return order
```

BFS usa una deque (cola de doble extremo) para $O(1)$ popleft. DFS usa una lista como pila. Ambos visitan cada nodo exactamente una vez -- en tiempo $O(V + E)$.

### Paso 3: Componentes conexas y valores propios del Laplaciano

```python
def connected_components(graph):
    visited = set()
    components = []
    for node in range(graph.n):
        if node not in visited:
            order, _ = bfs(graph, node)
            visited.update(order)
            components.append(order)
    return components


def laplacian_eigenvalues(graph):
    import numpy as np
    L = graph.laplacian()
    eigenvalues = np.linalg.eigvalsh(L)
    return eigenvalues
```

`eigvalsh` es para matrices simétricas -- el Laplaciano siempre es simétrico en los grafos no dirigidos. Devuelve los valores propios en orden ascendente. Cuenta los ceros para hallar el número de componentes conexas.

### Paso 4: Clustering espectral

```python
def spectral_clustering(graph, k=2):
    import numpy as np
    L = graph.laplacian()
    eigenvalues, eigenvectors = np.linalg.eigh(L)
    features = eigenvectors[:, 1:k+1]

    labels = np.zeros(graph.n, dtype=int)
    for i in range(graph.n):
        if features[i, 0] >= 0:
            labels[i] = 0
        else:
            labels[i] = 1
    return labels
```

Para $k=2$, el signo del vector de Fiedler divide el grafo en dos clústeres. Para $k>2$, ejecutarías $k$-means sobre los primeros $k$ vectores propios (excluyendo el vector propio trivial de todo unos).

### Paso 5: Paso de mensajes

```python
def message_passing(graph, features, weight_matrix):
    import numpy as np
    A = graph.adjacency_matrix()
    row_sums = A.sum(axis=1, keepdims=True)
    row_sums[row_sums == 0] = 1
    A_norm = A / row_sums
    aggregated = A_norm @ features
    output = aggregated @ weight_matrix
    return output
```

Esta es una ronda de paso de mensajes de una GNN. Las nuevas características de cada nodo son el promedio ponderado de las características de sus vecinos, transformado por la matriz de pesos. Apila varias rondas para propagar la información más lejos.

## Úsalo

Con networkx y numpy, las mismas operaciones son de una sola línea:

```python
import networkx as nx
import numpy as np

G = nx.karate_club_graph()

A = nx.adjacency_matrix(G).toarray()
L = nx.laplacian_matrix(G).toarray()

eigenvalues = np.linalg.eigvalsh(L.astype(float))
print(f"Smallest eigenvalues: {eigenvalues[:5]}")
print(f"Connected components: {nx.number_connected_components(G)}")

communities = nx.community.greedy_modularity_communities(G)
print(f"Communities found: {len(communities)}")

pr = nx.pagerank(G)
top_nodes = sorted(pr.items(), key=lambda x: x[1], reverse=True)[:5]
print(f"Top 5 PageRank nodes: {top_nodes}")
```

networkx maneja grafos de cualquier tamaño con backends en C optimizados. Úsalo en producción. Usa tu implementación desde cero para entender qué hace.

### Análisis espectral con numpy

```python
import numpy as np

A = np.array([
    [0, 1, 1, 0, 0],
    [1, 0, 1, 0, 0],
    [1, 1, 0, 1, 0],
    [0, 0, 1, 0, 1],
    [0, 0, 0, 1, 0]
])

D = np.diag(A.sum(axis=1))
L = D - A

eigenvalues, eigenvectors = np.linalg.eigh(L)
print(f"Eigenvalues: {np.round(eigenvalues, 4)}")
print(f"Fiedler value: {eigenvalues[1]:.4f}")
print(f"Fiedler vector: {np.round(eigenvectors[:, 1], 4)}")

fiedler = eigenvectors[:, 1]
group_a = np.where(fiedler >= 0)[0]
group_b = np.where(fiedler < 0)[0]
print(f"Cluster A: {group_a}")
print(f"Cluster B: {group_b}")
```

El vector de Fiedler hace el trabajo pesado. Entradas positivas en un clúster, negativas en el otro. No se necesita optimización iterativa -- solo una descomposición en valores propios.

## Envíalo

Esta lección produce:
- `outputs/skill-graph-analysis.md` -- una referencia de habilidades para analizar datos con estructura de grafo

## Conexiones

| Concepto | Dónde aparece |
|---------|------------------|
| Matriz de adyacencia | Entrada de GCN, GAT, GraphSAGE |
| Laplaciano | Clustering espectral, filtros de ChebNet |
| BFS | Recorrido de grafos de conocimiento, consultas de caminos más cortos |
| Paso de mensajes | Toda capa GNN, paso de mensajes neuronal |
| Hueco espectral | Conectividad del grafo, tiempo de mezcla de paseos aleatorios |
| Distribución de grados | Redes de ley de potencia, ingeniería de características de nodos |
| Componentes conexas | Preprocesamiento, manejo de grafos desconectados |
| PageRank | Ranking de importancia de nodos, inicialización de atención |

Las GNN merecen una mención especial. La operación de convolución de grafos en la GCN (Kipf & Welling, 2017) usa la matriz de adyacencia con bucles propios añadidos, $\hat{A} = A + I$:

```math
H^{(l+1)} = \sigma\left(\hat{D}^{-1/2} \hat{A} \hat{D}^{-1/2} H^{(l)} W^{(l)}\right)
```

donde $\hat{A} = A + I$ (adyacencia más bucles propios) y $\hat{D}$ es la matriz de grados de $\hat{A}$. Los bucles propios garantizan que cada nodo incluya sus propias características durante la agregación. Esto es exactamente paso de mensajes con normalización simétrica. $\hat{D}^{-1/2} \hat{A} \hat{D}^{-1/2}$ es la matriz de adyacencia normalizada. El Laplaciano aparece porque esta normalización está relacionada con $L_{\text{sym}} = I - D^{-1/2} A D^{-1/2}$. Entender el Laplaciano significa entender por qué funcionan las GCN.

## Ejercicios

1. **Implementa PageRank desde cero.** Empieza con puntuaciones uniformes. En cada paso: score(v) = (1-d)/n + d * sum(score(u)/out_degree(u)) para todo u que apunta a v. Usa d=0.85. Ejecuta hasta la convergencia (cambio < 1e-6). Pruébalo en un grafo web pequeño.

2. **Encuentra comunidades usando clustering espectral.** Crea un grafo con dos clústeres claramente separados (por ejemplo, dos cliques conectados por una sola arista). Ejecuta el clustering espectral y verifica que encuentra la partición correcta. ¿Qué ocurre a medida que añades más aristas entre clústeres?

3. **Implementa el algoritmo de Dijkstra** para caminos más cortos en grafos ponderados. Compara los resultados con BFS sobre el mismo grafo con pesos uniformes.

4. **Construye una red de paso de mensajes de 2 capas.** Aplica el paso de mensajes dos veces con matrices de pesos distintas. Demuestra que, tras 2 rondas, cada nodo tiene información de su vecindario de 2 saltos.

5. **Analiza un grafo del mundo real.** Usa el grafo del Karate Club (34 nodos, 78 aristas). Calcula la distribución de grados, los valores propios del Laplaciano y el clustering espectral. Compara el resultado del clustering espectral con la partición del ground truth conocido.

### Pistas

**Ejercicio 1.** Usa la fórmula del ejercicio. Un nodo sin aristas salientes debe repartir su puntuación por igual entre todos los nodos, o el total cae por debajo de 1. Comprueba que las puntuaciones suman 1 tras cada paso y compara tu resultado con `pagerank(graph)`.

**Ejercicio 2.** Construye dos cliques con `add_edge`, conéctalos con una arista y llama a `spectral_clustering(graph, k=2)`. Comprueba que cada clique recibe una etiqueta. A medida que añades aristas cruzadas, imprime el segundo valor propio más pequeño de `laplacian()`, que crece a medida que los dos grupos se unen.

**Ejercicio 3.** Mantén una cola de prioridad con `heapq` y expande siempre el nodo con la menor distancia conocida. Fija todos los pesos en 1 y comprueba que cada distancia de Dijkstra coincide con el nivel de BFS de ese nodo desde `bfs(graph, start)`.

**Ejercicio 4.** Usa la matriz identidad como `features`, de modo que cada columna marque un nodo, y aplica `message_passing` dos veces. Entonces, las entradas no nulas de la fila del nodo $v$ muestran qué nodos alcanzaron $v$. Compara ese conjunto con los nodos a distancia 2 en un recorrido en anchura.

**Ejercicio 5.** `networkx.karate_club_graph()` proporciona la lista de aristas y el ground truth en el atributo de nodo `club`. Copia las aristas en un `Graph` y comprueba que tiene 34 nodos y 78 aristas. Compara las etiquetas de `spectral_clustering` con los valores de `club`, y permite que los nombres de las dos etiquetas estén intercambiados.

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|----------------|----------------------|
| Grafo | "Nodos y aristas" | Una estructura matemática $G=(V,E)$ que codifica relaciones por pares |
| Matriz de adyacencia | "La tabla de conexiones" | Una matriz $n \times n$ donde $A[i][j] = 1$ si los nodos $i$ y $j$ están conectados |
| Grado | "Cuán conectado está un nodo" | El número de aristas que tocan un nodo |
| Laplaciano | "D menos A" | $L = D - A$, la matriz cuyos valores propios revelan la estructura del grafo |
| Valor de Fiedler | "La conectividad algebraica" | El valor propio distinto de cero más pequeño de $L$, que mide lo bien conectado que está el grafo |
| BFS | "Búsqueda nivel por nivel" | Recorrido que visita todos los vecinos antes de profundizar, encuentra los caminos más cortos |
| DFS | "Profundizar primero" | Recorrido que sigue un camino hasta su final antes de retroceder |
| Paso de mensajes | "Los nodos hablan con sus vecinos" | Cada nodo agrega información de sus vecinos, el núcleo de las GNN |
| Clustering espectral | "Agrupar por vectores propios" | Particionar un grafo usando los vectores propios de su Laplaciano |
| Componente conexa | "Una pieza separada" | Un subgrafo maximal en el que cada nodo puede llegar a cualquier otro nodo |

## Lecturas adicionales

- **Kipf & Welling (2017)** -- "Semi-Supervised Classification with Graph Convolutional Networks". El artículo que lanzó las GNN modernas. Muestra que las convoluciones espectrales de grafos se simplifican a paso de mensajes.
- **Spielman (2012)** -- Apuntes de clase "Spectral Graph Theory". La introducción definitiva a los Laplacianos, los huecos espectrales y la partición de grafos.
- **Hamilton (2020)** -- "Graph Representation Learning". Libro que cubre las GNN desde los fundamentos hasta las aplicaciones.
- **Bronstein et al. (2021)** -- "Geometric Deep Learning: Grids, Groups, Graphs, Geodesics, and Gauges". El artículo del marco unificador.
- **Veličković et al. (2018)** -- "Graph Attention Networks". Extiende el paso de mensajes con mecanismos de atención.