# Comprensión de video — Modelado temporal

> Un video es una secuencia de imágenes más la física que las conecta. Todo modelo de video trata el tiempo como un eje adicional (convolución 3D), como una secuencia a la que atender (transformer), o como una característica que se extrae una vez y se agrupa (2D+pool).

**Tipo:** Aprender + Construir
**Lenguajes:** Python
**Prerrequisitos:** Fase 4 Lección 03 (CNNs), Fase 4 Lección 04 (Clasificación de imágenes)
**Tiempo:** ~45 minutos

## Objetivos de aprendizaje

- Distinguir los tres enfoques principales de modelado de video (2D+pool, convolución 3D, transformer espacio-temporal) y predecir sus compromisos entre costo y precisión
- Implementar muestreo de fotogramas, pooling temporal y un clasificador línea base 2D+pool en PyTorch
- Explicar por qué los kernels 3D "inflados" de I3D transfieren bien desde pesos de ImageNet y en qué se diferencia una conv factorizada (2+1)D
- Interpretar los datasets y métricas estándar de reconocimiento de acciones: Kinetics-400/600, UCF101, Something-Something V2; precisión top-1 a nivel de clip y de video

## El problema

Un video de 30 segundos a 30 fps son 900 imágenes. Ingenuamente, la clasificación de video es clasificación de imágenes ejecutada 900 veces seguida de algún tipo de agregación. Eso funciona cuando la acción es visible en casi todos los fotogramas (deportes, cocina, videos de ejercicio) y falla gravemente cuando la acción está definida por el movimiento en sí: "empujar algo de izquierda a derecha" se ve como dos objetos inmóviles en todos y cada uno de los fotogramas.

La pregunta central para toda arquitectura de video es: ¿cuándo se modela la estructura temporal y cómo? La respuesta lo determina todo — costo de cómputo, estrategia de preentrenamiento, si puedes reutilizar pesos de ImageNet, en qué datasets entrena el modelo.

Esta lección es deliberadamente más corta que las lecciones de imágenes estáticas. La maquinaria central de imágenes ya está en su lugar, y la comprensión de video se centra sobre todo en la historia temporal: muestreo, modelado y agregación.

## El concepto

### Las tres familias arquitectónicas

```mermaid
flowchart LR
    V["Clip de video<br/>(T fotogramas)"] --> A1["2D + pool<br/>ejecuta una CNN 2D por fotograma,<br/>promedia en el tiempo"]
    V --> A2["Conv 3D<br/>convoluciona sobre<br/>T x H x W"]
    V --> A3["Transformer<br/>espaciotemporal<br/>atención sobre<br/>tokens (t, h, w)"]

    A1 --> C["Logits"]
    A2 --> C
    A3 --> C

    style A1 fill:#dbeafe,stroke:#2563eb
    style A2 fill:#fef3c7,stroke:#d97706
    style A3 fill:#dcfce7,stroke:#16a34a
```

### 2D + pool

Toma una CNN 2D (ResNet, EfficientNet, ViT). Ejecútala de forma independiente en cada fotograma muestreado. Promedia (o aplica max-pool, o attention-pool) los embeddings por fotograma. Alimenta el vector agrupado a un clasificador.

Ventajas:
- El preentrenamiento de ImageNet se transfiere directamente.
- El más simple de implementar.
- Barato: T fotogramas * costo de inferencia de una sola imagen.

Desventajas:
- No puede modelar el movimiento. Acción = agregado de apariencias.
- El pooling temporal es invariante al orden; "abrir puerta" y "cerrar puerta" se ven igual.

Cuándo usarlo: tareas dominadas por la apariencia, transfer learning en datasets de video pequeños, líneas base iniciales.

### Convoluciones 3D

Reemplaza kernels 2D (H, W) por kernels 3D (T, H, W). La red convoluciona tanto en el espacio como en el tiempo. Familia temprana: C3D, I3D, SlowFast.

Truco de I3D: toma un modelo 2D preentrenado en ImageNet, "infla" cada kernel 2D copiándolo a lo largo de un nuevo eje temporal. Una conv 2D de 3x3 se convierte en una conv 3D de 3x3x3. Esto le da al modelo 3D pesos preentrenados fuertes en lugar de entrenar desde cero.

Ventajas:
- Modela el movimiento directamente.
- La inflación de I3D da transfer learning gratis.

Desventajas:
- Aproximadamente 3x los FLOPs de la red 2D ejecutada fotograma a fotograma, porque cada kernel de 3x3 se convierte en uno de 3x3x3.
- Los kernels temporales son pequeños; el movimiento de largo alcance necesita un enfoque de pirámide o de doble flujo.

Cuándo usarlo: reconocimiento de acciones donde el movimiento es la señal (Something-Something V2, Kinetics con clases dominadas por el movimiento).

### Transformers espacio-temporales

Tokeniza el video en una cuadrícula de parches espacio-temporales y atiende sobre todos ellos. TimeSformer, ViViT, Video Swin, VideoMAE.

Patrones de atención que importan:
- **Conjunta** — una gran atención sobre (t, h, w). Cuadrática en `T*H*W`; costosa.
- **Dividida** — dos atenciones por bloque: una sobre el tiempo, otra sobre el espacio. Escalado casi lineal.
- **Factorizada** — la atención temporal se alterna con la espacial entre bloques.

Ventajas:
- Precisión de vanguardia (SOTA) en todos los benchmarks principales.
- Transfiere desde transformers de imágenes (ViT) mediante la inflación de parches.
- Soporta video de contexto largo mediante atención dispersa.

Desventajas:
- Exigente en cómputo.
- Requiere una elección cuidadosa del patrón de atención o el tiempo de ejecución se dispara.

Cuándo usarlo: datasets grandes, comprensión de video de alta fidelidad, tareas multimodales de video+texto.

### Muestreo de fotogramas

Un clip de 10 segundos a 30 fps son 300 fotogramas; darle los 300 a cualquier modelo es un desperdicio. Estrategias estándar:

- **Muestreo uniforme** — elegir T fotogramas de manera uniforme a lo largo del clip. Predeterminado para 2D+pool.
- **Muestreo denso** — ventana contigua aleatoria de T fotogramas. Común para convoluciones 3D porque el movimiento requiere fotogramas vecinos.
- **Multi-clip** — muestrear múltiples ventanas de T fotogramas del mismo video, clasificar cada una y promediar las predicciones en tiempo de prueba.

T suele ser 8, 16, 32 o 64. Un T mayor = más señal temporal a mayor costo de cómputo.

### Evaluación

Dos niveles:
- **Precisión a nivel de clip** — el modelo ve un clip de T fotogramas y reporta top-k.
- **Precisión a nivel de video** — promedio de las predicciones a nivel de clip entre múltiples clips por video; más alta y más estable.

Reporta siempre ambos. Un modelo que obtiene 78% clip / 82% video depende fuertemente del promediado en tiempo de prueba; uno que obtiene 80% / 81% es más robusto por clip.

### Datasets que encontrarás

- **Kinetics-400 / 600 / 700** — el dataset de acciones de propósito general. 400k clips; URLs de YouTube (muchas ya inactivas).
- **Something-Something V2** — acciones definidas por el movimiento ("mover X de izquierda a derecha"). No puede resolverse con 2D+pool.
- **UCF-101**, **HMDB-51** — más antiguos, más pequeños, todavía se reportan.
- **AVA** — *localización* de acciones en espacio y tiempo; más difícil que la clasificación.

```figure
v4-video-temporal
```

## Constrúyelo

### Paso 1: Muestreador de fotogramas

Muestreadores uniforme y denso que funcionan sobre una lista de fotogramas (o un tensor de video).

```python
import numpy as np

def sample_uniform(num_frames_total, T):
    if num_frames_total <= T:
        return list(range(num_frames_total)) + [num_frames_total - 1] * (T - num_frames_total)
    step = num_frames_total / T
    return [int(i * step) for i in range(T)]


def sample_dense(num_frames_total, T, rng=None):
    rng = rng or np.random.default_rng()
    if num_frames_total <= T:
        return list(range(num_frames_total)) + [num_frames_total - 1] * (T - num_frames_total)
    start = int(rng.integers(0, num_frames_total - T + 1))
    return list(range(start, start + T))
```

Ambos devuelven `T` índices que usas para rebanar el tensor de video.

### Paso 2: Una línea base 2D+pool

Ejecuta una ResNet-18 2D sobre cada fotograma, aplica average-pool a las características y clasifica.

```python
import torch
import torch.nn as nn
from torchvision.models import resnet18, ResNet18_Weights

class FramePool(nn.Module):
    def __init__(self, num_classes=400, pretrained=True):
        super().__init__()
        weights = ResNet18_Weights.IMAGENET1K_V1 if pretrained else None
        backbone = resnet18(weights=weights)
        self.features = nn.Sequential(*(list(backbone.children())[:-1]))  # global avg pool kept
        self.head = nn.Linear(512, num_classes)

    def forward(self, x):
        # x: (N, T, 3, H, W)
        N, T = x.shape[:2]
        x = x.view(N * T, *x.shape[2:])
        feats = self.features(x).view(N, T, -1)
        pooled = feats.mean(dim=1)
        return self.head(pooled)

model = FramePool(num_classes=10)
x = torch.randn(2, 8, 3, 224, 224)
print(f"output: {model(x).shape}")
print(f"params: {sum(p.numel() for p in model.parameters()):,}")
```

Once millones de parámetros, preentrenado en ImageNet, se ejecuta por fotograma, promedia, clasifica. Esta línea base suele estar a menos de 5-10 puntos de los modelos 3D propiamente dichos en tareas dominadas por la apariencia — a veces mejor, porque reutiliza un backbone de ImageNet más fuerte.

### Paso 3: Una conv 3D inflada estilo I3D

Convierte una única conv 2D en una conv 3D repitiendo los pesos a lo largo de un nuevo eje temporal.

```python
def inflate_2d_to_3d(conv2d, time_kernel=3):
    out_c, in_c, kh, kw = conv2d.weight.shape
    weight_3d = conv2d.weight.data.unsqueeze(2)  # (out, in, 1, kh, kw)
    weight_3d = weight_3d.repeat(1, 1, time_kernel, 1, 1) / time_kernel
    conv3d = nn.Conv3d(in_c, out_c, kernel_size=(time_kernel, kh, kw),
                        padding=(time_kernel // 2, conv2d.padding[0], conv2d.padding[1]),
                        stride=(1, conv2d.stride[0], conv2d.stride[1]),
                        bias=False)
    conv3d.weight.data = weight_3d
    return conv3d

conv2d = nn.Conv2d(3, 64, kernel_size=3, padding=1, bias=False)
conv3d = inflate_2d_to_3d(conv2d, time_kernel=3)
print(f"2D weight shape:  {tuple(conv2d.weight.shape)}")
print(f"3D weight shape:  {tuple(conv3d.weight.shape)}")
x = torch.randn(1, 3, 8, 56, 56)
print(f"3D output shape:  {tuple(conv3d(x).shape)}")
```

La división por `time_kernel` mantiene las magnitudes de activación aproximadamente constantes — importante para no romper las estadísticas de batch-norm en la primera pasada.

### Paso 4: Conv factorizada (2+1)D

Divide una conv 3D en una conv 2D (espacial) y una 1D (temporal). Mismo campo receptivo, menos parámetros, mejor precisión en algunos benchmarks.

```python
class Conv2Plus1D(nn.Module):
    def __init__(self, in_c, out_c, kernel_size=3):
        super().__init__()
        mid_c = (in_c * out_c * kernel_size * kernel_size * kernel_size) \
                // (in_c * kernel_size * kernel_size + out_c * kernel_size)
        self.spatial = nn.Conv3d(in_c, mid_c, kernel_size=(1, kernel_size, kernel_size),
                                 padding=(0, kernel_size // 2, kernel_size // 2), bias=False)
        self.bn = nn.BatchNorm3d(mid_c)
        self.act = nn.ReLU(inplace=True)
        self.temporal = nn.Conv3d(mid_c, out_c, kernel_size=(kernel_size, 1, 1),
                                  padding=(kernel_size // 2, 0, 0), bias=False)

    def forward(self, x):
        return self.temporal(self.act(self.bn(self.spatial(x))))

c = Conv2Plus1D(3, 64)
x = torch.randn(1, 3, 8, 56, 56)
print(f"(2+1)D output: {tuple(c(x).shape)}")
```

Una red R(2+1)D completa es lo mismo que una ResNet-18 con cada conv de 3x3 reemplazada por `Conv2Plus1D`.

## Úsalo

Dos bibliotecas cubren el trabajo de video en producción:

- `torchvision.models.video` — R(2+1)D, MViT, Swin3D con pesos preentrenados en Kinetics. La misma API que los modelos de imágenes.
- `pytorchvideo` (Meta) — model zoo, data loaders para Kinetics / SSv2 / AVA, transformaciones estándar.

Para modelos de video visión-lenguaje (video captioning, video QA), usa `transformers` (`VideoMAE`, `VideoLLaMA`, `InternVideo`).

## Publícalo

Esta lección produce:

- `outputs/prompt-video-architecture-picker.md` — un prompt que elige 2D+pool / I3D / (2+1)D / transformer según apariencia vs. movimiento, tamaño del dataset y presupuesto de cómputo.
- `outputs/skill-frame-sampler-auditor.md` — una skill que inspecciona el sampler de un pipeline de video y señala errores comunes: índice off-by-one, muestreo desigual cuando `num_frames < T`, ausencia de recorte que preserva la relación de aspecto, etc.

## Ejercicios

1. **(Fácil)** Calcula los FLOPs (aproximados) de FramePool con T=8 frente a los de una ResNet 3D estilo I3D con T=8. Justifica por qué 2D+pool es 3-5x más barato.
2. **(Medio)** Genera un dataset de video sintético: pelotas aleatorias moviéndose en direcciones aleatorias, etiquetadas por la dirección del movimiento ("izquierda-a-derecha", "derecha-a-izquierda", "diagonal-hacia-arriba"). Entrena FramePool en él. Muestra que logra una precisión cercana al azar, demostrando que la apariencia por sí sola es insuficiente para tareas de movimiento.
3. **(Difícil)** Construye una R(2+1)D-18 reemplazando cada Conv2d de una ResNet-18 por `Conv2Plus1D`. Infla los pesos de la primera conv desde una ResNet-18 preentrenada en ImageNet. Entrena en el dataset de movimiento del ejercicio 2 y supera a FramePool.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|----------------|----------------------|
| 2D + pool | "Clasificador por fotograma" | Ejecutar una CNN 2D en cada fotograma muestreado, aplicar average-pool a las características a través del tiempo y clasificar |
| Convolución 3D | "Kernel espacio-temporal" | Kernel que convoluciona sobre (T, H, W); puede modelar el movimiento de forma nativa |
| Inflación | "Elevar pesos 2D a 3D" | Inicializar los pesos de la conv 3D repitiendo los pesos de una conv 2D a lo largo del nuevo eje temporal y luego dividir por kernel_T para preservar la escala de activación |
| (2+1)D | "Conv factorizada" | Divide la conv 3D en una 2D espacial + una 1D temporal; menos parámetros, una no linealidad extra entre ambas |
| Atención dividida | "Primero el tiempo, luego el espacio" | Bloque transformer con dos atenciones por capa: una sobre los tokens del mismo fotograma, otra sobre los tokens en la misma posición |
| Clip | "Ventana de T fotogramas" | Una subsecuencia muestreada de T fotogramas; la unidad que consume un modelo de video |
| Precisión clip vs. video | "Dos configuraciones de evaluación" | Clip = una muestra por video, video = promedio entre múltiples clips muestreados |
| Kinetics | "El ImageNet del video" | 400-700 clases de acciones, más de 300k clips de YouTube, el corpus estándar de preentrenamiento de video |

## Lecturas adicionales

- [I3D: Quo Vadis, Action Recognition (Carreira & Zisserman, 2017)](https://arxiv.org/abs/1705.07750) — introduce la inflación y el dataset Kinetics
- [R(2+1)D: A Closer Look at Spatiotemporal Convolutions (Tran et al., 2018)](https://arxiv.org/abs/1711.11248) — convolución factorizada, sigue siendo una línea base fuerte
- [TimeSformer: Is Space-Time Attention All You Need? (Bertasius et al., 2021)](https://arxiv.org/abs/2102.05095) — el primer video transformer fuerte
- [VideoMAE (Tong et al., 2022)](https://arxiv.org/abs/2203.12602) — preentrenamiento con autoencoder enmascarado para video; la receta de preentrenamiento dominante actual