# Detección de anomalías

> Lo normal es fácil de definir. Lo anormal es todo aquello que no encaja.

**Type:** Build
**Language:** Python
**Prerequisites:** Fase 2, Lecciones 01-09
**Time:** ~75 minutos

## Objetivos de aprendizaje

- Implementar desde cero los métodos de detección de anomalías Z-score, IQR e Isolation Forest
- Distinguir entre anomalías puntuales, contextuales y colectivas, y seleccionar el método de detección adecuado para cada una
- Explicar por qué la detección de anomalías se plantea como modelar datos normales en lugar de clasificar anomalías
- Comparar la detección de anomalías no supervisada con la clasificación supervisada y evaluar la compensación entre cobertura de anomalías novedosas y precisión

## El problema

Se usa una tarjeta de crédito en Nueva York a las 2 pm y luego en Tokio a las 2:05 pm. Un sensor de una fábrica marca 150 grados cuando el rango normal es 80-120. Un servidor envía 50,000 solicitudes por segundo cuando el promedio diario es 200.

Estas son anomalías. Encontrarlas importa. El fraude cuesta miles de millones. Las fallas de equipos cuestan tiempo de inactividad. Las intrusiones de red cuestan datos.

El desafío: rara vez tienes ejemplos etiquetados de anomalías. El fraude representa el 0.1% de las transacciones. Las fallas de equipos ocurren unas pocas veces al año. No puedes entrenar un clasificador estándar porque casi no hay nada en la clase "anomalía" de lo que aprender. Incluso si tienes algunas etiquetas, las anomalías que has visto no son los únicos tipos que encontrarás. El esquema de fraude de mañana se ve diferente al de hoy.

La detección de anomalías invierte el problema. En lugar de aprender qué es anormal, aprende qué es normal. Cualquier cosa que se desvíe de lo normal es sospechosa. Esto funciona sin etiquetas, se adapta a nuevos tipos de anomalías y escala a conjuntos de datos masivos.

## El concepto

### Tipos de anomalías

No todas las anomalías son iguales:

- **Anomalías puntuales.** Un único punto de datos que resulta inusual sin importar el contexto. Una lectura de temperatura de 500 grados. Una transacción de $50,000 desde una cuenta que normalmente gasta $50.
- **Anomalías contextuales.** Un punto de datos que es inusual dado su contexto. Una temperatura de 90 grados es normal en verano, anómala en invierno. Mismo valor, contexto diferente.
- **Anomalías colectivas.** Una secuencia de puntos de datos que es inusual en conjunto, aunque cada punto individual pueda ser normal. Cinco fallos de inicio de sesión son normales. Cincuenta seguidos son un ataque de fuerza bruta.

La mayoría de los métodos detectan anomalías puntuales. Las anomalías contextuales requieren características de tiempo o ubicación. Las anomalías colectivas requieren métodos sensibles a las secuencias.

```mermaid
flowchart TD
    A[Anomaly Types] --> B[Point Anomaly]
    A --> C[Contextual Anomaly]
    A --> D[Collective Anomaly]

    B --> B1["Single unusual value<br/>Temperature: 500F"]
    C --> C1["Unusual in context<br/>90F in January"]
    D --> D1["Unusual sequence<br/>50 failed logins"]

    style B fill:#fdd,stroke:#333
    style C fill:#ffd,stroke:#333
    style D fill:#fdf,stroke:#333
```

### El planteamiento no supervisado

En la clasificación estándar, tienes etiquetas para ambas clases. En la detección de anomalías, normalmente tienes una de tres situaciones:

1. **Totalmente no supervisado.** Sin etiquetas de ningún tipo. Ajustas el detector con todos los datos y esperas que las anomalías sean lo suficientemente raras como para no corromper el modelo "normal".
2. **Semi-supervisado.** Tienes un conjunto de datos limpio solo con datos normales. Ajustas con este conjunto limpio y puntúas todo lo demás. Este es el escenario más sólido cuando es posible.
3. **Débilmente supervisado.** Tienes unas pocas anomalías etiquetadas. Úsalas para evaluación, no para entrenamiento. Entrena de forma no supervisada y luego mide precisión/recall en el subconjunto etiquetado.

La idea clave: la detección de anomalías es fundamentalmente diferente de la clasificación. Estás modelando la distribución de los datos normales, no la frontera de decisión entre dos clases.

### Supervisado vs. no supervisado: la compensación

Si tienes anomalías etiquetadas, ¿deberías usarlas para entrenamiento (clasificación supervisada) o solo para evaluación (detección no supervisada)?

**Supervisado (tratarlo como clasificación):**
- Captura los tipos exactos de anomalías que has visto antes
- Mayor precisión en tipos de anomalías conocidos
- Omite por completo los tipos de anomalías novedosos
- Requiere reentrenamiento cuando surgen nuevos tipos de anomalías
- Necesita suficientes ejemplos de anomalías (a menudo hay muy pocos)

**No supervisado (modelar lo normal, marcar desviaciones):**
- Captura cualquier desviación de lo normal, incluidos los tipos novedosos
- No requiere anomalías etiquetadas
- Mayor tasa de falsos positivos (no todo lo inusual es malo)
- Más robusto ante cambios de distribución

En la práctica, los mejores sistemas combinan ambos: detección no supervisada para una cobertura amplia, modelos supervisados para tipos de anomalías conocidos de alta prioridad y revisión humana para los casos ambiguos.

### Método Z-score

El enfoque más simple. Calcula la media y la desviación estándar de cada característica. Marca cualquier punto que esté a más de $k$ desviaciones estándar de la media.

```text
z_score = (x - mean) / std
anomaly if |z_score| > threshold
```

El umbral por defecto es 3.0 (el 99.7% de los datos normales cae dentro de 3 desviaciones estándar para una distribución gaussiana).

**Fortalezas:** Simple. Rápido. Interpretable ("este valor está a 4.5 desviaciones estándar de lo normal").

**Debilidades:** Supone que los datos están distribuidos normalmente. Sensible a los valores atípicos en los datos de entrenamiento (los valores atípicos desplazan la media e inflan la desviación estándar, lo que los hace más difíciles de detectar). Falla con distribuciones multimodales.

**Cuándo funciona bien:** Monitoreo de una sola característica donde los datos tienen una forma aproximadamente de campana. Tiempos de respuesta de servidores, tolerancias de fabricación, lecturas de sensores con líneas base estables.

**Cuándo falla:** Datos con múltiples clústeres (dos ubicaciones de oficina con temperaturas base diferentes), datos sesgados (montos de transacciones donde $1000 es raro pero no anómalo), datos con valores atípicos en el conjunto de entrenamiento.

### Método IQR

Más robusto que Z-score. Usa el rango intercuartílico en lugar de la media y la desviación estándar.

```
Q1 = 25th percentile
Q3 = 75th percentile
IQR = Q3 - Q1
lower_bound = Q1 - factor * IQR
upper_bound = Q3 + factor * IQR
anomaly if x < lower_bound or x > upper_bound
```

El factor por defecto es 1.5.

**Fortalezas:** Robusto a los valores atípicos (los percentiles no se ven afectados por valores extremos). Funciona con distribuciones sesgadas. Sin supuesto de normalidad.

**Debilidades:** Solo univariado (se aplica por característica de forma independiente). No puede detectar anomalías que son inusuales solo cuando las características se consideran juntas (un punto puede ser normal en cada característica individualmente pero anómalo en el espacio conjunto).

**Nota práctica:** El factor 1.5 en IQR corresponde a los bigotes en un diagrama de caja. Los puntos fuera de los bigotes son valores atípicos potenciales. Usar 3.0 en lugar de 1.5 hace que el detector sea más conservador (menos elementos marcados, menos falsos positivos). El factor adecuado depende de tu tolerancia a las alarmas falsas.

### Isolation Forest

La idea clave: las anomalías son pocas y diferentes. En una partición aleatoria de los datos, las anomalías son más fáciles de aislar -- necesitan menos divisiones aleatorias para separarse del resto.

```mermaid
flowchart TD
    A[All Data Points] --> B{Random Feature + Random Split}
    B --> C[Left Partition]
    B --> D[Right Partition]
    C --> E{Random Feature + Random Split}
    E --> F[Normal Point - deep in tree]
    E --> G[More splits needed...]
    D --> H["Anomaly - isolated quickly (short path)"]

    style H fill:#fdd,stroke:#333
    style F fill:#dfd,stroke:#333
```

**Cómo funciona:**
1. Construye muchos árboles aleatorios (un isolation forest)
2. En cada nodo, elige una característica al azar y un valor de división al azar entre el mínimo y el máximo de la característica
3. Sigue dividiendo hasta que cada punto esté aislado (en su propia hoja)
4. Las anomalías tienen longitudes de camino promedio más cortas entre todos los árboles

**Por qué funciona:** Los puntos normales viven en regiones densas. Se necesitan muchas divisiones aleatorias para aislar uno de sus vecinos. Las anomalías viven en regiones dispersas. Una o dos divisiones aleatorias bastan para aislarlas.

La puntuación de anomalía se basa en la longitud de camino promedio entre todos los árboles, normalizada por la longitud de camino esperada de un árbol de búsqueda binaria aleatorio:

```math
\text{score}(x) = 2^{-\text{average\_path\_length}(x) / c(n)}
```

Donde `c(n)` es la longitud de camino esperada para $n$ muestras. Una puntuación cercana a 1 indica anomalía. Una puntuación cercana a 0.5 indica normalidad. Una puntuación cercana a 0 indica muy normal (profundo dentro de clústeres densos).

**Fortalezas:** Sin supuestos sobre la distribución. Funciona en dimensiones altas. Escala bien (sublineal respecto al tamaño de la muestra porque cada árbol usa una submuestra). Maneja tipos de características mixtos.

**Debilidades:** Tiene dificultades con anomalías en regiones densas (efecto de enmascaramiento). La división aleatoria es menos eficaz cuando muchas características son irrelevantes.

**Hiperparámetros clave:**
- `n_estimators`: Número de árboles. 100 suele ser suficiente. Más árboles dan puntuaciones más estables pero un cálculo más lento.
- `max_samples`: Número de muestras por árbol. 256 es el valor por defecto en el artículo original. Valores más pequeños hacen que los árboles individuales sean menos precisos pero aumentan la diversidad. El submuestreo es lo que hace que Isolation Forest sea rápido -- cada árbol ve una pequeña fracción de los datos.
- `contamination`: Fracción esperada de anomalías. Se usa solo para fijar el umbral. No afecta las puntuaciones en sí.

### Local Outlier Factor (LOF)

LOF compara la densidad local alrededor de un punto con la densidad alrededor de sus vecinos. Un punto en una región dispersa rodeada de regiones densas es anómalo.

**Cómo funciona:**
1. Para cada punto, encuentra sus $k$ vecinos más cercanos
2. Calcula la densidad de alcanzabilidad local (qué tan denso es el vecindario)
3. Compara la densidad de cada punto con las densidades de sus vecinos
4. Si un punto tiene una densidad mucho más baja que la de sus vecinos, es un valor atípico

**Puntuación LOF:**
- LOF cercano a 1.0 significa densidad similar a la de los vecinos (normal)
- LOF mayor que 1.0 significa densidad más baja que la de los vecinos (potencialmente anómalo)
- LOF mucho mayor que 1.0 (p. ej., 2.0 o más) significa densidad significativamente más baja (probablemente anomalía)

La parte "local" es crítica. Considera un conjunto de datos con dos clústeres: uno denso de 1000 puntos y uno disperso de 50 puntos. Un punto en el borde del clúster disperso no es inusual a nivel global -- tiene 50 vecinos. Pero es localmente inusual si sus vecinos inmediatos son más densos que él. LOF captura este matiz que los métodos globales pasan por alto.

**Fortalezas:** Detecta anomalías locales (puntos que son inusuales en su vecindario, incluso si no lo son a nivel global). Funciona con clústeres de diferentes densidades.

**Debilidades:** Lento en conjuntos de datos grandes ($O(n^2)$ para la implementación ingenua). Sensible a la elección de $k$. No funciona bien en dimensiones muy altas (la maldición de la dimensionalidad afecta los cálculos de distancia).

### Comparación

| Método | Supuestos | Velocidad | Maneja altas dimensiones | Detecta anomalías locales |
|--------|------------|-------|-------------------|------------------------|
| Z-score | Distribución normal | Muy rápido | Sí (por característica) | No |
| IQR | Ninguno (por característica) | Muy rápido | Sí (por característica) | No |
| Isolation Forest | Ninguno | Rápido | Sí | Parcialmente |
| LOF | La distancia es significativa | Lento | Mal | Sí |

### Desafíos de evaluación

Evaluar detectores de anomalías es más difícil que evaluar clasificadores:

- **Desequilibrio extremo de clases.** Con 0.1% de anomalías, predecir "normal" para todo da una exactitud de 99.9%. La exactitud es inútil.
- **AUROC es engañoso.** Con un desequilibrio fuerte, el AUROC puede verse bien incluso cuando el modelo pierde la mayoría de las anomalías en umbrales prácticos.
- **Métricas mejores:** Precision@k (de los $k$ elementos principales marcados, cuántos son anomalías reales), AUPRC (área bajo la curva de precisión-recall) y recall a una tasa de falsos positivos fija.

```mermaid
flowchart LR
    A[Raw Data] --> B[Train on Normal Data Only]
    B --> C[Score All Test Data]
    C --> D[Rank by Anomaly Score]
    D --> E[Evaluate Top-K Flagged Items]
    E --> F[Precision at K / AUPRC]

    style A fill:#f9f,stroke:#333
    style F fill:#9f9,stroke:#333
```

### Pipeline de detección de anomalías

En la práctica, la detección de anomalías sigue este flujo de trabajo:

1. **Recopila datos de línea base.** Idealmente, un período donde sepas que no hay anomalías (o muy pocas).
2. **Ingeniería de características.** Características en bruto más características derivadas (estadísticas móviles, características temporales, razones).
3. **Entrena el detector.** Ajústalo con los datos de línea base. El modelo aprende cómo se ve lo "normal".
4. **Puntúa datos nuevos.** Cada nueva observación recibe una puntuación de anomalía.
5. **Selección del umbral.** Elige el punto de corte de la puntuación. Esta es una decisión de negocio: un umbral más alto significa menos alarmas falsas pero más anomalías omitidas.
6. **Alerta e investiga.** Los puntos marcados pasan a revisión humana o a respuesta automatizada.
7. **Recopilación de retroalimentación.** Registra si los elementos marcados eran anomalías verdaderas o alarmas falsas. Usa estos datos para evaluar el detector y ajustar el umbral con el tiempo.

El pipeline nunca está "terminado". Las distribuciones de datos cambian, surgen nuevos tipos de anomalías y los umbrales necesitan ajustes. Trata la detección de anomalías como un sistema vivo, no como un modelo de una sola vez.

```figure
f3-anomaly-fence
```

## Constrúyelo

El código en `code/anomaly_detection.py` implementa Z-score, IQR e Isolation Forest desde cero.

### Detector Z-score

```python
def zscore_detect(X, threshold=3.0):
    mean = X.mean(axis=0)
    std = X.std(axis=0)
    std[std == 0] = 1.0
    z = np.abs((X - mean) / std)
    return z.max(axis=1) > threshold
```

Simple y vectorizado. Marca un punto si alguna característica supera el umbral.

### Detector IQR

```python
def iqr_detect(X, factor=1.5):
    q1 = np.percentile(X, 25, axis=0)
    q3 = np.percentile(X, 75, axis=0)
    iqr = q3 - q1
    iqr[iqr == 0] = 1.0
    lower = q1 - factor * iqr
    upper = q3 + factor * iqr
    outside = (X < lower) | (X > upper)
    return outside.any(axis=1)
```

### Isolation Forest desde cero

La implementación desde cero construye árboles de aislamiento que particionan aleatoriamente el espacio de características:

```python
def _c_factor(n):
    if n <= 1:
        return 0.0
    if n == 2:
        return 1.0
    return 2.0 * (np.log(n - 1) + 0.5772156649) - 2.0 * (n - 1.0) / n


class IsolationTree:
    def __init__(self, max_depth):
        self.max_depth = max_depth

    def fit(self, X, depth=0):
        n, p = X.shape
        if depth >= self.max_depth or n <= 1:
            self.is_leaf = True
            self.size = n
            return self
        self.is_leaf = False
        self.feature = np.random.randint(p)
        x_min = X[:, self.feature].min()
        x_max = X[:, self.feature].max()
        if x_min == x_max:
            self.is_leaf = True
            self.size = n
            return self
        self.threshold = np.random.uniform(x_min, x_max)
        left_mask = X[:, self.feature] < self.threshold
        self.left = IsolationTree(self.max_depth).fit(X[left_mask], depth + 1)
        self.right = IsolationTree(self.max_depth).fit(X[~left_mask], depth + 1)
        return self

    def path_length(self, x, depth=0):
        if self.is_leaf:
            return depth + _c_factor(self.size)
        if x[self.feature] < self.threshold:
            return self.left.path_length(x, depth + 1)
        return self.right.path_length(x, depth + 1)
```

La longitud de camino para aislar un punto determina su puntuación de anomalía. Caminos más cortos significan mayor anomalía.

La clase `IsolationForest` encapsula múltiples árboles:

```python
class IsolationForest:
    def __init__(self, n_estimators=100, max_samples=256, seed=42):
        self.n_estimators = n_estimators
        self.max_samples = max_samples
        self.seed = seed
        self.trees = []
        self.n_train = 0

    def fit(self, X):
        self.n_train = X.shape[0]
        rng = np.random.RandomState(self.seed)
        self.trees = []
        sample_size = min(self.max_samples, X.shape[0])
        max_depth = int(np.ceil(np.log2(sample_size)))
        for _ in range(self.n_estimators):
            idx = rng.choice(X.shape[0], size=sample_size, replace=False)
            tree = IsolationTree(max_depth=max_depth)
            tree.fit(X[idx])
            self.trees.append(tree)
        return self

    def anomaly_score(self, X):
        avg_path = np.zeros(X.shape[0])
        for tree in self.trees:
            for i in range(X.shape[0]):
                avg_path[i] += tree.path_length(X[i])
        avg_path /= self.n_estimators
        c = _c_factor(min(self.max_samples, self.n_train))
        return 2.0 ** (-avg_path / c) if c > 0 else np.zeros(X.shape[0])
```

El factor de normalización `c(n)` (`_c_factor` en el código) es la longitud de camino esperada de una búsqueda fallida en un árbol de búsqueda binaria con $n$ elementos. Es igual a `2 * H(n-1) - 2*(n-1)/n` donde `H` es el número armónico. El código usa la aproximación estándar `H(i) ≈ ln(i) + 0.5772` (la constante de Euler), como lo hace el artículo original de Isolation Forest. Esta normalización garantiza que las puntuaciones sean comparables entre conjuntos de datos de diferentes tamaños.

### Escenarios de demostración

El código genera varios escenarios de prueba:

1. **Un solo clúster con valores atípicos.** Un clúster gaussiano en 2D con anomalías inyectadas lejos del centro. Todos los métodos deberían funcionar aquí.
2. **Datos multimodales.** Tres clústeres de diferentes tamaños y densidades. Los puntos entre clústeres son anómalos. Z-score tiene dificultades porque los rangos por característica son amplios.
3. **Datos de alta dimensionalidad.** 50 características, pero las anomalías difieren solo en 5 de ellas. Prueba si los métodos pueden encontrar anomalías en un subconjunto de características.

Cada demo compara todos los métodos usando precisión, recall, F1 y Precision@k.

## Úsalo

Con sklearn (usando implementaciones de la biblioteca, no desde cero):

```python
from sklearn.ensemble import IsolationForest
from sklearn.neighbors import LocalOutlierFactor

iso = IsolationForest(n_estimators=100, contamination=0.05, random_state=42)
iso.fit(X_train)
predictions = iso.predict(X_test)

lof = LocalOutlierFactor(n_neighbors=20, contamination=0.05, novelty=True)
lof.fit(X_train)
predictions = lof.predict(X_test)
```

Nótese que `contamination` establece la fracción esperada de anomalías. Configurarlo correctamente importa -- demasiado bajo omite anomalías, demasiado alto crea alarmas falsas.

El código en `anomaly_detection.py` compara las implementaciones desde cero con sklearn en los mismos datos.

### Parámetro contamination de sklearn

El parámetro `contamination` en sklearn determina el umbral para convertir puntuaciones de anomalía continuas en predicciones binarias. No cambia las puntuaciones subyacentes.

```python
iso_5 = IsolationForest(contamination=0.05)
iso_10 = IsolationForest(contamination=0.10)
```

Ambos producen las mismas puntuaciones de anomalía. Pero `iso_5` marca el 5% superior mientras que `iso_10` marca el 10% superior. Si no conoces la tasa real de anomalías (normalmente no la conoces), establece contamination en "auto" y trabaja directamente con las puntuaciones en bruto. Fija tu propio umbral basándote en la compensación de costos entre falsos positivos y falsos negativos.

### One-Class SVM

Otro detector de anomalías no supervisado que vale la pena conocer. One-Class SVM ajusta una frontera alrededor de los datos normales en un espacio de características de alta dimensionalidad (usando el truco del kernel).

```python
from sklearn.svm import OneClassSVM

oc_svm = OneClassSVM(kernel="rbf", gamma="auto", nu=0.05)
oc_svm.fit(X_train)
predictions = oc_svm.predict(X_test)
```

El parámetro `nu` aproxima la fracción de anomalías. One-Class SVM funciona bien en conjuntos de datos pequeños a medianos pero no escala a datos muy grandes (la matriz del kernel crece cuadráticamente).

### Enfoque de Autoencoders (Avance)

Los autoencoders son redes neuronales que aprenden a comprimir y reconstruir datos. Entrena con datos normales. Al momento de la prueba, las anomalías tienen un error de reconstrucción alto porque la red aprendió a reconstruir únicamente patrones normales.

Esto se cubre en la Fase 3 (Deep Learning), pero el principio es el mismo: modela lo que es normal, marca lo que se desvía.

### Detección de anomalías con ensembles

Así como los métodos de ensemble mejoran la clasificación (Lección 11), combinar múltiples detectores de anomalías mejora la detección. El enfoque más simple:

1. Ejecuta múltiples detectores (Z-score, IQR, Isolation Forest, LOF)
2. Normaliza las puntuaciones de cada detector a [0, 1]
3. Promedia las puntuaciones normalizadas
4. Marca los puntos por encima del umbral en la puntuación promedio

Esto reduce los falsos positivos porque diferentes métodos tienen diferentes modos de falla. Un punto marcado por los cuatro métodos es casi con seguridad anómalo. Un punto marcado por solo uno podría ser una peculiaridad de ese método.

Los ensembles más sofisticados ponderan cada detector según su fiabilidad estimada (medida en un conjunto de validación con anomalías conocidas, si está disponible).

### Consideraciones de producción

1. **Deriva del umbral.** A medida que la distribución de los datos cambia, un umbral fijo queda obsoleto. Monitorea la distribución de las puntuaciones de anomalía y ajusta periódicamente.
2. **Fatiga de alertas.** Demasiadas alarmas falsas y los operadores dejan de prestar atención. Comienza con un umbral alto (menos alertas, más confiables) y bájalo a medida que se construye la confianza.
3. **Enfoque de ensemble.** En producción, combina múltiples detectores. Marca un punto solo si varios métodos coinciden en que es anómalo. Esto reduce significativamente los falsos positivos.
4. **Ingeniería de características.** Las características en bruto rara vez bastan. Añade estadísticas móviles, razones, tiempo transcurrido desde el último evento y características específicas del dominio. Un buen conjunto de características importa más que la elección del detector.
5. **Ciclo de retroalimentación.** Cuando los operadores investigan los elementos marcados y los confirman o descartan, introduce esta información de vuelta en el sistema. Acumula datos etiquetados con el tiempo para evaluar y mejorar el detector.

## Envíalo

Esta lección produce:
- `outputs/skill-anomaly-detector.md` -- una habilidad de decisión para elegir el detector adecuado
- `code/anomaly_detection.py` -- Z-score, IQR e Isolation Forest desde cero, con comparación contra sklearn

### Elección de un umbral

La puntuación de anomalía es continua. Necesitas un umbral para tomar decisiones binarias. Esta es una decisión de negocio, no técnica.

Considera dos escenarios:
- **Detección de fraude.** Omitir fraude es costoso (contracargos, confianza del cliente). Las alarmas falsas le cuestan a un analista humano 5 minutos de investigación. Pon el umbral bajo para captar más fraude y acepta más alarmas falsas.
- **Mantenimiento de equipos.** Una alarma falsa significa una parada innecesaria que cuesta $50,000. A missed failure means a $500,000 en reparación. Establece el umbral para equilibrar estos costos.

En ambos casos, el umbral óptimo depende de la razón de costos entre falsos positivos y falsos negativos. Grafica precisión y recall a diferentes umbrales, superpón la función de costo y elige el punto de costo mínimo.

### Escalando a producción

Para detección de anomalías en tiempo real en producción:

1. **Entrenamiento por lotes, puntuación en línea.** Entrena el modelo periódicamente (a diario, semanalmente) con datos normales recientes. Puntúa cada nueva observación a medida que llega.
2. **El cálculo de características debe coincidir.** Si entrenaste con estadísticas móviles sobre 30 días, necesitas 30 días de historial para calcular las características de una nueva observación. Guarda en búfer el historial necesario.
3. **Monitoreo de la distribución de puntuaciones.** Sigue la distribución de las puntuaciones de anomalía a lo largo del tiempo. Si la mediana de las puntuaciones se desplaza hacia arriba, o los datos están cambiando o el modelo está desactualizado.
4. **Explicabilidad.** Cuando marques una anomalía, di por qué. Z-score: "La característica X está 4.2 desviaciones estándar por encima de lo normal." Isolation Forest: "Este punto se aisló en 3.1 divisiones en promedio (los puntos normales tardan 8.5)."

## Ejercicios

1. **Ajuste del umbral.** Ejecuta el detector Z-score con umbrales de 1.0 a 5.0 en pasos de 0.5. Grafica la precisión y el recall en cada umbral. ¿Dónde está el punto óptimo para tus datos?

2. **Anomalías multivariadas.** Crea datos en 2D donde cada característica individualmente parece normal, pero la combinación es anómala (por ejemplo, puntos lejos de la diagonal del clúster principal). Demuestra que Z-score por característica los pasa por alto, pero Isolation Forest los captura.

3. **LOF desde cero.** Implementa Local Outlier Factor usando k vecinos más cercanos. Compara con el LocalOutlierFactor de sklearn en los mismos datos. Usa $k=10$ y $k=50$ -- ¿cómo afecta la elección de $k$ a los resultados?

4. **Detección de anomalías en streaming.** Modifica el detector Z-score para que funcione en un entorno de streaming: actualiza la media y la varianza en ejecución a medida que llegan nuevos puntos (el algoritmo en línea de Welford). Compara con el Z-score por lotes en los mismos datos.

5. **Evaluación en el mundo real.** Toma un conjunto de datos con anomalías conocidas (fraude con tarjetas de crédito de Kaggle, por ejemplo). Evalúa los cuatro métodos usando precision@100, precision@500 y AUPRC. ¿Qué método funciona mejor? ¿Por qué?

## Términos clave

| Término | Lo que la gente dice | Lo que realmente significa |
|------|----------------|----------------------|
| Anomalía | "Valor atípico, punto inusual" | Un punto de datos que se desvía significativamente del patrón esperado de datos normales |
| Anomalía puntual | "Un único valor extraño" | Una observación individual que es inusual sin importar el contexto |
| Anomalía contextual | "Valor normal, contexto equivocado" | Una observación que es inusual dado su contexto (tiempo, ubicación, etc.) pero podría ser normal en otro contexto |
| Isolation Forest | "Divisiones aleatorias para encontrar valores atípicos" | Un ensemble de árboles aleatorios que aísla anomalías con menos divisiones que los puntos normales |
| Local Outlier Factor | "Comparar la densidad con los vecinos" | Un método que marca puntos cuya densidad local es mucho más baja que la densidad de sus vecinos |
| Z-score | "Desviaciones estándar desde la media" | $(x - \text{mean}) / \text{std}$, que mide qué tan lejos está un punto del centro en unidades de desviación estándar |
| IQR | "Rango intercuartílico" | $Q3 - Q1$, que mide la dispersión del 50% central de los datos, usado para la detección robusta de valores atípicos |
| Contamination | "Fracción esperada de anomalías" | Un hiperparámetro que indica al detector qué proporción de los datos debe marcar como anómala |
| Precision@k | "De las k marcas principales, cuántas son reales" | Precisión calculada solo sobre los $k$ puntos más sospechosos, útil para la detección de anomalías con datos desbalanceados |
| AUPRC | "Área bajo la curva de precisión-recall" | Una métrica que resume el desempeño de precisión-recall a lo largo de todos los umbrales, mejor que AUROC para datos desbalanceados |

## Lecturas adicionales

- [Liu et al., Isolation Forest (2008)](https://cs.nju.edu.cn/zhouzh/zhouzh.files/publication/icdm08b.pdf) -- el artículo original de Isolation Forest
- [Breunig et al., LOF: Identifying Density-Based Local Outliers (2000)](https://dl.acm.org/doi/10.1145/342009.335388) -- el artículo original de LOF
- [Documentación de detección de valores atípicos de scikit-learn](https://scikit-learn.org/stable/modules/outlier_detection.html) -- visión general de todos los detectores de anomalías de sklearn
- [Chandola et al., Anomaly Detection: A Survey (2009)](https://dl.acm.org/doi/10.1145/1541880.1541882) -- encuesta completa de los métodos de detección de anomalías
- [Goldstein and Uchida, A Comparative Evaluation of Unsupervised Anomaly Detection Algorithms (2016)](https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0152173) -- comparación empírica de 10 métodos en conjuntos de datos reales