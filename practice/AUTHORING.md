# Escribir un problema de práctica

Un problema de práctica pide al aprendiz escribir un fragmento pequeño de código a partir de una lección: una pérdida, una regla de actualización, un paso de atención, un analizador. El aprendiz lo escribe en el navegador o en su propio ordenador. Las comprobaciones le indican qué parte está mal y por qué.

Cada problema proviene de una lección que construye el mismo código desde cero. La página del problema enlaza de vuelta a esa lección.

## Estructura de carpetas

Una carpeta contiene un problema: `practice/<id>/`. El id son palabras en minúscula unidas por guiones.

```text
practice/<id>/
  meta.json        id, title, difficulty, tags, source lesson, cheat sheet, mutants
  problem.md       the statement: task, input and output, constraints, examples
  starter.py       function signatures that raise NotImplementedError
  solution.py      the reference solution
  tests.py         the checks, in four layers
  fixtures.json    reference outputs, written by the validator from solution.py
  hints.md         2 to 5 hints, from a nudge to the key idea
  notes.md         what to know after a pass: why it works, where it goes next
  mutants/*.py     3 to 6 wrong solutions that the checks must reject
  support.py       optional: data or helper code that the learner and the checks import
```

El sitio muestra `problem.md` y el código inicial en la página. Carga las comprobaciones y las pistas cuando el aprendiz ejecuta el código. Carga `solution.py` y `notes.md` solo después de que el aprendiz supera todas las comprobaciones.

## meta.json

```json
{
  "id": "softmax-cross-entropy",
  "title": "Stable softmax and cross-entropy",
  "summary": "Batched softmax, mean cross-entropy and its gradient, without overflow for large logits.",
  "difficulty": "easy",
  "tags": ["softmax", "loss-functions", "gradients"],
  "lesson": "phases/03-deep-learning-core/05-loss-functions",
  "cheatsheet": "deep-learning-training",
  "minutes": 20,
  "entry": ["softmax", "cross_entropy", "cross_entropy_grad"],
  "collections": ["deep-learning-core"],
  "time_limit_s": 10,
  "mutants": {
    "no_max_shift": "Calls np.exp on the raw logits, so large logits overflow to infinity."
  }
}
```

| Clave | Significado |
|---|---|
| `summary` | una frase para la lista de problemas, de 160 caracteres como máximo |
| `difficulty` | `easy`, `medium` o `hard` |
| `tags` | de 1 a 6 palabras en minúscula unidas por guiones |
| `lesson` | la lección que construye este código, `phases/NN-phase/MM-lesson` |
| `cheatsheet` | el id de un archivo de `cheatsheets/` que cubre el tema, o `null` |
| `minutes` | el tiempo que necesita un aprendiz que leyó la lección, de 3 a 120 |
| `entry` | las funciones o clases que escribe el aprendiz |
| `collections` | ids de `practice/collections.json` |
| `time_limit_s` | el límite para un envío completo, de 1 a 30 segundos |
| `mutants` | una línea por cada archivo de `mutants/`: el error que tiene el archivo |
| `kind` | `implement`, `research`, `train` o `lab`. Véase la sección siguiente |

## Cuatro tipos de tarea

Los cuatro tipos usan la misma carpeta, las mismas cuatro capas de comprobaciones, los mismos mutantes y el mismo validador. Se diferencian en lo que escribe el aprendiz y en lo que miden las comprobaciones.

| Tipo | El aprendiz | Las comprobaciones |
|---|---|---|
| `implement` | escribe una función o una clase pequeña que una lección construye | comparan la salida con los ejemplos, con propiedades y con la referencia |
| `research` | escribe el método central de un artículo | prueban las ecuaciones y las propiedades que el artículo enuncia, y comparan con la referencia |
| `train` | escribe un bucle de entrenamiento para un modelo diminuto, con una semilla y un presupuesto de pasos | miden el modelo entrenado sobre un conjunto reservado que el aprendiz no ve |
| `lab` | ejecuta un experimento corto: cambia una variable, mide y devuelve las respuestas a las preguntas | comparan cada respuesta con la que da la ejecución de referencia |

### research

Elige el método en `research/methods.json`. El slug del método va en `meta.json` como `method`, y el archivo debe asociar la lección de `lesson` a ese slug. Añade el artículo:

```json
"method": "direct-preference-optimization-dpo",
"paper": {"title": "Direct Preference Optimization: Your Language Model is Secretly a Reward Model", "authors": "Rafailov et al.", "year": 2023, "url": "https://arxiv.org/abs/2305.18290"}
```

La url es la página del resumen en arXiv y nada más. La página la muestra como una cita debajo del enunciado. Escribe el enunciado con nuestras propias palabras. Da las ecuaciones que el aprendiz implementa y escribe comprobaciones para las propiedades que el artículo enuncia, por ejemplo «la pérdida es log 2 cuando la política es igual a la referencia».

### train

El aprendiz escribe `train(...)` y las comprobaciones lo llaman con un `np.random.default_rng` con semilla. Añade el presupuesto y el objetivo a `meta.json`:

```json
"budget": {"steps": 2000},
"target": {"metric": "held-out accuracy", "value": 0.95}
```

- Pon el generador de datos en `support.py`. El aprendiz y las comprobaciones lo importan con `from support import ...`. La página muestra `support.py` como código provisto.
- El aprendiz llama a `report(step, loss)` desde `practice_check` durante el entrenamiento. La página dibuja esos puntos como una curva de pérdida en vivo.
- Entrena una vez en las comprobaciones y guarda el resultado en una variable de módulo, para que cada comprobación no entrene de nuevo.
- Las comprobaciones miden el modelo sobre un conjunto reservado creado con una semilla que el enunciado no da. También comprueban que el aprendiz usó como máximo `budget.steps` pasos, que la misma semilla da el mismo resultado y que las entradas no cambian.
- La solución de referencia debe alcanzar el objetivo con margen. Los mutantes son errores de entrenamiento realistas, por ejemplo una tasa de aprendizaje con el signo equivocado, una actualización del sesgo que falta o la ausencia de mezcla, y cada uno debe no alcanzar el objetivo o fallar otra comprobación.

### lab

Un laboratorio da datos o un simulador en `support.py` y plantea de dos a cinco preguntas. El aprendiz escribe funciones pequeñas y una función `answers()` que devuelve un diccionario de números, uno por cada pregunta. Las comprobaciones comparan cada respuesta con la de la ejecución de referencia, con una tolerancia indicada, y prueban las funciones auxiliares por separado. Cada respuesta esperada debe proceder de datos reales del repositorio, por ejemplo `manuals/sglang-101/capture/gpu/summary/l4.json`, o de una ejecución de `solution.py`. Copia los datos que necesita el laboratorio en `support.py` y nombra el archivo de origen en `problem.md`.

## problem.md

No empieces con un encabezado `#`. La página usa el título de `meta.json`. Empieza con dos o tres frases que digan al aprendiz qué hace el código y dónde se usa. Después escribe estas cuatro secciones, en este orden:

- `## Tarea`: las funciones que debe escribir y las matemáticas que calculan. Usa `$...$` para las matemáticas en línea.
- `## Entrada y salida`: una tabla con el nombre, el tipo, la forma y el significado de cada argumento. Después, el tipo y la forma de cada valor devuelto.
- `## Restricciones`: tamaños, rangos de valores y las reglas, por ejemplo «no cambies los arrays de entrada».
- `## Ejemplos`: de una a tres llamadas con su salida. Copia cada salida de una ejecución de `solution.py`. No escribas una salida de memoria.

El validador acepta también los encabezados ingleses `## Task`, `## Input and output`, `## Constraints` y `## Examples`, para enunciados nuevos escritos como referencia interna.

El enunciado no debe contener la solución. El validador falla cuando una línea de `solution.py` aparece en `problem.md`.

Etiqueta cada bloque cercado. Usa `python` para una llamada que el aprendiz puede pegar, `text` para una salida, que no lleva botón de copiar, y `console` para una sesión de terminal con prompts `$ `, donde copiar copia solo los comandos. La compilación resalta los bloques con las reglas de [CONTRIBUTING.md](../CONTRIBUTING.md#code-blocks).

## starter.py y solution.py

El código inicial tiene las importaciones y la firma de cada función de entrada. El cuerpo de cada función es `raise NotImplementedError`. La solución tiene las mismas firmas.

Usa solo Python y numpy. El navegador ejecuta Python con numpy y la biblioteca estándar. No importes torch ni ningún otro paquete. No escribas comentarios en los archivos de código. Pon las explicaciones en `notes.md`.

Escribe la solución a partir del código de la lección. Conserva los nombres y el método de la lección siempre que puedas, para que un aprendiz que hizo la lección reconozca la forma de la respuesta.

## tests.py

Las comprobaciones usan la pequeña biblioteca de `practice/_harness/practice_check.py`.

```python
import numpy as np

from practice_check import check, close, equal, fixture, fixtures, numeric_grad, raises, shape, true


@check("examples", "softmax of [1, 2, 3]", "Each probability is exp of its logit divided by the sum of exp over the row.")
def example_softmax(sub):
    close(sub.softmax(np.array([[1.0, 2.0, 3.0]])), [[0.09003057, 0.24472847, 0.66524096]])
```

`@check(layer, name, explain)` registra una comprobación. La comprobación recibe el módulo del aprendiz como `sub`. El texto `explain` explica al aprendiz en palabras llanas qué significa la comprobación. La página lo muestra junto a una comprobación fallida, así que escríbelo como un hecho que ayuda al aprendiz a corregir el código.

Una comprobación pasa cuando termina sin error. Estos ayudantes lanzan un fallo con el valor esperado y el valor real:

| Ayudante | Falla cuando |
|---|---|
| `close(actual, expected, rtol, atol, what)` | la forma es distinta o un valor no está cerca |
| `equal(actual, expected, what)` | los valores no son iguales |
| `shape(actual, expected_shape, what)` | la forma es distinta |
| `true(condition, message, expected, actual)` | la condición es falsa |
| `raises(ErrorType, fn, *args)` | la llamada no lanza `ErrorType` |
| `fail(message, expected, actual)` | siempre |

`numeric_grad(f, x, eps)` devuelve el gradiente de diferencias finitas centrales de una función escalar `f` en `x`.

Escribe las comprobaciones en cuatro capas. Cada capa necesita al menos una comprobación.

| Capa | Qué comprueba | Se ejecuta en |
|---|---|---|
| `examples` | los ejemplos de `problem.md`, con las mismas entradas y salidas | Ejecutar y Enviar |
| `properties` | invariantes que son ciertas para cualquier respuesta correcta: formas, sumas, simetría, comprobaciones de gradiente por diferencias finitas, entradas que no cambian | Enviar |
| `edge` | casos límite ocultos: la entrada más pequeña, valores grandes, máscaras que eliminan todo menos un elemento, empates | Enviar |
| `reference` | la salida con entradas aleatorias está cerca de la salida de `solution.py` | Enviar |

La capa de referencia usa fixtures. Una función fixture produce pares de entradas y la salida de referencia. El validador la llama con `solution.py` y escribe los pares en `fixtures.json`. La comprobación los lee con `fixtures(name)`. El navegador nunca necesita la solución para ejecutar esta capa.

```python
@fixture("batches")
def batches(ref):
    rng = np.random.default_rng(42)
    for n, c in [(1, 3), (5, 4), (16, 10)]:
        logits = rng.normal(size=(n, c))
        yield {"logits": logits}, ref.softmax(logits)


@check("reference", "softmax matches the reference on random batches", "Your softmax gives the same probabilities as the reference.")
def reference_softmax(sub):
    for case, expected in fixtures("batches"):
        close(sub.softmax(case["logits"]), expected, what=f"softmax for shape {case['logits'].shape}")
```

Las entradas y las salidas pueden ser arrays de numpy, números, cadenas, listas, tuplas y diccionarios. Usa una semilla fija. Mantén `fixtures.json` por debajo de 80 KB: unos pocos casos de formas pequeñas detectan los mismos errores que muchos casos grandes.

Todo valor de una comprobación o de `problem.md` debe proceder de una ejecución de `solution.py` o de un hecho que puedas demostrar, como «las filas del softmax suman 1». No escribas un número de memoria.

## Mutantes

Un mutante es una copia de la solución con un error realista: un error de uno, una máscara que falta, una suma en lugar de una media, un eje equivocado, un error de signo, un array de entrada modificado. Escribe de 3 a 6 mutantes. Cada uno debe fallar al menos una comprobación. Un mutante que pasa todas las comprobaciones muestra un hueco en las comprobaciones. Añade una comprobación para ese hueco, no elimines el mutante.

Empieza cada mutante desde una copia de `solution.py` y cambia de 1 a 12 líneas. El validador cuenta las líneas cambiadas. Nombra cada archivo según su error, por ejemplo `mutants/sum_not_mean.py`, y describe el error en `meta.json`.

## hints.md y notes.md

`hints.md` tiene de 2 a 5 pistas, cada una bajo un encabezado `## Pista N`. La página muestra una pista cada vez. La primera pista es un empujón. La última da la idea clave. Una pista no debe contener dos líneas de la solución seguidas.

`notes.md` es para el aprendiz que ya superó el problema. Explica por qué funciona el método, la trampa numérica si la hay y dónde vuelve a aparecer el código en el curso.

## Validar

```bash
python3 scripts/practice/validate.py <id> --write
python3 scripts/practice/validate.py
```

El primer comando escribe `fixtures.json` a partir de `solution.py` y comprueba un problema. El segundo comprueba todos los problemas, como hace la CI. El validador comprueba que:

- `meta.json` tiene todas las claves, la lección existe y cada mutante tiene una descripción;
- `problem.md` tiene las cuatro secciones, con el encabezado en español o en inglés, y no muestra ninguna línea de la solución;
- la solución pasa todas las comprobaciones dentro del límite de tiempo;
- el código inicial falla;
- cada mutante cambia de 1 a 12 líneas de la solución y falla al menos una comprobación;
- cada capa tiene al menos una comprobación;
- `fixtures.json` es la salida actual de `solution.py`.

Para ejecutar las comprobaciones contra tu propio archivo, como hace un aprendiz en un ordenador sin el sitio:

```bash
python3 scripts/practice/run.py <id> my_answer.py
python3 scripts/practice/run.py <id> my_answer.py --examples
```

## Prosa

Escribe `problem.md`, `hints.md`, `notes.md` y los textos `explain` en español neutro: frases cortas, una idea por frase, voz activa, tiempos simples. No uses guiones ni palabras figuradas. El lector debe saber exactamente qué escribir.
