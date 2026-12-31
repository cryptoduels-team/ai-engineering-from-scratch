# Tokenización, muestreo y decodificación

Archivo generado por `node scripts/interviews/validate.js --write`. No lo edites a mano.

Cómo el texto se convierte en tokens, cómo un modelo elige el siguiente token y cómo la especulación acelera la decodificación.

| Pregunta | Tipo | Nivel | Minutos |
|---|---|---|---|
| [Un paso del entrenamiento byte-pair y lo que deja atrás](bpe-training-loop.md) | Concepto | 1 Inicial | 6 |
| [El mismo prompt cuesta más tokens en coreano](multilingual-tax.md) | Concepto | 1 Inicial | 6 |
| [Por qué los modelos leen subpalabras y parten de bytes](why-subword-tokens.md) | Concepto | 1 Inicial | 6 |
| [Tres formas de construir un vocabulario de subpalabras](bpe-wordpiece-unigram.md) | Compromiso | 2 Intermedio | 8 |
| [El notebook funciona y el servicio nunca deja de hablar](chat-template-garbage.md) | Depuración | 2 Intermedio | 8 |
| [Cómo una gramática edita los logits y por qué puede ser más rápida](constrained-decoding-how.md) | Concepto | 2 Intermedio | 8 |
| [Por qué el codificador recorre la lista de fusiones en orden](merge-order-at-encode.md) | Concepto | 2 Intermedio | 8 |
| [Para qué sirve la división previa a las fusiones](pre-tokenization-regex.md) | Concepto | 2 Intermedio | 8 |
| [Dos decodificadores, uno falla con un emoji](read-the-decoder-round-trip.md) | Lectura de código | 2 Intermedio | 8 |
| [Cuenta las ventanas que te da un flujo de tokens](sliding-window-dataset.md) | Lectura de código | 2 Intermedio | 8 |
| [La especulación vuela con código y se atasca en la escritura creativa](temperature-and-acceptance.md) | Compromiso | 2 Intermedio | 8 |
| [Pon números al crecimiento del vocabulario hasta 128K](vocab-size-tradeoff.md) | Estimación | 2 Intermedio | 8 |
| [Por qué un borrador que lee estados ocultos acepta más](hidden-state-drafts.md) | Concepto | 3 Avanzado | 10 |
| [Qué diseño multi-token da un borrador gratis](mtp-sequential-vs-parallel.md) | Concepto | 3 Avanzado | 10 |
| [Lee un paso especulativo y defiende cada línea](read-the-speculative-step.md) | Lectura de código | 3 Avanzado | 12 |
| [Todas las salidas validan y las respuestas son incorrectas](schema-field-order.md) | Diseño | 3 Avanzado | 10 |
| [De la tasa de aceptación a los tokens por pasada](speedup-from-alpha.md) | Estimación | 3 Avanzado | 10 |
| [Ejercicio para casa: un tokenizador a nivel de bytes con pruebas](take-home-bpe-tokenizer.md) | Tarea para casa | 3 Avanzado | 15 |
| [Los pesos no cambiaron y la puntuación bajó](tokenizer-drift-ci.md) | Depuración | 3 Avanzado | 10 |
| [La latencia media mejoró y la cola empeoró](acceptance-fell-after-upgrade.md) | Depuración | 4 Principal | 12 |
| [Incorpora el borrador de serie, entrénalo después o toma prestado un modelo pequeño](choose-the-draft-for-a-new-model.md) | Diseño | 4 Principal | 15 |
| [Diseña el tokenizador de un modelo de código multilingüe](design-tokenizer-for-new-model.md) | Diseño | 4 Principal | 15 |

[Todas las fichas](../../README.md)
