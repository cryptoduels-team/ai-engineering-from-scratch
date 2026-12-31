---
id: bpe-merge-no-overlap
title: A merge that lets two matches share a symbol
card: coding
kind: code-reading
level: 2
roles: [applied-ai-engineer, ai-data-engineer, inference-engineer]
rounds: [coding, debugging]
tags: [bpe, tokenization, off-by-one]
minutes: 8
lessons: [phases/10-llms-from-scratch/01-tokenizers, phases/19-capstone-projects/30-bpe-tokenizer-from-scratch]
manuals: []
practice: [bpe-merge-step]
cheatsheet: [tokenization]
related: [coding/bpe-train-loop]
updated: 2026-11-03
---

Esta función reescribe una palabra después de que se eligió un merge de BPE. Sobre la palabra `(7, 7, 7)` con el par `(7, 7)` devuelve `(300, 300, 7)`. Encuentra el bug y da la salida correcta.

```python
def apply_merge(symbols, pair, new_id):
    out = []
    i = 0
    while i < len(symbols):
        if i + 1 < len(symbols) and symbols[i] == pair[0] and symbols[i + 1] == pair[1]:
            out.append(new_id)
            i += 1
        else:
            out.append(symbols[i])
            i += 1
    return tuple(out)
```

## Respuesta corta

Después de un match el scan avanza una posición en vez de dos, así que el segundo símbolo del match se lee de nuevo: inicia el siguiente match o se copia a la salida. Los matches no deben compartir símbolo. El resultado correcto es `(300, 7)`: los dos primeros sietes se vuelven un nuevo id y el tercer siete se queda.

## Respuesta completa

### Qué hace el bug

Con un paso de uno después de un match, el scan ve el par en las posiciones cero y uno, emite el nuevo id, y luego mira las posiciones uno y dos, que también coinciden. La palabra gana un símbolo que nunca tuvo, así que el corpus fusionado queda mal y cada paso posterior cuenta pares sobre palabras corruptas. El encoding en inferencia reutiliza la misma función, así que todo texto con un símbolo repetido decodifica a bytes distintos de los que se le dieron.

### La corrección

```python
        if i + 1 < len(symbols) and symbols[i] == pair[0] and symbols[i + 1] == pair[1]:
            out.append(new_id)
            i += 2
```

Scan de izquierda a derecha y continúa después del segundo símbolo del match. El bucle de merge en el capítulo de tokenizers es exactamente esto, y la tarea de práctica tiene un mutante para el paso único que falla en `[a, a, a]`.

### Por qué importa la regla de izquierda a derecha

El reemplazo no superpuesto desde la izquierda es una convención, y el training loop y el codificador deben compartirla. Si el entrenamiento fusionaba desde la izquierda y el codificador fusiona desde la derecha, la misma palabra recibiría distintos ids en entrenamiento y en inferencia. La tabla de merge solo funciona cuando ambos lados la aplican igual.

### Una comprobación relacionada

La función devuelve una tupla nueva. No debe escribir en la secuencia de quien hace la llamada, porque el training loop aún sostiene el corpus viejo mientras construye el nuevo.

## Preguntas de seguimiento

- **Nivel 2:** ¿Qué mismo bug le hace a los conteos de pares del siguiente paso de entrenamiento? Esperado: cuenta pares que no existen en el corpus real, así que los merges posteriores se eligen sobre números incorrectos.
- **Nivel 2:** Da una entrada donde el bug produzca una respuesta correcta. Esperado: solo una palabra sin match para el par, como `(7, 8, 7)` con `(7, 7)`; cada match deja una copia extra de su segundo símbolo.
- **Nivel 3:** ¿Cómo atrapa un test de round-trip este bug? Esperado: codifica un string con un byte repetido, decodifica los ids y compara los bytes; el símbolo fusionado extra expande a más bytes de los que tenía la entrada.

## Respuestas equivocadas

- "Reemplaza el par con un método de string sobre los símbolos unidos." Los ids son enteros, no caracteres, y unirlos esconde las fronteras entre ids.
- "Haz match desde la derecha en vez de eso." Cualquier dirección funciona sola, pero entrenamiento e inferencia deben usar la misma; izquierda a derecha es la convención.
- "Devuelve una lista en vez de una tupla para hacerlo más rápido." Las palabras son claves de diccionario y deben seguir siendo hashables.

## Enseñado en

La [lección de tokenizers](../../../phases/10-llms-from-scratch/01-tokenizers/) escribe el loop de merge con el paso de dos posiciones, la [lección de BPE desde cero](../../../phases/19-capstone-projects/30-bpe-tokenizer-from-scratch/) explica el contrato de merge compartido, y la [práctica de BPE](../../../practice/bpe-merge-step/) testea el caso de superposición.