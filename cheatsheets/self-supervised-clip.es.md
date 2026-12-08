---
id: self-supervised-clip
title: Self-Supervised Vision, CLIP and Retrieval
code: SS
subtitle: Pretrain without labels, align images and text, classify zero-shot, shape embeddings and search them. PyTorch.
hue: 285
sources: phases/04-computer-vision/17-self-supervised-vision, phases/04-computer-vision/18-open-vocab-clip, phases/04-computer-vision/20-image-retrieval-metric, phases/12-multimodal-ai/02-clip-contrastive-pretraining
source_hash: 7c8ba7f92fca8ec6
---

## Familias y modelos
type: concepts
from: phases/04-computer-vision/17-self-supervised-vision/docs/en.md, phases/04-computer-vision/18-open-vocab-clip/docs/en.md, phases/04-computer-vision/20-image-retrieval-metric/docs/en.md, phases/12-multimodal-ai/02-clip-contrastive-pretraining/docs/en.md

- **Contrastivo (SimCLR, MoCo, CLIP)**: acerca dos vistas. Aleja el resto del batch.
- **Teacher-student (DINO, BYOL, iBOT)**: el estudiante iguala a un teacher EMA. Sin negativos.
- **Masked (MAE, BEiT, SimMIM)**: enmascara el 75% de los patches. Reconstruye los píxeles.
- **CLIP**: torres de imagen y texto en un espacio. 400M pares web, sin etiquetas.
- **SigLIP**: sigmoide por par. Sin all-gather. Entrena mejor con batches pequeños.
- **Linear probe**: encoder congelado más una capa lineal. Mide la calidad de las features.
- **Probe top-1**: SimCLR ~71%, DINO ~77%, MAE ~76%, DINOv2 ~86%.
- **Retrieval por categoría o instancia**: los embeddings off-the-shelf sirven para categoría. La instancia necesita metric learning.

## Las dos torres de CLIP
type: architecture
from: phases/04-computer-vision/18-open-vocab-clip/docs/en.md, phases/12-multimodal-ai/02-clip-contrastive-pretraining/docs/en.md

```arch
node | img | 1,1 | Image | batch of N | client
node | ienc | 2,1 | Image encoder | ViT or ResNet | model
node | inorm | 3,1 | L2 normalise | (N, D)
node | txt | 1,2 | Caption | N captions | client
node | tenc | 2,2 | Text encoder | transformer | model
node | tnorm | 3,2 | L2 normalise | (N, D)
node | sim | 4,1 | Similarity S | N x N, over tau
node | loss | 4,2 | Symmetric CE | (i2t + t2i) / 2
edge | img | ienc |
edge | ienc | inorm |
edge | txt | tenc |
edge | tenc | tnorm |
edge | inorm | sim |
edge | tnorm | sim |
edge | sim | loss | diagonal targets
```

## Fórmulas
type: concepts
from: phases/04-computer-vision/17-self-supervised-vision/docs/en.md, phases/04-computer-vision/18-open-vocab-clip/docs/en.md, phases/04-computer-vision/20-image-retrieval-metric/docs/en.md, phases/12-multimodal-ai/02-clip-contrastive-pretraining/docs/en.md

- **InfoNCE**: $-\log \frac{\exp(\mathrm{sim}(z_i, z_j)/\tau)}{\sum_{k \ne i} \exp(\mathrm{sim}(z_i, z_k)/\tau)}$
- **Matriz CLIP**: $S_{ij} = \cos(f(x_i), g(y_j)) / \tau$. Forma N x N.
- **Loss de CLIP**: CE sobre filas más CE sobre columnas, dividido por 2.
- **SigLIP**: $\log(1 + \exp(-y_{ij} \, \mathrm{sim}_{ij}))$ por par, con $y_{ij} = \pm 1$.
- **EMA de DINO**: $\theta_t \leftarrow m \, \theta_t + (1 - m) \, \theta_s$
- **Triplet**: $\max(0, \lVert f(a) - f(p) \rVert^2 - \lVert f(a) - f(n) \rVert^2 + \mathrm{margin})$
- **Coseno y L2**: $\lVert a - b \rVert^2 = 2 - 2 \cos(a, b)$ para vectores unitarios.
- **Recall@K**: fracción de queries con un match correcto en el top K.

## InfoNCE y enmascarado MAE
type: annotated-code
lang: python
from: phases/04-computer-vision/17-self-supervised-vision/docs/en.md, phases/04-computer-vision/17-self-supervised-vision/code/main.py

```python
def info_nce(z1, z2, tau=0.1):                   # z1, z2 L2-normalised
    N, D = z1.shape
    z = torch.cat([z1, z2], dim=0)               # (2N, D)
    sim = z @ z.T / tau                          # (2N, 2N)
    mask = torch.eye(2 * N, dtype=torch.bool, device=z.device)
    sim = sim.masked_fill(mask, float("-inf"))   # no self match
    targets = torch.cat([torch.arange(N, 2 * N), torch.arange(0, N)]).to(z.device)
    return F.cross_entropy(sim, targets)
num_patches = 196
visible, masked = random_mask_indices(num_patches, mask_ratio=0.75)  # keep 25%
```

## Loss de CLIP y zero-shot
type: annotated-code
lang: python
from: phases/04-computer-vision/18-open-vocab-clip/docs/en.md, phases/04-computer-vision/18-open-vocab-clip/code/main.py

```python
sim = logit_scale * image_emb @ text_emb.T       # (N, N)
targets = torch.arange(N, device=sim.device)     # match on the diagonal
l_i = F.cross_entropy(sim, targets)              # image to text
l_t = F.cross_entropy(sim.T, targets)            # text to image
loss = (l_i + l_t) / 2                           # random init: near log(N)
i = F.normalize(model.image_proj(image_feats), dim=-1)
t = F.normalize(model.text_proj(class_text_feats), dim=-1)
pred = (i @ t.T).argmax(dim=-1)                  # one class per image
```

## Loss de triplet y recall@K
type: annotated-code
lang: python
from: phases/04-computer-vision/20-image-retrieval-metric/docs/en.md, phases/04-computer-vision/20-image-retrieval-metric/code/main.py

```python
def triplet_loss(anchor, positive, negative, margin=0.2):
    d_ap = F.pairwise_distance(anchor, positive, p=2)
    d_an = F.pairwise_distance(anchor, negative, p=2)
    return F.relu(d_ap - d_an + margin).mean()
pos_idx, neg_idx = semi_hard_negatives(emb, y)   # hardest positive, semi-hard negative
loss = triplet_loss(emb, emb[pos_idx], emb[neg_idx])
sim = query_emb @ gallery_emb.T                  # cosine on unit vectors
_, top_k = sim.topk(k, dim=-1)
matches = (gallery_labels[top_k] == query_labels[:, None]).any(dim=-1)
matches.float().mean().item()                    # recall@K
```

## Clasificación zero-shot
type: flow
from: phases/04-computer-vision/18-open-vocab-clip/docs/en.md, phases/12-multimodal-ai/02-clip-contrastive-pretraining/outputs/skill-clip-zero-shot.md

1. **Prompts**: escribe "a photo of a {class}" para cada clase.
2. **Ensemble**: promedia muchas plantillas por clase para 1-3% más de top-1.
3. **Torre de texto**: codifica los prompts. `T` tiene forma (C, d).
4. **Torre de imagen**: codifica la imagen. `I` tiene forma (1, d).
5. **Normaliza**: pon ambos lados a longitud unitaria.
6. **Score**: `I @ T.T` da forma (1, C).
7. **Predice**: el argmax da la clase. Avisa cuando el score top-1 baja de 0.2.

## Tareas en código
type: task-table
span: 2
from: phases/04-computer-vision/17-self-supervised-vision/code/main.py, phases/04-computer-vision/18-open-vocab-clip/code/main.py, phases/04-computer-vision/20-image-retrieval-metric/code/main.py, phases/12-multimodal-ai/02-clip-contrastive-pretraining/code/main.py

| Tarea | Código |
|---|---|
| Loss contrastiva sobre dos vistas | `info_nce(z1, z2, tau=0.1)` |
| Teacher DINO con centring | `DinoHead().teacher(x, temp=0.04)` |
| Loss simétrica de CLIP | `clip_loss(i, t, logit_scale)` |
| Etiquetas zero-shot | `zero_shot_classify(model, image_feats, class_text_feats, class_names)` |
| Minar negativos semi-duros | `semi_hard_negatives(emb, labels, margin=0.2)` |
| Recall at K | `recall_at_k(query_emb, gallery_emb, query_labels, gallery_labels, k=1)` |
| InfoNCE simétrico en Python puro | `infonce_loss(S)` |
| Loss por par de SigLIP | `sigmoid_loss(S, bias=0.0)` |

## Valores por defecto y números
type: defaults
from: phases/04-computer-vision/17-self-supervised-vision/docs/en.md, phases/04-computer-vision/17-self-supervised-vision/code/main.py, phases/04-computer-vision/18-open-vocab-clip/docs/en.md, phases/04-computer-vision/20-image-retrieval-metric/code/main.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `tau` de SimCLR | 0.1 | Menor es másafilado, necesita más negativos |
| Init de `tau` de CLIP | 0.07 | Aprendido. `logit_scale` arranca en ln(1/0.07) |
| Batch de SimCLR | 512-8192 | Muchos negativos por positivo |
| `mask_ratio` de MAE | 0.75 | BERT enmascara el 15% de los tokens |
| Decoder de MAE | 8 capas, 512 dims | El encoder solo ve los patches visibles |
| m EMA de DINO | 0.996 | El teacher es un EMA del student |
| `temp` del teacher DINO | 0.04 | `temp` del student 0.1 |
| `margin` de triplet | 0.2 | Mismo margin para el mining semi-duro |

## Elegir un índice FAISS
type: command-table
from: phases/04-computer-vision/20-image-retrieval-metric/docs/en.md

| Comando | Qué hace |
|---|---|
| `IndexFlatIP` | Producto interno exacto. Coseno sobre 100k vectores |
| `IndexFlatL2` | L2 exacto, fuerza bruta, sin entrenamiento |
| `IndexIVFFlat` | K celdas, busca en las más cercanas. Necesita entrenamiento. 10M |
| `IndexHNSW` | Índice de grafo. El más rápido para muchas queries. Índice grande |
| `IndexIVFPQ` | Añade cuantización de producto. 100M+ vectores |
| DINOv2 + FAISS | Retrieval visual general, off-the-shelf |
| CLIP + FAISS | Las queries son texto |
| DINOv2 fine-tuneado + FAISS | Retrieval de instancia, re-ID, e-commerce |

## Solución de problemas
type: troubleshooting
from: phases/04-computer-vision/17-self-supervised-vision/docs/en.md, phases/04-computer-vision/20-image-retrieval-metric/docs/en.md, phases/12-multimodal-ai/02-clip-contrastive-pretraining/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| InfoNCE falla con batch 32 | Demasiados pocos negativos | Batch 512-8192 o una cola de momentum |
| DINO da un vector constante | Colapso de representación | Centra y afila el teacher |
| La tarea masked es demasiado fácil | Mask ratio muy bajo | Enmascara el 75% de los patches |
| Recall@10 alto, recall@1 bajo | Ranking ruidoso | Fine-tune más largo o re-rank |
| Los vecinos más cercanos cambian | Coseno y L2 mezclados | Casa con el entrenamiento del embedding |
| La búsqueda de instancia falla | Features off-the-shelf | Fine-tune con metric learning |
| Loss de triplet cerca de 0 | Triplets fáciles | Mining semi-duro |
| La loss de softmax es lenta en muchas GPUs | All-gather de embeddings | Usa la loss sigmoide |

## Preguntas
type: qa
from: phases/04-computer-vision/17-self-supervised-vision/docs/en.md, phases/04-computer-vision/18-open-vocab-clip/docs/en.md, phases/12-multimodal-ai/02-clip-contrastive-pretraining/docs/en.md

- **¿Por qué 75% en MAE pero 15% en BERT?** Los patches de imagen tienen baja entropía. Los vecinos regalan los píxeles.
- **¿InfoNCE con pares aleatorios?** Alrededor de log(2N - 1). Son 3.4 para 16 pares.
- **¿Loss de CLIP con init aleatorio?** Cerca de log(N). Para N = 8 es 2.08.
- **¿Linear probe o fine-tune?** El fine-tuning añade 2-5 puntos. El probe mide solo las features.
- **¿Embedding de DINOv2?** `outputs.last_hidden_state[:, 0]`, el token CLS, 768 dims.
- **¿Zero-shot, probe o fine-tune?** Un probe gana a zero-shot en dominio. El fine-tuning puede dañar la transferencia zero-shot.