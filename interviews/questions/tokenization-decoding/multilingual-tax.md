---
id: multilingual-tax
title: The same prompt costs more tokens in Korean
card: tokenization-decoding
kind: concept
level: 1
roles: [applied-ai-engineer, ai-data-engineer, forward-deployed-ai-engineer]
rounds: [screen, customer]
tags: [tokenization, multilingual, fertility, context-window, bytes]
minutes: 6
lessons: [phases/10-llms-from-scratch/01-tokenizers, phases/05-nlp-foundations-to-advanced/19-subword-tokenization, phases/10-llms-from-scratch/02-building-a-tokenizer]
manuals: []
practice: []
cheatsheet: [tokenization]
related: [tokenization-decoding/vocab-size-tradeoff]
updated: 2026-11-03
---

Un cliente en Corea reporta que el mismo prompt gasta mucho más de la ventana de contexto que la versión en inglés, y la factura también es más alta. ¿Por qué pasa esto, y qué hace un constructor de modelos al respecto?

## Respuesta corta

El vocabulario fue entrenado con texto cargado de inglés, así que sus fusiones cubren el inglés y otras escrituras caen a piezas cortas o bytes crudos. El coreano promedia 2 a 3 tokens por palabra en un vocabulario más viejo, y el texto no latino puede costar 5 a 10 veces más tokens que el inglés para el mismo significado; un carácter chino ocupa 3 bytes en UTF-8, así que sin fusiones cada carácter son varios tokens. La corrección del constructor es un vocabulario más grande entrenado con datos multilingües, que es por lo que una familia de modelos creció de 32K a 128K.

## Respuesta completa

### A dónde van los tokens

Un tokenizador de nivel de byte nunca falla, pero solo comprime aquello para lo que tiene fusiones. Cada carácter chino ocupa 3 bytes, los caracteres japoneses ocupan 3 a 4 bytes, un emoji ocupa 4 bytes y puede tomar 5 tokens. Si el corpus de entrenamiento tenía poca cantidad de una escritura, la tabla de fusiones tiene pocas piezas para ella, y el texto se queda cercano a un token por byte.

### Lo que siente el cliente

- La ventana de contexto es un presupuesto de tokens, así que el mismo documento cabe con menos frecuencia.
- El precio es por token, así que la misma solicitud cuesta más.
- La latencia es por token generado, así que las respuestas en esa escritura son más lentas.

La frase de la lección es que un usuario de tal escritura efectivamente tiene una ventana de contexto de la mitad del tamaño de la de un usuario en inglés.

### Qué hace el constructor

1. Entrena el vocabulario sobre un corpus que refleje la mezcla de lenguajes objetivo.
2. Hace crecer el vocabulario para que más fusiones sirvan a escrituras no latinas; el movimiento de 32K a 128K en una familia se hizo principalmente por esto.
3. Entrena con una biblioteca que trabaja sobre texto crudo sin división previa en tokens, para que las escrituras sin espacios segmenten bien.
4. Mide la fertilidad por lenguaje y la reporta con el modelo.

### Cómo medirla

Toma las mismas 10 oraciones alineadas en significado en inglés, español, chino, coreano y árabe, de un corpus paralelo, tokeniza cada una con el vocabulario candidato y compara el promedio de tokens por carácter. Las razones son el impuesto; con oraciones que no coinciden, repórtalas solo como una comprobación puntual.

## Seguimientos

- **Nivel 1:** Define la fertilidad en una oración. Esperado: el número promedio de tokens que el tokenizador produce por palabra, donde más alto significa que el modelo trabaja más duro para el mismo texto.
- **Nivel 2:** ¿Cómo mides el impuesto para un vocabulario nuevo? Esperado: tokeniza oraciones emparejadas en varios lenguajes y compara tokens por carácter o por palabra.
- **Nivel 2:** ¿Por qué un vocabulario más grande ayuda a escrituras que no sean inglés? Esperado: más fusiones pueden gastarse en sus patrones de bytes, así que cada carácter o palabra necesita menos tokens.
- **Nivel 3:** ¿Qué le hace el impuesto al modelo de costos de un producto? Esperado: el precio por token y la latencia por token escalan con el conteo de tokens, así que la misma función cuesta más y corre más lento en los lenguajes afectados, y el presupuesto de contexto se encoge.

## Respuestas equivocadas

- "El coreano es más difícil de entender para el modelo." El modelo ve ids; el costo extra viene de las fusiones del tokenizador, no del lenguaje.
- "Usa un tokenizador de nivel de carácter para coreano." Los caracteres hacen cada secuencia más larga; la corrección son fusiones que cubran la escritura.
- "El modelo tiene una ventana de contexto más pequeña para coreano." La ventana es el mismo número de tokens; el tokenizador gasta más de ellos por palabra.

## Enseñado en

La [lección de tokenizadores](../../../phases/10-llms-from-scratch/01-tokenizers/) nombra el impuesto multilingüe, la [lección sobre subpalabras](../../../phases/05-nlp-foundations-to-advanced/19-subword-tokenization/) lista las trampas, y la [lección sobre construcción de tokenizadores](../../../phases/10-llms-from-scratch/02-building-a-tokenizer/) da los conteos de bytes por escritura.