---
name: skill-depth-to-pointcloud
description: Construye nubes de puntos a partir de mapas de profundidad con manejo correcto de intrínsecos y exportación a .ply
version: 1.0.0
phase: 4
lesson: 26
tags: [depth, point-cloud, 3d, intrinsics]
---

# De profundidad a nube de puntos

Convierte un mapa de profundidad más una imagen en color en una nube de puntos con color, exportable para visualización o trabajo 3D posterior.

## Cuándo usarlo

- Visualizar predicciones de profundidad como una escena 3D real.
- Arrancar una reconstrucción 3D dispersa a partir de una sola imagen.
- Producir entrada para entrenamiento 3DGS cuando SfM falla.
- Comparar la profundidad predicha frente a la verdad de referencia del LiDAR.

## Entradas

- `depth`: array de numpy `(H, W)` de profundidades en las mismas unidades que quieres en la salida (se recomienda metros).
- `rgb`: array de numpy `(H, W, 3)` de colores (uint8 o float32 [0, 1]).
- `intrinsics`: `(fx, fy, cx, cy)` en unidades de píxel.
- Opcional `depth_scale`: multiplicador para convertir las unidades de profundidad predicha a metros.

## Pipeline

1. **Valida**: la profundidad debe ser positiva y finita en todo lo que planees incluir. Enmascara los píxeles inválidos.
2. **Eleva**: `X = (u - cx) * d / fx`, `Y = (v - cy) * d / fy`, `Z = d` por píxel.
3. **Empareja** con RGB: cada punto 3D recibe una terna `(r, g, b)` del píxel correspondiente.
4. **Exporta**: PLY (portable), `.xyz` (ligero), `.pcd` (nativo de Open3D), `.las`/`.laz` (geoespacial).

## Plantilla de implementación

```python
import numpy as np

def depth_to_point_cloud(depth, intrinsics, depth_scale=1.0, min_depth=0.1, max_depth=100.0):
    H, W = depth.shape
    fx, fy, cx, cy = intrinsics
    v, u = np.meshgrid(np.arange(H), np.arange(W), indexing="ij")
    z = depth.astype(np.float32) * depth_scale
    valid = (z > min_depth) & (z < max_depth) & np.isfinite(z)
    x = (u - cx) * z / fx
    y = (v - cy) * z / fy
    points = np.stack([x, y, z], axis=-1)
    return points, valid


def write_ply(path, points, colors=None, valid_mask=None):
    p = points.reshape(-1, 3)
    if valid_mask is not None:
        p = p[valid_mask.flatten()]
    lines = [
        "ply",
        "format ascii 1.0",
        f"element vertex {p.shape[0]}",
        "property float x", "property float y", "property float z",
    ]
    if colors is not None:
        c = colors.reshape(-1, 3).astype(np.uint8)
        if valid_mask is not None:
            c = c[valid_mask.flatten()]
        lines += ["property uchar red", "property uchar green", "property uchar blue"]
    lines.append("end_header")
    with open(path, "w") as f:
        f.write("\n".join(lines) + "\n")
        if colors is not None:
            for pt, col in zip(p, c):
                f.write(f"{pt[0]:.4f} {pt[1]:.4f} {pt[2]:.4f} {col[0]} {col[1]} {col[2]}\n")
        else:
            for pt in p:
                f.write(f"{pt[0]:.4f} {pt[1]:.4f} {pt[2]:.4f}\n")
```

## Informe

```
[export]
  input depth shape:  (H, W)
  valid points:       <N> of <H*W>
  output format:      ply | xyz | pcd | las
  coordinate system:  camera (+X right, +Y down, +Z forward)
  scale:              metres | millimetres | normalised
```

## Reglas

- Enmascara siempre la profundidad inválida (cero, NaN, inf, saturada); incluirla produce una nube de puntos basura en el origen.
- Para predicción de un modelo de profundidad relativa, NO exportes como métrico; antepone `relative_` al nombre del archivo de salida para señalar la convención.
- Mantén consistente la convención de coordenadas de cámara (OpenCV: +X derecha, +Y abajo, +Z adelante). Cambia los signos si la herramienta posterior espera OpenGL (+Y arriba).
- Para escenas densas (> 1M puntos), ofrece un parámetro de submuestreo; los archivos PLY de más de 500 MB son incómodos de cargar en todas partes.
- Nunca recortes la profundidad en silencio para producir una salida "razonable"; recorta explícitamente con umbrales advertidos para que los usuarios sepan qué se descartó.
