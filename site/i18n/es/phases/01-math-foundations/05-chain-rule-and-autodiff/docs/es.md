# Regla de la cadena y diferenciación automática

> La regla de la cadena es el motor detrás de cada red neuronal que aprende.

**Type:** Build
**Language:** Python
**Prerequisites:** Fase 1, Lección 04 (Derivadas y gradientes)
**Time:** ~90 minutos

## Objetivos de aprendizaje

- Construir un motor de autograd mínimo (clase Value) que registre operaciones y calcule gradientes mediante autodiff en modo reverse
- Implementar pases hacia adelante y hacia atrás a través de un grafo de computación usando ordenamiento topológico
- Construir y entrenar un perceptrón multicapa en XOR usando únicamente el motor de autograd hecho desde cero
- Verificar la corrección del autodiff usando gradient checking contra diferencias finitas numéricas

## El problema

Puedes calcular derivadas de funciones simples. Pero una red neuronal no es una función simple. Consiste en cientos de funciones compuestas entre sí: multiplicación de matrices, suma de sesgo, aplicación de la activación, otra multiplicación de matrices, softmax, pérdida de entropía cruzada. La salida es una función de una función de una función.

Para entrenar la red, necesitas el gradiente de la pérdida con respecto a cada peso. Hacerlo a mano es imposible con millones de parámetros. Hacerlo numéricamente (diferencias finitas) es demasiado lento.

La regla de la cadena te da la matemática. La diferenciación automática te da el algoritmo. Juntas te permiten calcular gradientes exactos a través de composiciones arbitrarias de funciones en un tiempo proporcional a un solo pase hacia adelante.

Así funcionan PyTorch, TensorFlow y JAX. Construirás una versión en miniatura desde cero.

## El concepto

### La regla de la cadena

Si $y = f(g(x))$, la derivada de $y$ con respecto a $x$ es:

```math
\frac{dy}{dx} = \frac{dy}{dg} \cdot \frac{dg}{dx} = f'(g(x)) \cdot g'(x)
```

Multiplica las derivadas a lo largo de la cadena. Cada eslabón aporta su derivada local.

Ejemplo: $y = \sin(x^2)$

```math
\begin{aligned}
g(x) &= x^2 \qquad & g'(x) &= 2x \\
f(g) &= \sin(g) \qquad & f'(g) &= \cos(g) \\[4pt]
\frac{dy}{dx} &= \cos(x^2) \cdot 2x
\end{aligned}
```

Para composiciones más profundas, la cadena se extiende:

```math
\begin{aligned}
y &= f(g(h(x))) \\[4pt]
\frac{dy}{dx} &= f'(g(h(x))) \cdot g'(h(x)) \cdot h'(x)
\end{aligned}
```

Cada capa de una red neuronal es un eslabón de esta cadena.

### Grafos de computación

Un grafo de computación hace visual la regla de la cadena. Cada operación se convierte en un nodo. Los datos fluyen hacia adelante a través del grafo. Los gradientes fluyen hacia atrás.

**Pase hacia adelante (calcular valores):**

```mermaid
graph TD
    x1["x1 = 2"] --> mul["* (multiply)"]
    x2["x2 = 3"] --> mul
    mul -->|"a = 6"| add["+ (add)"]
    b["b = 1"] --> add
    add -->|"c = 7"| relu["relu"]
    relu -->|"y = 7"| y["output y"]
```

**Pase hacia atrás (calcular gradientes):**

```mermaid
graph TD
    dy["dy/dy = 1"] -->|"relu'(c)=1 since c>0"| dc["dy/dc = 1"]
    dc -->|"dc/da = 1"| da["dy/da = 1"]
    dc -->|"dc/db = 1"| db["dy/db = 1"]
    da -->|"da/dx1 = x2 = 3"| dx1["dy/dx1 = 3"]
    da -->|"da/dx2 = x1 = 2"| dx2["dy/dx2 = 2"]
```

El pase hacia atrás aplica la regla de la cadena en cada nodo, propagando los gradientes desde la salida hacia las entradas.

### Modo forward vs modo reverse

Hay dos formas de aplicar la regla de la cadena a través de un grafo.

**Modo forward** parte de las entradas y empuja las derivadas hacia adelante. Calcula $dx/dx = 1$ y propaga a través de cada operación. Útil cuando tienes pocas entradas y muchas salidas.

```
Forward mode: seed dx/dx = 1, propagate forward

  x = 2       (dx/dx = 1)
  a = x^2     (da/dx = 2x = 4)
  y = sin(a)  (dy/dx = cos(a) * da/dx = cos(4) * 4 = -2.615)
```

**Modo reverse** parte de la salida y tira de los gradientes hacia atrás. Calcula $dy/dy = 1$ y propaga a través de cada operación en sentido inverso. Útil cuando tienes muchas entradas y pocas salidas.

```
Reverse mode: seed dy/dy = 1, propagate backward

  y = sin(a)  (dy/dy = 1)
  a = x^2     (dy/da = cos(a) = cos(4) = -0.654)
  x = 2       (dy/dx = dy/da * da/dx = -0.654 * 4 = -2.615)
```

Las redes neuronales tienen millones de entradas (pesos) y una salida (la pérdida). El modo reverse calcula todos los gradientes en un solo pase hacia atrás. Por eso backpropagation usa el modo reverse.

| Modo | Semilla | Dirección | Mejor cuando |
|------|------|-----------|-----------|
| Forward | $dx_i/dx_i = 1$ | De la entrada a la salida | Pocas entradas, muchas salidas |
| Reverse | $dy/dy = 1$ | De la salida a la entrada | Muchas entradas, pocas salidas (redes neuronales) |

### Números duales para el modo forward

El modo forward puede implementarse con elegancia usando números duales. Un número dual tiene la forma $a + b\epsilon$ donde $\epsilon^2 = 0$.

```
Dual number: (value, derivative)

(2, 1) means: value is 2, derivative w.r.t. x is 1

Arithmetic rules:
  (a, a') + (b, b') = (a+b, a'+b')
  (a, a') * (b, b') = (a*b, a'*b + a*b')
  sin(a, a')         = (sin(a), cos(a)*a')
```

Inicializa la variable de entrada con derivada 1. La derivada se propaga automáticamente a través de cada operación.

### Construir un motor de autograd

Un motor de autograd necesita tres cosas:

1. **Envoltura de valores.** Envolver cada número en un objeto que almacene su valor y su gradiente.
2. **Registro del grafo.** Cada operación registra sus entradas y la función de gradiente local.
3. **Pase hacia atrás.** Ordenar topológicamente el grafo y luego recorrerlo en orden inverso, aplicando la regla de la cadena en cada nodo.

Esto es exactamente lo que hace el `autograd` de PyTorch. La clase `torch.Tensor` envuelve valores, registra operaciones cuando `requires_grad=True` y calcula gradientes cuando llamas a `.backward()`.

### Cómo funciona el autograd de PyTorch por debajo

Cuando escribes código en PyTorch:

```python
x = torch.tensor(2.0, requires_grad=True)
y = x ** 2 + 3 * x + 1
y.backward()
print(x.grad)  # 7.0 = 2*x + 3 = 2*2 + 3
```

Internamente, PyTorch:

1. Crea un nodo `Tensor` para `x` con `requires_grad=True`
2. Cada operación (`**`, `*`, `+`) crea un nuevo nodo y registra la función backward
3. `y.backward()` dispara el autodiff en modo reverse a través del grafo registrado
4. El `grad_fn` de cada nodo calcula los gradientes locales y los pasa a los nodos padres
5. Los gradientes se acumulan en los atributos `.grad` mediante suma (no reemplazo)

El grafo es dinámico (define-by-run). Se construye un grafo nuevo en cada pase hacia adelante. Por eso PyTorch soporta flujo de control (if/else, bucles) dentro de los modelos.

```figure
chain-rule
```

## Constrúyelo

### Paso 1: La clase Value

```python
class Value:
    def __init__(self, data, children=(), op=''):
        self.data = data
        self.grad = 0.0
        self._backward = lambda: None
        self._prev = set(children)
        self._op = op

    def __repr__(self):
        return f"Value(data={self.data:.4f}, grad={self.grad:.4f})"
```

Cada `Value` almacena sus datos numéricos, su gradiente (inicialmente cero), una función backward y punteros a los nodos hijos que lo produjeron.

### Paso 2: Operaciones aritméticas con seguimiento de gradientes

```python
    def __add__(self, other):
        other = other if isinstance(other, Value) else Value(other)
        out = Value(self.data + other.data, (self, other), '+')
        def _backward():
            self.grad += out.grad
            other.grad += out.grad
        out._backward = _backward
        return out

    def __mul__(self, other):
        other = other if isinstance(other, Value) else Value(other)
        out = Value(self.data * other.data, (self, other), '*')
        def _backward():
            self.grad += other.data * out.grad
            other.grad += self.data * out.grad
        out._backward = _backward
        return out

    def relu(self):
        out = Value(max(0, self.data), (self,), 'relu')
        def _backward():
            self.grad += (1.0 if out.data > 0 else 0.0) * out.grad
        out._backward = _backward
        return out
```

Cada operación crea una clausura que sabe cómo calcular los gradientes locales y multiplicarlos por el gradiente upstream (`out.grad`). El `+=` maneja el caso en que un valor se usa en varias operaciones.

### Paso 3: El pase hacia atrás

```python
    def backward(self):
        topo = []
        visited = set()
        def build_topo(v):
            if v not in visited:
                visited.add(v)
                for child in v._prev:
                    build_topo(child)
                topo.append(v)
        build_topo(self)

        self.grad = 1.0
        for v in reversed(topo):
            v._backward()
```

El ordenamiento topológico garantiza que el gradiente de cada nodo esté completamente calculado antes de propagarse a sus hijos. El gradiente semilla es 1.0 ($dy/dy = 1$).

### Paso 4: Más operaciones para un motor completo

La clase Value básica maneja la suma, la multiplicación y relu. Un motor de autograd real necesita más. Estas son las operaciones que necesitas para construir redes neuronales:

```python
    def __neg__(self):
        return self * -1

    def __sub__(self, other):
        return self + (-other)

    def __radd__(self, other):
        return self + other

    def __rmul__(self, other):
        return self * other

    def __rsub__(self, other):
        return other + (-self)

    def __pow__(self, n):
        out = Value(self.data ** n, (self,), f'**{n}')
        def _backward():
            self.grad += n * (self.data ** (n - 1)) * out.grad
        out._backward = _backward
        return out

    def __truediv__(self, other):
        return self * (other ** -1) if isinstance(other, Value) else self * (Value(other) ** -1)

    def exp(self):
        import math
        e = math.exp(self.data)
        out = Value(e, (self,), 'exp')
        def _backward():
            self.grad += e * out.grad
        out._backward = _backward
        return out

    def log(self):
        import math
        out = Value(math.log(self.data), (self,), 'log')
        def _backward():
            self.grad += (1.0 / self.data) * out.grad
        out._backward = _backward
        return out

    def tanh(self):
        import math
        t = math.tanh(self.data)
        out = Value(t, (self,), 'tanh')
        def _backward():
            self.grad += (1 - t ** 2) * out.grad
        out._backward = _backward
        return out
```

**Por qué importa cada operación:**

| Operación | Regla backward | Se usa en |
|-----------|--------------|---------|
| `__sub__` | Reutiliza add + neg | Cálculo de la pérdida (pred - target) |
| `__pow__` | $n \cdot x^{n-1}$ | Activaciones polinómicas, MSE ($\text{error}^2$) |
| `__truediv__` | Reutiliza mul + pow(-1) | Normalización, escalado de la tasa de aprendizaje |
| `exp` | $\exp(x) \cdot \text{upstream}$ | Softmax, log-verosimilitud |
| `log` | $(1/x) \cdot \text{upstream}$ | Pérdida de entropía cruzada, log-probabilidades |
| `tanh` | $(1 - \tanh^2) \cdot \text{upstream}$ | Función de activación clásica |

La parte ingeniosa: `__sub__` y `__truediv__` se definen a partir de operaciones existentes. Obtienen gradientes correctos gratis porque la regla de la cadena se compone a través de las operaciones subyacentes add/mul/pow.

### Paso 5: Mini MLP desde cero

Con una clase Value completa puedes construir una red neuronal. Sin PyTorch. Sin NumPy. Solo Values y la regla de la cadena.

```python
import random

class Neuron:
    def __init__(self, n_inputs):
        self.w = [Value(random.uniform(-1, 1)) for _ in range(n_inputs)]
        self.b = Value(0.0)

    def __call__(self, x):
        act = sum((wi * xi for wi, xi in zip(self.w, x)), self.b)
        return act.tanh()

    def parameters(self):
        return self.w + [self.b]

class Layer:
    def __init__(self, n_inputs, n_outputs):
        self.neurons = [Neuron(n_inputs) for _ in range(n_outputs)]

    def __call__(self, x):
        return [n(x) for n in self.neurons]

    def parameters(self):
        return [p for n in self.neurons for p in n.parameters()]

class MLP:
    def __init__(self, sizes):
        self.layers = [Layer(sizes[i], sizes[i+1]) for i in range(len(sizes)-1)]

    def __call__(self, x):
        for layer in self.layers:
            x = layer(x)
        return x[0] if len(x) == 1 else x

    def parameters(self):
        return [p for layer in self.layers for p in layer.parameters()]
```

Un `Neuron` calcula `tanh(w1*x1 + w2*x2 + ... + b)`. Un `Layer` es una lista de neuronas. Un `MLP` apila capas. Cada peso es un `Value`, así que llamar a `loss.backward()` propaga gradientes a todos los parámetros.

**Entrenamiento en XOR:**

```python
random.seed(42)
model = MLP([2, 4, 1])  # 2 inputs, 4 hidden neurons, 1 output

xs = [[0, 0], [0, 1], [1, 0], [1, 1]]
ys = [-1, 1, 1, -1]  # XOR pattern (using -1/1 for tanh)

for step in range(100):
    preds = [model(x) for x in xs]
    loss = sum((p - y) ** 2 for p, y in zip(preds, ys))

    for p in model.parameters():
        p.grad = 0.0
    loss.backward()

    lr = 0.05
    for p in model.parameters():
        p.data -= lr * p.grad

    if step % 20 == 0:
        print(f"step {step:3d}  loss = {loss.data:.4f}")

print("\nPredictions after training:")
for x, y in zip(xs, ys):
    print(f"  input={x}  target={y:2d}  pred={model(x).data:6.3f}")
```

Esto es micrograd. Un ciclo de entrenamiento completo de una red neuronal en Python puro con diferenciación automática. Todos los frameworks comerciales de deep learning hacen lo mismo a gran escala.

### Paso 6: Gradient checking

¿Cómo sabes que tu autodiff es correcto? Compáralo con las derivadas numéricas. Eso es el gradient checking.

```python
def gradient_check(build_expr, x_val, h=1e-7):
    x = Value(x_val)
    y = build_expr(x)
    y.backward()
    autodiff_grad = x.grad

    y_plus = build_expr(Value(x_val + h)).data
    y_minus = build_expr(Value(x_val - h)).data
    numerical_grad = (y_plus - y_minus) / (2 * h)

    diff = abs(autodiff_grad - numerical_grad)
    return autodiff_grad, numerical_grad, diff
```

Pruébalo con una expresión compleja:

```python
def expr(x):
    return (x ** 3 + x * 2 + 1).tanh()

ad, num, diff = gradient_check(expr, 0.5)
print(f"Autodiff:  {ad:.8f}")
print(f"Numerical: {num:.8f}")
print(f"Difference: {diff:.2e}")
# Difference should be < 1e-5
```

El gradient checking es esencial al implementar operaciones nuevas. Si tu pase hacia atrás tiene un bug, la comprobación numérica lo detecta. Toda implementación seria de deep learning ejecuta comprobaciones de gradientes durante el desarrollo.

**Cuándo usar gradient checking:**

| Situación | ¿Hacer gradient check? |
|-----------|-------------------|
| Añadir una operación nueva a tu autograd | Sí, siempre |
| Depurar un ciclo de entrenamiento que no converge | Sí, comprueba los gradientes primero |
| Entrenamiento en producción | No, demasiado lento (2x pases hacia adelante por parámetro) |
| Pruebas unitarias del código de autograd | Sí, automatízalo |

### Paso 7: Verificar contra el cálculo manual

```python
x1 = Value(2.0)
x2 = Value(3.0)
a = x1 * x2          # a = 6.0
b = a + Value(1.0)    # b = 7.0
y = b.relu()          # y = 7.0

y.backward()

print(f"y = {y.data}")          # 7.0
print(f"dy/dx1 = {x1.grad}")   # 3.0 (= x2)
print(f"dy/dx2 = {x2.grad}")   # 2.0 (= x1)
```

Comprobación manual: `y = relu(x1*x2 + 1)`. Como `x1*x2 + 1 = 7 > 0`, relu es la identidad.
`dy/dx1 = x2 = 3`. `dy/dx2 = x1 = 2`. El motor coincide.

## Úsalo

### Verificación contra PyTorch

```python
import torch

x1 = torch.tensor(2.0, requires_grad=True)
x2 = torch.tensor(3.0, requires_grad=True)
a = x1 * x2
b = a + 1.0
y = torch.relu(b)
y.backward()

print(f"PyTorch dy/dx1 = {x1.grad.item()}")  # 3.0
print(f"PyTorch dy/dx2 = {x2.grad.item()}")  # 2.0
```

Los mismos gradientes. Tu motor calcula el mismo resultado que PyTorch porque la matemática es la misma: autodiff en modo reverse mediante la regla de la cadena.

### Una expresión más compleja

```python
a = Value(2.0)
b = Value(-3.0)
c = Value(10.0)
f = (a * b + c).relu()  # relu(2*(-3) + 10) = relu(4) = 4

f.backward()
print(f"df/da = {a.grad}")  # -3.0 (= b)
print(f"df/db = {b.grad}")  #  2.0 (= a)
print(f"df/dc = {c.grad}")  #  1.0
```

## Publícalo

Esta lección produce:
- `outputs/skill-autodiff.md` -- una habilidad para construir y depurar sistemas de autograd
- `code/autodiff.py` -- un motor de autograd mínimo que puedes extender

La clase Value construida aquí es la base del ciclo de entrenamiento de redes neuronales en la Fase 3.

## Ejercicios

1. Añade `__pow__` a la clase Value para poder calcular `x ** n`. Verifica que $\frac{d}{dx}(x^3)$ en $x=2$ es igual a `12.0`.

2. Añade `tanh` como función de activación. Verifica que $\tanh'(0) = 1$ y $\tanh'(2) = 0.0707$ (aprox).

3. Construye un grafo de computación para una sola neurona: `y = relu(w1*x1 + w2*x2 + b)`. Calcula los cinco gradientes y verifícalos contra PyTorch.

4. Implementa autodiff en modo forward usando números duales. Crea una clase `Dual` y verifica que produce las mismas derivadas que tu motor en modo reverse.

### Pistas

**Ejercicio 1.** `Value` ya define `__pow__`. Lee su `_backward` y confirma que aplica $n x^{n-1}$ al gradiente entrante. Ejecuta `x = Value(2.0)`, `y = x ** 3`, `y.backward()`; `x.grad` debe ser 12.0.

**Ejercicio 2.** Usa $\tanh'(x) = 1 - \tanh(x)^2$ en `_backward`. Compara con tu propia diferencia finita: $\frac{\tanh(x + h) - \tanh(x - h)}{2h}$ debe coincidir en $x = 0$ y $x = 2$.

**Ejercicio 3.** Construye `w1*x1 + w2*x2 + b` a partir de objetos `Value`, aplica `relu` y llama a `backward`. Antes de comparar con PyTorch, compruébalo a mano: si la entrada de `relu` es positiva, el gradiente de `w1` es igual a `x1`; si es negativa, los cinco gradientes son 0.

**Ejercicio 4.** Guarda un valor y una derivada en cada `Dual` y usa la regla del producto $(a, a')(b, b') = (ab, a'b + ab')$ para la multiplicación. Inicializa la entrada con derivada 1 y compara el resultado con `x.grad` del motor en modo reverse para la misma función.

## Términos clave

| Término | Lo que la gente dice | Lo que en realidad significa |
|------|----------------|----------------------|
| Regla de la cadena | "Multiplica las derivadas" | La derivada de funciones compuestas es igual al producto de la derivada local de cada función, evaluada en el punto correcto |
| Grafo de computación | "El diagrama de la red" | Un grafo acíclico dirigido donde los nodos son operaciones y las aristas llevan valores (hacia adelante) o gradientes (hacia atrás) |
| Modo forward | "Empuja las derivadas hacia adelante" | Autodiff que propaga derivadas de las entradas a las salidas. Un pase por cada variable de entrada. |
| Modo reverse | "Backpropagation" | Autodiff que propaga gradientes de las salidas a las entradas. Un pase por cada variable de salida. |
| Autograd | "Gradientes automáticos" | Un sistema que registra operaciones sobre valores, construye un grafo y calcula gradientes exactos mediante la regla de la cadena |
| Números duales | "Valor más derivada" | Números de la forma $a + b\epsilon$ ($\epsilon^2 = 0$) que llevan información de la derivada a través de la aritmética |
| Ordenamiento topológico | "Orden de dependencias" | Ordenar los nodos del grafo de manera que cada nodo quede después de todas sus dependencias. Necesario para una propagación correcta de gradientes. |
| Acumulación de gradientes | "Suma, no reemplaces" | Cuando un valor alimenta varias operaciones, su gradiente es la suma de todas las contribuciones de gradiente entrantes |
| Grafo dinámico | "Definir al ejecutar" | Un grafo de computación que se reconstruye en cada pase hacia adelante, lo que permite flujo de control de Python dentro de los modelos (estilo PyTorch) |
| Gradient checking | "Verificación numérica" | Comparar los gradientes del autodiff contra gradientes numéricos por diferencias finitas para verificar la corrección. Esencial para depurar. |
| MLP | "Perceptrón multicapa" | Una red neuronal con una o más capas ocultas de neuronas. Cada neurona calcula una suma ponderada más un sesgo y luego aplica una función de activación. |
| Neurona | "Suma ponderada + activación" | La unidad básica: $\text{output} = \text{activation}(w_1 x_1 + w_2 x_2 + \cdots + b)$. Los pesos y el sesgo son parámetros entrenables. |

## Lecturas adicionales

- [3Blue1Brown: Backpropagation calculus](https://www.youtube.com/watch?v=tIeHLnjs5U8) -- explicación visual de la regla de la cadena en redes neuronales
- [PyTorch Autograd mechanics](https://pytorch.org/docs/stable/notes/autograd.html) -- cómo funciona el sistema real
- [Baydin et al., Automatic Differentiation in Machine Learning: a Survey](https://arxiv.org/abs/1502.05767) -- referencia completa