---
id: constitutional-ai-not-cheaper
title: Replacing the human labeler with a principled model
card: post-training
kind: concept
level: 2
roles: [applied-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [ml-depth, ml-breadth]
tags: [constitutional-ai, rlaif, preference-signal, red-teaming]
minutes: 10
lessons: [phases/18-ethics-safety-alignment/05-constitutional-ai-rlaif, phases/09-reinforcement-learning/09-reward-modeling-rlhf]
manuals: []
practice: []
cheatsheet: [alignment-training]
related: [post-training/reward-model-pairwise]
updated: 2026-11-03
---

Se acabó tu presupuesto de evaluadores. Un colega propone reemplazar a los etiquetadores humanos con un modelo que lee una lista corta de principios y ordena los pares, y correr el mismo pipeline de RLHF sobre esas etiquetas. ¿Es esto solo un RLHF más barato? ¿Qué cambia?

## Respuesta corta

Es la receta constitucional, y cambia los modos de falla en vez de eliminarlos. La fase uno tiene al modelo criticar y revisar sus propias respuestas contra principios muestreados y entrena con las revisiones; la fase dos entrena un reward model con pares ordenados por un modelo de feedback y corre la etapa de RL de siempre. La psicología del evaluador deja de ser el sesgo, y la lectura del conjunto de principios pasa a ser el sesgo, aplicada uniformemente sobre todo el dataset. La adulación hacia un evaluador cae, y el problema del proxy se queda.

## Respuesta completa

### Las dos fases

1. Autocrítica y revisión. Empieza desde un modelo SFT útil pero aún no inofensivo. Para un prompt de red-team, el modelo escribe una respuesta, un segundo pase lee un principio muestreado y critica la respuesta, y un tercer pase la revisa. La revisión es el objetivo SFT. El trabajo original usó 16 principios y mantuvo el set pequeño para que las críticas se mantengan enfocadas.
2. RL desde feedback de IA. Genera pares, deja que un modelo de feedback los ordene contra principios muestreados, entrena un reward model con esos ordenamientos, y corre PPO contra él. Todo después de la etiqueta es el pipeline estándar.

### Por qué no es solo más barato

- El sesgo se mueve. Un evaluador humano es inconsistente y se complace con la acuerdo; un modelo de feedback aplica una lectura de un principio a cada par, estricta o laxa, pero uniforme.
- La señal es legible. Puedes leer el principio, la crítica y la revisión de cualquier ejemplo; las etiquetas humanas son opacas.
- Goodhart se queda. El proxy ahora es la lectura de un modelo del conjunto de principios, aún una medida imperfecta, así que la sobreoptimización contra él sigue siendo posible.
- El etiquetador es de la misma clase de modelo que entrenas, así que un sesgo en él puede amplificarse en vez de promediarse.

### Qué reclamó el trabajo original

El modelo entrenado era más inofensivo y útil aproximadamente tanto como un modelo RLHF con datos comparables. Ese resultado se ha sostenido entre labs.

### Una puerta al lado del entrenamiento

Una defensa paralela entrena clasificadores ligeros que leen los mismos principios y hacen de puerta de las salidas. La primera versión costó 23.7 por ciento de compute extra; la versión posterior, cerca del 1 por ciento. El entrenamiento moldea el comportamiento y los clasificadores hacen valer invariantes; ninguno de los dos basta solo.

## Preguntas de seguimiento

- **Nivel 2:** ¿Por qué la receta muestrea un principio por crítica en vez de darle al modelo la lista entera? Esperado: una crítica enfocada es más específica y más útil como objetivo de entrenamiento; la lista completa se cubre a lo largo de muchas muestras.
- **Nivel 2:** ¿Qué partes del pipeline cambian y cuáles se quedan? Esperado: la fuente de etiquetas y los objetivos SFT cambian; el reward model, la etapa de RL y la penalización KL se quedan.
- **Nivel 3:** Nombra una falla tipo adulación que aún ocurre con un etiquetador de IA, y una verificación para ella. Esperado: el modelo de feedback puede preferir respuestas que citan los principios sin seguirlos; puntúa un set reservado con personas y compara los dos ordenamientos.
- **Nivel 4:** ¿Cómo argumentas un orden de prioridad entre principios? Esperado: los conflictos entre principios necesitan una regla de resolución; un orden por niveles los resuelve de arriba abajo, de daño catastrófico a reglas de plataforma a ética general a utilidad.

## Respuestas incorrectas

- "Las etiquetas son gratis ahora, así que recolecta diez veces más pares." Más pares con el mismo sesgo uniforme hacen el sesgo más fuerte, no más débil; la ganancia de volumen no arregla el proxy.
- "Un etiquetador de IA remueve el sesgo humano del alignment." Reemplaza el sesgo del evaluador por el sesgo de interpretación de principios; los principios y la lectura del etiquetador sobre ellos son ahora el proxy.
- "Esto es solo un truco de seguridad; no toca la utilidad." El trabajo original reporta una utilidad aproximadamente igual a la de RLHF con datos comparables, y el mismo loop de crítica puede apuntar a cualquier principio que escribas.

## Enseñado en

La [lección de Constitutional AI](../../../phases/18-ethics-safety-alignment/05-constitutional-ai-rlaif/) recorre ambas fases y el desplazamiento de los modos de falla, y la [lección de reward modeling](../../../phases/09-reinforcement-learning/09-reward-modeling-rlhf/) sitúa RLAIF entre las fuentes de una señal de preferencia.