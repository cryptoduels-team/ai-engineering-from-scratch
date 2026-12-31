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

En tiempo de codificación un tokenizador BPE sostiene la tabla de fusiones completa. ¿Por qué tiene que reproducir las fusiones en el orden en que fueron aprendidas, y qué sale mal cuando dos fusiones podrían dispararse en el mismo punto?

## Respuesta corta

La codificación debe reproducir lo que el entrenamiento le hizo al mismo texto, y el entrenamiento vio las fusiones una a la vez en ese orden. Si la primera fusión creó "th" y la quinta creó "the" a partir de "th" más "e", entonces "the" solo puede formarse después de que "th" exista. Cuando dos fusiones podrían aplicarse en una posición, gana la de menor rango, aprendida antes; cambia esa regla y el mismo texto rinde ids distintos, así que el modelo ve una distribución de ids con la que nunca fue entrenado.

## Respuesta completa

### El codificador ingenuo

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

Recorre la tabla completa por cada palabra, así que el costo es la longitud de la palabra por el número de fusiones. Correcto para una tabla de fusiones entrenada sobre caracteres, y lento.

### El codificador basado en el orden de las fusiones

La versión del capstone parte de la división por bytes y repite: encuentra la fusión aplicable con el menor rango en cualquier parte de la secuencia corriente, aplícala y escanea de nuevo, hasta que ninguna fusión de la tabla aplique. Los codificadores de producción mantienen la misma semántica con una búsqueda del rango de cada par y una cola de prioridad de pares candidatos, lo cual corre en tiempo cercano a lineal.

### Por qué la regla es el contrato

El bucle de entrenamiento y el codificador comparten la tabla de fusiones, y compartirla es todo el contrato. El entrenamiento fusionaba el par más frecuente primero, así que una entrada que contiene ambas mitades de una fusión temprana siempre se fusionó así en los datos de entrenamiento. Un codificador que prefiere una fusión posterior, o la pieza más larga, produce una segmentación que el modelo nunca vio. Nada falla; los ids simplemente son distintos.

### Qué hacen aquí los tokens especiales

Las cadenas reservadas como el marcador de fin de texto se identifican por coincidencia exacta antes de que corra el bucle de fusión y se mapean a ids fijos. Nunca toman parte en una fusión, así que ningún orden de tabla puede dividirlos o unirlos.

## Seguimientos

- **Nivel 2:** ¿Por qué el bucle ingenuo es lento? Esperado: escanea la tabla de fusiones completa por cada palabra, así que el costo crece con el tamaño de la tabla por la longitud de la palabra.
- **Nivel 3:** ¿Cómo logran los codificadores de producción tiempo cercano a lineal? Esperado: una búsqueda del rango de cada par adyacente y una cola de prioridad que siempre presenta la fusión aplicable de menor rango.
- **Nivel 3:** Dos tokenizadores fueron entrenados sobre corpus distintos al mismo tamaño de vocabulario. ¿Dan los mismos ids? Esperado: no; los corpus distintos dan tablas de fusiones y rangos distintos.
- **Nivel 3:** ¿Qué prueba fija el orden? Esperado: codifica una palabra sellada y compara con ids registrados; las pruebas del capstone también fijan el viaje de ida y vuelta y la reserva de tokens especiales.

## Respuestas equivocadas

- "Toma codiciosamente el token más largo del vocabulario que coincida." Ese es otro algoritmo y da una segmentación distinta de la ejecución de entrenamiento.
- "El orden no importa porque las fusiones conmutan." Una fusión posterior depende de los símbolos que las fusiones anteriores crearon, así que no conmutan.
- "Ordena las fusiones por longitud de token." La longitud no es el rango; una pieza larga puede haberse aprendido temprano y una corta tarde.

## Enseñado en

La [lección de tokenizadores](../../../phases/10-llms-from-scratch/01-tokenizers/) explica la tabla ordenada, el [capstone sobre BPE](../../../phases/19-capstone-projects/30-bpe-tokenizer-from-scratch/) implementa el codificador basado en el orden de las fusiones, y la [lección sobre subpalabras](../../../phases/05-nlp-foundations-to-advanced/19-subword-tokenization/) da el bucle ingenuo y su costo.