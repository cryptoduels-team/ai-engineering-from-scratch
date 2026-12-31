---
id: cosine-warmup-schedule-boundaries
title: Warmup plus cosine schedule with pinned boundaries
card: deep-learning
kind: take-home
level: 4
roles: [applied-ai-engineer, inference-engineer, ai-data-engineer]
rounds: [take-home, coding]
tags: [learning-rate, schedules, warmup, cosine, testing]
minutes: 25
lessons: [phases/19-capstone-projects/44-cosine-lr-warmup, phases/03-deep-learning-core/09-learning-rate-schedules]
manuals: []
practice: []
cheatsheet: [optimizers-schedules]
related: [deep-learning/warmup-before-the-peak-rate, deep-learning/pick-the-peak-rate-and-schedule]
updated: 2026-11-03
---

Take-home. Implementa un schedule de tasa de aprendizaje como una función del paso: una rampa lineal desde cero hasta un pico, un decaimiento cosine desde el pico hasta un piso, y un piso fijo después del último paso. Entrega tests que fijen el valor en cada frontera, prueben que la curva no tenga saltos, y muestren que una ejecución reanudada aterriza en el valor correcto. Describe tu diseño y tus tests.

## Respuesta corta

Escribe una función con tres ramas: hasta el paso de warmup, el pico por el paso entre la longitud de warmup; entre el paso de warmup y el total, el piso más mitad de la brecha por uno más el coseno de pi por el progreso desde que terminó el warmup; más allá del total, el piso. Prueba los puntos fijos: cero en el paso cero, el pico al final del warmup desde ambas ramas, el piso en el último paso y el piso un paso después. Agrega un test de continuidad que acote cada cambio de un paso, y un test de resume que calcule el schedule desde un global step guardado.

## Respuesta completa

### La función

```text
if warmup_steps > 0 and step <= warmup_steps:
    lr = lr_max * step / warmup_steps
elif step <= total_steps:
    progress = (step - warmup_steps) / (total_steps - warmup_steps)
    lr = lr_min + 0.5 * (lr_max - lr_min) * (1 + cos(pi * progress))
else:
    lr = lr_min
```

El coseno evalúa a 1 al final del warmup, lo que da el pico y coincide con el extremo de la rampa, y a -1 en el total, lo que da el piso. La lección del capstone hace el punto de que esta continuidad es la razón para escribir una función sobre el paso en vez de tres piezas pegadas: un schedule pegado pierde una frontera la primera vez que cambia el pico o un conteo de pasos. Dos guardas: la rama de la rampa corre solo cuando el warmup está por encima de cero, así que un warmup de cero pasos arranca en el pico y decae de inmediato, sin división por cero. El constructor rechaza un warmup que no sea menor que el total, como hace el código de la lección con un error, porque la rate sostendría el pico en el último paso y caería al piso un paso después.

### Por qué el piso está fijado, y no es un error

Un trainer que se pasa del total configurado conserva una rate usable y registra una advertencia. Extender una ejecución significa cambiar el total en la configuración, no editar el bucle. El piso es no cero a propósito: la lección lo mantiene cerca del 10 por ciento del pico para que el optimizador siga aprendiendo en la cola larga, y advierte que un piso de cero se ve bien en un gráfico y deja el modelo sub-entrenado.

### Los tests

1. **Puntos fijos.** Con un warmup no cero, lr(0) es 0, lr(warmup) iguala el pico desde la rama de la rampa y desde la rama del coseno, lr(total) iguala el piso, lr(total + 1) iguala el piso.
2. **Continuidad.** Para cada paso desde 0 hasta el total, el cambio entre pasos consecutivos es como máximo la mayor de la pendiente del warmup, pico entre pasos de warmup, y la pendiente cosine más empinada, pi por la brecha entre el doble de la longitud de decaimiento. El ejercicio de la lección nota que un segmento cosine corto puede ser más empinado que la rampa, así que la pendiente de la rampa sola no es una cota segura.
3. **Resume.** Guarda un checkpoint con un global step, recárgalo, y afirma que el siguiente valor iguala lr(global step + 1). El schedule lee un global step monótono del checkpoint, no un contador de epoch ni una variable de loop, porque los datasets shardeados y los loaders reiniciados rompen el mapeo de epoch a paso.
4. **Forma.** Renderiza el schedule a un gráfico de texto y a un CSV, con una fila por paso, y sube el gráfico al directorio de la ejecución para que un revisor pueda ver la curva sin correr nada.

### Notas de producción de la lección

Los cuatro números del schedule viven en una configuración versionada, no en el código. El warmup es una fracción del total, alrededor de 1 a 3 por ciento, para que la forma sobreviva a una ejecución más larga. La fila del log es paso, learning rate, norma L2 del gradiente y loss, en ese orden, para que los dashboards puedan leerla.

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué implementar las tres regiones en una función? Esperado: para que el extremo de la rampa y el inicio del coseno compartan una fórmula para el pico, y un cambio en el pico o en los conteos de pasos no pueda abrir una brecha en una frontera.
- **Nivel 4:** ¿Cuál es la cota correcta para el test de continuidad? Esperado: la mayor de la pendiente de la rampa, pico entre pasos de warmup, y la pendiente cosine más empinada, pi por la brecha entre el doble de la longitud de decaimiento; un segmento cosine corto puede ser más empinado que la rampa.
- **Nivel 4:** ¿Por qué fijar en el piso después del último paso en vez de subir? Esperado: un trainer que se pasa conserva una rate usable y registra una advertencia; extender el entrenamiento significa cambiar el total en la configuración, no el bucle.
- **Nivel 4:** ¿Qué hace que una ejecución reanudada aterrice en el valor correcto? Esperado: el schedule lee un global step monótono guardado en el checkpoint, no un contador de epoch ni una variable de loop local.

## Respuestas equivocadas

- "Pon el piso en cero para que el schedule termine limpio." La lección mantiene un piso no cero cerca del 10 por ciento del pico para que el optimizador siga aprendiendo en la cola; un piso cero se ve limpio y deja el modelo sub-entrenado.
- "Testea unos pasos en el medio, las boundaries siguen de la fórmula." Un off-by-one en una frontera es el bug contra el que advierte la lección; aparece horas dentro de una ejecución como una rate desviada un 1 por ciento en el momento que importa.
- "Calcula la rate desde el epoch y el índice de batch." Los datasets shardeados y los loaders reiniciados rompen ese mapeo; el global step es el eje durable.

## Enseñado en

El [capstone de warmup cosine](../../../phases/19-capstone-projects/44-cosine-lr-warmup/) construye este schedule con su contrato de fronteras y sus patrones de producción, y la [lección de schedules de learning rate](../../../phases/03-deep-learning-core/09-learning-rate-schedules/) lo compara con los otros schedules.