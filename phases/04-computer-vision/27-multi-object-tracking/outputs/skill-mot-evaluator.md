---
name: skill-mot-evaluator
description: Implementa una evaluación completa del seguimiento de objetos con MOTA, IDF1 y HOTA. Compara las trayectorias estimadas con las de referencia.
version: 1.0.0
phase: 4
lesson: 27
tags: [mot, evaluation, tracking, metrics]
---

# Evaluador MOT

Envuelve la salida de tu tracker en el pipeline estándar de MOTA/IDF1/HOTA para que puedas comparar de forma justa con la literatura.

## Cuándo usarlo

- Medir un tracker nuevo en MOT17 / MOT20 / DanceTrack / SportsMOT.
- Comparar ByteTrack con BoT-SORT y SAM 2 sobre tu propio metraje.
- Producir un número reproducible para un paper o una descripción de PR.

## Entradas

- `predictions`: lista por fotograma de tuplas `(track_id, x, y, w, h, confidence)`.
- `ground_truth`: lista por fotograma de tuplas `(gt_id, x, y, w, h)`.
- `iou_threshold`: 0.5 típico para MOTA; HOTA usa un barrido.
- `evaluator`: `py-motmetrics` (MOTA, IDF1) o `TrackEval` (HOTA).

## Contrato de formato de salida

Tanto `py-motmetrics` como `TrackEval` esperan un formato específico en disco:

```
# predictions.txt
<frame>,<track_id>,<x>,<y>,<w>,<h>,<confidence>,-1,-1,-1

# ground_truth.txt
<frame>,<gt_id>,<x>,<y>,<w>,<h>,1,-1,-1,-1
```

Los fotogramas empiezan en 1, y las cajas son (x, y, w, h), no (x1, y1, x2, y2). La conversión es donde viven la mayoría de los errores de integración.

## Pasos

1. Convierte la salida de tu tracker al formato de texto de MOT Challenge.
2. Ejecuta `py-motmetrics.io.loadtxt` sobre ambos archivos.
3. Calcula MOTA + IDF1 con `mm.metrics.create().compute()`.
4. Para HOTA, invoca `TrackEval` con los mismos archivos y `Metrics: HOTA`.
5. Guarda los resultados como JSON para los cuadros de mando.

## Esbozo de implementación

```python
import motmetrics as mm

def evaluate_mota_idf1(pred_path, gt_path):
    gt = mm.io.loadtxt(gt_path, fmt="mot15-2D")
    pred = mm.io.loadtxt(pred_path, fmt="mot15-2D")
    acc = mm.utils.compare_to_groundtruth(gt, pred, dist="iou", distth=0.5)
    metrics = mm.metrics.create().compute(
        acc, metrics=["num_frames", "mota", "motp", "idf1", "idp", "idr", "num_switches"]
    )
    return metrics


def write_mot_txt(predictions, path):
    with open(path, "w") as f:
        for frame_idx, detections in enumerate(predictions, start=1):
            for tid, x, y, w, h, conf in detections:
                f.write(f"{frame_idx},{tid},{x:.2f},{y:.2f},{w:.2f},{h:.2f},{conf:.3f},-1,-1,-1\n")
```

## Informe

```
[mot evaluation]
  frames:     <int>
  gt tracks:  <int>
  pred tracks: <int>

[metrics]
  MOTA:       <float>
  MOTP:       <float>
  IDF1:       <float>
  IDP/IDR:    <float/float>
  ID switches: <int>
  HOTA:       <float>  (from TrackEval)
```

## Reglas

- Usa siempre fotogramas con índice desde 1 en el archivo de salida; las herramientas de MOT lo esperan así.
- Convierte (x1, y1, x2, y2) a (x, y, w, h) antes de escribir.
- No informes solo de MOTA en comparaciones modernas; incluye IDF1 y HOTA.
- Ojo con las detecciones privadas frente a las públicas en MOT17: se evalúan por separado y mezclarlas infla las puntuaciones.
- Registra las puntuaciones por secuencia; el agregado oculta fallos en secuencias individuales difíciles.
