# Visión de vocabulario abierto — CLIP

> Entrena conjuntamente un codificador de imágenes y un codificador de texto para que los pares (imagen, pie de foto) coincidentes caigan en el mismo punto de un espacio compartido. Ese es todo el truco.

**Type:** Construir + Usar
**Languages:** Python
**Prerequisites:** Fase 4 Lección 14 (ViT), Fase 4 Lección 17 (Auto-supervisado)
**Time:** ~45 minutos

## Objetivos de aprendizaje

- Explicar la arquitectura de dos torres de CLIP y el objetivo de entrenamiento contrastivo
- Usar un CLIP preentrenado (o SigLIP) para clasificación zero-shot sin ningún entrenamiento específico de tarea
- Implementar clasificación zero-shot desde cero: codificar los prompts de clase, calcular la similitud coseno y tomar el argmax
- Distinguir CLIP, SigLIP, OpenCLIP y los modelos LLaVA/LLaMA-vision — para qué sirve cada uno en 2026

## El problema

Los clasificadores tradicionales son de vocabulario cerrado: un modelo ImageNet de 1000 clases solo puede predecir 1000 etiquetas. Cada categoría nueva requiere datos etiquetados y una cabeza reentrenada.

CLIP (Radford et al., OpenAI 2021) demostró que entrenar con 400M de pares (imagen, pie de foto) extraídos de la web produce un modelo capaz de clasificar en cualquier conjunto de categorías en tiempo de inferencia, descritas puramente en lenguaje natural. Le das una clase nueva escribiendo una frase.

Esa capacidad — la transferencia zero-shot — es la razón por la que todo sistema de visión moderno empieza con un checkpoint de la familia CLIP. La detección (Grounding DINO, OWL-ViT), la segmentación (CLIPSeg, SAM), la recuperación (retrieval), la moderación de contenido, los VLMs y la generación de texto a imagen se construyen todos sobre embeddings conjuntos al estilo CLIP.

## El concepto

### Dos torres

```mermaid
flowchart LR
    IMG["Image"] --> IENC["Image encoder<br/>(ViT-L/14)"] --> IEMB["Image embedding<br/>(1024,)"]
    TXT["Caption"] --> TENC["Text encoder<br/>(transformer)"] --> TEMB["Text embedding<br/>(1024,)"]
    IEMB --> SIM["Cosine similarity"]
    TEMB --> SIM

    style IENC fill:#dbeafe,stroke:#2563eb
    style TENC fill:#fef3c7,stroke:#d97706
    style SIM fill:#dcfce7,stroke:#16a34a
```

Ambos codificadores terminan en una proyección lineal a la misma dimensión de embedding (512 para CLIP-B/32, 1024 para CLIP-L/14). Normaliza con L2 y calcula la similitud coseno.

### El objetivo

Dado un batch de $N$ pares (imagen, pie de foto), construye una matriz de similitud $N \times N$. Entrena ambos codificadores para que la diagonal (pares coincidentes) tenga alta similitud y las posiciones fuera de la diagonal (pares no coincidentes) tengan baja similitud.

```
sim_matrix = image_embeddings @ text_embeddings.T / tau

loss_i2t = cross_entropy(sim_matrix,       targets=arange(N))
loss_t2i = cross_entropy(sim_matrix.T,     targets=arange(N))
loss = (loss_i2t + loss_t2i) / 2
```

Simétrico porque tanto la recuperación de imagen a texto como la de texto a imagen deben funcionar. `tau` (temperatura) se aprende típicamente como un parámetro escalar, inicializado a 0.07.

### SigLIP: una pérdida mejor

SigLIP (Zhai et al., 2023) reemplazó el softmax por un sigmoide por par:

```math
\begin{aligned}
\text{loss} &= \mathop{\mathrm{mean}}\limits_{\text{pairs}} \log\left(1 + \exp(-y_{ij} \cdot \text{sim}_{ij})\right) \\
y_{ij} &= \begin{cases} +1 & \text{if matching} \\ -1 & \text{otherwise} \end{cases}
\end{aligned}
```

La pérdida por par elimina la normalización a nivel de batch que CLIP requiere. SigLIP entrena mejor con tamaños de batch pequeños e iguala o supera a CLIP con la misma cantidad de datos.

### Clasificación zero-shot

Dado un CLIP entrenado:

1. Para cada clase, compón un prompt: "a photo of a {class}".
2. Codifica todos los prompts de clase con el codificador de texto -> `T` de forma (C, d).
3. Codifica la imagen de prueba -> `I` de forma (1, d).
4. Similitud = `I @ T.T` de forma (1, C).
5. Argmax -> clase predicha.

La ingeniería de prompts importa. OpenAI publicó 80 plantillas de prompt para ImageNet ("a photo of a {}", "a blurry photo of a {}", "a sketch of a {}", ...). Promedia los embeddings de todas las plantillas por clase para ganar un 1-3% adicional de precisión top-1.

### Dónde se usan los modelos estilo CLIP en 2026

- **Clasificación zero-shot** — uso directo.
- **Recuperación de imágenes** — codifica todas las imágenes una vez, embebe la consulta en la inferencia.
- **Detección condicionada por texto** — Grounding DINO y OWL-ViT envuelven una torre de texto de CLIP alrededor de un detector.
- **Segmentación condicionada por texto** — CLIPSeg; SAM usa entradas de prompts de texto vía CLIP.
- **VLMs** — LLaVA, Qwen-VL e InternVL conectan un codificador de visión de la familia CLIP a un LLM.
- **Generación de texto a imagen** — Stable Diffusion y DALL-E 3 se condicionan con los embeddings de texto de CLIP.

Una vez que tienes un espacio de embeddings compartido, toda tarea de visión+lenguaje se convierte en un cálculo de distancias.

```figure
clip-contrastive
```

## Constrúyelo

### Paso 1: Un modelo diminuto de dos torres

El CLIP real es ViT + transformer. En esta lección las torres son MLPs pequeños sobre características preextraídas, de modo que la señal de entrenamiento sea visible en CPU.

```python
import torch
import torch.nn as nn
import torch.nn.functional as F


class TwoTower(nn.Module):
    def __init__(self, img_in=128, txt_in=64, emb=64):
        super().__init__()
        self.image_proj = nn.Sequential(nn.Linear(img_in, 128), nn.ReLU(), nn.Linear(128, emb))
        self.text_proj = nn.Sequential(nn.Linear(txt_in, 128), nn.ReLU(), nn.Linear(128, emb))
        self.logit_scale = nn.Parameter(torch.ones([]) * 2.6592)  # ln(1/0.07)

    def forward(self, img_feats, txt_feats):
        i = F.normalize(self.image_proj(img_feats), dim=-1)
        t = F.normalize(self.text_proj(txt_feats), dim=-1)
        return i, t, self.logit_scale.exp()
```

Dos proyecciones, salida de dimensión compartida, temperatura aprendida. La misma forma que la API del CLIP real.

### Paso 2: Pérdida contrastiva

```python
def clip_loss(image_emb, text_emb, logit_scale):
    N = image_emb.size(0)
    sim = logit_scale * image_emb @ text_emb.T
    targets = torch.arange(N, device=sim.device)
    l_i = F.cross_entropy(sim, targets)
    l_t = F.cross_entropy(sim.T, targets)
    return (l_i + l_t) / 2
```

Simétrica. Un logit_scale más alto = softmax más agudo = mayor confianza pero riesgo de inestabilidad.

### Paso 3: Clasificador zero-shot

```python
@torch.no_grad()
def zero_shot_classify(model, image_feats, class_text_feats, class_names):
    """
    image_feats:      (N, img_in)
    class_text_feats: (C, txt_in)   one averaged embedding per class
    """
    i = F.normalize(model.image_proj(image_feats), dim=-1)
    t = F.normalize(model.text_proj(class_text_feats), dim=-1)
    sim = i @ t.T
    pred = sim.argmax(dim=-1)
    return [class_names[p] for p in pred.tolist()]
```

Una línea por paso. Este es exactamente el procedimiento zero-shot que se usa con un checkpoint de CLIP en producción.

### Paso 4: Comprobación de coherencia

```python
torch.manual_seed(0)
model = TwoTower()

img = torch.randn(8, 128)
txt = torch.randn(8, 64)
i, t, scale = model(img, txt)
loss = clip_loss(i, t, scale)
print(f"batch size: {i.size(0)}   loss: {loss.item():.3f}")
```

La pérdida debería estar cerca de `log(N) = log(8) = 2.08` para un modelo inicializado aleatoriamente — el objetivo de entropía cruzada simétrica cuando aún no se ha aprendido ninguna estructura.

## Úsalo

OpenCLIP es el predeterminado de la comunidad en 2026:

```python
import open_clip
import torch
from PIL import Image

model, _, preprocess = open_clip.create_model_and_transforms("ViT-B-32", pretrained="laion2b_s34b_b79k")
tokenizer = open_clip.get_tokenizer("ViT-B-32")

image = preprocess(Image.open("dog.jpg")).unsqueeze(0)
text = tokenizer(["a photo of a dog", "a photo of a cat", "a photo of a car"])

with torch.no_grad():
    image_features = model.encode_image(image)
    text_features = model.encode_text(text)
    image_features = image_features / image_features.norm(dim=-1, keepdim=True)
    text_features = text_features / text_features.norm(dim=-1, keepdim=True)
    probs = (100.0 * image_features @ text_features.T).softmax(dim=-1)

print(probs)
```

SigLIP es más reciente, entrena mejor a escalas pequeñas y es el preferido para trabajo nuevo: `google/siglip-base-patch16-224`. Hugging Face distribuye ambos.

## Entrégalo

Esta lección produce:

- `outputs/prompt-zero-shot-class-picker.md` — un prompt que diseña plantillas de clase para CLIP zero-shot dada una lista de clases y un dominio.
- `outputs/skill-image-text-retriever.md` — una skill que construye un índice de embeddings de imágenes con cualquier checkpoint de CLIP y soporta consulta por texto y consulta por imagen.

## Ejercicios

1. **(Fácil)** Usa un OpenCLIP ViT-B/32 preentrenado y haz clasificación zero-shot sobre CIFAR-10 con el conjunto de 80 plantillas de prompt. Reporta la precisión top-1; debería rondar el 85-90%.
2. **(Medio)** Compara embeddings de plantilla única ("a photo of a {}") frente a embeddings promediados de 80 plantillas en la misma tarea de CIFAR-10. Cuantifica la brecha y explica por qué ayudan las plantillas.
3. **(Difícil)** Construye un índice de recuperación de imágenes zero-shot: calcula los embeddings de 1.000 imágenes con CLIP, construye un índice FAISS y consulta con una descripción en lenguaje natural. Reporta el recall@5 de recuperación para 20 consultas reservadas que escribas a mano.

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|----------------|----------------------|
| Dos torres | "Encoder dual" | Codificadores de imagen y de texto separados que terminan en una cabeza de proyección de dimensión compartida |
| Zero-shot | "Sin entrenamiento específico de tarea" | Clasificar en clases descritas solo por texto en la inferencia; no se toca ninguna etiqueta |
| Temperatura / logit_scale | "tau" | Escalar aprendido que multiplica la matriz de similitud antes del softmax |
| Plantilla de prompt | "A photo of a {}" | Envoltorio en lenguaje natural alrededor de los nombres de clase; promediar muchas plantillas aumenta la precisión zero-shot |
| CLIP | "Modelo imagen+texto" | El modelo de OpenAI de 2021; el vocabulario del campo en 2026 |
| SigLIP | "CLIP con sigmoide" | Sustituye el softmax por un sigmoide por par; entrena mejor con batches pequeños |
| OpenCLIP | "Reproducción abierta" | Variantes de CLIP entrenadas por la comunidad sobre LAION; predeterminado en producción para pipelines de código abierto |
| VLM | "Modelo visión-lenguaje" | Un codificador de la familia CLIP más un LLM, entrenado para responder preguntas sobre imágenes |

## Lecturas recomendadas

- [CLIP: Learning Transferable Visual Models from Natural Language Supervision (Radford et al., 2021)](https://arxiv.org/abs/2103.00020)
- [SigLIP: Sigmoid Loss for Language-Image Pre-Training (Zhai et al., 2023)](https://arxiv.org/abs/2303.15343)
- [OpenCLIP](https://github.com/mlfoundations/open_clip) — la base de código de la comunidad
- [Oquab et al. (2023). DINOv2: Learning Robust Visual Features without Supervision](https://arxiv.org/abs/2304.07193) — el paper, con benchmarks de características frente a modelos estilo CLIP y estilo MAE