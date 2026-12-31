---
id: speculation-depth-vs-batch
title: Speculation depth against batch size
card: scenarios
kind: incident
level: 3
roles: [inference-engineer, applied-ai-engineer]
rounds: [debugging, ml-depth, system-design]
tags: [speculative-decoding, eagle3, draft-depth, acceptance-length, batch-size, kv-pool]
minutes: 25
lessons: []
manuals: [vllm-101#s-speed-up-decode-with-eagle3, vllm-101#s-how-speculative-decoding-checks-drafts, sglang-101#s-speculative-decoding]
practice: []
cheatsheet: [speculative-decoding]
related: [scenarios/thermal-throttle-voided-ab-test]
updated: 2026-11-03
system:
  version: vLLM 0.31.0 and SGLang 0.5.22
  model: Qwen/Qwen3-8B with the Tengyunw/qwen3_8b_eagle3 draft
  hardware: una L4 con 24 GB de memoria, reloj SM fijado en 900 MHz, y un GB10 como segunda máquina
source:
  - manuals/vllm-101/sections/4-1-speed-up-decode-with-eagle3.md
  - manuals/sglang-101/sections/4-4-speculative-decoding.md
  - manuals/sglang-101/capture/gpu/out-l4/server-load-eagle3.log
  - manuals/sglang-101/capture/gpu/out-gb10/server-eagle3.log
  - manuals/vllm-101/capture/gpu/out-l4/eagle3-long-outputs.txt
---

## Situación

Un equipo sirve `Qwen/Qwen3-8B` en una L4 y quiere respuestas más cortas para sus usuarios. Encienden EAGLE3 con un draft entrenado y setean la profundidad del draft en 5, porque un draft más profundo adivina más tokens en cada paso. Con un usuario el tiempo por token se reduce casi a la mitad, y el demo es un éxito.

El load test con 32 usuarios cuenta otra historia. Cada token aún llega más rápido, pero el servidor no escribe más tokens totales cada segundo de lo que escribía sin speculation, mientras el primer token ahora toma varios segundos. El equipo concluye que speculation no escala y agenda su remoción. Un segundo equipo, que sirve un modelo de una segunda familia en una GB10 con el mismo método, reporta que su gain sostiene con 64 usuarios y pregunta qué hizo mal el primer equipo.

## Evidencia

- [EAGLE3 con tres profundidades de draft contra sin speculation, con el clock locked](evidence/depth-sweep-locked.txt)
- [el mismo draft en el otro motor, tiempo por token contra output en la L4](evidence/dense-model-on-l4.txt)
- [las líneas de arranque del servidor con el draft cargado en la L4](evidence/draft-pool-cost.txt)
- [el único warning que setea el límite de requests](evidence/the-silent-cap.txt)
- [EAGLE3 con su propio draft en un modelo mixture-of-experts en la GB10](evidence/moe-model-on-gb10.txt)
- [la acceptance length en respuestas de unos 2,000 tokens, ambos motores](evidence/acceptance-long-answers.txt)

## Preguntas

1. ¿Por qué un draft más profundo paga con un usuario y cuesta con 32? Nombra lo que una adivinación errónea gasta en cada caso.
2. Del depth sweep, ¿qué profundidad gana con 32 usuarios y cuál con un usuario, y cómo sabes que el gain es real y no ruido?
3. En la L4 cada token se puso más rápido en cada carga, y el output dejó de crecer desde 32 usuarios. ¿Qué dos líneas de arranque explican eso, y qué cuesta cada una?
4. En la GB10, un modelo MoE con su propio draft EAGLE3 mantuvo su gain con 64 usuarios. El modelo, el draft y la tarjeta cambiaron todos. ¿Qué cambio crees que explica la mayor parte del resultado, y cómo lo probarías?
5. La acceptance se quedó entre 2.32 y 2.69 tokens por paso en respuestas largas. ¿Por qué aún la medirías en las respuestas más largas que reciben tus usuarios?
6. Diseña el rollout: qué profundidad, qué límites configura a mano, qué métricas lee, y qué corridas vienen antes de producción.

## Recorrido

Un modelo draft adivina los siguientes tokens, y el modelo target comprueba todas las adivinaciones en un pass. Con un usuario la GPU tiene compute de sobra en cada paso, así que las adivinaciones extra son casi gratis y cada adivinación aceptada es un token que el target no tuvo que computar solo. Con 32 usuarios cada paso ya está lleno, y cada adivinación errónea toma compute de un token real de otro usuario.

El depth sweep muestra ese trade con el clock locked a 900 MHz. Con 32 usuarios la ejecución sin speculation dio 208.8 tokens por segundo. Profundidad 1 dio 271.1, profundidad 3 dio 333.6 y profundidad 5 dio 289.5. Profundidad 3 es 1.6 veces la referencia, y su rango de semillas no overlapaba con ninguna otra config. Profundidad 5 perdió output contra profundidad 3, así que sus adivinaciones extra costaron más de lo que dieron. Con un usuario profundidad 3 cortó el tiempo por token de 39.4 a 27.8 ms contra profundidad 1, y profundidad 5 en 26.2 ms empató con ella dentro del esparcimiento de semillas. La ejecución de un usuario sin speculation cayó a 210 MHz, bajo el lock, así que se deja fuera de la comparación. Otro costo se esconde en la mediana: el ITL con 32 usuarios subió de 84 ms a 133 ms en profundidad 3, porque cada paso ahora entrega varios tokens a la vez y el flujo llega en grupos más grandes y menos frecuentes.

El segundo listado es el otro motor con el mismo draft en la misma tarjeta. Cada token salió 1.6 a 2.3 veces más rápido en cada carga. Con 32 usuarios el output fue 269.42 contra 270.11 tokens por segundo sin el draft, un ratio de 1.00, y con 64 usuarios 245.34 contra 250.85. Las líneas de arranque lo explican. Con el draft cargado, el pool KV contenía 9,951 tokens contra 24,094 sin él, unos 15 de nuestros requests de 640 tokens, porque el draft tomó su porción de la tarjeta. Y el servidor set `max_running_requests=48` por sí solo. El cuarto listado es el warning que lo hace: cuando nadie configura el límite, el engine lo restablece a 48 para speculative decoding, lo imprime una vez, y la línea se desplaza. Con 32 usuarios el primer token tomó 8,040 ms con el draft contra 2,970 ms sin él, porque el pool contenía unos 15 requests y el resto esperó.

La ejecución de la GB10 es el contraejemplo, con una salvedad: esa corrida usó otro modelo, otro draft y otra tarjeta, así que no aísla la arquitectura. En un modelo mixture-of-experts el tiempo por token cayó por 1.56 veces o más en cada carga, con un pico de 1.89 veces con 32 y 1.84 con 64, y la acceptance length se quedó entre 2.71 y 2.74 tokens por paso. Un modelo dense lee todos sus pesos en cada paso, así que un lote más grande ya usa el compute de sobra que speculation necesita. Un modelo mixture-of-experts lee solo los experts que los tokens del paso escogieron, y el verify pass puntúa cuatro posiciones por solicitud con los pesos de expert que ya leyó. Incluso ahí el límite mordió: con 64 usuarios el output fue 276.32 contra 235.38, pero el primer token mediano fue 7,772 ms contra 557 ms, porque 48 requests corrieron y 16 esperaron.

El último listado es la acceptance en respuestas largas con 8 usuarios: 2.68 y 2.32 tokens por paso en dos datasets para un motor, 2.69 y 2.35 para el otro, con la primera posición de draft aceptada 0.77 y 0.67 de las veces y cada posición posterior menos. No cayó de respuestas de 128 tokens a respuestas de unos 2,000 tokens. Esa es nuestra medición, en dos datasets. Un estudio de 2026 de respuestas de reasoning que corrían hacia 20,000 tokens encontró la acceptance length caer de unos 3.7 a unos 1.5, y otro encontró que los prompts sintéticos exageran el gain de los prompts reales. Así que el número en el que confiar es el de tus propias respuestas más largas.

## Resolución

Para este modelo y draft en la L4, la profundidad correcta es 3. Con el clock locked dio 1.6 veces la salida con 32 usuarios y empató profundidad 5 con un usuario, mientras profundidad 5 perdió output bajo carga. El primer equipo midió profundidad 5 con un usuario y leyó ese resultado como una propiedad de speculation.

Dos settings decidieron el load test, y ninguna fue la profundidad del draft. El draft encogió el pool a 9,951 tokens, que sostiene unos 15 de los 32 requests, y el engine capó las solicitudes en corrida a 48 sin que se le pidiera, que liga con 64 usuarios. Lee la línea del pool y el warning del límite después de cargar un draft, configura `--max-running-requests` tú mismo, y cuenta cuántos de tus requests caben en el pool más pequeño. Luego mide en tu propio tráfico sin `--ignore-eos`: la acceptance desde los counters de draft y token aceptado, el tiempo mediano por token y la salida, y el P99 ITL y P99 TTFT, porque una mediana mejor puede esconder una cola peor. Lock o registra el clock para cada pareja. El segundo equipo tuvo razón para su máquina y se equivocó al generalizar: en un modelo mixture-of-experts el gain sostuvo a medida que el batch creció, y en un modelo dense 8B no.

## Desvíos

- "Un draft más profundo siempre da más tokens por paso." Con 32 usuarios profundidad 5 dio 289.5 tokens por segundo y profundidad 3 dio 333.6. Pasada la profundidad que la acceptance sostiene, cada adivinación extra es compute tomado de otro usuario.
- "Speculation no escala, remuévelo." El empate de salida en el modelo dense vino de un pool de 9,951 tokens, no del draft. Con 32 usuarios el límite de 48 no ligaba; con 64 usuarios sí. El modelo mixture-of-experts mantuvo 1.84 veces con 64 usuarios.
- "Compara también contra la corrida sin speculation con un usuario." Esa corrida cayó a 210 MHz mientras las otras mantuvieron 900. Un gap de clock tan grande esconde el efecto, así que la fila se deja fuera.
- "La acceptance del benchmark de 128 tokens es la acceptance que veremos." Nuestras respuestas largas la mantuvieron, pero un estudio de respuestas hacia 20,000 tokens la vio caer de unos 3.7 a unos 1.5. Mide tu propia cola.
- "Sube el límite de running requests y la cola desaparece." El pool sostiene unos 15 requests de 640 tokens. Un límite más alto no agrega memoria, agrega espera en una línea diferente del log.

## Generaliza

Una característica que gasta capacidad idle paga cuando la capacidad está idle y cuesta cuando no lo está, así que su valor es una función de la carga, la arquitectura del modelo y la memoria que toma, no una propiedad de la característica. Mírela a través del rango de carga que sirves, lee cada línea de arranque que un componente nuevo cambia, y trata un valor predeterminado que un componente configura por ti como una setting que ahora posees.

## Enseñado en

El manual de vLLM barre la profundidad en [la página de EAGLE3](../../../manuals/vllm-101/sections/4-1-speed-up-decode-with-eagle3.md) y explica el chequeo en [la página de speculative decoding](../../../manuals/vllm-101/sections/8-7-how-speculative-decoding-checks-drafts.md), y el manual de SGLang mide el caso dense y el mixture-of-experts y nombra el límite de requests en [su página de speculative decoding](../../../manuals/sglang-101/sections/4-4-speculative-decoding.md).