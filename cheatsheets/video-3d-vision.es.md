---
id: video-3d-vision
title: Video, Depth and 3D Vision
code: VD
subtitle: Muestrea fotogramas, modela el tiempo, representa escenas con NeRF y gaussianas, estima profundidad y sigue objetos.
hue: 190
sources: phases/04-computer-vision/12-video-understanding, phases/04-computer-vision/13-3d-vision-nerf, phases/04-computer-vision/22-3d-gaussian-splatting, phases/04-computer-vision/26-monocular-depth, phases/04-computer-vision/27-multi-object-tracking, phases/04-computer-vision/28-world-models-video-diffusion
source_hash: c86ac84265db2ca6
---

## Modelos de vídeo
type: concepts
from: phases/04-computer-vision/12-video-understanding/docs/en.md

- **2D + pool**: CNN por fotograma, promedio sobre el tiempo.
- **Conv 3D**: núcleos (T, H, W). Modela el movimiento.
- **I3D**: infla núcleos 2D a lo largo del tiempo.
- **(2+1)D**: conv espacial 2D, luego temporal 1D.
- **Dividida**: atención sobre el tiempo y luego sobre el espacio.
- **Uniforme**: T fotogramas repartidos. Opción por defecto de 2D+pool.
- **Denso**: ventana contigua aleatoria. Convs 3D.
- **Clip / exactitud de vídeo**: un clip o la media de clips.

## Modelos 3D, de profundidad o de seguimiento
type: concepts
from: phases/04-computer-vision/13-3d-vision-nerf/docs/en.md, phases/04-computer-vision/22-3d-gaussian-splatting/docs/en.md, phases/04-computer-vision/26-monocular-depth/docs/en.md, phases/04-computer-vision/27-multi-object-tracking/docs/en.md

- **NeRF**: un MLP es la escena. Horas de entrenamiento.
- **3DGS**: gaussianas explícitas. Minutos de entrenamiento.
- **Depth Anything V3**: relativo, DINOv2 congelado.
- **ZoeDepth**: métrico. Sensible a las intrínsecas.
- **Marigold**: profundidad por difusión. 10-50 pasos.
- **ByteTrack**: coches y personas a 30+ fps.
- **DeepSORT**: oclusión intensa, características ReID.
- **SAM 3.1 Multiplex**: multitudes de una clase.

## Seguimiento por detección
type: architecture
from: phases/04-computer-vision/27-multi-object-tracking/docs/en.md

```arch
node | frame | 1,1 | Fotograma t | vídeo de entrada | client
node | det | 2,1 | Detector | detecciones en t | model
node | assoc | 3,1 | Método húngaro | IoU, coseno y movimiento
node | upd | 4,1 | Actualización | trayectorias asociadas
node | prev | 1,2 | Trayectorias hasta t-1 | | store
node | kal | 2,2 | Filtro de Kalman | velocidad constante
node | born | 3,2 | Alta | nuevas trayectorias
node | age | 4,2 | Sin asociación | elimina tras N pasos
edge | frame | det |
edge | det | assoc | detecciones
edge | prev | kal |
edge | kal | assoc | cajas previstas
edge | assoc | upd | asociadas
edge | assoc | born | sin asociar
edge | assoc | age | sin asociar
```

## Fórmulas
type: concepts
from: phases/04-computer-vision/13-3d-vision-nerf/docs/en.md, phases/04-computer-vision/22-3d-gaussian-splatting/docs/en.md, phases/04-computer-vision/26-monocular-depth/docs/en.md, phases/04-computer-vision/27-multi-object-tracking/docs/en.md

- **PointNet**: $f(P) = \max_{p \in P} \mathrm{MLP}(p)$. El orden de los puntos no lo cambia.
- **Codificación posicional**: $\sin(2^l \pi p), \cos(2^l \pi p)$ hasta $L = 10$ niveles.
- **Render volumétrico**: $C = \sum_i T_i (1 - e^{-\sigma_i \delta_i}) c_i$, $T_i = e^{-\sum_{j<i} \sigma_j \delta_j}$
- **Forma 3DGS**: $\Sigma = R S S^T R^T$. En pantalla $\Sigma' = J W \Sigma W^T J^T$.
- **Píxel 3DGS**: $C = \sum_i \alpha_i T_i c_i$, $T_i = \prod_{j<i} (1 - \alpha_j)$
- **Proyección estenopeica**: $X = (u - c_x) d / f_x$, $Y = (v - c_y) d / f_y$, $Z = d$
- **AbsRel**: media de $|d_{pred} - d_{gt}| / d_{gt}$. Menor es mejor.
- **MOTA**: $1 - (FN + FP + \mathrm{IDSW}) / GT$

## Fotogramas, expansión de núcleos y (2+1)D
type: annotated-code
lang: python
from: phases/04-computer-vision/12-video-understanding/docs/en.md, phases/04-computer-vision/12-video-understanding/code/main.py

```python
idx = sample_uniform(num_frames_total, T)          # reparto uniforme
idx = sample_dense(num_frames_total, T)            # ventana contigua
model = FramePool(num_classes=10)                  # ResNet-18 por fotograma, media sobre T
x = torch.randn(2, 8, 3, 224, 224)                 # (N, T, 3, H, W)
conv2d = nn.Conv2d(3, 64, kernel_size=3, padding=1, bias=False)
conv3d = inflate_2d_to_3d(conv2d, time_kernel=3)   # repite en el tiempo y divide por 3
c = Conv2Plus1D(3, 64)                             # espacial y luego temporal
c(torch.randn(1, 3, 8, 56, 56))                    # misma entrada 3D que conv3d
```

## Renderizar un rayo NeRF
type: annotated-code
lang: python
from: phases/04-computer-vision/13-3d-vision-nerf/docs/en.md, phases/04-computer-vision/13-3d-vision-nerf/code/main.py

```python
y = positional_encoding(x, L=10)                   # (5, 3) a (5, 60)
t_vals = torch.linspace(2.0, 6.0, N)               # N = 64 muestras en el rayo
delta = torch.cat([t_vals[1:] - t_vals[:-1], torch.full_like(t_vals[:1], 1e10)])
alpha = 1.0 - torch.exp(-sigma * delta)            # opacidad de cada muestra
trans = torch.cumprod(torch.cat([torch.ones_like(alpha[..., :1]), 1.0 - alpha + 1e-10], dim=-1), dim=-1)[..., :-1]
weights = alpha * trans                            # transmitancia por opacidad
rendered = (weights.unsqueeze(-1) * rgb).sum(dim=-2)  # color del píxel
depth = (weights * t_vals).sum(dim=-1)             # profundidad a lo largo del rayo
```

## Métricas de profundidad y proyección
type: annotated-code
lang: python
from: phases/04-computer-vision/26-monocular-depth/docs/en.md, phases/04-computer-vision/26-monocular-depth/code/main.py

```python
aligned = align_scale_shift(pred, gt)              # ajusta a * pred + b para profundidad relativa
abs_rel_error(aligned, gt)                         # 0.05-0.1 en modelos de producción
delta_accuracy(pred, target, threshold=1.25)       # 0.9+ en el estado del arte
intr = (320.0, 320.0, 160.0, 120.0)                # fx, fy, cx, cy
pc = depth_to_point_cloud(depth, intr)             # (H, W, 3)
pipe = pipeline(task="depth-estimation", model="depth-anything/Depth-Anything-V2-Large-hf")
out = pipe(image)
depth_np = np.array(out["depth"])                  # escala de grises PIL a numpy
```

## IoU y asociación húngara
type: annotated-code
lang: python
from: phases/04-computer-vision/27-multi-object-tracking/docs/en.md, phases/04-computer-vision/27-multi-object-tracking/code/main.py

```python
iou = bbox_iou(track_boxes, det_boxes)             # (trayectorias, detecciones)
cost = 1 - iou
cost[iou < self.iou_threshold] = 1e6               # bloquea las coincidencias débiles
row, col = linear_sum_assignment(cost)             # coste total mínimo
for r, c in zip(row, col):
    if cost[r, c] < 1.0:
        self.tracks[r].update(det_boxes[c], frame)
self.tracks = [t for t in self.tracks if frame - t.last_frame <= self.max_age]
tracker = SimpleTracker()                          # iou_threshold=0.3, max_age=5
tracks = tracker.step(dets, f)                     # lista de (id, bbox)
```

## Comandos y exportaciones
type: command-table
from: phases/04-computer-vision/22-3d-gaussian-splatting/docs/en.md, phases/04-computer-vision/27-multi-object-tracking/docs/en.md

| Comando | Qué hace |
|---|---|
| `pip install nerfstudio gsplat` | Instala las herramientas 3DGS |
| `ns-download-data example` | Consigue un conjunto de datos de ejemplo |
| `ns-train splatfacto --data path/to/data` | Entrena 3DGS, 10-30 minutos en una RTX 4090 |
| `.ply` | Nube de gaussianas cruda. Portable, el archivo más grande |
| `.splat` | Formato cuantizado |
| `KHR_gaussian_splatting` | Estándar glTF entre visores |
| `UsdVolParticleField3DGaussianSplat` | Esquema OpenUSD |
| `model.track(source, tracker="bytetrack.yaml")` | YOLOv8 con ByteTrack |

## Valores por defecto y números
type: defaults
from: phases/04-computer-vision/12-video-understanding/docs/en.md, phases/04-computer-vision/13-3d-vision-nerf/docs/en.md, phases/04-computer-vision/22-3d-gaussian-splatting/docs/en.md, phases/04-computer-vision/26-monocular-depth/docs/en.md, phases/04-computer-vision/27-multi-object-tracking/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| Fotogramas por clip T | 8, 16, 32 o 64 | Más T, más señal y cómputo |
| `time_kernel` | 3 | Los pesos inflados se dividen por él |
| `L` de NeRF | 10 | La dirección usa `L_dir=4` |
| Muestras por rayo | 64 | t de 2.0 a 6.0 |
| Grado SH | 3 | 16 coeficientes por canal, 48 flotantes |
| Iteraciones 3DGS | ~30 000 | Crece de ~100k gaussianas a 1-5M |
| `iou_threshold` del tracker | 0.3 | Con `max_age=5` |
| Umbral delta | 1.25 | Fracción de píxeles dentro del 25% |

## Solución de problemas
type: troubleshooting
from: phases/04-computer-vision/12-video-understanding/docs/en.md, phases/04-computer-vision/13-3d-vision-nerf/docs/en.md, phases/04-computer-vision/26-monocular-depth/docs/en.md, phases/04-computer-vision/27-multi-object-tracking/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| "Open door" iguala a "close door" | El pooling temporal es invariante al orden | Usa conv 3D o (2+1)D |
| La normalización por lotes se rompe tras la inflación | Pesos sin escalar | Divide por `time_kernel` |
| NeRF se ve borroso | Sin codificación posicional | Añade características de Fourier |
| Orden correcto, metros equivocados | Modelo de profundidad relativa | Modelo métrico más intrínsecas |
| Profundidad incorrecta en vidrio, espejos | Superficies reflectantes | No confíes en esos píxeles |
| AbsRel alto en la salida de MiDaS | Escala y desplazamiento sin alinear | `align_scale_shift` primero |
| Cambios de ID cerca de multitudes | Asociación solo por IoU | Segundo pase de ByteTrack o ReID |
| Trayectoria perdida en una oclusión corta | Sin modelo de movimiento | Añade un paso de predicción de Kalman |

## Preguntas
type: qa
span: 2
from: phases/04-computer-vision/12-video-understanding/docs/en.md, phases/04-computer-vision/22-3d-gaussian-splatting/docs/en.md, phases/04-computer-vision/26-monocular-depth/docs/en.md, phases/04-computer-vision/27-multi-object-tracking/docs/en.md

- **¿Por qué 3DGS iguala la calidad de NeRF?** Ambos usan la misma ecuación de composición.
- **¿Por qué empezar con 2D + pool?** Reutiliza pesos de ImageNet. A menudo queda dentro de 5-10 puntos.
- **¿Qué métrica de seguimiento?** IDF1 para quién es quién. HOTA para deportes y comparaciones.
- **¿Qué no puede dar una sola imagen?** Escala absoluta sin intrínsecas, y geometría ocluida.
- **¿Por qué conservar cajas de baja confianza?** ByteTrack las casa en el segundo. Esto recupera oclusiones cortas.