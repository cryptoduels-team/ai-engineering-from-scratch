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

Tres algoritmos de subpalabras dominan: codificación por pares de bytes (byte-pair encoding), WordPiece y Unigram. Contrasta cómo cada uno construye su vocabulario, dime cuál puede dar dos segmentaciones distintas de la misma palabra a propósito, y nombra las bibliotecas a las que recurrirías.

## Respuesta corta

Byte-pair encoding fusiona el par adyacente más frecuente, de abajo hacia arriba. WordPiece también fusiona de abajo hacia arriba, pero puntúa un par como el conteo de la pieza fusionada sobre el producto de los conteos de sus partes, así que prefiere pares que coocurren más de lo esperado por azar, y marca las piezas de continuación con un prefijo de doble almohadilla. Unigram trabaja de arriba hacia abajo: parte de un conjunto grande de candidatos, asigna a cada pieza una probabilidad y poda las piezas cuya eliminación daña menos la verosimilitud del corpus, que es por lo que también puede muestrear segmentaciones alternativas para regularizar.

## Respuesta completa

### Los criterios lado a lado

```text
BPE merge criterion:        count(A, B)
WordPiece merge criterion:  count(AB) / (count(A) * count(B))
Unigram:                    prune the piece whose removal least lowers the corpus log-likelihood
```

El primero pregunta qué par aparece más. El segundo pregunta qué par aparece junto más de lo que esperarías de sus partes. El tercero pregunta de qué piezas el corpus puede prescindir mejor.

### Quién usa qué

| Algoritmo | Dirección | Marcador | Usado por |
|---|---|---|---|
| Byte-pair encoding | fusiona hacia arriba | espacio inicial conservado en piezas iniciales de palabra | la mayoría de las familias decoder, con vocabularios de 50,257, 128,256 y más |
| WordPiece | fusiona hacia arriba por razón de verosimilitud | `##` para piezas de continuación | el codificador clásico con 30,522 tokens |
| Unigram | poda hacia abajo | `▁` para un espacio cuando se entrena sin pre-tokenización | una familia encoder-decoder con 32,000 tokens |

### Muestrear segmentaciones

Un modelo Unigram es probabilístico en inferencia. Puede devolver la segmentación más probable o muestrear otra, lo cual da regularización de subpalabras durante el entrenamiento: la misma palabra llega en varias formas y el modelo aprende las piezas con más robustez. Los algoritmos basados en fusión son deterministas.

### Bibliotecas

Una biblioteca entrena vocabularios para el algoritmo de fusión o de poda directamente sobre texto crudo, codificando el espacio como un símbolo visible y sin necesitar división previa en token, que es por lo que es el valor predeterminado para trabajo multilingüe. Una segunda, un codificador respaldado por Rust, es rápida y reproduce los vocabularios de una familia amplia de APIs muy usada, pero solo codifica. Una tercera biblioteca entrena y sirve ambos algoritmos en un solo lugar.

### Elegir

Entrenar un modelo monolingüe: byte-pair encoding. Entrenar multilingüe: Unigram con una cobertura de caracteres cerca de 0.9995. Servir contra un vocabulario de API existente: la biblioteca que solo codifica. Inferencia en el borde con un modelo pequeño: Unigram con un vocabulario más pequeño.

## Seguimientos

- **Nivel 2:** ¿Qué es la regularización de subpalabras? Esperado: entrenar con segmentaciones muestreadas de un modelo Unigram para que la misma palabra aparezca en varias formas.
- **Nivel 2:** ¿Qué compra el símbolo de espacio visible? Esperado: el espacio se vuelve un símbolo ordinario, así que el tokenizador no necesita división previa en token y funciona para escrituras sin espacios.
- **Nivel 3:** ¿Qué algoritmo y configuración para un vocabulario multilingüe? Esperado: Unigram entrenado sobre texto crudo con cobertura de caracteres cerca de 0.9995, para que las escrituras raras se conserven en vez de mapearse a desconocido.
- **Nivel 3:** ¿Por qué una biblioteca de solo codificación no puede entrenar tu tokenizador? Esperado: trae vocabularios preconstruidos y un codificador rápido; el paso de entrenamiento vive en las otras dos bibliotecas.

## Respuestas equivocadas

- "WordPiece y byte-pair encoding dan el mismo vocabulario con el mismo corpus." Los criterios difieren, así que las fusiones difieren; la razón de verosimilitud favorece pares sorprendentes sobre los meramente frecuentes.
- "Unigram es determinista como los algoritmos de fusión." Es probabilístico y puede muestrear segmentaciones a propósito.
- "La biblioteca que codifica el espacio como un símbolo es en sí misma un algoritmo." Es una biblioteca que entrena el algoritmo de fusión o de poda sobre texto crudo.

## Enseñado en

La [lección sobre subpalabras](../../../phases/05-nlp-foundations-to-advanced/19-subword-tokenization/) contrasta los tres algoritmos y las bibliotecas, y la [lección de tokenizadores](../../../phases/10-llms-from-scratch/01-tokenizers/) da los criterios de fusión y los tamaños de vocabulario.