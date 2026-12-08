---
id: merge-order-at-encode
title: Why the encoder replays the merge list in order
card: tokenization-decoding
kind: concept
level: 2
roles: [applied-ai-engineer, ai-data-engineer, inference-engineer]
rounds: [coding, ml-depth]
tags: [bpe, merge-rank, encoding, determinism, tokenizer]
minutes: 8
lessons: [phases/10-llms-from-scratch/01-tokenizers, phases/19-capstone-projects/30-bpe-tokenizer-from-scratch, phases/05-nlp-foundations-to-advanced/19-subword-tokenization]
manuals: []
practice: [bpe-merge-step]
cheatsheet: [tokenization]
related: [tokenization-decoding/bpe-training-loop]
updated: 2026-11-03
---

En tiempo de encode un tokenizer BPE sostiene la tabla de merges completa. ¿Por qué tiene que reproducir los merges en el orden en que fueron aprendidos, y qué sale mal cuando dos merges podrían dispararse en el mismo punto?

## Respuesta corta

El encoding debe reproducir lo que el entrenamiento le hizo al mismo texto, y el entrenamiento vio los merges uno a la vez en ese orden. Si el merge uno creó "th" y el merge cinco creó "the" desde "th" más "e", entonces "the" solo puede formarse después de que "th" existe. Cuando dos merges podrían aplicarse en una posición, el de rank menor, aprendido antes, gana; cambia esa regla y el mismo texto rinde ids distintos, así que el modelo ve una distribución de ids en la que nunca fue entrenado.

## Respuesta completa

### El encoder ingenuo

```python
def encode_bpe(word, merges):
    symbols = list(word) + ["</w>"]
    for a, b in merges:
        i = 0
        while i < len(symbols) - 1:
            if symbols[i] == a and symbols[i + 1] == b:
                symbols = symbols[:i] + [a + b] + symbols[i + 2:]
            else:
                i += 1
    return symbols
```

Recorre la tabla completa por cada palabra, así que el costo es la longitud de la palabra por el número de merges. Correcto para una tabla de merges entrenada sobre caracteres, y lento.

### El encoder basado en rank

La versión del capstone parte del split por bytes y repite: encuentra el merge aplicable con el rank más bajo en cualquier parte de la secuencia corriente, aplícalo, y escanea de nuevo, hasta que ningún merge de la tabla aplique. Los encoders de producción mantienen la misma semántica con una búsqueda de rank y una cola de prioridad de pares candidatos, lo cual corre en tiempo cercano a lineal.

### Por qué la regla es el contrato

El loop de entrenamiento y el encoder comparten la tabla de merges, y ese sharing es todo el contrato. El entrenamiento fusionaba el par más frecuente primero, así que un input que contiene ambas mitades de un merge temprano siempre se fusionó así en los datos de entrenamiento. Un encoder que prefiere un merge posterior, o la pieza más larga, produce una segmentación que el modelo nunca vio. Nada truena; los ids simplemente son distintos.

### Qué hacen aquí los tokens especiales

Las cadenas reservadas como el marcador de fin de texto se matchean exactamente antes de que corra el loop de merge y se mapean a ids fijos. Nunca toman parte en un merge, así que ningún orden de tabla puede dividirlos o unirlos.

## Seguimientos

- **Nivel 2:** ¿Por qué el loop ingenuo es lento? Esperado: escanea la tabla de merges completa por cada palabra, así que el costo crece con el tamaño de la tabla por la longitud de la palabra.
- **Nivel 3:** ¿Cómo logran los encoders de producción tiempo cercano a lineal? Esperado: una búsqueda de rank para cada par adyacente y una cola de prioridad que siempre presenta el merge aplicable de rank más bajo.
- **Nivel 3:** Dos tokenizers fueron entrenados sobre corpus distintos al mismo tamaño de vocabulario. ¿Dan los mismos ids? Esperado: no; los corpus distintos dan tablas de merges y ranks distintos.
- **Nivel 3:** ¿Qué test fija el orden? Esperado: codifica una palabra sellada y compara con ids registrados; los tests del capstone también fijan el round trip y la reserva de tokens especiales.

## Respuestas equivocadas

- "Toma codiciosamente el token más largo del vocabulario que matchee." Ese es otro algoritmo y da una segmentación distinta de la corrida de entrenamiento.
- "El orden no importa porque los merges conmutan." Un merge posterior depende de los símbolos que los merges anteriores crearon, así que no conmutan.
- "Ordena los merges por longitud de token." La longitud no es rank; una pieza larga puede haberse aprendido temprano y una corta tarde.

## Enseñado en

La [lección de tokenizers](../../../phases/10-llms-from-scratch/01-tokenizers/) explica la tabla ordenada, el [capstone de BPE](../../../phases/19-capstone-projects/30-bpe-tokenizer-from-scratch/) implementa el encoder basado en rank, y la [lección de subword](../../../phases/05-nlp-foundations-to-advanced/19-subword-tokenization/) da el loop ingenuo y su costo.