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

Un módulo de atención entre un codificador y un decodificador corre sin ninguna excepción, pero la precisión del modelo se queda lentamente detrás de la implementación de referencia. Cuando imprimes el tensor de contexto, su segunda dimensión es la longitud del codificador en vez de la del decodificador. Recórreme el diagnóstico.

## Respuesta corta

Un módulo que corre y aun así produce la forma equivocada es un bug de broadcast, y un broadcast silencioso es el peor bug de atención porque degrada la precisión en vez de crashear. Escribe primero las formas esperadas: las puntuaciones y los pesos son lote por longitud de decodificador por longitud de codificador, y el contexto es lote por longitud de decodificador por el ancho del estado del codificador. Luego encuentra el matmul cuyos operandos fueron intercambiados o no transpuestos, arréglalo con un transpose o un reshape, y agrega aserciones sobre las formas y sobre los pesos sumando uno.

## Respuesta completa

### La tabla de formas

| Tensor | Forma |
|---|---|
| Estados del codificador H | (T_enc, d_h); d_h es el doble del ancho oculto para un codificador bidireccional |
| Estado del decodificador s | (d_s,) |
| Puntuación para una posición del codificador | escalar |
| Pesos después del softmax | (T_enc,) para un paso del decodificador |
| Vector de contexto | (d_h,), la misma forma que un estado del codificador |

En un lote sobre los pasos del decodificador, los pesos son `(batch, T_dec, T_enc)` y el contexto es `(batch, T_dec, d_h)`.

### Cómo aparece la forma equivocada

El contexto es `weights @ H`. Si el código construyó las puntuaciones como `H @ H.T` porque el tensor de consulta fue reemplazado por los estados del codificador, las formas aún se multiplican y el resultado tiene la longitud del codificador donde va la del decodificador. Nada lanza una excepción. Las capas posteriores hacen broadcast o reshape del tensor y la pérdida sigue cayendo, solo más lento.

### Los pasos del diagnóstico

1. Imprime la forma de cada tensor intermedio y compara con la tabla.
2. Revisa la fórmula de la puntuación. En la forma aditiva el vector de colapso reduce un vector de dimensión de atención a un escalar; en la forma de producto punto la consulta y la clave deben tener el mismo ancho, y un codificador bidireccional duplica el ancho de la clave, así que la forma de producto punto falla salvo que una matriz W se interponga entre ellas.
3. Revisa qué estado del decodificador alimenta la consulta. Una formulación clásica usa el estado antes del paso corriente y la otra usa el estado después. Mezclarlas da gradientes sutilmente equivocados que son muy difíciles de ver.
4. Arréglalo con un transpose, un reshape o una proyección. Rechaza cualquier corrección que solo calle el desajuste haciendo broadcast.

### La prueba de regresión

```text
assert output.shape == (batch, T_dec, d_h)
assert weights.shape == (batch, T_dec, T_enc)
assert weights.sum(dim=-1) is close to 1
```

La tercera línea atrapa un softmax tomado sobre el eje equivocado, que es el otro bug silencioso en esta capa.

## Seguimientos

- **Nivel 2:** ¿Qué test único atrapa la mayoría de los bugs de atención? Esperado: los pesos tienen forma de lote por longitud de decodificador por longitud de codificador y suman uno a lo largo del último eje.
- **Nivel 2:** La matriz de puntuaciones sale cuadrada en la dimensión del codificador. ¿Qué pasó? Esperado: las claves se puntuaron contra sí mismas; el tensor de consulta fue reemplazado por los estados del codificador.
- **Nivel 3:** ¿Por qué falla la puntuación de producto punto simple con un codificador bidireccional? Esperado: el estado del codificador es el doble del ancho oculto, así que ya no coincide con el estado del decodificador; usa la forma general con una matriz entre ellos.
- **Nivel 3:** ¿Por qué la convención de estado es un problema de gradiente y no de forma? Esperado: ambos estados tienen la misma forma, así que nada falla; el gradiente fluye al paso equivocado y el modelo aprende una alineación ligeramente equivocada.

## Respuestas equivocadas

- "Reshapea el output a la forma esperada y continúa." Los valores adentro están mal; un reshape solo esconde el desajuste.
- "Baja la tasa de aprendizaje; el modelo simplemente es inestable." La corrida no es inestable; está computando la cantidad equivocada.
- "Agrega una máscara para arreglar la forma." Una máscara cambia qué posiciones reciben peso, no la disposición del tensor.

## Enseñado en

La [lección del mecanismo de atención](../../../phases/05-nlp-foundations-to-advanced/10-attention-mechanism/) da la tabla de formas y la consigna de depuración de formas, y la [lección de autoatención](../../../phases/07-transformers-deep-dive/02-self-attention-from-scratch/) da las proyecciones.