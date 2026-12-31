# Transformers

Archivo generado por `node scripts/interviews/validate.js --write`. No lo edites a mano.

Atención, posiciones, bloques del transformer, caché de claves y valores (KV) y costo de procesar contextos largos.

| Pregunta | Tipo | Nivel | Minutos |
|---|---|---|---|
| [Cuenta el trabajo de atención para 100 tokens generados](count-attention-ops-with-cache.md) | Estimación | 1 Inicial | 6 |
| [Mezcla las palabras y la atención no se da cuenta](permutation-blind-attention.md) | Concepto | 1 Inicial | 6 |
| [Explica consulta, clave y valor en un minuto](query-key-value-lookup.md) | Concepto | 1 Inicial | 6 |
| [Por qué se dividen las puntuaciones de atención antes del softmax](why-scale-by-sqrt-dk.md) | Concepto | 1 Inicial | 6 |
| [La atención se ejecuta, y el contexto tiene la forma incorrecta](attention-shape-bug.md) | Depuración | 2 Intermedio | 8 |
| [De dónde viene el triángulo de menos infinito](causal-mask-minus-infinity.md) | Concepto | 2 Intermedio | 8 |
| [Elige la variante de atención para un decodificador de 70B](gqa-mla-cache-tradeoff.md) | Compromiso | 2 Intermedio | 10 |
| [¿Qué cuestan ocho cabezas que una sola no?](heads-are-nearly-free.md) | Concepto | 2 Intermedio | 8 |
| [La pérdida colapsa y las muestras no tienen sentido](loss-drops-to-zero-no-mask.md) | Depuración | 2 Intermedio | 8 |
| [Codificador, decodificador o ambos para tres productos](pick-encoder-or-decoder.md) | Compromiso | 2 Intermedio | 8 |
| [Por qué la normalización se movió delante de la subcapa](pre-norm-vs-post-norm.md) | Compromiso | 2 Intermedio | 8 |
| [Un reshape es el correcto y el otro desordena las cabezas](read-split-and-combine-heads.md) | Lectura de código | 2 Intermedio | 8 |
| [Qué hace el camino residual y dónde puede ir el dropout](residual-stream-and-dropout.md) | Concepto | 2 Intermedio | 8 |
| [Ángulos absolutos, distancias relativas](rope-relative-from-absolute.md) | Concepto | 2 Intermedio | 8 |
| [Un mapa de calor no es una explicación](attention-weights-as-proof.md) | Concepto | 3 Avanzado | 10 |
| [Cuenta a mano los parámetros de una pila de decoders](block-parameter-count.md) | Estimación | 3 Avanzado | 10 |
| [Tarea para hacer en casa: un decoder a nivel de caracteres en un portátil](char-level-gpt-take-home.md) | Tarea para casa | 3 Avanzado | 15 |
| [Lleva un modelo de 8K a 128K](extend-context-past-training.md) | Diseño | 3 Avanzado | 12 |
| [¿Un kernel de atención teselado es una aproximación?](flash-attention-is-exact.md) | Concepto | 3 Avanzado | 10 |
| [Revisa un bloque estilo 2017 frente a los valores por defecto de hoy](modernize-a-2017-block.md) | Diseño | 3 Avanzado | 12 |
| [Lee el softmax acumulativo y encuentra la línea frágil](read-the-tiled-softmax.md) | Lectura de código | 3 Avanzado | 12 |
| [Diseña la pila de atención para un contexto de 128K en una sola tarjeta](attention-for-128k-context.md) | Diseño | 4 Principal | 15 |
| [Reparte un presupuesto fijo de cómputo entre tamaño y tokens](compute-split-params-tokens.md) | Compromiso | 4 Principal | 15 |
| [Un benchmark salta entre dos tamaños de modelo](emergence-or-scorer-artifact.md) | Concepto | 4 Principal | 12 |

[Todas las fichas](../../README.md)
