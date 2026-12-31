---
name: skill-image-text-retriever
description: Construye un índice de incrustaciones de imágenes con cualquier checkpoint de CLIP; admite consulta por texto y consulta por imagen
version: 1.0.0
phase: 4
lesson: 18
tags: [clip, retrieval, faiss, zero-shot]
---

# Recuperador imagen-texto

Convierte una carpeta de imágenes en un índice buscable usando incrustaciones de CLIP.

## Cuándo usarlo

- Construir una búsqueda de imágenes en zero-shot sobre un catálogo interno.
- Deduplicar imágenes casi idénticas por distancia de incrustación.
- Construir un componente rápido de "encontrar similares" sin conjunto etiquetado.

## Entradas

- `image_folder`: directorio con archivos de imagen.
- `clip_model`: id de HuggingFace como `openai/clip-vit-base-patch32` o `google/siglip-base-patch16-224`.
- `index_type`: flat | IVF | HNSW.
- `embedding_dim`: inferida del modelo.

## Pasos

1. Carga el modelo CLIP y el preprocesador.
2. Codifica por lotes todas las imágenes de la carpeta. Guarda las incrustaciones como (N, D) float32 + lista de nombres de archivo.
3. Construye un índice FAISS sobre las incrustaciones. Usa producto interno sobre vectores normalizados en L2 para la similitud del coseno.
4. Expón dos interfaces de consulta:
   - `search_by_text(text, k)`: incrusta el texto, busca.
   - `search_by_image(image_path, k)`: incrusta la imagen, busca.

## Plantilla de salida

```python
import os
import glob
import numpy as np
import torch
from PIL import Image
from transformers import CLIPModel, CLIPProcessor
import faiss


class ImageTextRetriever:
    def __init__(self, model_name="openai/clip-vit-base-patch32"):
        self.model = CLIPModel.from_pretrained(model_name).eval()
        self.processor = CLIPProcessor.from_pretrained(model_name)
        self.dim = self.model.config.projection_dim
        self.index = None
        self.filenames = []

    @torch.no_grad()
    def _encode_images(self, paths, batch=16):
        embs = []
        for i in range(0, len(paths), batch):
            imgs = [Image.open(p).convert("RGB") for p in paths[i:i + batch]]
            inputs = self.processor(images=imgs, return_tensors="pt")
            out = self.model.get_image_features(**inputs)
            out = out / out.norm(dim=-1, keepdim=True)
            embs.append(out.cpu().numpy())
        return np.concatenate(embs).astype(np.float32)

    @torch.no_grad()
    def _encode_text(self, texts):
        inputs = self.processor(text=texts, return_tensors="pt", padding=True)
        out = self.model.get_text_features(**inputs)
        out = out / out.norm(dim=-1, keepdim=True)
        return out.cpu().numpy().astype(np.float32)

    def build_index(self, folder, index_type="flat"):
        exts = ("*.jpg", "*.jpeg", "*.png", "*.webp", "*.bmp")
        files = []
        for ext in exts:
            files.extend(glob.glob(os.path.join(folder, ext)))
        self.filenames = sorted(files)
        embs = self._encode_images(self.filenames)
        if index_type == "IVF":
            quantizer = faiss.IndexFlatIP(self.dim)
            nlist = min(256, max(4, len(embs) // 32))
            self.index = faiss.IndexIVFFlat(quantizer, self.dim, nlist)
            self.index.train(embs)
        elif index_type == "HNSW":
            self.index = faiss.IndexHNSWFlat(self.dim, 32, faiss.METRIC_INNER_PRODUCT)
        else:
            self.index = faiss.IndexFlatIP(self.dim)
        self.index.add(embs)

    def search_by_text(self, text, k=5):
        q = self._encode_text([text])
        dist, idx = self.index.search(q, k)
        return [(self.filenames[i], float(d)) for d, i in zip(dist[0], idx[0])]

    def search_by_image(self, image_path, k=5):
        q = self._encode_images([image_path])
        dist, idx = self.index.search(q, k)
        return [(self.filenames[i], float(d)) for d, i in zip(dist[0], idx[0])]
```

## Informe

```
[retriever]
  model:          <name>
  num_images:     <int>
  dim:            <int>
  index_type:     flat | IVF | HNSW
  index_size_mb:  <float>
```

## Reglas

- Normaliza siempre las incrustaciones en L2 antes de indexar; el producto interno de FAISS sobre vectores normalizados equivale a la similitud del coseno.
- Para < 100k imágenes, `IndexFlatIP` (exacto) es el más simple y el más rápido.
- Para 100k-10M, `IndexIVFFlat` es el compromiso estándar.
- Para > 10M, usa HNSW o una variante cuantizada por producto.
- Nunca reconstruyas el índice en cada consulta; incrusta una vez, busca muchas veces.
