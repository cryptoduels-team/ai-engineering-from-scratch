---
id: top-p-crossing-token
title: Nucleus sampling that drops the token which reaches p
card: coding
kind: debug
level: 3
roles: [applied-ai-engineer, inference-engineer, ai-developer-relations-engineer]
rounds: [coding, debugging]
tags: [sampling, top-p, nucleus, generation]
minutes: 10
lessons: [phases/19-capstone-projects/35-gpt-model-assembly]
manuals: []
practice: [top-k-top-p-sampling]
cheatsheet: [bert-gpt-t5]
related: [coding/top-k-then-sample, coding/temperature-knob]
updated: 2026-11-03
---

Un filtro de nucleus está en revisión porque un equipo de producto dice que valores pequeños de p dan una distribución vacía en algunos prompts:

```python
def top_p_filter(logits, p):
    probs = softmax(logits)
    c = np.cumsum(probs)
    out = np.where(c <= p, logits, -np.inf)
    return out
```

Encuentra los dos bugs y explica cómo debe interactuar el filtro con la temperature en el sampler completo.

## Respuesta corta

La suma acumulada corre en orden de vocabulario en vez de en orden de probabilidad decreciente, así que el conjunto conservado no es en absoluto el prefijo más probable. La comparación también tira el token que hace que la suma alcance p, lo que para un p pequeño no deja nada y produce una distribución vacía. Ordena por probabilidad primero, conserva el prefijo más corto cuya suma alcanza p incluyendo el token que cruza, y corre el filtro sobre los logits escalados por la temperature.

## Respuesta completa

### Bug uno: el orden

El nucleus sampling conserva el conjunto más pequeño de tokens más probables cuya masa alcanza p. Eso requiere ordenar por probabilidad, el más alto primero, antes de la suma acumulada. En orden de vocabulario la suma cruza p en un lugar arbitrario y el conjunto conservado es un prefijo del vocabulario, no del ranking.

### Bug dos: el token que cruza

El token cuya adición hace que la suma acumulada alcance p es parte del nucleus. Una comparación estricta lo excluye. Cuando el token top solo ya carga más masa que p, nada pasa y el softmax de todos los infinitos negativos es NaN. Conserva el prefijo hasta e incluyendo el primer índice donde la suma es al menos p, y si el redondeo impide que la suma alcance p nunca, conserva todos los tokens.

### La corrección

```python
def top_p_filter(logits, p):
    probs = softmax(logits)
    order = np.argsort(-probs, kind="stable")
    c = np.cumsum(probs[order])
    cut = np.searchsorted(c, p, side="left")
    keep = order[: min(cut + 1, logits.shape[0])]
    out = np.full_like(logits, -np.inf)
    out[keep] = logits[keep]
    return out
```

El sort estable sobre las probabilidades negadas mantiene el índice menor primero en empates.

### La temperature viene primero

El sampler completo divide por la temperature, aplica top-k, aplica top-p a ese resultado, y toma el softmax al final. Si la temperature se aplica después de los filtros, el nucleus se elige en temperature uno y un ajuste caliente o frío cambia menos de lo que pidió el usuario. La lección de ensamblaje lista el nucleus sampling como la extensión de su loop de generación top-k, con la comprobación de que las probabilidades conservadas sumen al menos p.

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué el filtro devuelve logits con infinito negativo en vez de probabilidades? Esperado: para que el softmax final renormalice los tokens conservados y dé cero exacto a los removidos, y para que top-k y top-p se compongan.
- **Nivel 3:** ¿Qué conserva p igual a uno? Esperado: todos los tokens, a menos que el redondeo deje la suma corta, en cuyo caso aplica la regla de conservar todos los tokens.
- **Nivel 4:** Top-k y top-p están ambos ajustados. ¿Cuál actúa primero y por qué importa? Esperado: top-k primero, luego top-p sobre los sobrevivientes; el orden inverso puede conservar un conjunto distinto porque la masa del nucleus se calcula sobre candidatos diferentes.

## Respuestas equivocadas

- "Usa una comparación estricta para no exceder nunca p." La definición es el prefijo más pequeño que alcanza p; excluir el token que cruza la rompe y puede dejar un conjunto vacío.
- "Toma la suma acumulada en orden de índice; el vocabulario ya está ordenado por frecuencia." Los ids de token no están ordenados por probabilidad para un contexto dado.
- "Aplica la temperature después del filtro para que el nucleus sea estable." El nucleus entonces se elige en la temperature equivocada y la perilla pierde la mayor parte de su efecto.

## Enseñado en

La [lección de ensamblaje del GPT](../../../phases/19-capstone-projects/35-gpt-model-assembly/) agrega nucleus sampling junto a top-k en sus ejercicios, y la [práctica de muestreo](../../../practice/top-k-top-p-sampling/) fija el token que cruza y el orden de operaciones.