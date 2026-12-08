---
id: tracker-without-a-group
title: A tracker flag that stopped the run at start
card: scenarios
kind: incident
level: 1
roles: [inference-engineer, ai-evaluation-reliability-engineer, applied-ai-engineer]
rounds: [screen, debugging]
tags: [rl, tracking, dashboard, secrets, miles]
minutes: 15
lessons: []
manuals: [miles-101#s-read-the-run]
practice: []
cheatsheet: []
related: []
updated: 2026-11-03
system:
  version: Miles main 08752a12 with its own SGLang 0.5.22 build
  model: Qwen/Qwen3-0.6B
  hardware: one GB10 with 128 GB of unified memory
source:
  - manuals/miles-101/capture/gpu/out-gb10/tracker-eval-checks.txt
  - manuals/miles-101/sections/5-1-read-the-run.md
---

## Situación

Un equipo ha leído sus primeras corridas del log con `grep`. Para el primer run largo quieren un dashboard, así que agregan `--use-wandb --wandb-mode offline --wandb-project miles-lab` a los argumentos extra de la corrida. La corrida se para al arrancar con un `TypeError` sobre `NoneType` y `str`. Ninguna línea de paso fue escrita.

Un compañero culpa a la imagen y quiere remover el tracker para siempre. Otro quiere pegar la API key del equipo en los argumentos extra para forzar una corrida online, porque "el modo offline es lo que lo rompió".

## Evidencia

- [la corrida con el tracker encendido y sin nombre de grupo](evidence/the-crash.txt)
- [la misma corrida con un nombre de grupo](evidence/with-the-group.txt)
- [la misma corrida con el otro tracker](evidence/tensorboard.txt)
- [las flags de tracker que usa el manual, y la regla sobre el grupo](evidence/the-command-and-the-rule.txt)
- [dónde va la key para una corrida online](evidence/the-key-rule.txt)
- [las flags para el otro tracker](evidence/tensorboard-command.txt)

## Preguntas

1. ¿Qué tipo de bug produce este `TypeError`, y qué te dice sobre la GPU, el engine y la imagen?
2. ¿Qué flag faltó, y qué dos señales del log muestran que el tracker entonces funcionó?
3. El compañero quiere pegar la API key en los argumentos de la corrida. Nombra dos lugares donde esa key aparecería entonces.
4. ¿Qué tracker no necesita cuenta ni red, y qué necesita en vez de eso?
5. El equipo ahora tiene un dashboard. ¿Qué mantiene también, y por qué?

## Recorrido

1. **Lee el error.** `TypeError: unsupported operand type(s) for +: 'NoneType' and 'str'` es Python sumando un string a un valor que es `None`. Una setting que nadie dio está siendo junta a un nombre. Nada en esa línea concierne la GPU, el engine o los pesos. La corrida nunca alcanzó su primer paso, así que el setup del tracker es el único código que corrió.
2. **Lee la corrida que funcionó.** La misma receta con `--wandb-group plain` loggeó `step 0` y `step 1`. El log imprimió `W&B offline mode enabled. Data will be saved locally.`, y la carpeta del tracker contiene carpetas `offline-run-` junto a sus debug logs. El manual nombra la regla: mantén `--wandb-group`, porque sin él una corrida termina en el startup con exactamente este error.
3. **Lee el otro tracker.** La misma receta con `-e TENSORBOARD_DIR=/root/lab/runs/plain/tb` y `--use-tensorboard` loggeó `Saving tensorboard log to /root/lab/runs/plain/tb.` y escribió dos event files. Este tracker necesita una carpeta y una flag, y ni una cuenta ni una red, y lo lees en el host con `tensorboard --logdir`.
4. **Lee la regla de la key.** Para una corrida online, deja fuera `--wandb-mode offline`. Mantén la key fuera de la línea de comandos, porque los comandos van al shell history y a la lista de procesos, y el launcher imprime el comando completo en el log. Pon `WANDB_API_KEY=<your key>` en un archivo con modo 600 y pásalo con `--env-file`. Los argumentos extra son el único lugar donde la key nunca debe ir.

## Resolución

El crash vino de una flag faltante, `--wandb-group`. Agrega la flag, mantén el modo offline hasta que se quieran una cuenta y una red, y chequea las dos señales: la línea `W&B offline mode enabled` y la carpeta `offline-run-`. La corrida entonces alcanza `step 0` y `step 1` como hizo el chequeo. Para un equipo sin cuenta de tracker, usa TensorBoard con una carpeta y una flag, y abre la carpeta en el host.

Mantén el log en cualquier caso. El manual leyó cada número en él desde el log, y el log es donde se sienta la primera excepción de una corrida rota.

## Desvíos

- "La imagen está rota, suelta el tracker." La misma imagen corrió la misma receta hasta `step 1` con una flag más. El error nombra un valor faltante, no una librería faltante.
- "Pega la API key en los argumentos extra para forzar el modo online." El modo offline no era la causa, y el launcher imprime el comando completo en el log, así que la key se sentaría en el log, el shell history y la lista de procesos.
- "Un dashboard reemplaza el log." El dashboard muestra las métricas. El log sostiene las líneas de arranque, las líneas del engine y la primera excepción cuando una corrida se rompe.

## Generaliza

Un type error sobre un `None` en el startup es una setting faltante, y el chequeo más rápido es el comando documentado junto al tuyo. Los secrets van en un archivo que solo tú puedes leer y alcanzan al proceso a través del environment, nunca a través de argumentos que un launcher hace echo. Un dashboard agrega una vista, y el log se queda como el registro.

## Enseñado en

El manual de Miles da los comandos de tracker, la regla del grupo y la regla de la key en [la página de read the run](../../../manuals/miles-101/sections/5-1-read-the-run.md).