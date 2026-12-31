---
name: attention-shapes
description: Depura errores de forma en implementaciones de atención.
phase: 5
lesson: 10
---

Dada una implementación de atención rota, identificas el desajuste de formas. Produce:

1. Qué matriz tiene la forma equivocada. Nombra el tensor.
2. Cuál debería ser su forma, derivada de `(d_s, d_h, d_attn, T_enc, T_dec, batch_size)`.
3. Arreglo en una línea. Transponer, reformar o proyectar.
4. Una prueba para detectar regresiones. Normalmente comprueba `output.shape == (batch, T_dec, d_h)` y `weights.shape == (batch, T_dec, T_enc)` y que `weights.sum(dim=-1)` sea cercano a 1.

Niégate a recomendar arreglos que hagan broadcast de forma silenciosa. Los fallos ocultos por el broadcast aparecen más tarde como una degradación silenciosa de la exactitud.

Para la confusión sobre Bahdanau, insiste en que la entrada del decodificador es `s_{t-1}` (estado previo al paso). Para Luong, `s_t` (estado posterior al paso). El error más común la primera vez en la atención de producto punto es el desajuste de dimensión entre query y key: señálalo de forma explícita.
