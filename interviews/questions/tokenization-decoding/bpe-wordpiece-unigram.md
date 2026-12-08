---
id: bpe-wordpiece-unigram
title: Three ways to build a subword vocabulary
card: tokenization-decoding
kind: tradeoff
level: 2
roles: [applied-ai-engineer, ai-data-engineer]
rounds: [ml-breadth, screen]
tags: [bpe, wordpiece, unigram, sentencepiece, vocabulary]
minutes: 8
lessons: [phases/05-nlp-foundations-to-advanced/19-subword-tokenization, phases/10-llms-from-scratch/01-tokenizers]
manuals: []
practice: []
cheatsheet: [tokenization]
related: [tokenization-decoding/bpe-training-loop]
updated: 2026-11-03
---

Tres algoritmos de subword dominan: byte-pair encoding, WordPiece y Unigram. Contrasta cómo cada uno construye su vocabulario, dime cuál puede dar dos segmentaciones distintas de la misma palabra a propósito, y nombra las libraries a las que recurrirías.

## Respuesta corta

Byte-pair encoding fusiona el par adyacente más frecuente, de abajo hacia arriba. WordPiece también fusiona de abajo hacia arriba pero puntúa un par por el conteo de la pieza fusionada sobre el producto de los conteos de sus partes, así que prefiere pares que co-ocurren más que por azar, y marca las piezas de continuación con un prefijo de doble almohadilla. Unigram trabaja de arriba hacia abajo: parte de un conjunto candidato grande, asigna a cada pieza una probabilidad, y poda las piezas cuya remoción daña menos la verosimilitud del corpus, que es por lo que también puede muestrear segmentaciones alternativas para regularización.

## Respuesta completa

### Los criterios lado a lado

```text
BPE merge criterion:        count(A, B)
WordPiece merge criterion:  count(AB) / (count(A) * count(B))
Unigram:                    prune the piece whose removal least lowers the corpus log-likelihood
```

El primero pregunta qué par aparece más. El segundo pregunta qué par aparece junto más de lo que esperarías de sus partes. El tercero pregunta qué piezas el corpus puede hacer mejor sin.

### Quién usa qué

| Algoritmo | Dirección | Marcador | Usado por |
|---|---|---|---|
| Byte-pair encoding | merge hacia arriba | espacio inicial conservado en piezas iniciales de palabra | la mayoría de las familias decoder, con vocabularios de 50,257, 128,256 y más |
| WordPiece | merge hacia arriba por razón de verosimilitud | `##` para piezas de continuación | el encoder clásico con 30,522 tokens |
| Unigram | poda hacia abajo | `▁` para un espacio cuando se entrena sin pre-tokenización | una familia encoder-decoder con 32,000 tokens |

### Muestrear segmentaciones

Un modelo Unigram es probabilístico en inferencia. Puede devolver la segmentación más probable o muestrear otra, lo cual da regularización de subwords durante el entrenamiento: la misma palabra llega en varias formas y el modelo aprende las piezas con más robustez. Los algoritmos basados en merge son deterministas.

### Libraries

Una library entrena vocabularios para el algoritmo de merge o de poda directamente sobre texto crudo, codificando el espacio como un símbolo visible y sin necesitar pre-tokenización, que es por lo que es el default para trabajo multilingüe. Una segunda, encoder respaldado por Rust, es rápida y matchea los vocabularios de una familia amplia de APIs usada, pero solo codifica. Una tercera library entrena y sirve ambos algoritmos en un solo lugar.

### Elegir

Entrenar un modelo monolingüe: byte-pair encoding. Entrenar multilingüe: Unigram con una cobertura de caracteres cerca de 0.9995. Servir contra un vocabulario de API existente: la library de solo encoding. Inferencia en el edge con un modelo pequeño: Unigram con un vocabulario más pequeño.

## Seguimientos

- **Nivel 2:** ¿Qué es la regularización de subwords? Esperado: entrenar con segmentaciones muestreadas de un modelo Unigram para que la misma palabra aparezca en varias formas.
- **Nivel 2:** ¿Qué compra el símbolo de espacio visible? Esperado: el espacio se vuelve un símbolo ordinario, así que el tokenizer no necesita pre-tokenización y funciona para escrituras sin espacios.
- **Nivel 3:** ¿Qué algoritmo y setting para un vocabulario multilingüe? Esperado: Unigram entrenado sobre texto crudo con cobertura de caracteres cerca de 0.9995, para que las escrituras raras se conserven en vez de mapearse a desconocido.
- **Nivel 3:** ¿Por qué una library de solo encoding no puede entrenar tu tokenizer? Esperado: trae vocabularios pre-construidos y un encoder rápido; el paso de entrenamiento vive en las otras dos libraries.

## Respuestas equivocadas

- "WordPiece y byte-pair encoding dan el mismo vocabulario con el mismo corpus." Los criterios difieren, así que los merges difieren; la razón de verosimilitud favorece pares sorprendentes sobre los meramente frecuentes.
- "Unigram es determinista como los algoritmos de merge." Es probabilístico y puede muestrear segmentaciones a propósito.
- "La library que codifica el espacio como un símbolo es en sí misma un algoritmo." Es una library que entrena el algoritmo de merge o de poda sobre texto crudo.

## Enseñado en

La [lección de tokenización de subword](../../../phases/05-nlp-foundations-to-advanced/19-subword-tokenization/) contrasta los tres algoritmos y las libraries, y la [lección de tokenizers](../../../phases/10-llms-from-scratch/01-tokenizers/) da los criterios de merge y los tamaños de vocabulario.