---
id: adamw-decoupled-decay
title: Weight decay that went into the gradient
card: coding
kind: code-reading
level: 2
roles: [applied-ai-engineer, inference-engineer, ai-data-engineer]
rounds: [coding, ml-depth]
tags: [adamw, weight-decay, optimizer]
minutes: 10
lessons: [phases/19-capstone-projects/36-training-loop-eval, phases/19-capstone-projects/44-cosine-lr-warmup]
manuals: []
practice: [adam-step]
cheatsheet: [optimizers-schedules]
related: [coding/decay-split-param-groups, coding/lr-peak-sweep]
updated: 2026-11-03
---

Un paso de optimizador escrito a mano está etiquetado como AdamW. Revísalo:

```python
def adam_step(params, grad, m, v, t, lr, beta1, beta2, eps, weight_decay):
    grad = grad + weight_decay * params
    m = beta1 * m + (1 - beta1) * grad
    v = beta2 * v + (1 - beta2) * grad * grad
    m_hat = m / (1 - beta1 ** t)
    v_hat = v / (1 - beta2 ** t)
    return params - lr * m_hat / (np.sqrt(v_hat) + eps), m, v
```

¿Esto es AdamW? ¿Qué cambia y por qué importa para un modelo de lenguaje?

## Respuesta corta

No, esto es Adam con una penalización L2 plegada dentro del gradiente. AdamW aplica el decaimiento directamente a los parámetros, escalado por la tasa de aprendizaje, fuera del paso adaptativo. Cuando la penalización pasa por el gradiente se divide por la estimación del segundo momento, así que los parámetros con gradientes grandes reciben casi nada de decaimiento y la regularización se vuelve desigual en el modelo.

## Respuesta completa

### El paso corregido

```python
def adam_step(params, grad, m, v, t, lr, beta1, beta2, eps, weight_decay):
    m = beta1 * m + (1 - beta1) * grad
    v = beta2 * v + (1 - beta2) * grad * grad
    m_hat = m / (1 - beta1 ** t)
    v_hat = v / (1 - beta2 ** t)
    new = params - lr * (m_hat / (np.sqrt(v_hat) + eps) + weight_decay * params)
    return new, m, v
```

El término de decaimiento se suma al update, no al gradiente. Nunca pasa por las estimaciones de momento.

### Qué cambia la diferencia

Adam normaliza cada coordenada por su magnitud de gradiente acumulada. Una penalización que entra como parte del gradiente también se normaliza, así que un peso con gradiente grande y ruidoso apenas se decae mientras que un peso con gradiente diminuto se decae fuerte. El decaimiento desacoplado encoge cada peso en la misma fracción por paso, que es lo que el regularizador debía hacer. Las recetas de modelos de lenguaje usan la forma desacoplada, y el bucle de la lección de entrenamiento construye sus grupos de parámetros alrededor de ella.

### Tres detalles más que fija la práctica

- El contador de pasos empieza en uno. Con `t = 0` la corrección de sesgo divide por cero, y con `t + 1` el primer paso actúa como el segundo.
- Epsilon está fuera de la raíz cuadrada. Adentro, los gradientes diminutos dan un paso mucho más pequeño del pensado.
- La función devuelve arreglos de estado nuevos. Actualizar `m` y `v` in place cambia el estado de quien hace la llamada y rompe la reanudación desde checkpoint.

### Dónde no debe ir el decaimiento

Incluso con la forma correcta, el decaimiento pertenece solo a pesos con forma de matriz. Las escalas y sesgos de las normalizaciones no reciben decaimiento, que es el tema de la separación en grupos de parámetros.

## Preguntas de seguimiento

- **Nivel 2:** ¿Qué arregla la corrección de sesgo en los primeros pasos? Esperado: las estimaciones de momento empiezan en cero y están sesgadas hacia abajo al inicio; dividir por `1 - beta**t` las reescala.
- **Nivel 2:** ¿Por qué devolver arreglos nuevos en vez de actualizar in place? Esperado: una función pura deja el estado de quien hace la llamada intacto, así que un paso puede reintentarse o compararse y un checkpoint permanece consistente.
- **Nivel 3:** ¿Cómo interactúa el schedule de tasa de aprendizaje con el decaimiento desacoplado? Esperado: el decaimiento se multiplica por la tasa de aprendizaje actual, así que el warmup y el decaimiento cosine también escalan la regularización a lo largo del entrenamiento.

## Respuestas equivocadas

- "L2 y weight decay son lo mismo." Coinciden para gradient descent simple, no para un optimizador adaptativo que normaliza el gradiente.
- "Pon epsilon dentro de la raíz cuadrada por estabilidad." Cambia el tamaño del paso para gradientes pequeños; la forma de referencia lo suma después de la raíz.
- "Empieza el contador de pasos en cero como un índice." La corrección de sesgo entonces divide por cero en el primer paso.

## Enseñado en

La [lección del training loop](../../../phases/19-capstone-projects/36-training-loop-eval/) configura AdamW con su decaimiento separado, la [lección del schedule cosine](../../../phases/19-capstone-projects/44-cosine-lr-warmup/) lo empareja con warmup y decaimiento, y la [práctica de Adam](../../../practice/adam-step/) revisa la forma desacoplada.