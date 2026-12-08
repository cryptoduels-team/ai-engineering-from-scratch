# Fundamentos de imágenes — Píxeles, Canales, Espacios de Color

> Una imagen es un tensor de muestras de luz. Cada modelo de visión que llegues a usar parte de este único hecho.

**Type:** Build
**Languages:** Python
**Prerequisites:** Fase 1 Lección 12 (Operaciones con Tensores), Fase 3 Lección 11 (Introducción a PyTorch)
**Time:** ~45 minutos

## Objetivos de Aprendizaje

- Explicar cómo una escena continua se discretiza en píxeles y por qué las decisiones de muestreo/cuantización fijan el techo de todo modelo posterior
- Leer, hacer slicing e inspeccionar imágenes como arrays de NumPy y alternar con fluidez entre los layouts HWC y CHW
- Convertir entre RGB, escala de grises, HSV y YCbCr y justificar por qué existe cada espacio de color
- Aplicar preprocesamiento a nivel de píxel (normalizar, estandarizar, redimensionar, canales primero) exactamente como lo esperan los modelos de visión de PyTorch preentrenados

## El Problema

Cada artículo que leas, cada peso preentrenado que descargues, cada API de visión que invoques asume una codificación específica de la entrada. Pasa una imagen `uint8` donde el modelo quiere `float32` y seguirá corriendo — y producirá basura en silencio. Alimenta BGR a una red entrenada con RGB y la precisión se desploma diez puntos. Da a un modelo una entrada channels-last cuando espera channels-first y la primera capa conv trata la altura como un canal de características. Nada de esto lanza un error. Solo arruina tus métricas y te hace pasar una semana cazando un bug que vive en cómo cargaste el archivo.

Una convolución no es complicada una vez que sabes sobre qué se desliza. La parte difícil es que «una imagen» significa cosas distintas para una cámara, un decodificador JPEG, PIL, OpenCV, torchvision y un kernel de CUDA. Cada stack tiene su propio orden de ejes, rango de bytes y convención de canales. Un ingeniero de visión que no tiene estas convenciones claras entrega pipelines rotos.

Esta lección asienta la base para que el resto de la fase pueda construir sobre ella. Al terminar sabrás qué es un píxel, por qué hay tres números por píxel en lugar de uno, qué hace realmente «normalizar con estadísticas de ImageNet» y cómo moverte entre los dos o tres layouts que todas las demás lecciones de esta fase darán por sentado.

## El Concepto

### El pipeline completo de preprocesamiento de un vistazo

Todo sistema de visión en producción es la misma secuencia de transformaciones reversibles. Equivócate en un solo paso y el modelo verá una entrada distinta de aquella con la que fue entrenado.

```mermaid
flowchart LR
    A["Image file<br/>(JPEG/PNG)"] --> B["Decode<br/>uint8 HWC"]
    B --> C["Convert<br/>colorspace<br/>(RGB/BGR/YCbCr)"]
    C --> D["Resize<br/>shorter side"]
    D --> E["Center crop<br/>model size"]
    E --> F["Divide by 255<br/>float32 [0,1]"]
    F --> G["Subtract mean<br/>Divide by std"]
    G --> H["Transpose<br/>HWC → CHW"]
    H --> I["Batch<br/>CHW → NCHW"]
    I --> J["Model"]

    style A fill:#fef3c7,stroke:#d97706
    style J fill:#ddd6fe,stroke:#7c3aed
    style G fill:#fecaca,stroke:#dc2626
    style H fill:#bfdbfe,stroke:#2563eb
```

Las dos cajas, la roja y la azul, son donde vive el 80% de los fallos silenciosos: falta de estandarización y layout incorrecto.

### Un píxel es una muestra, no un cuadrado

Un sensor de cámara cuenta los fotones que caen sobre una cuadrícula de pequeños detectores. Cada detector integra la luz durante una fracción de segundo y emite un voltaje proporcional a cuántos fotones lo golpearon. El sensor discretiza luego ese voltaje en un entero. Un detector se convierte en un píxel.

```
Continuous scene                 Sensor grid                     Digital image
(infinite detail)                (H x W detectors)               (H x W integers)

    ~~~~~                        +--+--+--+--+--+                 210 198 180 155 120
   ~   ~   ~                     |  |  |  |  |  |                 205 195 178 152 118
  ~ light ~      ---->           +--+--+--+--+--+     ---->       200 190 175 150 115
   ~~~~~                         |  |  |  |  |  |                 195 185 170 148 112
                                 +--+--+--+--+--+                 188 180 165 145 108
```

En este paso se toman dos decisiones y fijan el techo de todo lo posterior:

- El **muestreo espacial** decide cuántos detectores hay por grado de la escena. Demasiados pocos y los bordes se vuelven dentados (aliasing). Demasiados y el almacenamiento y el cómputo explotan.
- La **cuantización de la intensidad** decide con qué finura se agrupa el voltaje en niveles. 8 bits da 256 niveles y es el estándar para pantalla. 10, 12 y 16 bits dan gradientes más suaves y son importantes en imagen médica, HDR y pipelines de sensores raw.

Un píxel no es un cuadrado de color con área. Es una única medición. Cuando redimensionas o rotas, estás remuestreando esa cuadrícula de medición.

### Por qué tres canales

Un detector cuenta fotones a lo largo de todo el espectro visible — eso es escala de grises. Para obtener color, el sensor cubre la cuadrícula con un mosaico de filtros rojo, verde y azul. Tras el demosaicing, cada posición espacial tiene tres enteros: la respuesta del detector con filtro rojo, con filtro verde y con filtro azul cercano. Esos tres enteros son el triplete RGB de un píxel.

```
One pixel in memory:

    (R, G, B) = (210, 140, 30)   <- reddish-orange

An H x W RGB image:

    shape (H, W, 3)     stored as   H rows of W pixels of 3 values
                                    each in [0, 255] for uint8
```

Tres no es magia. Las cámaras de profundidad añaden un canal Z. Los satélites añaden bandas de infrarrojo y ultravioleta. Los escaneos médicos suelen tener un canal (rayos X, CT) o muchos (hiperespectral). El número de canales es el último eje; las capas conv aprenden a mezclar a lo largo de él.

### Dos convenciones de layout: HWC y CHW

El mismo tensor, dos ordenamientos. Cada biblioteca elige uno.

```
HWC (height, width, channels)           CHW (channels, height, width)

   W ->                                    H ->
  +-----+-----+-----+                     +-----+-----+
H |R G B|R G B|R G B|                   C |R R R R R R|
| +-----+-----+-----+                   | +-----+-----+
v |R G B|R G B|R G B|                   v |G G G G G G|
  +-----+-----+-----+                     +-----+-----+
                                          |B B B B B B|
                                          +-----+-----+

   PIL, OpenCV, matplotlib,              PyTorch, most deep learning
   almost every image file on disk       frameworks, cuDNN kernels
```

CHW existe porque los kernels de convolución se deslizan a lo largo de H y W. Que el eje de canales vaya primero significa que cada kernel ve un plano 2D contiguo por canal, lo que se vectoriza limpiamente. Los formatos de disco mantienen HWC porque coincide con cómo salen las líneas de escaneo de un sensor.

La conversión de una sola línea que escribirás mil veces:

```
img_chw = img_hwc.transpose(2, 0, 1)      # NumPy
img_chw = img_hwc.permute(2, 0, 1)        # PyTorch tensor
```

Layout de memoria, visualizado:

```mermaid
flowchart TB
    subgraph HWC["HWC — pixels stored interleaved (PIL, OpenCV, JPEG)"]
        H1["row 0: R G B | R G B | R G B ..."]
        H2["row 1: R G B | R G B | R G B ..."]
        H3["row 2: R G B | R G B | R G B ..."]
    end
    subgraph CHW["CHW — channels stored as stacked planes (PyTorch, cuDNN)"]
        C1["plane R: entire H x W of red values"]
        C2["plane G: entire H x W of green values"]
        C3["plane B: entire H x W of blue values"]
    end
    HWC -->|"transpose(2, 0, 1)"| CHW
    CHW -->|"transpose(1, 2, 0)"| HWC
```

### Rangos de bytes y dtype

Dominan tres convenciones:

| Convención | dtype | Rango | Dónde aparece |
|------------|-------|-------|------------------|
| Crudo | `uint8` | [0, 255] | Archivos en disco, salida de PIL y OpenCV |
| Normalizado | `float32` | [0.0, 1.0] | Después de `img.astype('float32') / 255` |
| Estandarizado | `float32` | aproximadamente [-2, +2] | Después de restar la media y dividir por la std |

Las redes convolucionales fueron entrenadas con entradas estandarizadas. Las estadísticas de ImageNet `mean=[0.485, 0.456, 0.406]`, `std=[0.229, 0.224, 0.225]` son la media aritmética y la desviación estándar de los tres canales sobre el conjunto de entrenamiento completo de ImageNet, calculadas sobre píxeles normalizados en [0, 1]. Alimentar `uint8` crudo a un modelo que espera float estandarizado es el fallo silencioso más común en visión aplicada.

### Espacios de color y por qué existen

RGB es el formato de captura, pero no siempre es la representación más útil para un modelo.

```
 RGB               HSV                       YCbCr / YUV

 R red             H hue (angle 0-360)       Y luminance (brightness)
 G green           S saturation (0-1)        Cb chroma blue-yellow
 B blue            V value/brightness (0-1)  Cr chroma red-green

 Linear to         Separates color from      Separates brightness from
 sensor output     brightness. Useful for    color. JPEG and most video
                   color thresholding, UI    codecs compress the chroma
                   sliders, simple filters   channels harder because the
                                             human eye is less sensitive
                                             to chroma detail than to Y.
```

Para la mayoría de las CNN modernas se alimenta RGB. Te encuentras con otros espacios cuando:

- **HSV** — código clásico de CV, segmentación basada en color, balance de blancos.
- **YCbCr** — leer las interioridades de JPEG, pipelines de video, modelos de superresolución que operan solo sobre Y.
- **Escala de grises** — OCR, modelos de documentos, cualquier caso donde el color es una variable molesta y no una señal.

La escala de grises a partir de RGB es una suma ponderada, no un promedio, porque el ojo humano es más sensible al verde que al rojo o al azul:

```math
Y = 0.299 R + 0.587 G + 0.114 B \qquad \text{(ITU-R BT.601, the classic weights)}
```

### Relación de aspecto, redimensionado e interpolación

Todo modelo tiene un tamaño de entrada fijo (224x224 para la mayoría de los clasificadores de ImageNet, 384x384 o 512x512 para detectores modernos). Tus imágenes rara vez coinciden. Las tres opciones de redimensionado que importan:

- **Redimensionar el lado corto y luego recorte central** — la receta estándar de ImageNet. Preserva la relación de aspecto, descarta una franja de píxeles del borde.
- **Redimensionar y rellenar (pad)** — preserva la relación de aspecto y cada píxel, añade barras negras. Estándar para detección y OCR.
- **Redimensionar directamente al objetivo** — estira la imagen. Barato, distorsiona la geometría, aceptable para muchas tareas de clasificación.

El método de interpolación decide cómo se calculan los píxeles intermedios cuando la nueva cuadrícula no se alinea con la antigua:

```
Nearest neighbour     fastest, blocky, only choice for masks/labels
Bilinear              fast, smooth, default for most image resizing
Bicubic               slower, sharper on upscaling
Lanczos               slowest, best quality, used for final display
```

Regla práctica: bilinear para entrenamiento, bicubic o lanczos para recursos que vayas a mirar, nearest para todo lo que contenga IDs de clase enteros.

```figure
conv-output-size
```

## Constrúyelo

### Paso 1: Construye un tensor de imagen e inspecciona su forma

Empieza con una imagen sintética determinista para que el primer laboratorio corra sin conexión usando solo NumPy. La decodificación de archivos es una frontera aparte: una vez que un decodificador JPEG o PNG devuelve bytes RGB, cada operación de tensor de más abajo es igual.

```python
import numpy as np

def synthetic_rgb(h=128, w=192, seed=0):
    rng = np.random.default_rng(seed)
    yy, xx = np.meshgrid(np.linspace(0, 1, h), np.linspace(0, 1, w), indexing="ij")
    r = (np.sin(xx * 6) * 0.5 + 0.5) * 255
    g = yy * 255
    b = (1 - yy) * xx * 255
    rgb = np.stack([r, g, b], axis=-1) + rng.normal(0, 6, (h, w, 3))
    return np.clip(rgb, 0, 255).astype(np.uint8)

arr = synthetic_rgb()

print(f"type:   {type(arr).__name__}")
print(f"dtype:  {arr.dtype}")
print(f"shape:  {arr.shape}     # (H, W, C)")
print(f"min:    {arr.min()}")
print(f"max:    {arr.max()}")
print(f"pixel at (0, 0): {arr[0, 0]}")
```

Salida esperada: `shape: (H, W, 3)`, `dtype: uint8`, rango `[0, 255]`. Esa es la representación decodificada canónica, ya sea que los bytes vinieran de una cámara, de un decodificador de imágenes o de este generador sintético.

### Paso 2: Separa los canales y reordena el layout

Extrae R, G, B por separado y luego convierte de HWC a CHW para PyTorch.

```python
R = arr[:, :, 0]
G = arr[:, :, 1]
B = arr[:, :, 2]
print(f"R shape: {R.shape}, mean: {R.mean():.1f}")
print(f"G shape: {G.shape}, mean: {G.mean():.1f}")
print(f"B shape: {B.shape}, mean: {B.mean():.1f}")

arr_chw = arr.transpose(2, 0, 1)
print(f"\nHWC shape: {arr.shape}")
print(f"CHW shape: {arr_chw.shape}")
```

Tres planos en escala de grises, uno por canal. CHW simplemente reordena los ejes; ninguna copia de datos es estrictamente necesaria cuando el layout de memoria lo permite.

### Paso 3: Conversiones a escala de grises y a HSV

Escala de grises por suma ponderada, y luego una conversión manual de RGB a HSV.

```python
def rgb_to_grayscale(rgb):
    weights = np.array([0.299, 0.587, 0.114], dtype=np.float32)
    return (rgb.astype(np.float32) @ weights).astype(np.uint8)

def rgb_to_hsv(rgb):
    rgb_f = rgb.astype(np.float32) / 255.0
    r, g, b = rgb_f[..., 0], rgb_f[..., 1], rgb_f[..., 2]
    cmax = np.max(rgb_f, axis=-1)
    cmin = np.min(rgb_f, axis=-1)
    delta = cmax - cmin

    h = np.zeros_like(cmax)
    mask = delta > 0
    argmax = np.argmax(rgb_f, axis=-1)
    rmax = mask & (argmax == 0)
    gmax = mask & (argmax == 1)
    bmax = mask & (argmax == 2)
    h[rmax] = ((g[rmax] - b[rmax]) / delta[rmax]) % 6
    h[gmax] = ((b[gmax] - r[gmax]) / delta[gmax]) + 2
    h[bmax] = ((r[bmax] - g[bmax]) / delta[bmax]) + 4
    h = h * 60.0

    s = np.divide(delta, cmax, out=np.zeros_like(delta), where=cmax > 0)
    v = cmax
    return np.stack([h, s, v], axis=-1)

gray = rgb_to_grayscale(arr)
hsv = rgb_to_hsv(arr)
print(f"gray shape: {gray.shape}, range: [{gray.min()}, {gray.max()}]")
print(f"hsv   shape: {hsv.shape}")
print(f"hue range: [{hsv[..., 0].min():.1f}, {hsv[..., 0].max():.1f}] degrees")
print(f"sat range: [{hsv[..., 1].min():.2f}, {hsv[..., 1].max():.2f}]")
print(f"val range: [{hsv[..., 2].min():.2f}, {hsv[..., 2].max():.2f}]")
```

El tono sale en grados, la saturación y el valor en [0, 1]. Eso coincide con la convención `hsv_full` de OpenCV.

### Paso 4: Normaliza, estandariza y reviértelo

Va de los bytes crudos al tensor exacto que espera un modelo preentrenado de ImageNet, y luego de vuelta.

```python
mean = np.array([0.485, 0.456, 0.406], dtype=np.float32)
std = np.array([0.229, 0.224, 0.225], dtype=np.float32)

def preprocess_imagenet(rgb_uint8):
    x = rgb_uint8.astype(np.float32) / 255.0
    x = (x - mean) / std
    x = x.transpose(2, 0, 1)
    return x

def deprocess_imagenet(chw_float32):
    x = chw_float32.transpose(1, 2, 0)
    x = x * std + mean
    x = np.clip(x * 255.0, 0, 255).astype(np.uint8)
    return x

x = preprocess_imagenet(arr)
print(f"preprocessed shape: {x.shape}     # (C, H, W)")
print(f"preprocessed dtype: {x.dtype}")
print(f"preprocessed mean per channel:  {x.mean(axis=(1, 2)).round(3)}")
print(f"preprocessed std  per channel:  {x.std(axis=(1, 2)).round(3)}")

roundtrip = deprocess_imagenet(x)
max_diff = np.abs(roundtrip.astype(int) - arr.astype(int)).max()
print(f"roundtrip max pixel diff: {max_diff}    # should be 0 or 1")
```

La media por canal debería quedar cerca de cero, la std cerca de uno. El par preprocesar/depreprocesar es exactamente lo que hace internamente cada llamada a torchvision `transforms.Normalize`.

### Paso 5: Redimensionado desde cero

El vecino más cercano redondea cada coordenada de salida a un píxel de origen. La interpolación bilineal encuentra los cuatro píxeles circundantes y los mezcla por distancia. Ambas implementaciones de abajo usan coordenadas alineadas con los extremos para que el primer y el último píxel de origen queden fijos.

```python
def resize_coordinates(source_length, target_length):
    if target_length == 1:
        return np.zeros(1, dtype=np.float32)
    return np.linspace(0, source_length - 1, target_length, dtype=np.float32)

def nearest_resize(image, target_height, target_width):
    y = np.rint(resize_coordinates(image.shape[0], target_height)).astype(int)
    x = np.rint(resize_coordinates(image.shape[1], target_width)).astype(int)
    return image[y[:, None], x[None, :]]

def bilinear_resize(image, target_height, target_width):
    y = resize_coordinates(image.shape[0], target_height)
    x = resize_coordinates(image.shape[1], target_width)
    y0 = np.floor(y).astype(int)
    x0 = np.floor(x).astype(int)
    y1 = np.minimum(y0 + 1, image.shape[0] - 1)
    x1 = np.minimum(x0 + 1, image.shape[1] - 1)
    wy = (y - y0)[:, None, None]
    wx = (x - x0)[None, :, None]

    source = image.astype(np.float32)
    top = source[y0[:, None], x0[None, :]] * (1 - wx)
    top += source[y0[:, None], x1[None, :]] * wx
    bottom = source[y1[:, None], x0[None, :]] * (1 - wx)
    bottom += source[y1[:, None], x1[None, :]] * wx
    result = top * (1 - wy) + bottom * wy
    return np.clip(np.rint(result), 0, 255).astype(image.dtype)

target_height = arr.shape[0] * 3
target_width = arr.shape[1] * 3
nearest = nearest_resize(arr, target_height, target_width)
bilinear = bilinear_resize(arr, target_height, target_width)

def local_roughness(x):
    gy = np.diff(x.astype(float), axis=0)
    gx = np.diff(x.astype(float), axis=1)
    return float(np.abs(gy).mean() + np.abs(gx).mean())

for name, out in [("nearest", nearest), ("bilinear", bilinear)]:
    print(f"{name:>8}  shape={out.shape}  roughness={local_roughness(out):6.2f}")
```

Nearest puntúa más alto en aspereza porque conserva los bordes duros. Bilinear es más suave porque cada píxel nuevo mezcla dos posiciones por eje. El material complementario ejecutable extiende la misma idea separable a cuatro vecinos por eje con un kernel cúbico Catmull-Rom, y luego imprime los tres resultados sin una biblioteca de imágenes.

## Úsalo

PyTorch realiza las mismas operaciones sobre tensores por lotes y asociados a un dispositivo. El código de abajo redimensiona el lado corto, toma un recorte central, estandariza cada canal y produce el tensor NCHW que espera un modelo preentrenado.

```python
import torch
import torch.nn.functional as F

image_hwc = torch.from_numpy(synthetic_rgb(256, 320))
batch = image_hwc.permute(2, 0, 1).unsqueeze(0).float() / 255.0

height, width = batch.shape[-2:]
scale = 256 / min(height, width)
resized_height = round(height * scale)
resized_width = round(width * scale)
batch = F.interpolate(
    batch,
    size=(resized_height, resized_width),
    mode="bilinear",
    align_corners=False,
    antialias=True,
)

top = (resized_height - 224) // 2
left = (resized_width - 224) // 2
batch = batch[:, :, top:top + 224, left:left + 224]

mean = torch.tensor([0.485, 0.456, 0.406]).view(1, 3, 1, 1)
std = torch.tensor([0.229, 0.224, 0.225]).view(1, 3, 1, 1)
batch = (batch - mean) / std

print(f"tensor dtype: {batch.dtype}")
print(f"batched shape: {tuple(batch.shape)}")
print(f"per-channel mean: {batch.mean(dim=(0, 2, 3)).tolist()}")
print(f"per-channel std:  {batch.std(dim=(0, 2, 3)).tolist()}")
```

Cuatro pasos, en este orden exacto: convertir los bytes a float e intercambiar HWC por NCHW, redimensionar el lado corto a 256, tomar un recorte central de 224x224, y luego restar la media de ImageNet y dividir por su desviación estándar. Invertir ese orden cambia en silencio lo que llega al modelo.

## Publícalo

Esta lección produce:

- `outputs/prompt-vision-preprocessing-audit.md` — un prompt que convierte cualquier model card o dataset card en una lista de verificación con las invariantes exactas de preprocesamiento que un equipo debe respetar.
- `outputs/skill-image-tensor-inspector.md` — una skill que, dado cualquier tensor o array con forma de imagen, informa el dtype, el layout, el rango y si parece crudo, normalizado o estandarizado.

## Ejercicios

1. **(Fácil)** Crea un array RGB `uint8` de 2x2 con cuatro colores distintos. Convierte de HWC a CHW y de vuelta, imprime ambas formas y demuestra que la ida y vuelta preserva cada valor.
2. **(Media)** Escribe `standardize(img, mean, std)` y su inversa para que juntas pasen una prueba `roundtrip_max_diff <= 1` sobre cualquier imagen uint8. Tus funciones deben funcionar con una sola imagen en HWC y con un lote en NCHW con la misma llamada.
3. **(Difícil)** Toma un tensor estandarizado según ImageNet de 3 canales y pásalo por una conv 1x1 que aprenda una mezcla ponderada de RGB hacia un único canal en escala de grises. Inicializa los pesos a `[0.299, 0.587, 0.114]`, congélalos y verifica que la salida coincide con tu `rgb_to_grayscale` manual dentro del error de punto flotante. ¿Qué otras transformaciones clásicas de espacios de color se pueden escribir como convoluciones 1x1?

## Términos Clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|----------------|----------------------|
| Píxel | "Un cuadrado de color" | Una muestra de intensidad de luz en una posición de la cuadrícula — tres números para color, uno para escala de grises |
| Canal | "El color" | Una de las cuadrículas espaciales paralelas apiladas en un tensor de imagen; último eje en HWC, primero en CHW |
| HWC / CHW | "La forma" | Ordenamientos de ejes para un tensor de imagen; disco y PIL usan HWC, PyTorch y cuDNN usan CHW |
| Normalizar | "Escalar la imagen" | Dividir por 255 para que los píxeles vivan en [0, 1] — necesario pero no suficiente |
| Estandarizar | "Centrar en cero" | Restar la media y dividir por la std por canal para que la distribución de entrada coincida con aquella con la que el modelo fue entrenado |
| Conversión a escala de grises | "Promediar los canales" | Una suma ponderada con coeficientes 0.299/0.587/0.114 que coincide con la percepción humana de luminancia |
| Interpolación | "Cómo el resize elige píxeles" | La regla que decide los valores de salida cuando la nueva cuadrícula no se alinea con la antigua — nearest para etiquetas, bilinear para entrenamiento, bicubic para pantalla |
| Relación de aspecto | "Ancho sobre alto" | La razón que distingue "redimensionar y rellenar" de "redimensionar y estirar" |

## Lecturas Adicionales

- [Charles Poynton — A Guided Tour of Color Space](https://web.archive.org/web/20251220000525/https://poynton.ca/PDFs/Guided_tour.pdf) — el tratamiento técnico más claro de por qué existen tantos espacios de color y cuándo importa cada uno
- [PyTorch Vision Transforms Docs](https://pytorch.org/vision/stable/transforms.html) — el pipeline completo de transformaciones que realmente compondrás en producción
- [How JPEG Works (Colt McAnlis)](https://www.youtube.com/watch?v=F1kYBnY6mwg) — un agudo recorrido visual del submuestreo de croma, la DCT y por qué JPEG codifica YCbCr en lugar de RGB
- [ImageNet Preprocessing Conventions (torchvision models)](https://pytorch.org/vision/stable/models.html) — la fuente de verdad para `mean=[0.485, 0.456, 0.406]` y por qué cada modelo del zoo lo espera