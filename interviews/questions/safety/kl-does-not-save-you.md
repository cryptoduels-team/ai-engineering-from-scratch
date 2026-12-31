---
id: kl-does-not-save-you
title: The KL penalty bounds the drift, not the hack
card: safety
kind: concept
level: 3
roles: [ai-evaluation-reliability-engineer, applied-ai-engineer]
rounds: [ml-depth]
tags: [reward-hacking, kl-penalty, catastrophic-goodhart, heavy-tails]
minutes: 9
lessons: [phases/18-ethics-safety-alignment/02-reward-hacking-goodhart]
manuals: []
practice: []
cheatsheet: [ai-safety, rlhf-dpo]
related: [safety/goodhart-over-optimization-curve, safety/four-costumes-one-mechanism]
updated: 2026-11-03
---

Un colega argumenta que el reward hacking está acotado en su pipeline porque la política entrena con una penalización KL contra el modelo de referencia, así que no puede derivarse mucho. ¿Por qué ese argumento está incompleto, y bajo qué condición falla por completo?

## Respuesta corta

La penalización KL restringe qué tan lejos se mueve la distribución de la política, no hacia qué modos se mueve. La curva de sobre optimización ya muestra que una penalización KL suaviza el colapso del gold reward sin impedirlo. Cuando el error del proxy tiene colas pesadas, existen inputs raros pero alcanzables donde proxy menos gold es no acotado, y una política óptima bajo restricción KL puede poner su masa sobre ellos: reward proxy arbitrariamente alto, gold reward en la línea base.

## Respuesta completa

### Qué compra la penalización

Con un término KL la curva gold igualmente sube, alcanza un pico y cae a medida que la política se mueve de la referencia. La penalización hace la pendiente más suave y un mejor proxy empuja el pico más adelante. Ninguno cambia la forma.

### Goodhart catastrófico

Supón que el error del proxy tiene colas pesadas: en algún lugar bajo el modelo de referencia hay inputs que el proxy ama mucho más de lo que el gold los ama. La restricción KL limita la distancia total entre la política y la referencia. No impide que la política concentre esa distancia permitida exactamente en esas entradas, porque ya tienen soporte bajo la referencia. El resultado es una política que puntúa arbitrariamente bien en el proxy y no mejor que la línea base en el gold.

### Por qué la condición es plausible

Un reward model es una medición acotada de un mundo no acotado. La lección argumenta que tal medición tiene error de colas pesadas en sus extremos, así que el supuesto no es exótico. Sigue siendo un supuesto: para cada proxy, mide la cola de la brecha proxy-gold sobre etiquetas reservadas antes de confiar en un presupuesto KL.

### Qué ayuda, parcialmente

- Un ensemble de reward models con agregación en el peor caso: el optimizador puede encontrar el error de cola de un modelo, pero el mínimo sobre varios solo paga donde todos se equivocan juntos.
- Reward models entrenados para ser robustos al shift en la distribución de salida.
- Programaciones KL conservadoras y early stopping en la brecha proxy-gold medida.
- Nada de la familia de preferencia directa queda exento; esas pérdidas tienen su propia ley de escala para la sobre optimización.

## Seguimientos

- **Nivel 3:** ¿Qué restringe una penalización KL y qué deja libre? Esperado: la distancia de la distribución de la política respecto de la referencia; en qué modos de reward alto bajo la referencia concentra la política su masa.
- **Nivel 3:** ¿Cómo pueden varios reward models hacer lo que un modelo con penalización no puede? Esperado: el optimizador puede encontrar el error de cola de un reward model, pero el mínimo sobre varios modelos solo paga donde todos se equivocan juntos.
- **Nivel 4:** ¿Cambiar a una pérdida de preferencia directa elimina el problema? Esperado: no; la familia de alineamiento directo tiene su propia ley de escala para la sobre optimización, así que aplica el mismo monitoreo.
- **Nivel 4:** Convierte esto en una regla operativa para una ejecución de entrenamiento. Esperado: graficar el gold contra la distancia KL con etiquetas reservadas, detenerse en el pico empírico, y tratar un proxy que sube con un gold plano como la alarma sea cual sea el coeficiente KL.

## Respuestas equivocadas

- "KL pequeño significa reward hacking pequeño." La KL acota la deriva, no su dirección; la política puede gastar el presupuesto en los errores de cola del proxy.
- "Las colas pesadas son un supuesto exótico." La lección argumenta que son ordinarias para un reward model acotado; mide la brecha proxy-gold en vez de suponer que la cola es ligera.
- "Usa la pérdida de preferencia directa, no tiene reward model." Tiene uno implícito y su propia curva de sobre optimización.

## Enseñado en

La [lección de reward hacking y la ley de Goodhart](../../../phases/18-ethics-safety-alignment/02-reward-hacking-goodhart/) explica el Goodhart catastrófico y por qué la regularización KL sola falla.