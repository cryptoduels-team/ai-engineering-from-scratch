# Jupyter Notebooks

> Los notebooks son el banco de trabajo de la ingeniería de IA. Aquí prototipas y luego llevas a producción lo que funciona.

**Tipo:** Construir
**Lenguajes:** Python
**Prerrequisitos:** Fase 0, Lección 01
**Tiempo:** ~30 minutos

## Objetivos de aprendizaje

- Instalar e iniciar JupyterLab, Jupyter Notebook o VS Code con la extensión de Jupyter
- Usar comandos mágicos (`%timeit`, `%%time`, `%matplotlib inline`) para hacer benchmarks y visualizar en el propio notebook
- Distinguir cuándo usar notebooks y cuándo scripts, y aplicar el flujo de trabajo de "explora en notebooks, entrega en scripts"
- Identificar y evitar las trampas comunes de los notebooks: ejecución fuera de orden, estado oculto y fugas de memoria

## El problema

Todos los artículos de IA, tutoriales y competiciones de Kaggle usan notebooks de Jupyter. Te permiten ejecutar el código por partes, ver las salidas en el propio notebook, mezclar código con explicaciones e iterar rápido. Si intentas aprender IA sin notebooks, estás haciendo deberes de matemáticas sin papel de borrador.

Pero los notebooks tienen trampas de verdad. La gente los usa para todo, incluso para cosas en las que son pésimos. Saber cuándo usar un notebook y cuándo usar un script te ahorrará pesadillas de depuración más adelante.

## El concepto

Un notebook es una lista de celdas. Cada celda es código o texto.

```mermaid
graph TD
    A["**Celda de Markdown**\n# Mi experimento\nProbando una tasa de aprendizaje de 0.01"] --> B["**Celda de código** ► Ejecutar\nmodel.fit(X, y, lr=0.01)\n---\nSalida: loss = 0.342"]
    B --> C["**Celda de código** ► Ejecutar\nplt.plot(losses)\n---\nSalida: gráfica inline"]
```

El kernel es un proceso de Python que se ejecuta en segundo plano. Cuando ejecutas una celda, esta envía el código al kernel, que lo ejecuta y devuelve el resultado. Todas las celdas comparten el mismo kernel, por lo que las variables persisten entre celdas.

```mermaid
graph LR
    A[UI del notebook] <--> B[Kernel\nproceso de Python]
    B --> C[Mantiene las variables en memoria]
    B --> D[Ejecuta las celdas en el orden en que haces clic]
    B --> E[Muere cuando lo reinicias]
```

Eso de "en el orden en que hagas clic" es a la vez el superpoder y el riesgo de dispararte en el pie.

```figure
s0-cell-order
```

## Constrúyelo

### Paso 1: Elige tu interfaz

Tres opciones, un formato:

| Interfaz | Instalación | Ideal para |
|-----------|---------|----------|
| JupyterLab | `pip install jupyterlab` y luego `jupyter lab` | Experiencia completa de IDE, varias pestañas, explorador de archivos, terminal |
| Jupyter Notebook | `pip install notebook` y luego `jupyter notebook` | Simple, ligero, un notebook a la vez |
| VS Code | Instala la extensión "Jupyter" | Ya está en tu editor, integración con git, depuración |

Los tres leen y escriben el mismo archivo `.ipynb`. Elige el que prefieras. JupyterLab es el más común en el trabajo de IA.

```bash
pip install jupyterlab
jupyter lab
```

### Paso 2: Atajos de teclado que importan

Trabajas en dos modos. Pulsa `Escape` para el modo comando (barra azul a la izquierda) y `Enter` para el modo edición (barra verde).

**Modo comando (el más usado):**

| Tecla | Acción |
|-----|--------|
| `Shift+Enter` | Ejecutar celda y pasar a la siguiente |
| `A` | Insertar celda arriba |
| `B` | Insertar celda abajo |
| `DD` | Eliminar celda |
| `M` | Convertir a markdown |
| `Y` | Convertir a código |
| `Z` | Deshacer operación de celda |
| `Ctrl+Shift+H` | Mostrar todos los atajos |

**Modo edición:**

| Tecla | Acción |
|-----|--------|
| `Tab` | Autocompletar |
| `Shift+Tab` | Mostrar la firma de la función |
| `Ctrl+/` | Comentar/descomentar |

`Shift+Enter` es el que usarás mil veces al día. Apréndelo primero.

### Paso 3: Tipos de celda

**Las celdas de código** ejecutan Python y muestran la salida:

```python
import numpy as np
data = np.random.randn(1000)
data.mean(), data.std()
```

Salida: `(0.0032, 0.9987)`

**Las celdas Markdown** renderizan texto con formato. Úsalas para documentar qué estás haciendo y por qué. Admiten encabezados, negrita, cursiva, matemáticas en LaTeX (`$E = mc^2$`), tablas e imágenes.

### Paso 4: Comandos mágicos

Estos comandos no son Python. Son comandos específicos de Jupyter que empiezan con `%` (magia de línea) o `%%` (magia de celda).

**Mide el tiempo de tu código:**

```python
%timeit np.random.randn(10000)
```

Salida: `45.2 us +/- 1.3 us per loop`

```python
%%time
model.fit(X_train, y_train, epochs=10)
```

Salida: `Wall time: 2.34 s`

`%timeit` ejecuta el código muchas veces y promedia. `%%time` lo ejecuta una sola vez. Usa `%timeit` para microbenchmarks y `%%time` para ejecuciones de entrenamiento.

**Activa las gráficas en el notebook:**

```python
%matplotlib inline
```

Cada `plt.plot()` o `plt.show()` se renderiza ahora directamente en el notebook.

**Instala paquetes sin salir del notebook:**

```python
!pip install scikit-learn
```

El prefijo `!` ejecuta cualquier comando de shell.

**Comprueba las variables de entorno:**

```python
%env CUDA_VISIBLE_DEVICES
```

### Paso 5: Muestra salidas enriquecidas en el notebook

Los notebooks muestran automáticamente la última expresión de una celda. Pero puedes controlarlo:

```python
import pandas as pd

df = pd.DataFrame({
    "model": ["Linear", "Random Forest", "Neural Net"],
    "accuracy": [0.72, 0.89, 0.94],
    "training_time": [0.1, 2.3, 45.6]
})
df
```

Esto renderiza una tabla HTML con formato, no un volcado de texto. Lo mismo con las gráficas:

```python
import matplotlib.pyplot as plt

plt.figure(figsize=(8, 4))
plt.plot([1, 2, 3, 4], [1, 4, 2, 3])
plt.title("Inline Plot")
plt.show()
```

La gráfica aparece justo debajo de la celda. Por eso los notebooks dominan el trabajo de IA. Ves los datos, la gráfica y el código juntos.

Para imágenes:

```python
from IPython.display import Image, display
display(Image(filename="architecture.png"))
```

### Paso 6: Google Colab

Colab es un notebook de Jupyter gratuito en la nube. Te ofrece una GPU, bibliotecas preinstaladas e integración con Google Drive. No requiere configuración.

1. Ve a [colab.research.google.com](https://colab.research.google.com)
2. Sube cualquier archivo `.ipynb` de este curso
3. Entorno de ejecución > Cambiar tipo de entorno de ejecución > T4 GPU (gratis)

Diferencias de Colab respecto a un Jupyter local:
- Los archivos no persisten entre sesiones (guárdalos en Drive o descárgalos)
- Preinstaladas: numpy, pandas, matplotlib, torch, tensorflow, sklearn
- `from google.colab import files` para subir/descargar archivos
- `from google.colab import drive; drive.mount('/content/drive')` para almacenamiento persistente
- Las sesiones se agotan tras 90 minutos de inactividad (nivel gratuito)

## Úsalo

### Notebooks vs. scripts: cuándo usar cada uno

| Usa notebooks para | Usa scripts para |
|-------------------|-----------------|
| Explorar un dataset | Pipelines de entrenamiento |
| Prototipar un modelo | Utilidades reutilizables |
| Visualizar resultados | Cualquier cosa con `if __name__` |
| Explicar tu trabajo | Código que se ejecuta de forma programada |
| Experimentos rápidos | Código de producción |
| Ejercicios del curso | Paquetes y bibliotecas |

La regla: **explora en notebooks, entrega en scripts**.

Un flujo de trabajo habitual en IA:
1. Explora los datos en un notebook
2. Prototipa tu modelo en el notebook
3. Cuando funcione, mueve el código a archivos `.py`
4. Importa esos archivos `.py` de nuevo al notebook para seguir experimentando

### Trampas comunes

**Ejecución fuera de orden.** Ejecutas la celda 5, luego la celda 2, luego la celda 7. El notebook funciona en tu máquina pero se rompe cuando alguien lo ejecuta de arriba abajo. Solución: Kernel > Reiniciar y ejecutar todo antes de compartirlo.

**Estado oculto.** Eliminas una celda pero la variable que creó sigue en memoria. El notebook parece limpio pero depende de una celda fantasma. Solución: reinicia el kernel con regularidad.

**Fugas de memoria.** Cargar un dataset de 4 GB, entrenar un modelo, cargar otro dataset. Nada se libera. Solución: `del variable_name` y `gc.collect()`, o reiniciar el kernel.

## Publícalo

Esta lección produce:
- `outputs/prompt-notebook-helper.md` para depurar problemas de notebooks

## Ejercicios

1. Abre JupyterLab, crea un notebook y usa `%timeit` para comparar list comprehension frente a numpy al crear un array de 100.000 números aleatorios
2. Crea un notebook con celdas tanto de markdown como de código que cargue un CSV, muestre un dataframe y dibuje una gráfica. Luego ejecuta Kernel > Reiniciar y ejecutar todo para verificar que funciona de arriba abajo
3. Toma el código de `code/notebook_tips.py`, pégalo en un notebook de Colab y ejecútalo con una GPU gratuita

### Pistas

**Ejercicio 1.** Inicia JupyterLab con `jupyter lab` y luego pon cada versión en su propia celda, que empieza con `%timeit`. Usa el mismo tamaño de 100.000 en ambas celdas para que los dos tiempos midan el mismo trabajo.

**Ejercicio 2.** Usa `pd.read_csv` para los datos, muestra el dataframe como última línea de una celda y dibuja con `df.plot()` o matplotlib. Tras Kernel > Reiniciar y ejecutar todo, cada celda debe mostrar un número en su contador de ejecución y ninguna celda debe mostrar un error.

**Ejercicio 3.** En Colab, selecciona Entorno de ejecución > Cambiar tipo de entorno de ejecución > GPU antes de pegar el código. La ejecución es correcta cuando cada función de `code/notebook_tips.py` imprime su sección, y `torch.cuda.is_available()` devuelve `True` en una celda.

## Términos clave

| Término | Lo que dice la gente | Lo que significa realmente |
|------|----------------|----------------------|
| Kernel | "Lo que ejecuta mi código" | Un proceso de Python independiente que ejecuta las celdas y mantiene las variables en memoria |
| Celda | "Un bloque de código" | Una unidad ejecutable de forma independiente dentro de un notebook, sea código o markdown |
| Comando mágico | "Trucos de Jupyter" | Comandos especiales con el prefijo `%` o `%%` que controlan el entorno del notebook |
| `.ipynb` | "Archivo de notebook" | Un archivo JSON que contiene celdas, salidas y metadatos. Es la sigla de IPython Notebook |

## Lecturas adicionales

- [Documentación de JupyterLab](https://jupyterlab.readthedocs.io/) para el conjunto completo de funciones
- [FAQ de Google Colab](https://research.google.com/colaboratory/faq.html) para los límites y funciones específicos de Colab
- [28 consejos de Jupyter Notebook](https://www.dataquest.io/blog/jupyter-notebook-tips-tricks-shortcuts/) para atajos de usuarios avanzados