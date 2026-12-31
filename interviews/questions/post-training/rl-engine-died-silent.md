---
id: rl-engine-died-silent
title: The GPU is idle and the RL log keeps growing
card: post-training
kind: debug
level: 2
roles: [inference-engineer, ai-evaluation-reliability-engineer]
rounds: [debugging]
tags: [rl-infrastructure, rollout-engine, watchdog, miles, 503]
minutes: 10
lessons: []
manuals: [miles-101#s-add-a-watchdog, miles-101#s-troubleshoot-by-symptom, miles-101#s-write-a-custom-reward, miles-101#s-know-the-true-on-policy-limits]
practice: []
cheatsheet: [miles-rl]
related: [post-training/grpo-groups-teach-nothing]
updated: 2026-11-03
---

Dejaste solo una ejecución de entrenamiento RL de una GPU durante una hora. Cuando vuelves, la GPU está ociosa, el proceso sigue vivo, y el archivo de log ha crecido a más de cien megabytes. Nada reporta una falla. ¿Qué pasó, cómo lo confirmas, y qué pones en su lugar para que no pueda volver a pasar?

## Respuesta corta

El rollout engine murió y el trainer nunca se enteró. El engine falló durante el arranque, y el cliente de rollout le siguió enviando requests, recibió un 503 del router en cada una, y reintentó. La ejecución fallida en el manual escribió 200,533 líneas de error así en 63 minutos y nunca reportó una falla. Confírmalo contando las líneas de error por minuto y leyendo las líneas del engine por encima del primer error, y luego corre todo job desatendido con un watchdog que pare el contenedor cuando los errores no cesen.

## Respuesta completa

### Cómo se ve un engine muerto

La ejecución que el manual perdió pedía un backend de atención que su GPU no podía correr. El engine lanzó una aserción durante el arranque y salió. El proceso del trainer se quedó arriba y envió requests de generate al router durante una hora, y el router devolvió `503 Service Unavailable` por cada una. El primer y el último error quedaron 63 minutos separados.

### Confirma la causa, en este orden

1. Cuenta `503 Service Unavailable` sobre todo el log. Las ejecuciones saludables del manual no sostuvieron ninguno, con una excepción abajo.
2. Cuenta los errores por minuto. El engine muerto escribió al menos 2,669 en cada minuto completo. Un engine saludable pero ocupado escribió ráfagas de hasta un minuto y luego nada: la ejecución con 16 respuestas por prompt registró 22,357 errores en ráfagas de hasta 2,209 en un minuto, el cliente reintentó, y la ejecución terminó cada paso.
3. Lee las líneas del engine por encima del primer error. La causa vive allí, no en las líneas del trainer.

### Por qué un conteo solo no basta

Un conteo no puede separar una ráfaga de una muerte, pero el tiempo sí. El watchdog del manual lee los últimos 60 segundos del log del contenedor cada 30 segundos y cuenta los errores. Para la ejecución solo cuando el conteo pasa 100 en diez verificaciones seguidas. Replayed sobre los tiempos de error reales de la ejecución ocupada, una regla con seis verificaciones habría detenido esa ejecución saludable en 17 de 30 casos, porque dos ráfagas quedaron 45 segundos separadas. Con diez verificaciones no detuvo ningún caso saludable y aún detiene un engine muerto en unos cinco minutos.

### Lo que el watchdog no puede ver

Una ejecución que se cuelga tras un error de import del módulo de reward escribe casi ninguna línea de error. El test del manual se quedó arriba dos horas con 44 de ellas, y el watchdog no disparó. Para ese síntoma, busca `ModuleNotFoundError` sin una línea `rollout 0` después de ella.

### Práctica

- Arranca el watchdog en un segundo terminal para cada ejecución que dejes solo, y testéalo primero en un contenedor que imprima el error a propósito; el test del manual detuvo un engine muerto falso en 183 segundos.
- Dale a cada ejecución su propio nombre de contenedor y su propio archivo de log.
- Lee el exit code: 1 significa que el watchdog detuvo la ejecución, 2 significa que perdió contacto con el runtime de contenedores y la ejecución no tenía guarda.

## Preguntas de seguimiento

- **Nivel 2:** ¿Por qué el trainer no falla cuando el engine se fue? Esperado: el cliente de rollout trata el 503 como un error transitorio y reintenta cada solicitud; nada en el bucle limita los reintentos ni el tiempo ocioso.
- **Nivel 2:** ¿Dónde buscas la razón por la que murió el engine? Esperado: en las líneas del engine por encima del primer 503 en el mismo log; en el caso del manual una aserción de backend de atención para una GPU fuera de su rango soportado.
- **Nivel 3:** ¿Por qué el manual subió el watchdog de seis verificaciones a diez? Esperado: un replay sobre una ejecución saludable mostró ráfagas 45 segundos separadas que seis verificaciones confundieron con una muerte; diez verificaciones nunca dispararon en una ejecución saludable y aún atraparon un engine muerto en unos cinco minutos.
- **Nivel 3:** ¿Qué se pierde el watchdog, y qué le añades? Esperado: una ejecución que se cuelga con pocos errores, como un fallo de import de reward; añade una verificación de que la primera línea de paso aparezca dentro de un límite de tiempo.

## Respuestas incorrectas

- "Mata el run en cuanto aparezca un 503." Un engine ocupado con cientos de solicitudes abiertas escribe ráfagas de estos errores y se recupera; la ejecución ocupada del manual terminó todos sus pasos.
- "Sube el límite de reintentos del cliente para que el run sobreviva." Los reintentos son por lo que la ejecución muerta vivió una hora; el engine no volverá solo, y la GPU se queda ociosa.
- "El trainer crash-eó; mira las líneas del trainer." El trainer estaba vivo y registrando errores; la causa está en las líneas de arranque del engine por encima del primer error.

## Enseñado en

La [sección 1.2 de Miles 101](../../../manuals/miles-101/sections/1-2-add-a-watchdog.md) replaya la regla del watchdog sobre tiempos de error reales, y la [sección 7.1](../../../manuals/miles-101/sections/7-1-troubleshoot-by-symptom.md) lista el síntoma junto al cuelgue tras un error de import de reward.