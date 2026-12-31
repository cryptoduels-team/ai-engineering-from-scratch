---
id: self-supervised-clip
title: Self-Supervised Vision, CLIP and Retrieval
code: SS
subtitle: Preentrena sin etiquetas, alinea imágenes y texto, clasifica sin ejemplos y busca por embeddings con PyTorch.
hue: 285
sources: phases/04-computer-vision/17-self-supervised-vision, phases/04-computer-vision/18-open-vocab-clip, phases/04-computer-vision/20-image-retrieval-metric, phases/12-multimodal-ai/02-clip-contrastive-pretraining
source_hash: 7c8ba7f92fca8ec6
---

## Familias y modelos
type: concepts
from: phases/04-computer-vision/17-self-supervised-vision/docs/en.md, phases/04-computer-vision/18-open-vocab-clip/docs/en.md, phases/04-computer-vision/20-image-retrieval-metric/docs/en.md, phases/12-multimodal-ai/02-clip-contrastive-pretraining/docs/en.md

- **Contrastivo (SimCLR, MoCo, CLIP)**: acerca dos vistas. Aleja el resto del lote.
- **Profesor-estudiante (DINO, BYOL, iBOT)**: el estudiante iguala a un profesor EMA. Sin negativos.
- **Enmascarado (MAE, BEiT, SimMIM)**: enmascara el 75% de los parches. Reconstruye píxeles.
- **CLIP**: torres de imagen y texto en un espacio. 400M pares web, sin etiquetas.
- **SigLIP**: sigmoide por par. Sin all-gather. Entrena mejor con lotes pequeños.
- **Sonda lineal**: codificador congelado más una capa lineal. Mide la calidad de las características.
- **Sonda top-1**: SimCLR ~71%, DINO ~77%, MAE ~76%, DINOv2 ~86%.
- **Recuperación por categoría o instancia**: los embeddings ya entrenados sirven para categoría; la instancia pide aprendizaje métrico.

## Las dos torres de CLIP
type: architecture
from: phases/04-computer-vision/18-open-vocab-clip/docs/en.md, phases/12-multimodal-ai/02-clip-contrastive-pretraining/docs/en.md

```arch
node | img | 1,1 | Imagen | lote de N | client
node | ienc | 2,1 | Cod. de imagen | ViT o ResNet | model
node | inorm | 3,1 | Normalizar L2 | (N, D)
node | txt | 1,2 | Descripción | N descripciones | client
node | tenc | 2,2 | Cod. de texto | transformer | model
node | tnorm | 3,2 | Normalizar L2 | (N, D)
node | sim | 4,1 | Similitud S | N x N, sobre tau
node | loss | 4,2 | CE simétrica | (i2t + t2i) / 2
edge | img | ienc |
edge | ienc | inorm |
edge | txt | tenc |
edge | tenc | tnorm |
edge | inorm | sim |
edge | tnorm | sim |
edge | sim | loss | objetivos en la diagonal
```

## Fórmulas
type: concepts
from: phases/04-computer-vision/17-self-supervised-vision/docs/en.md, phases/04-computer-vision/18-open-vocab-clip/docs/en.md, phases/04-computer-vision/20-image-retrieval-metric/docs/en.md, phases/12-multimodal-ai/02-clip-contrastive-pretraining/docs/en.md

- **InfoNCE**: $-\log \frac{\exp(\mathrm{sim}(z_i, z_j)/\tau)}{\sum_{k \ne i} \exp(\mathrm{sim}(z_i, z_k)/\tau)}$
- **Matriz CLIP**: $S_{ij} = \cos(f(x_i), g(y_j)) / \tau$. Forma N x N.
- **Pérdida de CLIP**: entropía cruzada sobre filas más entropía cruzada sobre columnas, dividido por 2.
- **SigLIP**: $\log(1 + \exp(-y_{ij} \, \mathrm{sim}_{ij}))$ por par, con $y_{ij} = \pm 1$.
- **EMA de DINO**: $\theta_t \leftarrow m \, \theta_t + (1 - m) \, \theta_s$
- **Triplet**: $\max(0, \lVert f(a) - f(p) \rVert^2 - \lVert f(a) - f(n) \rVert^2 + \mathrm{margin})$
- **Coseno y L2**: $\lVert a - b \rVert^2 = 2 - 2 \cos(a, b)$ para vectores unitarios.
- **Recall@K**: fracción de consultas con una coincidencia correcta en el top K.

## InfoNCE y enmascarado MAE
type: annotated-code
lang: python
from: phases/04-computer-vision/17-self-supervised-vision/docs/en.md, phases/04-computer-vision/17-self-supervised-vision/code/main.py

```python
def info_nce(z1, z2, tau=0.1):                   # z1 y z2 normalizados en L2
    N, D = z1.shape
    z = torch.cat([z1, z2], dim=0)               # (2N, D)
    sim = z @ z.T / tau                          # (2N, 2N)
    mask = torch.eye(2 * N, dtype=torch.bool, device=z.device)
    sim = sim.masked_fill(mask, float("-inf"))   # excluye la propia muestra
    targets = torch.cat([torch.arange(N, 2 * N), torch.arange(0, N)]).to(z.device)
    return F.cross_entropy(sim, targets)
num_patches = 196
visible, masked = random_mask_indices(num_patches, mask_ratio=0.75)  # conserva el 25%
```

## Pérdida de CLIP y clasificación sin ejemplos
type: annotated-code
lang: python
from: phases/04-computer-vision/18-open-vocab-clip/docs/en.md, phases/04-computer-vision/18-open-vocab-clip/code/main.py

```python
sim = logit_scale * image_emb @ text_emb.T       # (N, N)
targets = torch.arange(N, device=sim.device)     # pares correctos en la diagonal
l_i = F.cross_entropy(sim, targets)              # de imagen a texto
l_t = F.cross_entropy(sim.T, targets)            # de texto a imagen
loss = (l_i + l_t) / 2                           # inicio aleatorio: cerca de log(N)
i = F.normalize(model.image_proj(image_feats), dim=-1)
t = F.normalize(model.text_proj(class_text_feats), dim=-1)
pred = (i @ t.T).argmax(dim=-1)                  # una clase por imagen
```

## Pérdida de tripletes y recall@K
type: annotated-code
lang: python
from: phases/04-computer-vision/20-image-retrieval-metric/docs/en.md, phases/04-computer-vision/20-image-retrieval-metric/code/main.py

```python
def triplet_loss(anchor, positive, negative, margin=0.2):
    d_ap = F.pairwise_distance(anchor, positive, p=2)
    d_an = F.pairwise_distance(anchor, negative, p=2)
    return F.relu(d_ap - d_an + margin).mean()
pos_idx, neg_idx = semi_hard_negatives(emb, y)   # positivo más difícil y negativo semidifícil
loss = triplet_loss(emb, emb[pos_idx], emb[neg_idx])
sim = query_emb @ gallery_emb.T                  # coseno entre vectores unitarios
_, top_k = sim.topk(k, dim=-1)
matches = (gallery_labels[top_k] == query_labels[:, None]).any(dim=-1)
matches.float().mean().item()                    # recall@K
```

## Clasificación sin ejemplos previos
type: flow
from: phases/04-computer-vision/18-open-vocab-clip/docs/en.md, phases/12-multimodal-ai/02-clip-contrastive-pretraining/outputs/skill-clip-zero-shot.md

1. **Prompts**: escribe "a photo of a {class}" para cada clase.
2. **Conjunto**: promedia muchas plantillas por clase para 1-3% más de top-1.
3. **Torre de texto**: codifica los prompts. `T` tiene forma (C, d).
4. **Torre de imagen**: codifica la imagen. `I` tiene forma (1, d).
5. **Normaliza**: pon ambos lados a longitud unitaria.
6. **Puntuación**: `I @ T.T` da forma (1, C).
7. **Predice**: el argmax da la clase. Avisa cuando la puntuación top-1 baja de 0.2.

## Tareas en código
type: task-table
from: phases/04-computer-vision/17-self-supervised-vision/code/main.py, phases/04-computer-vision/18-open-vocab-clip/code/main.py, phases/04-computer-vision/20-image-retrieval-metric/code/main.py, phases/12-multimodal-ai/02-clip-contrastive-pretraining/code/main.py

| Tarea | Código |
|---|---|
| Loss contrastiva sobre dos vistas | `info_nce(z1, z2, tau=0.1)` |
| Profesor DINO con centrado | `DinoHead().teacher(x, temp=0.04)` |
| Pérdida simétrica de CLIP | `clip_loss(i, t, logit_scale)` |
| Etiquetas zero-shot | `zero_shot_classify(model, image_feats, class_text_feats, class_names)` |
| Minar negativos semi-duros | `semi_hard_negatives(emb, labels, margin=0.2)` |
| Recall en K | `recall_at_k(query_emb, gallery_emb, query_labels, gallery_labels, k=1)` |
| InfoNCE simétrico en Python puro | `infonce_loss(S)` |
| Pérdida por par de SigLIP | `sigmoid_loss(S, bias=0.0)` |

## Valores por defecto y números
type: defaults
from: phases/04-computer-vision/17-self-supervised-vision/docs/en.md, phases/04-computer-vision/17-self-supervised-vision/code/main.py, phases/04-computer-vision/18-open-vocab-clip/docs/en.md, phases/04-computer-vision/20-image-retrieval-metric/code/main.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `tau` de SimCLR | 0.1 | Menor es más afilado, necesita más negativos |
| Inicialización de `tau` de CLIP | 0.07 | Aprendido. `logit_scale` arranca en ln(1/0.07) |
| Batch de SimCLR | 512-8192 | Muchos negativos por positivo |
| `mask_ratio` de MAE | 0.75 | BERT enmascara el 15% de los tokens |
| Decodificador de MAE | 8 capas, 512 dims | El codificador solo ve los parches visibles |
| m EMA de DINO | 0.996 | El profesor es un EMA del estudiante |
| `temp` del profesor DINO | 0.04 | `temp` del estudiante 0.1 |
| `margin` de tripletes | 0.2 | Mismo margen para la minería semi-dura |

## Elegir un índice FAISS
type: command-table
from: phases/04-computer-vision/20-image-retrieval-metric/docs/en.md

| Comando | Qué hace |
|---|---|
| `IndexFlatIP` | Producto interno exacto, coseno en 100k |
| `IndexFlatL2` | L2 exacto, fuerza bruta, sin entrenar |
| `IndexIVFFlat` | K celdas, busca las cercanas. Entrena. 10M |
| `IndexHNSW` | Grafo rápido, muchas consultas, índice grande |
| `IndexIVFPQ` | Añade cuantización de producto. 100M+ vectores |
| DINOv2 + FAISS | Recuperación visual general, ya entrenado |
| CLIP + FAISS | Las consultas son texto |
| DINOv2 ajustado + FAISS | Instancia, re-ID y comercio electrónico |

## Solución de problemas
type: troubleshooting
from: phases/04-computer-vision/17-self-supervised-vision/docs/en.md, phases/04-computer-vision/20-image-retrieval-metric/docs/en.md, phases/12-multimodal-ai/02-clip-contrastive-pretraining/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| InfoNCE falla con lote 32 | Demasiado pocos negativos | Lote 512-8192 o una cola de momentum |
| DINO da un vector constante | Colapso de representación | Centra y afila el profesor |
| La tarea enmascarada es demasiado fácil | Ratio de máscara muy bajo | Enmascara el 75% de los parches |
| Recall@10 alto, recall@1 bajo | Ranking ruidoso | Ajuste fino más largo o reordenar |
| Los vecinos más cercanos cambian | Coseno y L2 mezclados | Coincide con el entrenamiento del embedding |
| La búsqueda de instancia falla | Características ya entrenadas | Ajuste fino con aprendizaje métrico |
| Pérdida de tripletes cerca de 0 | Tripletes fáciles | Minería semi-dura |
| La pérdida de softmax es lenta en muchas GPU | All-gather de embeddings | Usa la pérdida sigmoide |

## Preguntas
type: qa
from: phases/04-computer-vision/17-self-supervised-vision/docs/en.md, phases/04-computer-vision/18-open-vocab-clip/docs/en.md, phases/12-multimodal-ai/02-clip-contrastive-pretraining/docs/en.md

- **¿Por qué 75% en MAE pero 15% en BERT?** Los parches de imagen tienen baja entropía. Los vecinos regalan los píxeles.
- **¿InfoNCE con pares aleatorios?** Alrededor de log(2N - 1). Son 3.4 para 16 pares.
- **¿Pérdida CLIP con inicialización aleatoria?** Cerca de log(N). Para N = 8 es 2.08.
- **¿Sonda lineal o ajuste fino?** El ajuste fino añade 2-5 puntos. La sonda mide solo las características.
- **¿Embedding de DINOv2?** `outputs.last_hidden_state[:, 0]`, el token CLS, 768 dims.
- **¿Zero-shot, sonda o ajuste fino?** Una sonda gana a zero-shot en dominio. El ajuste fino puede dañar la transferencia zero-shot.