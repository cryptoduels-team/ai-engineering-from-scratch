---
id: fraction-too-low-six-times-slower
title: An engine share of 0.02 and a rollout six times slower
card: scenarios
kind: incident
level: 2
roles: [inference-engineer, ai-evaluation-reliability-engineer]
rounds: [debugging, ml-depth]
tags: [rl, kv-pool, mem-fraction-static, rollout-time, miles]
minutes: 20
lessons: []
manuals: [miles-101#s-troubleshoot-by-symptom, miles-101#s-stop-ray-killing-the-job, miles-101#s-read-your-first-ten-steps, miles-101#s-ref-lab-notes, sglang-101#s-mem-fraction-static-and-startup-sizing]
practice: []
cheatsheet: []
related: [scenarios/ray-oom-unified-memory]
updated: 2026-11-03
system:
  version: Miles main 08752a12 with its own SGLang 0.5.22 build
  model: Qwen/Qwen3-0.6B
  hardware: un GB10 con 128 GB de memoria unificada
source:
  - manuals/miles-101/capture/gpu/out-gb10/frac-low-kv.txt
  - manuals/miles-101/sections/7-1-troubleshoot-by-symptom.md
  - manuals/miles-101/sections/2-3-stop-ray-killing-the-job.md
  - manuals/miles-101/sections/r-3-lab-notes.md
  - manuals/sglang-101/sections/3-2-mem-fraction-static-and-startup-sizing.md
---

## Situación

Un equipo entrena con GRPO en una GB10. La semana anterior, un modelo más grande fue detenido por un memory kill, y el equipo aprendió a temerle al total del nodo. Alguien configura la porción de memoria del engine, `--sglang-mem-fraction-static`, en 0.02 para las siguientes corridas, para dejarle al trainer todo el espacio posible. El valor predeterminado del launcher es 0.4.

A la mañana siguiente una ejecución de check de un paso ha terminado, con un reward en el rango usual. El paso tomó mucho más tiempo que el día anterior. Nadie vio un error. Un ingeniero culpa al heat guard, otro culpa a un disco lento, y un tercero dice que el engine debió haber caído a un kernel lento. Tú obtienes el registro de la ejecución de check, el log del mismo check a 0.25, y el log de una ejecución normal a 0.4.

## Evidencia

- [el tamaño del pool, el tiempo de rollout y el reward de tres corridas](evidence/three-runs.txt)
- [la línea de cache KV de la corrida lenta al arrancar](evidence/engine-pool-line.txt)
- [la única flag que difería entre las corridas](evidence/what-each-run-set.txt)
- [las configuraciones default de corrida del manual](evidence/default-run-settings.txt)
- [cómo el engine convierte la fracción en un pool](evidence/how-the-split-works.txt)
- [la entrada de troubleshooting para la fracción de memoria del engine](evidence/manual-entry.txt)

## Preguntas

1. Tres tiempos de rollout, tres tamaños de pool. ¿Qué número se movió con el tiempo, y cuál no?
2. El reward de la ejecución lenta es normal. ¿Por qué eso no absuelve la ejecución?
3. La línea de caché KV se imprime antes del primer paso. ¿Qué en ella te dice que el paso será lento, y qué tan lenta es la GPU?
4. Cuenta las secuencias que un paso debe generar y la respuesta más larga. ¿Qué puede sostener un pool de este tamaño a la vez?
5. ¿En qué dirección cambias la porción, cuánto por intento, y qué lees después de cada intento?
6. El engine no se quedó sin memoria y no crashó. ¿Por qué la dirección baja de esta flag es más difícil de notar que la dirección alta?

## Recorrido

1. **Alinea las tres corridas.** Lee `perf/rollout_time` en cada línea. La ejecución con la porción baja tomó 386 s para un rollout. La ejecución a 0.25 tomó 61 s, y la ejecución normal a 0.4 tomó cerca de un minuto también. Los rewards fueron 0.61328125, 0.66015625 y 0.625. El reward no siguió la configuración. El tiempo sí, por unas seis veces.
2. **Lee los tamaños de pool en las mismas líneas.** La ejecución lenta tenía `max_total_num_tokens=3082`. Las otras dos tenían 211,813 y 347,841. El pool es el número de tokens que el engine puede sostener en su cache KV a la vez. El tiempo de rollout se movió con el pool, y nada más en las tres líneas difería.
3. **Lee la línea del engine que vino primero.** Al arrancar el engine lento imprimió `KV Cache is allocated` con 3082 tokens, y un tamaño K y un tamaño V de 0.16 GB cada uno. Esta línea aparece antes de que corra cualquier paso. Un lector que conoce el valor normal para la máquina ve el problema aquí, minutos antes de que termine el primer paso lento.
4. **Cuenta el trabajo de un paso.** Los valores predeterminados del manual son 32 prompts por paso, 8 respuestas por prompt y un límite de respuesta de 1,024 tokens. Un paso genera 256 respuestas. Un pool de 3082 tokens sostiene tres respuestas en el límite de longitud a la vez, y menos con sus prompts. El engine debe correr el paso como una serie larga de batches pequeños. Nada está roto. La GPU está casi idle mientras espera espacio.
5. **Sigue la opción hasta el pool.** La porción nombra la memoria para los pesos del modelo más el pool KV juntos. Después de cargar los pesos, el engine mide la memoria libre de nuevo y le da al pool lo que queda de la porción. A 0.02 de la memoria, los pesos de incluso un modelo pequeño toman la mayor parte de la porción, y el pool recibe el restante.
6. **Usa la entrada del manual.** La página de troubleshooting lista ambos fallos de esta flag. Una porción demasiado alta no deja espacio para activaciones y CUDA graphs, así que CUDA reporta que se le acabó la memoria. Una porción demasiado baja no siempre detiene el engine, así que el chequeo es leer `#tokens` en la línea de caché KV. El fix para el caso bajo es subir la porción en 0.05 o 0.1 a la vez.

## Resolución

La porción del engine de 0.02 dejó un pool de 3082 tokens, y el rollout de un paso tomó 386 s contra 61 s a 0.25 y cerca de un minuto con el valor predeterminado de 0.4. El reward se quedó en rango porque las respuestas eran el mismo trabajo, solo en muchas más rondas. El fix es poner la porción de vuelta a 0.4, o a 0.25 cuando el trainer necesite más espacio, y nunca por debajo del punto donde el pool deje de sostener un paso completo.

La medición que prueba es la pareja de números al arrancar y después del primer paso: los `#tokens` en la línea de caché KV y `perf/rollout_time`. A 0.25 el pool contenía 211,813 tokens y el rollout tomó 61 s. Registra ambos para cada nueva configuración de la opción, y cambia la porción en 0.05 o 0.1 a la vez. El memory kill de la semana anterior fue un problema del trainer, y una porción de engine más pequeña no lo previno, como muestra el incidente de Ray.

## Desvíos

- "El reward está bien, así que la corrida está bien." El reward mide lo que el modelo aprendió, no lo que costó el paso. A seis veces el tiempo de rollout, el mismo entrenamiento toma seis veces las GPU hours.
- "El heat guard pausó la corrida." Una pausa agrega tiempo wall-clock a un paso, pero la línea de pool de 3082 tokens explica el tiempo sin ninguna pausa, y la ejecución a 0.25 el mismo día tomó 61 s.
- "Sube el número de requests corriendo." El engine admite requests solo mientras el pool tenga espacio para sus tokens. Con 3082 tokens el pool, no el límite de solicitudes, fija el lote.
- "Baja la porción más, lo que importa es el trainer." El kill del trainer de la semana anterior pasó a 0.4 y de nuevo a 0.2, así que la porción no era la causa ahí. Por debajo de 0.25 el trainer gana poco y el rollout pierde mucho.

## Generaliza

Una configuración puede estar errada en ambas direcciones, y los dos fallos se ven diferentes. Demasiado memoria para un componente lo crashea, lo que todos ven. Demasiado poco lo pone lento, lo que nadie ve hasta que llega la factura. Conoce el valor normal de la línea de dimensionado que cada componente imprime al arrancar, léela antes del primer paso, y cuando cambies una porción, muévela en pasos pequeños y registra el tamaño y el tiempo juntos.

## Enseñado en

El manual de Miles nombra las dos formas en que una porción de engine se va de control en [su tabla de síntomas](../../../manuals/miles-101/sections/7-1-troubleshoot-by-symptom.md), muestra que una porción más pequeña no salvó al trainer en [la página de Ray](../../../manuals/miles-101/sections/2-3-stop-ray-killing-the-job.md), da los defaults de corrida en [las lab notes](../../../manuals/miles-101/sections/r-3-lab-notes.md), y el manual de SGLang explica cómo la porción se convierte en un pool en [su página de dimensionado de memoria](../../../manuals/sglang-101/sections/3-2-mem-fraction-static-and-startup-sizing.md).