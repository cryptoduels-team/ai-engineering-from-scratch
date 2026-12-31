---
id: fifty-cases-is-not-enough
title: A four point win on fifty cases
card: evaluation
kind: estimate
level: 2
roles: [applied-ai-engineer, ai-evaluation-reliability-engineer, ai-data-engineer]
rounds: [screen, ml-depth]
tags: [sample-size, confidence-interval, wilson, regression]
minutes: 8
lessons: [phases/11-llm-engineering/10-evaluation]
manuals: []
practice: []
cheatsheet: [llm-evaluation]
related: [evaluation/mean-hides-the-tail]
updated: 2026-11-03
---

Un cambio de prompt puntúa 90 por ciento en tu golden set de 50 casos, y el baseline puntuó 86 en el mismo set. El autor lo quiere lanzar como una victoria de cuatro puntos. ¿Qué tan seguro puedes estar, y qué tamaño de muestra necesitarías para tomar esta decisión?

## Respuesta corta

Con 50 casos y 90 por ciento de precisión observada, el intervalo del 95 por ciento va de 78 a 97 por ciento, una dispersión de 19 puntos. Una brecha de cuatro puntos se sienta bien dentro de esa dispersión, así que la victoria no se puede distinguir del ruido. Necesitas unos 200 casos para detectar un cambio del 5 por ciento, y 500 o más cuando dos sistemas están cerca.

## Respuesta completa

### La tabla

| Casos | Precisión observada | Ancho del intervalo del 95 por ciento | Detecta una regresión del 5 por ciento |
|---|---|---|---|
| 50 | 90 por ciento | 19 puntos | no |
| 100 | 90 por ciento | 12 puntos | apenas |
| 200 | 90 por ciento | 9 puntos | sí |
| 500 | 90 por ciento | 5 puntos | con confianza |
| 1000 | 90 por ciento | 3 puntos | con precisión |

El ancho cae más o menos con la raíz cuadrada del tamaño de muestra. Cuatro veces los casos reducen el ancho a la mitad aproximadamente.

### El intervalo

Para una tasa de pase la lección usa el intervalo Wilson, que se mantiene correcto en muestras pequeñas y en proporciones cercanas a cero o a uno. El intervalo normal falla en ambos lugares, y esos son los lugares donde se deciden los releases.

### El caso pareado

Ambas versiones corrieron sobre los mismos 50 casos, así que compáralas como pares. Un test pareado o un bootstrap pareado sobre las diferencias por caso es más estrecho que dos intervalos separados. Aun así no rescatará una brecha de cuatro puntos en 50 casos, pero es el test correcto una vez que el set es lo bastante grande.

### Cómo construir hasta 200

La lección divide el set en un núcleo golden de 50 a 100 casos curados, 20 a 50 casos adversarios y 100 a 200 muestras de tráfico real. Versiona el set, y compara dos ejecuciones solo sobre la misma versión.

## Preguntas de seguimiento

- **Nivel 2:** ¿Por qué el intervalo se achica lento a medida que agregas casos? Esperado: el ancho cae con la raíz cuadrada del tamaño de muestra, así que cuatro veces los casos reducen el ancho a la mitad.
- **Nivel 2:** Las dos ejecuciones usaron casos idénticos. ¿Eso ayuda? Esperado: sí; una comparación pareada sobre diferencias por caso es más estrecha que dos intervalos independientes.
- **Nivel 3:** ¿Qué intervalo usa la lección para una tasa de pase, y por qué? Esperado: el intervalo Wilson, porque se comporta correctamente en muestras pequeñas y proporciones extremas donde la aproximación normal falla.
- **Nivel 3:** Puedes pagar 200 llamadas a judge por corrida. ¿Cómo los divides? Esperado: un núcleo golden, un slice adversario y una muestra de tráfico de producción, versionados y fijos entre las dos ejecuciones que comparas.

## Respuestas equivocadas

- "Cuatro puntos son cuatro puntos." En 50 casos el intervalo es de 19 puntos de ancho; una brecha de cuatro puntos es ruido.
- "Corre los mismos 50 casos tres veces." Repetir los casos mide la varianza del modelo, no la población; el intervalo sobre casos se queda ancho.
- "Usa siempre mil casos." Mil casos dan un ancho de 3 puntos pero cuestan cinco veces una ejecución de 200 casos; usa 200 para decisiones de rutina y 500 o más para decisiones cercanas.

## Enseñado en

La [lección de evaluación y testing](../../../phases/11-llm-engineering/10-evaluation/) da la tabla de tamaño de muestra, el intervalo Wilson y las tres capas de un eval set.