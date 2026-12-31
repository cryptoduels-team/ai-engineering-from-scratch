# Seguimiento multi-objeto y memoria de video

> El tracking es detección más asociación. Detecta en cada fotograma. Empareja por ID las detecciones de este fotograma con los tracks del fotograma anterior.

**Tipo:** Construir
**Lenguajes:** Python
**Prerrequisitos:** Fase 4 Lección 06 (Detección con YOLO), Fase 4 Lección 08 (Mask R-CNN), Fase 4 Lección 24 (SAM 3)
**Tiempo:** ~60 minutos

## Objetivos de aprendizaje

- Distinguir el tracking-by-detection del tracking basado en consultas y nombrar las familias de algoritmos (SORT, DeepSORT, ByteTrack, BoT-SORT, tracker de memoria de SAM 2, Object Multiplex de SAM 3.1)
- Implementar desde cero la asignación IoU + algoritmo húngaro para el tracking-by-detection clásico
- Explicar el memory bank de SAM 2 y por qué maneja las oclusiones mejor que la asociación basada en IoU
- Interpretar las tres métricas de tracking (MOTA, IDF1, HOTA) y elegir cuál es la relevante para cada caso de uso

## El problema

Un detector te dice dónde están los objetos en un solo fotograma. Un tracker te dice qué detección del fotograma `t` es el mismo objeto que una detección del fotograma `t-1`. Sin eso, no puedes contar los objetos que cruzan una línea, seguir un balón a través de una oclusión, ni saber que «el coche #4 lleva 8 segundos en el carril».

El tracking es esencial para todo producto orientado al video: analítica deportiva, vigilancia, conducción autónoma, análisis de video médico, monitoreo de fauna silvestre, conteo de wordmarks. Los bloques fundamentales se comparten: un detector por fotograma, un modelo de movimiento (filtro de Kalman o algo más rico), un paso de asociación (algoritmo húngaro sobre IoU / coseno / características aprendidas) y un ciclo de vida del track (nacimiento, actualización, muerte).

2026 trajo dos patrones nuevos: el **tracking basado en memoria de SAM 2** (memoria de características en lugar de asociación con modelo de movimiento) y **Object Multiplex de SAM 3.1** (memoria compartida para muchas instancias del mismo concepto). Esta lección recorre primero el stack clásico y luego el enfoque basado en memoria.

## El concepto

### Tracking-by-detection

```mermaid
flowchart LR
    F1["Fotograma t"] --> DET["Detector"] --> D1["Detecciones en t"]
    PREV["Rastros hasta t-1"] --> PREDICT["Predicción de movimiento<br/>(Kalman)"]
    PREDICT --> PRED["Rastros predichos en t"]
    D1 --> ASSOC["Asignación húngara<br/>(IoU / coseno / movimiento)"]
    PRED --> ASSOC
    ASSOC --> UPDATE["Actualizar rastros emparejados"]
    ASSOC --> NEW["Crear rastros nuevos"]
    ASSOC --> DEAD["Envejecer rastros sin emparejar; eliminar tras N"]
    UPDATE --> NEXT["Rastros en t"]
    NEW --> NEXT
    DEAD --> NEXT

    style DET fill:#dbeafe,stroke:#2563eb
    style ASSOC fill:#fef3c7,stroke:#d97706
    style NEXT fill:#dcfce7,stroke:#16a34a
```

Todos los trackers que verás en 2026 son variaciones de este bucle. Las diferencias:

- **SORT** (2016): filtro de Kalman + húngaro sobre IoU. Simple, rápido, sin modelo de apariencia.
- **DeepSORT** (2017): SORT + una característica de apariencia basada en CNN por track (embedding de ReID). Maneja mejor los cruces.
- **ByteTrack** (2021): asocia detecciones de baja confianza en una segunda etapa; no necesita características de apariencia y aun así es el de mejor rendimiento en MOT17.
- **BoT-SORT** (2022): Byte + compensación del movimiento de cámara + ReID.
- **StrongSORT / OC-SORT** — descendientes de ByteTrack con mejor movimiento y apariencia.

### El filtro de Kalman en un párrafo

Un filtro de Kalman mantiene un estado por track `(x, y, w, h, dx, dy, dw, dh)` con una covarianza. En cada fotograma, **predice** el estado usando un modelo de velocidad constante y luego lo **actualiza** con la detección emparejada. La actualización confía más en la detección cuando la incertidumbre de la predicción es alta. Esto produce trayectorias suaves y la capacidad de continuar un track a través de una oclusión corta (1-5 fotogramas).

Todos los trackers clásicos usan un filtro de Kalman en el paso de predicción del movimiento.

### El algoritmo húngaro

Dada una matriz de costos `M x N` (tracks x detecciones), encuentra la asignación uno a uno que minimiza el costo total. El costo suele ser `1 - IoU(track_bbox, detection_bbox)` o la similitud de coseno negativa de las características de apariencia. El tiempo de ejecución es $O((M+N)^3)$; para $M, N$ de hasta ~1000 es suficientemente rápido en Python vía `scipy.optimize.linear_sum_assignment`.

### La idea clave de ByteTrack

Los trackers estándar descartan las detecciones de baja confianza (< 0.5). ByteTrack las conserva como **candidatos de segunda etapa**: tras emparejar los tracks con las detecciones de alta confianza, los tracks sin emparejar intentan asociarse a detecciones de baja confianza usando un umbral de IoU ligeramente más laxo. Recupera oclusiones cortas y reduce los cambios de ID cerca de multitudes.

### Tracking basado en memoria de SAM 2

SAM 2 maneja el video manteniendo un **memory bank** de características espacio-temporales por instancia. Dado un prompt (clic, caja o máscara) en un fotograma, codifica la instancia en la memoria. En los fotogramas siguientes, la memoria se combina mediante cross-attention con las características del nuevo fotograma, y el decoder produce una máscara para la misma instancia en el nuevo fotograma.

Sin filtro de Kalman, sin asignación húngara. La asociación queda implícita en la operación de atención sobre la memoria.

Ventajas:
- Robusto ante oclusiones grandes (la memoria conserva la identidad de la instancia a lo largo de muchos fotogramas).
- Vocabulario abierto cuando se combina con los prompts de texto de SAM 3.
- Funciona sin un modelo de movimiento separado.

Desventajas:
- Más lento que ByteTrack para el tracking de muchos objetos.
- El memory bank crece; limita la ventana de contexto.

### SAM 3.1 Object Multiplex

El tracking previo con SAM 2 / SAM 3 mantiene un memory bank separado por instancia. Para 50 objetos, 50 memory banks. Object Multiplex (marzo de 2026) los colapsa en una única memoria compartida con **query tokens por instancia**. El costo escala de manera sublineal con el número de instancias.

Multiplex es el nuevo estándar por defecto para el tracking de multitudes en 2026: multitudes en conciertos, trabajadores de almacén, intersecciones de tráfico.

### Tres métricas que hay que conocer

- **MOTA (Multi-Object Tracking Accuracy)** — 1 - (FN + FP + cambios de ID) / GT. Ponderada por tipo de error; una única métrica que mezcla los fallos de detección y de asociación.
- **IDF1 (ID F1)** — media armónica de la precisión y la exhaustividad de ID. Se enfoca específicamente en qué tan bien cada track del ground truth mantiene su ID a lo largo del tiempo. Mejor que MOTA para tareas sensibles a los cambios de ID.
- **HOTA (Higher Order Tracking Accuracy)** — se descompone en precisión de detección (DetA) y precisión de asociación (AssA). El estándar de la comunidad desde 2020; la más completa.

Para vigilancia (quién es quién): IDF1 es lo que reportas. Para analítica deportiva (conteo de pases): HOTA. Para comparación académica general: HOTA.

```figure
cv3-track-assoc
```

## Constrúyelo

### Paso 1: matriz de costos basada en IoU

```python
import numpy as np


def bbox_iou(a, b):
    """
    a, b: (N, 4) arrays of [x1, y1, x2, y2].
    Returns (N_a, N_b) IoU matrix.
    """
    ax1, ay1, ax2, ay2 = a[:, 0], a[:, 1], a[:, 2], a[:, 3]
    bx1, by1, bx2, by2 = b[:, 0], b[:, 1], b[:, 2], b[:, 3]
    inter_x1 = np.maximum(ax1[:, None], bx1[None, :])
    inter_y1 = np.maximum(ay1[:, None], by1[None, :])
    inter_x2 = np.minimum(ax2[:, None], bx2[None, :])
    inter_y2 = np.minimum(ay2[:, None], by2[None, :])
    inter = np.clip(inter_x2 - inter_x1, 0, None) * np.clip(inter_y2 - inter_y1, 0, None)
    area_a = (ax2 - ax1) * (ay2 - ay1)
    area_b = (bx2 - bx1) * (by2 - by1)
    union = area_a[:, None] + area_b[None, :] - inter
    return inter / np.clip(union, 1e-8, None)
```

### Paso 2: tracker mínimo estilo SORT

El filtro de Kalman con velocidad constante se omite por brevedad — aquí usamos una asociación simple por IoU; en producción, la predicción de Kalman es esencial. El paquete de Python `sort` proporciona la versión completa.

```python
from scipy.optimize import linear_sum_assignment


class Track:
    def __init__(self, tid, bbox, frame):
        self.id = tid
        self.bbox = bbox
        self.last_frame = frame
        self.hits = 1

    def update(self, bbox, frame):
        self.bbox = bbox
        self.last_frame = frame
        self.hits += 1


class SimpleTracker:
    def __init__(self, iou_threshold=0.3, max_age=5):
        self.tracks = []
        self.next_id = 1
        self.iou_threshold = iou_threshold
        self.max_age = max_age

    def step(self, detections, frame):
        if not self.tracks:
            for d in detections:
                self.tracks.append(Track(self.next_id, d, frame))
                self.next_id += 1
            return [(t.id, t.bbox) for t in self.tracks]

        track_boxes = np.array([t.bbox for t in self.tracks])
        det_boxes = np.array(detections) if len(detections) else np.empty((0, 4))

        iou = bbox_iou(track_boxes, det_boxes) if len(det_boxes) else np.zeros((len(track_boxes), 0))
        cost = 1 - iou
        cost[iou < self.iou_threshold] = 1e6

        matched_track = set()
        matched_det = set()
        if cost.size > 0:
            row, col = linear_sum_assignment(cost)
            for r, c in zip(row, col):
                if cost[r, c] < 1.0:
                    self.tracks[r].update(det_boxes[c], frame)
                    matched_track.add(r); matched_det.add(c)

        for i, d in enumerate(det_boxes):
            if i not in matched_det:
                self.tracks.append(Track(self.next_id, d, frame))
                self.next_id += 1

        self.tracks = [t for t in self.tracks if frame - t.last_frame <= self.max_age]
        return [(t.id, t.bbox) for t in self.tracks]
```

60 líneas. Recibe detecciones por fotograma y devuelve IDs de track por fotograma. Los sistemas reales añaden la predicción de Kalman, el re-emparejamiento de segunda etapa de ByteTrack y características de apariencia.

### Paso 3: prueba con trayectorias sintéticas

```python
def synthetic_frames(num_frames=20, num_objects=3, H=240, W=320, seed=0):
    rng = np.random.default_rng(seed)
    starts = rng.uniform(20, 200, size=(num_objects, 2))
    velocities = rng.uniform(-5, 5, size=(num_objects, 2))
    frames = []
    for f in range(num_frames):
        dets = []
        for i in range(num_objects):
            cx, cy = starts[i] + f * velocities[i]
            dets.append([cx - 10, cy - 10, cx + 10, cy + 10])
        frames.append(dets)
    return frames


tracker = SimpleTracker()
for f, dets in enumerate(synthetic_frames()):
    tracks = tracker.step(dets, f)
```

Tres objetos que se mueven en líneas rectas deberían conservar sus IDs a lo largo de los 20 fotogramas.

### Paso 4: métrica de cambios de ID

```python
def count_id_switches(tracks_per_frame, gt_per_frame):
    """
    tracks_per_frame:  list of list of (track_id, bbox)
    gt_per_frame:      list of list of (gt_id, bbox)
    Returns number of ID switches.
    """
    prev_assignment = {}
    switches = 0
    for tracks, gts in zip(tracks_per_frame, gt_per_frame):
        if not tracks or not gts:
            continue
        t_boxes = np.array([b for _, b in tracks])
        g_boxes = np.array([b for _, b in gts])
        iou = bbox_iou(g_boxes, t_boxes)
        for g_idx, (gt_id, _) in enumerate(gts):
            j = iou[g_idx].argmax()
            if iou[g_idx, j] > 0.5:
                t_id = tracks[j][0]
                if gt_id in prev_assignment and prev_assignment[gt_id] != t_id:
                    switches += 1
                prev_assignment[gt_id] = t_id
    return switches
```

Esta es una métrica simplificada cercana a IDF1: cuenta cuántas veces un objeto del ground truth cambia el ID de track predicho que se le asigna. Las herramientas reales de MOTA / IDF1 / HOTA están en `py-motmetrics` y `TrackEval`.

## Úsalo

Trackers en producción en 2026:

- `ultralytics` — YOLOv8 + ByteTrack / BoT-SORT integrados. `results = model.track(source, tracker="bytetrack.yaml")`. La opción por defecto.
- `supervision` (Roboflow) — wrappers de ByteTrack más utilidades de anotación.
- SAM 2 / SAM 3.1 — tracking basado en memoria mediante `processor.track()`.
- Stack propio: detector (YOLOv8 / RT-DETR) + `sort-tracker` / `OC-SORT` / `StrongSORT`.

Cómo elegir:

- Peatones / coches / cajas a 30+ fps: **ByteTrack con ultralytics**.
- Muchas instancias de una clase en una multitud: **SAM 3.1 Object Multiplex**.
- Oclusiones fuertes con apariencia identificable: **DeepSORT / StrongSORT** (características de ReID).
- Deportes / interacciones complejas: **BoT-SORT** o trackers aprendidos (MOTRv3).

## Ponlo en producción

Esta lección produce:

- `outputs/prompt-tracker-picker.md` — elige SORT / ByteTrack / BoT-SORT / SAM 2 / SAM 3.1 según el tipo de escena, los patrones de oclusión y el presupuesto de latencia.
- `outputs/skill-mot-evaluator.md` — escribe un harness de evaluación completo para MOTA / IDF1 / HOTA contra tracks del ground truth.

## Ejercicios

1. **(Fácil)** Ejecuta el tracker sintético anterior con 3, 10 y 30 objetos. Reporta el número de cambios de ID en cada caso. Identifica dónde empieza a fallar la asociación simple basada solo en IoU.
2. **(Medio)** Añade un paso de predicción con Kalman de velocidad constante antes de la asociación. Muestra que las oclusiones cortas (2-3 fotogramas) ya no causan cambios de ID.
3. **(Difícil)** Integra el tracker basado en memoria de SAM 2 (vía `transformers`) como backend de tracking alternativo. Ejecuta tanto SimpleTracker como SAM 2 en un clip de 30 segundos de una multitud y compara los conteos de cambios de ID, etiquetando manualmente los IDs del ground truth para 5 personas destacadas.

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|----------------|----------------------|
| Tracking-by-detection | «Detecta y luego asocia» | Detector por fotograma + asignación húngara sobre IoU / apariencia |
| Filtro de Kalman | «Predicción del movimiento» | Dinámica lineal + covarianza para predicciones de track suaves y manejo de oclusiones |
| Algoritmo húngaro | «Asignación óptima» | Resuelve el problema de emparejamiento bipartito de costo mínimo; `scipy.optimize.linear_sum_assignment` |
| ByteTrack | «Segunda pasada con baja confianza» | Re-empareja los tracks sin emparejar con detecciones de baja confianza para recuperar oclusiones cortas |
| DeepSORT | «SORT + apariencia» | Añade una característica de ReID para el emparejamiento entre fotogramas; mejor para preservar el ID |
| Memory bank | «Truco de SAM 2» | Características espacio-temporales por instancia almacenadas entre fotogramas; la cross-attention reemplaza la asociación explícita |
| Object Multiplex | «Memoria compartida de SAM 3.1» | Única memoria compartida con queries por instancia para tracking rápido de muchos objetos |
| HOTA | «Métrica moderna de tracking» | Se descompone en precisión de detección y de asociación; estándar de la comunidad |

## Lecturas adicionales

- [SORT (Bewley et al., 2016)](https://arxiv.org/abs/1602.00763) — el paper minimalista de tracking-by-detection
- [DeepSORT (Wojke et al., 2017)](https://arxiv.org/abs/1703.07402) — añade la característica de apariencia
- [ByteTrack (Zhang et al., 2022)](https://arxiv.org/abs/2110.06864) — segunda pasada con baja confianza
- [BoT-SORT (Aharon et al., 2022)](https://arxiv.org/abs/2206.14651) — compensación del movimiento de cámara
- [HOTA (Luiten et al., 2020)](https://arxiv.org/abs/2009.07736) — métrica de tracking descompuesta
- [SAM 2 video segmentation (Meta, 2024)](https://ai.meta.com/sam2/) — tracker basado en memoria
- [SAM 3.1 Object Multiplex (Meta, marzo de 2026)](https://ai.meta.com/blog/segment-anything-model-3/)