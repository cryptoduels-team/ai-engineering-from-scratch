---
id: read-the-tiled-softmax
title: Read the running softmax and find the fragile line
card: transformers
kind: code-reading
level: 3
roles: [inference-engineer, applied-ai-engineer]
rounds: [coding, ml-depth]
tags: [flash-attention, online-softmax, running-max, numerical-stability, code-reading]
minutes: 12
lessons: [phases/07-transformers-deep-dive/12-kv-cache-flash-attention]
manuals: []
practice: [flash-attention-online-softmax]
cheatsheet: [attention-variants]
related: [transformers/flash-attention-is-exact]
updated: 2026-11-03
---

Lee esta función de la lección. Computa la salida de la atención para una consulta contra claves y valores en bloques de cuatro.

```python
def tiled_softmax_dot(q, K, V, tile=4):
    m = float("-inf")
    s = 0.0
    out = [0.0] * len(V[0])
    for start in range(0, len(K), tile):
        k_block = K[start:start + tile]
        v_block = V[start:start + tile]
        scores = [sum(qi * ki for qi, ki in zip(q, k)) for k in k_block]
        new_m = max(m, *scores)
        exp_old = math.exp(m - new_m) if m != float("-inf") else 0.0
        exp_new = [math.exp(sc - new_m) for sc in scores]
        s = s * exp_old + sum(exp_new)
        for j in range(len(out)):
            out[j] = out[j] * exp_old + sum(e * v[j] for e, v in zip(exp_new, v_block))
        m = new_m
    return [o / s for o in out]
```

Explica el rol de `exp_old`, argumenta que el resultado es igual al `softmax(qK^T) V` de una pasada, y señala la entrada que hace que este código produzca un NaN.

## Respuesta corta

El bucle mantiene un máximo corriente `m` y una suma corriente `s` sobre los bloques vistos hasta ahora. Cuando un bloque sube el máximo, `exp_old` es la exponencial del máximo viejo menos el nuevo, y reescala la suma y la salida parcial de modo que cada término anterior queda expresado contra el nuevo máximo; un bloque que no sube el máximo da `exp_old` igual a uno. Al final cada peso es la exponencial de su puntuación menos el máximo global, dividida por la suma global, que es exactamente el softmax estable. La entrada frágil es un primer bloque cuyas puntuaciones son todas menos infinito, como sería un bloque completamente enmascarado: `new_m` se queda en menos infinito, y `exp_new` evalúa menos infinito menos menos infinito, que es NaN.

## Respuesta completa

### El invariante

Después de cada bloque, `out` porta la suma sobre todas las claves vistas hasta ahora de `exp(score - m) * v`, y `s` porta la suma de `exp(score - m)`, ambas relativas al `m` corriente. La identidad que hace correcto el reescalado es

```text
exp(score - m_new) = exp(score - m_old) * exp(m_old - m_new)
```

así que multiplicar los acumuladores viejos por `exp(m_old - m_new)` los mueve al nuevo punto de referencia sin volver a tocar ninguna puntuación individual. El primer bloque no tiene referencia vieja, que es por lo que `exp_old` es cero cuando `m` aún es menos infinito: los acumuladores vacíos no contribuyen nada.

### Por qué la división final es exacta

La división por `s` pasa una vez, al final, con el máximo global en cada exponencial. Esa es la definición de un softmax numéricamente estable sobre toda la fila, computada sin sostener nunca la fila completa. El conjunto de trabajo es un bloque de claves y valores y un vector de salida. El kernel real hace esto por bloque de consultas, con bloques de claves y valores transmitidos por la memoria on-chip, y escribe cada tile de salida una vez.

### El NaN

Un kernel causal salta los bloques que yacen enteramente arriba de la diagonal; un kernel que aplica la máscara poniendo las puntuaciones en menos infinito debe proteger el caso donde todas las puntuaciones del bloque son menos infinito. Aquí `max(-inf, -inf, ...)` es menos infinito, y `exp(-inf - (-inf))` es NaN, que envenena luego `s` y `out`. La protección: salta un bloque cuyo máximo es menos infinito, o comprueba `new_m` antes de computar `exp_new`.

### Qué revisa un revisor

1. Igualdad con el softmax de una pasada sobre entradas aleatorias, dentro de la tolerancia de punto flotante.
2. Un segundo bloque cuyas puntuaciones son todas más bajas que el máximo del primer bloque, para que se ejercite la ruta de reescalado con `exp_old` igual a uno.
3. Un bloque cuyas puntuaciones son todas más altas, para que `exp_old` sea menor que uno y los términos anteriores se encojan.
4. Un primer bloque completamente enmascarado, que no debe producir NaN.

## Seguimientos

- **Nivel 3:** ¿Qué cuesta y qué compra un tile más pequeño? Esperado: más pasos de reescalado y más sobrecarga de bucle contra un conjunto de trabajo más pequeño on-chip; el kernel real escoge el tile para caber en la memoria on-chip.
- **Nivel 3:** ¿Por qué `exp_old` se pone a cero y no a uno en el primer bloque? Esperado: no hay término anterior que cargar; los acumuladores están vacíos, y `exp(-inf - new_m)` sería cero de todos modos para un `new_m` finito.
- **Nivel 4:** ¿Cómo cambia la máscara causal el bucle en un kernel de producción? Esperado: los bloques completamente arriba de la diagonal se saltan en vez de enmascararse, y los bloques parcialmente enmascarados aplican menos infinito por entrada antes de tomar el máximo.
- **Nivel 4:** ¿De dónde obtiene la pasada hacia atrás (backward) los valores del softmax que necesita? Esperado: los recomputa desde el máximo de fila y la suma de fila almacenados en vez de almacenar la matriz de N por N.

## Respuestas equivocadas

- "`exp_old` es un factor de decaimiento como una tasa de aprendizaje." Es un cambio exacto de punto de referencia; la salida es idéntica a la fórmula de una pasada.
- "Podrías almacenar las puntuaciones y normalizar al final." Eso almacena la fila completa, que es el costo de memoria que el kernel existe para evitar.
- "Cada bloque debería normalizarse por su propia suma." Una normalización por bloque rompe el softmax global; solo la división final es correcta.

## Enseñado en

La [lección de caché KV y Flash Attention](../../../phases/07-transformers-deep-dive/12-kv-cache-flash-attention/) da esta función como el paso de construcción del softmax teselado.