---
id: rl-custom-reward-take-home
title: Write and prove a custom reward for GRPO
card: post-training
kind: take-home
level: 3
roles: [applied-ai-engineer, inference-engineer]
rounds: [take-home, coding]
tags: [grpo, reward-function, custom-reward, float32, miles]
minutes: 30
lessons: []
manuals: [miles-101#s-write-a-custom-reward, miles-101#s-how-rollout-functions-plug-in, miles-101#s-troubleshoot-by-symptom, miles-101#s-keep-runs-comparable]
practice: [grpo-advantages]
cheatsheet: [miles-rl]
related: [post-training/grpo-groups-teach-nothing]
updated: 2026-11-03
---

Take-home. El framework de RL que usas puntúa cada respuesta sampleada con una función de reward que intercambias por path de import. Escribe una reward para una tarea con una respuesta final numérica, escribe un plan de tests para ella, y explica cómo probarías que tu reward no rompe los advantages de GRPO antes de una ejecución larga. Mantén la función y el plan lo bastante cortos para leerlos en cinco minutos.

## Respuesta corta

Escribe una función async que reciba los argumentos de la ejecución y una muestra, extraiga el último número de la respuesta y de la etiqueta, y devuelva 1.0 para una coincidencia y 0.0 en caso contrario, comparando como valores para que 142 nunca coincida con 42. Testéala en diez respuestas que hayas puntuado a mano, con una correcta, una incorrecta, una vacía y una cortada en el límite de longitud, porque una reward que falla con una respuesta vacía detiene el rollout de todo el paso. Luego revisa los advantages: un grupo donde cada respuesta recibe la misma reward debe recibir un advantage de 0 para cada miembro, y una reward fraccionaria puede fallar en eso por el redondeo float32.

## Respuesta completa

### La función

```python
import re


def last_number(text):
    found = re.findall(r"-?\d+(?:\.\d+)?(?:[eE][-+]?\d+)?", text.replace(",", ""))
    return float(found[-1]) if found else None


async def custom_rm(args, sample, **kwargs):
    answer = last_number(sample.response)
    label = last_number(str(sample.label))
    return 1.0 if answer is not None and answer == label else 0.0
```

Tres reglas del manual. Escríbela como `async def`, porque el framework espera el resultado y una función simple falla en la primera llamada. La función recibe los argumentos de la ejecución y una muestra, con la respuesta en `sample.response` y la etiqueta en `sample.label`. Si devuelve un dict, nombra el campo que sostiene la reward con el flag de reward key; con el flag de grupo, la función recibe el grupo entero como una lista y devuelve una reward por muestra.

### Conéctalo

Guarda el módulo en la carpeta de lab montada, pon esa carpeta en `PYTHONPATH`, y pasa el path de import con `--custom-rm-path my_rewards.custom_rm`. Cuando el import funcione, la primera línea `rollout 0` muestra una reward que produjo tu función. Cuando no, el registro muestra `ModuleNotFoundError`, y la ejecución no se detiene solo. El test del manual se quedó arriba dos horas sin ningún paso, y el watchdog no disparó, porque el engine escribió solo 44 líneas de error. Para el contenedor, arregla el path, y empieza de nuevo.

### El plan de tests

1. Una llamada dentro del contenedor sobre una muestra escrita a mano antes de cualquier trabajo de GPU: la respuesta "So the answer is 42." con la etiqueta "42" debe devolver 1.0.
2. Diez respuestas puntuadas a mano: correcta, incorrecta, correcta en un formato distinto, un número con coma, una respuesta vacía, una respuesta sin número, una respuesta cortada en el límite de longitud, una etiqueta negativa, una etiqueta decimal, y una respuesta con dos números donde el último es correcto.
3. Una ejecución de dos pasos con la reward en su lugar; lee `rollout/raw_reward` en el primer paso y compara unos pocos samples registrados con tus puntuaciones a mano.

### Prueba los advantages

GRPO resta la media del grupo de cada reward y divide por la desviación estándar del grupo. Una reward binaria da una media exacta, así que un grupo de rewards iguales recibe exactamente 0 para cada miembro. Una reward fraccionaria puede fallar: en float32 la media de 16 rewards de 0.3 no es exactamente 0.3, y la división por una desviación estándar cercana a 0 infla el residuo a unos 0.029 por respuesta. Si pasas a crédito parcial, usa valores que un float32 sostiene exactamente, como múltiplos de 0.25, y revisa un grupo de rewards iguales por advantages cero antes de la ejecución larga.

### Usa el hook más pequeño

Una regla de puntuación necesita solo el hook de reward. El filtro de grupo y la función de generación se quedan como están, así que el batching, las métricas y las verificaciones de brecha siguen trabajando para ti.

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué comparas los números como valores y no como strings? Esperado: para que un cero final o una coma no derruten una respuesta correcta, y para que 142 no coincida con 42 por substring.
- **Nivel 3:** La tarea tiene una respuesta de texto libre. ¿Qué cambia? Esperado: la extracción; usa un scorer de overlap o de opción múltiple integrado cuando uno calce, porque ya está probado, y mantén el mismo plan de test de diez respuestas.
- **Nivel 4:** ¿Qué reward integrada devuelve menos uno por una respuesta incorrecta, y qué cambia eso aguas abajo? Esperado: la reward estilo DAPO devuelve un dict con la puntuación, así que necesita el flag de reward key; el signo cambia la media, no la propiedad de advantage cero de una reward de dos valores.
- **Nivel 4:** ¿Cómo testearías un cambio de reward sin nuevos rollouts? Esperado: guarda los samples de rollout de una ejecución y repídelos solo con el trainer, de modo que cada reward candidata puntúe los mismos samples.

## Respuestas incorrectas

- "Escribe una función simple; la ayuda del flag muestra una." El framework espera el resultado, así que una función simple falla en la primera llamada; escríbela como función async.
- "Devuelve cualquier float entre 0 y 1 para crédito parcial; GRPO lo maneja." Las fracciones que float32 no puede sostener exactamente dan a grupos de rewards iguales un advantage no cero; redondea a valores exactos y prueba tal grupo.
- "Sáltate el caso de respuesta vacía; el modelo siempre escribe algo." Una respuesta cortada o vacía llega a la reward en cada paso, y un crash allí detiene todo el rollout.

## Enseñado en

La [sección 3.5 de Miles 101](../../../manuals/miles-101/sections/3-5-write-a-custom-reward.md) da la función, las reglas de import y la verificación de advantages float32, y la [sección 8.5](../../../manuals/miles-101/sections/8-5-how-rollout-functions-plug-in.md) explica por qué el hook de reward es el más pequeño para este cambio.