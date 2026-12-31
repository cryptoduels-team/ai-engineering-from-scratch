# Pipelines de ML

> Un modelo no es un producto. Un pipeline sí lo es. El pipeline es todo, desde los datos crudos hasta la predicción desplegada, y cada paso debe ser reproducible.

**Tipo:** Construir
**Lenguajes:** Python
**Prerrequisitos:** Fase 2, Lección 12 (Ajuste de hiperparámetros)
**Tiempo:** ~120 minutos

## Objetivos de aprendizaje

- Construir un pipeline de ML desde cero que encadene imputación, escalado, codificación y entrenamiento del modelo en un único objeto reproducible
- Identificar escenarios de fuga de datos y explicar cómo los pipelines los previenen ajustando los transformers solo con datos de entrenamiento
- Construir un ColumnTransformer que aplique preprocesamiento distinto a las características numéricas y categóricas
- Implementar la serialización del pipeline y demostrar que el mismo pipeline ajustado produce resultados idénticos en entrenamiento y en producción

## El problema

Tienes un notebook que carga datos, rellena los valores faltantes con la mediana, escala las características, entrena un modelo e imprime la precisión. Funciona. Lo pones en producción.

Un mes después, alguien reentrena el modelo y obtiene resultados distintos. La mediana se calculó sobre el conjunto de datos completo, incluidos los datos de prueba (fuga de datos). Los parámetros de escalado no se guardaron, así que la inferencia usa estadísticas diferentes. El código de ingeniería de características se copió y pegó entre entrenamiento y servicio, y las copias divergieron. Una columna categórica adquirió en producción un nuevo valor que el codificador nunca ha visto.

No son casos hipotéticos. Son las causas más comunes de que los sistemas de ML fallen en producción. Los pipelines resuelven todos estos problemas empaquetando cada paso de transformación en un único objeto, ordenado y reproducible.

## El concepto

### Qué es un pipeline

Un pipeline es una secuencia ordenada de transformaciones de datos seguida de un modelo. Cada paso toma la salida del paso anterior como entrada. El pipeline completo se ajusta (fit) una sola vez con los datos de entrenamiento. En el momento de la inferencia, el mismo pipeline ajustado transforma los datos nuevos y produce predicciones.

```mermaid
flowchart LR
    A[Datos sin procesar] --> B[Imputar los valores ausentes]
    B --> C[Escalar las características numéricas]
    C --> D[Codificar las variables categóricas]
    D --> E[Entrenar el modelo]
    E --> F[Predicción]
```

El pipeline garantiza:
- Las transformaciones se ajustan solo con datos de entrenamiento (sin fuga de datos)
- Se aplican las mismas transformaciones en el momento de la inferencia
- El objeto completo puede serializarse y desplegarse como un único artefacto
- La validación cruzada aplica el pipeline en cada fold, previniendo fugas sutiles

### Fuga de datos: el asesino silencioso

La fuga de datos ocurre cuando información del conjunto de prueba o de datos futuros contamina el entrenamiento. Los pipelines previenen las formas más comunes.

**Con fuga (incorrecto):**
```python
X = df.drop("target", axis=1)
y = df["target"]

scaler = StandardScaler()
X_scaled = scaler.fit_transform(X)

X_train, X_test = X_scaled[:800], X_scaled[800:]
y_train, y_test = y[:800], y[800:]
```

El escalador vio los datos de prueba. La media y la desviación estándar incluyen muestras de prueba. Esto infla las estimaciones de precisión.

**Correcto:**
```python
X_train, X_test = X[:800], X[800:]

scaler = StandardScaler()
X_train_scaled = scaler.fit_transform(X_train)
X_test_scaled = scaler.transform(X_test)
```

Con un pipeline, no necesitas pensar en esto. El pipeline lo maneja automáticamente.

### sklearn Pipeline

El `Pipeline` de sklearn encadena transformers y un estimador. Expone `.fit()`, `.predict()` y `.score()`, que aplican todos los pasos en orden.

```python
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.linear_model import LogisticRegression

pipe = Pipeline([
    ("scaler", StandardScaler()),
    ("model", LogisticRegression()),
])

pipe.fit(X_train, y_train)
predictions = pipe.predict(X_test)
```

Cuando llamas a `pipe.fit(X_train, y_train)`:
1. El escalador llama a `fit_transform` sobre X_train
2. El modelo llama a `fit` sobre el X_train escalado

Cuando llamas a `pipe.predict(X_test)`:
1. El escalador llama a `transform` (no a fit_transform) sobre X_test
2. El modelo llama a `predict` sobre el X_test escalado

El escalador nunca ve los datos de prueba durante el ajuste. Ese es el punto central.

### ColumnTransformer: pipelines distintos para columnas distintas

Los conjuntos de datos reales tienen columnas numéricas y categóricas que necesitan un preprocesamiento distinto. `ColumnTransformer` se encarga de esto.

```python
from sklearn.compose import ColumnTransformer
from sklearn.preprocessing import StandardScaler, OneHotEncoder
from sklearn.impute import SimpleImputer

numeric_pipe = Pipeline([
    ("impute", SimpleImputer(strategy="median")),
    ("scale", StandardScaler()),
])

categorical_pipe = Pipeline([
    ("impute", SimpleImputer(strategy="most_frequent")),
    ("encode", OneHotEncoder(handle_unknown="ignore")),
])

preprocessor = ColumnTransformer([
    ("num", numeric_pipe, ["age", "income", "score"]),
    ("cat", categorical_pipe, ["city", "gender", "plan"]),
])

full_pipeline = Pipeline([
    ("preprocess", preprocessor),
    ("model", GradientBoostingClassifier()),
])
```

El `handle_unknown="ignore"` de OneHotEncoder es crítico para producción. Cuando aparece una categoría nueva (una ciudad que el modelo nunca ha visto), produce un vector de ceros en lugar de fallar.

### Seguimiento de experimentos

Un pipeline hace que el entrenamiento sea reproducible, pero también necesitas registrar qué ocurrió a lo largo de los experimentos: qué hiperparámetros se usaron, qué versión del conjunto de datos, cuáles fueron las métricas, qué código se estaba ejecutando.

**MLflow** es la solución de código abierto más común:

```python
import mlflow

with mlflow.start_run():
    mlflow.log_param("max_depth", 5)
    mlflow.log_param("n_estimators", 100)
    mlflow.log_param("learning_rate", 0.1)

    pipe.fit(X_train, y_train)
    accuracy = pipe.score(X_test, y_test)

    mlflow.log_metric("accuracy", accuracy)
    mlflow.sklearn.log_model(pipe, "model")
```

Cada ejecución (run) se registra con parámetros, métricas, artefactos y el modelo completo. Puedes comparar ejecuciones, reproducir cualquier experimento y desplegar cualquier versión del modelo.

**Weights & Biases (wandb)** ofrece la misma funcionalidad con un panel de control alojado:

```python
import wandb

wandb.init(project="my-pipeline")
wandb.config.update({"max_depth": 5, "n_estimators": 100})

pipe.fit(X_train, y_train)
accuracy = pipe.score(X_test, y_test)

wandb.log({"accuracy": accuracy})
```

### Versionado de modelos

Después del seguimiento de experimentos, necesitas gestionar las versiones de los modelos. ¿Qué modelo está en producción? ¿Cuál está en staging? ¿Cuál era el de la semana pasada?

El Model Registry de MLflow proporciona:
- **Seguimiento de versiones:** todo modelo guardado recibe un número de versión
- **Transiciones de etapa:** "Staging", "Production", "Archived"
- **Flujo de aprobación:** los modelos deben promocionarse explícitamente a producción
- **Rollback:** volver a una versión anterior al instante

### Versionado de datos con DVC

El código se versiona con git. Los datos también deberían versionarse, pero git no puede manejar archivos grandes. DVC (Data Version Control) resuelve este problema.

```
dvc init
dvc add data/training.csv
git add data/training.csv.dvc data/.gitignore
git commit -m "Track training data"
dvc push
```

DVC guarda los datos reales en almacenamiento remoto (S3, GCS, Azure) y mantiene un pequeño archivo `.dvc` en git que registra el hash. Cuando haces checkout de un commit de git, `dvc checkout` restaura los datos exactos que se usaron.

Esto significa que cada commit de git fija tanto el código como los datos. Reproducibilidad total.

### Experimentos reproducibles

Un experimento reproducible requiere cuatro cosas:

1. **Semillas aleatorias fijas:** establece las semillas para numpy, random y el framework (torch, sklearn)
2. **Dependencias fijadas (pinned):** requirements.txt o poetry.lock con versiones exactas
3. **Datos versionados:** DVC u otra herramienta similar
4. **Archivos de configuración:** todos los hiperparámetros en un config, no incrustados en el código

```python
import numpy as np
import random

def set_seed(seed=42):
    random.seed(seed)
    np.random.seed(seed)
    try:
        import torch
        torch.manual_seed(seed)
        torch.cuda.manual_seed_all(seed)
        torch.backends.cudnn.deterministic = True
    except ImportError:
        pass
```

### Del notebook al pipeline de producción

```mermaid
flowchart TD
    A[Cuaderno de Jupyter] --> B[Extraer funciones]
    B --> C[Crear el objeto Pipeline]
    C --> D[Añadir un archivo de configuración<br/>para los hiperparámetros]
    D --> E[Registrar los experimentos]
    E --> F[Incorporar la validación de datos]
    F --> G[Añadir pruebas]
    G --> H[Empaquetar para el despliegue]

    style A fill:#fdd,stroke:#333
    style H fill:#dfd,stroke:#333
```

La progresión típica:

1. **Exploración en el notebook:** experimentos rápidos, visualizaciones, ideas de características
2. **Extraer funciones:** mover el preprocesamiento, la ingeniería de características y la evaluación a módulos
3. **Construir el Pipeline:** encadenar transformaciones en un Pipeline de sklearn o en una clase propia
4. **Gestión de configuración:** mover todos los hiperparámetros a un archivo YAML/JSON de configuración
5. **Seguimiento de experimentos:** añadir logging con MLflow o wandb
6. **Validación de datos:** revisar el esquema, las distribuciones y los patrones de valores faltantes antes de entrenar
7. **Pruebas:** tests unitarios para los transformers, pruebas de integración para el pipeline completo
8. **Despliegue:** serializar el pipeline, envolverlo en una API (FastAPI, Flask), contenerizar

### Errores comunes en pipelines

| Error | Por qué es malo | Solución |
|---------|-------------|-----|
| Ajustar sobre todos los datos antes de dividir | Fuga de datos | Usar Pipeline con cross_val_score |
| Ingeniería de características fuera del pipeline | Transformaciones distintas entre entrenamiento y servicio | Poner todas las transformaciones en el Pipeline |
| No manejar categorías desconocidas | Fallo en producción con valores nuevos | OneHotEncoder(handle_unknown="ignore") |
| Nombres de columnas incrustados en el código (hardcoded) | Se rompe cuando cambia el esquema | Usar listas de nombres de columnas desde el config |
| Sin validación de datos | Predicciones erróneas silenciosas con datos defectuosos | Añadir comprobaciones de esquema antes de predecir |
| Training/serving skew | El modelo ve características distintas en producción | Un único objeto Pipeline para ambos |

```figure
f3-pipeline-flow
```

## Constrúyelo

El código en `code/pipeline.py` construye un pipeline de ML completo desde cero:

### Paso 1: Transformer personalizado

```python
class CustomTransformer:
    def __init__(self):
        self.means = None
        self.stds = None

    def fit(self, X):
        self.means = np.mean(X, axis=0)
        self.stds = np.std(X, axis=0)
        self.stds[self.stds == 0] = 1.0
        return self

    def transform(self, X):
        return (X - self.means) / self.stds

    def fit_transform(self, X):
        return self.fit(X).transform(X)
```

### Paso 2: Pipeline desde cero

```python
class PipelineFromScratch:
    def __init__(self, steps):
        self.steps = steps

    def fit(self, X, y=None):
        X_current = X.copy()
        for name, step in self.steps[:-1]:
            X_current = step.fit_transform(X_current)
        name, model = self.steps[-1]
        model.fit(X_current, y)
        return self

    def predict(self, X):
        X_current = X.copy()
        for name, step in self.steps[:-1]:
            X_current = step.transform(X_current)
        name, model = self.steps[-1]
        return model.predict(X_current)
```

### Paso 3: Validación cruzada con pipeline

El código demuestra cómo la validación cruzada con un pipeline previene la fuga de datos: el escalador se ajusta por separado con los datos de entrenamiento de cada fold.

### Paso 4: Pipeline de producción completo con sklearn

Un pipeline completo con `ColumnTransformer`, múltiples rutas de preprocesamiento y un modelo, entrenado con una validación cruzada adecuada y registro de experimentos.

## Entrega

Esta lección produce:
- `outputs/prompt-ml-pipeline.md` -- una habilidad para construir y depurar pipelines de ML
- `code/pipeline.py` -- un pipeline completo desde cero y con sklearn

## Ejercicios

1. Construye un pipeline que maneje un conjunto de datos con 3 columnas numéricas y 2 categóricas. Usa `ColumnTransformer` para aplicar imputación con la mediana + escalado a las numéricas e imputación con el valor más frecuente + codificación one-hot a las categóricas. Entrena con validación cruzada de 5 folds.

2. Introduce deliberadamente una fuga de datos: ajusta el escalador sobre el conjunto de datos completo antes de dividir. Compara la puntuación de validación cruzada (con fuga) con la puntuación de validación cruzada del pipeline (limpia). ¿Qué tan grande es la diferencia?

3. Serializa tu pipeline con `joblib.dump`. Cárgalo desde un script aparte y ejecuta predicciones. Verifica que las predicciones sean idénticas.

4. Añade al pipeline un transformer personalizado que cree características polinómicas (de grado 2) para las dos columnas numéricas más importantes. ¿Dónde debería colocarse en el pipeline?

5. Configura el seguimiento con MLflow para el pipeline. Ejecuta 5 experimentos con diferentes hiperparámetros. Usa la interfaz de MLflow (`mlflow ui`) para comparar las ejecuciones y elegir el mejor modelo.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|----------------|----------------------|
| Pipeline | "Cadena de transformaciones + modelo" | Una secuencia ordenada de transformers ajustados y un modelo, aplicados como una sola unidad para prevenir la fuga de datos |
| Fuga de datos | "Información de prueba filtrada al entrenamiento" | Usar información externa al conjunto de entrenamiento para construir el modelo, inflando las estimaciones de rendimiento |
| ColumnTransformer | "Preprocesamiento distinto por columna" | Aplica pipelines diferentes a distintos subconjuntos de columnas y combina los resultados |
| Seguimiento de experimentos | "Registrar tus ejecuciones" | Guardar parámetros, métricas, artefactos y versiones de código para cada ejecución de entrenamiento |
| MLflow | "Registrar y desplegar modelos" | Plataforma de código abierto para seguimiento de experimentos, registro de modelos y despliegue |
| DVC | "Git para datos" | Sistema de control de versiones para archivos de datos grandes, que guarda los hashes en git y los datos en almacenamiento remoto |
| Model registry | "Catálogo de versiones de modelos" | Un sistema que rastrea las versiones de los modelos con etiquetas de etapa (staging, production, archived) |
| Training/serving skew | "Funcionaba en el notebook" | Diferencias entre cómo se procesan los datos durante el entrenamiento y la inferencia, causando errores silenciosos |
| Reproducibilidad | "Mismo código, mismo resultado" | La capacidad de obtener resultados idénticos a partir del mismo código, datos y configuración |

## Lecturas adicionales

- [Documentación del Pipeline de scikit-learn](https://scikit-learn.org/stable/modules/compose.html) -- la referencia oficial de pipelines
- [Documentación de MLflow](https://mlflow.org/docs/latest/index.html) -- seguimiento de experimentos y registro de modelos
- [Documentación de DVC](https://dvc.org/doc) -- versionado de datos
- [Sculley et al., Hidden Technical Debt in Machine Learning Systems (2015)](https://papers.nips.cc/paper/2015/hash/86df7dcfd896fcaf2674f757a2463eba-Abstract.html) -- el artículo seminal sobre la complejidad de los sistemas de ML
- [Google ML Best Practices: Rules of ML](https://developers.google.com/machine-learning/guides/rules-of-ml) -- consejos prácticos de ML en producción