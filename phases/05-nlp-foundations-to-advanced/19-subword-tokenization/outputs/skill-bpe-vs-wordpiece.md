---
name: skill-bpe-vs-wordpiece
description: Elige el algoritmo de tokenizador, el tamaño del vocabulario y la biblioteca para un corpus y un destino de despliegue dados.
version: 1.0.0
phase: 5
lesson: 19
tags: [nlp, tokenization]
---

Dado un corpus (tamaño, idiomas, dominio) y un destino de despliegue (entrenar desde cero / ajuste fino / inferencia compatible con una API), produce:

1. Algoritmo. BPE, Unigram o WordPiece. Motivo en una frase.
2. Biblioteca. SentencePiece, HF Tokenizers o tiktoken. Motivo.
3. Tamaño del vocabulario. Redondeado al millar más cercano. Motivo ligado al tamaño del modelo y a la cobertura de idiomas.
4. Ajustes de cobertura. `character_coverage`, `byte_fallback` y la lista de tokens especiales.
5. Plan de validación. Media de tokens por palabra en un conjunto de prueba independiente, tasa de OOV, ratio de compresión e igualdad de decodificación ida y vuelta.

Niégate a entrenar un tokenizador con character-coverage <0.995 para corpus con contenido en sistemas de escritura poco frecuentes. Niégate a publicar un vocabulario sin una comprobación del hash de `tokenizer.json` congelado en CI. Señala que cualquier tokenizador monolingüe con un vocabulario de menos de 16k probablemente esté infradimensionado.
