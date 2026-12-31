---
id: top-k-then-sample
title: Write the sampling step of a generation loop
card: coding
kind: take-home
level: 2
roles: [applied-ai-engineer, inference-engineer, ai-developer-relations-engineer]
rounds: [coding, take-home]
tags: [sampling, top-k, temperature, generation]
minutes: 20
lessons: [phases/19-capstone-projects/35-gpt-model-assembly]
manuals: []
practice: [top-k-top-p-sampling]
cheatsheet: [bert-gpt-t5, gpt-from-scratch-training]
related: [coding/temperature-knob, coding/top-p-crossing-token]
updated: 2026-11-03
---

Dados los logits de la última posición, una temperature, un valor de k y un generador aleatorio con semilla, escribe la función que dibuja el siguiente token. Enuncia el orden de las operaciones, cómo se rompen los empates, y cómo el draw usa exactamente un número aleatorio.

## Respuesta corta

Divide los logits por la temperature, conserva los k más grandes y pon el resto en infinito negativo, toma el softmax, y dibuja un índice del resultado. Los empates conservan el índice menor. El draw llama al generador una vez, toma la suma acumulada de las probabilidades en orden de vocabulario, y devuelve el primer índice cuyo valor acumulativo excede el número aleatorio.

## Respuesta completa

### El código

```python
def top_k_filter(logits, k):
    if k >= logits.shape[0]:
        return logits.copy()
    order = np.argsort(-logits, kind="stable")
    keep = order[:k]
    out = np.full_like(logits, -np.inf)
    out[keep] = logits[keep]
    return out


def sample(logits, rng, temperature=1, top_k=None):
    z = logits / temperature
    if top_k is not None:
        z = top_k_filter(z, top_k)
    probs = softmax(z)
    u = rng.random()
    c = np.cumsum(probs)
    hits = np.nonzero(u < c)[0]
    if hits.size:
        return int(hits[0])
    return int(np.nonzero(probs > 0)[0][-1])
```

### El orden

La temperature primero, luego el filtro, luego el softmax. El filtro tiene que ver los logits escalados, porque la escala cambia qué tokens sostienen la masa cuando se agrega después un corte top-p. El softmax corre al final para que un token removido tenga probabilidad exactamente cero y los conservados se renormalicen.

### Empates

Ordenar los logits negados con un sort estable mantiene el índice menor primero entre valores iguales. Ordenar ascendente e invertir el resultado voltea eso, así que gana el índice mayor y la salida difiere de la referencia en cada empate.

### Un número aleatorio

Un generador con semilla da muestras reproducibles solo si cada llamada consume la misma cantidad de draws. La función lee un número uniforme, lo compara con la suma acumulada, y devuelve el primer cruce. El redondeo puede dejar el último valor acumulativo un pelo por debajo de uno, así que el mecanismo alternativo devuelve el último token con probabilidad positiva en vez de fallar.

### No cambies la entrada

El filtro escribe en un arreglo nuevo. Escribir infinito negativo en los logits de quien hace la llamada destruye los valores que el paso siguiente, o un log, aún necesita.

## Preguntas de seguimiento

- **Nivel 2:** ¿Qué produce top-k uno? Esperado: decodificación greedy, el argmax cada vez.
- **Nivel 2:** ¿Por qué el filtro debe correr antes del softmax y no después? Esperado: poner probabilidades en cero después del softmax deja una distribución que no suma uno a menos que se renormalice; enmascarar los logits hace eso gratis.
- **Nivel 3:** La lección de ensamblaje mantiene el contexto dentro de una longitud fija durante la generación. ¿Cómo? Esperado: cuando el prompt más los tokens generados exceden la longitud de contexto, los tokens más viejos se descartan para que la ventana activa quepa.
- **Nivel 3:** ¿Cómo haces que dos ejecuciones con una semilla produzcan el mismo texto? Esperado: el mismo generador, un draw por paso, la misma regla de empate y la misma temperature; cualquier draw extra desplaza cada token posterior.

## Respuestas equivocadas

- "Llama a la función choice del generador con las probabilidades." Funciona, pero consume draws de forma distinta entre versiones y rompe el contrato de un solo draw que fijan los tests.
- "Aplica la temperature después del filtro." El filtro entonces selecciona tokens en temperature uno y el ajuste cambia menos de lo previsto.
- "Ordena descendente invirtiendo un sort ascendente." Los logits iguales entonces conservan el índice mayor, lo que contradice la regla de empate.

## Enseñado en

La [lección de ensamblaje del GPT](../../../phases/19-capstone-projects/35-gpt-model-assembly/) describe el paso de generación como temperature, mask top-k, softmax y draw multinomial, y la [práctica de muestreo](../../../practice/top-k-top-p-sampling/) fija el orden, la regla de empate y el draw único.