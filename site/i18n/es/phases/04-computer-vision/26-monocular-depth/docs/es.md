# Estimación de profundidad y geometría monocular

> Un mapa de profundidad es una imagen de un solo canal donde cada píxel es una distancia desde la cámara. Predecirlo a partir de un único fotograma RGB solía ser imposible sin estéreo ni LiDAR. En 2026, un codificador ViT congelado más una cabeza ligera queda a pocos puntos porcentuales de la ground truth.

**Type:** Build + Use
**Languages:** Python
**Prerequisites:** Fase 4 Lección 14 (ViT), Fase 4 Lección 17 (Visión autosupervisada), Fase 4 Lección 07 (U-Net)
**Time:** ~60 minutos

## Objetivos de aprendizaje

- Distinguir profundidad relativa y profundidad métrica, e indicar cuál resuelve cada modelo de producción (MiDaS, Marigold, Depth Anything V3, ZoeDepth)
- Usar Depth Anything V3 (backbone DINOv2) para predecir la profundidad de imágenes únicas arbitrarias sin calibración
- Explicar cómo es posible que la profundidad monocular funcione a partir de una sola imagen (pistas de perspectiva, gradientes de textura, priors aprendidos) y qué no puede recuperar (escala absoluta, geometría ocluida)
- Elevar detecciones 2D a puntos 3D usando un mapa de profundidad y las intrínsecas de una cámara estenopeica

## El problema

La profundidad es el eje que falta en la visión por computadora 2D. Dado el RGB, sabes dónde aparecen las cosas en el plano de la imagen; no sabes a qué distancia están. Los sensores de profundidad (montajes estéreo, LiDAR, tiempo de vuelo) resuelven esto directamente, pero son caros, frágiles y de rango limitado.

La estimación de profundidad monocular — predecir la profundidad a partir de un único fotograma RGB — solía producir resultados borrosos y poco fiables. Para 2026, los grandes codificadores preentrenados cambiaron eso: Depth Anything V3 usa un backbone DINOv2 congelado y produce mapas de profundidad que generalizan en dominios de interiores, exteriores, médicos y satelitales. Marigold replantea la profundidad como un problema de difusión condicional. ZoeDepth regresa distancias métricas reales.

La profundidad también es el puente entre la detección 2D y la comprensión 3D: multiplica los píxeles de una caja detectada por la profundidad y elevas el objeto 2D a una nube de puntos 3D. Ese es el núcleo de todo sistema de oclusión AR, de todo pipeline de evitación de obstáculos y de todo robot "recoge la taza".

## El concepto

### Profundidad relativa vs. métrica

- **Profundidad relativa** — valores `z` ordenados sin una unidad del mundo real. "El píxel A está más cerca que el píxel B, pero la razón entre las distancias no está anclada a metros."
- **Profundidad métrica** — distancia absoluta en metros desde la cámara. Requiere que el modelo haya aprendido la relación estadística entre las pistas de la imagen y la distancia real.

MiDaS y Depth Anything V3 producen profundidad relativa. Marigold produce profundidad relativa. ZoeDepth, UniDepth y Metric3D producen profundidad métrica. Los modelos métricos son sensibles a las intrínsecas de la cámara; los modelos relativos no.

### El patrón codificador-decodificador

```mermaid
flowchart LR
    IMG["Image (H x W x 3)"] --> ENC["Frozen ViT encoder<br/>(DINOv2 / DINOv3)"]
    ENC --> FEATS["Dense features<br/>(H/14, W/14, d)"]
    FEATS --> DEC["Depth decoder<br/>(conv upsampler,<br/>DPT-style)"]
    DEC --> DEPTH["Depth map<br/>(H, W, 1)"]

    style ENC fill:#dbeafe,stroke:#2563eb
    style DEC fill:#fef3c7,stroke:#d97706
    style DEPTH fill:#dcfce7,stroke:#16a34a
```

Depth Anything V3 congela el codificador y entrena solo el decodificador estilo DPT. El codificador aporta características ricas; el decodificador las interpola de vuelta a la resolución de la imagen y regresa la profundidad.

### Por qué una sola imagen produce profundidad

Una imagen 2D contiene muchas pistas monoculares que se correlacionan con la profundidad:

- **Perspectiva** — las líneas paralelas en 3D convergen en 2D.
- **Gradiente de textura** — las superficies lejanas tienen una textura más pequeña y densa.
- **Orden de oclusión** — los objetos más cercanos ocluyen a los más lejanos.
- **Constancia del tamaño** — los objetos conocidos (coches, humanos) dan una escala aproximada.
- **Perspectiva atmosférica** — los objetos distantes se ven más brumosos y azulados en escenas de exteriores.

Un ViT entrenado con miles de millones de imágenes interioriza estas pistas. Con suficientes datos y un backbone potente, la profundidad monocular alcanza una precisión razonable sin ninguna supervisión 3D explícita.

### Lo que la profundidad monocular no puede hacer

- **Escala métrica absoluta** sin las intrínsecas o sin un objeto conocido en la escena. La red puede predecir "la taza está al doble de distancia que la cuchara" sin saber si la taza está a 1 m o a 10 m.
- **Geometría ocluida** — la parte trasera de una silla no se ve y no se puede inferir de forma fiable.
- **Superficies realmente sin textura / reflectantes** — espejos, vidrio, paredes uniformes. La red reporta una profundidad plausible pero errónea.

### Depth Anything V3 en 2026

- DINOv2 ViT-L/14 vanilla como codificador (congelado).
- Decodificador DPT.
- Entrenado con pares de imágenes con pose de fuentes diversas (sin necesidad de supervisión explícita de profundidad más allá de la consistencia fotométrica).
- Predice geometría espacialmente consistente a partir de **un número arbitrario de entradas visuales, con o sin poses de cámara conocidas**.
- SOTA en profundidad monocular, geometría desde cualquier vista, renderizado visual y estimación de pose de cámara.

Este es el modelo drop-in al que recurrir cuando necesites profundidad en 2026.

### Marigold — difusión para profundidad

Marigold (Ke et al., CVPR 2024) replantea la estimación de profundidad como difusión condicional de imagen a imagen. Condicionamiento: RGB. Objetivo: mapa de profundidad. Usa un U-Net de Stable Diffusion 2 preentrenado como backbone. Los mapas de profundidad de salida son excepcionalmente nítidos en los bordes de los objetos. Contrapartida: inferencia más lenta que la de los modelos feed-forward (10-50 pasos de eliminación de ruido).

### Intrínsecas y la cámara estenopeica

Para elevar un píxel `(u, v)` con profundidad `d` a un punto 3D `(X, Y, Z)` en coordenadas de cámara:

```math
\begin{aligned}
f_x, f_y, c_x, c_y &= \text{camera intrinsics} \\
X &= (u - c_x) \cdot d / f_x \\
Y &= (v - c_y) \cdot d / f_y \\
Z &= d
\end{aligned}
```

Las intrínsecas provienen de los metadatos EXIF, de un patrón de calibración o de un estimador monocular de intrínsecas (Perspective Fields, UniDepth). Sin intrínsecas, aún puedes renderizar una nube de puntos asumiendo un FOV de 60-70° y un punto principal en el centro de la imagen. Eso sirve para visualización, no para medición.

### Evaluación

Dos métricas estándar:

- **AbsRel** (error relativo absoluto): `mean(|d_pred - d_gt| / d_gt)`. Más bajo es mejor. 0.05-0.1 para modelos de producción.
- **delta < 1.25** (precisión de umbral): fracción de píxeles donde `max(d_pred/d_gt, d_gt/d_pred) < 1.25`. Más alto es mejor. 0.9+ para SOTA.

Para la profundidad relativa (Depth Anything V3, MiDaS), la evaluación usa versiones invariantes a escala y desplazamiento de ambas métricas.

```figure
depth-sweep
```

## Constrúyelo

### Paso 1: Métricas de profundidad

```python
import torch

def abs_rel_error(pred, target, mask=None):
    if mask is not None:
        pred = pred[mask]
        target = target[mask]
    return (torch.abs(pred - target) / target.clamp(min=1e-6)).mean().item()


def delta_accuracy(pred, target, threshold=1.25, mask=None):
    if mask is not None:
        pred = pred[mask]
        target = target[mask]
    ratio = torch.maximum(pred / target.clamp(min=1e-6), target / pred.clamp(min=1e-6))
    return (ratio < threshold).float().mean().item()
```

Enmascara siempre los píxeles de profundidad no válidos (cero, NaN, saturados) antes de evaluar.

### Paso 2: Alineación de escala y desplazamiento

Para los modelos de profundidad relativa, alinea la predicción con la ground truth antes de calcular las métricas. Ajuste por mínimos cuadrados de `a * pred + b = target`:

```python
def align_scale_shift(pred, target, mask=None):
    if mask is not None:
        p = pred[mask]
        t = target[mask]
    else:
        p = pred.flatten()
        t = target.flatten()
    A = torch.stack([p, torch.ones_like(p)], dim=1)
    coeffs, *_ = torch.linalg.lstsq(A, t.unsqueeze(-1))
    a, b = coeffs[:2, 0]
    return a * pred + b
```

Ejecuta `align_scale_shift` antes de `abs_rel_error` cuando evalúes MiDaS / Depth Anything.

### Paso 3: Elevar la profundidad a una nube de puntos

```python
import numpy as np

def depth_to_point_cloud(depth, intrinsics):
    H, W = depth.shape
    fx, fy, cx, cy = intrinsics
    v, u = np.meshgrid(np.arange(H), np.arange(W), indexing="ij")
    z = depth
    x = (u - cx) * z / fx
    y = (v - cy) * z / fy
    return np.stack([x, y, z], axis=-1)


depth = np.random.uniform(0.5, 4.0, (240, 320))
intr = (320.0, 320.0, 160.0, 120.0)
pc = depth_to_point_cloud(depth, intr)
print(f"point cloud shape: {pc.shape}  (H, W, 3)")
```

Una función, toda aplicación que eleve a 3D. Exporta la nube de puntos a `.ply` y ábrela en MeshLab o CloudCompare.

### Paso 4: Prueba de humo con una escena de profundidad sintética

```python
def synthetic_depth(size=96):
    yy, xx = np.meshgrid(np.arange(size), np.arange(size), indexing="ij")
    # Floor: linear gradient from near (top) to far (bottom)
    depth = 1.0 + (yy / size) * 4.0
    # Box in the middle: closer
    mask = (np.abs(xx - size / 2) < size / 6) & (np.abs(yy - size * 0.6) < size / 6)
    depth[mask] = 2.0
    return depth.astype(np.float32)


gt = torch.from_numpy(synthetic_depth(96))
pred = gt + 0.3 * torch.randn_like(gt)  # simulated prediction
aligned = align_scale_shift(pred, gt)
print(f"before align  absRel = {abs_rel_error(pred, gt):.3f}")
print(f"after align   absRel = {abs_rel_error(aligned, gt):.3f}")
```

### Paso 5: Uso de Depth Anything V2 (referencia)

```python
import numpy as np
from transformers import pipeline
from PIL import Image

pipe = pipeline(task="depth-estimation", model="depth-anything/Depth-Anything-V2-Large-hf")

image = Image.open("street.jpg").convert("RGB")
out = pipe(image)
depth_np = np.array(out["depth"])
```

Tres líneas. `out["depth"]` es una imagen en escala de grises de PIL; conviértela a numpy para hacer los cálculos. Depth Anything 3 (noviembre de 2025) no se carga a través de este pipeline. Trae su propio paquete `depth_anything_3`: `DepthAnything3.from_pretrained("depth-anything/DA3MONO-LARGE")` carga el modelo monocular relativo, y `model.inference(images).depth` devuelve un arreglo de profundidad `[N, H, W]`.

## Úsalo

- **Depth Anything V3** (Meta AI / ByteDance, 2024-2026) — el predeterminado para profundidad relativa. El modelo con backbone ViT-large más rápido en producción.
- **Marigold** (ETH, 2024) — la mejor calidad visual, inferencia lenta.
- **UniDepth** (ETH, 2024) — profundidad métrica con estimación de las intrínsecas de la cámara.
- **ZoeDepth** (Intel, 2023) — profundidad métrica; más antiguo, aún fiable.
- **MiDaS v3.1** — legado pero estable; buena línea base para comparar.

Patrón de integración típico:

1. Llega un fotograma RGB.
2. El modelo de profundidad produce un mapa de profundidad.
3. El detector produce cajas.
4. Eleva los centroides de las cajas a 3D mediante la profundidad; combínalos con la nube de puntos si la hay.
5. Aguas abajo: oclusión AR, planificación de rutas, estimación del tamaño de objetos, sustitución del estéreo.

Para uso en tiempo real, Depth Anything V2 Small (cuantizado en INT8) alcanza ~30 fps en una GPU de consumo a 518x518.

## Despliégalo

Esta lección produce:

- `outputs/prompt-depth-model-picker.md` — elige entre Depth Anything V3, Marigold, UniDepth y MiDaS según la latencia, la necesidad de profundidad métrica frente a relativa y el tipo de escena.
- `outputs/skill-depth-to-pointcloud.md` — una skill que construye nubes de puntos a partir de mapas de profundidad, con manejo correcto de las intrínsecas y exportación a `.ply`.

## Ejercicios

1. **(Fácil)** Ejecuta Depth Anything V2 sobre 10 imágenes cualesquiera de tu escritorio. Guarda la profundidad como imágenes PNG en escala de grises y revísalas. Identifica un objeto cuya profundidad predicha parezca incorrecta y explica por qué las pistas monoculares fallaron.
2. **(Medio)** Dado RGB + profundidad de Depth Anything V2, eleva a una nube de puntos y renderiza con `open3d`. Compara dos escenas (interior / exterior) y anota cuál se ve más creíble.
3. **(Difícil)** Toma cinco pares de imágenes que difieran solo en la posición de un objeto conocido (p. ej., una botella movida 30 cm más cerca). Usa UniDepth para predecir la profundidad métrica en ambas. Reporta el delta de distancia predicho frente a los 30 cm reales.

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|----------------------|----------------------|
| Profundidad monocular | "Profundidad de una sola imagen" | Estimación de profundidad a partir de un solo fotograma RGB, sin estéreo ni LiDAR |
| Profundidad relativa | "Profundidad ordenada" | Valores z ordenados sin unidades del mundo real |
| Profundidad métrica | "Distancia absoluta" | Profundidad en metros; requiere calibración o un modelo entrenado con supervisión métrica |
| AbsRel | "Error relativo absoluto" | Media de $\lvert d_{\text{pred}} - d_{\text{gt}} \rvert / d_{\text{gt}}$; métrica estándar de profundidad |
| Precisión delta | "delta < 1.25" | Fracción de píxeles con predicción dentro del 25% de la ground truth |
| Cámara estenopeica | "fx, fy, cx, cy" | El modelo de cámara usado para elevar (u, v, d) a (X, Y, Z) |
| DPT | "Dense Prediction Transformer" | El decodificador basado en convoluciones usado sobre codificadores ViT congelados para profundidad |
| Backbone DINOv2 | "La razón por la que funciona" | Características autosupervisadas que generalizan entre dominios sin etiquetas de profundidad |

## Lecturas adicionales

- [Página del paper de Depth Anything V3](https://depth-anything.github.io/) — SOTA en profundidad monocular con codificador DINOv2
- [Marigold (Ke et al., CVPR 2024)](https://marigoldmonodepth.github.io/) — estimación de profundidad basada en difusión
- [UniDepth (Piccinelli et al., 2024)](https://arxiv.org/abs/2403.18913) — profundidad métrica con intrínsecas
- [MiDaS v3.1 (Intel ISL)](https://github.com/isl-org/MiDaS) — la línea base canónica de profundidad relativa
- [Post de blog de DINOv3 (Meta)](https://ai.meta.com/blog/dinov3-self-supervised-vision-model/) — la familia de codificadores que eleva la precisión de la profundidad