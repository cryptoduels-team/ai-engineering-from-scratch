# Operaciones con tensores

> Los tensores son el lenguaje común entre los datos y el deep learning. Cada imagen, cada frase, cada gradiente fluye a través de ellos.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 1, Lecciones 01 (Intuición de álgebra lineal), 02 (Vectores, matrices y operaciones)
**Tiempo:** ~90 minutos

## Objetivos de aprendizaje

- Implementar desde cero una clase de tensores con shape, strides, reshape, transpose y operaciones elemento a elemento
- Aplicar las reglas de broadcasting para operar sobre tensores de distintas shapes sin copiar datos
- Escribir expresiones einsum para productos punto, multiplicaciones de matrices, productos externos y operaciones por lotes
- Trazar las shapes exactas de los tensores en cada paso de la atención multi-cabeza

## El problema

Construyes un transformer. El forward pass parece limpio. Lo ejecutas y obtienes: `RuntimeError: mat1 and mat2 shapes cannot be multiplied (32x768 and 512x768)`. Te quedas mirando las shapes. Pruebas un transpose. Ahora dice `Expected 4D input (got 3D input)`. Agregas un unsqueeze. Se rompe otra cosa.

Los errores de shape son el bug más común en el código de deep learning. Conceptualmente no son difíciles -- cada operación tiene un contrato de shape -- pero se multiplican rápido. Un transformer tiene docenas de reshapes, transposes y broadcasts encadenados. Un solo eje equivocado y el error entra en cascada. Peor aún, algunos errores de shape no lanzan ningún error en absoluto. Producen basura en silencio al hacer broadcasting por la dimensión equivocada o al sumar sobre el eje equivocado.

Las matrices manejan relaciones por pares entre dos conjuntos de cosas. Los datos reales no caben en dos dimensiones. Un lote de 32 imágenes RGB de 224x224 es un tensor 4D: `(32, 3, 224, 224)`. La self-attention con 12 cabezas también es 4D: `(batch, heads, seq_len, head_dim)`. Necesitas una estructura de datos que se generalice a cualquier número de dimensiones, con operaciones que se compongan limpiamente a través de todas ellas. Esa estructura es el tensor. Domina sus operaciones y los errores de shape se vuelven trivialmente depurables.

## El concepto

### Qué es un tensor

Un tensor es un arreglo multidimensional de números con un tipo de dato uniforme. El número de dimensiones es el **rango** (u **orden**). Cada dimensión es un **eje**. La **shape** es una tupla que enumera el tamaño a lo largo de cada eje.

```mermaid
graph LR
    S["Escalar<br/>rango 0<br/>forma: ()"] --> V["Vector<br/>rango 1<br/>forma: (3,)"]
    V --> M["Matriz<br/>rango 2<br/>forma: (2,3)"]
    M --> T3["Tensor 3D<br/>rango 3<br/>forma: (2,2,2)"]
    T3 --> T4["Tensor 4D<br/>rango 4<br/>forma: (B,C,H,W)"]
```

Total de elementos = producto de todos los tamaños. Una shape `(2, 3, 4)` contiene $2 \cdot 3 \cdot 4 = 24$ elementos.

### Shapes de tensores en deep learning

Por convención, los distintos tipos de datos se corresponden con shapes de tensor específicas.

```mermaid
graph TD
    subgraph Vision["Visión"]
        V1["(B, C, H, W)<br/>32, 3, 224, 224"]
    end
    subgraph NLP
        N1["(B, T, D)<br/>16, 128, 768"]
    end
    subgraph Attention["Atención"]
        A1["(B, H, T, D)<br/>16, 12, 128, 64"]
    end
    subgraph Weights["Pesos"]
        W1["Linear: (out, in)<br/>Conv2D: (out_c, in_c, kH, kW)<br/>Embedding: (vocab, dim)"]
    end
```

PyTorch usa NCHW (canales primero). TensorFlow usa NHWC por defecto (canales al final). Los layouts incompatibles provocan ralentizaciones silenciosas o errores.

### Cómo funciona el layout de memoria

Un arreglo 2D en memoria es una secuencia 1D de bytes. Los **strides** te indican cuántos elementos saltar para avanzar un paso a lo largo de cada eje.

```mermaid
graph LR
    subgraph "Orden de filas (C)"
        R["a b c d e f<br/>strides: (3, 1)"]
    end
    subgraph "Orden de columnas (F)"
        C["a d b e c f<br/>strides: (1, 2)"]
    end
```

Transpose no mueve los datos. Intercambia los strides, dejando el tensor **no contiguo** -- los elementos de una fila ya no son adyacentes en memoria.

### Reglas de broadcasting

El broadcasting te permite operar sobre tensores de distintas shapes sin copiar datos. Alinea las shapes desde la derecha. Dos dimensiones son compatibles cuando son iguales o una de ellas es 1. Las dimensiones faltantes se rellenan con 1s por la izquierda.

```
Tensor A:     (8, 1, 6, 1)
Tensor B:        (7, 1, 5)
Padded B:     (1, 7, 1, 5)
Result:       (8, 7, 6, 5)
```

### Einsum: la operación tensorial universal

La sumación de Einstein etiqueta cada eje con una letra. Los ejes que aparecen en la entrada pero no en la salida se suman. Los ejes presentes en ambas se conservan.

```mermaid
graph LR
    subgraph "matmul: ik,kj -> ij"
        A["A(I,K)"] --> |"suma sobre k"| C["C(I,J)"]
        B["B(K,J)"] --> |"suma sobre k"| C
    end
```

Patrones clave: `i,i->` (producto punto), `i,j->ij` (producto externo), `ii->` (traza), `ij->ji` (transposición), `bij,bjk->bik` (matmul por lotes), `bhtd,bhsd->bhts` (scores de atención).

```figure
tensor-broadcast
```

## Constrúyelo

El código se encuentra en `code/tensors.py`. Cada paso hace referencia a la implementación que está ahí. El port a TypeScript en `code/tensors.ts` imprime la misma salida.

```bash
python3 code/tensors.py
npx tsx code/tensors.ts
```

### Paso 1: Almacenamiento del tensor y strides

Un tensor almacena una lista plana de números más metadata de shape. Los strides le dicen a la lógica de indexación cómo mapear índices multidimensionales a posiciones planas.

```python
class Tensor:
    def __init__(self, data, shape=None):
        if isinstance(data, (list, tuple)):
            self._data, self._shape = self._flatten_nested(data)
        elif isinstance(data, np.ndarray):
            self._data = data.flatten().tolist()
            self._shape = tuple(data.shape)
        else:
            self._data = [data]
            self._shape = ()

        if shape is not None:
            total = reduce(lambda a, b: a * b, shape, 1)
            if total != len(self._data):
                raise ValueError(
                    f"Cannot reshape {len(self._data)} elements into shape {shape}"
                )
            self._shape = tuple(shape)

        self._strides = self._compute_strides(self._shape)

    @staticmethod
    def _compute_strides(shape):
        if len(shape) == 0:
            return ()
        strides = [1] * len(shape)
        for i in range(len(shape) - 2, -1, -1):
            strides[i] = strides[i + 1] * shape[i + 1]
        return tuple(strides)
```

Para la shape `(3, 4)`, los strides son `(4, 1)` -- saltar 4 elementos para avanzar una fila, saltar 1 elemento para avanzar una columna.

### Paso 2: Reshape, squeeze, unsqueeze

Reshape cambia la shape sin cambiar el orden de los elementos. El número total de elementos debe permanecer igual. Usa `-1` en una dimensión para inferir su tamaño.

```python
t = Tensor(list(range(12)), shape=(2, 6))
r = t.reshape((3, 4))
r = t.reshape((-1, 3))
```

Squeeze elimina los ejes de tamaño 1. Unsqueeze inserta uno. Hacer unsqueeze es crítico para el broadcasting -- un vector de sesgo `(D,)` sumado a un lote `(B, T, D)` necesita un unsqueeze a `(1, 1, D)`.

```python
t = Tensor(list(range(6)), shape=(1, 3, 1, 2))
s = t.squeeze()
v = Tensor([1, 2, 3])
u = v.unsqueeze(0)
```

### Paso 3: Transpose y permute

Transpose intercambia dos ejes. Permute reordena todos los ejes. Así es como se convierte entre NCHW y NHWC.

```python
mat = Tensor(list(range(6)), shape=(2, 3))
tr = mat.transpose(0, 1)

t4d = Tensor(list(range(24)), shape=(1, 2, 3, 4))
perm = t4d.permute((0, 2, 3, 1))
```

Después de un transpose o un permute, el tensor queda no contiguo en memoria. En PyTorch, `view` falla con tensores no contiguos -- usa `reshape` o llama `.contiguous()` primero.

### Paso 4: Operaciones elemento a elemento y reducciones

Las operaciones elemento a elemento (add, multiply, subtract) se aplican de forma independiente a cada elemento y preservan la shape. Las reducciones (sum, mean, max) colapsan uno o más ejes.

```python
a = Tensor([[1, 2], [3, 4]])
b = Tensor([[10, 20], [30, 40]])
c = a + b
d = a * 2
s = a.sum(axis=0)
```

Global average pooling en una CNN: `(B, C, H, W).mean(axis=[2, 3])` produce `(B, C)`. Mean pooling de secuencia en NLP: `(B, T, D).mean(axis=1)` produce `(B, D)`.

### Paso 5: Broadcasting con NumPy

La función `demo_broadcasting_numpy()` en `tensors.py` muestra los patrones centrales.

```python
activations = np.random.randn(4, 3)
bias = np.array([0.1, 0.2, 0.3])
result = activations + bias

images = np.random.randn(2, 3, 4, 4)
scale = np.array([0.5, 1.0, 1.5]).reshape(1, 3, 1, 1)
result = images * scale

a = np.array([1, 2, 3]).reshape(-1, 1)
b = np.array([10, 20, 30, 40]).reshape(1, -1)
outer = a * b
```

Distancia por pares vía broadcasting: reshape de `(M, 2)` a `(M, 1, 2)` y de `(N, 2)` a `(1, N, 2)`, restar, elevar al cuadrado, sumar a lo largo del último eje, tomar la raíz cuadrada. Resultado: `(M, N)`.

### Paso 6: Operaciones einsum

Las funciones `demo_einsum()` y `demo_einsum_gallery()` recorren cada patrón común.

```python
a = np.array([1.0, 2.0, 3.0])
b = np.array([4.0, 5.0, 6.0])
dot = np.einsum("i,i->", a, b)

A = np.array([[1, 2], [3, 4], [5, 6]], dtype=float)
B = np.array([[7, 8, 9], [10, 11, 12]], dtype=float)
matmul = np.einsum("ik,kj->ij", A, B)

batch_A = np.random.randn(4, 3, 5)
batch_B = np.random.randn(4, 5, 2)
batch_mm = np.einsum("bij,bjk->bik", batch_A, batch_B)
```

El costo computacional de una contracción es el producto de todos los tamaños de índice (conservados y sumados). Para `bij,bjk->bik` con $B=32$, $I=128$, $J=64$, $K=128$: $32 \cdot 128 \cdot 64 \cdot 128 = 33{,}554{,}432$ multiplicaciones-sumas.

### Paso 7: Mecanismo de atención vía einsum

La función `demo_attention_einsum()` implementa la atención multi-cabeza de extremo a extremo.

```python
B, H, T, D = 2, 4, 8, 16
E = H * D

X = np.random.randn(B, T, E)
W_q = np.random.randn(E, E) * 0.02

Q = np.einsum("bte,ek->btk", X, W_q)
Q = Q.reshape(B, T, H, D).transpose(0, 2, 1, 3)

scores = np.einsum("bhtd,bhsd->bhts", Q, K) / np.sqrt(D)
weights = softmax(scores, axis=-1)
attn_output = np.einsum("bhts,bhsd->bhtd", weights, V)

concat = attn_output.transpose(0, 2, 1, 3).reshape(B, T, E)
output = np.einsum("bte,ek->btk", concat, W_o)
```

Cada paso es una operación tensorial: proyección (matmul vía einsum), división en cabezas (reshape + transpose), scores de atención (matmul por lotes vía einsum), suma ponderada (matmul por lotes vía einsum), fusión de cabezas (transpose + reshape), proyección de salida (matmul vía einsum).

## Úsalo

### Scratch vs NumPy

| Operación | Scratch (clase Tensor) | NumPy |
|---|---|---|
| Crear | `Tensor([[1,2],[3,4]])` | `np.array([[1,2],[3,4]])` |
| Reshape | `t.reshape((3,4))` | `a.reshape(3,4)` |
| Transpose | `t.transpose(0,1)` | `a.T` o `a.transpose(0,1)` |
| Squeeze | `t.squeeze(0)` | `np.squeeze(a, 0)` |
| Suma | `t.sum(axis=0)` | `a.sum(axis=0)` |
| Einsum | N/A | `np.einsum("ij,jk->ik", a, b)` |

### Scratch vs PyTorch

```python
import torch

t = torch.tensor([[1, 2, 3], [4, 5, 6]], dtype=torch.float32)
t.shape
t.stride()
t.is_contiguous()

t.reshape(3, 2)
t.unsqueeze(0)
t.transpose(0, 1)
t.transpose(0, 1).contiguous()

torch.einsum("ik,kj->ij", A, B)
```

PyTorch agrega autograd, soporte de GPU y kernels BLAS optimizados. La semántica de shapes es idéntica. Si entiendes la versión scratch, los errores de shape de PyTorch se vuelven legibles.

### Cada capa de red neuronal como una operación tensorial

| Operación | Forma tensorial | Einsum |
|---|---|---|
| Capa lineal | `Y = X @ W.T + b` | `"bd,od->bo"` + sesgo |
| QKV de atención | `Q = X @ W_q` | `"btd,dh->bth"` |
| Scores de atención | `Q @ K.T / sqrt(d)` | `"bhtd,bhsd->bhts"` |
| Salida de atención | `softmax(scores) @ V` | `"bhts,bhsd->bhtd"` |
| Batch norm | `(X - mu) / sigma * gamma` | elemento a elemento + broadcast |
| Softmax | `exp(x) / sum(exp(x))` | elemento a elemento + reducción |

## Publícalo

Esta lección produce dos prompts reutilizables:

1. **`outputs/prompt-tensor-shapes.md`** -- Un prompt sistemático para depurar discrepancias de shape en tensores. Incluye tablas de decisión para cada operación común (matmul, broadcast, cat, Linear, Conv2d, BatchNorm, softmax) y una tabla de búsqueda de correcciones.

2. **`outputs/prompt-tensor-debugger.md`** -- Un prompt de depuración paso a paso que pegas en cualquier asistente de IA cuando un error de shape te bloquea. Aliméntalo con el mensaje de error y tus shapes de tensor, y obtén la corrección exacta.

## Ejercicios

1. **Fácil -- Ida y vuelta de reshape.** Toma un tensor de shape `(2, 3, 4)`. Hazle reshape a `(6, 4)`, luego a `(24,)`, y de regreso a `(2, 3, 4)`. Verifica que el orden de los elementos se conserva en cada paso imprimiendo los datos planos.

2. **Medio -- Implementar broadcasting.** Extiende la clase `Tensor` con un método `broadcast_to(shape)` que expanda las dimensiones de tamaño 1 para que coincidan con una shape objetivo. Luego modifica `_elementwise_op` para que haga broadcast automáticamente antes de operar. Prueba con las shapes `(3, 1)` y `(1, 4)`, que producen `(3, 4)`.

3. **Difícil -- Construir einsum desde cero.** Implementa una función básica `einsum(subscripts, *tensors)` que maneje al menos: producto punto (`i,i->`), multiplicación de matrices (`ij,jk->ik`), producto externo (`i,j->ij`) y transposición (`ij->ji`). Parsea la cadena de subíndices, identifica los índices contraídos y recorre en bucle todas las combinaciones de índices. Compara tus resultados con `np.einsum`.

4. **Difícil -- Rastreador de shapes de atención.** Escribe una función que tome `batch_size`, `seq_len`, `embed_dim` y `num_heads` como entradas e imprima la shape exacta en cada paso de la atención multi-cabeza: entrada, proyección Q/K/V, división en cabezas, scores de atención, pesos softmax, suma ponderada, fusión de cabezas, proyección de salida. Verifica contra la salida de `demo_attention_einsum()`.

### Pistas

**Ejercicio 1.** Construye el tensor a partir de `list(range(24))` de modo que cada elemento muestre su propia posición. Después de cada llamada a `reshape`, imprime `flatten().to_list()` y verifica que sigue siendo 0 a 23 en orden.

**Ejercicio 2.** Una dimensión puede hacer broadcast solo cuando los dos tamaños son iguales o uno de ellos es 1, así que verifica esa regla primero y lanza un error cuando falla. Para las shapes `(3, 1)` y `(1, 4)`, verifica que la entrada `[i][j]` del resultado sea igual a `a[i][0] + b[0][j]`, y compara el resultado completo con NumPy.

**Ejercicio 3.** Divide los subíndices por `->`. Una letra que esté en las entradas pero no en la salida es un índice sumado, así que itera sobre todos los valores de cada letra y acumula en la posición de salida. Prueba cada uno de los cuatro casos con arreglos aleatorios pequeños usando `np.allclose(mine, np.einsum(...))`.

**Ejercicio 4.** Empieza con el tamaño de cabeza `embed_dim // num_heads` y haz un assert de que `embed_dim % num_heads == 0`. Los scores de atención tienen shape `(batch_size, num_heads, seq_len, seq_len)`, así que compara tu salida con esa shape y con las shapes que imprime `demo_attention_einsum()`.

## Términos clave

| Término | Lo que la gente dice | Lo que realmente significa |
|---|---|---|
| Tensor | "Una matriz pero con más dimensiones" | Un arreglo multidimensional con tipo uniforme y shape, strides y operaciones definidas |
| Rango | "El número de dimensiones" | El número de ejes. Una matriz tiene rango 2, no un rango igual a su rango matricial |
| Shape | "El tamaño del tensor" | Una tupla que enumera el tamaño a lo largo de cada eje. `(2, 3)` significa 2 filas, 3 columnas |
| Stride | "Cómo está organizada la memoria" | El número de elementos que hay que saltar para avanzar una posición a lo largo de cada eje |
| Broadcasting | "Simplemente funciona cuando las shapes difieren" | Un conjunto estricto de reglas: alinear desde la derecha, las dimensiones deben ser iguales o una debe ser 1 |
| Contiguo | "El tensor es normal" | Elementos almacenados secuencialmente en memoria sin huecos ni reordenamientos respecto al layout lógico |
| Einsum | "Una forma elegante de escribir matmul" | Una notación general que expresa cualquier contracción de tensores, producto externo, traza o transposición en una sola línea |
| View | "Lo mismo que reshape" | Un tensor que comparte el mismo búfer de memoria pero con metadata de shape/stride distinta. Falla con datos no contiguos |
| Contracción | "Sumar sobre un índice" | La operación general en la que un índice compartido entre tensores se multiplica y se suma, produciendo un resultado de menor rango |
| NCHW / NHWC | "Formato de PyTorch vs TensorFlow" | Convenciones de layout de memoria para tensores de imágenes. NCHW pone los canales antes de las dimensiones espaciales, NHWC los pone después |

## Lecturas adicionales

- [NumPy Broadcasting](https://numpy.org/doc/stable/user/basics.broadcasting.html) -- Las reglas canónicas con ejemplos visuales
- [PyTorch Tensor Views](https://pytorch.org/docs/stable/tensor_view.html) -- Cuándo las views funcionan y cuándo copian
- [einops](https://github.com/arogozhnikov/einops) -- Una biblioteca que hace el reshape de tensores legible y seguro
- [The Illustrated Transformer](https://jalammar.github.io/illustrated-transformer/) -- Visualiza las shapes de los tensores que fluyen por la atención
- [Einstein Summation in NumPy](https://numpy.org/doc/stable/reference/generated/numpy.einsum.html) -- La documentación completa de einsum con ejemplos