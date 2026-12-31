# ¿Qué es el aprendizaje automático?

> El aprendizaje automático (machine learning) consiste en enseñar a las computadoras a encontrar patrones en los datos en lugar de escribir reglas a mano.

**Tipo:** Aprender
**Lenguajes:** Python
**Prerrequisitos:** Fase 1 (Fundamentos de matemáticas)
**Tiempo:** ~45 minutos

## Objetivos de aprendizaje

- Explicar la diferencia entre aprendizaje supervisado, no supervisado y por refuerzo, e identificar qué tipo aplica a un problema dado
- Implementar un clasificador del centroide más cercano desde cero y evaluarlo contra una línea base aleatoria
- Distinguir entre tareas de clasificación y regresión y seleccionar la función de pérdida apropiada para cada una
- Evaluar si un problema de negocio dado es adecuado para ML o si se resuelve mejor con reglas deterministas

## El problema

Quieres construir un filtro de spam. El enfoque tradicional: sentarse a escribir cientos de reglas. "Si el correo contiene 'DINERO GRATIS', márcalo como spam. Si tiene más de 3 signos de exclamación, márcalo como spam." Pasas semanas escribiendo reglas. Luego los spammers cambian su redacción. Tus reglas se rompen. Escribes más reglas. El ciclo nunca termina.

El aprendizaje automático invierte esto. En lugar de escribir reglas, le entregas a la computadora miles de correos etiquetados ("spam" o "no spam") y dejas que descubra las reglas por sí sola. La computadora encuentra patrones que jamás habrías imaginado. Cuando los spammers cambian de táctica, reentrenas con datos nuevos en lugar de reescribir código.

Este cambio de "programar reglas" a "aprender de los datos" es el núcleo del aprendizaje automático. Todo motor de recomendaciones, asistente de voz, vehículo autónomo y modelo de lenguaje funciona así.

## El concepto

### Aprender de los datos, no de las reglas

La programación tradicional y el aprendizaje automático resuelven problemas en direcciones opuestas.

```mermaid
flowchart LR
    subgraph Traditional["Programación tradicional"]
        direction LR
        R[Reglas] --> P1[Programa]
        D1[Datos] --> P1
        P1 --> O1[Salida]
    end

    subgraph ML["Aprendizaje automático"]
        direction LR
        D2[Datos] --> P2[Algoritmo de aprendizaje]
        O2[Salida esperada] --> P2
        P2 --> M[Modelo / Reglas]
    end
```

Programación tradicional: tú escribes las reglas. El programa las aplica a los datos para producir una salida.

Aprendizaje automático: tú proporcionas datos y salidas esperadas. El algoritmo descubre las reglas.

El "modelo" que resulta del entrenamiento ES las reglas, codificadas como números (pesos, parámetros). Generaliza a partir de los ejemplos que ha visto para hacer predicciones sobre datos que nunca ha visto.

### Los tres tipos de aprendizaje automático

```mermaid
flowchart TD
    ML[Aprendizaje automático] --> SL[Aprendizaje supervisado]
    ML --> UL[Aprendizaje no supervisado]
    ML --> RL[Aprendizaje por refuerzo]

    SL --> C[Clasificación]
    SL --> R[Regresión]

    UL --> CL[Agrupamiento]
    UL --> DR[Reducción de dimensionalidad]

    RL --> PO[Optimización de política]
    RL --> VL[Aprendizaje de valores]
```

**Aprendizaje supervisado**: Tienes pares entrada-salida. El modelo aprende a mapear entradas a salidas.
- "Aquí tienes 10 000 fotos etiquetadas como gato o perro. Aprende a distinguirlas."
- "Aquí tienes características de casas y sus precios. Aprende a predecir el precio."

**Aprendizaje no supervisado**: Solo tienes entradas. Sin etiquetas. El modelo encuentra la estructura por su cuenta.
- "Aquí tienes 10 000 historiales de compra de clientes. Encuentra agrupamientos naturales."
- "Aquí tienes puntos de datos de 1 000 dimensiones. Redúcelos a 2 dimensiones conservando la estructura."

**Aprendizaje por refuerzo**: Un agente toma acciones en un entorno y recibe recompensas o penalizaciones. Aprende una estrategia (política) para maximizar la recompensa total.
- "Juega este juego. +1 por ganar, -1 por perder. Descubre una estrategia."
- "Controla este brazo robótico. +1 por recoger el objeto, -0.01 por cada segundo perdido."

La mayor parte de lo que construirás en la práctica usa aprendizaje supervisado. El aprendizaje no supervisado es común para el preprocesamiento y la exploración. El aprendizaje por refuerzo impulsa la IA de juegos, la robótica y el RLHF para modelos de lenguaje.

### Más allá de los tres grandes

Las tres categorías anteriores son claras, pero el ML del mundo real a menudo difumina los límites.

El **aprendizaje semisupervisado** usa un conjunto pequeño de datos etiquetados y un conjunto grande de datos sin etiquetar. Podrías tener 100 imágenes médicas etiquetadas y 100 000 sin etiquetar. Las técnicas incluyen:

- **Propagación de etiquetas:** Construye un grafo que conecte puntos de datos similares. Las etiquetas se propagan de los nodos etiquetados hacia los vecinos sin etiquetar a través del grafo.
- **Pseudoetiquetado:** Entrena un modelo con los datos etiquetados, úsalo para predecir etiquetas de los datos sin etiquetar y luego reentrena con todo. El modelo genera por sí mismo su propio conjunto de entrenamiento.
- **Regularización de consistencia:** El modelo debería dar la misma predicción para una entrada y para una versión ligeramente perturbada de esa entrada. Esto funciona incluso sin etiquetas.

El **aprendizaje autosupervisado** crea la supervisión a partir de los propios datos. No se necesitan etiquetas humanas en absoluto. El modelo crea su propia tarea de predicción a partir de la estructura de los datos.

- **Modelado de lenguaje enmascarado (BERT):** Oculta el 15% de las palabras de una oración y entrena al modelo para predecir las palabras faltantes. Las "etiquetas" provienen del texto original.
- **Aprendizaje contrastivo (SimCLR):** Toma una imagen y crea dos versiones aumentadas. Entrena al modelo para que reconozca que provienen de la misma imagen y las distinga de versiones aumentadas de otras imágenes.
- **Predicción del siguiente token (GPT):** Predice la siguiente palabra dadas todas las palabras anteriores. Cada documento de texto se convierte en un ejemplo de entrenamiento.

Estas no son categorías independientes de los tres grandes. Son estrategias que combinan ideas supervisadas y no supervisadas. El aprendizaje autosupervisado es técnicamente supervisado (el modelo predice algo), pero las etiquetas se generan automáticamente, no por humanos.

### Clasificación vs. regresión

Estas son las dos tareas principales del aprendizaje supervisado.

| Aspecto | Clasificación | Regresión |
|--------|---------------|------------|
| Salida | Categorías discretas | Números continuos |
| Ejemplo | "¿Es spam este correo?" | "¿Cuál será el precio de la casa?" |
| Espacio de salida | {gato, perro, pájaro} | Cualquier número real |
| Función de pérdida | Entropía cruzada, exactitud | Error cuadrático medio, MAE |
| Decisión | Fronteras entre clases | Una curva que se ajusta a los datos |

La clasificación responde "¿qué categoría?". La regresión responde "¿cuánto?".

Algunos problemas pueden plantearse de cualquiera de las dos formas. Predecir si una acción sube o baja es clasificación. Predecir el precio exacto es regresión.

### El flujo de trabajo de ML

Todo proyecto de aprendizaje automático sigue el mismo pipeline, independientemente del algoritmo.

```mermaid
flowchart LR
    A[Recopilar datos] --> B[Limpiar y explorar]
    B --> C[Ingeniería de características]
    C --> D[Dividir datos]
    D --> E[Entrenar modelo]
    E --> F[Evaluar]
    F -->|No es suficiente| C
    F -->|Es suficiente| G[Desplegar]
    G --> H[Monitorear]
    H -->|El rendimiento cae| A
```

**Recopilar datos**: Reúne datos en bruto. Tener más datos casi siempre es mejor, pero la calidad importa más que la cantidad.

**Limpiar y explorar**: Maneja los valores faltantes, elimina duplicados, visualiza distribuciones, detecta anomalías. Este paso suele ocupar el 60-80% del tiempo total del proyecto.

**Ingeniería de características**: Transforma los datos en bruto en características que el modelo pueda usar. Convierte fechas en día de la semana. Normaliza las columnas numéricas. Codifica las variables categóricas. Las buenas características importan más que los algoritmos sofisticados.

**Dividir los datos**: Sepáralos en conjuntos de entrenamiento, validación y prueba. El modelo entrena con los datos de entrenamiento, tú ajustas los hiperparámetros con los datos de validación y reportas el rendimiento final con los datos de prueba.

**Entrenar el modelo**: Alimenta los datos de entrenamiento a un algoritmo. El algoritmo ajusta sus parámetros internos para minimizar una función de pérdida.

**Evaluar**: Mide el rendimiento con los datos de validación/prueba. Si el rendimiento no es aceptable, vuelve atrás y prueba diferentes características, algoritmos o hiperparámetros.

**Desplegar**: Pone el modelo en producción, donde hace predicciones sobre datos nuevos.

**Monitorear**: Sigue el rendimiento a lo largo del tiempo. Las distribuciones de datos cambian (deriva de datos) y los modelos se degradan. Cuando el rendimiento cae, reentrena.

### Las particiones de entrenamiento, validación y prueba

Este es el concepto en el que los principiantes más se equivocan. Debes evaluar tu modelo con datos que nunca ha visto durante el entrenamiento. De lo contrario, estás midiendo memorización, no aprendizaje.

```mermaid
flowchart LR
    subgraph Dataset["Conjunto de datos completo (100%)"]
        direction LR
        TR["Conjunto de entrenamiento (70%)"]
        VA["Conjunto de validación (15%)"]
        TE["Conjunto de prueba (15%)"]
    end

    TR -->|Entrenar modelo| M[Modelo]
    M -->|Ajustar hiperparámetros| VA
    VA -->|Evaluación final| TE
```

| Partición | Propósito | Cuándo se usa | Tamaño típico |
|-------|---------|-----------|-------------|
| Entrenamiento | El modelo aprende de estos datos | Durante el entrenamiento | 60-80% |
| Validación | Ajustar hiperparámetros, comparar modelos | Después de cada entrenamiento | 10-20% |
| Prueba | Estimación final e imparcial del rendimiento | Una sola vez, al final | 10-20% |

El conjunto de prueba es sagrado. Lo miras exactamente una vez. Si sigues ajustando tu modelo según su rendimiento en la prueba, en la práctica estás entrenando con el conjunto de prueba y tus números reportados no significan nada.

Para conjuntos de datos pequeños, usa la validación cruzada k-fold: divide los datos en $k$ partes, entrena con $k-1$ partes, valida con la parte restante, rota y promedia los resultados.

### Sobreajuste vs. subajuste

```mermaid
flowchart LR
    subgraph UF["Subajuste"]
        U1["Modelo demasiado simple"]
        U2["Sesgo alto"]
        U3["Pasa por alto patrones"]
    end

    subgraph GF["Buen ajuste"]
        G1["Complejidad adecuada"]
        G2["Balanceado"]
        G3["Generaliza bien"]
    end

    subgraph OF["Sobreajuste"]
        O1["Modelo demasiado complejo"]
        O2["Varianza alta"]
        O3["Memoriza el ruido"]
    end

    UF -->|Aumentar complejidad| GF
    GF -->|Demasiada complejidad| OF
```

**Subajuste**: El modelo es demasiado simple para capturar los patrones de los datos. Una línea recta intentando ajustar una relación curva. El error de entrenamiento es alto. El error de prueba es alto.

**Sobreajuste**: El modelo es demasiado complejo y memoriza los datos de entrenamiento, incluido su ruido. Una curva sinuosa que pasa por cada punto de entrenamiento pero falla con datos nuevos. El error de entrenamiento es bajo. El error de prueba es alto.

**Buen ajuste**: El modelo captura los patrones reales sin memorizar el ruido. El error de entrenamiento y el error de prueba son ambos razonablemente bajos.

Señales de sobreajuste:
- La exactitud de entrenamiento es mucho mayor que la de validación
- El modelo funciona bien con los datos de entrenamiento pero mal con datos nuevos
- Añadir más datos de entrenamiento mejora el rendimiento (el modelo estaba memorizando, no aprendiendo)

Soluciones para el sobreajuste:
- Conseguir más datos de entrenamiento
- Reducir la complejidad del modelo (menos parámetros, una arquitectura más simple)
- Regularización (añadir una penalización por pesos grandes)
- Dropout (poner a cero neuronas aleatoriamente durante el entrenamiento)
- Parada temprana (detener el entrenamiento cuando el error de validación empieza a aumentar)

Soluciones para el subajuste:
- Usar un modelo más complejo
- Añadir más características
- Reducir la regularización
- Entrenar más tiempo

### El compromiso entre sesgo y varianza

Este es el marco matemático que hay detrás del sobreajuste y el subajuste.

**Sesgo**: Error debido a suposiciones incorrectas del modelo. Un modelo lineal tiene un sesgo alto cuando la relación verdadera no es lineal. Un sesgo alto conduce al subajuste.

**Varianza**: Error debido a la sensibilidad a pequeñas fluctuaciones en los datos de entrenamiento. Un modelo con varianza alta da predicciones muy distintas cuando se entrena con diferentes subconjuntos de datos. Una varianza alta conduce al sobreajuste.

| Complejidad del modelo | Sesgo | Varianza | Resultado |
|-----------------|------|----------|--------|
| Demasiado baja (un modelo lineal para datos curvos) | Alto | Baja | Subajuste |
| Justa | Medio | Media | Buena generalización |
| Demasiado alta (polinomio de grado 20 para 10 puntos) | Bajo | Alta | Sobreajuste |

$\text{Error total} = \text{Sesgo}^2 + \text{Varianza} + \text{Ruido irreducible}$

No puedes reducir el ruido irreducible (es aleatoriedad de los propios datos). Quieres encontrar el punto óptimo donde $\text{sesgo}^2 + \text{varianza}$ se minimiza.

### El teorema del No Free Lunch

No existe un único algoritmo que funcione mejor para todos los problemas. Un algoritmo que rinde bien en una clase de problemas rendirá mal en otra. Por eso los científicos de datos prueban varios algoritmos y comparan resultados.

En la práctica, la elección depende de:
- Cuántos datos tienes
- Cuántas características hay
- Si la relación es lineal o no lineal
- Si necesitas interpretabilidad
- Cuánto cómputo puedes permitirte

### Cuándo NO usar aprendizaje automático

El ML es potente, pero no siempre es la herramienta correcta. Antes de acudir a un modelo, pregúntate si realmente necesitas uno.

**No uses ML cuando:**

- **Las reglas son simples y están bien definidas.** Cálculo de impuestos, algoritmos de ordenamiento, conversiones de unidades. Si puedes escribir la lógica con unas cuantas sentencias if, un modelo añade complejidad sin ningún beneficio.
- **No tienes datos o tienes muy pocos.** El ML necesita ejemplos de los que aprender. Con 10 puntos de datos no puedes entrenar nada significativo. Recopila datos primero.
- **El costo de equivocarse es catastrófico y necesitas corrección garantizada.** Cálculo de dosis médicas, control de reactores nucleares, verificación criptográfica. Los modelos de ML son probabilísticos. A veces se equivocarán. Si "equivocarse a veces" es inaceptable, usa métodos deterministas.
- **Una tabla de búsqueda o una heurística resuelven el problema.** Si un umbral simple o una tabla cubre el 99% de los casos, añadir ML aumenta el costo de mantenimiento sin una mejora significativa.
- **No puedes explicar la decisión y se requiere explicabilidad.** Las industrias reguladas (préstamos, seguros, justicia penal) a veces exigen que cada decisión sea totalmente explicable. Algunos modelos de ML son interpretables (la regresión lineal, los árboles de decisión pequeños). La mayoría no.
- **El problema cambia más rápido de lo que puedes reentrenar.** Si las reglas cambian a diario y el reentrenamiento toma una semana, el modelo siempre está desactualizado.

Usa este diagrama de flujo de decisión:

```mermaid
flowchart TD
    A["¿Tienes datos?"] -->|No| B["Recopila datos primero o usa reglas"]
    A -->|Sí| C["¿Puedes escribir las reglas explícitamente?"]
    C -->|"Sí, y son simples"| D["Usa reglas. Omite ML."]
    C -->|"No, o son <br/>demasiado complejas"| E["¿El costo de los errores es aceptable?"]
    E -->|"No, se requiere <br/>corrección garantizada"| F["Usa métodos deterministas"]
    E -->|Sí| G["¿Necesitas explicabilidad?"]
    G -->|"Sí, estrictamente"| H["Usa solo modelos interpretables"]
    G -->|"No, o parcialmente"| I["Usa ML"]
    I --> J["¿Tienes suficientes datos etiquetados?"]
    J -->|Sí| K["Aprendizaje supervisado"]
    J -->|"Algunas etiquetas"| L["Aprendizaje semisupervisado"]
    J -->|"Sin etiquetas"| M["No supervisado o autosupervisado"]
```

```figure
f3-learning-boundary
```

## Constrúyelo

El código en `code/ml_intro.py` implementa un clasificador del centroide más cercano desde cero, el algoritmo de ML más simple posible. Demuestra la idea central: aprender de los datos y luego predecir sobre datos nuevos.

### Paso 1: Clasificador del centroide más cercano desde cero

El clasificador del centroide más cercano calcula el centro (media) de cada clase en los datos de entrenamiento. Para predecir, asigna cada punto nuevo a la clase cuyo centro está más cercano.

```python
class NearestCentroid:
    def fit(self, X, y):
        self.classes = np.unique(y)
        self.centroids = np.array([
            X[y == c].mean(axis=0) for c in self.classes
        ])

    def predict(self, X):
        distances = np.array([
            np.sqrt(((X - c) ** 2).sum(axis=1))
            for c in self.centroids
        ])
        return self.classes[distances.argmin(axis=0)]
```

Ese es todo el algoritmo. Fit calcula dos medias. Predict calcula distancias. Sin descenso de gradiente, sin iteración, sin hiperparámetros.

### Paso 2: Entrenar con datos sintéticos

Generamos un conjunto de datos de clasificación en 2D con dos clases que se superponen ligeramente. El clasificador de centroides traza una frontera de decisión lineal entre los centros de las clases.

```python
rng = np.random.RandomState(42)
X_class0 = rng.randn(100, 2) + np.array([1.0, 1.0])
X_class1 = rng.randn(100, 2) + np.array([-1.0, -1.0])
X = np.vstack([X_class0, X_class1])
y = np.array([0] * 100 + [1] * 100)
```

### Paso 3: Comparar contra una línea base

Todo modelo de ML debería compararse contra una línea base trivial. Aquí, la línea base predice una clase al azar. Si tu modelo de ML no supera la adivinación aleatoria, algo está mal.

```python
baseline_preds = rng.choice([0, 1], size=len(y_test))
baseline_acc = np.mean(baseline_preds == y_test)
```

El clasificador de centroides debería obtener alrededor de 90% o más de exactitud en este conjunto de datos limpio. La línea base aleatoria obtiene alrededor de 50%.

### Por qué esto importa

El clasificador del centroide más cercano es trivialmente simple. No tiene hiperparámetros, ni iteración, ni descenso de gradiente. Sin embargo, captura el patrón fundamental del ML:

1. **Aprender** una representación a partir de los datos de entrenamiento (los centroides)
2. **Predecir** sobre datos nuevos usando esa representación (la distancia más cercana)
3. **Evaluar** contra una línea base (adivinación aleatoria)

Todo algoritmo de ML, desde la regresión logística hasta los transformers, sigue este mismo patrón de tres pasos. La representación se vuelve más compleja, pero el flujo de trabajo permanece igual.

### Paso 4: Lo que el clasificador de centroides no puede hacer

El clasificador del centroide más cercano asume que cada clase forma un solo conglomerado. Traza fronteras de decisión lineales. Falla cuando:

- Las clases tienen múltiples clústeres (p. ej., el dígito "1" puede escribirse de varias maneras diferentes)
- La frontera de decisión es no lineal (p. ej., una clase envuelve a otra)
- Las características tienen escalas muy distintas (la distancia queda dominada por la característica de mayor escala)

Estas limitaciones motivan todos los demás algoritmos que aprenderás. El algoritmo de K vecinos más cercanos maneja múltiples clústeres. Los árboles de decisión manejan fronteras no lineales. El escalado de características corrige el problema de escala. Cada lección se construye sobre las limitaciones de la anterior.

## Úsalo

sklearn proporciona `NearestCentroid` y generadores de datos sintéticos:

```python
from sklearn.neighbors import NearestCentroid
from sklearn.datasets import make_classification
from sklearn.model_selection import train_test_split

X, y = make_classification(
    n_samples=500, n_features=2, n_redundant=0,
    n_clusters_per_class=1, random_state=42
)
X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.3)

clf = NearestCentroid()
clf.fit(X_train, y_train)
print(f"Accuracy: {clf.score(X_test, y_test):.3f}")
```

## Lánzalo

Esta lección produce `outputs/prompt-ml-problem-framer.md` -- un prompt que convierte problemas de negocio difusos en tareas de ML concretas. Dale una descripción del problema ("queremos reducir el abandono de clientes" o "predecir la demanda del próximo trimestre") y este identifica el tipo de aprendizaje, define el objetivo de predicción, enumera características candidatas, elige una métrica de éxito, establece una línea base y señala riesgos como la fuga de datos o el desbalance de clases. Úsalo al inicio de cualquier proyecto de ML para evitar construir lo equivocado.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|----------------|----------------------|
| Modelo | "La IA" | Una función matemática con parámetros aprendibles que mapea entradas a salidas |
| Entrenamiento | "Enseñarle a la IA" | Ejecutar un algoritmo de optimización para ajustar los parámetros del modelo de modo que las predicciones coincidan con las salidas conocidas |
| Característica | "Una columna de entrada" | Una propiedad medible de los datos que el modelo usa para hacer predicciones |
| Etiqueta | "La respuesta" | La salida conocida de un ejemplo de entrenamiento, usada para calcular la señal de error |
| Hiperparámetro | "Un ajuste que tocas" | Un parámetro que se establece antes del entrenamiento y controla el proceso de aprendizaje (tasa de aprendizaje, número de capas) |
| Función de pérdida | "Qué tan equivocado está el modelo" | Una función que mide la brecha entre las salidas predichas y las reales, y que el entrenamiento busca minimizar |
| Sobreajuste | "Memorizó el examen" | El modelo aprendió ruido específico del entrenamiento en lugar de patrones generales, así que falla con datos nuevos |
| Subajuste | "No aprendió nada" | El modelo es demasiado simple para capturar los patrones reales de los datos |
| Generalización | "Funciona con datos nuevos" | La capacidad del modelo de hacer predicciones precisas sobre datos con los que no fue entrenado |
| Validación cruzada | "Probar en trozos distintos" | Dividir repetidamente los datos en particiones de entrenamiento/prueba y promediar los resultados, lo que da una estimación de rendimiento más robusta |
| Regularización | "Mantener los pesos pequeños" | Añadir un término de penalización a la función de pérdida que desalienta los modelos demasiado complejos |
| Deriva de datos | "El mundo cambió" | La distribución estadística de los datos entrantes cambia con el tiempo, degradando el rendimiento del modelo |

## Ejercicios

1. Toma cualquier conjunto de datos (p. ej., Iris, Titanic). Divídelo en 70/15/15 para entrenamiento/validación/prueba. Explica por qué no debes ajustar los hiperparámetros con el conjunto de prueba.
2. Enumera tres problemas del mundo real. Para cada uno, identifica si es clasificación, regresión o agrupamiento, y si es supervisado o no supervisado.
3. Un modelo obtiene 99% de exactitud en los datos de entrenamiento pero 60% en los de prueba. Diagnostica el problema y enumera tres cosas que intentarías para corregirlo.

## Lecturas adicionales

- [An Introduction to Statistical Learning](https://www.statlearning.com/) - libro de texto gratuito que cubre todos los métodos clásicos de ML con ejemplos prácticos
- [Google's Machine Learning Crash Course](https://developers.google.com/machine-learning/crash-course) - introducción visual y concisa a los conceptos de ML
- [Scikit-learn User Guide](https://scikit-learn.org/stable/user_guide.html) - la referencia práctica para implementar ML en Python