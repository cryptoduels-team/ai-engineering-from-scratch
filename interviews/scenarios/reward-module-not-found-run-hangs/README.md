---
id: reward-module-not-found-run-hangs
title: A reward import error and a run that never stopped
card: scenarios
kind: incident
level: 2
roles: [inference-engineer, ai-evaluation-reliability-engineer]
rounds: [debugging]
tags: [rl, custom-reward, pythonpath, watchdog, run-queue, miles]
minutes: 20
lessons: []
manuals: [miles-101#s-write-a-custom-reward, miles-101#s-troubleshoot-by-symptom, miles-101#s-add-a-watchdog, miles-101#s-read-your-first-ten-steps]
practice: []
cheatsheet: []
related: [scenarios/dead-engine-and-watchdog]
updated: 2026-11-03
system:
  version: Miles main 08752a12 with its own SGLang 0.5.22 build
  model: Qwen/Qwen3-0.6B
  hardware: un GB10 con 128 GB de memoria unificada
source:
  - manuals/miles-101/capture/gpu/out-gb10/custom-rm-noenv-hang.txt
  - manuals/miles-101/capture/gpu/watchdog.sh
  - manuals/miles-101/sections/3-5-write-a-custom-reward.md
  - manuals/miles-101/sections/7-1-troubleshoot-by-symptom.md
  - manuals/miles-101/sections/1-2-add-a-watchdog.md
---

## Situación

Un equipo agrega su propia reward function a una ejecución GRPO. La función vive en un archivo en la carpeta del laboratorio en el host, y la ejecución la nombra con `--custom-rm-path my_rewards.custom_rm`. Una cola de ejecuciones arranca el job de noche. En la mañana la cola muestra que el job alcanzó su límite de tiempo y volvió con código 124, y que completó cero pasos. El container había estado arriba unas dos horas.

El host también corre el watchdog de un incidente anterior, el script que detiene una ejecución cuyo rollout engine murió. No disparó. Un compañero lee eso como prueba de que el engine estaba sano, culpa a una GPU lenta, y propone duplicar el límite de tiempo y arrancar el job de nuevo.

## Evidencia

- [lo que la cola de ejecuciones registró para esta corrida](evidence/queue-record.txt)
- [la primera y la última línea con timestamp, y el tamaño del log](evidence/log-span-and-size.txt)
- [cada minuto del log que contenía una línea 503](evidence/errors-by-minute.txt)
- [la excepción del rollout executor](evidence/the-exception.txt)
- [el summary que el capture kit escribió para esta corrida](evidence/kit-summary.txt)
- [la regla de conteo del watchdog](evidence/watchdog-rule.txt)

## Preguntas

1. El exit code es 124 y el conteo de pasos es cero. ¿Qué te dice esa pareja antes de abrir el log?
2. El log contiene 183,248 líneas. ¿Es un hang, un crash, o algo más? ¿Dónde lees primero en el log?
3. Cuenta las líneas 503 por minuto y aplica la regla del watchdog a mano. ¿El watchdog estuvo mal en no detener esta corrida?
4. Lee la excepción. ¿Qué proceso la levantó, y por qué una variable de entorno faltante llega a ese proceso?
5. Miles siguió corriendo después del error. ¿Qué segundo guard habría capturado esta corrida, y qué vigila?
6. ¿Qué corres antes del próximo intento, y qué línea del registro prueba que el fix funcionó?

## Recorrido

1. **Lee el registro de la cola.** La cola arrancó el job a las 00:19:01 y registró RC 124 a las 02:17:10 con `steps=0`. El código 124 es lo que la cola escribe cuando su propio límite de tiempo detiene un job. Así que la ejecución no terminó por sí sola, y no completó un paso en dos horas. Más tiempo no habría cambiado el conteo.
2. **Lee el span y el tamaño.** La primera línea con timestamp está a las 00:19:02 y la última a las 02:17:06, y el archivo contiene 183,248 líneas. Una ejecución que escribe un registro de ese tamaño por dos horas no está dormida. Está ocupada con algo que no es entrenamiento. La razón está cerca del inicio, no al final.
3. **Corre la aritmética del watchdog tú mismo.** El log contiene 44 líneas de `503 Service Unavailable`, 40 de ellas en el minuto de 00:24 y 4 en el minuto de 00:25. El watchdog lee los últimos 60 s cada 30 s y agrega un strike solo si el conteo está arriba de 100. Necesita 10 strikes en fila. Esta corrida nunca le dio uno. El watchdog fue correcto. El rollout engine no murió, y una ráfaga corta como esta puede venir de un engine sano.
4. **Lee la excepción.** A las 00:21:09 el rollout executor registró que un rollout task levantó `ModuleNotFoundError: No module named 'my_rewards'`. El scoring de respuestas corre en los workers de Ray, y ahí fue donde falló el import. Después de esta línea nunca aparece una línea `rollout 0`, porque ninguna respuesta puede ser scoreada. La ráfaga de 503 tres minutos después es ruido al lado de esta línea.
5. **Encuentra lo que la ejecución no pasó.** El summary del kit lo dice: la ejecución pasó `--custom-rm-path my_rewards.custom_rm` y no `-e PYTHONPATH=/root/lab`. El container ve la carpeta del laboratorio como `/root/lab`, pero Python no busca esa carpeta a menos que la variable la nombre. El launcher pasa la variable a los workers de Ray, así que la única setting arregla el import en el proceso que la necesita.
6. **Ve por qué nada detuvo la ejecución.** El manual registra el mismo test: después de este error el job se quedó arriba dos horas sin paso de rollout, y el watchdog no lo detuvo porque el engine escribió solo 44 líneas de error. El watchdog vigila una forma de fallo, un engine muerto. Una ejecución que no puede puntuar sus respuestas tiene una forma diferente, casi ningún error y ningún progreso.

## Resolución

La ejecución falló en su primer rollout porque el módulo de reward no estaba en el Python path de los workers de Ray. Detén el container, agrega `-e PYTHONPATH=/root/lab` junto a `MILES_EXTRA_ARGS`, y arranca de nuevo. Antes de eso, prueba el import en el container con el comando de una línea del manual, que puntúa una respuesta y debería imprimir `1.0`, y corre la función sobre diez respuestas que hayas scoreado a mano, incluida una respuesta vacía y una respuesta cortada en el límite de longitud.

La línea que prueba el fix es la primera línea `rollout 0`, que muestra un `rollout/raw_reward` que tu función computó. Luego dale a la cola dos reglas. Trata una salida por límite de tiempo con `steps=0` como un fallo, no como una ejecución lenta. Detén una ejecución que no muestre una línea `rollout 0` dentro de los diez minutos de su arranque, que es la señal del manual de que el engine o el trainer no arrancó.

## Desvíos

- "El watchdog se perdió un engine muerto, así que baja su límite." La ejecución escribió 44 líneas de error en dos horas, todas dentro de dos minutos. Una ejecución sana con 16 respuestas por prompt escribió 2,209 en un minuto. Un límite lo bastante bajo para capturar 44 dispara en cada ráfaga sana, y aún así se pierde esta corrida, que se puso quieta por el resto de las dos horas.
- "Duplica el límite de tiempo y arráncala de nuevo." El log creció a 183,248 líneas sin un paso terminado. Más tiempo compra más líneas y el mismo conteo.
- "Reconstruye la imagen con el archivo de reward dentro." Eso funciona hasta el próximo cambio al reward. El launcher ya pasa `PYTHONPATH` a los workers de Ray, así que una variable en el comando de la ejecución es el fix.
- "Escribe el reward como una función simple para que el import sea más simple." El import falló en el nombre del módulo, antes de que corriera cualquier función. Una función simple falla después y de manera diferente, porque Miles espera el resultado.

## Generaliza

Un job que no puede arrancar su trabajo y no se detiene es el fallo más caro, porque gasta todo su límite de tiempo y no da señal. Cada guard vigila una forma de fallo. El guard de engine muerto cuenta errores, y un error de import produce casi ninguno. Agrega un guard para el progreso, como un primer paso antes de una deadline, lee el exit code de la cola como dato, y lee un log desde su inicio, donde se sienta la primera excepción.

## Enseñado en

El manual de Miles da las dos settings para un reward custom y registra este hang en [la página de custom reward](../../../manuals/miles-101/sections/3-5-write-a-custom-reward.md), lista el síntoma en [la página de troubleshooting](../../../manuals/miles-101/sections/7-1-troubleshoot-by-symptom.md), construye la regla de conteo de errores en [la página del watchdog](../../../manuals/miles-101/sections/1-2-add-a-watchdog.md), y nombra la regla de los diez minutos para un primer paso faltante en [la página de los primeros diez pasos](../../../manuals/miles-101/sections/1-3-read-your-first-ten-steps.md).