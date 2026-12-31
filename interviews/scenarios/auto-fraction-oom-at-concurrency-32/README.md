---
id: auto-fraction-oom-at-concurrency-32
title: A pool at 5 percent, and the server still died
card: scenarios
kind: incident
level: 1
roles: [applied-ai-engineer, inference-engineer, ai-developer-relations-engineer]
rounds: [screen, debugging]
tags: [mem-fraction-static, oom, kv-pool, unified-memory, mlx, startup]
minutes: 15
lessons: []
manuals: [sglang-101#s-mem-fraction-static-and-startup-sizing]
practice: []
cheatsheet: []
related: [scenarios/startup-oom-shared-gpu]
updated: 2026-11-03
system:
  version: SGLang 0.5.22 with the MLX backend
  model: mlx-community/Qwen3-0.6B-4bit
  hardware: una laptop con memoria unificada, compartida con los otros programas de una sesión de escritorio
source:
  - manuals/sglang-101/capture/out/oom-exploratory.log
  - manuals/sglang-101/capture/out/server-default.log
  - manuals/sglang-101/capture/out/bench-random-c32.txt
  - manuals/sglang-101/sections/3-2-mem-fraction-static-and-startup-sizing.md
---

## Situación

Un developer advocate prepara una demo de workshop en una laptop. El servidor ejecuta un modelo pequeño cuantizado en el backend MLX, iniciado con el path del modelo y nada sobre memoria. Las peticiones individuales funcionan, y unas pocas personas a la vez también. Para mostrar lo que la laptop puede hacer, el advocate ejecuta el cliente de benchmark con 32 peticiones en vuelo a la vez.

Todo el servidor muere. El log termina con un error de Metal, `Insufficient Memory`, y el árbol de procesos desaparece. Las líneas de decode justo antes del crash muestran 32 peticiones corriendo, con uso de tokens en 0.05. El advocate concluye que la laptop no puede servir a 32 usuarios y planea mostrar la demo a cuatro.

## Evidencia

- [la línea de pool del primer arranque](evidence/run-1-startup.txt)
- [las líneas de pool del segundo arranque, minutos después](evidence/run-2-startup.txt)
- [el benchmark con una concurrencia de 32, y el crash](evidence/the-crash.txt)
- [por qué los dos arranques dimensionaron el pool distinto](evidence/why-the-two-starts-differ.txt)
- [cómo lee el manual el crash](evidence/how-to-read-the-crash.txt)
- [la línea de pool del servidor del kit, con una fracción explícita](evidence/the-kit-start.txt)
- [el mismo benchmark contra el servidor del kit](evidence/the-benchmark-that-finished.txt)

## Preguntas

1. El pool estaba casi vacío cuando el servidor murió. ¿Dónde estaba la memoria, si no en el pool?
2. Dos arranques del mismo comando dieron dos tamaños de pool. ¿Qué cambió entre ellos?
3. ¿Qué regla produjo la fracción, y qué asume esa regla sobre la máquina?
4. ¿Qué flag arregla esto, qué valor usó el capture kit, y cómo quedó el pool después?
5. ¿Qué prueba el arreglo: una línea de arranque o un resultado de benchmark?

## Recorrido

1. **Lee las líneas de decode antes del error.** Treinta y dos peticiones sostenían 16,095 tokens, que es 5 por ciento de un pool de 312,581 tokens. El pool había reservado 33 GB y usado menos de 2 GB de él. El siguiente prefill necesitaba memoria de activación fuera del pool, pero al sistema operativo no le quedaba nada que dar. Un command buffer fallido tumó el planificador, el padre recibió un SIGQUIT, y mató el árbol de procesos. Al servidor no se le acabó la cache KV. Se le acabó todo lo demás.
2. **Compara las dos líneas de arranque.** El primer arranque vio 27.81 GB de memoria de sistema disponible y le dio al pool un presupuesto de 24.25 GB, para 227,022 tokens. El segundo arranque, minutos después, vio 38.29 GB y dio 33.39 GB, para 312,581 tokens. No cambió nada en SGLang. Otros programas en la laptop usaron menos memoria en el segundo arranque, así que el snapshot de memoria libre fue más grande y el pool creció con él.
3. **Lee la regla.** Ambos presupuestos son 87.2 por ciento de la memoria libre, porque la fracción automática se resolvió en 0.872. En este backend la regla toma el menor de dos números, una fracción del working set de Metal y una fracción de la memoria de sistema disponible en ese momento, y la segunda es el snapshot que se movió. La regla asume que la máquina le pertenece a SGLang durante la vida del servidor. Una laptop con un browser y un editor abiertos no es esa máquina.
4. **Lee el arreglo en el arranque del kit.** El capture kit pasa `--mem-fraction-static 0.4`. Su línea de arranque muestra un snapshot de 48.49 GB y un presupuesto de 19.39 GB, que es 0.4 del snapshot, para un pool de 181,574 tokens. Ese pool aún contiene mucho más de lo que 32 peticiones de 640 tokens necesitan, así que el pool más pequeño no costó nada en este workload.
5. **Pruébalo con la misma carga.** Contra el servidor del kit, el benchmark con una concurrencia de 32 terminó las 128 peticiones en 64.83 segundos. La línea de arranque muestra el desglose. El resultado del benchmark muestra que el servidor sobrevivió a la carga que lo mató antes.

## Resolución

La laptop nunca fue el límite. La fracción automática tomó 87 por ciento de la memoria libre para un pool que el workload usaba al 5 por ciento, y dejó las activaciones del siguiente prefill sin nada. Con `--mem-fraction-static 0.4` el pool se encogió a 181,574 tokens y el mismo benchmark completó 128 de 128 peticiones con una concurrencia de 32.

La demo ahora arranca con la fracción fijada, y el advocate lee dos líneas después de cada cambio: el `kv_budget` en la línea de pool y `max_total_num_tokens` en la línea de configuración. En este backend la métrica de memoria de caché lee 0.0, porque el pool de MLX se asigna fuera de la contabilidad que lee la métrica, así que la línea de log del pool es el número en el que confiar.

## Desvíos

- "La laptop no puede servir a 32 usuarios." El pool contenía 312,581 tokens y 32 peticiones usaban 5 por ciento de él. La memoria se acabó fuera del pool, donde la fracción dejó muy poco.
- "Sube la fracción para que el pool sea más grande." El pool era la causa. Tomó 87 por ciento de la memoria libre y dejó sin memoria a las activaciones. Bájala.
- "Reinicia el servidor, el segundo arranque tenía más memoria." El snapshot cambia con los otros programas en la máquina, y el siguiente arranque puede encontrar menos. Fija la fracción para que el pool no dependa del snapshot.
- "Fija la fracción en 0.95 para estar seguro." Una fracción de 0.95 deja 5 por ciento para activaciones, y el issue #39675 en el manual reporta exactamente ese fallo en el primer prefill.

## Generaliza

Un pool que está casi vacío cuando el proceso muere te dice que la memoria se fue a algún lugar que el pool no cuenta. En una máquina que ejecuta cualquier otra cosa, una fracción calculada desde un snapshot de memoria libre es una apuesta sobre cómo se comporta el resto de la máquina durante la vida del servidor. Fija la porción tú mismo, lee las dos líneas de arranque que muestran el resultado, y prueba un arreglo de memoria con la carga que lo rompió, no con un arranque que tuvo éxito.

## Enseñado en

La página de memoria de SGLang 101 registra el crash y el arreglo en [el crash que registramos](../../../manuals/sglang-101/sections/3-2-mem-fraction-static-and-startup-sizing.md#la-caída-que-registramos) y en [nuestra posición: fija la fracción tú mismo en cualquier máquina compartida](../../../manuals/sglang-101/sections/3-2-mem-fraction-static-and-startup-sizing.md#nuestra-posición-fija-la-fracción-tú-mismo-en-cualquier-máquina-compartida).