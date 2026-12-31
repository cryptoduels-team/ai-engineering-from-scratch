---
id: decay-split-param-groups
title: Which parameters get weight decay
card: coding
kind: code-reading
level: 3
roles: [applied-ai-engineer, inference-engineer, ai-data-engineer]
rounds: [coding, ml-depth]
tags: [adamw, weight-decay, parameter-groups, layernorm]
minutes: 10
lessons: [phases/19-capstone-projects/36-training-loop-eval]
manuals: []
practice: [adam-step]
cheatsheet: [optimizers-schedules, gpt-from-scratch-training]
related: [coding/adamw-decoupled-decay, coding/rmsnorm-vs-layernorm]
updated: 2026-11-03
---

Un training run se ve saludable durante los primeros miles de pasos, luego la pérdida empieza a subir y las muestras se degradan. El optimizador se construyó con un solo grupo de parámetros:

```python
optimizer = AdamW(model.parameters(), lr=lr, weight_decay=weight_decay)
```

Escribe la función que construye los grupos de parámetros correctamente y explica qué tensors deben excluirse del decaimiento y por qué.

## Respuesta corta

El decaimiento pertenece a tensors con forma de matriz, que son los pesos lineales y las tablas de embedding, y no a escalas de normalización ni sesgos. Una escala de LayerNorm con decaimiento deriva hacia cero a lo largo de miles de pasos hasta que la normalización deja de funcionar, lo que coincide con la falla tardía. Separa los parámetros por forma en un grupo con decaimiento y un grupo sin decaimiento y pasa ambos al optimizador.

## Respuesta completa

### La separación

```python
def build_param_groups(model, weight_decay):
    decay, no_decay = [], []
    for name, p in model.named_parameters():
        if not p.requires_grad:
            continue
        (decay if p.dim() >= 2 else no_decay).append(p)
    return [
        {"params": decay, "weight_decay": weight_decay},
        {"params": no_decay, "weight_decay": 0},
    ]
```

Un tensor bidimensional o mayor es una matriz de pesos o una tabla de embedding. Un tensor unidimensional es una escala o un shift, lo que incluye los parámetros de LayerNorm y todos los sesgos. La regla por dimensión es simple y coincide con la receta estándar.

### Por qué el decaimiento sobre una escala es dañino

El weight decay tira de cada parámetro decaído hacia cero en cada paso. Un peso lineal tiene presión de gradiente en muchas direcciones y el tirón actúa como regularización. Una escala de LayerNorm tiene un solo trabajo, fijar la magnitud de las activaciones normalizadas, y un tirón constante hacia cero encoge el residual stream de cada bloque hasta que la señal es demasiado pequeña para las capas que siguen. El efecto se acumula lento, por eso la ejecución parece bien al inicio.

### Por qué el decaimiento sobre un sesgo es desperdicio

Decaer un sesgo es matemáticamente inocuo pero gasta ciclos de update en un parámetro que la regularización no necesita controlar. La separación lo excluye junto con las escalas.

### Cómo probar la separación

Un unit test puede recorrer los parámetros nombrados y afirmar que cada escala y sesgo cayó al grupo sin decaimiento y cada peso lineal y de embedding cayó al grupo con decaimiento. La lección del bucle lista exactamente este test como su primer ejercicio.

## Preguntas de seguimiento

- **Nivel 3:** La cabecera del modelo de lenguaje está atada al token embedding. ¿En qué grupo está, y cuántas veces? Esperado: una vez, en el grupo con decaimiento, porque es el mismo tensor que la tabla de embedding.
- **Nivel 3:** Un modelo usa RMSNorm en vez de LayerNorm. ¿Cambia la regla? Esperado: no; el peso de RMSNorm es unidimensional y queda fuera del grupo con decaimiento.
- **Nivel 4:** ¿Por qué el problema aparece tarde en vez de al inicio del entrenamiento? Esperado: el decaimiento encoge la escala en una pequeña fracción por paso, así que el daño se compone a lo largo de miles de pasos antes de que las activaciones se vuelvan demasiado pequeñas.

## Respuestas equivocadas

- "Weight decay se aplica a todos los pesos por definición." La receta estándar excluye los tensors de normalización y de sesgo; aplicarlo en todas partes rompe la normalización con el tiempo.
- "Decide por nombre de parámetro, excluyendo todo lo que se llame bias." Los nombres varían entre implementaciones; la regla por dimensión es robusta.
- "Baja el weight decay hasta que el run sea estable." Un valor más pequeño ralentiza la deriva pero mantiene el tirón sobre las escalas.

## Enseñado en

La [lección del training loop](../../../phases/19-capstone-projects/36-training-loop-eval/) define la separación AdamW de dos grupos y su test, y la [práctica de Adam](../../../practice/adam-step/) implementa el decaimiento desacoplado al que alimentan los grupos.