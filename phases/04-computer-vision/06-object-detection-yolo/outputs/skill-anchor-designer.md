---
name: skill-anchor-designer
description: Dado un dataset de cajas ground-truth, ejecuta k-means sobre (w, h) y devuelve conjuntos de anchors por nivel FPN más estadísticas de cobertura
version: 1.0.0
phase: 4
lesson: 6
tags: [computer-vision, detection, anchors, kmeans]
---

# Diseñador de anclas

Las anclas son el hiperparámetro más específico del conjunto de datos en un detector basado en anclas. Las anclas COCO por defecto rinden mal en imágenes de cultivo celular, teselas satelitales o vigilancia de objetos pequeños. Esta skill deriva anclas que realmente coinciden con los datos objetivo.

## Cuándo usarla

- Antes de una primera ejecución de entrenamiento en un conjunto de datos nuevo.
- Cuando el recall de objetos muy pequeños o muy grandes es débil en un modelo por lo demás saludable.
- Después de una expansión mayor del conjunto de datos en la que la distribución de tamaños de caja puede haberse desplazado.

## Entradas

- `boxes`: arreglo de numpy con forma (N, 4) en formato `(cx, cy, w, h)` o `(x1, y1, x2, y2)`; se recomiendan al menos 1000 cajas positivas.
- `num_anchors_per_level`: normalmente 3.
- `num_fpn_levels`: normalmente 3 (P3, P4, P5) o 4.
- `input_size`: resolución de entrenamiento HxW.
- Opcional `strides`: strides por nivel; si se omite, toma las primeras `num_fpn_levels` entradas de `[8, 16, 32, 64]`. Pasa explícitamente un arreglo más largo o más corto si el FPN del detector usa otros strides.

## Pasos

1. **Normaliza las cajas** a pares `(w, h)` en unidades de píxel a `input_size`. Descarta cualquiera con w o h < 2 píxeles.

2. **Ejecuta k-means** sobre los pares `(w, h)`, con `k = num_anchors_per_level * num_fpn_levels`. Usa `1 - IoU(box, cluster)` como función de distancia, no la distancia euclidiana: la euclidiana sobre `(w, h)` colapsa juntas las cajas altas y delgadas con las cuadradas. Todas las cajas contribuyen por igual (sin ponderación); si tienes un conjunto de datos desbalanceado entre clases y quieres mayor recall de cajas grandes, repite las cajas de clases raras en el arreglo de entrada en lugar de pasar un vector de pesos.

3. **Ordena los clústeres por área** de forma ascendente. Divídelos en `num_fpn_levels` grupos de `num_anchors_per_level`. Las áreas más pequeñas van al nivel de mayor resolución (el stride más pequeño).

4. **Calcula estadísticas de cobertura** por nivel:
   - `median IoU` de cada caja de verdad de referencia con su mejor ancla en ese nivel.
   - `recall@IoU=0.5`: porcentaje de cajas cuya mejor ancla tiene IoU >= 0.5.
   - `area coverage`: fracción de cajas cuya área cae dentro de `[anchor_min_area / 4, anchor_max_area * 4]` del nivel.

5. **Reporta las anclas por nivel** y marca los niveles donde `recall@IoU=0.5 < 0.9`; las anclas de ese nivel no coinciden bien con los datos y deben reajustarse o aumentar el número de anclas por nivel.

## Formato del informe

```
[anchor-designer]
  total boxes:         <N>
  clusters:            <k>
  distance metric:     1 - IoU

[level P3  stride=8]
  anchors (w, h):      [(A, B), (C, D), (E, F)]
  median IoU:          <X>
  recall@IoU=0.5:      <X>
  coverage:            <X>
  flag:                ok | retune

[level P4  stride=16]
  ...

[summary]
  overall recall@IoU=0.5: <X>
  smallest anchor:        <w x h>
  largest anchor:         <w x h>
  recommendation:         <one sentence if any level flagged>
```

## Reglas

- Usa siempre distancia basada en IoU; el k-means euclidiano produce anclas visualmente razonables pero empíricamente peores.
- Ordena los clústeres por área y luego asígnalos a los niveles en orden ascendente.
- Cuando `num_anchors_per_level = 1`, omite k-means por completo: divide las cajas en `num_fpn_levels` contenedores por cuantil de área (p. ej., terciles para 3 niveles) y fija el ancla de cada nivel a la mediana (w, h) por contenedor. Esto es más robusto que ejecutar k-means con `k = num_fpn_levels` en conjuntos de datos pequeños.
- Nunca emitas dimensiones de ancla negativas; acota a 1.
- Si el conjunto de datos tiene < 200 cajas, advierte al usuario de que la búsqueda de anclas no es confiable y recomienda usar las anclas COCO por defecto más más datos de entrenamiento.
