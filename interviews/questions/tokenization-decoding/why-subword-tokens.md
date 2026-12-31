---
id: why-subword-tokens
title: Why models read subwords and start from bytes
card: tokenization-decoding
kind: concept
level: 1
roles: [applied-ai-engineer, ai-data-engineer, inference-engineer]
rounds: [screen, ml-breadth]
tags: [tokenization, subword, byte-level-bpe, unknown-token, vocabulary]
minutes: 6
lessons: [phases/05-nlp-foundations-to-advanced/19-subword-tokenization, phases/10-llms-from-scratch/01-tokenizers]
manuals: []
practice: []
cheatsheet: [tokenization]
related: []
updated: 2026-11-03
---

¿Por qué todos los modelos de lenguaje actuales leen tokens de subpalabras en vez de palabras completas o caracteres simples, y por qué la mayoría construye el vocabulario encima de bytes crudos?

## Respuesta corta

Un vocabulario de palabras no puede contener todas las palabras, así que cada palabra nueva se vuelve un token desconocido y el modelo pierde la señal. Los caracteres nunca fallan, pero hacen las secuencias varias veces más largas y gastan atención en deletreo. Las subpalabras mantienen las palabras comunes enteras y parten las palabras raras en piezas significativas, y empezar desde los 256 valores de byte significa que cualquier entrada en cualquier escritura codifica con cero tokens desconocidos.

## Respuesta completa

### Las tres opciones

| Nivel | Vocabulario | Falla |
|---|---|---|
| Palabra | enorme, y aún incompleto | token desconocido para cualquier cosa no vista; el inglés solo tiene más de un millón de formas de palabra |
| Carácter | unos pocos cientos | una oración de 10 palabras se vuelve unos 50 tokens; el modelo reaprende que t, h, e deletrean una palabra |
| Subpalabras | 30K a 128K | nada de lo anterior; las palabras raras se parten en piezas |

Una palabra rara como "unhappiness" son 11 tokens de carácter o 3 piezas de subpalabra: un, happi, ness. Las piezas portan significado que el modelo puede reutilizar.

### Por qué bytes en el fondo

Un vocabulario de nivel de byte trata cada uno de los 256 valores de byte como un token base y aprende fusiones encima. Cualquier cadena en cualquier codificación es una secuencia de bytes, así que nada es nunca desconocido, y ningún lenguaje necesita manejo especial. Un vocabulario bien conocido de 50,257 tokens son exactamente 256 bytes más 50,000 fusiones más un token especial.

### Por qué es arquitectura, no preprocesamiento

El tokenizador fija lo que el modelo ve por toda su vida. Un vocabulario que parte una palabra común en cuatro piezas desperdicia contexto y cómputo en cada solicitud, y la elección no se puede deshacer después del entrenamiento. El precio es por token y la latencia es por token, así que el tokenizador se sienta también en el modelo de costos.

## Seguimientos

- **Nivel 1:** ¿Qué mide la fertilidad? Esperado: el número promedio de tokens por palabra; 1.0 es un token por palabra y más alto significa que el modelo trabaja más duro para el mismo texto.
- **Nivel 2:** ¿Por qué desaparece el token desconocido con vocabularios de nivel de byte? Esperado: cada byte es él mismo un token, así que cualquier entrada se descompone en tokens conocidos antes de que aplique ninguna fusión.
- **Nivel 2:** ¿Qué cuesta un vocabulario diminuto en inferencia? Esperado: secuencias más largas, más pasadas forward por respuesta y menos texto por ventana de contexto.
- **Nivel 3:** ¿Por qué no puedes arreglar un tokenizador malo después del entrenamiento? Esperado: las filas de embedding y cada peso fueron entrenados contra esos ids; los ids nuevos no tienen significado aprendido y el texto viejo mapearía distinto.

## Respuestas equivocadas

- "Los caracteres son la elección más segura porque nada es nunca desconocido." Los bytes dan la misma garantía, y los caracteres hacen cada secuencia varias veces más larga.
- "Una lista de palabras más grande resuelve el problema de los desconocidos." Palabras nuevas, errores de tipeo, código y otros lenguajes siguen apareciendo; ninguna lista de palabras es completa.
- "Un token es una palabra." Un token puede ser un byte, una pieza de una palabra, una palabra, o una frase corta, según las fusiones.

## Enseñado en

La [lección sobre subpalabras](../../../phases/05-nlp-foundations-to-advanced/19-subword-tokenization/) compara los algoritmos y la [lección de tokenizadores](../../../phases/10-llms-from-scratch/01-tokenizers/) trabaja las tres opciones con ejemplos.