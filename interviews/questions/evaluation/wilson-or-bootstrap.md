---
id: wilson-or-bootstrap
title: Error bars for a pass rate and for a mean
card: evaluation
kind: concept
level: 3
roles: [ai-evaluation-reliability-engineer, ai-data-engineer, applied-ai-engineer]
rounds: [ml-depth, design-review]
tags: [confidence-interval, wilson, bootstrap, statistics]
minutes: 8
lessons: [phases/11-llm-engineering/10-evaluation]
manuals: []
practice: []
cheatsheet: [llm-evaluation]
related: [evaluation/fifty-cases-is-not-enough]
updated: 2026-11-03
---

Tu reporte de eval muestra dos tipos de números: una tasa de pase, que es la porción de casos que puntuaron 4 o más, y una media de puntuación de judge en una escala de 1 a 5. Un revisor pide barras de error para ambos. ¿Qué intervalo usas para cada uno, y por qué no el mismo?

## Respuesta corta

Usa un intervalo Wilson para la tasa de pase y un intervalo bootstrap para el score medio. Una tasa de pase es una proporción, y el intervalo Wilson se mantiene correcto en muestras pequeñas y cerca de cero o uno, donde la aproximación normal se rompe. Una media de scores ordinales de judge no tiene una forma cerrada limpia, y el bootstrap remuestrea las puntuaciones con reemplazo y funciona con cualquier distribución.

## Respuesta completa

### El intervalo Wilson

```text
center = (p + z^2 / (2n)) / (1 + z^2 / n)
spread = z * sqrt( (p (1 - p) + z^2 / (4n)) / n ) / (1 + z^2 / n)
```

Con z en 1.96 para el 95 por ciento. El centro se mueve hacia medio cuando n es pequeño, y los límites se acotan a cero y uno. Con 50 casos y 90 por ciento de precisión da 78 a 97 por ciento. El intervalo normal daría límites que pueden salir del rango unitario y un ancho equivocado en los extremos.

### El intervalo bootstrap

Remuestrea los n scores con reemplazo, computa la media, repite mil veces, ordena las medias y lee los percentiles en alfa sobre dos desde cada extremo. Solo asume que la muestra representa a la población. No puede reparar una muestra sesgada o diminuta, y cuesta cómputo en vez de álgebra.

### Comparando dos ejecuciones

Ningún intervalo compara dos sistemas por sí solo. Para dos versiones de prompt que corrieron sobre los mismos casos, construye el intervalo sobre la diferencia pareada por caso, por bootstrap sobre casos o un test pareado. Dos intervalos separados que se solapan no prueban igualdad, y dos que no se solapan no son necesarios para probar una diferencia.

## Preguntas de seguimiento

- **Nivel 3:** ¿Qué sale mal con un intervalo de más o menos una distancia estándar sobre una proporción? Esperado: con n pequeño o cerca de cero o uno da límites fuera del rango unitario y el ancho equivocado; Wilson corrige ambas.
- **Nivel 3:** ¿Qué asume un bootstrap? Esperado: que la muestra representa a la población; no necesita forma de distribución, pero no puede arreglar una muestra sesgada o diminuta.
- **Nivel 4:** Dos versiones de prompt corrieron sobre los mismos 200 casos. ¿Qué intervalo decide? Esperado: un intervalo sobre la diferencia pareada por caso; dos intervalos solapados no prueban igualdad.

## Respuestas equivocadas

- "Más o menos la distancia estándar está bien." El intervalo normal falla en muestras pequeñas y proporciones extremas, exactamente donde se deciden los releases.
- "Bootstrap funciona para la tasa de pase también, así que úsalo en todas partes." Funciona, pero Wilson es de forma cerrada, barato y construido para proporciones; mantén el código auditable.
- "Intervalos solapados significan ninguna diferencia." Dos intervalos separados pueden solaparse mientras la diferencia pareada excluye cero; compara la diferencia.

## Enseñado en

La [lección de evaluación y testing](../../../phases/11-llm-engineering/10-evaluation/) construye el intervalo Wilson y el bootstrap, y explica cuándo aplica cada uno.