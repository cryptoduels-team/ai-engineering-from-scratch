---
name: skill-image-tensor-inspector
description: Inspecciona cualquier tensor o array con forma de imagen y reporta dtype, layout, rango y si parece crudo, normalizado o estandarizado
version: 1.0.0
phase: 4
lesson: 1
tags: [computer-vision, debugging, preprocessing, tensors]
---

# Inspector de tensores de imagen

Skill de diagnóstico para cualquier punto de un pipeline de visión donde sostienes un array con forma de imagen y necesitas saber exactamente en qué estado está.

## Cuándo usarla

- Un modelo preentrenado devuelve predicciones basura y sospechas del preprocesamiento.
- Migras un pipeline entre OpenCV y torchvision y el orden de canales no está claro.
- Apilas capas de varios frameworks y el eje de lote no deja de aparecer en el lugar equivocado.
- Depuras un bucle de entrenamiento en el que la pérdida está atascada en `log(num_classes)`.

## Entradas

- `x`: cualquier array-like de 2, 3 o 4 dimensiones (NumPy, PyTorch, JAX).
- Opcional `expected`: un diccionario de invariantes contra el que contrastar, p. ej. `{"layout": "CHW", "range": "standardized"}`.

## Pasos

1. **Resolver backend** — detecta si `x` es NumPy, Torch o JAX. Convierte a NumPy para inspeccionar sin alterar el original.

2. **Clasificar el rango**:
   - rango 2 -> imagen de un solo canal (H, W).
   - rango 3 -> `HWC` si el último eje es 1, 3 o 4 y es estrictamente menor que los otros dos; en caso contrario, `CHW`.
   - rango 4 -> prefiere `NCHW` si el eje 1 está en {1, 3, 4} **y** o bien el eje 2 o el eje 3 es mayor que 16; en caso contrario, prefiere `NHWC`. La comprobación simple del eje 1 clasifica mal los lotes NHWC de imágenes pequeñas como `(3, 4, 224, 3)`.
   - Marca siempre los casos ambiguos (p. ej. `(1, 3, 3, 3)`) como `ambiguous` en lugar de adivinar; exige que quien llama proporcione `expected`.

3. **Clasificar dtype y rango**:
   - `uint8` en [0, 255] -> `raw`.
   - `float*` con min >= 0 y max <= 1.01 -> `normalized`.
   - `float*` con min < 0 y |mean| < 0.5 y 0.5 <= std <= 1.5 -> `standardized`.
   - Cualquier otro caso -> `unusual`, imprime el histograma.

4. **Estadísticas por canal** — reporta media y desviación estándar por canal. Compara con la media/desviación de ImageNet si el array parece estandarizado y muestra una confianza de coincidencia.

5. **Informe** en este bloque exacto:

```
[inspector]
  backend:   numpy | torch | jax
  rank:      2 | 3 | 4
  layout:    HW | HWC | CHW | NHWC | NCHW
  dtype:     <dtype>
  shape:     <shape>
  range:     raw | normalized | standardized | unusual
  min/max:   <min> / <max>
  per-channel mean: [ ... ]
  per-channel std:  [ ... ]
  likely source:    camera | PIL | OpenCV | torchvision | random init
  likely target:    display | training | inference
```

6. **Recomendar la acción siguiente** según el `likely target`:
   - Para `display`: transpón a HWC, recorta (clip), convierte a uint8.
   - Para `training`: estandariza con las estadísticas del conjunto de datos, transpón a CHW, añade el eje de lote.
   - Para `inference`: iguala las invariantes exactas de la model card.

## Reglas

- Nunca mutar la entrada. Solo imprimir diagnósticos.
- Si se proporciona `expected`, marca cada discrepancia con `[expected X got Y]`.
- Señala los riesgos de fallo silencioso cuando el diseño o el orden de canales sean ambiguos.
- Recomienda una sola acción cada vez, no una lista de opciones.
