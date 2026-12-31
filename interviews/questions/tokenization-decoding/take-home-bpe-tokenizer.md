---
id: take-home-bpe-tokenizer
title: Take-home, a byte-level tokenizer with tests
card: tokenization-decoding
kind: take-home
level: 3
roles: [applied-ai-engineer, ai-data-engineer, inference-engineer]
rounds: [take-home, coding]
tags: [take-home, bpe, byte-level, special-tokens, round-trip]
minutes: 15
lessons: [phases/19-capstone-projects/30-bpe-tokenizer-from-scratch, phases/10-llms-from-scratch/02-building-a-tokenizer, phases/10-llms-from-scratch/01-tokenizers]
manuals: []
practice: [bpe-merge-step]
cheatsheet: [tokenization]
related: [tokenization-decoding/bpe-training-loop, tokenization-decoding/read-the-decoder-round-trip]
updated: 2026-11-03
---

Este es un ejercicio para casa que enviamos: implementa un tokenizador de pares de bytes (byte-pair) a nivel de byte con entrenamiento, codificación y decodificación, dos tokens especiales reservados, y una suite de pruebas. Describe el diseño que enviarías, las pruebas que enviarías y la única figura que incluirías en el informe escrito.

## Respuesta corta

Reserva los ids 0 a 255 para los bytes crudos y un bloque pequeño arriba de ellos para los marcadores de fin de texto y de relleno (pad), parte el corpus en espacios y puntuación, entrena contando pares adyacentes ponderados por frecuencia y fusionando el par superior con un desempate determinista, codifica aplicando la fusión de menor rango que quepa hasta que ninguna quepa, y decodifica uniendo las expansiones en bytes y decodificando UTF-8 una vez. Las pruebas fijan el viaje de ida y vuelta byte a byte exacto en una oración no vista, en un emoji y en una cadena literal de token especial con la opción de permitir tokens especiales encendida y apagada, más la propiedad del orden de fusión y los ids reservados. La figura es la curva de compresión: la longitud codificada de una oración sellada a medida que el vocabulario objetivo crece de 300 a 600.

## Respuesta completa

### El diseño

```text
ids 0..255        raw bytes
next few ids      <|endoftext|>, <|pad|>
then              one id per merge, in training order
```

- **Conserva los bytes de entrada** como están, para que el viaje de ida y vuelta sea byte a byte exacto. La normalización de compatibilidad mapea una ligadura o una letra de ancho completo a su forma simple y es con pérdida, así que agrégala solo si el informe limita la promesa de viaje de ida y vuelta al texto normalizado.
- **División previa** en palabras y puntuación para que las fusiones se queden dentro de una palabra; el patrón regex de los grandes tokenizadores de producción es una extensión opcional.
- **Entrena**: cuenta pares adyacentes en todo el corpus partido, ponderados por frecuencia de palabra, fusiona el par superior en el siguiente id libre, registra la fusión, repite hasta el tamaño objetivo. Rompe empates por el par mismo para que dos ejecuciones den la misma tabla.
- **Codifica**: identifica los tokens especiales por coincidencia exacta primero cuando la opción de permitir tokens especiales está encendida; para texto ordinario empieza desde los bytes y aplica repetidamente la fusión aplicable de menor rango.
- **Decodifica**: los ids especiales mapean a sus cadenas de marcador, cada otro id a sus bytes; une todos los bytes y luego decodifica una vez con reemplazo para un carácter final parcial.

### Los tests

1. Viaje de ida y vuelta en una oración que el tokenizador nunca vio.
2. Viaje de ida y vuelta en una oración con un emoji, donde los 4 bytes del carácter pueden abarcar tokens.
3. Viaje de ida y vuelta en una oración que contiene la cadena literal de fin de texto: con la opción apagada se vuelve bytes y con la opción encendida se vuelve el id reservado.
4. Orden de fusión: una palabra sellada codifica a los ids registrados, y una tabla barajada no.
5. Los ids reservados nunca aparecen como objetivos de fusión y nunca colisionan con ids de bytes.
6. Determinismo: entrenar dos veces sobre el mismo corpus da la misma tabla.

### La figura

Entrena a varios tamaños objetivo, codifica la misma oración sellada cada vez y grafica el conteo de tokens contra el tamaño del vocabulario. El conteo baja a medida que las fusiones cubren piezas más largas. Una segunda línea con la razón de compresión, tokens sobre bytes de entrada donde 0.50 significa la mitad de tokens que bytes, muestra lo mismo en una unidad que transfiere entre corpus.

### Qué califica un revisor

Correctitud del viaje de ida y vuelta, determinismo, separación limpia de la ruta de tokens especiales de la ruta de fusión, la calidad de las pruebas, y un informe que nombre el bug que el candidato encontró. La velocidad no se califica: Python a esta escala termina en mucho menos de un segundo, y las bibliotecas de producción en lenguajes compilados son 10 a 100 veces más rápidas para el mismo algoritmo.

## Seguimientos

- **Nivel 2:** ¿Por qué los bytes crudos toman los ids 0 a 255 antes que nada? Esperado: toda entrada puede entonces expresarse en el vocabulario antes de que exista ninguna fusión, de modo que nada es nunca desconocido.
- **Nivel 3:** La entrada deletrea el marcador de fin de texto como texto simple. ¿Qué cambia la opción de permitir tokens especiales? Esperado: apagada, la cadena es bytes y piezas ordinarios; encendida, mapea al id reservado y el bucle de fusión la salta.
- **Nivel 3:** ¿Por qué un empate en los conteos de pares debe romperse de forma determinista? Esperado: dos ejecuciones sobre el mismo corpus deben dar la misma tabla, o el mismo texto recibe ids distintos entre máquinas.
- **Nivel 4:** Reemplaza la división sencilla por el patrón regex de producción. ¿Qué comparas? Esperado: los vocabularios y las longitudes codificadas sobre el mismo corpus, mirando cómo se manejan contracciones, dígitos y espacios iniciales.

## Respuestas equivocadas

- "Usa puntos de código Unicode como símbolos base." Los puntos de código se numeran en los cientos de miles y dejan huecos para caracteres no vistos; los bytes son 256 y completos.
- "Decodifica cada token a una cadena y une las cadenas." Un token puede portar parte de un carácter multibyte; une los bytes primero y decodifica una vez.
- "Sáltate la división previa para mejor compresión." Las fusiones cruzan entonces fronteras de palabra y el vocabulario se llena de frases que no transfieren.

## Enseñado en

El [capstone sobre BPE](../../../phases/19-capstone-projects/30-bpe-tokenizer-from-scratch/) define el diseño, los tokens especiales y las pruebas, la [lección sobre construcción de tokenizadores](../../../phases/10-llms-from-scratch/02-building-a-tokenizer/) agrega la normalización y la extensión regex, y la [lección de tokenizadores](../../../phases/10-llms-from-scratch/01-tokenizers/) define la razón de compresión.