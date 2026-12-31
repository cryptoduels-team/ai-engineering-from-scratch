---
id: load-knee-and-admission-cap
title: The load knee and the cap that made it worse
card: scenarios
kind: incident
level: 3
roles: [inference-engineer, applied-ai-engineer]
rounds: [debugging, system-design]
tags: [p99-itl, admission, max-num-seqs, knee, chat, goodput]
minutes: 25
lessons: [phases/17-infrastructure-and-production/08-inference-metrics-goodput]
manuals: [vllm-101#s-tune-chat-for-many-users, vllm-101#s-why-one-token-budget-replaces-a-prefill-phase, sglang-101#s-admission-and-retraction, sglang-101#s-reading-other-peoples-benchmarks]
practice: []
cheatsheet: [inference-load-testing, serving-engines-compared]
related: [scenarios/prefix-cache-inflated-benchmark, inference-serving/goodput-sets-the-cap]
updated: 2026-11-03
system:
  version: vLLM 0.31.0 against SGLang 0.5.22
  model: Qwen/Qwen3-8B
  hardware: una L4 con 24 GB de memoria; el primer sweep corrió al reloj completo, y las repeticiones fijaron el reloj SM en 900 MHz
source:
  - manuals/vllm-101/sections/3-1-tune-chat-for-many-users.md
  - manuals/sglang-101/sections/5-3-reading-other-peoples-benchmarks.md
  - manuals/sglang-101/capture/gpu/out-l4/server-h2h-sglang.log
  - manuals/sglang-101/capture/gpu/out-l4/server-h2h-vllm.log
  - manuals/vllm-101/capture/gpu/out-l4/admission-cap-64-users.txt
  - manuals/vllm-101/capture/gpu/out-l4/load-flushed-vs-unflushed.txt
---

## Situación

Un servicio de chat streamea respuestas desde `Qwen/Qwen3-8B` en una L4 con vLLM. Su target es un primer token dentro de un segundo y 100 ms o menos entre tokens. En horas ocupadas el servicio tiene 64 usuarios a la vez, y el flujo se estanca: los usuarios ven un token, luego un gap de más de un segundo, luego una ráfaga. El rendimiento en el dashboard aún se ve bien, 241.39 tokens por segundo.

Un ingeniero lee que `--max-num-seqs` limita las solicitudes que corren a la vez, y lo baja del valor predeterminado de 256 a 16 para hacer cada stream más suave. A la mañana siguiente los gaps aún están, y la espera mediana por el primer token es ahora de cerca de un minuto. Un segundo engineer propone cambiar el engine, porque un engine competidor mantuvo los gaps cerca de 150 ms en la misma tarjeta en una tabla publicada.

## Evidencia

- [el sweep de chat con la proporción de requests que matchearon el target](evidence/chat-target-by-users.txt)
- [la proporción que matcheó el target y el P99 ITL, con y sin un reset de cache antes de cada corrida](evidence/flushed-against-unflushed.txt)
- [un cap de 16 secuencias contra el default con 32 usuarios](evidence/cap-of-16-at-32-users.txt)
- [dos engines con el mismo pool, de 1 a 64 usuarios](evidence/two-engines-at-a-full-pool.txt)
- [el pool de SGLang y una línea de decode con un cap de 64](evidence/sglang-stats-at-64.txt)
- [el pool de vLLM y una línea de stats con un cap de 64](evidence/vllm-stats-at-64.txt)
- [cada admission cap que probamos con 64 usuarios](evidence/caps-at-64-users.txt)

## Preguntas

1. ¿Qué dos números siente un usuario de chat, y por qué el rendimiento es el número equivocado para mirar aquí?
2. Lee el primer listado. ¿En qué conteo de usuarios el servicio deja de cumplir el objetivo, y qué sube primero, el primer token o los gaps entre tokens?
3. ¿Qué cambia un límite sobre las secuencias corriendo dentro de un paso del planificador, y qué deja igual?
4. Ambos engines escriben los mismos tokens por segundo con 64 usuarios. Explica desde las dos líneas de log por qué uno da el primer token antes y el otro mantiene el flujo suave.
5. El último listado prueba seis caps. Di el resultado en una sentencia, luego di qué sí arregla los gaps en esta tarjeta.
6. Supón que debes mantener vLLM. ¿Qué flag, qué conteo de réplicas, y qué métrica configura, y cómo pruebas el fix?

## Recorrido

Un usuario de chat siente el tiempo hasta el primer token y el gap entre tokens, la inter-token latency. El rendimiento es la factura, no la experiencia. Una pausa larga en un flujo se siente peor que un flujo ligeramente más lento, así que el número a mirar es el P99 ITL, el peor gap en 100.

El primer listado es el sweep de la sesión a clock completo. Con 8 usuarios, 75 percent de los requests cumplieron el objetivo y el P99 ITL fue 67 ms. Con 16 usuarios la proporción fue 64 percent a 85 ms. Con 32 usuarios la salida aún subió a 275.1 tokens por segundo, pero el P99 ITL creció a 613 ms y ninguna solicitud cumplió el objetivo. Con 64 usuarios el primer token tomó 11.18 s y el P99 ITL fue 1,233 ms. Así que los gaps se rompen antes de que el output deje de crecer. Este sweep no hizo reset a la prefix cache entre conteos de usuarios, así que las filas bajas leen el primer token demasiado rápido. El segundo listado sostiene el rerun que restableció la caché adelante de cada ejecución y el clock lockeado a 900 MHz. Con 8 usuarios, 50 percent cumplió el objetivo contra 75 a 81 percent sin el reset. Con 16 usuarios fue 25 percent contra 64 a 66 percent, y el P99 ITL fue 522 a 523 ms con el reset contra 82 a 84 ms sin él. Así que el flujo se rompe entre 8 y 16 usuarios en esta tarjeta.

El tercer listado muestra lo que hizo el límite. Con `--max-num-seqs 16` con 32 usuarios, el ITL mediano cayó de 80.5 a 69.8 ms y el P99 ITL de 613 a 595 ms. El primer token se movió de 1.8 s a 12.3 s, y el output cayó de 275.1 a 171.8 tokens por segundo, una pérdida de 38 percent. La ejecución con cap tenía el clock más alto, así que el clock no explica la pérdida. Un límite no hace espacio para más usuarios. Solo elige quién espera, y mueve la espera del flujo a la cola.

El cuarto listado compara dos engines en el mismo pool de 24,096 tokens. Hasta 32 usuarios empatan en salida. Con 64 usuarios SGLang dio 256.62 tokens por segundo y vLLM 241.39. Las medianas para el primer token fueron 18,356 ms contra 10,953 ms, y el P99 ITL fue 114 ms contra 1,363 ms. Las dos líneas de log dicen por qué. SGLang corrió 37 requests y mantuvo 27 en su cola con el pool 92 percent lleno. vLLM corrió 40 requests y mantuvo 11 esperando, llenó 99.5 percent de su pool y prefilleó prompts nuevos a 460.3 tokens por segundo mientras los otros decodificaban. Cada nuevo prefill comparte el paso con los flujos corriendo, así que los flujos se estancan. vLLM eligió el primer token, SGLang eligió el flujo.

El último listado intenta comprar el flujo suave de vuelta con caps. El clock no se sostuvo a 900 MHz en cada ejecución, así que lee la columna de clock antes que el límite. Tres filas corrieron a 900 MHz. El valor predeterminado de SGLang dio un P99 ITL de 143 a 153 ms con un primer token en 19.4 s. El valor predeterminado de vLLM dio 1,359 ms a 11.8 s. `--max-num-active-seqs 48` dio 1,329 a 1,373 ms al mismo 11.8 s, así que ese cap no cambió nada. `--max-num-seqs 32` corrió a 900 y 795 MHz, dio 1,163 a 1,399 ms y empujó el primer token a 17.2 a 20.6 s. `--max-num-active-seqs 16` corrió a 795 y 683 MHz, así que no es un resultado matcheado, pero dio 1,133 a 1,139 ms con un primer token en 44.8 a 48.8 s y el output abajo en 129 a 136. Ningún cap trajo el P99 ITL bajo 1.1 s, y los caps que cambiaron algo movieron la espera al primer token.

## Resolución

Dos cosas estaban mal. El servicio corría pasado su rodilla, y el límite trató un problema de capacidad como un problema de scheduling. La rodilla en esta tarjeta, medida con un reset de caché, se sienta entre 8 y 16 usuarios. Con 64 usuarios el pool sostiene unos 37 a 40 requests de 640 tokens, así que el resto espera, y cada nuevo prefill que entra a un paso pausa los flujos corriendo.

El fix es menos usuarios por réplica. En esta tarjeta, 8 usuarios por réplica cumplieron el objetivo para la mitad de las solicitudes y 16 usuarios para un cuarto, así que el conteo de réplicas viene del target, no del pico de rendimiento. Quita la configuración `--max-num-seqs 16`, porque con 32 usuarios cortó la salida en 38 percent y empujó el primer token de 1.8 s a 12.3 s en la mediana mientras el P99 ITL se quedó cerca de 600 ms. Mantén la admisión default y añade réplicas hasta que el P99 ITL y el primer token matcheen ambos el target en la hora más ocupada.

Cambiar el engine es una opción real, no un fix. En el mismo pool con 64 usuarios SGLang mantuvo el P99 ITL en 114 ms e hizo esperar a los usuarios 18,356 ms por el primer token. vLLM hizo lo contrario. Elige el engine por cuál de los dos números perdonan tus usuarios, y mide la pareja en tu propia tarjeta.

## Desvíos

- "Baja el batch para que cada paso sea más rápido." Un límite sobre secuencias no añade espacio. Elige quién espera, y el primer token entonces espera en la cola. Con 32 usuarios el límite costó 38 percent de la salida.
- "El throughput está bien, así que el servidor está bien." Con 32 usuarios la salida aún subía mientras ninguna solicitud matcheaba el target. El rendimiento mide la factura, el P99 ITL mide al usuario.
- "Acorta la longitud máxima del modelo para que quepan más usuarios." El pool se queda del mismo tamaño, así que el mismo número de solicitudes de 640 tokens cabe. Solo un pool más grande o menos usuarios cambia eso.
- "El otro engine es más rápido." Ambos engines escribieron aproximadamente los mismos tokens por segundo en cada conteo de usuarios. Diferían en qué espera eligieron con un pool lleno, no en velocidad.
- "Setea un cap en 48 para que el pool nunca se llene." El límite a 48 secuencias activas dejó el P99 ITL en 1,329 a 1,373 ms, lo mismo que el valor predeterminado. Los gaps vienen de los prefills que comparten cada paso, no del número de secuencias corriendo solo.

## Generaliza

Cuando un servicio corre pasado su rodilla, cada perilla de admisión intercambia una latencia por otra y ninguna añade capacidad. Mide los dos números que ve el usuario junto con el rendimiento, encuentra el último conteo de usuarios que cumple ambos, y dimensiona las réplicas desde ese conteo. Cuando dos sistemas empatan en throughput, su diferencia es la elección que hacen en saturación, así que lee la cola del primer token y la cola del flujo lado a lado antes de cambiar.

## Enseñado en

El manual de vLLM mide el sweep y los caps en [la página de chat tuning](../../../manuals/vllm-101/sections/3-1-tune-chat-for-many-users.md) y explica el paso compartido en [la página del token budget](../../../manuals/vllm-101/sections/8-2-why-one-token-budget-replaces-a-prefill-phase.md), el manual de SGLang cubre la cola en [la página de admission](../../../manuals/sglang-101/sections/2-3-admission-and-retraction.md) y los dos engines lado a lado en [la página de lectura de benchmarks](../../../manuals/sglang-101/sections/5-3-reading-other-peoples-benchmarks.md), y [la lección de inference metrics](../../../phases/17-infrastructure-and-production/08-inference-metrics-goodput/docs/en.md) define los números.