# Recuperación de imágenes y aprendizaje métrico

> Un sistema de recuperación ordena los candidatos según una distancia en el espacio de embeddings. El aprendizaje métrico es la disciplina de dar forma a ese espacio para que las distancias signifiquen lo que quieres.

**Type:** Build
**Languages:** Python
**Prerequisites:** Fase 4 Lección 14 (ViT), Fase 4 Lección 18 (CLIP)
**Time:** ~45 minutos

## Objetivos de aprendizaje

- Explicar las pérdidas de aprendizaje métrico triplet, contrastivas y basadas en proxies, y elegir la adecuada para un conjunto de datos dado
- Implementar correctamente la normalización L2 y la similitud coseno, y auditar la diferencia entre la recuperación del «mismo ítem» y la de la «misma clase»
- Construir un índice FAISS, consultarlo con texto y con imágenes, e informar el recall@K para un conjunto de consultas reservado
- Usar DINOv2, CLIP y SigLIP como backbones de embeddings listos para usar y saber cuándo gana cada uno

## El problema

La recuperación está en todas partes en la visión en producción: detección de duplicados, búsqueda inversa de imágenes, búsqueda visual («encuentra productos similares»), reidentificación de rostros, re-ID de personas para videovigilancia, emparejamiento a nivel de instancia para e-commerce. La pregunta del producto siempre es la misma: «dada esta imagen de consulta, ordena mi catálogo».

Dos decisiones de diseño dan forma a todo el sistema. El embedding: qué modelo produce los vectores. El índice: cómo encontrar los vecinos más cercanos a escala. Ambos son commodities en 2026 (DINOv2 para el embedding, FAISS para el índice), lo que eleva el listón: la parte difícil es definir *qué cuenta como similar* para tu aplicación y, a continuación, dar forma al espacio de embeddings para que las distancias coincidan.

Ese trabajo de dar forma es el aprendizaje métrico. Es una disciplina pequeña pero de gran impacto.

## El concepto

### La recuperación de un vistazo

```mermaid
flowchart LR
    Q["Query image<br/>or text"] --> ENC["Encoder"]
    ENC --> EMB["Query embedding"]
    EMB --> IDX["FAISS index"]
    CAT["Catalogue images"] --> ENC2["Encoder (same)"] --> IDX_BUILD["Build index"]
    IDX_BUILD --> IDX
    IDX --> RANK["Top-k nearest<br/>by cosine / L2"]
    RANK --> OUT["Ranked results"]

    style ENC fill:#dbeafe,stroke:#2563eb
    style IDX fill:#fef3c7,stroke:#d97706
    style OUT fill:#dcfce7,stroke:#16a34a
```

### Las cuatro familias de pérdidas

| Pérdida | Requiere | Pros | Contras |
|---------|----------|------|---------|
| **Contrastiva** | (ancla, positiva) + negativos | Simple, funciona con cualquier etiqueta de par | Converge lentamente sin muchos negativos |
| **Triplet** | (ancla, positiva, negativa) | Intuitiva; control directo del margen | El minado de tripletes difíciles es costoso |
| **NT-Xent / InfoNCE** | Pares + negativos minados del batch | Escala a batches grandes | Requiere un batch grande o una cola de momentum |
| **Basada en proxies (ProxyNCA)** | Solo etiquetas de clase | Rápida, estable, sin minado | Puede sobreajustarse a los proxies en conjuntos de datos pequeños |

Para la mayoría de los casos de uso en producción, empieza con un backbone preentrenado y añade un fine-tuning de aprendizaje métrico solo si los embeddings listos para usar rinden peor en tu conjunto de prueba.

### El triplet loss, formalmente

```math
L = \max\left(0, \lVert f(a) - f(p) \rVert^2 - \lVert f(a) - f(n) \rVert^2 + \text{margin}\right)
```

Acerca el ancla `a` a la positiva `p`, aléjala de la negativa `n`, con un `margin` que garantiza una separación. La estructura de tres imágenes se generaliza a cualquier ordenación de similitud.

El minado importa: los tripletes fáciles (`n` ya lejos de `a`) aportan pérdida cero; solo los tripletes difíciles enseñan algo a la red. El minado semi-hard (`n` más lejos que `p` pero dentro del margen) es la receta de FaceNet de 2016 y sigue dominando.

### Similitud coseno frente a L2

Dos métricas, dos convenciones:

- **Coseno**: ángulo entre vectores. Requiere embeddings normalizados L2.
- **L2**: distancia euclídea. Funciona sobre embeddings crudos o normalizados, pero suele combinarse con embeddings normalizados L2 + L2 al cuadrado.

Para la mayoría de las redes modernas ambas son equivalentes: `||a - b||^2 = 2 - 2 cos(a, b)` cuando `||a|| = ||b|| = 1`. Elige la convención que coincida con el entrenamiento de tus embeddings; mezclarlas cambia silenciosamente lo que significa «más cercano».

### Recall@K

La métrica estándar de recuperación:

```
recall@K = fraction of queries where at least one correct match is in the top K results
```

Informa recall@1, @5 y @10 lado a lado. Un recall@10 por encima de 0,95 con un recall@1 por debajo de 0,5 significa que el espacio de embeddings tiene la estructura correcta pero el ordenamiento es ruidoso — prueba fine-tunings más largos o un paso de re-ranking.

Para la detección de duplicados importa más la precision@K, porque cada falso positivo es un error visible para el usuario. Para la búsqueda visual, el recall@K es la señal del producto.

### FAISS en un párrafo

Facebook AI Similarity Search. La biblioteca de facto para la búsqueda de vecinos más cercanos. Tres opciones de índice:

- `IndexFlatIP` / `IndexFlatL2` — fuerza bruta, exacto, sin entrenamiento. Úsalo hasta ~1M de vectores.
- `IndexIVFFlat` — particiona en K celdas y busca solo en las pocas celdas más cercanas. Aproximado, rápido, necesita datos de entrenamiento.
- `IndexHNSW` — basado en grafos, el más rápido para muchas consultas, índice de gran tamaño.

Para 100k vectores probablemente quieras `IndexFlatIP` con similitud coseno. Para 10M quieres `IndexIVFFlat`. Para 100M+, en combinación con cuantización por producto (`IndexIVFPQ`).

### Recuperación a nivel de instancia vs. a nivel de categoría

Dos problemas muy distintos con el mismo nombre:

- **A nivel de categoría** — «encuentra gatos en mi catálogo». Similitud condicionada a la clase; los embeddings de CLIP / DINOv2 listos para usar funcionan bien.
- **A nivel de instancia** — «encuentra *este producto exacto* en mi catálogo». Requiere discriminación de grano fino entre objetos visualmente similares de la misma clase; los embeddings listos para usar rinden peor; el fine-tuning con aprendizaje métrico es decisivo.

Pregunta siempre cuál de los dos estás resolviendo antes de elegir un modelo.

```figure
metric-embedding
```

## Constrúyelo

### Paso 1: Triplet loss

```python
import torch
import torch.nn.functional as F

def triplet_loss(anchor, positive, negative, margin=0.2):
    d_ap = F.pairwise_distance(anchor, positive, p=2)
    d_an = F.pairwise_distance(anchor, negative, p=2)
    return F.relu(d_ap - d_an + margin).mean()
```

Una línea. Funciona sobre embeddings normalizados L2 o crudos.

### Paso 2: Minado semi-hard

Dado un batch de embeddings y sus etiquetas, encuentra el negativo semi-hard más difícil para cada ancla.

```python
def semi_hard_negatives(emb, labels, margin=0.2):
    dist = torch.cdist(emb, emb)
    same_class = labels[:, None] == labels[None, :]
    diff_class = ~same_class
    N = emb.size(0)

    positives = dist.clone()
    positives[~same_class] = float("-inf")
    positives.fill_diagonal_(float("-inf"))
    pos_idx = positives.argmax(dim=1)

    semi_hard = dist.clone()
    semi_hard[same_class] = float("inf")
    d_ap = dist[torch.arange(N), pos_idx].unsqueeze(1)
    semi_hard[dist <= d_ap] = float("inf")
    neg_idx = semi_hard.argmin(dim=1)

    fallback_mask = semi_hard[torch.arange(N), neg_idx] == float("inf")
    if fallback_mask.any():
        hardest = dist.clone()
        hardest[same_class] = float("inf")
        neg_idx = torch.where(fallback_mask, hardest.argmin(dim=1), neg_idx)
    return pos_idx, neg_idx
```

Cada ancla recibe la positiva más difícil de su clase y un negativo semi-hard que está más lejos que la positiva pero dentro del margen.

### Paso 3: Recall@K

```python
def recall_at_k(query_emb, gallery_emb, query_labels, gallery_labels, k=1):
    sim = query_emb @ gallery_emb.T
    _, top_k = sim.topk(k, dim=-1)
    matches = (gallery_labels[top_k] == query_labels[:, None]).any(dim=-1)
    return matches.float().mean().item()
```

El top-k por producto interno sobre embeddings normalizados L2 equivale al top-k por coseno. Informa la proporción media de consultas con al menos un vecino correcto.

### Paso 4: Uniéndolo todo

```python
import torch
import torch.nn as nn
from torch.optim import Adam

class Encoder(nn.Module):
    def __init__(self, in_dim=128, emb_dim=64):
        super().__init__()
        self.net = nn.Sequential(
            nn.Linear(in_dim, 128), nn.ReLU(),
            nn.Linear(128, emb_dim),
        )

    def forward(self, x):
        return F.normalize(self.net(x), dim=-1)

torch.manual_seed(0)
num_classes = 6
protos = F.normalize(torch.randn(num_classes, 128), dim=-1)

def sample_batch(bs=32):
    labels = torch.randint(0, num_classes, (bs,))
    x = protos[labels] + 0.15 * torch.randn(bs, 128)
    return x, labels

enc = Encoder()
opt = Adam(enc.parameters(), lr=3e-3)

for step in range(200):
    x, y = sample_batch(32)
    emb = enc(x)
    pos_idx, neg_idx = semi_hard_negatives(emb, y)
    loss = triplet_loss(emb, emb[pos_idx], emb[neg_idx])
    opt.zero_grad(); loss.backward(); opt.step()
```

Tras unos cientos de pasos, los clústeres de los embeddings forman un clúster por clase.

## Úsalo

Stacks de producción en 2026:

- **DINOv2 + FAISS** — recuperación visual de propósito general. Funciona listo para usar.
- **CLIP + FAISS** — cuando las consultas son texto.
- **DINOv2 con fine-tuning + FAISS** — recuperación a nivel de instancia, re-ID facial, moda, e-commerce.
- **Milvus / Weaviate / Qdrant** — wrappers gestionados de bases de datos vectoriales sobre FAISS o HNSW.

Para una recuperación de instancias SOTA, la receta es: backbone DINOv2, añadir una cabeza de embedding, hacer fine-tuning con una pérdida triplet o InfoNCE sobre pares etiquetados por instancia e indexar en FAISS.

## Ponlo en producción

Esta lección produce:

- `outputs/prompt-retrieval-loss-picker.md` — un prompt que elige triplet / InfoNCE / ProxyNCA para un problema de recuperación dado.
- `outputs/skill-recall-at-k-runner.md` — una skill que escribe un harness de evaluación limpio para recall@K con particiones train/val/gallery y un contrato de datos adecuado.

## Ejercicios

1. **(Fácil)** Ejecuta el ejemplo de juguete de arriba. Representa los embeddings con PCA antes y después del entrenamiento para ver cómo se forman los seis clústeres.
2. **(Medio)** Añade una implementación de la pérdida ProxyNCA: un «proxy» aprendido por clase, entropía cruzada estándar sobre la similitud coseno. Compara la velocidad de convergencia frente al triplet loss en los datos de juguete.
3. **(Difícil)** Toma 1000 imágenes de validación de ImageNet, obtén sus embeddings con DINOv2 vía HuggingFace, construye un índice plano FAISS e informa recall@{1, 5, 10} contra las mismas imágenes como consultas (debería ser 1,0) y contra una partición reservada usando las etiquetas de ImageNet como ground truth.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|---------|----------------------|----------------------------|
| Aprendizaje métrico | «Dar forma al espacio» | Entrenar un codificador para que las distancias en su espacio de salida reflejen una similitud objetivo |
| Triplet loss | «Atraer y empujar» | $L = \max(0, d(a, p) - d(a, n) + \text{margin})$; la pérdida canónica del aprendizaje métrico |
| Minado semi-hard | «Negativos útiles» | Negativos más alejados del ancla que la positiva pero dentro del margen; empíricamente los más informativos |
| Pérdida basada en proxies | «Prototipos de clase» | Un proxy aprendido por clase; entropía cruzada sobre la similitud con los proxies; sin minado de pares |
| Recall@K | «Tasa de acierto en el top-K» | Fracción de consultas con al menos un resultado correcto en el top K |
| Recuperación de instancias | «Encuentra esta cosa exacta» | Emparejamiento de grano fino; las características listas para usar suelen rendir por debajo |
| FAISS | «La biblioteca de NN» | La biblioteca de vecinos más cercanos de Facebook; admite índices exactos y aproximados |
| HNSW | «Índice de grafos» | Hierarchical navigable small world; NN aproximada y rápida con un pequeño sobrecoste de memoria |

## Lecturas adicionales

- [FaceNet: A Unified Embedding for Face Recognition (Schroff et al., 2015)](https://arxiv.org/abs/1503.03832) — el artículo del triplet loss / minado semi-hard
- [In Defense of the Triplet Loss for Person Re-Identification (Hermans et al., 2017)](https://arxiv.org/abs/1703.07737) — guía práctica del fine-tuning con triplet loss
- [Documentación de FAISS](https://github.com/facebookresearch/faiss/wiki) — todos los índices, todos los compromisos
- [SMoT: Metric Learning Taxonomy (Kim et al., 2021)](https://arxiv.org/abs/2010.06927) — estudio de las pérdidas modernas y sus conexiones