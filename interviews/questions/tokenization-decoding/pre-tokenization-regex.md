---
id: pre-tokenization-regex
title: What the split before the merges is for
card: tokenization-decoding
kind: concept
level: 2
roles: [applied-ai-engineer, ai-data-engineer, inference-engineer]
rounds: [coding, ml-depth]
tags: [pre-tokenization, regex, bpe, whitespace, word-boundaries]
minutes: 8
lessons: [phases/10-llms-from-scratch/02-building-a-tokenizer, phases/19-capstone-projects/30-bpe-tokenizer-from-scratch, phases/05-nlp-foundations-to-advanced/19-subword-tokenization]
manuals: []
practice: []
cheatsheet: [tokenization]
related: [tokenization-decoding/bpe-training-loop]
updated: 2026-11-03
---

Antes de que corra cualquier fusión, un tokenizador de producción corta el texto en fragmentos con una expresión regular. Muéstrame qué le hace el patrón clásico a `Hello, world! Don't stop.` y explica por qué existe el corte en absoluto, dado que las fusiones podrían correr sobre el flujo crudo.

## Respuesta corta

El patrón corta la oración en ocho fragmentos, `Hello`, `,`, ` world`, `!`, ` Don`, `'t`, ` stop` y `.`: cada palabra después de la primera conserva el espacio delante, las contracciones se parten en el apóstrofe, y la puntuación queda sola. Las fusiones entonces corren dentro de cada fragmento y nunca pueden unir símbolos a través de una frontera de fragmento. Sin el corte, el entrenamiento aprende fusiones que cruzan palabras, el vocabulario se llena de frases completas y las piezas generalizan peor a texto nuevo.

## Respuesta completa

### El patrón

```text
'(?:[sdmt]|ll|ve|re)| ?\p{L}+| ?\p{N}+| ?[^\s\p{L}\p{N}]+|\s+(?!\S)|\s+
```

En orden: terminaciones comunes de contracción, una palabra con un espacio inicial opcional, una secuencia de dígitos con un espacio inicial opcional, una secuencia de puntuación, y espacios en blanco. Las clases `\p{L}` y `\p{N}` necesitan el módulo `regex` de terceros; la biblioteca estándar cae a clases ASCII, lo cual es incorrecto para texto multilingüe.

### Por qué el espacio inicial viaja con la palabra

` hello` y `hello` son tokens distintos. Conservar el espacio en la palabra significa que una pieza inicial de palabra y una pieza interna de palabra permanecen distintas, y el decodificador puede reconstruir los espacios desde los tokens solos. La misma razón fuerza a cada invocación a ser explícita sobre si se agrega un espacio de prefijo al inicio de un prompt.

### Por qué cortar en absoluto

El bucle de fusión es codicioso en frecuencia. En un flujo crudo el par "e" seguido de un espacio seguido de "t" es frecuente, así que el bucle aprendería gustoso una pieza que termina una palabra y empieza la siguiente. Esas piezas no transfieren: el texto siguiente tiene pares de palabras distintos. Cortar primero mantiene cada fusión dentro de una palabra, que es donde viven las regularidades que generalizan.

### El otro diseño

Un tokenizador que trabaja sobre texto crudo trata el espacio como un símbolo ordinario y deja que el algoritmo de fusión o poda encuentre las fronteras. No necesita reglas de lenguaje y maneja escrituras sin espacios, y permite piezas que cruzan palabras, que pueden comprimir un poco mejor y leerse un poco peor.

### La versión del capstone

Una división sencilla por espacios y puntuación. Basta para mantener las fusiones dentro de palabras en un conjunto de entrenamiento pequeño, y el resto del proceso queda igual.

## Seguimientos

- **Nivel 2:** ¿Por qué un prompt que empieza sin un espacio tokeniza distinto de uno que empieza con un espacio? Esperado: el espacio es parte del token inicial de palabra, así que la primera palabra mapea a un id distinto; fija el comportamiento del espacio de prefijo explícitamente.
- **Nivel 3:** ¿Por qué importa el módulo `regex` para este patrón? Esperado: las clases Unicode de letra y número cubren escrituras más allá de ASCII, que al motor de la biblioteca estándar le faltan.
- **Nivel 3:** ¿Cuál es el costo y el beneficio de saltarse el corte y correr sobre texto crudo? Esperado: sin reglas de lenguaje y buen comportamiento para escrituras sin espacios, contra piezas que cruzan palabras, comprimen ligeramente mejor y son menos interpretables.
- **Nivel 3:** Un archivo del tokenizador no cambió pero los ids difieren entre dos máquinas. ¿Qué en esta etapa puede causarlo? Esperado: una máquina cayó al patrón ASCII porque faltaba el módulo `regex`, así que los fragmentos difieren.

## Respuestas equivocadas

- "La pre-tokenización es solo dividir por espacios." El patrón también maneja contracciones, dígitos, puntuación y secuencias de espacios en blanco, y mantiene el espacio adjunto a la palabra.
- "El corte es cosmético; las fusiones encontrarían las mismas piezas." Sin el corte las fusiones cruzan fronteras de palabra y el vocabulario se llena de frases.
- "Adjunta la puntuación a la palabra que sigue." Entonces `world!` y `world` son piezas distintas, y el vocabulario paga por cada variante de puntuación.

## Enseñado en

La [lección sobre construcción de tokenizadores](../../../phases/10-llms-from-scratch/02-building-a-tokenizer/) da el patrón y su salida, el [capstone sobre BPE](../../../phases/19-capstone-projects/30-bpe-tokenizer-from-scratch/) explica por qué las fusiones se quedan dentro de palabras, y la [lección sobre subpalabras](../../../phases/05-nlp-foundations-to-advanced/19-subword-tokenization/) lista la trampa de los espacios.