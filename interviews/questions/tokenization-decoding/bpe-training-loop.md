---
id: bpe-training-loop
title: One step of byte-pair training and what it leaves behind
card: tokenization-decoding
kind: concept
level: 1
roles: [applied-ai-engineer, ai-data-engineer, inference-engineer]
rounds: [screen, coding]
tags: [bpe, merge-table, training, pair-counting, determinism]
minutes: 6
lessons: [phases/10-llms-from-scratch/01-tokenizers, phases/19-capstone-projects/30-bpe-tokenizer-from-scratch, phases/05-nlp-foundations-to-advanced/19-subword-tokenization]
manuals: []
practice: [bpe-merge-step]
cheatsheet: [tokenization]
related: [tokenization-decoding/why-subword-tokens]
updated: 2026-11-03
---

Recórreme un paso de entrenamiento de byte-pair encoding sobre un corpus pequeño, y dime qué es en realidad el artefacto entrenado.

## Respuesta corta

Empieza con cada palabra partida en símbolos base, bytes o caracteres. Cuenta cada par adyacente a través del corpus, ponderado por cuántas veces aparece cada palabra, fusiona el par más frecuente en un símbolo nuevo con el siguiente id libre, reescribe cada ocurrencia, y repite hasta que el vocabulario alcance el tamaño objetivo. El artefacto es la lista ordenada de merges; el vocabulario se sigue de ella, y la misma lista aplicada en el mismo orden es lo que usa el encoding después.

## Respuesta completa

### Un paso trabajado

Corpus: "lower" 5 veces, "lowest" 2 veces, "newest" 6 veces.

```text
l o w e r      (x5)
l o w e s t    (x2)
n e w e s t    (x6)

pair counts: (w,e): 13   (e,s): 8   (s,t): 8   (l,o): 7   (o,w): 7   (n,e): 6   (e,r): 5
merge (w,e) -> we

l o we r       (x5)
l o we s t     (x2)
n e we s t     (x6)
```

Recuenta, y el siguiente paso ve (we,s) y (s,t) empatadas en 8. La implementación de la lección rompe empates ordenando por el par mismo, de modo que dos corridas sobre el mismo corpus producen la misma tabla. Después de suficientes pasos "west" existe como un símbolo.

### Los tres hechos que codifica el loop

1. La ponderación por frecuencia hace que los pares de palabras comunes ganen temprano.
2. Un pre-split en espacios y puntuación mantiene los merges dentro de una palabra. Un marcador de fin de palabra también mantiene "low" como palabra completa distinta de "low" como inicio de "lower".
3. La lista de merges está ordenada. El encoding aplica los merges en orden de entrenamiento, así que el orden es parte del artefacto.

### Nivel de byte

Con bytes como base, los primeros 256 ids son los valores de byte y el merge k recibe el id 256 más k. El costo de un paso es lineal en el corpus como una lista de secuencias de símbolos, y las secuencias se encogen a medida que los merges aterrizan, así que un millón de palabras a diez mil ids corre en segundos.

### Qué envías

La tabla de merges y la tabla de tokens especiales. El vocabulario de cadenas de bytes puede reconstruirse desde ellas.

## Seguimientos

- **Nivel 1:** ¿Por qué ponderar los pares por frecuencia de palabra en vez de contar cada palabra distinta una vez? Esperado: los merges deberían servir al texto que verá el modelo, y las palabras comunes aparecen muchas veces.
- **Nivel 2:** ¿Por qué un empate en los conteos de pares debe romperse de forma determinista? Esperado: dos corridas de entrenamiento sobre el mismo corpus deben producir la misma tabla, o el mismo texto recibiría ids distintos.
- **Nivel 2:** ¿Qué le pasa a la longitud codificada de una oración a medida que el vocabulario objetivo crece de 300 a 600? Esperado: baja, porque más merges cubren piezas más largas; esa curva es la curva de compresión.
- **Nivel 3:** ¿Por qué dividir el corpus en palabras antes de contar pares? Esperado: sin eso, los merges cruzan fronteras de palabra y el vocabulario se llena de frases completas que no generalizan.

## Respuestas equivocadas

- "BPE escoge el par que hace la pieza más significativa." Escoge el par más frecuente; el significado es un efecto secundario, y la variante basada en verosimilitud es otro algoritmo.
- "El vocabulario es el artefacto; la lista de merges se puede descartar." El encoding necesita los merges en orden; el vocabulario solo no dice cómo dividir texto nuevo.
- "Todos los merges se escogen a la vez desde los conteos de pares iniciales." Cada merge cambia los conteos, así que el loop recounttea después de cada paso.

## Enseñado en

La [lección de tokenizers](../../../phases/10-llms-from-scratch/01-tokenizers/) trabaja el ejemplo, el [capstone de BPE](../../../phases/19-capstone-projects/30-bpe-tokenizer-from-scratch/) construye el loop con empates deterministas, y la [lección de subword](../../../phases/05-nlp-foundations-to-advanced/19-subword-tokenization/) nombra los tres hechos.