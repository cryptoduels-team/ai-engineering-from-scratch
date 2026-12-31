---
name: skill-point-cloud-loader
description: Escribe un Dataset de PyTorch para archivos .ply / .pcd / .xyz con normalización, centrado y muestreo de puntos correctos
version: 1.0.0
phase: 4
lesson: 13
tags: [3d-vision, point-cloud, data-loading, pytorch]
---

# Cargador de nubes de puntos

Convierte una carpeta de archivos de escaneo 3D en un `Dataset` de PyTorch listo para entrenar.

## Cuándo usarlo

- Empezar un proyecto nuevo de clasificación / segmentación de nubes de puntos.
- Cambiar entre formatos `.ply`, `.pcd` y `.xyz`.
- Depurar un modelo que entrena sin error pero converge mal; a menudo la normalización del cargador de datos está mal.

## Entradas

- `data_root`: carpeta de archivos de nubes de puntos y un CSV opcional con etiquetas.
- `file_format`: ply | pcd | xyz | npy.
- `num_points`: tamaño de muestreo fijo, normalmente 1024 o 2048.
- `augmentation`: none | rotate | jitter | mixup.

## Política de normalización

Todo pipeline de producción de nubes de puntos aplica, en orden:

1. **Centrar** la nube: resta el centroide.
2. **Escalar** a esfera unitaria: divide por la máxima distancia al centro.
3. **Muestrear** `num_points` puntos. Si la nube tiene más, usa **muestreo de punto más lejano** (FPS) para una representación fiel de la forma o muestreo aleatorio por velocidad. Si tiene menos, repite puntos.
4. **Mezclar** el orden de los puntos (el orden no debería importar al modelo de todos modos, pero mezclar rompe dependencias accidentales del orden).

## Plantilla de salida

```python
import numpy as np
import torch
from torch.utils.data import Dataset

try:
    import open3d as o3d
    HAS_O3D = True
except ImportError:
    HAS_O3D = False

def _read_ply(path):
    if HAS_O3D:
        pc = o3d.io.read_point_cloud(path)
        return np.asarray(pc.points, dtype=np.float32)
    # Fallback: minimal ascii-ply reader
    ...

def _fps(points, k):
    idx = np.zeros(k, dtype=np.int64)
    dist = np.full(len(points), np.inf)
    seed = np.random.randint(len(points))
    idx[0] = seed
    for i in range(1, k):
        dist = np.minimum(dist, ((points - points[idx[i-1]]) ** 2).sum(axis=1))
        idx[i] = int(np.argmax(dist))
    return idx

def normalise(points):
    centre = points.mean(axis=0)
    points = points - centre
    scale = np.max(np.linalg.norm(points, axis=1))
    return points / max(scale, 1e-8)

class PointCloudDataset(Dataset):
    def __init__(self, files, labels, num_points=1024, augment=False):
        self.files = files
        self.labels = labels
        self.num_points = num_points
        self.augment = augment

    def __len__(self):
        return len(self.files)

    def __getitem__(self, i):
        pts = _read_ply(self.files[i])
        pts = normalise(pts)
        if len(pts) >= self.num_points:
            idx = _fps(pts, self.num_points)
            pts = pts[idx]
        else:
            reps = int(np.ceil(self.num_points / len(pts)))
            pts = np.tile(pts, (reps, 1))[:self.num_points]
        # Shuffle point order to break any accidental dependencies (especially
        # important when tiling repeats points in deterministic order).
        np.random.shuffle(pts)
        if self.augment:
            theta = np.random.uniform(0, 2 * np.pi)
            R = np.array([[np.cos(theta), 0, np.sin(theta)],
                          [0, 1, 0],
                          [-np.sin(theta), 0, np.cos(theta)]], dtype=np.float32)
            pts = pts @ R
            pts = pts + np.random.normal(0, 0.02, pts.shape).astype(np.float32)
        pts = np.ascontiguousarray(pts, dtype=np.float32)
        return torch.from_numpy(pts).transpose(0, 1), int(self.labels[i])
```

## Informe

```
[dataset]
  files:          <N>
  format:         <ply|pcd|xyz|npy>
  points_per_sample: <int>
  normalise:      centre + unit sphere
  sampling:       FPS | random
  augmentation:   <list>
```

## Reglas

- Centra siempre antes de escalar; invertir el orden cambia el significado de "esfera unitaria".
- Prefiere FPS al muestreo aleatorio para tareas de forma; el aleatorio vale para segmentación, donde todo punto importa de todos modos.
- Nunca aumentes datos durante la evaluación; solo durante el entrenamiento.
- Si los archivos de nube de puntos incluyen color o normales como canales extra, amplía el Dataset para devolver un tensor `(3 + C, num_points)`, no solo xyz.
