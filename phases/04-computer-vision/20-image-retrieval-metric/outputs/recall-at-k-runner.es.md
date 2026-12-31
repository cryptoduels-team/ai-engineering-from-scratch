---
name: skill-recall-at-k-runner
description: Prepara un entorno para evaluar la exhaustividad (recall@K). Separa los datos de entrenamiento, validación y galería y define el contrato de datos.
version: 1.0.0
phase: 4
lesson: 20
tags: [retrieval, evaluation, recall, faiss]
---

# Ejecutor de Recall@K

Convierte una carpeta de imágenes de consulta y de galería más etiquetas en un número recall@K reproducible.

## Cuándo usarlo

- Primer benchmark de recuperación para un backbone nuevo.
- Seguir la calidad de las incrustaciones a lo largo de las épocas de ajuste fino.
- Comparar dos sistemas de recuperación sobre el mismo conjunto de datos.

## Entradas

- `query_images`: lista de rutas.
- `gallery_images`: lista de rutas (la consulta puede solaparse o no).
- `query_labels`, `gallery_labels`: IDs de clase o de instancia.
- `encoder_fn`: invocable `image -> embedding` (precalculado o en vivo).
- `ks`: lista como `[1, 5, 10]`.

## Pasos

1. Codifica cada imagen de galería una vez. Guárdala como array de numpy.
2. Codifica cada imagen de consulta.
3. Normaliza en L2 ambos conjuntos de incrustaciones.
4. Para cada consulta, calcula la similitud frente a todos los elementos de la galería.
5. Ordena de forma descendente, toma los top max(ks).
6. Para cada K, comprueba si alguno de los top-K de la galería comparte la etiqueta de la consulta.
7. Informa de `recall@K = fracción de consultas que tuvieron al menos un vecino correcto en el top K`.

## Plantilla de salida

```python
import numpy as np
from sklearn.preprocessing import normalize

def encode_all(images, encoder_fn, batch=32):
    out = []
    for i in range(0, len(images), batch):
        embs = encoder_fn(images[i:i + batch])
        out.append(embs)
    return np.concatenate(out)


def recall_at_k(query_emb, gallery_emb, q_labels, g_labels,
                ks=(1, 5, 10), query_ids=None, gallery_ids=None):
    if len(query_emb) == 0 or len(gallery_emb) == 0:
        return {f"recall@{k}": 0.0 for k in ks}

    g_label_set = set(g_labels.tolist())
    keep = np.array([lbl in g_label_set for lbl in q_labels])
    if not keep.any():
        return {f"recall@{k}": 0.0 for k in ks}

    q_emb_f = query_emb[keep]
    q_lab_f = q_labels[keep]
    q_id_f = query_ids[keep] if query_ids is not None else None

    q = normalize(q_emb_f)
    g = normalize(gallery_emb)
    sims = q @ g.T

    if q_id_f is not None and gallery_ids is not None:
        self_mask = q_id_f[:, None] == gallery_ids[None, :]
        sims = np.where(self_mask, -np.inf, sims)

    top_k_max = min(max(ks), g.shape[0])
    if top_k_max <= 0:
        return {f"recall@{k}": 0.0 for k in ks}

    top = np.argpartition(-sims, top_k_max - 1, axis=1)[:, :top_k_max]
    sorted_top = np.take_along_axis(
        top, np.argsort(-sims[np.arange(len(q))[:, None], top], axis=1), axis=1
    )
    out = {}
    for k in ks:
        k_eff = min(k, top_k_max)
        hits = np.any(g_labels[sorted_top[:, :k_eff]] == q_lab_f[:, None], axis=1)
        out[f"recall@{k}"] = float(hits.mean())
    return out


def evaluate(query_images, query_labels, gallery_images, gallery_labels, encoder_fn, ks=(1, 5, 10)):
    q_emb = encode_all(query_images, encoder_fn)
    g_emb = encode_all(gallery_images, encoder_fn)
    return recall_at_k(q_emb, g_emb, np.array(query_labels), np.array(gallery_labels), ks)
```

## Informe

```
[evaluation]
  num queries:   <int>
  num gallery:   <int>
  embedding_dim: <int>

[recall]
  recall@1:  <float>
  recall@5:  <float>
  recall@10: <float>
```

## Reglas

- Normaliza las incrustaciones antes de calcular la similitud; FAISS IndexFlatIP sobre vectores normalizados equivale al coseno.
- Cuando la etiqueta de verdad de referencia de una consulta no está en la galería, exclúyela; si no, el recall queda trivialmente topado por debajo de 1.
- Si consulta y galería se solapan, excluye la propia consulta de su top-K: si no, mides autosimilitud, no recuperación.
- Para `num_queries > 10,000`, haz el matmul de similitud por lotes para evitar OOM.
