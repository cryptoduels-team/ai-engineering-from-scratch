---
id: attention-shape-bug
title: Attention runs, and the context has the wrong shape
card: transformers
kind: debug
level: 2
roles: [applied-ai-engineer, inference-engineer, ai-data-engineer]
rounds: [debugging, coding]
tags: [attention, shapes, broadcasting, encoder-decoder, testing]
minutes: 8
lessons: [phases/05-nlp-foundations-to-advanced/10-attention-mechanism, phases/07-transformers-deep-dive/02-self-attention-from-scratch]
manuals: []
practice: [scaled-dot-product-attention]
cheatsheet: [transformers-attention]
related: [transformers/query-key-value-lookup]
updated: 2026-11-03
---

Un módulo de atención entre un encoder y un decoder corre sin ninguna excepción, pero la precisión del modelo se queda lentamente detrás de la implementación de referencia. Cuando imprimes el tensor de contexto, su segunda dimensión es la longitud del encoder en vez de la del decoder. Recórreme el diagnóstico.

## Respuesta corta

Un módulo que corre y aun así produce la forma equivocada es un bug de broadcast, y un broadcast silencioso es el peor bug de atención porque degrada la precisión en vez de crashear. Escribe primero las formas esperadas: los scores y las weights son batch por longitud de decoder por longitud de encoder, y el contexto es batch por longitud de decoder por el ancho del estado del encoder. Luego encuentra el matmul cuyos operandos fueron intercambiados o no transpuestos, arréglalo con un transpose o reshape, y agrega asserts sobre las formas y sobre las weights sumando uno.

## Respuesta completa

### La tabla de formas

| Tensor | Forma |
|---|---|
| Estados del encoder H | (T_enc, d_h); d_h es el doble del hidden size para un encoder bidireccional |
| Estado del decoder s | (d_s,) |
| Score para una posición del encoder | escalar |
| Weights después del softmax | (T_enc,) para un paso del decoder |
| Vector de contexto | (d_h,), la misma forma que un estado del encoder |

En batch sobre los pasos del decoder, las weights son `(batch, T_dec, T_enc)` y el contexto es `(batch, T_dec, d_h)`.

### Cómo aparece la forma equivocada

El contexto es `weights @ H`. Si el código construyó los scores como `H @ H.T` porque el tensor de query fue reemplazado por los estados del encoder, las formas aún se multiplican y el resultado tiene la longitud del encoder donde va la del decoder. Nada lanza. Las capas downstream hacen broadcast o reshape del tensor y la pérdida sigue cayendo, solo más lento.

### Los pasos del diagnóstico

1. Imprime la forma de cada tensor intermedio y compara con la tabla.
2. Chequea la fórmula del score. Para la forma aditiva el vector de colapsa un vector de dimensión de atención a un escalar; para la forma de dot la query y la key deben tener el mismo ancho, y un encoder bidireccional duplica el ancho de la key, así que la forma de dot falla salvo que una matriz W se siente entre ellas.
3. Chequea qué estado del decoder alimenta la query. Una formulación clásica usa el estado antes del paso corriente y la otra usa el estado después. Mezclarlas da gradientes sutilmente equivocados que son muy difíciles de ver.
4. Arréglalo con un transpose, reshape o proyección. Rechaza cualquier corrección que solo calle el desajuste haciendo broadcast.

### El test de regresión

```text
assert output.shape == (batch, T_dec, d_h)
assert weights.shape == (batch, T_dec, T_enc)
assert weights.sum(dim=-1) is close to 1
```

La tercera línea atrapa un softmax tomado sobre el eje equivocado, que es el otro bug silencioso en esta capa.

## Seguimientos

- **Nivel 2:** ¿Qué test único atrapa la mayoría de los bugs de atención? Esperado: las weights tienen forma batch por longitud de decoder por longitud de encoder y suman uno a lo largo del último eje.
- **Nivel 2:** La matriz de scores sale cuadrada en la dimensión del encoder. ¿Qué pasó? Esperado: las keys fueron scoreadas contra sí mismas; el tensor de query fue reemplazado por los estados del encoder.
- **Nivel 3:** ¿Por qué falla el score de dot simple con un encoder bidireccional? Esperado: el estado del encoder es el doble del ancho hidden, así que ya no matchea el estado del decoder; usa la forma general con una matriz entre ellos.
- **Nivel 3:** ¿Por qué la convención de estado es un problema de gradiente y no de forma? Esperado: ambos estados tienen la misma forma, así que nada falla; el gradiente fluye al paso equivocado y el modelo aprende una alineación ligeramente equivocada.

## Respuestas equivocadas

- "Reshapea el output a la forma esperada y continúa." Los valores adentro están mal; un reshape solo esconde el desajuste.
- "Baja la learning rate; el modelo simplemente es inestable." La corrida no es inestable; está computando la cantidad equivocada.
- "Agrega una máscara para arreglar la forma." Una máscara cambia qué posiciones reciben peso, no el layout del tensor.

## Enseñado en

La [lección del mecanismo de atención](../../../phases/05-nlp-foundations-to-advanced/10-attention-mechanism/) da la tabla de formas y el prompt de debugging de formas, y la [lección de self-attention](../../../phases/07-transformers-deep-dive/02-self-attention-from-scratch/) da las proyecciones.