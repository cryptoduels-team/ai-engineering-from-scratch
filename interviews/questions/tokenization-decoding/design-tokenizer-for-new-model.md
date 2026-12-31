---
id: design-tokenizer-for-new-model
title: Design the tokenizer for a multilingual coding model
card: tokenization-decoding
kind: design
level: 4
roles: [ai-data-engineer, applied-ai-engineer, inference-engineer]
rounds: [system-design, design-review]
tags: [tokenizer-design, vocabulary-size, character-coverage, multilingual, code]
minutes: 15
lessons: [phases/05-nlp-foundations-to-advanced/19-subword-tokenization, phases/10-llms-from-scratch/01-tokenizers, phases/10-llms-from-scratch/02-building-a-tokenizer]
manuals: []
practice: []
cheatsheet: [tokenization]
related: [tokenization-decoding/vocab-size-tradeoff, tokenization-decoding/multilingual-tax, tokenization-decoding/tokenizer-drift-ci]
updated: 2026-11-03
---

Estás por arrancar un modelo de 7B que debe servir muchos lenguajes y además ser fuerte en código. Diseña su tokenizador: el algoritmo, la biblioteca, el tamaño del vocabulario, los valores de cobertura y el plan de validación que usarías como criterio antes de lanzar la ejecución de entrenamiento.

## Respuesta corta

Entrena un vocabulario de subpalabras con byte fallback sobre un corpus que refleje la mezcla objetivo de lenguajes y código, con una división previa en tokens que conserva los espacios iniciales y separa dígitos y puntuación para que el código se tokenice limpio. Para un modelo en el rango de 1 a 10B la heurística son 50 a 100k tokens, y el requisito multilingüe empuja hacia el tope de ese rango o más allá; fija la cobertura de caracteres cerca de 0.9995 para que las escrituras raras se conserven en vez de mapearse a desconocido. Usa como criterio de aceptación los tokens por palabra por lenguaje, la tasa de desconocidos, la razón de compresión contra un codificador de referencia y un viaje de ida y vuelta (round trip) byte a byte exacto, y congela el hash del archivo del tokenizador en CI antes del primer paso de entrenamiento.

## Respuesta completa

### Algoritmo y biblioteca

La tabla de la lección apunta al algoritmo basado en poda entrenado sobre texto crudo para trabajo multilingüe, porque no necesita una división previa específica del lenguaje y maneja escrituras sin espacios, y al algoritmo basado en fusión para corpus monolingües. Para un requisito mixto ambos funcionan si el corpus es correcto; la mezcla del corpus decide más que el algoritmo. Usa una biblioteca que entrene, no una que solo codifique contra el vocabulario de alguien más. Mantén el byte fallback encendido en cualquier caso para que ninguna entrada sea nunca desconocida.

### Tamaño del vocabulario

| Escala del modelo | Heurística |
|---|---|
| bajo 1B | ~32k |
| 1 a 10B | 50 a 100k |
| multilingüe o frontier | 200k y arriba |

La mayoría de los modelos se ubican con los siguientes tamaños. Un modelo de 7B con muchas escrituras se sienta en el tope de la fila del medio. Cada fila agregada es un embedding por aprender, y la matriz de embeddings con 128,000 filas de 4,096 dimensiones tiene ~524M parámetros, así que el tamaño es una decisión de presupuesto y no una constante. El pago es la fertilidad (fertility): un vocabulario cargado de inglés da a otras escrituras 2 a 3 tokens por palabra o peor, y el texto no latino puede costar 5 a 10 veces más tokens; el vocabulario multilingüe más grande es lo que repara eso.

### Cobertura y código

- Cobertura de caracteres cerca de 0.9995 para un corpus mixto; rechaza cualquier cosa bajo 0.995 cuando hay escrituras raras.
- Byte fallback para todo lo que la cobertura aún extraña.
- Una división previa en tokens que conserva el espacio inicial en las palabras, parte secuencias de dígitos y puntuación y maneja secuencias de espacios, de modo que la indentación y los operadores en código se vuelvan piezas estables. Los caracteres chinos ocupan 3 bytes cada uno y necesitan sus propias fusiones, así que el corpus debe contener suficientes.
- Reserva los tokens especiales y los marcadores de chat al inicio, con ids fijos que ninguna fusión puede producir.

### El corpus

Muestrea el texto de entrenamiento para el tokenizador en las proporciones en que quieres que el modelo sea bueno. Un vocabulario de dominio también puede entrenarse sobre el corpus de código y fusionarse con el vocabulario base. Un tokenizador entrenado con una muestra cargada de inglés sub-servirá cada otra escritura por toda la vida del modelo.

### El plan de validación

1. Tokens por palabra, por lenguaje y para código, sobre texto sellado; esta es la tabla de fertilidad que publicas.
2. Tasa de desconocidos, que debe ser cero con byte fallback.
3. Razón de compresión contra un codificador de referencia sobre el mismo texto sellado.
4. Viaje de ida y vuelta, codifica y luego decodifica, sobre todo esto, incluyendo emoji y cadenas literales de tokens especiales. Byte a byte exacto cuando el tokenizador no tiene normalizador; con un normalizador como NFKC, compara contra el texto normalizado.
5. Un hash de archivo del tokenizador congelado y conjuntos de ids de tokens de referencia en CI, para que nada derive entre entrenamiento y servicio.

Marca como insuficientemente especificado un vocabulario monolingüe bajo 16k, y niégate a lanzar un vocabulario sin la comprobación del hash.

## Seguimientos

- **Nivel 3:** ¿Por qué la mezcla del corpus importa más que la elección del algoritmo? Esperado: las fusiones o las piezas podadas siguen las frecuencias del texto de entrenamiento, así que una escritura rara en la muestra recibe pocas piezas sea cual sea el algoritmo.
- **Nivel 4:** ¿Qué hace el manejo de espacios al código? Esperado: la indentación son secuencias de espacios o tabuladores; una división previa que conserva las secuencias de espacios como fragmentos propios deja que se vuelvan tokens estables en vez de pegarse a la siguiente palabra.
- **Nivel 4:** El equipo quiere cambiar el vocabulario después de seis meses de entrenamiento. ¿Qué les dices? Esperado: los embeddings y cada peso fueron entrenados contra los ids actuales; un cambio significa reentrenar, que es por lo que la decisión del tokenizador se toma antes del primer paso.
- **Nivel 4:** ¿Cómo reportas el tokenizador con el modelo? Esperado: la tabla de fertilidad por lenguaje, el tamaño y la cobertura del vocabulario, la lista de tokens especiales y el hash del archivo.

## Respuestas equivocadas

- "Escoge 32k porque modelos anteriores lo usaron." Ese tamaño servía a modelos monolingües bajo 1B; un modelo de código multilingüe de 7B paga el impuesto en cada lenguaje.
- "Fija la cobertura de caracteres en 1.0 por seguridad." La cobertura completa gasta vocabulario en caracteres vistos una vez; cerca de 0.9995 con byte fallback conserva las escrituras raras sin desperdiciar filas.
- "Entrena en inglés ahora y agrega los otros lenguajes después." El vocabulario no puede cambiar después del entrenamiento sin reentrenar; los lenguajes deben estar en el corpus del tokenizador desde el inicio.

## Enseñado en

La [lección sobre subpalabras](../../../phases/05-nlp-foundations-to-advanced/19-subword-tokenization/) da la tabla de elección, la heurística de tamaño, la regla de cobertura y el plan de validación, la [lección de tokenizadores](../../../phases/10-llms-from-scratch/01-tokenizers/) hace la aritmética del embedding y la fertilidad, y la [lección sobre construcción de tokenizadores](../../../phases/10-llms-from-scratch/02-building-a-tokenizer/) cubre la división previa en tokens, los conteos de bytes y los tokens especiales.