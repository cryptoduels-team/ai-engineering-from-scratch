# Detección de Puntos Clave y Estimación de Pose

> Una pose es un conjunto ordenado de puntos clave. Un detector de puntos clave es un regresor de mapas de calor. Todo lo demás es trabajo administrativo.

**Type:** Build
**Languages:** Python
**Prerequisites:** Phase 4 Lesson 06 (Detección), Phase 4 Lesson 07 (U-Net)
**Time:** ~45 minutos

## Objetivos de Aprendizaje

- Distinguir la estimación de pose top-down y bottom-up y explicar cuándo se usa cada una
- Regresar mapas de calor para K puntos clave con un objetivo gaussiano por punto clave y extraer las coordenadas de los puntos clave en la inferencia
- Explicar los Part Affinity Fields (PAFs) y cómo los pipelines bottom-up asocian los puntos clave en instancias
- Usar MediaPipe Pose o MMPose para estimación de puntos clave en producción y comprender su formato de salida

## El Problema

Las tareas de puntos clave se esconden bajo muchos nombres: pose humana (17 articulaciones del cuerpo), puntos faciales (68 o 478 puntos), mano (21 puntos), pose animal, pose de objetos robóticos, puntos de referencia anatómicos médicos. Todas ellas comparten la misma estructura: detectar K puntos discretos sobre un objeto y emitir sus coordenadas (x, y).

La estimación de pose es la base de la captura de movimiento, las apps de fitness, el análisis deportivo, el control por gestos, la animación, la prueba virtual de ropa en AR y el agarre robótico. El caso 2D está maduro; la pose 3D (estimar posiciones de articulaciones en coordenadas del mundo desde una sola cámara) es la frontera actual de investigación.

La pregunta de ingeniería es la escala. Una pose de una sola persona en una sola imagen es un problema de 20 ms. La pose multipersona en una multitud a 30 fps es un problema distinto con arquitecturas distintas.

## El Concepto

### Top-down vs bottom-up

```mermaid
flowchart LR
    subgraph TD["Top-down pipeline"]
        A1["Detect person boxes"] --> A2["Crop each box"]
        A2 --> A3["Per-box keypoint model<br/>(HRNet, ViTPose)"]
    end
    subgraph BU["Bottom-up pipeline"]
        B1["One pass over image"] --> B2["All keypoint heatmaps<br/>+ association field"]
        B2 --> B3["Group keypoints into<br/>instances (greedy matching)"]
    end

    style TD fill:#dbeafe,stroke:#2563eb
    style BU fill:#fef3c7,stroke:#d97706
```

- **Top-down** — detectar personas primero y luego ejecutar un modelo de puntos clave por persona en cada recorte. Máxima precisión; escala linealmente con el número de personas.
- **Bottom-up** — una pasada hacia adelante predice todos los puntos clave más un campo de asociación; agruparlos. Tiempo constante independientemente del tamaño de la multitud.

Top-down (HRNet, ViTPose) es el líder en precisión; bottom-up (OpenPose, HigherHRNet) es el líder en throughput para escenas multitudinarias.

### Regresión de mapas de calor

En lugar de regresar `(x, y)` directamente, se predice un mapa de calor `H x W` por punto clave con un blob gaussiano centrado en la ubicación real.

```math
\text{target}[k, y, x] = \exp\left(-\frac{(x - \mathit{cx}_k)^2 + (y - \mathit{cy}_k)^2}{2 \sigma^2}\right)
```

En la inferencia, el argmax de cada mapa de calor es la ubicación predicha del punto clave.

Por qué los mapas de calor funcionan mejor que la regresión directa: la estructura espacial de la red (mapa de características convolucional) se alinea de forma natural con la salida espacial. Los objetivos gaussianos también regularizan — un pequeño error de localización produce una pérdida pequeña, no cero.

### Localización subpíxel

El argmax produce coordenadas enteras. Para precisión subpíxel, se refina ajustando una parábola al argmax y sus vecinos, o desplazando el argmax hacia el vecino de mayor valor con `dx = 0.25 * (heatmap[y, x+1] - heatmap[y, x-1])` y lo mismo para `dy`, como hace el código.

### Part Affinity Fields (PAFs)

El truco de OpenPose para la asociación bottom-up. Para cada par de puntos clave conectados (p. ej., del hombro izquierdo al codo izquierdo), se predice un campo de 2 canales que codifica el vector unitario que apunta de uno al otro. Para asociar un hombro con su codo, se integra el PAF a lo largo de la línea que conecta los pares candidatos; el par con la integral más alta se empareja.

```
For each connection (limb):
  PAF channels: 2 (unit vector x, y)
  Line integral: sum over sample points of (PAF . line_direction)
  Higher integral = stronger match
```

Elegante y escala a tamaños de multitud arbitrarios sin recortes por persona.

### Keypoints de COCO

El conjunto de datos estándar de pose corporal: 17 puntos clave por persona, con PCK (Percentage of Correct Keypoints) y OKS (Object Keypoint Similarity) como métricas. OKS es el análogo de puntos clave del IoU y es lo que reporta el COCO mAP@OKS.

### 2D vs 3D

- **Pose 2D** — coordenadas de imagen; resuelta a calidad de producción (MediaPipe, HRNet, ViTPose).
- **Pose 3D** — coordenadas del mundo / de cámara; investigación activa. Enfoques comunes:
  - Elevar predicciones 2D a 3D con un MLP pequeño (VideoPose3D).
  - Regresión 3D directa desde la imagen (PyMAF, MHFormer).
  - Configuraciones multivista (CMU Panoptic) para ground truth.

```figure
cv3-pose-heatmap
```

## Constrúyelo

### Paso 1: Objetivo de mapa de calor gaussiano

```python
import numpy as np
import torch

def gaussian_heatmap(size, cx, cy, sigma=2.0):
    yy, xx = np.meshgrid(np.arange(size), np.arange(size), indexing="ij")
    return np.exp(-((xx - cx) ** 2 + (yy - cy) ** 2) / (2 * sigma ** 2)).astype(np.float32)

hm = gaussian_heatmap(64, 32, 32, sigma=2.0)
print(f"peak: {hm.max():.3f} at ({hm.argmax() % 64}, {hm.argmax() // 64})")
```

Los mapas de calor por punto clave apilados a lo largo del eje de canales dan el tensor objetivo completo.

### Paso 2: Cabeza de puntos clave pequeña

Un modelo estilo U-Net que produce K canales de mapas de calor.

```python
import torch.nn as nn
import torch.nn.functional as F

class TinyKeypointNet(nn.Module):
    def __init__(self, num_keypoints=4, base=16):
        super().__init__()
        self.down1 = nn.Sequential(nn.Conv2d(3, base, 3, 2, 1), nn.ReLU(inplace=True))
        self.down2 = nn.Sequential(nn.Conv2d(base, base * 2, 3, 2, 1), nn.ReLU(inplace=True))
        self.mid = nn.Sequential(nn.Conv2d(base * 2, base * 2, 3, 1, 1), nn.ReLU(inplace=True))
        self.up1 = nn.ConvTranspose2d(base * 2, base, 2, 2)
        self.up2 = nn.ConvTranspose2d(base, num_keypoints, 2, 2)

    def forward(self, x):
        h1 = self.down1(x)
        h2 = self.down2(h1)
        h3 = self.mid(h2)
        u1 = self.up1(h3)
        return self.up2(u1)
```

Entrada `(N, 3, H, W)`, salida `(N, K, H, W)`. La pérdida es MSE por píxel contra los objetivos gaussianos.

### Paso 3: Inferencia — extraer coordenadas de puntos clave

```python
def heatmap_to_coords(heatmaps):
    """
    heatmaps: (N, K, H, W)
    returns:  (N, K, 2) float coordinates in image pixels
    """
    N, K, H, W = heatmaps.shape
    hm = heatmaps.reshape(N, K, -1)
    idx = hm.argmax(dim=-1)
    ys = (idx // W).float()
    xs = (idx % W).float()
    return torch.stack([xs, ys], dim=-1)

coords = heatmap_to_coords(torch.randn(2, 4, 32, 32))
print(f"coords: {coords.shape}")  # (2, 4, 2)
```

Una línea en la inferencia. Para refinamiento subpíxel, interpolar alrededor del argmax.

### Paso 4: Conjunto de datos sintético de puntos clave

Simple: dibujar cuatro puntos en un lienzo blanco y aprender a predecirlos.

```python
def make_synthetic_sample(size=64):
    img = np.ones((3, size, size), dtype=np.float32)
    rng = np.random.default_rng()
    kps = rng.integers(8, size - 8, size=(4, 2))
    for cx, cy in kps:
        img[:, cy - 2:cy + 2, cx - 2:cx + 2] = 0.0
    hms = np.stack([gaussian_heatmap(size, cx, cy) for cx, cy in kps])
    return img, hms, kps
```

Suficientemente fácil para que un modelo pequeño aprenda en un minuto.

### Paso 5: Entrenamiento

```python
model = TinyKeypointNet(num_keypoints=4)
opt = torch.optim.Adam(model.parameters(), lr=3e-3)

for step in range(200):
    batch = [make_synthetic_sample() for _ in range(16)]
    imgs = torch.from_numpy(np.stack([b[0] for b in batch]))
    hms = torch.from_numpy(np.stack([b[1] for b in batch]))
    pred = model(imgs)
    # Upsample pred to full resolution
    pred = F.interpolate(pred, size=hms.shape[-2:], mode="bilinear", align_corners=False)
    loss = F.mse_loss(pred, hms)
    opt.zero_grad(); loss.backward(); opt.step()
```

## Úsalo

- **MediaPipe Pose** — el estimador de pose en producción de Google; ofrece runtimes WebGL + móviles con latencia menor a 10 ms.
- **MMPose** (OpenMMLab) — base de código de investigación exhaustiva; todas las arquitecturas SOTA con pesos preentrenados.
- **YOLOv8-pose** — la pose multipersona en tiempo real más rápida con una única pasada hacia adelante.
- **transformers HumanDPT / PoseAnything** — enfoques más recientes de visión-lenguaje para pose de vocabulario abierto (cualquier objeto, cualquier conjunto de puntos clave).

## Publícalo

Esta lección produce:

- `outputs/prompt-pose-stack-picker.md` — un prompt que elige MediaPipe / YOLOv8-pose / HRNet / ViTPose según la latencia, el tamaño de la multitud y la necesidad 2D vs 3D.
- `outputs/skill-heatmap-to-coords.md` — una skill que escribe la rutina subpíxel de conversión de mapa de calor a coordenadas que usan todos los modelos de pose en producción.

## Ejercicios

1. **(Fácil)** Entrena el modelo pequeño de puntos clave en el conjunto de datos sintético de 4 puntos. Reporta el error L2 medio entre los puntos clave predichos y los reales después de 200 pasos.
2. **(Medio)** Añade refinamiento subpíxel: dada la posición del argmax, ajusta una parábola 1D a lo largo de x e y a partir de los píxeles vecinos. Reporta la ganancia de precisión frente al argmax entero.
3. **(Difícil)** Construye un conjunto de datos sintético de 2 personas donde cada imagen muestre dos instancias del patrón de 4 puntos clave. Entrena un pipeline bottom-up con PAFs que predigan qué punto clave pertenece a qué instancia y evalúa con OKS.

## Términos Clave

| Término | Lo que dice la gente | Lo que en realidad significa |
|------|----------------|----------------------|
| Keypoint | "Un punto de referencia" | Un punto específico y ordenado sobre un objeto (articulación, esquina, característica) |
| Pose | "El esqueleto" | Un conjunto ordenado de puntos clave que pertenece a una instancia |
| Top-down | "Detectar y luego pose" | Pipeline de dos etapas: detector de personas + modelo de puntos clave por recorte; máxima precisión |
| Bottom-up | "Primero pose, luego agrupar" | Predicción de todos los puntos clave en una sola pasada + agrupamiento; tiempo constante respecto al tamaño de la multitud |
| Heatmap | "Objetivo gaussiano" | Tensor de H x W por punto clave con pico en la ubicación real; el objetivo de regresión preferido |
| PAF | "Part Affinity Field" | Campo de vectores unitarios de 2 canales que codifica las direcciones de las extremidades; se usa para agrupar puntos clave en instancias |
| OKS | "IoU de keypoints" | Object Keypoint Similarity; la métrica de COCO para pose |
| HRNet | "High-Resolution Net" | La arquitectura top-down dominante para puntos clave; conserva las características de alta resolución en todo el procesamiento |

## Lecturas Adicionales

- [OpenPose (Cao et al., 2017)](https://arxiv.org/abs/1812.08008) — bottom-up con PAFs; sigue siendo la mejor descripción del enfoque
- [HRNet (Sun et al., 2019)](https://arxiv.org/abs/1902.09212) — la arquitectura de referencia top-down
- [ViTPose (Xu et al., 2022)](https://arxiv.org/abs/2204.12484) — ViT puro como backbone de pose; SOTA actual en muchos benchmarks
- [MediaPipe Pose](https://developers.google.com/mediapipe/solutions/vision/pose_landmarker) — pose en tiempo real de producción; el stack desplegado más rápido en 2026