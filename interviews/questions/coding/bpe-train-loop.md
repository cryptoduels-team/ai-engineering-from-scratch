---
id: bpe-train-loop
title: Train a BPE merge list from word counts
card: coding
kind: take-home
level: 2
roles: [applied-ai-engineer, ai-data-engineer, inference-engineer]
rounds: [coding, take-home]
tags: [bpe, tokenization, merge-table]
minutes: 30
lessons: [phases/19-capstone-projects/30-bpe-tokenizer-from-scratch, phases/10-llms-from-scratch/01-tokenizers]
manuals: []
practice: [bpe-merge-step]
cheatsheet: [tokenization]
related: [coding/bpe-merge-no-overlap, coding/tokenizer-roundtrip-specials]
updated: 2026-11-03
---

Recibes un corpus como un diccionario que va de palabras, cada una una tupla de byte ids, al número de veces que la palabra ocurre. Escribe el training loop que produce una lista ordenada de merges, y enuncia las tres reglas que hacen que el bucle sea determinista. Luego dime qué no le debe hacer el bucle a los datos de quien hace la llamada.

## Respuesta corta

Cada paso cuenta todos los pares adyacentes dentro de cada palabra, ponderado por la frecuencia de la palabra, elige el par con el conteo más alto, reescribe cada ocurrencia de ese par en un nuevo id, y registra el merge. Las tres reglas son: los pares nunca cruzan una frontera de palabra, los empates van al par más pequeño en orden de tupla, y el bucle se detiene cuando ningún par se repite. El diccionario de entrada y sus tuplas nunca cambian; el bucle construye un corpus nuevo en cada paso.

## Respuesta completa

### El bucle

```python
def train(units, num_merges, first_id=256):
    merges = []
    units = dict(units)
    for i in range(num_merges):
        pairs = count_pairs(units)
        best = best_pair(pairs)
        if best is None or pairs[best] < 2:
            break
        new_id = first_id + i
        units = {apply_merge(word, best, new_id): freq for word, freq in units.items()}
        merges.append((best, new_id))
    return merges, units
```

Los primeros ids están reservados para los bytes crudos, así que el primer merge recibe el siguiente id libre y cada merge posterior recibe el siguiente. La lista de merges en orden de entrenamiento es el tokenizador. Codificar texto nuevo aplica los mismos merges en el mismo orden, así que un cambio de orden en inferencia decodifica un flujo de ids distinto.

### Contajes ponderados

Un par dentro de una palabra que ocurre cinco veces suma cinco al conteo, no uno. Contar cada ocurrencia una sola vez hace que palabras largas raras voten contra las comunes cortas, y el orden de merge cambia. Los pares no cruzan del final de una palabra al inicio de la siguiente; la separación por palabras es lo que mantiene los merges dentro de las palabras y les permite generalizar.

### Empates y la regla de paro

Dos pares con el mismo conteo deben resolverse igual en cada ejecución, así que gana el par más pequeño en orden de tupla. Sin una regla fija, decide el orden del diccionario y dos ejecuciones de entrenamiento sobre el mismo corpus producen tokenizers distintos. El bucle se detiene antes cuando el mejor conteo está por debajo de dos, porque un par que ocurre una vez no comprime nada y solo gasta lugares de vocabulario.

### No cambies la entrada

El diccionario y las tuplas de quien hace la llamada quedan como estaban. Vaciar y rellenar el diccionario in place, o reescribir tuplas a través de una lista, cambia datos que quien hace la llamada puede seguir usando. Cada paso construye un diccionario nuevo a partir de las palabras fusionadas.

## Preguntas de seguimiento

- **Nivel 2:** ¿Por qué baja el conteo de símbolos a medida que avanza el entrenamiento, y qué le hace al costo de un paso? Esperado: cada merge acorta las palabras, así que el conteo de pares sobre el corpus se encoge y los pasos posteriores son más baratos.
- **Nivel 2:** ¿Qué protege la regla de empate? Esperado: la reproducibilidad; el mismo corpus debe dar la misma lista de merges en cada máquina.
- **Nivel 3:** Dos palabras se fusionan en la misma tupla después de un paso. ¿Qué debe hacer el diccionario nuevo? Esperado: sumar sus frecuencias en vez de conservar solo la última.
- **Nivel 3:** ¿Cómo se relaciona el tamaño del vocabulario con el número de merges? Esperado: el bloque base de bytes más un id por merge, más cualquier id especial reservado.

## Respuestas equivocadas

- "Cuenta cada par una vez por palabra." La ponderación por frecuencia es lo que hace que los pares comunes ganen temprano.
- "Toma el primer par con el conteo máximo." El orden del diccionario no es estable entre entradas, así que el tokenizador se vuelve irreproducible.
- "Sigue fusionando hasta agotar el presupuesto." Un par que aparece una vez no gana nada y desperdicia vocabulario.

## Enseñado en

La [lección de BPE desde cero](../../../phases/19-capstone-projects/30-bpe-tokenizer-from-scratch/) da el training loop y el contrato de la tabla de merge, la [lección de tokenizers](../../../phases/10-llms-from-scratch/01-tokenizers/) recorre a mano una secuencia de merge, y la [práctica de BPE](../../../practice/bpe-merge-step/) revisa la regla de empate y la regla de paro.