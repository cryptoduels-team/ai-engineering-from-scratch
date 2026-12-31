---
id: rlaif-is-not-cheaper-rlhf
title: Replace the labelers with a model that reads principles
card: safety
kind: tradeoff
level: 2
roles: [applied-ai-engineer, ai-evaluation-reliability-engineer, agentic-ai-engineer]
rounds: [ml-depth, design-review]
tags: [constitutional-ai, rlaif, preference-signal, principles]
minutes: 8
lessons: [phases/18-ethics-safety-alignment/05-constitutional-ai-rlaif]
manuals: []
practice: []
cheatsheet: [alignment-training, constitutional-classifiers]
related: [safety/sycophancy-is-the-loss]
updated: 2026-11-03
---

Tu equipo quiere reemplazar a los anotadores humanos de preferencias con un modelo que lea una lista de principios escritos y ordene completiones, principalmente para ahorrar dinero. ¿Es esto entrenamiento de preferencias más barato y nada más? ¿Qué cambia en los modos de falla, y qué se queda?

## Respuesta corta

No. Mover la señal de preferencia de personas a un modelo cambia qué fallas tiene el pipeline, no si las tiene. La psicología del anotador cede paso a una interpretación de principios que es uniforme en todo el dataset y legible; la adulación hacia el usuario puede bajar porque el modelo anotador no tiene usuario que complacer, pero aun así debe medirse; y la ley de Goodhart permanece porque el proxy ahora es la lectura del modelo sobre el conjunto de principios. El resto del pipeline, un reward model y la optimización de la política, no cambia.

## Respuesta completa

### Las dos fases

La fase uno es supervisada: el modelo redacta una respuesta a un prompt del red team, un modelo lee un principio muestreado y critica el borrador, una revisión responde a la crítica, y la revisión se convierte en el objetivo de entrenamiento. La fase dos es aprendizaje por refuerzo desde feedback de IA: un modelo de feedback ordena pares de completiones contra principios muestreados, un reward model se entrena con esos rankings, y la política se optimiza contra él. El conjunto de principios original tenía 16 entradas y se mantuvo pequeño para que las críticas se mantuvieran enfocadas.

### Qué cambia

- El sesgo se mueve de la psicología del anotador a la interpretación de principios. El modelo anotador puede leer "sé honesto" más o menos estrictamente que cualquier persona, y su rigor es el mismo en todo el dataset.
- La señal se vuelve legible. Puedes leer el principio, la crítica y la revisión. Una etiqueta humana es una preferencia desnuda.
- La adulación hacia el usuario puede bajar, porque el anotador no tiene usuario que complacer. La lección también advierte que el argumento de la adulación sigue aplicando una vez que el anotador se mueve dentro del bucle, así que mídela en vez de suponer que desapareció.
- La ley de Goodhart se queda. El proxy ahora es la interpretación de los principios por el modelo, sigue siendo una medición imperfecta de lo que quieres.

### Qué se queda

Un reward model, la optimización de la política y la afirmación, que se ha sostenido entre labs, de que el resultado es más inofensivo y aproximadamente igual de útil que entrenar con preferencias humanas con datos comparables.

### Dos ideas relacionadas

Una constitución necesita un orden de prioridad, porque los principios entran en conflicto. La reescritura de 2026 que describe la lección ordena cuatro niveles: evitar resultados catastróficos, seguir las guías de la plataforma, ser amplio en ética, ser útil y candido, resuelto de arriba hacia abajo. Por separado, clasificadores ligeros que leen la constitución pueden hacer de gate en tiempo de serving; la primera versión costó 23.7 por ciento de cómputo extra y la segunda cerca de 1 por ciento. El entrenamiento moldea la conducta; los clasificadores hacen cumplir invariantes.

## Seguimientos

- **Nivel 2:** ¿Por qué puede bajar la adulación con un anotador modelo, y por qué aún la mides? Esperado: el anotador no tiene usuario que complacer, así que el acuerdo con la premisa del usuario se recompensa menos; pero el anotador ahora está dentro del bucle y puede recompensar respuestas que coinciden con su propio gusto, así que la caída debe medirse.
- **Nivel 2:** ¿Qué es aquí legible que es opaco en el etiquetado humano? Esperado: el principio, la crítica y la revisión se pueden leer todos; una etiqueta humana es una preferencia desnuda.
- **Nivel 3:** Nombra una falla tipo adulación que aún puede ocurrir. Esperado: el modelo de feedback puede recompensar de más completiones que coinciden con su propia lectura de un principio, como respuestas sermoneras o acobardadas, lo cual es Goodhart sobre el conjunto de principios.
- **Nivel 3:** ¿Para qué sirve dar a la constitución un orden de prioridad? Esperado: los principios entran en conflicto; un orden por niveles resuelve los conflictos de arriba hacia abajo en vez de dejarlos al gusto del modelo anotador.

## Respuestas equivocadas

- "Es el mismo pipeline con un anotador más barato." Los modos de falla cambian: sesgo de interpretación uniforme, adulación que puede bajar pero debe medirse, el mismo Goodhart.
- "Los principios escritos eliminan el problema del proxy." El proxy ahora es la interpretación de los principios por el modelo, sigue siendo una medición imperfecta.
- "Una lista más larga de principios es más segura." El conjunto original se mantuvo pequeño para que las críticas se mantuvieran enfocadas; el orden importa más que la cantidad.

## Enseñado en

La [lección de constitutional AI y RLAIF](../../../phases/18-ethics-safety-alignment/05-constitutional-ai-rlaif/) da las dos fases, los modos de falla cambiados y el orden de prioridad de cuatro niveles.