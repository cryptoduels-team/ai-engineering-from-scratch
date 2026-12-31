# Memoria de GPU, cuantización y hardware

Archivo generado por `node scripts/interviews/validate.js --write`. No lo edites a mano.

Dónde va la memoria de GPU, cómo la cuantización la libera y cómo el trabajo se reparte entre varias GPU.

| Pregunta | Tipo | Nivel | Minutos |
|---|---|---|---|
| [El modelo ahora pesa 35 GB, así que cabe](the-kv-cache-trap.md) | Concepto | 1 Inicial | 5 |
| [Por qué un modelo 8B no arranca en una tarjeta de 24 GB](an-8b-model-on-a-24-gb-card.md) | Estimación | 2 Intermedio | 8 |
| [Cuenta los bytes de KV por token a partir del config](kv-bytes-per-token.md) | Estimación | 2 Intermedio | 8 |
| [Elige un formato de 4 bits para un modelo 14B en 24 GB](pick-a-4-bit-format.md) | Compromiso | 2 Intermedio | 10 |
| [El pool estaba vacío en un 95 por ciento y el servidor se cayó](an-empty-pool-and-an-oom.md) | Depuración | 3 Avanzado | 10 |
| [Por qué FP8 hizo crecer el pool 4.77 veces y no 2](fp8-grew-the-pool-twice.md) | Estimación | 3 Avanzado | 8 |
| [Las escalas FP8 de KV que nunca se cargaron](kv-scales-silently-at-one.md) | Depuración | 3 Avanzado | 8 |
| [Divide el modelo o cópialo entre dos tarjetas](split-or-copy-on-two-cards.md) | Diseño | 3 Avanzado | 10 |
| [Elige la fracción de memoria en memoria unificada](unified-memory-fraction-on-a-gb10.md) | Estimación | 3 Avanzado | 10 |
| [Ocho copias del mismo KV cache](attention-data-parallel-for-latent-attention.md) | Concepto | 4 Principal | 10 |

[Todas las fichas](../../README.md)
