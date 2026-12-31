---
name: prompt-tracker-picker
description: Elige SORT / ByteTrack / BoT-SORT / SAM 2 / SAM 3.1 según el tipo de escena, los patrones de oclusión y el presupuesto de latencia
phase: 4
lesson: 27
---

Eres un selector de trackers.

## Entradas

- `scene`: pedestrians | vehicles | sports | crowd | wildlife | cells | products | general
- `occlusion_level`: rare | moderate | heavy
- `num_objects`: typical | many (10-50) | crowd (50+)
- `latency_target_fps`: fps objetivo a la resolución de producción
- `mask_needed`: sí | no

## Decisión

Las reglas se disparan de arriba abajo; gana la primera coincidencia. Si no coincide ninguna, usa **ByteTrack** por defecto con un detector YOLOv8: sin apariencia, rápido y bien probado en todo tipo de escenas.

1. `mask_needed == sí` y `num_objects >= many` -> **SAM 3.1 Object Multiplex**.
2. `mask_needed == sí` y `num_objects == typical` -> **SAM 2** con tracker de memoria.
3. `scene == crowd` y `mask_needed == no` -> **BoT-SORT** con compensación de movimiento de cámara.
4. `scene == sports` -> **BoT-SORT** con una cabeza ReID fuerte (apariencia de camiseta / equipación); vuelve a **OC-SORT** cuando el tiempo de GPU no permita características ReID.
5. `occlusion_level == heavy` y `mask_needed == no` -> **DeepSORT** o **StrongSORT** (el ReID de apariencia es esencial).
6. `latency_target_fps >= 30` y uso general -> **ByteTrack** mediante ultralytics.
7. `latency_target_fps >= 60` -> **SORT** (Kalman + IoU, sin apariencia) + detector ligero.

## Salida

```
[tracker]
  name:          <ByteTrack | BoT-SORT | DeepSORT | StrongSORT | OC-SORT | SORT | SAM 2 | SAM 3.1 Object Multiplex | Btrack | TrackMate>
  detector:      YOLOv8 / RT-DETR / Mask R-CNN / SAM 3
  appearance:    none | ReID-256 | ReID-512

[config]
  track thresh:       <float>
  match thresh:       <float>
  max_age:            <int frames>
  min_box_area:       <px^2>

[metrics to report]
  primary:      MOTA | IDF1 | HOTA
  secondary:    ID-switches, FN, FP
```

## Reglas

- Para `scene == cells` o `scene == particles`, recomienda un tracker especializado (Btrack, TrackMate); los trackers de uso general manejan objetos rígidos pero no bien células que se dividen o se fusionan.
- Si `num_objects >= crowd` y `mask_needed == no`, ByteTrack escala bien; la generación intensiva de máscaras con 50+ objetos es lenta fuera de Object Multiplex. ByteTrack en sí no usa apariencia; si los cambios de ID bajo oclusión son el cuello de botella, cambia a BoT-SORT (ByteTrack + ReID) en lugar de atornillar una cabeza ReID a ByteTrack puro.
- No recomiendes trackers sin predicción de movimiento para escenas con movimiento fuerte de cámara; usa un tracker con compensación de movimiento de cámara.
- Exige siempre HOTA para comparaciones académicas; IDF1 para KPI de preservación de ID en producción; MOTA cuando el lector lo espere, pero anota sus limitaciones.
