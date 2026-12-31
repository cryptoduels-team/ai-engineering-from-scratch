---
id: resume-that-started-fresh
title: A resumed run that started from step 0 in silence
card: scenarios
kind: incident
level: 2
roles: [inference-engineer, ai-evaluation-reliability-engineer]
rounds: [debugging, design-review]
tags: [rl, checkpoints, resume, runbook, miles]
minutes: 20
lessons: []
manuals: [miles-101#s-survive-failures]
practice: []
cheatsheet: []
related: [scenarios/dead-engine-and-watchdog]
updated: 2026-11-03
system:
  version: Miles main 08752a12 with its own SGLang 0.5.22 build
  model: Qwen/Qwen3-0.6B
  hardware: un GB10 con 128 GB de memoria unificada
source:
  - manuals/miles-101/capture/gpu/out-gb10/resume-check.txt
  - manuals/miles-101/capture/gpu/out-gb10/live-check-summary.txt
  - manuals/miles-101/sections/6-3-survive-failures.md
---

## Situación

Una ejecución GRPO larga guarda un checkpoint cada 20 pasos en una carpeta del host que está montada dentro del container. Una noche la ejecución muere. El ingeniero on-call arranca el mismo comando de nuevo de inmediato. Por seguridad, apunta `--load` a la carpeta `iter_` más nueva dentro de la carpeta de checkpoints, y mantiene el mismo redirect `> runs/plain.log`, porque el dashboard lee ese archivo.

En la mañana la curva de reward de la nueva corrida comienza donde comenzó la primera ejecución hace días. La primera línea de paso en el nuevo log lee `step 0`. El equipo se divide: un lado dice que los checkpoints están corruptos, el otro dice que la característica de resume no funciona en este trainer. Nadie puede decir por qué murió la primera ejecución, porque el log viejo se fue.

## Evidencia

- [las dos corridas del chequeo de restart](evidence/check-setup.txt)
- [la primera corrida: su línea de save, y su silencio sobre la carpeta vacía](evidence/first-run-saved.txt)
- [la segunda corrida: lo que imprime un resume real](evidence/resume-lines.txt)
- [lo que contiene la carpeta de checkpoints después de ambas corridas](evidence/folder.txt)
- [la regla del manual para la flag de load y el archivo de log](evidence/load-rule.txt)
- [las líneas que una corrida reanudada debe mostrar, y el test antes de una corrida larga](evidence/resume-checklist.txt)
- [los archivos que escribió el converter de checkpoints](evidence/converter.txt)

## Preguntas

1. El nuevo log empieza en `step 0`. ¿Qué líneas deben aparecer arriba de él cuando un resume funciona, y qué prueba su ausencia?
2. ¿Qué tan ruidosamente se queja Miles cuando la carpeta desde la que carga no contiene checkpoint? ¿Qué significa eso para el runbook?
3. La opción nombró la carpeta `iter_` más nueva. ¿Por qué ese es el path equivocado, y qué archivo lee Miles para encontrar el último paso?
4. El restart también destruyó algo que el equipo ahora extraña. ¿Qué, y cómo restart para que sobreviva?
5. Escribe el test que toda corrida larga pasa antes de arrancar, con los números de paso que esperas ver.
6. El equipo quiere servir el modelo desde un paso guardado. ¿Qué herramienta hace eso, y qué necesita además del checkpoint?

## Recorrido

1. **Lee la forma del chequeo.** El manual corrió dos ejecuciones cortas con las mismas flags: `--save /ckpt/run-a --save-interval 20 --load /ckpt/run-a`. La primera corrió 2 pasos en una carpeta vacía. La segunda corrió 4 pasos en la carpeta que la primera dejó. Este es el test más pequeño de un resume, y es lo que el equipo debió haber corrido antes de la ejecución larga.
2. **Lee la primera ejecución.** Escribió `[FSDP] Saved checkpoint to /ckpt/run-a/iter_0000002`, porque Miles siempre guarda después del último paso. El conteo de líneas que mencionan un tracker faltante o una carpeta faltante es 0. La carpeta de load estaba vacía y Miles no dijo nada sobre ella. Ese silencio es todo el incidente: una ejecución que no encuentra nada para cargar se ve exactamente igual que una ejecución a la que nunca se le pidió cargar.
3. **Lee la segunda ejecución.** Imprimió tres líneas `Loaded`, para el modelo, el optimizer y el LR scheduler, cada una con la carpeta del paso. Su primera línea de paso es `step 2`, no `step 0`, y guardó `iter_0000004` al final. Esas tres líneas y ese número de paso inicial son la prueba de un resume. El log del equipo no tiene ninguna de ellas, así que la nueva corrida arrancó fresh.
4. **Lee la carpeta.** Contiene `iter_0000002`, `iter_0000004`, una carpeta `rollout` y un archivo, `latest_checkpointed_iteration.txt`. Ese archivo es el tracker. Se sienta en la carpeta padre, no dentro de una carpeta `iter_`.
5. **Aplica la regla para la opción.** `--load` nombra la carpeta padre, nunca una carpeta `iter_` dentro de ella, porque Miles lee el archivo tracker ahí para encontrar el último paso guardado. El ingeniero apuntó la opción a una carpeta sin tracker, así que Miles no tenía paso que reanudar, que es el mismo caso que una carpeta vacía, y el test del manual muestra que este caso no imprime nada.
6. **Aplica la regla para el log.** El manual pide un archivo de log nuevo en un restart, como `> runs/plain-resume.log`, porque el redirect vacía el log viejo y el log viejo es donde está la causa del fallo. El equipo perdió la causa del crash de la noche con la misma pulsación de tecla que perdió el resume.
7. **Lee la salida del converter.** El trainer FSDP escribe checkpoints distribuidos que otras herramientas no pueden cargar. El converter convirtió el checkpoint del paso 2 en una carpeta de modelo con los pesos, la configuración y los archivos del tokenizador, dada la carpeta del modelo base para la configuración y el tokenizador.

## Resolución

Los checkpoints estaban bien. El resume no pasó porque `--load` nombró una carpeta `iter_`, que no contiene archivo tracker, y Miles arranca fresh sin mensaje cuando no encuentra paso que cargar. Apunta `--load` a la carpeta padre, `/ckpt/run-a`, arranca de nuevo con un archivo de log nuevo, y lee las tres líneas `Loaded` y el número de paso inicial antes de alejarte. La ejecución entonces continúa desde el último paso guardado, como hizo la ejecución de check desde `step 2`.

Haz del chequeo parte del runbook. Antes de una ejecución larga, corre el comando con `MILES_NUM_ROLLOUT=2`, luego de nuevo con `MILES_NUM_ROLLOUT=4`, y requiere `step 2` como la primera línea de paso de la segunda ejecución. Escoge `--save-interval` desde el tiempo de paso, para que un crash cueste menos de lo que aceptas: con un paso de cinco minutos, un intervalo de 12 pierde como máximo una hora. Para servir un paso guardado, corre el converter dentro del container con la carpeta del paso, una carpeta de salida y la carpeta del modelo base.

## Desvíos

- "Los checkpoints están corruptos." La carpeta contiene las carpetas de paso y el archivo tracker, y la segunda ejecución del manual cargó el modelo, el optimizer y el LR scheduler desde el mismo tipo de carpeta. Nada en el nuevo log dice que un load falló, porque ningún load fue intentado.
- "La feature de resume no funciona en el trainer FSDP." La ejecución de check reanudó en `step 2` en el trainer FSDP y guardó `iter_0000004`. La característica necesita la carpeta padre, y recibió una carpeta de paso.
- "Apunta la flag a la carpeta de paso para asegurarte de que carga el paso correcto." El archivo tracker en la carpeta padre nombra el último paso. Una carpeta de paso no tiene tracker, así que la opción no carga nada.
- "Mantén el mismo archivo de log para que el dashboard no se rompa." El redirect vacía el log viejo y destruye el único registro del crash. Usa un archivo nuevo para cada restart y apunta el dashboard a una carpeta.

## Generaliza

Una característica que falla en silencio debe ser verificada por su señal positiva, nunca por la ausencia de un error. Para cada resume, cada load de caché y cada restore de estado, conoce las líneas de log que prueban que pasó y el primer valor que debe diferir de un cold start, y prueba el path completo de restart en una ejecución corta antes de confiar en él. Nunca dejes que un restart sobrescriba la evidencia del fallo que lo causó.

## Enseñado en

El manual de Miles da las flags de checkpoint, las líneas de resume, el test de dos pasos y el converter en [la página de failures](../../../manuals/miles-101/sections/6-3-survive-failures.md).