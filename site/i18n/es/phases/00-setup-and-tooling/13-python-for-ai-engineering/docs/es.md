# Python para ingeniería de IA

> La mayor parte del código de este curso usa el mismo conjunto pequeño de idioms de Python. Aprende ese conjunto aquí, antes de que las lecciones de matemáticas y de modelos dependan de él.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Dev Environment, Python Environments
**Tiempo:** ~120 minutos

## Objetivos de aprendizaje

- Leer y escribir los idioms que usa la mayor parte del código del curso, desde el desempaquetado y las f-strings hasta los dataclasses y las comprensiones.
- Encontrar tres errores de Python que producen resultados incorrectos sin ningún mensaje de error: listas compartidas, valores predeterminados mutables y generadores agotados.
- Construir un cargador de CSV y JSON, una división con semilla y un generador de mini-lotes usando solo la biblioteca estándar.
- Escribir el producto escalar, la media y la desviación estándar en Python puro, y medir su velocidad y su uso de memoria.
- Explicar por qué un bucle en Python puro sobre números es lento, y cómo el broadcasting de NumPy mueve el bucle al código compilado.

## El problema

Las lecciones posteriores a esta fase usan Python puro para las matemáticas y los modelos. De los 541 archivos Python de las lecciones, 276 importan `dataclasses`. Además, 187 archivos llaman a `random.seed` o crean un generador `random.Random`. Si esos idioms son nuevos para ti, lees sintaxis cuando lo que quieres es leer las matemáticas.

Python también tiene comportamientos que producen resultados incorrectos sin ningún mensaje de error. Dos nombres pueden referirse a la misma lista, de modo que un cambio a través de uno también cambia el otro. Un argumento predeterminado conserva su valor de una llamada a la siguiente. Un generador queda vacío tras una pasada, así que una segunda época de entrenamiento no recibe datos y la pérdida no cambia.

El último problema es la velocidad. En nuestro portátil de pruebas, un bucle en Python puro sobre un millón de floats tardó unos 30 milisegundos. NumPy calculó el mismo producto escalar en menos de un milisegundo. Necesitas conocer la razón, para poder elegir entre un bucle claro y una operación de array.

## El concepto

### Lo que usa el código del curso

Analizamos los 541 archivos Python de `phases/*/*/code/` con el módulo `ast`. La tabla cuenta los archivos que usan cada construcción al menos una vez. Los recuentos corresponden al día en que escribimos esta lección y cambian a medida que se añaden lecciones.

| Construcción | Archivos | Proporción |
|-----------|-------|-------|
| Definiciones de funciones | 541 | 100% |
| `if __name__ == "__main__":` | 529 | 98% |
| f-strings | 517 | 96% |
| Desempaquetado de tuplas | 448 | 83% |
| Clases | 379 | 70% |
| Comprensiones de listas | 375 | 69% |
| Anotaciones de tipo en funciones | 342 | 63% |
| Expresiones generadoras | 326 | 60% |
| Rebanadas | 314 | 58% |
| `lambda` | 175 | 32% |
| `try` y `except` | 120 | 22% |
| Instrucciones `with` | 96 | 18% |
| Comprensiones de diccionarios | 93 | 17% |
| Funciones generadoras con `yield` | 14 | 3% |

Las importaciones muestran qué módulos estándar son importantes. De los 541 archivos, 340 comienzan con `from __future__ import annotations` y 276 importan `dataclasses`. Los módulos `math`, `random` y `json` aparecen en 187, 175 y 126 archivos. El módulo `collections` aparece en 70 archivos, y `itertools` aparece en solo 4.

Ninguna lección llama a `map()` ni a `filter()`. Las comprensiones hacen ese trabajo. Las llamadas a `sorted`, `min`, `max` o `.sort` con una función `key=` aparecen en más de 140 archivos. Esta lección dedica más tiempo a los idioms que están al principio de estas listas.

### Los nombres se refieren a objetos

En Python, una variable es un nombre que se refiere a un objeto. La asignación vincula un nombre a un objeto. No copia el objeto. Cuando dos nombres se refieren a la misma lista, un cambio a través de cualquiera de ellos es visible a través de ambos. Los números, las strings y las tuplas no pueden cambiar, así que esta regla no les causa problemas. Las listas, los dicts y los sets pueden cambiar, así que haz una copia cuando necesites una versión independiente.

### Una lista guarda punteros, un array guarda números

Una lista de Python no guarda números directamente. Guarda punteros, y cada puntero se refiere a un objeto Python completo. En una compilación de CPython de 64 bits, cada puntero ocupa 8 bytes y cada objeto `float` ocupa 24 bytes. Un array `float64` de NumPy guarda los valores crudos de 8 bytes uno al lado del otro en un solo bloque de memoria.

```mermaid
graph LR
    subgraph PY["Lista de Python de 3 floats"]
        L["objeto lista<br/>3 punteros, 8 bytes cada uno"] --> F1["objeto float<br/>24 bytes"]
        L --> F2["objeto float<br/>24 bytes"]
        L --> F3["objeto float<br/>24 bytes"]
    end
    subgraph NP["Array float64 de NumPy con 3 valores"]
        A["un solo bloque de datos<br/>3 valores, 8 bytes cada uno"]
    end
```

Un bucle sobre una lista hace mucho trabajo por cada elemento. El intérprete ejecuta una instrucción de bytecode a la vez. Por cada elemento sigue un puntero y comprueba el tipo de cada operando. Después llama al código de multiplicación de floats y crea un objeto float de Python para guardar el resultado.

NumPy hace la misma aritmética en un bucle de código compilado sobre los valores crudos. Comprueba el tipo de dato una vez para todo el array y no crea ningún objeto Python por elemento. El código vectorizado describe una operación sobre un array completo, como `(x - mean) / std`, y una biblioteca ejecuta el bucle. Las funciones vectoriales de esta lección siguen esa regla. Cada una hace una operación de array, de modo que luego puedes reemplazarla con una sola llamada a NumPy.

### Una lista guarda todos los elementos, un generador guarda uno

Una comprensión de listas construye todos los elementos antes de que se ejecute la siguiente línea. Un generador construye un elemento cada vez que quien llama pide el siguiente. La memoria de una lista crece con el número de elementos. La memoria de un generador se mantiene aproximadamente igual para cualquier número de elementos.

Un generador solo puede ejecutarse una vez. Después del último elemento, lanza `StopIteration` en cada petición, así que un segundo bucle `for` sobre él no obtiene elementos. El código de entrenamiento lee el dataset una vez por época, así que debe crear un nuevo generador para cada época.

Las funciones generadoras son poco frecuentes en el código de las lecciones. Los cargadores de datos que usan las lecciones de deep learning son iterables de lotes, así que la idea está en cada bucle de entrenamiento. La figura muestra ambos enfoques sobre las mismas ocho filas.

```figure
s0-list-vs-generator
```

## Los idioms que necesitas

Cada bloque de esta sección se ejecuta por sí solo. Guárdalo en un archivo y ejecútalo con `python3`. Los bloques necesitan Python 3.11 o más reciente, la versión que instalamos en la lección del entorno de desarrollo.

### 1. Valores, colecciones y desempaquetado

Python tiene cuatro colecciones integradas. Aprende cuándo usar cada una.

| Tipo | Ejemplo | Ordenado | Puede cambiar | Uso típico en el curso |
|------|---------|------------|---------------------------|---------------------------|
| `list` | `[0.5, 1.2]` | Sí | Sí | Muestras, pérdidas, pesos |
| `tuple` | `(32, 784)` | Sí | No | Formas, registros fijos, claves de dict |
| `dict` | `{"lr": 0.01}` | Orden de inserción | Sí | Configs, vocabularios, filas de JSON |
| `set` | `{"cat", "dog"}` | No | Sí | Tokens únicos, comprobaciones de solapamiento |

Este bloque muestra que la asignación no copia una lista.

```python
weights = [0.5, -1.2, 3.0]
alias = weights
alias[0] = 99.0
print(weights)

independent = list(weights)
independent[1] = 0.0
print(weights, independent)

grid = [[0] * 3] * 2
grid[0][0] = 1
print(grid)

grid = [[0] * 3 for _ in range(2)]
grid[0][0] = 1
print(grid)
```

```text
[99.0, -1.2, 3.0]
[99.0, -1.2, 3.0] [99.0, 0.0, 3.0]
[[1, 0, 0], [1, 0, 0]]
[[1, 0, 0], [0, 0, 0]]
```

La expresión `[[0] * 3] * 2` crea una lista externa con dos referencias a una misma lista interna. La comprensión crea una nueva lista interna para cada fila. La fase de matemáticas construye matrices a partir de listas, así que usa la forma de comprensión.

El desempaquetado asigna los elementos de una secuencia a varios nombres en una sola línea. Un nombre con asterisco recoge los elementos restantes. Una f-string coloca el valor de una expresión dentro de una string, con un formato opcional después de dos puntos.

```python
shape = (32, 784)
batch_size, n_features = shape
first, *middle, last = [1, 2, 3, 4, 5]
x, y = 1.0, 3.0
x, y = y, x

config = {"lr": 0.01, "epochs": 5}
config["seed"] = 7
tokens = ["the", "cat", "sat", "on", "the", "mat"]
vocab = set(tokens)

print(batch_size, n_features, first, middle, last, x, y)
print(config.get("momentum", 0.9), "cat" in vocab, len(vocab))
print(f"lr={config['lr']:.0e} loss={0.123456:.3f} n={60_000:,} {batch_size=}")
```

```text
32 784 1 [2, 3, 4] 5 3.0 1.0
0.9 True 5
lr=1e-02 loss=0.123 n=60,000 batch_size=32
```

`dict.get` devuelve un valor predeterminado cuando la clave no existe. La prueba `in` sobre un set tarda aproximadamente el mismo tiempo para cualquier tamaño de set. La forma `{batch_size=}` imprime el nombre y el valor, lo que ayuda cuando depuras.

Una rebanada `a[start:stop:step]` incluye `start` y excluye `stop`. Los índices negativos cuentan desde el final. Una rebanada de una lista es una lista nueva, así que una rebanada de una lista grande copia todos sus punteros.

```python
tokens = ["<s>", "the", "cat", "sat", "on", "the", "mat", "</s>"]
print(tokens[1:-1])
print(tokens[:3], tokens[-3:])
print(tokens[::2])
print(tokens[::-1][:2])
windows = [tokens[i:i + 3] for i in range(len(tokens) - 2)]
print(len(windows), windows[0])
```

```text
['the', 'cat', 'sat', 'on', 'the', 'mat']
['<s>', 'the', 'cat'] ['the', 'mat', '</s>']
['<s>', 'cat', 'on', 'mat']
['</s>', 'mat']
6 ['<s>', 'the', 'cat']
```

### 2. Comprensiones

Una comprensión construye una lista, un dict o un set a partir de un iterable en una sola expresión. Se lee como las matemáticas que describe.

```python
scores = [0.91, 0.42, 0.77, 0.15, 0.66]
labels = [1 if s >= 0.5 else 0 for s in scores]
high = [s for s in scores if s > 0.6]
squares = {i: i * i for i in range(4)}
lengths = {len(word) for word in ["a", "bb", "cc", "ddd"]}
sum_sq = sum(s * s for s in scores)

matrix = [[1, 2, 3], [4, 5, 6]]
transposed = [list(column) for column in zip(*matrix)]
flat = [v for row in matrix for v in row]

print(labels, high, squares, lengths, round(sum_sq, 4))
print(transposed, flat)
```

```text
[1, 0, 1, 0, 1] [0.91, 0.77, 0.66] {0: 0, 1: 1, 2: 4, 3: 9} {1, 2, 3} 2.0555
[[1, 4], [2, 5], [3, 6]] [1, 2, 3, 4, 5, 6]
```

Una `if` final conserva solo algunos elementos. La expresión antes de `for` puede ser una expresión condicional, `a if condition else b`. Dos cláusulas `for` se ejecutan en el mismo orden que dos bucles anidados.

Los paréntesis crean una expresión generadora. En `sum(s * s for s in scores)`, `sum` lee un cuadrado cada vez y Python no construye ninguna lista. En `zip(*matrix)`, el asterisco pasa cada fila como un argumento separado, y `zip` empareja los elementos en cada posición.

### 3. Funciones, argumentos y clausuras

Un valor predeterminado hace que un argumento sea opcional. Un argumento por palabra clave nombra el parámetro en la llamada. Un `*` solo en la lista de parámetros hace que los siguientes parámetros sean solo de palabra clave.

```python
def clip(value, low=0.0, high=1.0):
    return max(low, min(high, value))


def train(data, *, lr=0.01, epochs=3):
    return f"{len(data)} samples, lr={lr}, epochs={epochs}"


def make_scaler(factor):
    def scale(values):
        return [v * factor for v in values]
    return scale


print(clip(1.7), clip(-3.0, low=-1.0), clip(0.4, high=0.3))
print(train([1, 2, 3], lr=0.1))
to_percent = make_scaler(100)
print(to_percent([0.25, 0.5]))
```

```text
1.0 -1.0 0.3
3 samples, lr=0.1, epochs=3
[25.0, 50.0]
```

Con argumentos solo de palabra clave, una llamada como `train(data, 0.1, 3)` lanza `TypeError`. Quien llama debe escribir `lr=0.1`, de modo que dos números no pueden cambiar de lugar por accidente.

La función interna `scale` usa `factor` de la función que la creó. Python conserva `factor` mientras exista `scale`. Una función que conserva variables de su función creadora es una clausura. El estandarizador de Constrúyelo usa una clausura para conservar las estadísticas de entrenamiento.

Un `lambda` es una función de una sola expresión sin nombre. El código del curso la usa principalmente como función `key=`, como muestra la parte 8.

Python evalúa un valor predeterminado una vez, cuando ejecuta la instrucción `def`. Cada llamada que usa el valor predeterminado obtiene el mismo objeto.

```python
def add_bad(item, bucket=[]):
    bucket.append(item)
    return bucket


def add_good(item, bucket=None):
    if bucket is None:
        bucket = []
    bucket.append(item)
    return bucket


add_bad("a")
print(add_bad("b"))
add_good("a")
print(add_good("b"))
```

```text
['a', 'b']
['b']
```

Usa `None` como valor predeterminado para una lista, un dict o un set. Crea el nuevo objeto dentro de la función.

### 4. Clases y dataclasses

El decorador `@dataclass` escribe `__init__`, `__repr__` y `__eq__` a partir de los campos anotados. Con `frozen=True`, el objeto no puede cambiar después de su creación, y puedes usarlo como clave de dict o ponerlo en un set.

```python
from dataclasses import dataclass, field


@dataclass(frozen=True)
class Example:
    features: tuple[float, ...]
    label: int


@dataclass
class TrainConfig:
    lr: float = 0.01
    epochs: int = 5
    hidden: list[int] = field(default_factory=lambda: [64, 32])

    def describe(self):
        return f"lr={self.lr} epochs={self.epochs} hidden={self.hidden}"


ex = Example((1.5, 2.0), 1)
print(ex)
print(ex == Example((1.5, 2.0), 1), len({ex, Example((1.5, 2.0), 1)}))
print(TrainConfig(epochs=10).describe())
try:
    ex.label = 0
except AttributeError as err:
    print(type(err).__name__)
```

```text
Example(features=(1.5, 2.0), label=1)
True 1
lr=0.01 epochs=10 hidden=[64, 32]
FrozenInstanceError
```

`field(default_factory=...)` da a cada instancia una lista nueva. Resuelve el problema del valor predeterminado compartido de la parte 3 dentro de un dataclass.

Los métodos especiales conectan una clase con la sintaxis de Python. `len(ds)` llama a `__len__`, y `ds[2]` llama a `__getitem__`.

```python
class SquaresDataset:
    def __init__(self, n):
        self.n = n

    def __len__(self):
        return self.n

    def __getitem__(self, index):
        if not 0 <= index < self.n:
            raise IndexError(index)
        return index, index * index


ds = SquaresDataset(4)
print(len(ds), ds[2])
print(list(ds))
```

```text
4 (2, 4)
[(0, 0), (1, 1), (2, 4), (3, 9)]
```

El bucle `for` dentro de `list(ds)` funciona sin un método `__iter__`. Python llama a `__getitem__` con 0, 1, 2, y así sucesivamente hasta que obtiene `IndexError`. Los datasets de estilo map de PyTorch usan los mismos dos métodos, `__len__` y `__getitem__`.

### 5. Iteradores y generadores

Un iterable es cualquier objeto que un bucle `for` acepta. `iter()` obtiene un iterador a partir de él, y `next()` pide al iterador un elemento. Cuando el iterador no tiene más elementos, lanza `StopIteration`. Un bucle `for` llama a `next()` por ti y se detiene en `StopIteration`.

```python
numbers = [10, 20, 30]
it = iter(numbers)
print(next(it), next(it), next(it))
try:
    next(it)
except StopIteration:
    print("no more items")


def countdown(n):
    while n > 0:
        yield n
        n -= 1


gen = countdown(3)
print(type(gen).__name__)
print(list(gen))
print(list(gen))
```

```text
10 20 30
no more items
generator
[3, 2, 1]
[]
```

Una función con `yield` en su cuerpo es una función generadora. Una llamada a ella no ejecuta nada de su código y devuelve un objeto generador. Cada `next()` ejecuta el cuerpo hasta el siguiente `yield` y se pausa ahí. El segundo `list(gen)` está vacío porque el primero agotó el generador.

Un generador puede leer un archivo una línea a la vez.

```python
import os
import tempfile


def read_rows(path):
    with open(path, encoding="utf-8") as fh:
        header = fh.readline().rstrip("\n").split(",")
        for line in fh:
            yield dict(zip(header, line.rstrip("\n").split(",")))


with tempfile.TemporaryDirectory() as tmp:
    path = os.path.join(tmp, "rows.csv")
    with open(path, "w", encoding="utf-8") as fh:
        fh.write("x,label\n")
        fh.writelines(f"{i * 0.5},{i % 2}\n" for i in range(5))
    rows = read_rows(path)
    print(next(rows))
    print(sum(1 for _ in rows))
```

```text
{'x': '0.0', 'label': '0'}
4
```

`read_rows` mantiene una línea del archivo en memoria cada vez. Es el `read_rows` de la figura. Divide por comas para mantener el ejemplo corto. Los archivos CSV reales pueden contener comas dentro de campos entre comillas, así que Constrúyelo usa el módulo `csv`.

```python
import sys

as_list = [i * i for i in range(1_000_000)]
as_generator = (i * i for i in range(1_000_000))
print(sys.getsizeof(as_list), sys.getsizeof(as_generator))
print(sum(as_list) == sum(as_generator))
```

En CPython de 64 bits, la lista reporta unos 8 MB y el generador unos 200 bytes. `sys.getsizeof` cuenta solo los punteros de la lista, y los objetos enteros usan más memoria. Constrúyelo mide el pico real con `tracemalloc`, que usamos en la lección de depuración y profiling.

### 6. Gestores de contexto y excepciones

Una instrucción `with` ejecuta el código de configuración, luego su cuerpo y después el código de limpieza. La limpieza se ejecuta incluso cuando el cuerpo lanza una excepción. El objeto de archivo de `open()` es un gestor de contexto que cierra el archivo.

En la lección de depuración y profiling escribimos una clase `Timer` con `__enter__` y `__exit__`. El decorador `contextlib.contextmanager` crea el mismo tipo de objeto a partir de un generador. El código antes de `yield` es la configuración, y el bloque `finally` es la limpieza.

```python
import time
from contextlib import contextmanager


@contextmanager
def timer(label):
    start = time.perf_counter()
    try:
        yield
    finally:
        print(f"{label}: {(time.perf_counter() - start) * 1000:.1f} ms")


def parse_label(text):
    try:
        return int(text)
    except ValueError:
        raise ValueError(f"label must be an integer, got {text!r}") from None


with timer("sum of squares"):
    total = sum(i * i for i in range(200_000))

print(parse_label("3"))
try:
    parse_label("cat")
except ValueError as err:
    print("rejected:", err)
```

```text
sum of squares: 9.4 ms
3
rejected: label must be an integer, got 'cat'
```

El tiempo en tu máquina será diferente. Nombra la excepción exacta que esperas en la cláusula `except`, como `ValueError` o `KeyError`. Una cláusula `except:` sin tipo de excepción también captura `KeyboardInterrupt`, así que Ctrl+C puede no lograr detener un bucle que la contenga. Lanza una excepción con un mensaje claro cuando la entrada sea incorrecta. Añade `from None` cuando tu mensaje reemplace el traceback original.

### 7. Anotaciones de tipo, módulos y el guard principal

Las anotaciones de tipo le dicen a quien lee qué recibe y qué devuelve una función. Python no las comprueba cuando el código se ejecuta. Un comprobador de tipos, como mypy, las lee antes de que el código se ejecute.

```python
from __future__ import annotations

from collections.abc import Iterable, Sequence


def mean(values: Sequence[float]) -> float:
    if not values:
        raise ValueError("mean() needs at least one value")
    return sum(values) / len(values)


def count_tokens(docs: Iterable[str]) -> int:
    return sum(len(doc.split()) for doc in docs)


def main() -> None:
    print(mean([1.0, 2.0, 4.0]))
    print(count_tokens(["the cat sat", "on the mat"]))
    print(mean.__annotations__)


if __name__ == "__main__":
    main()
```

```text
2.3333333333333335
6
{'values': 'Sequence[float]', 'return': 'float'}
```

Con `from __future__ import annotations`, Python guarda cada anotación como una string, como muestra la última línea. `Sequence` significa cualquier objeto con `len()` e índices, como una lista o una tupla. `Iterable` significa cualquier objeto que un bucle `for` acepta. Muchos archivos del curso importan los mismos nombres desde `typing`, que también funciona.

Todo archivo `.py` es un módulo. Cuando ejecutas un archivo con `python3 file.py`, Python establece su `__name__` en `"__main__"`. Cuando otro archivo lo importa, `__name__` es el nombre del módulo. El guard llama a `main()` solo en el primer caso. Gracias al guard, las pruebas de `code/tests/` pueden importar `main.py` sin que se inicie la demo.

### 8. Archivos, JSON, CSV y ordenamiento

`pathlib.Path` une rutas con `/` y puede leer o escribir un archivo completo en una sola llamada. Indica siempre `encoding="utf-8"`, porque la codificación predeterminada depende del sistema operativo.

```python
import csv
import json
import tempfile
from pathlib import Path

rows = [
    {"text": "great movie", "label": 1, "score": 0.93},
    {"text": "boring plot", "label": 0, "score": 0.12},
    {"text": "fine acting", "label": 1, "score": 0.58},
]

with tempfile.TemporaryDirectory() as tmp:
    json_path = Path(tmp) / "reviews.json"
    json_path.write_text(json.dumps(rows, indent=2), encoding="utf-8")
    from_json = json.loads(json_path.read_text(encoding="utf-8"))

    csv_path = Path(tmp) / "reviews.csv"
    with csv_path.open("w", newline="", encoding="utf-8") as fh:
        writer = csv.DictWriter(fh, fieldnames=["text", "label", "score"])
        writer.writeheader()
        writer.writerows(rows)
    with csv_path.open(newline="", encoding="utf-8") as fh:
        from_csv = list(csv.DictReader(fh))

print(from_json == rows)
print(from_csv[0])

by_score = sorted(rows, key=lambda r: r["score"], reverse=True)
print([r["text"] for r in by_score])
print(max(rows, key=lambda r: r["score"])["text"])
print([r["text"] for r in sorted(rows, key=lambda r: (-r["label"], r["text"]))])
```

```text
True
{'text': 'great movie', 'label': '1', 'score': '0.93'}
['great movie', 'fine acting', 'boring plot']
great movie
['fine acting', 'great movie', 'boring plot']
```

JSON conserva los números como números. CSV devuelve cada campo como una string, así que debes convertir cada campo. Abre los archivos CSV con `newline=""`, como indica la documentación de `csv`.

Una función `key=` devuelve el valor que Python compara para cada elemento. `sorted`, `min` y `max` aceptan las tres una. Una clave de tupla ordena por el primer valor y usa el segundo valor solo en caso de empate. El signo menos pone la etiqueta mayor primero. El ordenamiento de Python es estable, así que los elementos con claves iguales conservan su orden original.

### 9. Contar, agrupar y herramientas de iteradores

Estos dos módulos contienen las estructuras de datos y las herramientas de iteradores que las listas y los dicts simples no te dan.

```python
from collections import Counter, defaultdict, deque
from itertools import chain, islice, product

labels = ["cat", "dog", "cat", "bird", "cat", "dog"]
counts = Counter(labels)
print(counts.most_common(2))

positions = defaultdict(list)
for i, label in enumerate(labels):
    positions[label].append(i)
print(dict(positions))

recent = deque(maxlen=3)
for loss in [2.0, 1.5, 1.2, 1.1, 0.9]:
    recent.append(loss)
print(list(recent), round(sum(recent) / len(recent), 3))

print(list(product([0.1, 0.01], [16, 32])))
print(list(chain([1, 2], [3], [4, 5])))
print(list(islice(range(100), 5, 10)))
```

```text
[('cat', 3), ('dog', 2)]
{'cat': [0, 2, 4], 'dog': [1, 5], 'bird': [3]}
[1.2, 1.1, 0.9] 1.067
[(0.1, 16), (0.1, 32), (0.01, 16), (0.01, 32)]
[1, 2, 3, 4, 5]
[5, 6, 7, 8, 9]
```

`Counter` cuenta elementos hashables, como etiquetas o tokens. `defaultdict(list)` crea una lista vacía la primera vez que usas una clave nueva, así que un bucle de agrupación no necesita comprobar la clave. `deque(maxlen=3)` elimina el elemento más antiguo cuando añades el cuarto, lo que da una ventana móvil sobre las pérdidas recientes. `enumerate` entrega cada elemento junto con su índice.

`product` da todas las combinaciones de sus entradas, que es una rejilla de hiperparámetros. `chain` une iterables de extremo a extremo. `islice` toma una porción de cualquier iterador, incluido un generador. El generador de mini-lotes de Constrúyelo usa `islice`.

### 10. Por qué los bucles sobre números son lentos

El módulo `dis` imprime las instrucciones de bytecode que el intérprete ejecuta para una función.

```python
import dis


def dot(a, b):
    total = 0.0
    for x, y in zip(a, b):
        total += x * y
    return total


dis.dis(dot)
```

Las instrucciones desde `FOR_ITER` hasta el salto de vuelta a él se ejecutan una vez por cada elemento. Son unas diez instrucciones por cada multiplicación y suma. Los nombres exactos de las instrucciones cambian entre versiones de Python.

Un bucle se vuelve más rápido cuando menos de sus pasos se ejecutan como bytecode. Las funciones integradas como `sum`, `map` y `zip` están escritas en C. Constrúyelo mide este efecto en Python puro, y Úsalo mueve el bucle completo a NumPy.

## Constrúyelo

Ahora construye las piezas que las lecciones posteriores necesitan. La versión completa es `code/main.py`, y `code/tests/test_main.py` la pone a prueba. Cada bloque de abajo se ejecuta por sí solo.

### Paso 1: Un tipo de registro y un cargador de datasets

El cargador lee un archivo CSV o un archivo JSON a una misma forma: una tupla de características float y una etiqueta entera.

```python
import csv
import json
import tempfile
from dataclasses import dataclass
from pathlib import Path


@dataclass(frozen=True)
class Record:
    features: tuple[float, ...]
    label: int


def row_to_record(row, names, label_field="label"):
    if label_field not in row:
        raise ValueError(f"row has no {label_field!r} field: {row}")
    if set(row) != {*names, label_field}:
        raise ValueError(f"row fields {list(row)} do not match {[*names, label_field]}")
    return Record(tuple(float(row[name]) for name in names), int(row[label_field]))


def load_records(path, label_field="label"):
    path = Path(path)
    if path.suffix == ".json":
        rows = json.loads(path.read_text(encoding="utf-8"))
    elif path.suffix == ".csv":
        with path.open(newline="", encoding="utf-8") as fh:
            rows = list(csv.DictReader(fh))
    else:
        raise ValueError(f"unsupported file type: {path.suffix!r}")
    if not rows:
        return []
    names = [key for key in rows[0] if key != label_field]
    return [row_to_record(row, names, label_field) for row in rows]


with tempfile.TemporaryDirectory() as tmp:
    csv_path = Path(tmp) / "data.csv"
    csv_path.write_text("x1,x2,label\n1.5,60,1\n1.8,82.5,0\n", encoding="utf-8")
    json_path = Path(tmp) / "data.json"
    json_path.write_text('[{"x1": 1.5, "x2": 60, "label": 1}]', encoding="utf-8")
    print(load_records(csv_path))
    print(load_records(json_path))
```

```text
[Record(features=(1.5, 60.0), label=1), Record(features=(1.8, 82.5), label=0)]
[Record(features=(1.5, 60.0), label=1)]
```

La primera fila fija los nombres de las características y su orden. `DictReader` y `json.loads` conservan las claves en el orden del archivo, y un dict conserva el orden en que se añadieron las claves. El estándar JSON no define un orden para las claves de un objeto, así que `row_to_record` lee cada fila por nombre, en el orden de la primera fila. Una etiqueta faltante, una característica faltante o extra, o un tipo de archivo desconocido lanza `ValueError` con un mensaje, así que un archivo defectuoso detiene la ejecución al principio. `main.py` también tiene `save_records`, que escribe los mismos dos formatos.

### Paso 2: Una división de entrenamiento y prueba con semilla

```python
import random


def train_test_split(items, test_fraction=0.2, seed=0):
    if not 0.0 < test_fraction < 1.0:
        raise ValueError(f"test_fraction must be between 0 and 1, got {test_fraction}")
    if len(items) < 2:
        raise ValueError(f"need at least 2 items to split, got {len(items)}")
    order = list(range(len(items)))
    random.Random(seed).shuffle(order)
    n_test = min(max(1, round(len(items) * test_fraction)), len(items) - 1)
    test = [items[i] for i in order[:n_test]]
    train = [items[i] for i in order[n_test:]]
    return train, test


items = list(range(10))
print(train_test_split(items, seed=1))
print(train_test_split(items, seed=1) == train_test_split(items, seed=1))
print(train_test_split(items, seed=2)[1])
print(items)
```

```text
([9, 7, 5, 3, 0, 4, 1, 2], [6, 8])
True
[5, 9]
[0, 1, 2, 3, 4, 5, 6, 7, 8, 9]
```

`random.Random(seed)` crea un generador de números aleatorios privado. `random.seed(seed)` restablece el único generador global que comparten todos los módulos, así que una llamada en otra biblioteca puede cambiar tu secuencia. En el curso, 100 archivos de lecciones llaman a `random.seed` y 96 crean `random.Random`. Usa el generador privado en el código nuevo.

La función baraja una lista de índices, así que la lista de entrada queda sin cambios. La misma semilla siempre da la misma división. Cada lado conserva al menos un elemento, así que una lista con menos de 2 elementos lanza `ValueError`. Divide los datos antes de cualquier paso que aprenda de ellos, como la estandarización. En la lección de depuración y profiling vimos que el solapamiento entre datos de entrenamiento y de prueba da puntuaciones de prueba demasiado altas.

### Paso 3: Un generador de mini-lotes

```python
from itertools import islice


def batches(items, batch_size, drop_last=False):
    if batch_size < 1:
        raise ValueError(f"batch_size must be at least 1, got {batch_size}")
    return _batch_iter(iter(items), batch_size, drop_last)


def _batch_iter(iterator, batch_size, drop_last):
    while True:
        batch = list(islice(iterator, batch_size))
        if not batch or (drop_last and len(batch) < batch_size):
            return
        yield batch


print(list(batches(range(10), 4)))
print(list(batches(range(10), 4, drop_last=True)))
squares = (i * i for i in range(7))
print([len(b) for b in batches(squares, 3)])

for epoch in range(2):
    sizes = [len(b) for b in batches(range(10), 4)]
    print(f"epoch {epoch}: {sizes}")
```

```text
[[0, 1, 2, 3], [4, 5, 6, 7], [8, 9]]
[[0, 1, 2, 3], [4, 5, 6, 7]]
[3, 3, 1]
epoch 0: [4, 4, 2]
epoch 1: [4, 4, 2]
```

`islice` toma hasta `batch_size` elementos del iterador. `batches` solo necesita `iter()`, así que acepta listas, archivos y otros generadores. El último lote es más pequeño cuando la longitud no es múltiplo del tamaño de lote. `drop_last=True` elimina ese lote, para un modelo que necesita una forma de lote fija.

El trabajo está en dos funciones porque una función generadora no ejecuta código hasta el primer `next()`. Con la comprobación dentro del generador, `batches(data, 0)` devolvería sin error. El error llegaría después, desde dentro del bucle de entrenamiento. La función externa es una función normal, así que comprueba el argumento de inmediato. El bucle de épocas llama a `batches()` de nuevo en cada época, porque un generador entrega sus elementos solo una vez.

### Paso 4: Matemáticas vectoriales y un estandarizador

```python
import math


def dot(a, b):
    return sum(x * y for x, y in zip(a, b, strict=True))


def mean(values):
    if not values:
        raise ValueError("mean() needs at least one value")
    return sum(values) / len(values)


def std(values):
    mu = mean(values)
    return math.sqrt(sum((v - mu) ** 2 for v in values) / len(values))


def make_standardizer(rows):
    columns = list(zip(*rows))
    means = [mean(c) for c in columns]
    scales = [s if s > 0 else 1.0 for s in (std(c) for c in columns)]

    def standardize(row):
        return [(v - m) / s for v, m, s in zip(row, means, scales, strict=True)]

    return standardize


print(dot([1.0, 2.0, 3.0], [4.0, 5.0, 6.0]))
values = [2.0, 4.0, 4.0, 4.0, 5.0, 5.0, 7.0, 9.0]
print(mean(values), std(values))

train_rows = [(1.0, 100.0), (2.0, 300.0), (3.0, 500.0)]
standardize = make_standardizer(train_rows)
print([[round(v, 3) for v in standardize(r)] for r in train_rows])
print([round(v, 3) for v in standardize((4.0, 700.0))])
```

```text
32.0
5.0 2.0
[[-1.225, -1.225], [0.0, 0.0], [1.225, 1.225]]
[2.449, 2.449]
```

Con `strict=True`, `zip` lanza `ValueError` cuando los dos vectores tienen longitudes distintas. Sin él, `zip` se detiene al final de la entrada más corta y devuelve una respuesta incorrecta sin error. El argumento `strict` necesita Python 3.10 o más reciente.

`std` divide por `n`, así que da la desviación estándar poblacional, como hace `statistics.pstdev`. Divide por `n - 1` cuando estimes la dispersión de una población mayor a partir de una muestra.

`make_standardizer` es una clausura. Calcula las medias y las desviaciones estándar de las filas de entrenamiento una sola vez, y `standardize` las conserva. Aplicas la misma función a las filas de prueba, así que los datos de prueba no tienen efecto sobre las estadísticas. Una columna constante tiene una desviación estándar de 0, así que el estandarizador usa una escala de 1 para ella.

### Paso 5: Una ejecución completa

`code/main.py` conecta las piezas. Genera 400 registros a partir de dos clústeres, los guarda como CSV y JSON, y vuelve a cargar ambos archivos. Después divide los registros, ajusta el estandarizador con la división de entrenamiento y calcula los centroides de las clases a partir de lotes de 48.

Un clasificador del centroide más cercano guarda el vector medio de características de cada clase. Predice la clase cuya media está más cerca de la entrada. `fit_centroids` suma las filas un lote cada vez, así que nunca necesita todo el conjunto de entrenamiento en memoria. `predict` usa `min()` con una función `key=` para encontrar el centroide más cercano.

```bash
python3 phases/00-setup-and-tooling/13-python-for-ai-engineering/code/main.py
npx tsx phases/00-setup-and-tooling/13-python-for-ai-engineering/code/main.ts
```

```text
Python for AI engineering: a standard-library toolkit
data     400 records, CSV and JSON load back unchanged: True
split    320 train, 80 test, records in both: 0
batches  size 48: [48, 48, 48, 48, 48, 48, 32]
scale    train feature means after standardizing: [0.0, 0.0]
model    nearest-centroid test accuracy: raw 0.86, standardized 0.89
speed    dot product of 200,000 floats, best of 5:
           index loop         6.60 ms
           zip generator      5.93 ms
           map + mul          2.89 ms
memory   peak bytes to sum 100,000 squares:
           list              4,000,616
           generator               472
```

Las dos características tienen escalas muy distintas. La segunda característica tiene diez veces la dispersión de la primera, así que controla las distancias en bruto, y la exactitud en bruto es menor. Tus números de velocidad y memoria diferirán de estos números.

### Paso 6: Medición de velocidad y memoria

```python
import operator
import random
import time
import tracemalloc


def dot_index_loop(a, b):
    total = 0.0
    for i in range(len(a)):
        total += a[i] * b[i]
    return total


def dot_zip(a, b):
    return sum(x * y for x, y in zip(a, b, strict=True))


def dot_map(a, b):
    return sum(map(operator.mul, a, b))


def best_time(fn, *args, repeat=5):
    times = []
    for _ in range(repeat):
        start = time.perf_counter()
        fn(*args)
        times.append(time.perf_counter() - start)
    return min(times)


def peak_bytes(fn):
    tracemalloc.start()
    try:
        fn()
        return tracemalloc.get_traced_memory()[1]
    finally:
        tracemalloc.stop()


rng = random.Random(0)
a = [rng.random() for _ in range(1_000_000)]
b = [rng.random() for _ in range(1_000_000)]
for fn in (dot_index_loop, dot_zip, dot_map):
    print(f"{fn.__name__:15} {best_time(fn, a, b) * 1000:7.2f} ms")

print(peak_bytes(lambda: sum([i * i for i in range(100_000)])))
print(peak_bytes(lambda: sum(i * i for i in range(100_000))))
```

`best_time` reporta la más rápida de varias ejecuciones. Los otros programas de la máquina solo pueden añadir tiempo, así que el mínimo es el más cercano al coste real. La documentación del módulo `timeit` da el mismo consejo.

En nuestro portátil de pruebas con Python 3.11, el bucle de índices tardó unos 33 ms. La versión con zip tardó unos 30 ms, y la versión con `map` unos 14 ms. Las tres hacen la misma aritmética. La versión con `map` es más rápida porque `map` y `operator.mul` están escritas en C, así que se ejecutan menos instrucciones de bytecode por elemento. Los números de memoria repiten la figura: unos 4 MB para la lista y menos de 1 KB para el generador.

## Úsalo

### Las versiones de la biblioteca estándar

La biblioteca estándar tiene una versión probada de la mayoría de las piezas que construiste.

| Lo que construiste | Biblioteca estándar | Nota |
|-----------|------------------|------|
| `mean`, `std` | `statistics.fmean`, `statistics.pstdev` | Las pruebas comparan contra estas |
| `dot` | `math.sumprod` | Python 3.12 o más reciente |
| `batches` | `itertools.batched` | Python 3.12 o más reciente, devuelve tuplas |
| `best_time` | `timeit.repeat` | También desactiva el recolector de basura durante las ejecuciones |
| `peak_bytes` | `tracemalloc` | El mismo módulo, con instantáneas y estadísticas por línea |

```python
import statistics
import sys

values = [2.0, 4.0, 4.0, 4.0, 5.0, 5.0, 7.0, 9.0]
print(statistics.fmean(values), statistics.pstdev(values))

if sys.version_info >= (3, 12):
    import math
    from itertools import batched

    print(math.sumprod([1.0, 2.0, 3.0], [4.0, 5.0, 6.0]))
    print(list(batched(range(10), 4)))
```

```text
5.0 2.0
32.0
[(0, 1, 2, 3), (4, 5, 6, 7), (8, 9)]
```

El curso es compatible con Python 3.11, así que `main.py` usa implementaciones propias de `dot` y `batches`. En Python 3.11, el bloque imprime solo la primera línea.

### Las mismas matemáticas con arrays compilados

Instala NumPy en el entorno virtual de la lección de entornos de Python, por ejemplo con `uv pip install numpy`. El código y las pruebas de la lección no lo necesitan.

```python
import time

import numpy as np

n = 1_000_000
rng = np.random.default_rng(0)
a = rng.random(n)
b = rng.random(n)
a_list, b_list = a.tolist(), b.tolist()

start = time.perf_counter()
slow = sum(x * y for x, y in zip(a_list, b_list))
python_ms = (time.perf_counter() - start) * 1000

start = time.perf_counter()
fast = float(a @ b)
numpy_ms = (time.perf_counter() - start) * 1000

print(f"pure Python {python_ms:8.2f} ms")
print(f"NumPy       {numpy_ms:8.2f} ms")
print(f"difference  {abs(slow - fast):.1e}")
print(a.dtype, a.itemsize, a.nbytes)
```

En nuestro portátil de pruebas, NumPy tardó menos de 1 ms, y la versión en Python puro unos 30 ms. Los dos resultados difieren en los últimos dígitos, porque las dos versiones suman los productos en un orden diferente. La suma en coma flotante da resultados ligeramente diferentes en un orden diferente.

NumPy es más rápido por tres razones:

- El array guarda valores `float64` en crudo, de 8 bytes cada uno, en un solo bloque de memoria. Una lista de floats necesita un puntero de 8 bytes y un objeto float de 24 bytes por cada valor.
- El bucle se ejecuta en código compilado. NumPy comprueba el tipo de dato una vez para todo el array y no crea ningún objeto Python por elemento.
- Los valores que están uno al lado del otro en memoria permiten que NumPy use instrucciones SIMD, que procesan varios valores con una sola instrucción.

Para arrays muy pequeños, el coste fijo de una llamada a NumPy puede ser mayor que un bucle corto de Python. El ejercicio 4 encuentra el tamaño en el que NumPy se vuelve más rápido en tu máquina.

### Broadcasting

El broadcasting permite que NumPy combine arrays de diferentes formas sin un bucle en tu código. Este bloque hace el mismo trabajo que `make_standardizer` del paso 4.

```python
import numpy as np

X = np.array([[1.0, 100.0], [2.0, 300.0], [3.0, 500.0]])
mu = X.mean(axis=0)
sigma = X.std(axis=0)
Z = (X - mu) / sigma
print(X.shape, mu.shape, Z.shape)
print(Z.round(3))

norms = np.sqrt((X ** 2).sum(axis=1, keepdims=True))
print(norms.shape, (X / norms).shape)
```

```text
(3, 2) (2,) (3, 2)
[[-1.225 -1.225]
 [ 0.     0.   ]
 [ 1.225  1.225]]
(3, 1) (3, 2)
```

NumPy compara las dos formas desde la última dimensión hacia la primera. Dos dimensiones son compatibles cuando son iguales o cuando una de ellas es 1. Una dimensión inicial que falta cuenta como 1. Una dimensión de tamaño 1 se usa de nuevo a lo largo de la dimensión mayor, y NumPy no hace ninguna copia de los datos.

| Forma de `X` | Forma del otro array | Resultado |
|--------------|--------------------------|--------|
| `(3, 2)` | `(2,)`, medias por columnas | `(3, 2)` |
| `(3, 2)` | `(3, 1)`, normas de filas con `keepdims=True` | `(3, 2)` |
| `(3, 2)` | `(3,)`, normas de filas sin `keepdims` | `ValueError` |

La última fila es un error común. NumPy compara el 2 final con el 3, y ninguno es 1. Conserva `keepdims=True` cuando reduzcas sobre filas y luego combines el resultado con el array original.

## Ponlo en producción

Esta lección produce `outputs/prompt-python-review.md`. Es un prompt de revisión para código Python en proyectos de IA y datos. Dale un archivo o un diff. Comprueba si el código tiene los idioms y los errores silenciosos de esta lección:

- Referencias compartidas y argumentos predeterminados mutables
- Generadores que una segunda época lee después de agotarse
- Números aleatorios sin semilla, o con solo la semilla global
- Estadísticas que provienen de la división de prueba
- Bucles en Python puro sobre arrays numéricos grandes

Reporta cada hallazgo con una ubicación, el problema y una corrección.

## Ejercicios

1. Ejecuta `run_demo(seed=8)` desde `main.py`. Encuentra las líneas de salida que cambian y las que permanecen iguales. Explica por qué los tamaños de la división se mantienen iguales.
2. Escribe `median(values)` en Python puro. Compruébalo contra `statistics.median` en listas de longitud impar y de longitud par.
3. Escribe `stream_records(path)`, un generador que entrega un `Record` cada vez desde un archivo CSV. Crea un archivo de 200.000 filas. Compara la memoria pico de `stream_records` y `load_records` con `tracemalloc`.
4. Escribe `matvec(matrix, vector)` en Python puro y en NumPy. Mide ambos con `best_time` para los tamaños 4, 64 y 1024. Encuentra el tamaño en el que NumPy se vuelve más rápido en tu máquina.
5. Escribe el escaneo de construcciones de la sección El concepto. Usa `ast.parse` y `ast.walk` en cada archivo de `phases/*/*/code/*.py`. Cuenta los archivos que contienen `ast.ListComp`, `ast.Yield` y `ast.With`, y compara tus recuentos con la tabla.

### Pistas

**Ejercicio 1.** Importa `run_demo` desde `code/main.py` y llámalo con `seed=7` y con `seed=8`, y luego imprime ambos resultados con `format_report`. Los valores que provienen de datos aleatorios cambian; los tamaños de la división dependen solo de `n` y `test_fraction`, así que se mantienen iguales.

**Ejercicio 2.** Ordena primero una copia de la lista y luego toma el elemento central para longitudes impares y la media de los dos elementos centrales para longitudes pares. Compara tu resultado con `statistics.median` en listas como `[3, 1, 2]` y `[4, 1, 3, 2]`; ambas deben dar los mismos números.

**Ejercicio 3.** Lee `load_records` en `code/main.py` y conserva su paso de análisis, pero `yield` cada `Record` en lugar de añadirlo a una lista. Usa `save_records` con `make_dataset(200_000)` para crear el archivo, y luego compara `peak_bytes(lambda: load_records(path))` con `peak_bytes(lambda: sum(1 for _ in your_generator(path)))`. El generador debe consumirse dentro del callable, o `peak_bytes` mide solo su creación. Debe reportar un pico mucho menor.

**Ejercicio 4.** Usa `dot` como modelo para la versión en Python puro y llámalo una vez por cada fila, luego usa `np.array(matrix) @ np.array(vector)` para NumPy. Mide el tiempo de ambos con `best_time` e imprime una fila de tabla por cada tamaño; los dos resultados deben ser iguales antes de comparar los tiempos.

**Ejercicio 5.** Lee cada archivo con `Path.read_text`, analízalo con `ast.parse` y usa `any(isinstance(node, ast.ListComp) for node in ast.walk(tree))` para comprobar una construcción. Cuenta cada archivo una sola vez, porque la tabla de la sección El concepto cuenta archivos.

## Términos clave

| Término | Lo que dice la gente | Qué significa |
|------|----------------|----------------------|
| Iterable | "Algo sobre lo que puedes iterar" | Un objeto que acepta `iter()`, como una lista, un archivo o un generador |
| Iterador | "Un cursor" | Un objeto cuyo método `__next__` devuelve un elemento por llamada y lanza `StopIteration` al final |
| Generador | "Una lista perezosa" | Un iterador proveniente de una función `yield` o de una expresión generadora. Crea cada elemento a petición y solo se ejecuta una vez. |
| Comprensión | "Un bucle de una línea" | Una expresión que construye una lista, un dict o un set a partir de un iterable, con un filtro opcional |
| Clausura | "Una función dentro de una función" | Una función que conserva variables de la función que la creó |
| Dataclass | "Un struct" | Una clase cuyos métodos `__init__`, `__repr__` y `__eq__` escribe Python a partir de los campos anotados |
| Gestor de contexto | "Un bloque with" | Un objeto que ejecuta código de configuración al inicio de un bloque `with` y código de limpieza al final, incluso después de una excepción |
| Semilla | "El número aleatorio" | El valor inicial de un generador pseudoaleatorio. La misma semilla da la misma secuencia. |
| Código vectorizado | "Código rápido" | Código que aplica una operación a un array completo, de modo que el código compilado ejecuta el bucle |
| Broadcasting | "Emparejamiento automático de formas" | Las reglas de NumPy que combinan arrays de diferentes formas reutilizando las dimensiones de tamaño 1, sin copia |

## Lecturas adicionales

- [Tutorial de Python: estructuras de datos](https://docs.python.org/3/tutorial/datastructures.html): listas, tuplas, sets, dicts y comprensiones.
- [Tutorial de Python: clases](https://docs.python.org/3/tutorial/classes.html): ámbitos, clases, iteradores y generadores.
- [dataclasses](https://docs.python.org/3/library/dataclasses.html): todas las opciones del decorador, incluidas `frozen` y `field`.
- [collections](https://docs.python.org/3/library/collections.html): `Counter`, `defaultdict`, `deque` y los demás tipos de contenedores.
- [itertools](https://docs.python.org/3/library/itertools.html): `islice`, `chain`, `product`, `batched` y recetas que los combinan.
- [Técnicas de ordenamiento](https://docs.python.org/3/howto/sorting.html): funciones clave, ordenamientos estables y ordenamientos por varias claves.
- [timeit](https://docs.python.org/3/library/timeit.html): cómo medir pequeños fragmentos de código y por qué reportar el mínimo.
- [random](https://docs.python.org/3/library/random.html): el generador global, las instancias `random.Random` y la reproducibilidad.
- [PEP 255: Generadores simples](https://peps.python.org/pep-0255/): la propuesta que añadió `yield`, con las razones de su diseño.
- [NumPy: broadcasting](https://numpy.org/doc/stable/user/basics.broadcasting.html): las reglas completas de formas, con diagramas.
- [Harris et al., Array programming with NumPy, Nature 585, 2020](https://doi.org/10.1038/s41586-020-2649-2): el diseño del array de NumPy y las razones de su velocidad.