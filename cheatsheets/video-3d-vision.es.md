---
id: video-3d-vision
title: Video, Depth and 3D Vision
code: VD
subtitle: Sample frames, model time, render NeRFs and Gaussian splats, predict depth and track objects across frames.
hue: 190
sources: phases/04-computer-vision/12-video-understanding, phases/04-computer-vision/13-3d-vision-nerf, phases/04-computer-vision/22-3d-gaussian-splatting, phases/04-computer-vision/26-monocular-depth, phases/04-computer-vision/27-multi-object-tracking, phases/04-computer-vision/28-world-models-video-diffusion
source_hash: c86ac84265db2ca6
---

## Modelos de video
type: concepts
from: phases/04-computer-vision/12-video-understanding/docs/en.md

- **2D + pool**: CNN por frame, promedio sobre el tiempo.
- **Conv 3D**: kernels (T, H, W). Modela el movimiento.
- **I3D**: infla kernels 2D a lo largo del tiempo.
- **(2+1)D**: conv espacial 2D, luego temporal 1D.
- **Divided**: atención sobre el tiempo, luego el espacio.
- **Uniforme**: T frames repartidos. Default de 2D+pool.
- **Dense**: ventana contigua aleatoria. Convs 3D.
- **Clip / acc de video**: un clip o la media de clips.

## Elegir un modelo 3D, de profundidad o de tracking
type: concepts
from: phases/04-computer-vision/13-3d-vision-nerf/docs/en.md, phases/04-computer-vision/22-3d-gaussian-splatting/docs/en.md, phases/04-computer-vision/26-monocular-depth/docs/en.md, phases/04-computer-vision/27-multi-object-tracking/docs/en.md

- **NeRF**: un MLP es la escena. Horas de entrenamiento.
- **3DGS**: Gaussians explícitos. Minutos de entrenamiento.
- **Depth Anything V3**: relativo, DINOv2 congelado.
- **ZoeDepth**: métrico. Sensible a las intrínsecas.
- **Marigold**: profundidad por difusión. 10-50 pasos.
- **ByteTrack**: coches y personas a 30+ fps.
- **DeepSORT**: oclusión pesada, features ReID.
- **SAM 3.1 Multiplex**: multitudes de una clase.

## Tracking por detección
type: architecture
from: phases/04-computer-vision/27-multi-object-tracking/docs/en.md

```arch
node | frame | 1,1 | Frame t | video input | client
node | det | 2,1 | Detector | detections at t | model
node | assoc | 3,1 | Hungarian assignment | IoU, cosine, motion
node | upd | 4,1 | Update | matched tracks
node | prev | 1,2 | Tracks up to t-1 | | store
node | kal | 2,2 | Kalman predict | constant velocity
node | born | 3,2 | Birth | new tracks
node | age | 4,2 | Age unmatched | delete after N
edge | frame | det |
edge | det | assoc | detections
edge | prev | kal |
edge | kal | assoc | predicted boxes
edge | assoc | upd | matched
edge | assoc | born | unmatched detections
edge | assoc | age | unmatched tracks
```

## Fórmulas
type: concepts
from: phases/04-computer-vision/13-3d-vision-nerf/docs/en.md, phases/04-computer-vision/22-3d-gaussian-splatting/docs/en.md, phases/04-computer-vision/26-monocular-depth/docs/en.md, phases/04-computer-vision/27-multi-object-tracking/docs/en.md

- **PointNet**: $f(P) = \max_{p \in P} \mathrm{MLP}(p)$. El orden de los puntos no lo cambia.
- **Positional encoding**: $\sin(2^l \pi p), \cos(2^l \pi p)$ hasta $L = 10$ niveles.
- **Volume render**: $C = \sum_i T_i (1 - e^{-\sigma_i \delta_i}) c_i$, $T_i = e^{-\sum_{j<i} \sigma_j \delta_j}$
- **Forma 3DGS**: $\Sigma = R S S^T R^T$. En pantalla $\Sigma' = J W \Sigma W^T J^T$.
- **Píxel 3DGS**: $C = \sum_i \alpha_i T_i c_i$, $T_i = \prod_{j<i} (1 - \alpha_j)$
- **Lift pinhole**: $X = (u - c_x) d / f_x$, $Y = (v - c_y) d / f_y$, $Z = d$
- **AbsRel**: media de $|d_{pred} - d_{gt}| / d_{gt}$. Menor es mejor.
- **MOTA**: $1 - (FN + FP + \mathrm{IDSW}) / GT$

## Frames, inflation y (2+1)D
type: annotated-code
lang: python
from: phases/04-computer-vision/12-video-understanding/docs/en.md, phases/04-computer-vision/12-video-understanding/code/main.py

```python
idx = sample_uniform(num_frames_total, T)          # even spread
idx = sample_dense(num_frames_total, T)            # contiguous window
model = FramePool(num_classes=10)                  # ResNet-18 per frame, mean over T
x = torch.randn(2, 8, 3, 224, 224)                 # (N, T, 3, H, W)
conv2d = nn.Conv2d(3, 64, kernel_size=3, padding=1, bias=False)
conv3d = inflate_2d_to_3d(conv2d, time_kernel=3)   # repeat on time, divide by 3
c = Conv2Plus1D(3, 64)                             # spatial, then temporal
c(torch.randn(1, 3, 8, 56, 56))                    # same 3D input as conv3d
```

## Renderizar un rayo NeRF
type: annotated-code
lang: python
from: phases/04-computer-vision/13-3d-vision-nerf/docs/en.md, phases/04-computer-vision/13-3d-vision-nerf/code/main.py

```python
y = positional_encoding(x, L=10)                   # (5, 3) to (5, 60)
t_vals = torch.linspace(2.0, 6.0, N)               # N = 64 samples on the ray
delta = torch.cat([t_vals[1:] - t_vals[:-1], torch.full_like(t_vals[:1], 1e10)])
alpha = 1.0 - torch.exp(-sigma * delta)            # opacity of each sample
trans = torch.cumprod(torch.cat([torch.ones_like(alpha[..., :1]), 1.0 - alpha + 1e-10], dim=-1), dim=-1)[..., :-1]
weights = alpha * trans                            # transmittance times opacity
rendered = (weights.unsqueeze(-1) * rgb).sum(dim=-2)  # pixel colour
depth = (weights * t_vals).sum(dim=-1)             # depth along the ray
```

## Métricas de profundidad y lift
type: annotated-code
lang: python
from: phases/04-computer-vision/26-monocular-depth/docs/en.md, phases/04-computer-vision/26-monocular-depth/code/main.py

```python
aligned = align_scale_shift(pred, gt)              # fit a * pred + b for relative depth
abs_rel_error(aligned, gt)                         # 0.05-0.1 for production models
delta_accuracy(pred, target, threshold=1.25)       # 0.9+ for SOTA
intr = (320.0, 320.0, 160.0, 120.0)                # fx, fy, cx, cy
pc = depth_to_point_cloud(depth, intr)             # (H, W, 3)
pipe = pipeline(task="depth-estimation", model="depth-anything/Depth-Anything-V2-Large-hf")
out = pipe(image)
depth_np = np.array(out["depth"])                  # PIL grayscale to numpy
```

## IoU y asociación húngara
type: annotated-code
lang: python
from: phases/04-computer-vision/27-multi-object-tracking/docs/en.md, phases/04-computer-vision/27-multi-object-tracking/code/main.py

```python
iou = bbox_iou(track_boxes, det_boxes)             # (tracks, detections)
cost = 1 - iou
cost[iou < self.iou_threshold] = 1e6               # block weak matches
row, col = linear_sum_assignment(cost)             # minimum total cost
for r, c in zip(row, col):
    if cost[r, c] < 1.0:
        self.tracks[r].update(det_boxes[c], frame)
self.tracks = [t for t in self.tracks if frame - t.last_frame <= self.max_age]
tracker = SimpleTracker()                          # iou_threshold=0.3, max_age=5
tracks = tracker.step(dets, f)                     # list of (id, bbox)
```

## Comandos y exportaciones
type: command-table
from: phases/04-computer-vision/22-3d-gaussian-splatting/docs/en.md, phases/04-computer-vision/27-multi-object-tracking/docs/en.md

| Comando | Qué hace |
|---|---|
| `pip install nerfstudio gsplat` | Instala las herramientas 3DGS |
| `ns-download-data example` | Consigue un dataset de ejemplo |
| `ns-train splatfacto --data path/to/data` | Entrena 3DGS, 10-30 minutos en una RTX 4090 |
| `.ply` | Nube gaussiana cruda. Portable, el archivo mayor |
| `.splat` | Formato cuantizado |
| `KHR_gaussian_splatting` | Estándar glTF entre visores |
| `UsdVolParticleField3DGaussianSplat` | Schema OpenUSD |
| `model.track(source, tracker="bytetrack.yaml")` | YOLOv8 con ByteTrack |

## Valores por defecto y números
type: defaults
from: phases/04-computer-vision/12-video-understanding/docs/en.md, phases/04-computer-vision/13-3d-vision-nerf/docs/en.md, phases/04-computer-vision/22-3d-gaussian-splatting/docs/en.md, phases/04-computer-vision/26-monocular-depth/docs/en.md, phases/04-computer-vision/27-multi-object-tracking/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| Frames por clip T | 8, 16, 32, o 64 | Más T, más señal y compute |
| `time_kernel` | 3 | Los pesos inflados se dividen por él |
| `L` de NeRF | 10 | La dirección usa `L_dir=4` |
| Muestras por rayo | 64 | t de 2.0 a 6.0 |
| Grado SH | 3 | 16 coeficientes por canal, 48 floats |
| Iteraciones 3DGS | ~30 000 | Crece ~100k Gaussians a 1-5M |
| `iou_threshold` del tracker | 0.3 | Con `max_age=5` |
| Threshold delta | 1.25 | Fracción de píxeles dentro del 25% |

## Solución de problemas
type: troubleshooting
from: phases/04-computer-vision/12-video-understanding/docs/en.md, phases/04-computer-vision/13-3d-vision-nerf/docs/en.md, phases/04-computer-vision/26-monocular-depth/docs/en.md, phases/04-computer-vision/27-multi-object-tracking/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| "Open door" iguala a "close door" | El pooling temporal es invariante al orden | Usa conv 3D o (2+1)D |
| El BN se rompe tras la inflación | Pesos sin escalar | Divide por `time_kernel` |
| NeRF se ve borroso | Sin positional encoding | Añade Fourier features |
| Orden correcto, metros equivocados | Modelo de profundidad relativa | Modelo métrico más intrínsecas |
| Profundidad incorrecta en vidrio, espejos | Superficies reflectantes | No confíes en esos píxeles |
| AbsRel alto en salida MiDaS | Escala y shift sin alinear | `align_scale_shift` primero |
| ID switches cerca de multitudes | Asociación solo por IoU | Segundo pase de ByteTrack o ReID |
| Track perdido en oclusión corta | Sin modelo de movimiento | Añade un paso de predict de Kalman |

## Preguntas
type: qa
span: 2
from: phases/04-computer-vision/12-video-understanding/docs/en.md, phases/04-computer-vision/22-3d-gaussian-splatting/docs/en.md, phases/04-computer-vision/26-monocular-depth/docs/en.md, phases/04-computer-vision/27-multi-object-tracking/docs/en.md

- **¿Por qué 3DGS iguala la calidad de NeRF?** Ambos usan la misma ecuación de composición.
- **¿Por qué empezar con 2D + pool?** Reutiliza pesos de ImageNet. A menudo queda dentro de 5-10 puntos.
- **¿Qué métrica de tracking?** IDF1 para quién es quién. HOTA para deportes y comparaciones.
- **¿Qué no puede dar una sola imagen?** Escala absoluta sin intrínsecas, y geometría ocluida.
- **¿Por qué conservar cajas de baja confianza?** ByteTrack las casa en el segundo. Esto recupera oclusiones cortas.