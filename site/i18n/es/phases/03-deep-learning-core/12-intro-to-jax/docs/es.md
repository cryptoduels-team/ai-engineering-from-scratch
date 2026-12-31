# Introducción a JAX

> PyTorch muta tensores. TensorFlow construye grafos. JAX compila funciones puras. Esa última característica cambia cómo piensas el deep learning.

**Tipo:** Construir
**Lenguajes:** Python
**Prerrequisitos:** Fase 03, lecciones 01-10, NumPy básico
**Tiempo:** ~90 minutos

## Objetivos de aprendizaje

- Escribir código de redes neuronales con funciones puras usando la API funcional de JAX (jax.numpy, jax.grad, jax.jit, jax.vmap)
- Explicar la diferencia clave de diseño entre la mutación eager de PyTorch y el modelo de compilación funcional de JAX
- Aplicar la compilación con jit y la vectorización con vmap para acelerar bucles de entrenamiento en comparación con Python ingenuo
- Entrenar una red simple en JAX y contrastar la gestión explícita del estado con el enfoque orientado a objetos de PyTorch

## El problema

Ya sabes cómo construir redes neuronales en PyTorch. Defines un `nn.Module`, llamas a `.backward()`, das un paso del optimizador. Funciona. Millones de personas lo usan.

Pero PyTorch tiene una restricción grabada en su ADN: traza las operaciones de forma eager, una a una, en Python. Cada `tensor + tensor` es un lanzamiento de kernel independiente. Cada paso de entrenamiento reinterpreta el mismo código Python. Esto funciona bien hasta que necesitas entrenar un modelo de 540 mil millones de parámetros en 2.048 TPUs. Entonces la sobrecarga te mata.

Google DeepMind entrena a Gemini con JAX. Anthropic entrenó a Claude con JAX. Estos no son proyectos pequeños: son los entrenamientos de redes neuronales más grandes del planeta. Eligieron JAX porque trata tu bucle de entrenamiento como un programa compilable, no como una secuencia de llamadas a Python.

JAX es NumPy con tres superpoderes: diferenciación automática, compilación JIT a XLA y vectorización automática. Escribes una función que procesa un ejemplo. JAX te da una función que procesa un lote, calcula gradientes, se compila a código máquina y se ejecuta en múltiples dispositivos. Todo sin cambiar la función original.

## El concepto

### La filosofía de JAX

JAX es un framework funcional. Sin clases, sin estado mutable, sin método `.backward()`. En su lugar:

| PyTorch | JAX |
|---------|-----|
| Clase `nn.Module` con estado | Función pura: `f(params, x) -> y` |
| `loss.backward()` | `jax.grad(loss_fn)(params, x, y)` |
| Ejecución eager | Compilación JIT vía XLA |
| `for x in batch:` bucle manual | `jax.vmap(f)` auto-vectorización |
| `DataParallel` / `FSDP` | `jax.pmap(f)` auto-paralelismo |
| Mutable `model.parameters()` | pytree inmutable de arrays |

Esto no es una preferencia de estilo. Es una restricción del compilador. La compilación JIT requiere funciones puras: las mismas entradas siempre producen las mismas salidas, sin efectos secundarios. Esa restricción es lo que hace posibles las aceleraciones de 100x.

### jax.numpy: la interfaz familiar

JAX reimplementa la API de NumPy en aceleradores:

```python
import jax.numpy as jnp

a = jnp.array([1.0, 2.0, 3.0])
b = jnp.array([4.0, 5.0, 6.0])
c = jnp.dot(a, b)
```

Los mismos nombres de funciones. Las mismas reglas de broadcasting. La misma semántica de slicing. Pero los arrays viven en GPU/TPU, y cada operación es trazable por el compilador.

Una diferencia crítica: los arrays de JAX son inmutables. Nada de `a[0] = 5`. En su lugar: `a = a.at[0].set(5)`. Esto resulta incómodo durante una semana, y luego todo encaja: la inmutabilidad es lo que hace que transformaciones como `grad`, `jit` y `vmap` sean componibles.

### jax.grad: autodiferenciación funcional

PyTorch adjunta los gradientes a los tensores (`.grad`). JAX adjunta los gradientes a las funciones.

```python
import jax

def f(x):
    return x ** 2

df = jax.grad(f)
df(3.0)
```

`jax.grad` toma una función y devuelve una nueva función que calcula el gradiente. Sin llamada a `.backward()`. Sin grafo de computación almacenado en los tensores. El gradiente es simplemente otra función que puedes llamar, componer o compilar con JIT.

Esto se compone de forma arbitraria:

```python
d2f = jax.grad(jax.grad(f))
d2f(3.0)
```

Derivadas segundas. Derivadas terceras. Jacobianas. Hessianas. Todo componiendo `grad`. PyTorch también puede hacer esto (`torch.autograd.functional.hessian`), pero va remachado encima. En JAX, es el fundamento.

La restricción: `grad` solo funciona con funciones puras. Sin sentencias print dentro (se ejecutan durante el trazado, no durante la ejecución). Sin mutar estado externo. Sin generación de números aleatorios sin una gestión explícita de claves.

### jit: compilar a XLA

```python
@jax.jit
def train_step(params, x, y):
    loss = loss_fn(params, x, y)
    return loss

fast_step = jax.jit(train_step)
```

En la primera llamada, JAX traza la función -- registra qué operaciones ocurren, sin ejecutarlas. Luego entrega ese trazado a XLA (Accelerated Linear Algebra), el compilador de Google para TPUs y GPUs. XLA fusiona operaciones, elimina copias de memoria redundantes y genera código máquina optimizado.

Las llamadas siguientes se saltan Python por completo. El código compilado se ejecuta en el acelerador a velocidad C++.

Cuando JIT ayuda:
- Pasos de entrenamiento (la misma computación repetida miles de veces)
- Inferencia (el mismo modelo, entradas distintas)
- Cualquier función llamada más de una vez con entradas de forma similar

Cuando JIT perjudica:
- Funciones con flujo de control de Python que depende de valores (`if x > 0` donde x es un array trazado)
- Cálculos de una sola vez (la sobrecarga de compilación supera el tiempo de ejecución)
- Depuración (el trazado oculta la ejecución real)

La restricción del flujo de control es real. `jax.lax.cond` sustituye a `if/else`. `jax.lax.scan` sustituye a los bucles `for`. No son opcionales -- son el precio de la compilación.

### vmap: vectorización automática

Escribes una función que procesa un ejemplo:

```python
def predict(params, x):
    return jnp.dot(params['w'], x) + params['b']
```

`vmap` la eleva para procesar un lote:

```python
batch_predict = jax.vmap(predict, in_axes=(None, 0))
```

`in_axes=(None, 0)` significa: no aplicar batching sobre `params` (compartido), aplicar batching sobre el eje 0 de `x`. Sin bucle manual `for`. Sin cambios de forma. Sin propagar manualmente la dimensión de lote. JAX deduce la dimensión del lote y vectoriza toda la computación.

Esto no es azúcar sintáctico. `vmap` genera código vectorizado fusionado que se ejecuta 10-100x más rápido que un bucle de Python. Y se compone con `jit` y `grad`:

```python
per_example_grads = jax.vmap(jax.grad(loss_fn), in_axes=(None, 0, 0))
```

Gradientes por ejemplo. Una línea. Esto es casi imposible en PyTorch sin trucos.

### pmap: paralelismo de datos entre dispositivos

```python
parallel_step = jax.pmap(train_step, axis_name='devices')
```

`pmap` replica la función en todos los dispositivos disponibles (GPUs/TPUs) y divide el lote. Dentro de la función, `jax.lax.pmean` y `jax.lax.psum` sincronizan los gradientes entre dispositivos.

Google entrena Gemini a través de miles de chips TPU v5e usando `pmap` (y su sucesor `shard_map`). El modelo de programación: escribe la versión para un único dispositivo, envuélvela con `pmap`, listo.

### Pytrees: la estructura de datos universal

JAX opera sobre "pytrees" -- combinaciones anidadas de listas, tuplas, dicts y arrays. Los parámetros de tu modelo son un pytree:

```python
params = {
    'layer1': {'w': jnp.zeros((784, 256)), 'b': jnp.zeros(256)},
    'layer2': {'w': jnp.zeros((256, 128)), 'b': jnp.zeros(128)},
    'layer3': {'w': jnp.zeros((128, 10)),  'b': jnp.zeros(10)},
}
```

Cada transformación de JAX -- `grad`, `jit`, `vmap` -- sabe recorrer pytrees. `jax.tree.map(f, tree)` aplica `f` a cada hoja. Así es como los optimizadores actualizan todos los parámetros a la vez:

```python
params = jax.tree.map(lambda p, g: p - lr * g, params, grads)
```

Sin método `.parameters()`. Sin registro de parámetros. La estructura del árbol es el modelo.

### Funcional frente a orientado a objetos

PyTorch almacena el estado dentro de objetos:

```python
class Model(nn.Module):
    def __init__(self):
        self.linear = nn.Linear(784, 10)

    def forward(self, x):
        return self.linear(x)
```

JAX usa funciones puras con estado explícito:

```python
def predict(params, x):
    return jnp.dot(x, params['w']) + params['b']
```

Los parámetros se pasan como argumento. Nada se almacena. Nada se muta. Esto hace que cada función sea fácil de probar, combinar y compilar. También significa que gestionas los parámetros tú mismo -- o usas una biblioteca como Flax o Equinox.

### El ecosistema de JAX

JAX te da primitivas. Las bibliotecas te dan ergonomía:

| Biblioteca | Rol | Estilo |
|---------|------|-------|
| **Flax** (Google) | Capas de redes neuronales | `nn.Module` con estado explícito |
| **Equinox** (Patrick Kidger) | Capas de redes neuronales | Basado en pytrees, pythonico |
| **Optax** (DeepMind) | Optimizadores + schedules de LR | Transformaciones de gradiente componibles |
| **Orbax** (Google) | Checkpointing | Guardar/restaurar pytrees |
| **CLU** (Google) | Métricas + logging | Utilidades para el bucle de entrenamiento |

Optax es la biblioteca estándar de optimizadores. Separa la transformación del gradiente (Adam, SGD, clipping) de la actualización de parámetros, lo que hace que componerlas sea trivial:

```python
optimizer = optax.chain(
    optax.clip_by_global_norm(1.0),
    optax.adam(learning_rate=1e-3),
)
```

### Cuándo usar JAX frente a PyTorch

| Factor | JAX | PyTorch |
|--------|-----|---------|
| Soporte de TPU | De primera clase (Google creó ambos) | Mantenido por la comunidad (torch_xla) |
| Soporte de GPU | Bueno (CUDA vía XLA) | El mejor de su clase (CUDA nativo) |
| Depuración | Difícil (trazado + compilación) | Fácil (eager, línea a línea) |
| Ecosistema | Orientado a la investigación (Flax, Equinox) | Enorme (HuggingFace, torchvision, etc.) |
| Contratación | De nicho (Google/DeepMind/Anthropic) | Generalizado (en todas partes) |
| Entrenamiento a gran escala | Superior (XLA, pmap, mesh) | Bueno (FSDP, DeepSpeed) |
| Velocidad de prototipado | Más lento (sobrecarga funcional) | Más rápido (mutar y seguir) |
| Inferencia en producción | TensorFlow Serving, Vertex AI | TorchServe, Triton, ONNX |
| Quién lo usa | DeepMind (Gemini), Anthropic (Claude) | Meta (Llama), OpenAI (GPT), Stability AI |

La respuesta honesta: usa PyTorch a menos que tengas una razón específica para usar JAX. Esas razones son -- acceso a TPUs, necesidad de gradientes por ejemplo, entrenamiento multi-dispositivo a escala masiva, o trabajar en Google/DeepMind/Anthropic.

### Números aleatorios en JAX

JAX no tiene un estado aleatorio global. Cada operación aleatoria requiere una clave PRNG explícita:

```python
key = jax.random.PRNGKey(42)
key1, key2 = jax.random.split(key)
w = jax.random.normal(key1, shape=(784, 256))
```

Al principio esto resulta molesto. Pero garantiza la reproducibilidad entre dispositivos y compilaciones -- una propiedad que el `torch.manual_seed` de PyTorch no puede garantizar en entornos multi-GPU.

```figure
batchnorm-effect
```

## Constrúyelo

### Paso 1: configuración y datos

Entrenaremos un MLP de 3 capas en MNIST usando JAX y Optax. 784 entradas, dos capas ocultas de 256 y 128 neuronas, 10 clases de salida.

```python
import jax
import jax.numpy as jnp
from jax import random
import optax

def get_mnist_data():
    from sklearn.datasets import fetch_openml
    mnist = fetch_openml('mnist_784', version=1, as_frame=False, parser='auto')
    X = mnist.data.astype('float32') / 255.0
    y = mnist.target.astype('int')
    X_train, X_test = X[:60000], X[60000:]
    y_train, y_test = y[:60000], y[60000:]
    return X_train, y_train, X_test, y_test
```

### Paso 2: inicializar los parámetros

Sin clases. Solo una función que devuelve un pytree:

```python
def init_params(key):
    k1, k2, k3 = random.split(key, 3)
    scale1 = jnp.sqrt(2.0 / 784)
    scale2 = jnp.sqrt(2.0 / 256)
    scale3 = jnp.sqrt(2.0 / 128)
    params = {
        'layer1': {
            'w': scale1 * random.normal(k1, (784, 256)),
            'b': jnp.zeros(256),
        },
        'layer2': {
            'w': scale2 * random.normal(k2, (256, 128)),
            'b': jnp.zeros(128),
        },
        'layer3': {
            'w': scale3 * random.normal(k3, (128, 10)),
            'b': jnp.zeros(10),
        },
    }
    return params
```

Inicialización He, hecha a mano. Tres claves PRNG derivadas de una sola semilla. Cada peso es un array inmutable dentro de un dict anidado.

### Paso 3: pasada hacia adelante

```python
def forward(params, x):
    x = jnp.dot(x, params['layer1']['w']) + params['layer1']['b']
    x = jax.nn.relu(x)
    x = jnp.dot(x, params['layer2']['w']) + params['layer2']['b']
    x = jax.nn.relu(x)
    x = jnp.dot(x, params['layer3']['w']) + params['layer3']['b']
    return x

def loss_fn(params, x, y):
    logits = forward(params, x)
    one_hot = jax.nn.one_hot(y, 10)
    return -jnp.mean(jnp.sum(jax.nn.log_softmax(logits) * one_hot, axis=-1))
```

Funciones puras. Parámetros dentro, predicción fuera. Sin `self`, sin estado almacenado. `loss_fn` calcula la entropía cruzada desde cero -- softmax, log, media negativa.

### Paso 4: el paso de entrenamiento compilado con JIT

```python
@jax.jit
def train_step(params, opt_state, x, y):
    loss, grads = jax.value_and_grad(loss_fn)(params, x, y)
    updates, opt_state = optimizer.update(grads, opt_state, params)
    params = optax.apply_updates(params, updates)
    return params, opt_state, loss

@jax.jit
def accuracy(params, x, y):
    logits = forward(params, x)
    preds = jnp.argmax(logits, axis=-1)
    return jnp.mean(preds == y)
```

`jax.value_and_grad` devuelve tanto el valor de la pérdida como los gradientes en una sola pasada. El decorador `@jax.jit` compila ambas funciones a XLA. Tras la primera llamada, cada paso de entrenamiento se ejecuta sin tocar Python.

### Paso 5: bucle de entrenamiento

```python
optimizer = optax.adam(learning_rate=1e-3)

X_train, y_train, X_test, y_test = get_mnist_data()
X_train, X_test = jnp.array(X_train), jnp.array(X_test)
y_train, y_test = jnp.array(y_train), jnp.array(y_test)

key = random.PRNGKey(0)
params = init_params(key)
opt_state = optimizer.init(params)

batch_size = 128
n_epochs = 10

for epoch in range(n_epochs):
    key, subkey = random.split(key)
    perm = random.permutation(subkey, len(X_train))
    X_shuffled = X_train[perm]
    y_shuffled = y_train[perm]

    epoch_loss = 0.0
    n_batches = len(X_train) // batch_size
    for i in range(n_batches):
        start = i * batch_size
        xb = X_shuffled[start:start + batch_size]
        yb = y_shuffled[start:start + batch_size]
        params, opt_state, loss = train_step(params, opt_state, xb, yb)
        epoch_loss += loss

    train_acc = accuracy(params, X_train[:5000], y_train[:5000])
    test_acc = accuracy(params, X_test, y_test)
    print(f"Epoch {epoch + 1:2d} | Loss: {epoch_loss / n_batches:.4f} | "
          f"Train Acc: {train_acc:.4f} | Test Acc: {test_acc:.4f}")
```

10 épocas. ~97% de precisión en el test. La primera época es lenta (compilación JIT). Las épocas 2-10 son rápidas.

Fíjate en lo que falta: no hay `.zero_grad()`, no hay `.backward()`, no hay `.step()`. La actualización entera es una única llamada a función compuesta. Los gradientes se calculan, se transforman con Adam y se aplican a los parámetros -- todo dentro de `train_step`.

## Úsalo

### Flax: el estándar de Google

Flax es la biblioteca de redes neuronales más común para JAX. Reintroduce `nn.Module`, pero con gestión explícita del estado:

```python
import flax.linen as nn

class MLP(nn.Module):
    @nn.compact
    def __call__(self, x):
        x = nn.Dense(256)(x)
        x = nn.relu(x)
        x = nn.Dense(128)(x)
        x = nn.relu(x)
        x = nn.Dense(10)(x)
        return x

model = MLP()
params = model.init(jax.random.PRNGKey(0), jnp.ones((1, 784)))
logits = model.apply(params, x_batch)
```

La misma estructura que PyTorch, pero `params` está separado del modelo. `model.init()` crea los parámetros. `model.apply(params, x)` ejecuta la pasada hacia adelante. El objeto del modelo no tiene estado.

### Equinox: la alternativa pythonica

Equinox (de Patrick Kidger) representa los modelos como pytrees:

```python
import equinox as eqx

model = eqx.nn.MLP(
    in_size=784, out_size=10, width_size=256, depth=2,
    activation=jax.nn.relu, key=jax.random.PRNGKey(0)
)
logits = model(x)
```

El propio modelo es un pytree. No hace falta `.apply()`. Los parámetros son simplemente las hojas del modelo. Esto está más cerca de cómo piensa JAX.

### Optax: optimizadores componibles

Optax desacopla la transformación del gradiente de la actualización:

```python
schedule = optax.warmup_cosine_decay_schedule(
    init_value=0.0, peak_value=1e-3,
    warmup_steps=1000, decay_steps=50000
)

optimizer = optax.chain(
    optax.clip_by_global_norm(1.0),
    optax.adamw(learning_rate=schedule, weight_decay=0.01),
)
```

Clipping de gradiente, warmup del learning rate, weight decay -- todo se compone como una cadena de transformaciones. Cada transformación recibe los gradientes, los modifica y los pasa a la siguiente. Sin una clase monolítica de optimizador.

## Lánzalo

**Instalación:**

```bash
pip install jax jaxlib optax flax
```

Para soporte de GPU:

```bash
pip install jax[cuda12]
```

Para TPU (Google Cloud):

```bash
pip install jax[tpu] -f https://storage.googleapis.com/jax-releases/libtpu_releases.html
```

**Trampas de rendimiento:**

- La primera llamada JIT es lenta (compilación). Haz un calentamiento antes de medir los tiempos.
- Evita los bucles de Python sobre arrays de JAX dentro de JIT. Usa `jax.lax.scan` o `jax.lax.fori_loop`.
- `jax.debug.print()` funciona dentro de JIT. El `print()` normal, no.
- Haz profiling con `jax.profiler` o TensorBoard. La compilación de XLA puede ocultar cuellos de botella.
- JAX preasigna por defecto el 75% de la memoria de la GPU. Configura `XLA_PYTHON_CLIENT_PREALLOCATE=false` para desactivarlo.

**Checkpointing:**

```python
import orbax.checkpoint as ocp
checkpointer = ocp.PyTreeCheckpointer()
checkpointer.save('/tmp/model', params)
restored = checkpointer.restore('/tmp/model')
```

**Esta lección produce:**
- `outputs/prompt-jax-optimizer.md` -- un prompt para elegir la configuración adecuada del optimizador de JAX
- `outputs/skill-jax-patterns.md` -- una skill que cubre los patrones funcionales de JAX

## Ejercicios

1. Añade dropout al MLP. En JAX, el dropout requiere una clave PRNG -- propaga una clave a través de la pasada hacia adelante y divídela para cada capa de dropout. Compara la precisión en el test con y sin dropout.

2. Usa `jax.vmap` para calcular los gradientes por ejemplo de un lote de 32 imágenes de MNIST. Calcula la norma del gradiente de cada ejemplo. ¿Qué ejemplos tienen los gradientes más grandes, y por qué?

3. Sustituye la función forward manual por una `mlp_forward(params, x)` genérica que funcione con cualquier número de capas. Usa `jax.tree.leaves` para determinar la profundidad automáticamente.

4. Haz un benchmark del paso de entrenamiento con y sin `@jax.jit`. Cronometra 100 pasos de cada uno. ¿Cuánta aceleración hay en tu hardware? ¿Cuál es la sobrecarga de compilación en la primera llamada?

5. Implementa el clipping de gradiente componiendo `optax.chain(optax.clip_by_global_norm(1.0), optax.adam(1e-3))`. Entrena con y sin clipping. Dibuja la norma del gradiente a lo largo del entrenamiento para ver el efecto.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|----------------|----------------------|
| XLA | "Lo que hace que JAX sea rápido" | Accelerated Linear Algebra -- un compilador que fusiona operaciones y genera kernels optimizados de GPU/TPU a partir de un grafo de computación |
| JIT | "Compilación just-in-time" | JAX traza la función en la primera llamada, compila a XLA y después ejecuta la versión compilada en las llamadas siguientes |
| Función pura | "Sin efectos secundarios" | Una función cuya salida depende únicamente de las entradas -- sin estado global, sin mutación, sin aleatoriedad sin claves explícitas |
| vmap | "Auto-batching" | Transforma una función que procesa un ejemplo en otra que procesa un lote, sin reescribirla |
| pmap | "Auto-paralelismo" | Replica una función en múltiples dispositivos y divide el lote de entrada |
| Pytree | "Un dict anidado de arrays" | Cualquier estructura anidada de listas, tuplas, dicts y arrays que JAX puede recorrer y transformar |
| Tracing | "Registrar la computación" | JAX ejecuta la función con valores abstractos para construir un grafo de computación, sin calcular resultados reales |
| Autodiff funcional | "El grad de una función" | Calcular derivadas transformando funciones, no adjuntando almacenamiento de gradientes a los tensores |
| Optax | "La biblioteca de optimizadores de JAX" | Una biblioteca componible de transformaciones de gradiente -- Adam, SGD, clipping, scheduling -- que se encadenan entre sí |
| Flax | "El nn.Module de JAX" | La biblioteca de redes neuronales de Google para JAX, que añade abstracciones de capas manteniendo el estado explícito |

## Lecturas adicionales

- Documentación de JAX: https://jax.readthedocs.io/ -- la documentación oficial, con excelentes tutoriales sobre grad, jit y vmap
- "JAX: composable transformations of Python+NumPy programs" (Bradbury et al., 2018) -- el artículo original que explica la filosofía de diseño
- Documentación de Flax: https://flax.readthedocs.io/ -- la biblioteca de redes neuronales de Google para JAX
- Patrick Kidger, "Equinox: neural networks in JAX via callable PyTrees and filtered transformations" (2021) -- la alternativa pythonica a Flax
- DeepMind, "Optax: composable gradient transformation and optimisation" -- la biblioteca estándar de optimizadores
- "You Don't Know JAX" (Colin Raffel, 2020) -- una guía práctica de las trampas y patrones de JAX, escrita por uno de los autores de T5