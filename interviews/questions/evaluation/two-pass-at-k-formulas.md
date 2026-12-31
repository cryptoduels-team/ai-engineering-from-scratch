---
id: two-pass-at-k-formulas
title: Two harnesses, two pass at k formulas
card: evaluation
kind: code-reading
level: 3
roles: [ai-evaluation-reliability-engineer, agentic-ai-engineer, applied-ai-engineer]
rounds: [coding, ml-depth]
tags: [pass-at-k, estimator, code-exec, bias]
minutes: 10
lessons: [phases/19-capstone-projects/27-eval-harness-fixture-tasks, phases/19-capstone-projects/72-code-exec-metric]
manuals: []
practice: []
cheatsheet: [eval-driven-agents]
related: [evaluation/pass-at-k-reading]
updated: 2026-11-03
---

Dos harnesses en el repositorio computan pass at k. El primero toma la tasa de pase empírica p y retorna `1 - (1 - p) ** k`. El segundo toma el conteo de muestras n, el conteo de pases c y k, y retorna `1 - C(n - c, k) / C(n, k)`. Lee ambos. ¿Cuándo coinciden, cuándo difieren, y cuál va en el reporte?

## Respuesta corta

La primera fórmula trata cada sorteo como independiente con probabilidad de éxito p, y es un estimador plug in. La segunda cuenta la probabilidad exacta de que k muestras extraídas de las n que corriste contengan al menos un pase, y es el estimador insesgado que usan los benchmarks de generación de código. Coinciden solo a medida que n crece grande; para las muestras que corriste, el plug in es más bajo y más ruidoso, y extrapola cuando k excede n. Reporta el insesgado con los conteos crudos al lado.

## Respuesta completa

### Leyendo la primera función

```python
def pass_at_k(empirical_pass_rate, k):
    if k <= 0:
        return 0
    p = max(0, min(1, empirical_pass_rate))
    return 1 - (1 - p) ** k
```

Acota p y asume sorteos independientes. Acepta cualquier k, incluyendo un k mayor que el número de muestras que corrió el harness, así que puede imprimir un pass at ten desde cinco muestras.

### Leyendo la segunda función

```python
def pass_at_k(n, c, k):
    if k > n:
        return float(c > 0)
    if n - c < k:
        return 1
    log_prob = 0
    for i in range(k):
        log_prob += math.log(n - c - i) - math.log(n - i)
    return 1 - math.exp(log_prob)
```

Se niega a extrapolar: para k por encima de n retorna si alguna muestra pasó, que es una cantidad distinta y debería etiquetarse como tal. Cuando fallaron menos de k muestras, todo subconjunto de k sostiene un pase, así que retorna uno. De lo contrario multiplica la probabilidad de que cada uno de k sorteos sin reemplazo sea una falla, en espacio log para evitar coeficientes binomiales grandes. La capa de estimador promedia este valor sobre las tareas.

### Dónde difieren

Toma k igual a n. La segunda dice uno siempre que una sola muestra haya pasado. La primera dice menos de uno, porque imagina un sorteo con reemplazo. En general, el sorteo sin reemplazo hace menos probables las k fallas, así que el valor exacto está en o por encima del plug in para los mismos n y c. El plug in también es un estimador sesgado con alta varianza en n pequeño.

### Qué reportar

Corre n muestras por tarea con n al menos k, como en el ejemplo del capstone de diez muestras y pass at five. Reporta pass at one como c sobre n, pass at k desde la función insesgada, y los conteos crudos. Nunca imprimas un pass at k para un k que no muestreaste.

## Preguntas de seguimiento

- **Nivel 3:** En la segunda función, ¿por qué retorna uno cuando n menos c es menor que k? Esperado: no puedes elegir k muestras fallidas de menos de k fallas, así que todo subconjunto de k contiene un pase.
- **Nivel 3:** ¿Por qué computas el producto en espacio log? Esperado: los coeficientes binomiales desbordan para n moderado; el registro de la razón es una suma corta de registros.
- **Nivel 4:** Un equipo corrió cinco muestras por tarea y reporta pass at ten. ¿Qué está mal? Esperado: k excede n, así que nada fue medido; la segunda función cae a si alguna muestra pasó y la primera extrapola.
- **Nivel 4:** ¿Coinciden las dos funciones en pass at one? Esperado: sí; ambas se reducen a c sobre n cuando k es uno.

## Respuestas equivocadas

- "Son la misma fórmula." Coinciden solo a medida que n crece; para las muestras que corriste, el plug in es más bajo y más ruidoso.
- "Pass at k es la probabilidad de que el agent acierte." Es la probabilidad de que un conjunto de k muestras contenga al menos un pase; sin un selector el usuario aún recibe una muestra.
- "Más muestras por tarea suben pass at one." Hacen la estimación más precisa; el valor es la tasa de pase por muestra.

## Enseñado en

El [capstone del eval harness](../../../phases/19-capstone-projects/27-eval-harness-fixture-tasks/) usa la fórmula de independencia, y el [capstone de la métrica code exec](../../../phases/19-capstone-projects/72-code-exec-metric/) da el estimador insesgado y sus edge cases.