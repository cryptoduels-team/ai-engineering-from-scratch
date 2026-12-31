---
id: dead-engine-and-watchdog
title: A dead rollout engine and a watchdog that kills
card: scenarios
kind: incident
level: 3
roles: [inference-engineer, ai-evaluation-reliability-engineer, agentic-ai-engineer]
rounds: [debugging, design-review]
tags: [rl, rollout-engine, watchdog, http-503, alerting, miles]
minutes: 25
lessons: [phases/17-infrastructure-and-production/23-sre-for-ai]
manuals: [miles-101#s-add-a-watchdog, miles-101#s-survive-failures, miles-101#s-troubleshoot-by-symptom, miles-101#s-which-router-to-use]
practice: []
cheatsheet: []
related: []
updated: 2026-11-03
system:
  version: Miles main 08752a12 with its own SGLang 0.5.22 build
  model: Qwen/Qwen3-0.6B
  hardware: un GB10 con 128 GB de memoria unificada
source:
  - manuals/miles-101/capture/gpu/out-gb10/engine-died-503.log
  - manuals/miles-101/capture/gpu/out-gb10/engine-died-count.txt
  - manuals/miles-101/capture/gpu/out-gb10/503-bursts.txt
  - manuals/miles-101/capture/gpu/out-gb10/watchdog-test.txt
  - manuals/miles-101/capture/gpu/watchdog.sh
  - manuals/miles-101/sections/1-2-add-a-watchdog.md
---

## Situación

Un equipo ejecuta GRPO en una GB10 y deja una ejecución sola por una hora. Cuando regresan, la GPU está idle, el contenedor sigue corriendo, y el log creció hasta 147 MB. Ningún fallo apareció en la salida de la ejecución. El rollout engine había sido iniciado con una configuración de attention que esta GPU no puede ejecutar, y se detuvo durante el arranque. El trainer no se detuvo: siguió enviando requests al engine muerto.

El equipo escribe un watchdog. Cada 30 segundos cuenta las líneas `503 Service Unavailable` de los últimos 60 segundos y, cuando encuentra más de 100 tales líneas en seis chequeos seguidos, detiene el contenedor. Al día siguiente el watchdog detiene una ejecución saludable que generaba 16 respuestas por prompt, en medio de sus pasos. El equipo ahora desconfía tanto de la ejecución como del watchdog.

## Evidencia

- [el fallo del engine y el primer y último error desde el lado del trainer](evidence/engine-died.txt)
- [cuántas líneas de error escribió la corrida](evidence/error-count.txt)
- [los minutos más quieto y más movido de la corrida muerta](evidence/errors-per-minute-dead.txt)
- [los primeros quince minutos de errores en una corrida que terminó cada paso](evidence/errors-per-minute-healthy.txt)
- [el watchdog contra dos contenedores que imprimen el error a propósito](evidence/watchdog-test.txt)
- [la regla del watchdog replays sobre los tiempos de error reales de la corrida saludable](evidence/replay.txt)

## Preguntas

1. El trainer nunca falló. ¿Qué componente devolvió el 503, y por qué el trainer lo trató como algo que reintentar?
2. Un conteo de errores solo no puede separar la ejecución muerta de la saludable. ¿Qué propiedad sí puede, y cómo la escribes como regla?
3. Replsea la regla de seis chequeos en la ejecución saludable. ¿Por qué disparó, y en cuántos de los 30 offsets de inicio?
4. Elige el número de chequeos. ¿Qué cuesta cada chequeo extra cuando el engine sí está muerto?
5. El script sale con 0, 1 o 2. ¿Qué debería hacer una cola de corridas con cada code?
6. En un cluster de muchas GPUs no correrías este script. ¿Qué lo reemplaza, y qué no cubría la tolerancia a fallos de la versión que ejecutamos?

## Recorrido

Lee el primer listado desde arriba. El engine habilitó inference determinista para el objetivo on-policy, luego un assertion lo detuvo: el backend FlashAttention v3 necesita un SM entre 80 y 90, y la GB10 está fuera de ese rango. El padre recibió un SIGQUIT del hijo. Desde ese momento el rollout executor del trainer registró `503 Service Unavailable` desde el router en `172.17.0.3:20035`. El router es el servicio pequeño que reenvía cada solicitud de rollout a un engine, y 503 es lo que devuelve cuando ningún engine puede tomar la solicitud. El client reintenta un 503, porque un engine ocupado también lo devuelve. Las últimas dos líneas están 63 minutos separadas, de 21:03 a 22:06, y el segundo listado cuenta 200,533 tales líneas en ese log.

El tercer y cuarto listado comparan las dos ejecuciones minuto a minuto. La ejecución muerta nunca se puso quieta. Sus dos minutos parciales contuvieron 1,838 y 2,281 errores, y cada minuto completo contuvo al menos 2,669, hasta 3,719. La ejecución saludable de 16 respuestas registró 22,357 errores en total, pero en ráfagas: 286 y 271 en los dos primeros minutos, nada por diez minutos, luego 686 y 882, luego 18. Un minuto llegó a 2,209. El client reintentó cada solicitud y la ejecución terminó todos sus pasos. Un conteo solo no puede distinguir estas dos ejecuciones. El tiempo sí puede. Un engine muerto produce errores en cada ventana, un engine ocupado los produce en ráfagas con huecos.

El watchdog convierte eso en una regla: cada 30 s, cuenta los errores de los últimos 60 s, y detén solo cuando el conteo se haya mantenido arriba de 100 por un número fijado de chequeos seguidos. El quinto listado lo prueba en dos contenedores sin GPU. Un contenedor que imprime diez líneas de error por segundo fue detenido después de 183 s con seis chequeos, y el script salió con 1. Un contenedor que imprime por 60 s y luego se queda quieto por dos minutos, tres veces, corrió hasta su final después de 541 s, y el script salió con 0.

El último listado muestra por qué seis chequeos seguía siendo errado. Replseado sobre los tiempos de error reales de la ejecución saludable, para cada uno de los 30 offsets de inicio posibles de los chequeos, seis chequeos detuvieron la ejecución en 17 de 30 casos. Dos ráfagas quedaron 45 s separadas, así que la ventana de 60 s contuvo errores por seis chequeos consecutivos. Ningún offset llegó a más de seis chequeos seguidos. Con ocho chequeos la regla detuvo la ejecución saludable en 0 de 30 casos, y con diez chequeos también 0 de 30. El costo es tiempo en un engine muerto: 153 a 182 s con seis chequeos, 273 a 302 s con diez.

## Resolución

El engine murió por un assertion de backend, y la ejecución no se enteró porque un 503 se ve como un engine ocupado para el client. El fix para la ejecución es leer las líneas del engine arriba del primer error y cambiar el backend de attention, como dice el mensaje del assertion.

El fix para el watchdog es el número de chequeos. Fíjalo en 10, porque una ejecución saludable no llegó a más de 6 chequeos seguidos y 8 o 10 la detuvieron en 0 de 30 replays, mientras que un engine muerto sigue siendo detenido en unos cinco minutos. Mantén el límite en 100 errores por ventana de 60 s y el chequeo cada 30 s. Prueba el script en los dos contenedores falsos antes de confiar en él, y mantén el replay contra un log saludable real, porque el contenedor falso de ráfagas tiene huecos quietos de dos minutos, más largos que los huecos reales de 45 s.

Dale significado a los exit codes. Exit 1 significa que el watchdog detuvo la ejecución, así que una cola salta a la siguiente corrida y guarda el log. Exit 0 significa que la ejecución terminó por sí sola. Exit 2 significa que el watchdog perdió su vista de los contenedores, así que la ejecución no tiene guardián y una persona debe mirar.

## Desvíos

- "Alerta cuando el conteo de líneas 503 en un minuto es alto." Una ejecución saludable registró 2,209 en un minuto y terminó cada paso. El conteo dispara en ráfagas, el tiempo entre ráfagas es la señal.
- "Seis chequeos seguidos es suficiente, el test pasó." El contenedor de prueba hizo una pausa de dos minutos entre ráfagas. La ejecución real tenía ráfagas 45 s separadas, y el replay sobre sus tiempos reales disparó en 17 de 30 casos.
- "Sube el límite hasta que la corrida saludable pase." El minuto saludable más grande contuvo 2,209 errores y el minuto completo más quieto de la ejecución muerta 2,669. Un límite entre ellos solo ajusta esta pareja de corridas, y un engine muerto más lento o una ejecución saludable más movida lo rompe. La regla del tiempo no depende de la rate.
- "Enciende la tolerancia a fallos en vez de un script." En una GPU un engine muerto significa una ejecución muerta. En la versión que ejecutamos, la tolerancia a fallos de rollout no funcionaba con una flota de eval dedicada ni con el layout colocated fully async, y sin ella el trainer sigue enviando requests a un engine muerto y nunca falla.
- "Deja que el watchdog reinicie el engine." El script solo detiene la ejecución. La causa está en las líneas del engine arriba del primer error, y un reinicio con la misma configuración falla igual.

## Generaliza

Un componente que reintenta para siempre convierte una dependencia muerta en un hang silencioso, y la única señal honesta es el tiempo, no el conteo. Construye la alarma desde la duración de la condición de error, replsea la regla sobre los registros de corridas saludables reales antes de confiar en ella, y dale a la alarma un exit code sobre el que una cola pueda actuar. Luego lee el primer error, no el último, porque la causa está arriba del ruido.

## Enseñado en

El manual de Miles construye y prueba el watchdog en [la página del watchdog](../../../manuals/miles-101/sections/1-2-add-a-watchdog.md), cubre checkpoints y tolerancia a fallos en [la página de failures](../../../manuals/miles-101/sections/6-3-survive-failures.md), lista las causas del engine en [la página de troubleshooting](../../../manuals/miles-101/sections/7-1-troubleshoot-by-symptom.md) y explica el 503 en [la página del router](../../../manuals/miles-101/sections/8-6-which-router-to-use.md), y [la lección de SRE for AI](../../../phases/17-infrastructure-and-production/23-sre-for-ai/docs/en.md) enmarca el diseño de la alarma.