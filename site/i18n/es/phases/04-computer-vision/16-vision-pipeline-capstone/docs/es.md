# Construir un pipeline de visión completo — Proyecto final

> Un sistema de visión de producción es una cadena de modelos y reglas cosida con contratos de datos. Las piezas ya están en esta fase; el proyecto final las conecta de extremo a extremo.

**Tipo:** Construcción
**Lenguajes:** Python
**Prerrequisitos:** Fase 4, Lecciones 01-15
**Tiempo:** ~120 minutos

## Objetivos de aprendizaje

- Diseñar un pipeline de visión de producción que detecte objetos, los clasifique y emita JSON estructurado — con todos los caminos de fallo gestionados
- Conectar en un solo servicio un detector (Mask R-CNN o YOLO), un clasificador (ConvNeXt-Tiny) y un contrato de datos (Pydantic)
- Hacer benchmark del pipeline de extremo a extremo e identificar el primer cuello de botella (normalmente el preprocesamiento, luego el detector)
- Publicar un servicio FastAPI mínimo que acepte la subida de una imagen, ejecute el pipeline y devuelva detecciones con sus clasificaciones

## El problema

Los modelos de visión individuales son útiles; los productos de visión son cadenas de ellos. Una auditoría de estanterías de retail es un detector más un clasificador de productos más un pipeline de OCR de precios. La conducción autónoma es un detector 2D más un detector 3D más un segmentador más un rastreador más un planificador. Un cribado médico previo es un segmentador más un clasificador de regiones más una interfaz para clínicos.

Conectar esas cadenas es la parte que separa un prototipo de ML de un producto. Cada interfaz entre modelos es un lugar nuevo donde aparecen errores. Cada transformación de coordenadas, cada normalización, cada redimensionado de máscara es un candidato a fallo silencioso. Un pipeline es tan fuerte como su interfaz más débil.

Este proyecto final monta el pipeline mínimo viable: detección + clasificación + salida estructurada + una capa de servicio. Todo lo demás de la Fase 4 encaja en este esqueleto: sustituir Mask R-CNN por YOLOv8, añadir una cabecera de OCR, añadir una rama de segmentación, añadir un rastreador. La arquitectura es estable; las piezas son enchufables.

## El concepto

### El pipeline

```mermaid
flowchart LR
    REQ["Petición HTTP<br/>+ bytes de imagen"] --> LOAD["Decodificar<br/>+ preprocesar"]
    LOAD --> DET["Detector<br/>(YOLO / Mask R-CNN)"]
    DET --> CROP["Recortar + redimensionar<br/>cada detección"]
    CROP --> CLS["Clasificador<br/>(ConvNeXt-Tiny)"]
    CLS --> AGG["Agregar<br/>detecciones + clases"]
    AGG --> SCHEMA["Validación<br/>Pydantic"]
    SCHEMA --> RESP["Respuesta JSON"]

    REQ -.->|error| RESP

    style DET fill:#fef3c7,stroke:#d97706
    style CLS fill:#dbeafe,stroke:#2563eb
    style SCHEMA fill:#dcfce7,stroke:#16a34a
```

Siete etapas. Las dos etapas de modelo son caras; las otras cinco etapas son donde viven los errores.

### Contratos de datos con Pydantic

Cada frontera de modelo se convierte en un objeto tipado. Esto convierte los fallos silenciosos en ruidosos.

```
Detection(
    box: tuple[float, float, float, float],   # (x1, y1, x2, y2), absolute pixels
    score: float,                              # [0, 1]
    class_id: int,                             # del mapa de etiquetas del detector
    mask_rle: Optional[str],                   # cadena RLE, si existe
)

PipelineResult(
    image_id: str,
    detections: list[Detection],
    classifications: list[Classification],
    inference_ms: float,
)
```

Cuando un detector devuelve cajas en `(cx, cy, w, h)` en lugar de `(x1, y1, x2, y2)`, la validación de Pydantic falla en la frontera y te enteras al instante en lugar de depurar un recorte aguas abajo que devuelve regiones vacías en silencio.

### A dónde va la latencia

Tres verdades se cumplen en casi todos los pipelines de visión:

1. **El preprocesamiento suele ser el bloque individual más grande.** Decodificar JPEG, convertir espacios de color, redimensionar — son operaciones limitadas por la CPU y fáciles de olvidar.
2. **El detector domina el tiempo de GPU.** El 70-90% del tiempo de GPU está en el pase hacia adelante de la detección.
3. **El postprocesamiento (NMS, codificación/decodificación RLE) es barato en GPU y caro en CPU.** Haz siempre el profiling con el objetivo real.

Conocer la distribución es lo que convierte la optimización en una lista priorizada.

### Modos de fallo

- **Detecciones vacías** — devolver una lista vacía, no abortar. Registrar en el log.
- **Cajas fuera de los límites** — limitarlas (clamp) al tamaño de la imagen antes de recortar.
- **Recortes diminutos** — omitir la clasificación para cajas más pequeñas que la entrada mínima del clasificador.
- **Subida corrupta** — respuesta 400 con un código de error específico, no 500.
- **Fallo al cargar el modelo** — fallar en el arranque del servicio, no en la primera petición.

Un pipeline de producción gestiona cada uno de estos casos sin escribir un `try/except` genérico que oculte el fallo. Cada fallo recibe un código con nombre y una respuesta.

### Batching

Un servicio de producción atiende a múltiples clientes. Hacer batching de detecciones y clasificaciones entre peticiones multiplica el rendimiento. La contrapartida: latencia extra por esperar a que el lote se llene. Configuración típica: recolectar peticiones durante hasta 20ms, agruparlas en un lote, procesarlas y distribuir las respuestas. `torchserve` y `triton` lo hacen de forma nativa; los servicios pequeños con carga predecible implementan su propio micro-batcher.

```figure
v4-vision-pipeline
```

## Constrúyelo

### Paso 1: Contratos de datos

```python
from pydantic import BaseModel, Field
from typing import List, Optional, Tuple

class Detection(BaseModel):
    box: Tuple[float, float, float, float]
    score: float = Field(ge=0, le=1)
    class_id: int = Field(ge=0)
    mask_rle: Optional[str] = None


class Classification(BaseModel):
    detection_index: int
    class_id: int
    class_name: str
    score: float = Field(ge=0, le=1)


class PipelineResult(BaseModel):
    image_id: str
    detections: List[Detection]
    classifications: List[Classification]
    inference_ms: float
```

Cinco segundos de código ahorran una hora de depuración en cualquier pipeline serio.

### Paso 2: Una clase Pipeline mínima

```python
import time
import numpy as np
import torch
from PIL import Image

class VisionPipeline:
    def __init__(self, detector, classifier, class_names,
                 device="cpu", min_crop=32):
        self.detector = detector.to(device).eval()
        self.classifier = classifier.to(device).eval()
        self.class_names = class_names
        self.device = device
        self.min_crop = min_crop

    def preprocess(self, image):
        """
        image: PIL.Image or np.ndarray (H, W, 3) uint8
        returns: CHW float tensor on device
        """
        if isinstance(image, Image.Image):
            image = np.asarray(image.convert("RGB"))
        tensor = torch.from_numpy(image).permute(2, 0, 1).float() / 255.0
        return tensor.to(self.device)

    @torch.no_grad()
    def detect(self, image_tensor):
        return self.detector([image_tensor])[0]

    @torch.no_grad()
    def classify(self, crops):
        if len(crops) == 0:
            return []
        batch = torch.stack(crops).to(self.device)
        logits = self.classifier(batch)
        probs = logits.softmax(-1)
        scores, cls = probs.max(-1)
        return list(zip(cls.tolist(), scores.tolist()))

    def run(self, image, image_id="anonymous"):
        t0 = time.perf_counter()
        tensor = self.preprocess(image)
        det = self.detect(tensor)

        crops = []
        detections = []
        valid_indices = []
        for i, (box, score, cls) in enumerate(zip(det["boxes"], det["scores"], det["labels"])):
            x1, y1, x2, y2 = [max(0, int(b)) for b in box.tolist()]
            x2 = min(x2, tensor.shape[-1])
            y2 = min(y2, tensor.shape[-2])
            detections.append(Detection(
                box=(x1, y1, x2, y2),
                score=float(score),
                class_id=int(cls),
            ))
            if (x2 - x1) < self.min_crop or (y2 - y1) < self.min_crop:
                continue
            crop = tensor[:, y1:y2, x1:x2]
            crop = torch.nn.functional.interpolate(
                crop.unsqueeze(0),
                size=(224, 224),
                mode="bilinear",
                align_corners=False,
            )[0]
            crops.append(crop)
            valid_indices.append(i)

        class_preds = self.classify(crops)

        classifications = []
        for valid_idx, (cls_id, cls_score) in zip(valid_indices, class_preds):
            classifications.append(Classification(
                detection_index=valid_idx,
                class_id=int(cls_id),
                class_name=self.class_names[cls_id],
                score=float(cls_score),
            ))

        return PipelineResult(
            image_id=image_id,
            detections=detections,
            classifications=classifications,
            inference_ms=(time.perf_counter() - t0) * 1000,
        )
```

Cada interfaz está tipada. Cada camino de fallo tiene una decisión de gestión específica.

### Paso 3: Conectar un detector y un clasificador

```python
from torchvision.models.detection import maskrcnn_resnet50_fpn_v2
from torchvision.models import convnext_tiny

# Usa pesos preentrenados en ImageNet para un pipeline realista sin entrenar el modelo
detector = maskrcnn_resnet50_fpn_v2(weights="DEFAULT")
classifier = convnext_tiny(weights="DEFAULT")
class_names = [f"imagenet_class_{i}" for i in range(1000)]

pipe = VisionPipeline(detector, classifier, class_names)

# Prueba básica con una imagen sintética
test_image = (np.random.rand(400, 600, 3) * 255).astype(np.uint8)
result = pipe.run(test_image, image_id="demo")
print(result.model_dump_json(indent=2)[:500])
```

### Paso 4: Servicio FastAPI

```python
from fastapi import FastAPI, UploadFile, HTTPException
from io import BytesIO

app = FastAPI()
pipe = None  # se inicializa al arrancar

@app.on_event("startup")
def load():
    global pipe
    detector = maskrcnn_resnet50_fpn_v2(weights="DEFAULT").eval()
    classifier = convnext_tiny(weights="DEFAULT").eval()
    pipe = VisionPipeline(detector, classifier, class_names=[f"c{i}" for i in range(1000)])

@app.post("/detect")
async def detect_endpoint(file: UploadFile):
    if file.content_type not in {"image/jpeg", "image/png", "image/webp"}:
        raise HTTPException(status_code=400, detail="unsupported image type")
    data = await file.read()
    try:
        img = Image.open(BytesIO(data)).convert("RGB")
    except Exception:
        raise HTTPException(status_code=400, detail="cannot decode image")
    result = pipe.run(img, image_id=file.filename or "upload")
    return result.model_dump()
```

Ejecuta con `uvicorn main:app --host 0.0.0.0 --port 8000`. Prueba con `curl -F 'file=@dog.jpg' http://localhost:8000/detect`.

### Paso 5: Benchmark del pipeline

```python
import time

def benchmark(pipe, num_runs=20, image_size=(400, 600)):
    img = (np.random.rand(*image_size, 3) * 255).astype(np.uint8)
    pipe.run(img)  # warm up

    stages = {"preprocess": [], "detect": [], "classify": [], "total": []}
    for _ in range(num_runs):
        t0 = time.perf_counter()
        tensor = pipe.preprocess(img)
        t1 = time.perf_counter()
        det = pipe.detect(tensor)
        t2 = time.perf_counter()
        crops = []
        for box in det["boxes"]:
            x1, y1, x2, y2 = [max(0, int(b)) for b in box.tolist()]
            x2 = min(x2, tensor.shape[-1])
            y2 = min(y2, tensor.shape[-2])
            if (x2 - x1) >= pipe.min_crop and (y2 - y1) >= pipe.min_crop:
                crop = tensor[:, y1:y2, x1:x2]
                crop = torch.nn.functional.interpolate(
                    crop.unsqueeze(0), size=(224, 224), mode="bilinear", align_corners=False
                )[0]
                crops.append(crop)
        pipe.classify(crops)
        t3 = time.perf_counter()
        stages["preprocess"].append((t1 - t0) * 1000)
        stages["detect"].append((t2 - t1) * 1000)
        stages["classify"].append((t3 - t2) * 1000)
        stages["total"].append((t3 - t0) * 1000)

    for stage, times in stages.items():
        times.sort()
        print(f"{stage:12s}  p50={times[len(times)//2]:7.1f} ms  p95={times[int(len(times)*0.95)]:7.1f} ms")
```

Salida típica en CPU: preprocesado ~3 ms, detección 300-500 ms, clasificación 20-40 ms, total 350-550 ms. En GPU, la detección es de 20-40 ms y el preprocesado más la clasificación empiezan a pesar más en términos relativos.

## Úsalo

Las plantillas de producción convergen en la misma estructura, más lo siguiente:

- **Versionado de modelos** — registrar siempre en la respuesta el nombre del modelo y el hash de los pesos.
- **IDs de traza por petición** — registrar el tiempo de cada etapa para cada petición, para poder correlacionar las respuestas lentas con las etapas.
- **Camino de respaldo (fallback)** — si el clasificador agota su tiempo de espera, devolver detecciones sin clasificaciones en lugar de hacer fallar toda la petición.
- **Filtros de seguridad** — los filtros NSFW / PII se ejecutan tras la clasificación, antes de que la respuesta salga del servicio.
- **Endpoint por lotes** — un `/detect_batch` que acepta una lista de URLs de imágenes para procesamiento en bloque.

Para servir en producción, `torchserve`, `Triton Inference Server` y `BentoML` resuelven de serie el batching, el versionado, las métricas y los health checks. Ejecutar `FastAPI` directamente está bien para prototipos y productos a pequeña escala.

## Entrégalo

Esta lección produce:

- `outputs/prompt-vision-service-shape-reviewer.md` — un prompt que revisa el código de un servicio de visión en busca de violaciones del contrato/la forma de la respuesta y nombra el primer error que rompe el sistema.
- `outputs/skill-pipeline-budget-planner.md` — una skill que, dadas una latencia y un rendimiento objetivo, asigna un presupuesto de tiempo a cada etapa del pipeline y marca qué etapa incumplirá su presupuesto primero.

## Ejercicios

1. **(Fácil)** Ejecuta el pipeline sobre 10 imágenes de cualquier dataset abierto. Informa del tiempo medio por etapa y de la distribución del número de detecciones por imagen.
2. **(Medio)** Añade un campo de salida de máscara a `Detection` y codifícalo como RLE. Verifica que el JSON se mantiene por debajo de 1MB incluso para una imagen con 10 objetos.
3. **(Difícil)** Añade un micro-batcher delante del clasificador: recolecta recortes durante un máximo de 10 ms, clasifícalos todos en una sola llamada a GPU y devuelve los resultados por petición. Mide la ganancia de rendimiento con 5 peticiones concurrentes por segundo y la latencia añadida.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|----------------|----------------------|
| Pipeline | "El sistema" | Una cadena ordenada de etapas de preprocesamiento, inferencia y postprocesamiento con una interfaz tipada entre cada par |
| Contrato de datos | "El esquema" | Definiciones Pydantic / dataclass a las que se ajustan todas las entradas y salidas de cada etapa; detecta errores de integración en la frontera |
| Preprocesamiento | "Antes del modelo" | Decodificación, conversión de color, redimensionado, normalización; normalmente el mayor sumidero de tiempo de CPU |
| Postprocesamiento | "Después del modelo" | NMS, redimensionado de máscara, umbral, codificación RLE; barato en GPU, caro en CPU |
| Microbatcher | "Recolectar y pasar hacia adelante" | Agregador que espera una ventana fija por múltiples peticiones y ejecuta un único pase hacia adelante en lote |
| ID de traza | "Id de petición" | Identificador por petición registrado en cada etapa, para poder rastrear peticiones lentas de extremo a extremo |
| Código de fallo | "Error con nombre" | Código de error específico por clase de fallo en lugar de un 500 genérico; permite lógica de reintentos en el cliente |
| Health check | "Sonda de disponibilidad" | Endpoint barato que informa de si el servicio puede responder; los balanceadores de carga dependen de esto |

## Lecturas adicionales

- [Full Stack Deep Learning — Deploying Models](https://fullstackdeeplearning.com/course/2022/lecture-5-deployment/) — la visión general canónica del despliegue de ML en producción
- [BentoML docs](https://docs.bentoml.com) — framework de servicio con batching, versionado y métricas
- [torchserve docs](https://pytorch.org/serve/) — la biblioteca oficial de servicio de PyTorch
- [NVIDIA Triton Inference Server](https://developer.nvidia.com/triton-inference-server) — servicio de alto rendimiento con batching y soporte multi-modelo