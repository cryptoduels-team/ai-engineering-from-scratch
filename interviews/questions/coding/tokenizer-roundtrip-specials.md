---
id: tokenizer-roundtrip-specials
title: A byte-level tokenizer with protected special tokens
card: coding
kind: take-home
level: 4
roles: [applied-ai-engineer, ai-data-engineer, inference-engineer]
rounds: [coding, take-home]
tags: [bpe, special-tokens, round-trip, pre-tokenization]
minutes: 45
lessons: [phases/19-capstone-projects/30-bpe-tokenizer-from-scratch, phases/10-llms-from-scratch/02-building-a-tokenizer]
manuals: []
practice: [bpe-merge-step]
cheatsheet: [tokenization]
related: [coding/bpe-train-loop, coding/bpe-merge-no-overlap]
updated: 2026-11-03
---

Diseña e implementa un tokenizador para un modelo de lenguaje pequeño: entrénalo con un corpus, codifica texto nuevo, decodifica ids de vuelta, y reserva dos special tokens para fronteras de documento y padding. Enuncia las garantías que la suite de tests debe fijar, y explica cómo los special tokens sobreviven tanto al entrenamiento como a la inferencia sin que ningún merge los toque nunca.

## Respuesta corta

Los símbolos base son los 256 bytes crudos, así que toda entrada tiene un encoding antes de cualquier merge y el decodificado siempre termina en bytes. El entrenamiento corre sobre chunks pre-tokenizados que nunca contienen los strings especiales, así que ningún merge puede producir ni consumir un id especial. En inferencia un matcher divide el texto por los strings especiales primero, mapea cada uno a su id reservado, y corre la tabla de merge sobre el texto entre ellos en orden de entrenamiento. La suite fija el round trip en texto no visto, en texto con caracteres multi-byte, y en texto que contiene un string especial literal con el flag apagado.

## Respuesta completa

### El pipeline

1. Normaliza el texto a una forma Unicode para que la misma palabra visible reciba los mismos bytes.
2. Divide por los strings especiales cuando quien hace la llamada los permite, y mapea cada match a su id reservado.
3. Pre-tokeniza el texto restante en fragmentos en las fronteras de espacios y puntuación.
4. Aplica la tabla de merge a los bytes de cada fragmento en orden de entrenamiento, con reemplazo no superpuesto de izquierda a derecha.
5. Concatena los ids.

El decodificado invierte los pasos dos a cinco: expande cada id a sus bytes, donde un id fusionado expande a los bytes de sus dos padres y un id especial reservado expande a los bytes UTF-8 de su string, y decodifica el string de bytes. La normalización no es reversible. Un acento descompuesto vuelve como el carácter compuesto, así que el round trip es exacto solo para texto que ya está en la forma normalizada.

### Por qué la pre-tokenización

Sin la división, los merges cruzan fronteras de palabra y el vocabulario se llena de frases comunes que no generalizan. La división mantiene los merges dentro de una palabra. Las fronteras de chunk también evitan que un merge atraviese el final de una palabra y el inicio de la siguiente en inferencia, que es cómo entrenamiento e inferencia se mantienen consistentes.

### Special tokens

Los ids después del bloque de bytes se reservan a mano. El training loop nunca ve los strings especiales, porque el corpus se divide y los strings se remueven antes del conteo de pares, así que ningún target de merge puede ser un id especial y ningún merge puede incluir uno. En inferencia el codificador toma un flag. Con el flag apagado, los caracteres de un string especial son bytes ordinarios y tokenizan como tales. Con el flag encendido, el string exacto se mapea a su id reservado y no está sujeto a ningún merge. El matcher prueba los strings especiales más largos primero para que un string que contiene a otro se matchee completo.

### Las garantías a fijar

| Garantía | Test |
|---|---|
| Round trip en texto no visto | codificar y luego decodificar devuelve los bytes exactos de la entrada normalizada |
| Caracteres multi-byte | una oración con un emoji de cuatro bytes hace round-trip |
| String especial literal, flag apagado | el string decodifica de vuelta como texto, no como frontera |
| String especial, flag encendido | aparece exactamente un id, el reservado |
| Orden de merge | la misma lista de merge da los mismos ids en encodes repetidos |
| Rango reservado | ningún merge en la tabla tiene un id especial como padre o como hijo |

### La curva de compresión

El número de ids de una oración held-out baja a medida que crece el presupuesto de merges. Entrenar con un vocabulario objetivo de 300 y luego de 600 ids sobre el corpus de la lección muestra la caída directamente; esa curva es la medición que justifica el tamaño del vocabulario.

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué los primeros 256 ids se reservan para bytes en vez de para los caracteres del corpus? Esperado: cualquier entrada, incluyendo texto en scripts que el corpus nunca tuvo, puede entonces codificarse sin un token desconocido.
- **Nivel 4:** ¿Dónde encajan los marcadores de template de chat en este diseño? Esperado: son special tokens como el token de frontera, matcheados exactamente antes de los merges, con ids fijos sobre los que el modelo fue entrenado; un template equivocado pone la entrada fuera de la distribución de entrenamiento.
- **Nivel 4:** ¿Cómo proteges un modelo desplegado de un tokenizador que deriva? Esperado: calcula el hash de la tabla de merge y el mapa de special tokens, y verifica el hash en el pipeline antes del entrenamiento y antes de servir; una tabla distinta decodifica ids distintos.

## Respuestas equivocadas

- "Agrega los special tokens al corpus para que el modelo los aprenda." Entonces pueden fusionarse con vecinos y dejar de ser ids únicos.
- "Haz match de los strings especiales después de los merges." Los merges ya dividieron el string en piezas de bytes, así que el matcher nunca lo ve.
- "Decodifica buscando un string por id en un diccionario." Los ids son bytes, y un carácter multi-byte puede partirse entre ids; concatena bytes primero, luego decodifica.

## Enseñado en

La [lección de BPE desde cero](../../../phases/19-capstone-projects/30-bpe-tokenizer-from-scratch/) da el piso de bytes, los especiales reservados y los tests de round-trip, la [lección de tokenizer de producción](../../../phases/10-llms-from-scratch/02-building-a-tokenizer/) agrega normalización, pre-tokenización y matching exacto de strings especiales, y la [práctica de BPE](../../../practice/bpe-merge-step/) es el paso de merge dentro de ella.