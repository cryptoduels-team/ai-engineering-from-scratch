# SAM 3 y segmentación de vocabulario abierto

> Dale a un modelo un prompt de texto y una imagen, y obtén máscaras para cada objeto coincidente. SAM 3 convirtió eso en una sola pasada hacia adelante.

**Tipo:** Usar + Construir
**Lenguajes:** Python
**Prerrequisitos:** Fase 4 lección 07 (U-Net), Fase 4 lección 08 (Mask R-CNN), Fase 4 lección 18 (CLIP)
**Tiempo:** ~60 minutos

## Objetivos de aprendizaje

- Distinguir SAM (solo prompts visuales), Grounded SAM / SAM 2 (detector + SAM) y SAM 3 (prompts de texto nativos mediante Promptable Concept Segmentation)
- Explicar la arquitectura de SAM 3: backbone compartido + detector de imágenes + tracker de video basado en memoria + presence head + diseño detector-tracker desacoplado
- Usar la integración de SAM 3 en Hugging Face `transformers` para detección, segmentación y tracking de video mediante prompts de texto
- Elegir entre SAM 3, Grounded SAM 2, YOLO-World y SAM-MI según latencia, complejidad del concepto y destino del despliegue

## El problema

El SAM de 2023 era un modelo solo de prompts visuales: haces clic en un punto o dibujas una caja y devuelve una máscara. Para «dame todas las naranjas de esta foto» necesitabas un detector (Grounding DINO) para generar las cajas y luego SAM para segmentar cada una. Grounded SAM convirtió esto en un pipeline, pero era una cascada de dos modelos congelados con una acumulación de errores inevitable.

SAM 3 (Meta, noviembre de 2025, ICLR 2026) colapsó la cascada. Acepta un sintagma nominal corto o un ejemplar de imagen como prompt y devuelve todas las máscaras coincidentes y los IDs de instancia en una sola pasada hacia adelante. Eso es **Promptable Concept Segmentation (PCS)**. Combinado con la actualización Object Multiplex de marzo de 2026 (SAM 3.1), hace tracking de múltiples instancias del mismo concepto a lo largo del video de manera eficiente.

Esta lección trata sobre el cambio estructural que esto representa. La segmentación 2D, la detección y el grounding texto-imagen se han fusionado en un solo modelo. La pregunta en producción ya no es «qué pipeline encadeno», sino «qué modelo promptable maneja mi caso de uso de extremo a extremo».

## El concepto

### Las tres generaciones

```mermaid
flowchart LR
    subgraph SAM1["SAM (2023)"]
        A1["Imagen + prompt de punto/caja"] --> A2["Codificador ViT"] --> A3["Decodificador de máscaras"]
        A3 --> A4["Máscara para ese prompt"]
    end
    subgraph GSAM2["Grounded SAM 2 (2024)"]
        B1["Texto"] --> B2["Grounding DINO"] --> B3["Cajas"] --> B4["SAM 2"] --> B5["Máscaras + seguimiento"]
        B6["Imagen"] --> B2
        B6 --> B4
    end
    subgraph SAM3["SAM 3 (2025)"]
        C1["Texto o ejemplo de imagen"] --> C2["Backbone compartido"]
        C3["Imagen"] --> C2
        C2 --> C4["Detector de imágenes + rastreador de memoria<br/>+ cabeza de presencia"]
        C4 --> C5["Todas las máscaras que coinciden<br/>+ IDs de instancia"]
    end

    style SAM1 fill:#e5e7eb,stroke:#6b7280
    style GSAM2 fill:#fef3c7,stroke:#d97706
    style SAM3 fill:#dcfce7,stroke:#16a34a
```

### Promptable Concept Segmentation

Un «concept prompt» es un sintagma nominal corto (`"yellow school bus"`, `"striped red umbrella"`, `"hand holding a mug"`) o un ejemplar de imagen. El modelo devuelve máscaras de segmentación para cada instancia de la imagen que coincida con el concepto, más un ID de instancia único por coincidencia.

Esto difiere del SAM clásico con prompts visuales en tres aspectos:

1. No se requiere un prompt por instancia — un solo prompt de texto devuelve todas las coincidencias.
2. Vocabulario abierto — el concepto puede ser cualquier cosa describible en lenguaje natural.
3. Devuelve múltiples instancias a la vez en lugar de una máscara por prompt.

### Componentes arquitectónicos clave

- **Backbone compartido** — un único ViT procesa la imagen. Tanto la cabeza de detección como el tracker basado en memoria leen de él.
- **Presence head** — predice si el concepto está realmente presente en la imagen. Desacopla «¿está aquí?» de «¿dónde está?». Reduce los falsos positivos con conceptos ausentes.
- **Detector y tracker desacoplados** — la detección a nivel de imagen y el tracking a nivel de video tienen cabezas separadas para que no interfieran entre sí.
- **Banco de memoria** — almacena características por instancia entre fotogramas para el tracking de video (el mismo mecanismo que usaba SAM 2).

### Entrenamiento a gran escala

SAM 3 fue entrenado con **4 millones de conceptos únicos** generados por un motor de datos que anota y corrige iterativamente usando IA + revisión humana. El nuevo **benchmark SA-CO** contiene 270K conceptos únicos, 50 veces más grande que los benchmarks anteriores. SAM 3 alcanza el 75-80% del rendimiento humano en SA-CO y duplica a los sistemas existentes en la PCS de imagen + video.

### SAM 3.1 Object Multiplex

Actualización de marzo de 2026: **Object Multiplex** introduce un mecanismo de memoria compartida para el tracking conjunto de muchas instancias del mismo concepto a la vez. Anteriormente, el tracking de N instancias requería N bancos de memoria separados. Multiplex colapsa eso en una única memoria compartida con consultas por instancia. Resultado: tracking multiobjeto sustancialmente más rápido sin sacrificar precisión.

### Dónde sigue siendo relevante Grounded SAM en 2026

- Cuando necesitas intercambiar un detector de vocabulario abierto específico (DINO-X, Florence-2).
- Cuando la licencia de SAM 3 (con acceso restringido en HF) es un impedimento.
- Cuando necesitas más control sobre el umbral del detector del que expone SAM 3.
- Para trabajo de investigación / ablation sobre el componente del detector.

Los pipelines modulares siguen teniendo su lugar. Para la mayoría del trabajo en producción, SAM 3 es la respuesta más simple.

### YOLO-World vs SAM 3

- **YOLO-World** — solo detector de vocabulario abierto (sin máscaras). Tiempo real. Lo mejor cuando necesitas cajas a altos fps.
- **SAM 3** — segmentación completa + tracking. Más lento pero con una salida más rica.

División en producción: YOLO-World para pipelines rápidos de solo detección (navegación robótica, dashboards rápidos), SAM 3 para cualquier cosa que necesite máscaras o tracking.

### Eficiencia de SAM-MI

SAM-MI (2025-2026) aborda el cuello de botella del decoder de SAM. Ideas clave:

- **Prompting con puntos dispersos** — usa unos pocos puntos bien elegidos en lugar de prompts densos; reduce las llamadas al decoder en un 96%.
- **Agregación superficial de máscaras** — fusiona predicciones de máscaras aproximadas en una única máscara más nítida.
- **Inyección de máscara desacoplada** — el decoder recibe características de máscara precomputadas en lugar de volver a calcularlas.

Resultado: una aceleración de ~1.6× sobre Grounded-SAM en benchmarks de vocabulario abierto.

### Formato de salida de los tres modelos

Todos devuelven la misma estructura general (cajas + etiquetas + scores + máscaras + IDs), lo cual es útil — tu pipeline aguas abajo no tiene que ramificarse según qué modelo se haya ejecutado.

```figure
cv3-open-vocab
```

## Constrúyelo

### Paso 1: Construcción del prompt

Construye un helper que convierta una oración del usuario en una lista de concept prompts de SAM 3. Esta es la frontera donde «lo que el usuario escribió» se encuentra con «lo que el modelo consume».

```python
def split_concepts(sentence):
    """
    Heuristic splitter for multi-concept prompts.
    Returns list of short noun phrases.
    """
    for sep in [",", ";", "and", "or", "&"]:
        if sep in sentence:
            parts = [p.strip() for p in sentence.replace("and ", ",").split(",")]
            return [p for p in parts if p]
    return [sentence.strip()]

print(split_concepts("cats, dogs and balloons"))
```

SAM 3 acepta un concepto por pasada hacia adelante; para consultas de múltiples conceptos, usa un bucle o procesa por lotes.

### Paso 2: Helpers de post-procesamiento

Convierte las salidas brutas de SAM 3 en una lista limpia de detecciones que cumpla el contrato de pipeline de nuestra Phase 4 Lesson 16.

```python
from dataclasses import dataclass
from typing import List

@dataclass
class ConceptDetection:
    concept: str
    instance_id: int
    box: tuple          # (x1, y1, x2, y2)
    score: float
    mask_rle: str       # codificación por longitud de rachas


def rle_encode(binary_mask):
    flat = binary_mask.flatten().astype("uint8")
    runs = []
    prev, count = flat[0], 0
    for v in flat:
        if v == prev:
            count += 1
        else:
            runs.append((int(prev), count))
            prev, count = v, 1
    runs.append((int(prev), count))
    return ";".join(f"{v}x{c}" for v, c in runs)
```

RLE mantiene los payloads de respuesta pequeños incluso con muchas máscaras de alta resolución. El mismo formato funciona en SAM 2, SAM 3 y Grounded SAM 2.

### Paso 3: Una interfaz unificada de segmentación de vocabulario abierto

Encapsula el backend que tengas (SAM 3, Grounded SAM 2, YOLO-World + SAM 2) detrás de un único método. Tu código aguas abajo no cambia cuando el backend sí.

```python
from abc import ABC, abstractmethod
import numpy as np

class OpenVocabSeg(ABC):
    @abstractmethod
    def detect(self, image: np.ndarray, concept: str) -> List[ConceptDetection]:
        ...


class StubOpenVocabSeg(OpenVocabSeg):
    """
    Deterministic stub used for pipeline testing when real models are not loaded.
    """
    def detect(self, image, concept):
        h, w = image.shape[:2]
        return [
            ConceptDetection(
                concept=concept,
                instance_id=0,
                box=(w * 0.2, h * 0.3, w * 0.5, h * 0.8),
                score=0.89,
                mask_rle="0x100;1x50;0x200",
            ),
            ConceptDetection(
                concept=concept,
                instance_id=1,
                box=(w * 0.55, h * 0.25, w * 0.85, h * 0.75),
                score=0.74,
                mask_rle="0x80;1x40;0x220",
            ),
        ]
```

Una subclase real de `SAM3OpenVocabSeg` encapsularía `transformers.Sam3Model` y `Sam3Processor`.

### Paso 4: Uso de SAM 3 con Hugging Face (referencia)

Para el modelo real, la integración `transformers`:

```python
from transformers import Sam3Processor, Sam3Model
import torch

processor = Sam3Processor.from_pretrained("facebook/sam3")
model = Sam3Model.from_pretrained("facebook/sam3").eval()

inputs = processor(images=pil_image, return_tensors="pt")
inputs = processor.set_text_prompt(inputs, "yellow school bus")

with torch.no_grad():
    outputs = model(**inputs)

masks = processor.post_process_masks(
    outputs.masks, inputs.original_sizes, inputs.reshaped_input_sizes
)
boxes = outputs.boxes
scores = outputs.scores
```

Un prompt, todas las coincidencias devueltas en una sola llamada.

### Paso 5: Medir lo que Grounded SAM 2 te daba gratis

Un benchmark honesto: ¿qué sucede cuando reemplazas Grounded SAM 2 con SAM 3 en un pipeline real?

- Latencia: SAM 3 se ahorra una pasada hacia adelante (sin detector separado), pero el modelo en sí es más pesado; por lo general es neutro en términos netos o una ligera aceleración.
- Precisión: SAM 3 es sustancialmente mejor en conceptos raros o composicionales («paraguas rojo a rayas»). Similar en conceptos comunes de una sola palabra.
- Flexibilidad: Grounded SAM 2 te permite intercambiar detectores (DINO-X, Florence-2, Grounding DINO 1.5); SAM 3 es monolítico.

Conclusión: SAM 3 es el estándar por defecto para la segmentación de vocabulario abierto en 2026. Grounded SAM 2 sigue siendo la respuesta correcta cuando necesitas flexibilidad de detectores o términos de licencia distintos.

## Úsalo

Patrones de despliegue en producción:

- **Anotación en tiempo real** — SAM 3 + la función de CVAT que usa la etiqueta como prompt de texto. Los anotadores seleccionan un nombre de etiqueta; SAM 3 preetiqueta cada instancia coincidente. Revisar y corregir.
- **Analítica de video** — SAM 3.1 Object Multiplex para el tracking multiobjeto; alimenta los fotogramas al tracker basado en memoria.
- **Robótica** — SAM 3 para manipulación de vocabulario abierto («recoge la taza roja»); se ejecuta como primitiva de planificación.
- **Imagen médica** — SAM 3 con ajuste fino sobre conceptos médicos; requiere solicitar acceso en HF.

Ultralytics integra SAM 3 en su paquete de Python:

```python
from ultralytics import SAM

model = SAM("sam3.pt")
results = model(image_path, prompts="yellow school bus")
```

La misma interfaz que YOLO y SAM 2.

## Despliégalo

Esta lección produce:

- `outputs/prompt-open-vocab-stack-picker.md` — un prompt que elige entre SAM 3 / Grounded SAM 2 / YOLO-World / SAM-MI según la latencia, la complejidad del concepto y el licenciamiento.
- `outputs/skill-concept-prompt-designer.md` — una skill que convierte las expresiones del usuario en concept prompts de SAM 3 bien formados (división, desambiguación, fallbacks).

## Ejercicios

1. **(Fácil)** Ejecuta SAM 3 en 10 imágenes con concept prompts que tú elijas. Compara con SAM 2 + Grounding DINO 1.5 en las mismas imágenes. Reporta qué conceptos pasó por alto cada modelo.
2. **(Medio)** Construye una UI de «clic para incluir / clic para excluir» sobre SAM 3: un prompt de texto devuelve instancias candidatas; los clics del usuario determinan cuáles cuentan como positivas. Devuelve el conjunto final de conceptos como JSON.
3. **(Difícil)** Haz un ajuste fino de SAM 3 sobre un conjunto de conceptos personalizado (p. ej. 5 tipos de componentes electrónicos) con 20 imágenes etiquetadas cada uno. Compara con SAM 3 zero-shot en el mismo conjunto de prueba; mide la mejora en el IoU de las máscaras.

## Términos clave

| Término | Qué dice la gente | Qué significa en realidad |
|------|----------------|----------------------|
| Open-vocabulary segmentation | «Segmentar por texto» | Producir máscaras para objetos descritos en lenguaje natural, no un conjunto fijo de etiquetas |
| PCS | «Promptable Concept Segmentation» | La tarea central de SAM 3 — dado un sintagma nominal o un ejemplar de imagen, segmentar todas las instancias coincidentes |
| Concept prompt | «La entrada de texto» | Sintagma nominal corto o ejemplar de imagen; no una oración completa |
| Presence head | «¿Está aquí?» | Módulo de SAM 3 que decide si el concepto existe en la imagen antes de la localización |
| SA-CO | «Benchmark de SAM 3» | Benchmark de segmentación de vocabulario abierto con 270K conceptos; 50x más grande que los benchmarks anteriores de vocabulario abierto |
| Object Multiplex | «Actualización de SAM 3.1» | Tracking multiobjeto con memoria compartida; tracking conjunto rápido de muchas instancias |
| Grounded SAM 2 | «Pipeline modular» | Cascada detector + SAM 2; sigue siendo relevante cuando importa poder intercambiar el detector |
| SAM-MI | «Variante eficiente de SAM» | Mask Injection para una aceleración de 1.6x sobre Grounded-SAM |

## Lecturas adicionales

- [SAM 3: Segment Anything with Concepts (arXiv 2511.16719)](https://arxiv.org/abs/2511.16719)
- [SAM 3.1 Object Multiplex (Meta AI, marzo de 2026)](https://ai.meta.com/blog/segment-anything-model-3/)
- [Página del modelo SAM 3 en Hugging Face](https://huggingface.co/facebook/sam3)
- [Tutorial de Grounded SAM 2 (PyImageSearch)](https://pyimagesearch.com/2026/01/19/grounded-sam-2-from-open-set-detection-to-segmentation-and-tracking/)
- [Documentación de SAM 3 de Ultralytics](https://docs.ultralytics.com/models/sam-3/)
- [SAM3-I: Instruction-aware SAM (arXiv 2512.04585)](https://arxiv.org/abs/2512.04585)