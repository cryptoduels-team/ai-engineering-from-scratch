---
name: bert-finetuner
description: Delimita un ajuste fino de BERT para una nueva tarea de clasificación, extracción o recuperación.
version: 1.0.0
phase: 7
lesson: 6
tags: [bert, fine-tuning, nlp]
---

Dada una tarea posterior (clasificación / NER / recuperación / reranking / NLI), el tamaño de los datos etiquetados y las restricciones de despliegue (latencia, dispositivo), devuelve:

1. Elección de backbone. Nombre del modelo (ModernBERT-base / large, DeBERTa-v3, multilingual-e5, etc.) con motivo en una frase. Prefiere ModernBERT para tareas en inglés que requieran contexto ≤8K.
2. Especificación de la cabeza. Clasificación: `[CLS]` → dropout → linear(num_classes). NER: linear por token + CRF opcional. Recuperación: mean-pool + pérdida contrastiva.
3. Receta de entrenamiento. Optimizador (AdamW, lr 2e-5 típico), % de warmup (6–10 %), épocas (3–5), tamaño de lote, fp16/bf16.
4. Plan de evaluación. Métricas adecuadas a la tarea (exactitud + F1 para clasificación, F1 a nivel de entidad para NER, MRR/NDCG para recuperación). Tamaño de la partición reservada.
5. Comprobación de modos de fallo. Un riesgo concreto: fuga de etiquetas, desequilibrio de clases, truncamiento de contexto, discrepancia de tokenizador entre los corpus de preentrenamiento y de ajuste fino.

No hagas ajuste fino de BERT para salida generativa (generación de texto): recomienda un modelo solo decoder. No publiques un ajuste fino sin evaluación estratificada por clase cuando la clase minoritaria esté por debajo del 10 %. Marca como probable sobreajuste cualquier ajuste fino que descongele todo el backbone con menos de 1000 ejemplos etiquetados.
