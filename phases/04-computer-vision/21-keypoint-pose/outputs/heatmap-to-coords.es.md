---
name: skill-heatmap-to-coords
description: Escribe la rutina de mapa de calor a coordenadas subpíxel que usan todos los modelos de pose en producción
version: 1.0.0
phase: 4
lesson: 21
tags: [keypoint, pose, subpixel, inference]
---

# Mapa de calor a coordenadas

Convierte mapas de calor de puntos clave en bruto en coordenadas precisas a nivel subpíxel. La mejor mejora de exactitud al menor coste en todo pipeline de pose.

## Cuándo usarlo

- Desplegar un modelo de puntos clave basado en mapas de calor.
- Medir métricas de pose: OKS es extremadamente sensible a la precisión subpíxel.
- Portar código de pose de un framework a otro.

## Entradas

- `heatmaps`: tensor `(N, K, H, W)` de mapas de calor por punto clave del modelo.
- `confidence_threshold`: descarta los puntos clave cuyo pico esté por debajo de este valor.

## Pasos

1. **Argmax** en cada mapa de calor para encontrar la ubicación del pico entero.
2. **Desplazamiento por primera diferencia**: estima el desplazamiento subpíxel a partir de los píxeles vecinos. El coeficiente `0.25` es una heurística calibrada para mapas de calor gaussianos con `sigma >= 1`; para una recuperación subpíxel de principio, usa un ajuste cuadrático completo (DARK) o un ajuste gaussiano.

```
dx = 0.25 * sign(heatmap[y, x+1] - heatmap[y, x-1])
dy = 0.25 * sign(heatmap[y+1, x] - heatmap[y-1, x])
```

Para la variante DARK / cuadrática, aproxima con una cuadrática local:

```
dx = -0.5 * (heatmap[y, x+1] - heatmap[y, x-1])
        / (heatmap[y, x+1] - 2 * heatmap[y, x] + heatmap[y, x-1] + eps)
```

El ajuste cuadrático es más exacto en mapas de calor con picos; el desplazamiento basado en el signo es el valor por defecto más seguro cuando los mapas son ruidosos.

3. **Suma el desplazamiento** al pico entero.
4. **Confianza**: devuelve el valor del pico por punto clave; los clientes lo usan para enmascarar predicciones de baja confianza.
5. **Caso límite**: cuando el pico cae en el primer o el último píxel de un eje, uno de los vecinos está acotado; el desplazamiento colapsa a cero, que es el valor de reserva más seguro.

## Plantilla de salida

```python
import torch

def heatmap_to_coords_subpixel(heatmaps, threshold=0.2):
    N, K, H, W = heatmaps.shape
    flat = heatmaps.reshape(N, K, -1)
    conf, idx = flat.max(dim=-1)
    ys = (idx // W).float()
    xs = (idx % W).float()

    ys_int = ys.long()
    xs_int = xs.long()

    x_minus = (xs_int - 1).clamp(min=0)
    x_plus = (xs_int + 1).clamp(max=W - 1)
    y_minus = (ys_int - 1).clamp(min=0)
    y_plus = (ys_int + 1).clamp(max=H - 1)

    batch_idx = torch.arange(N).view(-1, 1).expand(-1, K)
    kp_idx = torch.arange(K).view(1, -1).expand(N, -1)

    dx_raw = (heatmaps[batch_idx, kp_idx, ys_int, x_plus]
              - heatmaps[batch_idx, kp_idx, ys_int, x_minus])
    dy_raw = (heatmaps[batch_idx, kp_idx, y_plus, xs_int]
              - heatmaps[batch_idx, kp_idx, y_minus, xs_int])
    dx = 0.25 * torch.sign(dx_raw)
    dy = 0.25 * torch.sign(dy_raw)

    at_left = xs_int == 0
    at_right = xs_int == (W - 1)
    at_top = ys_int == 0
    at_bottom = ys_int == (H - 1)
    dx = torch.where(at_left | at_right, torch.zeros_like(dx), dx)
    dy = torch.where(at_top | at_bottom, torch.zeros_like(dy), dy)

    refined_x = xs + dx
    refined_y = ys + dy
    coords = torch.stack([refined_x, refined_y], dim=-1)
    mask = conf >= threshold
    return coords, conf, mask
```

## Informe

```
[subpixel decode]
  keypoints:   K
  threshold:   <float>
  valid_rate:  fraction of keypoints above threshold
```

## Reglas

- Acota siempre los índices de vecinos al rango válido; los puntos clave fuera del borde tienen desplazamiento de diferencia cero pero no fallan.
- Devuelve la confianza junto a las coordenadas para que los clientes puedan enmascarar puntos de baja confianza.
- El refinamiento subpíxel solo ayuda cuando el mapa de calor es suave alrededor del pico: comprueba que el entrenamiento usó un objetivo gaussiano con sigma >= 1.
- Para resoluciones de mapa de calor muy pequeñas (< 48x48), considera reescalar el mapa al tamaño completo de la imagen antes de extraer coordenadas; el desplazamiento subpíxel escala con el stride.
