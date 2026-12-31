---
id: rl-experiment-hygiene
title: An RL speedup that was not an effect
card: scenarios
kind: incident
level: 3
roles: [ai-evaluation-reliability-engineer, inference-engineer]
rounds: [design-review, ml-depth, behavioral]
tags: [rl, experiment-design, seeds, heat-pauses, logprob-gap, miles]
minutes: 25
lessons: []
manuals: [miles-101#s-keep-runs-comparable, miles-101#s-repeat-a-run, miles-101#s-choose-what-to-offload, miles-101#s-use-deterministic-inference, miles-101#s-ref-lab-notes]
practice: []
cheatsheet: []
related: [scenarios/thermal-throttle-voided-ab-test, scenarios/ray-oom-unified-memory]
updated: 2026-11-03
system:
  version: Miles main 08752a12 with its own SGLang 0.5.22 build
  model: Qwen/Qwen3-0.6B
  hardware: un GB10 con 128 GB de memoria unificada, con un guardia térmico que pausa la corrida a 84 C
source:
  - manuals/miles-101/capture/gpu/out-gb10/unpaused-timing.txt
  - manuals/miles-101/sections/2-2-choose-what-to-offload.md
  - manuals/miles-101/sections/5-3-repeat-a-run.md
  - manuals/miles-101/capture/gpu/out-gb10/engine-settings.txt
  - manuals/miles-101/capture/gpu/out-gb10/image-identity.txt
  - manuals/miles-101/capture/gpu/out-l4/logprob-gap-by-dtype.txt
---

## Situación

Un compañero publica un resultado en el canal del equipo: mantener el rollout engine loaded entre fases hace que el rollout sea 12 percent más rápido. El post muestra dos ejecuciones en la GB10, una referencia con un rollout mediano de 59.1 s y la nueva setting en 52.0 s, y propone hacer de la nueva setting el valor predeterminado. El mismo post reporta un reward gain de 0.01 de un segundo cambio, en una semilla, con una curva de loss que "looks better".

Un reviewer pide el manifest de las ejecuciones. Las dos ejecuciones fueron cuatro días apartadas. La fracción de memoria para el engine tampoco era la misma en la segunda ejecución. Las medianas cubren pasos diferentes, porque el heat guard puso el container en hold cada vez que la GPU alcanzó 84 C, 1,005 veces esa semana. Un tercer compañero, que quiere que las probabilidades de log del trainer y del engine concuerden más cercanamente, ha cambiado el engine a FP16 y ha dejado el trainer en BF16.

## Evidencia

- [el tiempo de rollout por paso de cada corrida, sobre todos los pasos y sobre pasos limpios](evidence/all-steps-against-clean-steps.txt)
- [la pareja del mismo día que cambió solo el offload del engine](evidence/same-day-pair.txt)
- [tres semillas de la misma corrida de 48 pasos](evidence/three-seeds.txt)
- [las settings de engine de cinco corridas, leídas de sus logs](evidence/what-each-run-changed.txt)
- [el digest de la imagen, el commit y la versión del engine que cada corrida usó](evidence/what-we-ran.txt)
- [el gap de probabilidad de log entre el engine y un forward pass del trainer, por dtype](evidence/dtype-on-one-side.txt)

## Preguntas

1. Dos ejecuciones, dos medianas, 12 percent. Lista todo lo que difería entre las ejecuciones antes de creer el número.
2. La pareja del mismo día muestra 60.7 s contra 56.7 s sobre pasos limpios diferentes. ¿Por qué ni eso es suficiente, y qué comparación sí lo es?
3. Tres semillas del baseline terminaron en 0.758, 0.736 y 0.766. ¿Qué significa un gain de 0.01 en una semilla, y qué lo haría reportable?
4. El heat guard pausó el container 1,005 veces. ¿Cómo entra una pausa en una mediana, y qué pasos puedes timer?
5. Predice desde la tabla de dtype lo que FP16 en el engine solo hace al gap.
6. Escribe el manifest que cada ejecución registra antes de arrancar, y la regla para reportar un cambio.

## Recorrido

Empieza con la tabla de timing. Cada fila tiene dos medianas, una sobre todos los pasos y otra sobre los pasos cuyo rollout no overlapó ninguna heat pause. Para la referencia, `e6a-base`, son 83.9 s y 59.1 s, de 6 pasos limpios de 12. Para las dos ejecuciones de la pareja de offload a una fracción de 0.25 son 102.0 contra 60.7 s y 102.2 contra 56.7 s, de 4 y 3 pasos limpios. La ejecución de 48 pasos de antes de que existiera el heat guard, `plain-48`, tiene 47.5 s en ambas columnas, porque ninguna pausa pudo tocarla. Una ejecución de 16 respuestas no tiene paso limpio en absoluto. Así que una mediana sobre todos los pasos es una mediana sobre pausas, y el conteo de pausas difiere entre cualquier pareja de corridas.

La pareja del mismo día es la versión honesta del claim. Solo `--no-offload-rollout` difería, la fracción fue 0.25 en ambas corridas, y las medianas limpias fueron 60.7 s contra 56.7 s. Ni eso es una pareja justa, porque las dos medianas vienen de pasos diferentes. El tiempo de rollout sigue la longitud de la respuesta, y las respuestas se ponen más cortas a medida que el modelo aprende, de unos 800 tokens en pasos tempranos a unos 690 después. En los tres pasos que fueron limpios en ambas corridas mantener el engine loaded ahorró 69.4 contra 68.0 s, 58.5 contra 56.7 s y 55.8 contra 55.2 s. Eso es 0.6 a 1.8 s de un rollout de unos por minuto, 1 a 3 percent, en una semilla. El 12 percent original vino de una pareja que cambió la fracción además y comparó pasos diferentes.

Las tres semillas dan el piso de ruido. Las semillas 1234, 2 y 3 de la misma receta de 48 pasos alcanzaron rewards finales de 0.758, 0.736 y 0.766 sobre los últimos 8 pasos, con longitudes de respuesta de 447, 480 y 456 tokens. Las tres aprendieron, y el reward final aún se esparció por 0.03 sin nada cambiado. Una semilla no puede ver un gain de 0.01 dentro de ese esparcimiento. Un cambio de 0.05 en dos semillas vale una tercera corrida.

La tabla de settings de engine es lo que un manifest luce después del hecho. Fue leída de la línea de argumentos del servidor de cada log de corrida, y muestra qué corridas difieren en una columna solo: las ejecuciones deterministas difieren del base en la opción, el sampler y a veces el backend, y la ejecución de top-p difiere solo en las dos flags del sampler. El listado de identidad es la otra mitad, tomada antes de las ejecuciones: el digest de la imagen, el commit dentro de la imagen y la versión del build del engine. Sin esas tres líneas, una ejecución de la semana pasada no puede compararse con una de hoy, porque el tag `latest` se mueve.

La tabla de dtype responde al tercer compañero antes de la ejecución. Con BF16 en ambos lados el gap mediano por token fue 0.0073. Con FP16 en el engine solo fue 0.0085, y con FP16 en el trainer solo 0.0079. Ninguno ayudó. Con FP16 en ambos lados la mediana cayó a 0.00094, unas 7.8 veces más bajo. El engine BF16 se quedó cerca de 0.0076 incluso contra un trainer FP32, así que el redondeo del engine fijó ese piso. Un cambio de dtype paga solo cuando ambos lados lo hacen.

## Resolución

El 12 percent se retira. La sentencia defendible es que mantener el engine loaded ahorró 0.6 a 1.8 s de un rollout de unos por minuto en los pasos que fueron limpios en ambas corridas de una pareja del mismo día, en una semilla, que está dentro del ruido paso-a-paso de esta máquina bajo heat pauses. El offload default se queda. El reward gain de 0.01 no es reportable hasta que aparece en dos semillas y cae fuera del esparcimiento de 0.736 a 0.766 de las semillas de la referencia.

Antes de arrancar, cada ejecución ahora registra el digest de la imagen, el commit, la versión del engine, el comando completo, las semillas y los nombres de sus archivos de log. Durante la ejecución el trainer, el engine y el heat guard escriben cada uno su propio log, y al final la ejecución escribe una línea de exit code. Un cambio recibe una ejecución contra una referencia del mismo día con una setting diferente, dos semillas, y una comparación sobre los mismos números de paso, solo de pasos limpios. El dtype del engine y del trainer se mueven juntos o en absoluto, y la inference determinista se mantiene para repetir un experimento, porque hizo que el engine repitiera su paso 0 exactamente y dejó el gap en 0.01518 contra 0.01526 mientras costó 40 a 45 percent más tiempo de rollout.

## Desvíos

- "Ambas corridas tuvieron pausas, así que las medianas sobre todos los pasos son justas." Las pausas no son iguales. Las dos ejecuciones de la pareja tuvieron 4 y 3 pasos limpios, y sus medianas all-step de 102.0 y 102.2 s se sientan cuarenta segundos arriba de sus medianas limpias.
- "La corrida de antes del heat guard es el baseline limpio." Sus 47.5 s cubren 48 pasos, con las respuestas cortas tardías dentro. Sobre los mismos 6 números de paso que la ejecución posterior tomó 60.9 s. Compara números de paso, no corridas enteras.
- "Un gain de 0.01 es pequeño pero la curva luce mejor." Tres semillas de la misma receta se esparcieron por 0.03 al final. Una semilla no puede ver 0.01.
- "Cambia el engine a FP16 para bajar el gap." En un lado solo el gap fue 0.0085 y 0.0079, no mejor que 0.0073 con BF16 en ambos. Ambos lados o ninguno.
- "Enciende la inference determinista para que las corridas sean comparables." Hace que el engine se repita a sí mismo y cuesta 40 a 45 percent del tiempo de rollout. El gap se quedó entre 0.01515 y 0.01526, y el trainer aún derivó desde el paso 1.

## Generaliza

Una diferencia medida es un claim sobre todo lo que difería entre dos ejecuciones, así que escribe lo que difería antes de escribir el número. Mantén la máquina, el código y la identidad de los datos fijos, cambia una sola cosa, paga por una segunda semilla, y compara similar con similar hasta el paso. Un resultado que sobrevive a eso es pequeño, y es tuyo.

## Enseñado en

El manual de Miles da el manifest en [la página de corridas comparables](../../../manuals/miles-101/sections/7-2-keep-runs-comparable.md), las semillas y los pasos limpios en [la página de repeat](../../../manuals/miles-101/sections/5-3-repeat-a-run.md), la pareja del mismo día en [la página de offload](../../../manuals/miles-101/sections/2-2-choose-what-to-offload.md), las corridas deterministas en [la página de engine repeatable](../../../manuals/miles-101/sections/4-5-use-deterministic-inference.md) y la regla de paso limpio en [las lab notes](../../../manuals/miles-101/sections/r-3-lab-notes.md).