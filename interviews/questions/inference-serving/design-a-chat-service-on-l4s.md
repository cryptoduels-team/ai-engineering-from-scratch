---
id: design-a-chat-service-on-l4s
title: Design a chat service on a fleet of L4 cards
card: inference-serving
kind: design
level: 4
roles: [inference-engineer, applied-ai-engineer, forward-deployed-ai-engineer]
rounds: [system-design]
tags: [capacity, goodput, fp8, prefix-cache, admission, l4]
minutes: 15
lessons: []
manuals: [vllm-101#s-tune-chat-for-many-users, sglang-101#s-quantization, sglang-101#s-sglang-benchmark-serving, sglang-101#s-eviction-policies-and-hicache]
practice: []
cheatsheet: []
related: []
updated: 2026-11-03
---

Diseña la capa de servicio para un producto de chat en una flota de tarjetas L4 con Qwen/Qwen3-8B. El objetivo es un primer token dentro de 1 segundo y 100 ms o menos por token para el usuario P99. Cada request comparte un system prompt de 2,048 tokens, y las sesiones corren varios turnos. ¿Cuántos usuarios por tarjeta, qué precisión, qué topes, y qué mides antes del lanzamiento?

## Respuesta corta

Dimensiona desde el pool y la rodilla, no desde el throughput. En BF16 el pool de 24,094 tokens en una L4 sostiene unas 37 requests de 640 tokens, y con un reset de caché la brecha P99 entre tokens a 16 usuarios ya era de 522 ms, así que una réplica BF16 cumple el objetivo para mucho menos de 16 usuarios; el checkpoint FP8 con una caché FP8 crece el pool a 142,369 tokens y sirvió 2.87 requests por segundo dentro del mismo objetivo a 64 usuarios, donde BF16 no sirvió ninguno. Así que serviría FP8 tras una comprobación de precisión en nuestros prompts, pondría el system prompt compartido primero para que la caché lo sostenga, mantendría el pool lo bastante grande para las sesiones que regresan, toparía los usuarios por réplica en la rodilla medida en el gateway, y correría el sweep con un flush, un registro de reloj y una distribución de longitudes mixta antes del lanzamiento.

## Respuesta completa

### Usuarios por tarjeta

La rodilla en una L4 en BF16 está entre 8 y 16 usuarios una vez que el prefix cache se resetea antes de cada corrida. Con el reset, el 50 por ciento de los requests cumplió el objetivo a 8 usuarios contra 75 a 81 por ciento sin él, y a 16 usuarios la proporción cayó de cerca de 65 por ciento a 25 por ciento, con un P99 ITL de 522 ms contra 82 a 84 ms sin flush. El primer token mediano con el reset fue de unos 650 ms a 4 usuarios, 951 a 978 ms a 8, y 1,550 a 1,587 ms a 16. Bajo una tasa de llegada fija, ambas precisiones cumplieron el objetivo para cada request hasta 1 request por segundo; BF16 sostuvo 0.88 requests por segundo dentro del objetivo con 2 ofrecidos y ninguno desde 4, mientras FP8 sostuvo 3.18 con 4 ofrecidos. Así que una réplica BF16 carga unos cuantos usuarios de chat, y una réplica FP8 varios más; el sweep decide el conteo exacto.

### Precisión

En la misma L4 el checkpoint FP8 con una caché FP8 cambió la forma de toda la curva:

| Concurrencia | BF16 output tok/s | FP8 output tok/s | BF16 TTFT mediano | FP8 TTFT mediano |
|---|---|---|---|---|
| 1 | 13.42 | 24.53 | 189.16 ms | 140.72 ms |
| 16 | 201.09 | 313.92 | 211.78 ms | 147.52 ms |
| 32 | 270.11 | 507.20 | 2,969.61 ms | 199.09 ms |
| 64 | 250.85 | 735.91 | 18,348.57 ms | 296.42 ms |

El pool lo explica: 24,094 tokens contra 142,369. A 64 usuarios el servidor BF16 corrió a lo más 38 requests en un token usage de 0.99 con 26 en la cola; el servidor FP8 corrió los 64 completos a 0.29 con la cola vacía. El goodput en el objetivo era 0 para BF16 a 32 y 64 usuarios y 2.87 requests por segundo para FP8 a 64. La comprobación de precisión sobre 500 preguntas GSM8K dio intervalos superpuestos para cada configuración FP8, con un KV scale de 1.0 porque este modelo no tiene scales; corre la misma comprobación sobre tus propios prompts, y lee la advertencia de escala en el log de arranque.

### El prompt compartido y las sesiones que regresan

Pon el system prompt compartido primero y mantenlo idéntico byte a byte, con la lista de tools en un orden fijo y nada que cambie por request antes del turno del usuario. El pool debe sostener entonces el working set. En la L4 con un prompt de 2,048 tokens por grupo de usuarios, el pool BF16 de 24,094 tokens sostuvo unos 11 prompts así: a 4 grupos el primer token mediano fue de 360 ms, a 16 grupos el servidor solo-GPU evictionó prompts que necesitaba de nuevo y el primer token subió a 3,259 ms, y a 32 grupos a 5,449 ms. Un host tier sostenía los prompts evictionados y dio 553 ms a 16 grupos y 817 a 32; a 64 grupos los prompts necesitaban más que los pools de GPU y host juntos y el host tier solo redujo la espera de 6,821 a 3,610 ms. Con FP8 el pool sostiene muchos más prompts, así que el primer arreglo para el working set es el pool, y el host tier viene después.

Las sesiones multi-turno agregan el mismo problema con el tiempo. En un pool de 8,192 tokens un trace de 24 sesiones hizo que la evicción default hiciera thrash: la tasa de hit cayó a cerca de 1.5 por ciento en los turnos 5 y 6, y una política diferente solo la levantó a 25 a 34 por ciento ahí. Un pool de 16,384 tokens llegó a 0.69 en todo el trace con cada política. Crece el pool antes de cambiar la política, y rutea cada sesión a la misma réplica para que su prefé esté donde regresa.

### Los topes

Aplica la rodilla en el gateway, no solo en el engine. El engine admite hasta que la memoria se agota, y un tope en el engine solo escoge quién espera: a 32 usuarios en la L4 un tope de 16 movió el primer token mediano de 1.8 a 12.3 s y recortó el output 38 por ciento. Fija el límite del gateway uno o dos pasos por debajo de la rodilla medida, y rechaza o encola por encima de él. Un segundo guard en el engine en el mismo conteo no hace daño.

### Antes del lanzamiento

1. Barrea la concurrencia con un flush y una seed nueva antes de cada corrida, y registra los tokens cacheados. El sweep sin flush puso la rodilla entre 16 y 32 usuarios; el barrido con flush la puso entre 8 y 16.
2. Registra el reloj SM y la temperatura de cada corrida, enfría la tarjeta entre corridas, y aparta las corridas bajo un piso de reloj. Bajo una sobrecarga abierta la L4 cayó de 1,320 a 465 MHz con 70 por ciento de las muestras en thermal slowdown, así que la sobrecarga cuesta throughput además de latencia.
3. Corre tu mezcla real de longitudes. Las longitudes fijas forman olas y dieron un tiempo mediano al primer token de 1,996 ms con un P99 ITL de 82 ms a 16 usuarios; las longitudes mixtas dieron 291 ms y 300 ms. Las dos formas miden dos servidores diferentes.
4. Corre una tasa de llegada fija además del loop cerrado, porque los usuarios reales no se esperan entre sí.
5. Escoge el límite desde el goodput en el objetivo, y lee el P99 ITL junto al primer token.

## Seguimientos

- **Nivel 3:** ¿Por qué no tomas el conteo de usuarios desde el pico de throughput del sweep? Esperado: el throughput pico a 32 usuarios mientras ningún request cumplía el objetivo ahí, y la rodilla con reset estaba entre 8 y 16 usuarios; el goodput en el objetivo fija el límite y el throughput solo lo explica.
- **Nivel 4:** El producto agrega sesiones largas que regresan después de minutos. ¿Qué cambia? Esperado: el working set crece pasado el pool de GPU, la evicción default suelta cada sesión justo antes de que regresa, y la tasa de hit colapsa, cerca de 1.5 por ciento en turnos tardíos en un pool de 8,192 tokens; crece el pool primero, rutea cada sesión a la misma réplica, y agrega un host tier solo cuando el working set es más grande que el pool de GPU y más pequeño que los pools de GPU y host juntos.
- **Nivel 4:** El tráfico se duplica durante una hora. ¿Qué protege a los usuarios? Esperado: un límite en el gateway que rechaza o encola por encima de la rodilla, porque el engine admite hasta que la memoria se agota y un tope en el engine solo mueve la espera al primer token, y porque una L4 con enfriamiento pasivo bajo sobrecarga también pierde reloj, de 1,320 a 465 MHz, así que la sobrecarga cuesta throughput además de latencia.

## Respuestas incorrectas

- "Corre 32 usuarios por tarjeta; el sweep mostró 275 tokens por segundo ahí." Ningún request cumplió el objetivo a 32 usuarios, donde el P99 ITL era de 613 ms; la rodilla con un reset de caché estaba entre 8 y 16 usuarios.
- "Mantén BF16, FP8 es un riesgo de calidad que no podemos tomar." En 500 preguntas GSM8K cada intervalo FP8 solapó a BF16, y FP8 era la diferencia entre cero y 2.87 requests por segundo dentro del objetivo a 64 usuarios; corre la comprobación sobre tus prompts y decide con evidencia.
- "Fija el tope del engine en la rodilla y ya está." El tope del engine solo escoge quién espera y movió el primer token a 12.3 s a 32 usuarios; aplica la rodilla en el gateway y rechaza carga por encima de ella.
- "Haz benchmark con prompts fijos de 512 tokens, ese es el estándar." Las longitudes fijas forman olas y dieron un primer token de 1,996 ms con un P99 ITL de 82 ms, mientras las longitudes mixtas dieron 291 y 300 ms; prueba tu mezcla real de longitudes antes de fijar el límite.

## Enseñado en

[Tune chat for many users](../../../manuals/vllm-101/sections/3-1-tune-chat-for-many-users.md) encuentra la rodilla, [la sección de cuantización de SGLang](../../../manuals/sglang-101/sections/4-3-quantization.md) mide FP8 en la misma tarjeta, [la sección de benchmark de SGLang](../../../manuals/sglang-101/sections/5-1-sglang-benchmark-serving.md) da el método de goodput, y [Eviction policies and HiCache](../../../manuals/sglang-101/sections/3-5-eviction-policies-and-hicache.md) dimensiona el working set.