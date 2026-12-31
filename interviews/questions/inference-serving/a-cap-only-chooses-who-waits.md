---
id: a-cap-only-chooses-who-waits
title: An admission cap decides who waits
card: inference-serving
kind: tradeoff
level: 3
roles: [inference-engineer, applied-ai-engineer]
rounds: [design-review, system-design]
tags: [admission, max-num-seqs, p99-itl, ttft, retraction]
minutes: 10
lessons: []
manuals: [vllm-101#s-tune-chat-for-many-users, sglang-101#s-admission-and-retraction]
practice: []
cheatsheet: []
related: []
updated: 2026-11-03
---

Con 32 usuarios concurrentes tu servicio de chat en L4 hace mal el streaming: la brecha inter-token P99 es de 613 ms, y tu objetivo es 100 ms o menos por token con un primer token dentro de 1 segundo. Un compañero propone `--max-num-seqs 16` para que cada paso sostenga menos solicitudes. ¿Qué esperas, y qué dice la medición?

## Respuesta corta

Un límite no aumenta la capacidad; solo determina quién espera. Con el tope en 16 y 32 usuarios, cada stream quedó un poco más suave, con un ITL mediano de 69.8 contra 80.5 ms y un P99 ITL de 595 contra 613, pero la mitad de los usuarios esperó en la cola, el primer token mediano pasó de 1.8 a 12.3 s, y la salida cayó 38 por ciento a 171.8 tokens por segundo. A 64 usuarios ningún tope que el manual probó llevó el P99 ITL por debajo de 1.1 s, así que el arreglo en esta tarjeta es menos usuarios por réplica, no un tope.

## Respuesta completa

### Dónde se rompió el flujo

Qwen/Qwen3-8B en la L4 en la sesión de reloj completo, 512 tokens de prompt y 128 tokens de salida, tres seeds:

| Usuarios | Salida tok/s | TTFT mediano | P99 ITL | Cumplió el objetivo | Reloj SM mediano |
|---|---|---|---|---|---|
| 8 | 112.8 | 0.25 s | 67 ms | 75% | 1,485 MHz |
| 16 | 201.3 | 0.29 s | 85 ms | 64% | 1,455 MHz |
| 32 | 275.1 | 1.80 s | 613 ms | 0% | 1,275 MHz |
| 64 | 242.3 | 11.18 s | 1,233 ms | 0% | 1,005 MHz |

Este sweep no restableció la caché de prefijos, así que las filas por debajo de 32 usuarios se leen demasiado bien; con un reinicio la proporción que cumplió el objetivo a 16 usuarios cayó a 25 por ciento y el P99 ITL ahí fue de 522 ms. Cada paso en esta GPU tiene un presupuesto de 2,048 tokens, y los nuevos chunks de prompt comparten el paso con los flujos en corrida, de modo que los flujos se pausan.

### El tope a 32 usuarios

| Config | Salida tok/s | TTFT mediano | ITL mediano | P99 ITL | Reloj SM mediano |
|---|---|---|---|---|---|
| por defecto, 256 | 275.1 | 1.8 s | 80.5 ms | 613 ms | 1,275 MHz |
| `--max-num-seqs 16` | 171.8 | 12.3 s | 69.8 ms | 595 ms | 1,365 MHz |

La ejecución con tope tuvo el reloj más alto, así que el reloj no explica la pérdida. El flujo quedó un poco más suave, la mitad de los usuarios esperó su primer token, y la salida cayó 38 por ciento.

### Topes a 64 usuarios

Con el reloj fijado en 900 MHz, dos seeds y un reinicio por corrida, contra SGLang en la misma tarjeta:

| Config | TTFT mediano | P99 ITL | Salida tok/s |
|---|---|---|---|
| SGLang por defecto | 19.4 s | 143 a 153 ms | 225 a 231 |
| vLLM por defecto | 11.8 s | 1,359 ms | 220 |
| `--max-num-seqs 32` | 17.2 a 20.6 s | 1,163 a 1,399 ms | 196 a 230 |
| `--max-num-active-seqs 48` | 11.8 s | 1,329 a 1,373 ms | 215 a 218 |
| `--max-num-active-seqs 16` | 44.8 a 48.8 s | 1,133 a 1,139 ms | 129 a 136 |

Ningún tope llevó el P99 ITL de vLLM cerca del valor de SGLang. Con 16 o 32 solicitudes en corrida el P99 ITL se quedó por encima de 1.1 s y el primer token esperó 17 a 65 s. En esta tarjeta un tope no arregla las brechas largas a 64 usuarios. Menos usuarios por réplica sí.

### El espacio de caché pequeño es la otra cola

Un espacio de caché de 6,560 tokens contra 24,096 a 32 usuarios dio un tiempo mediano al primer token de 31.6 s contra 3.1 s y un primer token P99 de 48.0 contra 7.1 s. Una solicitud de 640 tokens necesita 640 tokens de pool al final, así que unas 10 solicitudes caben en el espacio de caché pequeño y las otras 22 esperaron a que una solicitud en corrida terminara. La ejecución con pool pequeño también cayó a 248 MHz, pero un reloj 3.6 veces más bajo no puede explicar un primer token 10 veces más tarde; la cola sí.

### Cómo admite SGLang, y por qué una cola es el fallo honesto

SGLang admite una solicitud solo cuando un pronóstico cabe en el espacio de caché. Una solicitud nueva debe caber con sus tokens de prompt sin caché más su `max_new_tokens` restante, recortado a 4,096. Cada solicitud en corrida reserva su `max_new_tokens` restante por una razón que empieza en 0.7 y baja a 0.098 a lo largo de 600 pasos de decodificación, porque la mayoría de las solicitudes paran temprano. Cuando el pronóstico es demasiado audaz, el planificador retrae solicitudes en corrida a la cola y hacen precarga de nuevo. En un espacio de caché pequeño de 4,096 tokens con 16 usuarios pidiendo 512 tokens cada uno, exactamente cinco solicitudes corrieron a la vez: cada token tomó 24 ms una vez que una solicitud empezó, y el usuario mediano esperó 27.9 s por el primer token. Cada solicitud tuvo éxito. Una cola larga con tokens rápidos es control de admisión haciendo su trabajo; una retracción es la alarma, y más de una por minuto es un bug de configuración. Fija `max_new_tokens` realistas en los clientes: un cliente que pide 4,096 tokens y usa 200 hace la reserva de cada solicitud nueva unas 20 veces demasiado grande.

### Qué hacer

1. Fija los objetivos para el primer token y el tiempo por token.
2. Barre usuarios con un reinicio por corrida, y encuentra el último conteo que cumple ambos.
3. Si el uso de caché está cerca de lleno y las solicitudes esperan, el espacio de caché es demasiado pequeño: agrega margen con una caché FP8 o pesos FP8.
4. Si el espacio de caché tiene margen y el P99 ITL está demasiado alto, la GPU está llena: agrega una GPU o una réplica, y aplica el punto de saturación en el cliente o el gateway.
5. Lee el P99 ITL cuando elijas un motor para chat. En la GB10 los dos engines dieron la misma salida a 32 y 64 usuarios, y el P99 ITL de vLLM fue de 478 contra 220 ms a 32 usuarios.

## Seguimientos

- **Nivel 3:** La ejecución con tope tuvo un reloj más alto que la ejecución por defecto. ¿Por qué importa eso para la conclusión? Esperado: un reloj más alto debería ayudar a la ejecución con tope, así que el reloj no explica su salida 38 por ciento más baja; la pérdida le pertenece al tope.
- **Nivel 3:** ¿Cómo decide SGLang admitir una solicitud, y qué pasa cuando su pronóstico está equivocado? Esperado: una solicitud nueva debe caber con su prompt sin caché más su max_new_tokens restante, y las solicitudes en corrida reservan su salida restante por una razón que empieza en 0.7 y baja a 0.098 a lo largo de 600 pasos de decodificación; cuando el pronóstico es demasiado audaz el planificador retrae las solicitudes en corrida a la cola y hacen precarga de nuevo.
- **Nivel 4:** El espacio de caché tiene margen, la brecha de cola sigue por encima del objetivo, y un tope solo mueve la espera. ¿Qué queda? Esperado: la GPU está llena; agrega una GPU o una réplica y pon menos usuarios en cada una, aplica el punto de saturación en el cliente o el gateway, y lee el P99 ITL cuando elijas un motor, porque al mismo nivel de salida los dos engines diferían unas dos veces en la GB10.

## Respuestas incorrectas

- "Un tope en las solicitudes en corrida hace espacio para más usuarios." Solo escoge quién espera; a 32 usuarios el tope de 16 movió la espera a la cola, con el primer token en 12.3 s, y costó 38 por ciento de la salida.
- "Baja la longitud máxima del modelo para ayudar a la cola." El espacio de caché se queda del mismo tamaño, así que no ayuda cuando el uso de caché está cerca de lleno; agrega margen con una caché FP8 o pesos FP8.
- "Los clientes deben pedir un max_new_tokens grande por seguridad." El pronóstico de admisión lo reserva; un cliente que pide 4,096 tokens y usa 200 hace la reserva de cada solicitud nueva unas 20 veces demasiado grande, así que se admiten menos solicitudes.
- "Una cola significa que el servidor está roto." Una cola larga con tokens rápidos es control de admisión haciendo su trabajo; las cinco solicitudes admitidas en la ejecución con pool pequeño recibieron 24 ms por token mientras el usuario mediano esperó 27.9 s, y una retracción, no una cola, es la alarma.

## Enseñado en

[Tune chat for many users](../../../manuals/vllm-101/sections/3-1-tune-chat-for-many-users.md) mide los topes y el pool pequeño, y [Admission and retraction](../../../manuals/sglang-101/sections/2-3-admission-and-retraction.md) explica el pronóstico.