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

Dos versiones de la función decode de un tokenizer de nivel de byte llegaron para revisión. `vocab` mapea cada id a un objeto `bytes`.

```python
def decode_a(self, ids):
    byte_sequence = b"".join(self.vocab[t] for t in ids)
    return byte_sequence.decode("utf-8", errors="replace")

def decode_b(self, ids):
    return "".join(self.vocab[t].decode("utf-8") for t in ids)
```

Ambas pasan los tests en inglés. ¿Cuál es correcta para un emoji cuyos bytes fueron partidos entre dos tokens, por qué la correcta siempre termina, y para qué es `errors="replace"`?

## Respuesta corta

Une todos los bytes primero y decodifica una vez, que es lo que hace `decode_a`. Un carácter multibyte como un emoji, 4 bytes en UTF-8, puede estar partido entre dos o más tokens, así que decodificar los bytes de cada token solo choca con una secuencia incompleta y lanza o emite caracteres de reemplazo. El join funciona porque cada id es o uno de los 256 bytes crudos o la concatenación de dos ids previos, así que expandir ids a bytes siempre termina en bytes crudos, y la cadena de bytes completa es UTF-8 válido siempre que el input lo fuera. La opción `replace` evita que el decoder lance cuando un modelo emite un carácter parcial al final de un stream.

## Respuesta completa

### Por qué pasa el split

Un vocabulario de nivel de byte parte de bytes simples y aprende merges del corpus. Un emoji que fue raro en entrenamiento puede no tener ningún merge que cubra sus 4 bytes completos, así que el encoder lo deja como dos tokens, quizá 3 bytes y 1 byte. Cada token por sí solo no es UTF-8 válido. Los caracteres de una escritura con caracteres de 3 bytes tienen el mismo problema siempre que un merge cubre parte de un carácter.

### Por qué el join termina y hace round-trip

El capstone enuncia la garantía: codifica luego decodifica devuelve los bytes de entrada exactamente. El decoder concatena la expansión en bytes de cada id en orden. Porque cada id es un byte crudo o la concatenación de dos ids conocidos, la expansión recursiva bottoma en bytes crudos, y la concatenación de todos los tokens es la cadena de bytes original. La decodificación UTF-8 luego recupera el texto. La suite de tests fija la propiedad en una oración no vista, en una oración con un emoji, y en una oración que contiene una cadena literal de token especial.

### Tokens especiales de salida

El decoder del capstone chequea primero una tabla de tokens especiales y agrega los bytes UTF-8 del marcador, luego cae al vocabulario, y lanza en un id que no esté en ninguna de las dos. Eso evita que un id reservado se busque como un merge.

### Para qué es `errors="replace"`

Un modelo puede parar en medio de un carácter, o un stream puede cortarse entre dos tokens que comparten un carácter. La decodificación estricta lanza; `replace` emite un carácter de reemplazo y continúa. En un decoder de streaming el mejor patrón es buffer los bytes finales hasta que formen un carácter completo, y usar `replace` solo en el flush final.

## Seguimientos

- **Nivel 2:** ¿Por qué `decode_b` pasa los tests en inglés? Esperado: los caracteres ASCII son bytes simples, así que ningún token porta nunca un carácter parcial y cada pieza decodifica por sí sola.
- **Nivel 3:** Diseña el decoder de streaming en dos oraciones. Esperado: acumula bytes y emite solo el prefijo más largo que sea UTF-8 completo, conservando el resto; haz flush con reemplazo al final del stream.
- **Nivel 3:** ¿Por qué un tokenizer de nivel de palabra no puede dar la garantía de round-trip? Esperado: las palabras no vistas mapean a un id de desconocido, y el id de desconocido no puede mapearse de vuelta al texto original.
- **Nivel 3:** ¿Qué tres inputs usa la suite de tests del capstone para el round trip? Esperado: una oración no vista, una oración con un emoji, y una oración que contiene la cadena literal del token especial.

## Respuestas equivocadas

- "Decodifica cada token a una cadena y une las cadenas." Un token puede portar parte de un carácter, y el UTF-8 parcial no es una cadena.
- "Dile al decoder que ignore los errores para que nada lance nunca." Ignorar suelta bytes silenciosamente y el round trip deja de ser exacto; el carácter de reemplazo al menos marca la pérdida.
- "El round trip solo importa para los datos de entrenamiento." Cada respuesta generada pasa por decode, y un servidor que lanza en un emoji suelta la solicitud.

## Enseñado en

El [capstone de BPE](../../../phases/19-capstone-projects/30-bpe-tokenizer-from-scratch/) enuncia y teste la garantía de round-trip, la [lección de tokenizers](../../../phases/10-llms-from-scratch/01-tokenizers/) da la función de unir-luego-decodificar, y la [lección de construcción de tokenizer](../../../phases/10-llms-from-scratch/02-building-a-tokenizer/) da los conteos de bytes para emoji y otras escrituras.