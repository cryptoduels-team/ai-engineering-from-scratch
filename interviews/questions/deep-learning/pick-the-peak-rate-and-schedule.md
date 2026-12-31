---
id: pick-the-peak-rate-and-schedule
title: Choose a peak learning rate and a schedule in a few hours
card: deep-learning
kind: design
level: 4
roles: [applied-ai-engineer, inference-engineer, ai-data-engineer]
rounds: [system-design, design-review]
tags: [learning-rate, lr-range-test, schedules, 1cycle, cosine]
minutes: 15
lessons: [phases/03-deep-learning-core/13-debugging-neural-networks, phases/03-deep-learning-core/09-learning-rate-schedules, phases/03-deep-learning-core/06-optimizers, phases/19-capstone-projects/44-cosine-lr-warmup]
manuals: []
practice: [lab-learning-rate-sweep]
cheatsheet: [optimizers-schedules]
related: [deep-learning/cosine-warmup-schedule-boundaries, deep-learning/loss-becomes-nan-mid-run]
updated: 2026-11-03
---

Te dejan con un modelo sin una learning rate buena conocida y un presupuesto de cómputo de unas horas. Diseña el procedimiento que elige la tasa de aprendizaje pico y el schedule para la ejecución, y di qué registras para defender la elección.

## Respuesta corta

Corre primero un learning rate range test: entrena unos cientos de pasos mientras la rate crece exponencialmente desde 1e-7 hacia 10, y registra la pérdida en cada rate. Toma la rate donde la pérdida cae más rápido y fija el pico unas 10 veces más bajo. Luego corre un warmup lineal sobre 1 a 5 por ciento de los pasos hacia un decaimiento cosine con un piso cerca de una décima parte del pico, o la política 1cycle cuando el presupuesto es corto y el conteo total de pasos está fijo. Registra la curva del range test, la curva del schedule y la norma del gradiente junto a la tasa de aprendizaje en cada paso.

## Respuesta completa

### Paso uno: mide, no adivines

El range test de la lección de debugging: guarda los pesos, arranca en 1e-7, multiplica la rate por un factor constante cada paso para que alcance ~10 después de cien pasos, registra la pérdida, y para cuando la pérdida se vuelve NaN o excede diez veces el mejor valor visto. Restaura los pesos. La pérdida es plana en el extremo bajo, cae más rápido alrededor de cierta rate, alcanza su mínimo, y diverge. El pico sugerido está unas 10 veces por debajo de la caída más empinada, lo que en el ejemplo de la lección pone la mejor rate cerca de 1e-3 cuando el punto más empinado se sienta cerca de 1e-2. La segunda regla de la lección cubre el caso de una curva poco clara: prueba tres rates separadas 10 veces, como 1e-2, 1e-3 y 1e-4, y lee la pérdida después de unos epochs.

### Paso dos: elige la forma desde el presupuesto

| Situación | Schedule | Por qué |
|---|---|---|
| Pasos totales desconocidos | constante, con bajadas manuales | nada más se puede computar |
| Horas, conteo de pasos fijo | 1cycle | convergencia más rápida para un presupuesto fijo |
| Presupuesto moderado | cosine, piso en una décima parte del pico | defecto seguro sin perillas extra |
| Días o semanas | warmup más cosine | el defecto para runs grandes de transformer |

Para unas horas con conteo de pasos conocido la lección de schedules apunta a 1cycle, que sube en rampa desde el pico sobre 25 hasta el pico sobre la primera mitad y baja al pico sobre 10000 en la segunda mitad. Para cualquier cosa más larga, warmup más cosine con un warmup de 1 a 5 por ciento. Con un optimizador adaptativo el warmup no es opcional: sus estimaciones de momento son malas durante los primeros pasos.

### Paso tres: chequeo de cordura del pico

La ejecución de sensibilidad de la lección de schedules entrena unos epochs a una rate constante y etiqueta cada ejecución como divergido, apenas movido, aprendiendo o convergido. Correrlo en el pico elegido y en las rates un paso arriba y abajo. El pico debería aterrizar en aprendiendo o convergido, y la rate de arriba debería mostrar las primeras señales de problema.

### Qué registrar

- La curva del range test, loss contra rate en un eje log, con el pico elegido marcado.
- El schedule renderizado sobre el eje de pasos, guardado en el directorio de la ejecución para que un revisor lo pueda leer sin correr nada.
- Por paso: paso, learning rate, norma L2 del gradiente y loss, en ese orden. La regla de la lección del capstone es que un warmup sano muestra la norma subiendo con la rate y estabilizándose después del pico, y que un pico fijado demasiado alto muestra una norma que se queda alta.
- Los cuatro números del schedule en una configuración versionada, con el warmup como fracción del total para que la elección sobreviva a una ejecución más larga.

### Defectos para cuando no hay tiempo

El mecanismo alternativo de la lección de optimizers: AdamW en 3e-4 con weight decay 0.01 para un modelo desconocido, 2e-5 para fine-tuning de uno preentrenado. Trátalos como el punto de partida del range test, no como su resultado.

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué fijar el pico por debajo del punto más empinado en vez de en él? Esperado: el punto más empinado está cerca de donde la pérdida empieza a divergir, y una ejecución larga necesita margen; un orden de magnitud más bajo lo conserva.
- **Nivel 4:** ¿Cuándo eliges 1cycle sobre warmup más cosine? Esperado: un presupuesto corto y fijo donde el conteo total de pasos es conocido; converge más rápido para un cómputo fijo y necesita el conteo de pasos por adelantado.
- **Nivel 4:** El pico está bien y la pérdida aún oscila cerca del final. ¿Qué ajustas? Esperado: el decaimiento, no el pico; un schedule que termina demasiado alto deja pasos demasiado grandes para el mínimo final, así que baja el piso o alarga el decaimiento.
- **Nivel 4:** ¿Cómo cambia el plan el tamaño del modelo? Esperado: barre el pico primero en una versión más pequeña como prior, luego confirma con el range test en el modelo completo, porque el óptimo se desplaza con el tamaño.

## Respuestas equivocadas

- "Usa 3e-4 para Adam, siempre funciona." Es el defecto de partida de la lección cuando nada se conoce, no un resultado; el range test toma minutos y reemplaza una conjetura por una medición.
- "Elige la rate con la loss más baja en el range test." El punto más bajo se sienta junto a la divergencia; la lección elige unas 10 veces más bajo que la caída más empinada.
- "Una rate constante está bien si es la correcta." La rate correcta cambia durante el entrenamiento; una constante que calza con el inicio es demasiado grande al final, y la lección conserva las rates constantes para modelos pequeños y debugging.

## Enseñado en

La [lección de debugging](../../../phases/03-deep-learning-core/13-debugging-neural-networks/) construye el range test, la [lección de schedules de learning rate](../../../phases/03-deep-learning-core/09-learning-rate-schedules/) compara los schedules y da el flujo de decisión, la [lección de optimizers](../../../phases/03-deep-learning-core/06-optimizers/) da los defectos de fallback, y el [capstone de warmup cosine](../../../phases/19-capstone-projects/44-cosine-lr-warmup/) fija el esquema de registro.