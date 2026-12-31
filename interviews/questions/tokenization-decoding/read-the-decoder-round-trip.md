---
id: read-the-decoder-round-trip
title: Two decoders, one breaks on an emoji
card: tokenization-decoding
kind: code-reading
level: 2
roles: [applied-ai-engineer, ai-data-engineer, inference-engineer]
rounds: [coding, debugging]
tags: [bpe, decoding, utf-8, round-trip, code-reading]
minutes: 8
lessons: [phases/19-capstone-projects/30-bpe-tokenizer-from-scratch, phases/10-llms-from-scratch/01-tokenizers, phases/10-llms-from-scratch/02-building-a-tokenizer]
manuals: []
practice: []
cheatsheet: [tokenization]
related: [tokenization-decoding/merge-order-at-encode]
updated: 2026-11-03
---

Dos versiones de la función de decodificación de un tokenizador de nivel de byte llegaron para revisión. `vocab` mapea cada id a un objeto `bytes`.

```python
def decode_a(self, ids):
    byte_sequence = b"".join(self.vocab[t] for t in ids)
    return byte_sequence.decode("utf-8", errors="replace")

def decode_b(self, ids):
    return "".join(self.vocab[t].decode("utf-8") for t in ids)
```

Ambas pasan las pruebas en inglés. ¿Cuál es correcta para un emoji cuyos bytes fueron partidos entre dos tokens, por qué la correcta siempre termina, y para qué sirve `errors="replace"`?

## Respuesta corta

Une todos los bytes primero y decodifica una vez, que es lo que hace `decode_a`. Un carácter multibyte como un emoji, de 4 bytes en UTF-8, puede estar partido entre dos o más tokens, así que decodificar los bytes de cada token por separado choca con una secuencia incompleta y lanza o emite caracteres de reemplazo. La unión funciona porque cada id es o uno de los 256 bytes crudos o la concatenación de dos ids previos, así que expandir ids a bytes siempre termina en bytes crudos, y la cadena de bytes completa es UTF-8 válido siempre que la entrada lo fuera. La opción `replace` evita que el decodificador lance cuando un modelo emite un carácter parcial al final de un flujo.

## Respuesta completa

### Por qué pasa la división

Un vocabulario de nivel de byte parte de bytes simples y aprende fusiones del corpus. Un emoji que fue raro en entrenamiento puede no tener ninguna fusión que cubra sus 4 bytes completos, así que el codificador lo deja como dos tokens, quizá 3 bytes y 1 byte. Cada token por sí solo no es UTF-8 válido. Los caracteres de una escritura de 3 bytes tienen el mismo problema siempre que una fusión cubre parte de un carácter.

### Por qué la unión termina y hace el viaje de ida y vuelta

El capstone enuncia la garantía: codifica y luego decodifica devuelve los bytes de entrada exactamente. El decodificador concatena la expansión en bytes de cada id en orden. Porque cada id es un byte crudo o la concatenación de dos ids conocidos, la expansión recursiva termina en bytes crudos, y la concatenación de todos los tokens es la cadena de bytes original. La decodificación UTF-8 luego recupera el texto. La suite de pruebas fija la propiedad en una oración no vista, en una oración con un emoji y en una oración que contiene una cadena literal de token especial.

### Tokens especiales de salida

El decodificador del capstone comprueba primero una tabla de tokens especiales y agrega los bytes UTF-8 del marcador, luego cae al vocabulario y lanza en un id que no esté en ninguna de las dos. Eso evita que un id reservado se busque como una fusión.

### Para qué es `errors="replace"`

Un modelo puede parar en medio de un carácter, o un flujo puede cortarse entre dos tokens que comparten un carácter. La decodificación estricta lanza; `replace` emite un carácter de reemplazo y continúa. En un decodificador de streaming el mejor patrón es buffer los bytes finales hasta que formen un carácter completo, y usar `replace` solo en el flush final.

## Seguimientos

- **Nivel 2:** ¿Por qué `decode_b` pasa las pruebas en inglés? Esperado: los caracteres ASCII son bytes simples, así que ningún token porta nunca un carácter parcial y cada pieza decodifica por sí sola.
- **Nivel 3:** Diseña el decodificador de streaming en dos oraciones. Esperado: acumula bytes y emite solo el prefijo más largo que sea UTF-8 completo, conservando el resto; haz flush con reemplazo al final del flujo.
- **Nivel 3:** ¿Por qué un tokenizador de nivel de palabra no puede dar la garantía de viaje de ida y vuelta? Esperado: las palabras no vistas mapean a un id de desconocido, y el id de desconocido no puede mapearse de vuelta al texto original.
- **Nivel 3:** ¿Qué tres entradas usa la suite de pruebas del capstone para el viaje de ida y vuelta? Esperado: una oración no vista, una oración con un emoji, y una oración que contiene la cadena literal del token especial.

## Respuestas equivocadas

- "Decodifica cada token a una cadena y une las cadenas." Un token puede portar parte de un carácter, y el UTF-8 parcial no es una cadena.
- "Dile al decodificador que ignore los errores para que nada lance nunca." Ignorar descarta bytes en silencio y el viaje de ida y vuelta deja de ser exacto; el carácter de reemplazo al menos marca la pérdida.
- "El viaje de ida y vuelta solo importa para los datos de entrenamiento." Cada respuesta generada pasa por la decodificación, y un servidor que lanza en un emoji descarta la solicitud.

## Enseñado en

El [capstone sobre BPE](../../../phases/19-capstone-projects/30-bpe-tokenizer-from-scratch/) enuncia y prueba la garantía de viaje de ida y vuelta, la [lección de tokenizadores](../../../phases/10-llms-from-scratch/01-tokenizers/) da la función de unir y luego decodificar, y la [lección sobre construcción de tokenizadores](../../../phases/10-llms-from-scratch/02-building-a-tokenizer/) da los conteos de bytes para emoji y otras escrituras.