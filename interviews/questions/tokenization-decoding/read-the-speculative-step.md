---
id: read-the-speculative-step
title: Read one speculative step and defend each line
card: tokenization-decoding
kind: code-reading
level: 3
roles: [inference-engineer, applied-ai-engineer]
rounds: [coding, ml-depth]
tags: [speculative-decoding, rejection-sampling, residual-distribution, bonus-token, code-reading]
minutes: 12
lessons: [phases/07-transformers-deep-dive/16-speculative-decoding, phases/10-llms-from-scratch/25-speculative-decoding]
manuals: []
practice: [speculative-decoding-acceptance]
cheatsheet: [speculative-decoding]
related: []
updated: 2026-11-03
---

Lee este paso especulativo de juguete de la lección. `q_model` es el verifier y `p_model` es el draft; cada uno devuelve un vector de probabilidad para el siguiente token dado un prefijo.

```python
def spec_step(prefix, q_model, p_model, N, rng):
    drafts, p_probs = [], []
    ctx = list(prefix)
    for _ in range(N):
        p_dist = p_model(ctx)
        d = sample(p_dist, rng)
        drafts.append(d)
        p_probs.append(p_dist[d])
        ctx.append(d)

    q_dists = [q_model(prefix + drafts[:i]) for i in range(N + 1)]

    for i, d in enumerate(drafts):
        u = rng.random()
        if u < min(1.0, q_dists[i][d] / p_probs[i]):
            prefix = prefix + [d]
        else:
            res = residual_dist(q_dists[i], p_model(prefix))
            prefix = prefix + [sample(res, rng)]
            return prefix
    return prefix + [sample(q_dists[N], rng)]
```

¿Por qué `q_dists` sostiene N más 1 entradas, qué pasa cuando el primer token draft falla el test, y por qué el residual usa `p_model(prefix)` en vez de `p_probs[i]`?

## Respuesta corta

El verifier da una distribución en cada posición draftada y una más, N más 1 en total, porque cuando todos los drafts son aceptados la distribución extra suministra un token bonus sin costo extra del verifier. En el primer rechazo en la posición i el código muestrea del residual, la parte positiva de la distribución del verifier menos la del draft, renormalizada, agrega ese token y regresa, así que todo draft posterior se descarta. El residual necesita la distribución completa del draft en esa posición, un vector, y `p_probs[i]` guardó solo la probabilidad escalar del token que fue draftado.

## Respuesta completa

### Por qué la regla es exacta

Aceptar un token draftado con probabilidad `min(1, q(d) / p(d))` y de otro modo muestrear de `(q - p)` acotada en cero y renormalizada da muestras distribuidas exactamente como q. El teorema se sostiene por mala que sea p: un draft malo se rechaza más seguido, y la distribución de salida no se mueve. Esa es la única razón por la que el método está permitido en producción. Es una optimización de latencia sin trade de calidad.

### Por qué N más 1 distribuciones del verifier

El verifier se consulta sobre el prefijo más los primeros i drafts para i de cero a N. Las primeras N distribuciones juzgan los drafts. La última es la distribución de siguiente token propia del verifier después de los N drafts; si todo fue aceptado es gratis, y el paso emite N más 1 tokens desde una pasada del verifier. En el juguete las N más 1 llamadas representan una sola pasada forward batcheada sobre el prefijo más los drafts.

### La rama de rechazo

Regresa después del primer rechazo. Las posiciones después de él fueron draftadas sobre un contexto que ahora se sabe que está mal, así que sus distribuciones del verifier no son para la secuencia que se está generando. El paso siempre produce al menos un token, la muestra del residual, y a lo más N más 1.

### El residual necesita un vector

`residual_dist(q, p)` resta las dos distribuciones elemento por elemento, acota los negativos a cero y renormaliza. `p_probs[i]` es un número, la probabilidad del draft del token draftado, suficiente para el test de aceptación y no para el residual. La llamada `p_model(prefix)` recomputa la distribución completa del draft en la posición que se corrige; en una implementación real las distribuciones del draft se conservan del bucle de drafting en vez de recomputarse.

### El caso codicioso

A temperatura cero la regla colapsa a una comparación: acepta si el token draftado es igual al argmax del verifier, si no emite el argmax y para.

### Cómo lo testearías

Corre el paso 10,000 veces y compara el histograma de los tokens producidos con muestras directas de q; un test chi-cuadrado pasa dentro del error de muestreo. Luego perturba p lejos de q y observa que la tasa de aceptación cae mientras el histograma se queda donde está.

## Seguimientos

- **Nivel 3:** `p_probs[i]` es cero y el código divide por él. ¿Puede pasar? Esperado: no, el token fue muestreado de p así que su probabilidad es positiva; la versión de producción aún protege la división y acepta cuando p es cero.
- **Nivel 3:** ¿Cuándo divide por cero `residual_dist`, y qué debería regresar? Esperado: cuando q en ninguna parte es mayor que p, lo que significa que las dos son iguales; regresa q misma.
- **Nivel 4:** ¿Qué le hace la pasada batcheada única del verifier a las claves y values almacenadas del verifier? Esperado: las extiende por N entradas, y un rechazo en la posición j debe rodar la longitud lógica de vuelta al prefijo aceptado más la corrección.
- **Nivel 4:** ¿Cuántos tokens emite un paso como mínimo y como máximo? Esperado: uno, la muestra del residual en un rechazo inmediato; N más 1 cuando todos los drafts son aceptados y se muestrea el token bonus.

## Respuestas equivocadas

- "Acepta un draft siempre que el verifier le dé una probabilidad arriba de un umbral." Un umbral cambia la distribución de salida; el test con la razón más el residual es lo que la mantiene exacta.
- "En un rechazo, muestrea de nuevo desde la distribución del verifier en esa posición." Eso sobrepesa los tokens que el draft ya favorecía; el residual remueve exactamente esa masa.
- "Suelta el token bonus por seguridad." Es una muestra de la distribución propia del verifier y no cuesta nada; soltarlo desperdicia un token por paso.

## Enseñado en

La [lección de speculative decoding](../../../phases/07-transformers-deep-dive/16-speculative-decoding/) da este paso y la comprobación de distribución, y la [lección de speculative decoding de la Fase 10](../../../phases/10-llms-from-scratch/25-speculative-decoding/) enuncia el caso codicioso y la regla de rechazo.