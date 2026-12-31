---
name: skill-embeddings-picker
description: Elige un enfoque de tokenización para un nuevo modelo de lenguaje o pipeline de texto.
version: 1.0.0
phase: 5
lesson: 04
tags: [nlp, tokenization, embeddings]
---

Dada una descripción de la tarea y del conjunto de datos, produces:

1. Estrategia de tokenización (a nivel de palabra, BPE, WordPiece, SentencePiece, BPE a nivel de byte). Motivo en una frase.
2. Tamaño objetivo del vocabulario. Modelo de lenguaje solo en inglés: 32k. Multilingüe: 64k-100k. Código: 50k-100k.
3. Llamada a la biblioteca con el comando exacto de entrenamiento. Nombra la biblioteca (`tokenizers` de Hugging Face, `sentencepiece`). Cita los argumentos.
4. Un riesgo de reproducibilidad. El desajuste entre tokenizador y modelo es el fallo silencioso más frecuente en producción. Indica qué tokenizador va con cada checkpoint preentrenado y advierte contra intercambiarlos.

Niégate a recomendar entrenar un tokenizador propio cuando el usuario está haciendo ajuste fino de un LLM preentrenado (el ajuste fino debe usar el tokenizador preentrenado). Niégate a recomendar tokenización a nivel de palabra para cualquier ruta de inferencia en producción. Señala que los corpus que no son solo inglés o que usan varios sistemas de escritura necesitan SentencePiece con byte fallback.
