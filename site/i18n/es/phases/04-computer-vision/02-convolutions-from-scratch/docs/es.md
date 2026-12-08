# Convoluciones desde cero

> Una convolución es una capa densa diminuta que deslizas sobre una imagen, compartiendo los mismos pesos en cada posición.

**Type:** Build
**Languages:** Python
**Prerequisites:** Fase 3 (Deep Learning Core), Fase 4 Lección 01 (Fundamentos de imagen)
**Time:** ~75 minutos

## Objetivos de aprendizaje

- Implementar la convolución 2D desde cero usando solo NumPy, incluida la versión con bucles anidados y una versión vectorizada `im2col`
- Calcular el tamaño espacial de salida para cualquier combinación de tamaño de entrada, tamaño de kernel, padding y stride, y justificar la fórmula `(H - K + 2P) / S + 1`
- Diseñar kernels a mano (bordes, blur, sharpen, Sobel) y explicar por qué cada uno produce el patrón de activaciones que produce
- Apilar convoluciones en un extractor de características y conectar la profundidad de la pila con el tamaño del campo receptivo

## El Problema

Una capa totalmente conectada sobre una imagen RGB de 224x224 necesitaría 224 * 224 * 3 = 150.528 pesos de entrada por neurona. Una sola capa oculta de 1.000 unidades ya supone 150 millones de parámetros — antes de haber aprendido nada útil. Peor aún: esa capa no tiene noción de que un perro en la esquina superior izquierda y un perro en la esquina inferior derecha son el mismo patrón. Trata cada posición de píxel como independiente, lo cual es exactamente lo contrario de lo que ocurre con las imágenes: trasladar un gato tres píxeles no debería obligar a la red a reaprender el concepto.

Las dos propiedades que necesita un modelo de imágenes son la **equivarianza a la traslación** (la salida se desplaza cuando la entrada se desplaza) y la **compartición de parámetros** (el mismo detector de características se aplica en todas partes). Las capas densas no te dan ninguna de las dos. La convolución te da ambas gratis.

La convolución no se inventó para el deep learning. Es la misma operación que impulsa la compresión JPEG, el desenfoque gaussiano de Photoshop, la detección de bordes en visión industrial y cada filtro de audio que se haya lanzado. La razón por la que las CNN dominaron ImageNet de 2012 a 2020 es que la convolución es el prior correcto para datos donde los valores cercanos están relacionados y el mismo patrón puede aparecer en cualquier parte.

## El Concepto

### Un kernel, deslizándose

Una convolución 2D toma una pequeña matriz de pesos llamada kernel (o filtro), la desliza sobre la entrada y, en cada posición, calcula la suma de los productos elemento a elemento. Esa suma se convierte en un píxel de salida.

```mermaid
flowchart LR
    subgraph IN["Input (H x W)"]
        direction LR
        I1["5 x 5 image"]
    end
    subgraph K["Kernel (3 x 3)"]
        K1["learned<br/>weights"]
    end
    subgraph OUT["Output (H-2 x W-2)"]
        O1["3 x 3 map"]
    end
    I1 --> |"slide kernel<br/>compute dot product<br/>at each position"| O1
    K1 --> O1

    style IN fill:#dbeafe,stroke:#2563eb
    style K fill:#fef3c7,stroke:#d97706
    style OUT fill:#dcfce7,stroke:#16a34a
```

Un ejemplo concreto de 3x3 sobre una entrada de 5x5 (sin padding, stride 1):

```
Input X (5 x 5):                Kernel W (3 x 3):

  1  2  0  1  2                   1  0 -1
  0  1  3  1  0                   2  0 -2
  2  1  0  2  1                   1  0 -1
  1  0  2  1  3
  2  1  1  0  1

The kernel slides across every valid 3 x 3 window. Output Y is 3 x 3:

 Y[0,0] = sum( W * X[0:3, 0:3] )
 Y[0,1] = sum( W * X[0:3, 1:4] )
 Y[0,2] = sum( W * X[0:3, 2:5] )
 Y[1,0] = sum( W * X[1:4, 0:3] )
 ... and so on
```

Esa única fórmula — **pesos compartidos, localidad, ventana deslizante** — es toda la idea. Todo lo demás es mera contabilidad.

### Fórmula del tamaño de salida

Dado el tamaño espacial de entrada `H`, el tamaño del kernel `K`, el padding `P` y el stride `S`:

```math
H_{\text{out}} = \left\lfloor \frac{H - K + 2P}{S} \right\rfloor + 1
```

Memorízala. La calcularás decenas de veces por arquitectura.

| Escenario | H | K | P | S | H_out |
|----------|---|---|---|---|-------|
| Conv válida, sin padding | 32 | 3 | 0 | 1 | 30 |
| Conv same (preserva el tamaño) | 32 | 3 | 1 | 1 | 32 |
| Submuestreo por 2 | 32 | 3 | 1 | 2 | 16 |
| Pooling 2x2 | 32 | 2 | 0 | 2 | 16 |
| Campo receptivo grande | 32 | 7 | 3 | 2 | 16 |

"Same padding" significa elegir $P$ de modo que $H_{\text{out}} = H$ cuando $S = 1$. Para un $K$ impar, eso es $P = (K - 1) / 2$. Por eso dominan los kernels de 3x3 — son el kernel impar más pequeño que aún tiene un centro.

### Padding

Sin padding, cada convolución encoge el mapa de características. Apila 20 y tu imagen de 224x224 se convierte en 184x184, lo que desperdicia cómputo en los bordes y complica las conexiones residuales que necesitan formas coincidentes.

```
Zero padding (P = 1) on a 5 x 5 input:

  0  0  0  0  0  0  0
  0  1  2  0  1  2  0
  0  0  1  3  1  0  0
  0  2  1  0  2  1  0       Now the kernel can centre on pixel
  0  1  0  2  1  3  0       (0, 0) and still have three rows and
  0  2  1  1  0  1  0       three columns of values to multiply.
  0  0  0  0  0  0  0
```

Modos que encontrarás en la práctica: `zero` (el más común), `reflect` (refleja el borde, evita bordes duros en modelos generativos), `replicate` (copia el borde), `circular` (envuelve los bordes, usado en problemas toroidales).

### Stride

El stride es el tamaño de paso del deslizamiento. `stride=1` es el valor por defecto. `stride=2` reduce a la mitad las dimensiones espaciales y es la forma clásica de hacer submuestreo dentro de una CNN sin una capa de pooling separada — cada arquitectura moderna (ResNet, ConvNeXt, MobileNet) usa convs con stride en lugar de max-pool en algún punto.

```
Stride 1 on a 5 x 5 input, 3 x 3 kernel:

  starts: (0,0) (0,1) (0,2)        -> output row 0
          (1,0) (1,1) (1,2)        -> output row 1
          (2,0) (2,1) (2,2)        -> output row 2

  Output: 3 x 3

Stride 2 on the same input:

  starts: (0,0) (0,2)              -> output row 0
          (2,0) (2,2)              -> output row 1

  Output: 2 x 2
```

### Múltiples canales de entrada

Las imágenes reales tienen tres canales. Una convolución 3x3 sobre una entrada RGB es en realidad un volumen 3x3x3: una porción de 3x3 por canal de entrada. En cada posición espacial, multiplicas y sumas entre las tres porciones y añades un sesgo.

```
Input:   (C_in,  H,  W)        3 x 5 x 5
Kernel:  (C_in,  K,  K)        3 x 3 x 3 (one kernel)
Output:  (1,     H', W')       2D map

For a layer that produces C_out output channels, you stack C_out kernels:

Weight:  (C_out, C_in, K, K)   e.g. 64 x 3 x 3 x 3
Output:  (C_out, H', W')       64 x 3 x 3

Parameter count: C_out * C_in * K * K + C_out   (the + C_out is biases)
```

Esa última línea es la que calcularás al planificar un modelo. Una conv de 3x3 con 64 canales sobre una entrada de 3 canales tiene `64 * 3 * 3 * 3 + 64 = 1,792` parámetros. Barato.

### El truco de im2col

Los bucles anidados son fáciles de leer pero lentos. Las GPU quieren multiplicaciones de matrices grandes. El truco: aplanar cada ventana de campo receptivo de la entrada en una columna de una matriz grande, aplanar el kernel en una fila, y la convolución completa se convierte en un único matmul.

```mermaid
flowchart LR
    X["Input<br/>(C_in, H, W)"] --> IM2COL["im2col<br/>(extract patches)"]
    IM2COL --> COLS["Cols matrix<br/>(C_in * K * K, H_out * W_out)"]
    W["Weight<br/>(C_out, C_in, K, K)"] --> FLAT["Flatten<br/>(C_out, C_in * K * K)"]
    FLAT --> MM["matmul"]
    COLS --> MM
    MM --> OUT["Output<br/>(C_out, H_out * W_out)<br/>reshape to (C_out, H_out, W_out)"]

    style X fill:#dbeafe,stroke:#2563eb
    style W fill:#fef3c7,stroke:#d97706
    style OUT fill:#dcfce7,stroke:#16a34a
```

Toda implementación de conv en producción es alguna variante de esto más trucos de tiling de caché (conv directa, Winograd, conv FFT para kernels grandes). Entiende im2col y entiendes el núcleo.

### Campo receptivo

Una única conv de 3x3 mira 9 píxeles de entrada. Apila dos convs de 3x3 y una neurona de la segunda capa mira 5x5 píxeles de entrada. Tres convs de 3x3 dan 7x7. En general:

```
RF after L stacked K x K convs (stride 1) = 1 + L * (K - 1)

With strides:   RF grows multiplicatively with stride along each layer.
```

La razón por la que "3x3 en todas las capas" funciona (VGG, ResNet, ConvNeXt) es que dos convs de 3x3 ven la misma área de entrada que una conv de 5x5, pero con menos parámetros y una no linealidad extra en medio.

```figure
convolution-kernel
```

## Constrúyelo

### Paso 1: Aplicar padding a un array

Empieza con la primitiva más pequeña: una función que rellena con ceros alrededor de un array de H x W.

```python
import numpy as np

def pad2d(x, p):
    if p == 0:
        return x
    h, w = x.shape[-2:]
    out = np.zeros(x.shape[:-2] + (h + 2 * p, w + 2 * p), dtype=x.dtype)
    out[..., p:p + h, p:p + w] = x
    return out

x = np.arange(9).reshape(3, 3)
print(x)
print()
print(pad2d(x, 1))
```

El truco de los ejes finales `x.shape[:-2]` hace que la misma función funcione sobre `(H, W)`, `(C, H, W)` o `(N, C, H, W)` sin modificación.

### Paso 2: Convolución 2D con bucles anidados

La implementación de referencia — lenta, pero inequívoca. En principio, esto es lo que hace `torch.nn.functional.conv2d`.

```python
def conv2d_naive(x, w, b=None, stride=1, padding=0):
    c_in, h, w_in = x.shape
    c_out, c_in_w, kh, kw = w.shape
    assert c_in == c_in_w

    x_pad = pad2d(x, padding)
    h_out = (h + 2 * padding - kh) // stride + 1
    w_out = (w_in + 2 * padding - kw) // stride + 1

    out = np.zeros((c_out, h_out, w_out), dtype=np.float32)
    for oc in range(c_out):
        for i in range(h_out):
            for j in range(w_out):
                hs = i * stride
                ws = j * stride
                patch = x_pad[:, hs:hs + kh, ws:ws + kw]
                out[oc, i, j] = np.sum(patch * w[oc])
        if b is not None:
            out[oc] += b[oc]
    return out
```

Cuatro bucles anidados (canal de salida, fila, columna, más la suma implícita sobre C_in, kh, kw). Esta es la referencia absoluta contra la que comprobarás cada implementación más rápida.

### Paso 3: Verificar con un kernel diseñado a mano

Construye un kernel Sobel vertical, aplícalo a una imagen sintética de escalón y observa cómo se ilumina el borde vertical.

```python
def synthetic_step_image():
    img = np.zeros((1, 16, 16), dtype=np.float32)
    img[:, :, 8:] = 1.0
    return img

sobel_x = np.array([
    [[-1, 0, 1],
     [-2, 0, 2],
     [-1, 0, 1]]
], dtype=np.float32)[None]

x = synthetic_step_image()
y = conv2d_naive(x, sobel_x, padding=1)
print(y[0].round(1))
```

Espera valores positivos grandes en la columna 7 (aumento de brillo de izquierda a derecha) y ceros en el resto. Ese único print es tu comprobación de que la matemática es correcta.

### Paso 4: im2col

Convierte cada ventana del tamaño del kernel de la entrada en una columna de una matriz. Para `C_in=3, K=3`, cada columna son 27 números.

```python
def im2col(x, kh, kw, stride=1, padding=0):
    c_in, h, w = x.shape
    x_pad = pad2d(x, padding)
    h_out = (h + 2 * padding - kh) // stride + 1
    w_out = (w + 2 * padding - kw) // stride + 1

    cols = np.zeros((c_in * kh * kw, h_out * w_out), dtype=x.dtype)
    col = 0
    for i in range(h_out):
        for j in range(w_out):
            hs = i * stride
            ws = j * stride
            patch = x_pad[:, hs:hs + kh, ws:ws + kw]
            cols[:, col] = patch.reshape(-1)
            col += 1
    return cols, h_out, w_out
```

Sigue siendo un bucle de Python, pero ahora el trabajo pesado será un único matmul vectorizado.

### Paso 5: Convolución rápida vía im2col + matmul

Sustituye el bucle cuádruple por una sola multiplicación de matrices.

```python
def conv2d_im2col(x, w, b=None, stride=1, padding=0):
    c_out, c_in, kh, kw = w.shape
    cols, h_out, w_out = im2col(x, kh, kw, stride, padding)
    w_flat = w.reshape(c_out, -1)
    out = w_flat @ cols
    if b is not None:
        out += b[:, None]
    return out.reshape(c_out, h_out, w_out)
```

Comprobación de corrección: ejecuta ambas implementaciones y compara.

```python
rng = np.random.default_rng(0)
x = rng.normal(0, 1, (3, 16, 16)).astype(np.float32)
w = rng.normal(0, 1, (8, 3, 3, 3)).astype(np.float32)
b = rng.normal(0, 1, (8,)).astype(np.float32)

y_naive = conv2d_naive(x, w, b, padding=1)
y_im2col = conv2d_im2col(x, w, b, padding=1)

print(f"max abs diff: {np.max(np.abs(y_naive - y_im2col)):.2e}")
```

`max abs diff` debería rondar `1e-5` — la diferencia es el orden de acumulación en coma flotante, no un bug.

### Paso 6: Un banco de kernels diseñados a mano

Cinco filtros que muestran lo que una única capa conv puede expresar antes de cualquier entrenamiento.

```python
KERNELS = {
    "identity": np.array([[0, 0, 0], [0, 1, 0], [0, 0, 0]], dtype=np.float32),
    "blur_3x3": np.ones((3, 3), dtype=np.float32) / 9.0,
    "sharpen": np.array([[0, -1, 0], [-1, 5, -1], [0, -1, 0]], dtype=np.float32),
    "sobel_x": np.array([[-1, 0, 1], [-2, 0, 2], [-1, 0, 1]], dtype=np.float32),
    "sobel_y": np.array([[-1, -2, -1], [0, 0, 0], [1, 2, 1]], dtype=np.float32),
}

def apply_kernel(img2d, kernel):
    x = img2d[None].astype(np.float32)
    w = kernel[None, None]
    return conv2d_im2col(x, w, padding=1)[0]
```

Aplicados a cualquier imagen en escala de grises, el blur suaviza, el sharpen hace nítidos los bordes, Sobel-x ilumina los bordes verticales y Sobel-y ilumina los bordes horizontales. Estos son exactamente los patrones que la *primera* capa conv entrenada de AlexNet y VGG acabó aprendiendo — porque un buen modelo de imágenes necesita detectores de bordes y de manchas sin importar la tarea que venga después.

## Úsalo

El `nn.Conv2d` de PyTorch envuelve la misma operación con autograd, kernels de CUDA y optimización de cuDNN. La semántica de las formas es idéntica.

```python
import torch
import torch.nn as nn

conv = nn.Conv2d(in_channels=3, out_channels=64, kernel_size=3, stride=1, padding=1)
print(conv)
print(f"weight shape: {tuple(conv.weight.shape)}   # (C_out, C_in, K, K)")
print(f"bias shape:   {tuple(conv.bias.shape)}")
print(f"param count:  {sum(p.numel() for p in conv.parameters())}")

x = torch.randn(8, 3, 224, 224)
y = conv(x)
print(f"\ninput  shape: {tuple(x.shape)}")
print(f"output shape: {tuple(y.shape)}")
```

Cambia `padding=1` por `padding=0` y la salida baja a 222x222. Cambia `stride=1` por `stride=2` y baja a 112x112. La misma fórmula que memorizaste arriba.

## Publícalo

Esta lección produce:

- `outputs/prompt-cnn-architect.md` — un prompt que, dados el tamaño de entrada, el presupuesto de parámetros y el campo receptivo objetivo, diseña una pila de capas `Conv2d` con el K/S/P adecuado en cada paso.
- `outputs/skill-conv-shape-calculator.md` — una skill que recorre una especificación de red capa por capa y devuelve la forma de salida, el campo receptivo y el número de parámetros de cada bloque.

## Ejercicios

1. **(Fácil)** Dada una entrada en escala de grises de 128x128 y una pila de `[Conv3x3(s=1,p=1), Conv3x3(s=2,p=1), Conv3x3(s=1,p=1), Conv3x3(s=2,p=1)]`, calcula a mano el tamaño espacial de salida y el campo receptivo en cada capa. Verifícalo con un `nn.Sequential` de PyTorch de convs de prueba.
2. **(Medio)** Extiende `conv2d_naive` y `conv2d_im2col` para que acepten un argumento `groups`. Demuestra que `groups=C_in=C_out` reproduce una convolución depthwise y que su número de parámetros es `C * K * K` en lugar de `C * C * K * K`.
3. **(Difícil)** Implementa a mano la pasada hacia atrás de `conv2d_im2col`: dado el gradiente de la salida, calcula el gradiente de `x` y de `w`. Verifica contra `torch.autograd.grad` con las mismas entradas y pesos. El truco: el gradiente de im2col es `col2im`, y tiene que acumular las ventanas superpuestas.

## Términos clave

| Término | Lo que la gente dice | Lo que en realidad significa |
|------|----------------|----------------------|
| Convolución | "Deslizar un filtro" | Un producto punto aprendible aplicado en cada posición espacial con pesos compartidos; matemáticamente es una correlación cruzada, pero todo el mundo lo llama convolución |
| Kernel / filtro | "El detector de características" | Un tensor de pesos pequeño de forma (C_in, K, K) cuyo producto punto con una ventana de la entrada produce un píxel de salida |
| Stride | "Cuánto saltas" | El tamaño de paso entre colocaciones consecutivas del kernel; un stride de 2 reduce a la mitad cada dimensión espacial |
| Padding | "Ceros en los bordes" | Valores extra añadidos alrededor de la entrada para que el kernel pueda centrarse en los píxeles del borde; el padding `same` mantiene el tamaño de salida igual al de entrada |
| Campo receptivo | "Cuánto ve la neurona" | La porción de la entrada original de la que depende una activación de salida dada, que crece con la profundidad y el stride |
| im2col | "El truco del GEMM" | Reorganizar cada ventana receptiva en columnas para que la convolución se convierta en una gran multiplicación de matrices — el núcleo de todo kernel de conv rápido |
| Conv depthwise | "Un kernel por canal" | Una conv con `groups == C_in`, que calcula cada canal de salida solo a partir de su canal de entrada correspondiente; la columna vertebral de MobileNet y ConvNeXt |
| Equivarianza a la traslación | "Desplazamiento dentro, desplazamiento fuera" | Propiedad de que desplazar la entrada k píxeles desplaza la salida k píxeles; sale gratis con pesos compartidos |

## Lecturas recomendadas

- [A guide to convolution arithmetic for deep learning (Dumoulin & Visin, 2016)](https://arxiv.org/abs/1603.07285) — los diagramas definitivos de padding/stride/dilatación que todo curso copia discretamente
- [CS231n: Convolutional Neural Networks for Visual Recognition](https://cs231n.github.io/convolutional-networks/) — los apuntes de clase canónicos, incluida la explicación original de im2col
- [The Annotated ConvNet (fast.ai)](https://nbviewer.org/github/fastai/fastbook/blob/master/13_convolutions.ipynb) — un notebook que va de la convolución manual a un clasificador de dígitos entrenado
- [Receptive Field Arithmetic for CNNs (Dang Ha The Hien)](https://distill.pub/2019/computing-receptive-fields/) — el explicador interactivo, con calidad de paper, de los cálculos del campo receptivo