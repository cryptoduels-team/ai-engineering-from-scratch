---
id: two-copies-served-less-than-one
title: Two data-parallel copies, less output than one card
card: inference-serving
kind: debug
level: 3
roles: [inference-engineer]
rounds: [debugging, system-design]
tags: [data-parallel, kv-pool, round-robin, load-balance, shared-gpu]
minutes: 10
lessons: []
manuals: [sglang-101#s-tp-size-dp-size-and-attn-dp-size]
practice: []
cheatsheet: []
related: []
updated: 2026-11-03
---

Agregas una segunda L4 a un servidor SGLang con `--dp-size 2` y esperas cerca del doble de rendimiento. El barrido muestra menos de lo que dio una tarjeta: a 64 usuarios el par hace pico en 64 tokens por segundo y cae a 42, y el P99 primer token es de 391 segundos contra 33.4 en una tarjeta. Ambas copias cargaron los pesos sin un error. ¿Qué compruebas, y qué salió mal?

## Respuesta corta

Lee la línea `KV Cache is allocated` de cada proceso de paralelismo de datos antes de confiar en la suma. En ese par la segunda tarjeta corría dos pods de otro equipo, así que su copia tenía 3.17 GB libres tras los pesos contra 6.59 GB y un espacio de caché de 2,925 tokens contra 24,094, una octava parte del primero. El controlador round robin no mira pools, de modo que envió cada segunda solicitud a la copia pequeña, donde 4 corrían y 59 esperaban, mientras la copia grande sostenía una a tres solicitudes y usaba 2 a 7 por ciento de su espacio de caché.

## Respuesta completa

### Los dos pools

Las líneas de arranque de los dos ranks cuentan la historia antes de la primera solicitud:

- `DP0` cargó los pesos en 3.61 s y tenía 6.59 GB libres; su espacio de caché era de 24,094 tokens.
- `DP1` cargó los mismos 15.28 GB de pesos en 3.73 s y tenía 3.17 GB libres, porque dos pods de 1,746 MiB cada uno sostenían el resto; su espacio de caché era de 2,925 tokens. Cuatro solicitudes de 640 tokens lo llenan.

Las líneas de decodificación con 64 solicitudes en corrida muestran el resultado. `DP1` corrió 4 solicitudes en un token usage de 0.82 a 0.87 con 59 en su cola. `DP0` corrió una a tres solicitudes en un usage de 0.02 a 0.07 con la cola vacía.

### Por qué el cliente no podía ayudar

El ensayo de rendimiento mantiene 64 solicitudes abiertas a la vez. Round robin alterna solicitudes entre las copias sin mirar pools ni colas. A 64 usuarios, 63 solicitudes se asentaron en la copia pequeña, 4 en corrida y 59 esperando. El cliente no podía enviarle más trabajo a la copia grande hasta que la copia pequeña devolviera un slot.

### Cuánto costó

Una L4 llegó a 270 tokens por segundo. El par hizo pico en 64 y cayó a 42 a medida que caía su reloj: corrió a 765 y 675 MHz a 32 y 64 usuarios, por debajo del piso de reloj del manual, mientras la tarjeta sola corrió a 1,320 y 1,080 MHz, de modo que parte de la pérdida es el reloj. A 64 usuarios el P99 mediano del primer token de tres semillas fue de 33.4 segundos en una tarjeta y 391 segundos en el par. Hasta 4 usuarios el par ya era 16 a 41 por ciento más lento por una razón que el manual no aisló, y con un usuario tomó 79.6 ms por token contra 60.2 con un reloj más alto. Con una tasa de llegada fija el par completó a lo más 0.21 solicitudes por segundo dentro del objetivo de latencia, contra 0.96 para una tarjeta.

### Enruta por tokens

`--load-balance-method total_tokens` envía cada solicitud a la copia que sostiene la menor cantidad de tokens. En el mismo par desigual dio 114.7 tokens por segundo a 64 usuarios, contra 41.7 con round robin y 250.9 en una L4. A 8 usuarios dio 92.1 contra 64.2 y 112.6. El primer token mediano a 64 usuarios cayó de 4,763 a 3,977 ms. Esa corrida tuvo un reloj mediano de 1,020 MHz contra 675 en la ejecución round robin, de modo que parte de la ganancia es la tarjeta. Una ganancia grande sobre round robin, y aun una pérdida contra una tarjeta.

### El paralelismo de tensor lo habría rechazado

`--tp-size 2` en el mismo par se detuvo dos segundos después de que arrancó la librería colectiva. Antes de cargar pesos, cada proceso mide su memoria libre y el grupo conserva el valor más pequeño. Si ese valor está bajo 90 por ciento de la memoria libre local, el servidor se detiene. La tarjeta compartida tenía 18.28 GB libres contra los 19.53 GB que la comprobación requería. Cada proceso de un grupo de tensor sostiene la misma porción de pesos y el mismo espacio de caché, de modo que la tarjeta más pequeña fija el tamaño para todas. `--dp-size 2` no tiene tal comprobación, porque cada copia dimensiona su propio pool, de modo que arrancó y perdió.

### La regla

Agrega capacidad con copias solo cuando cada copia tiene más o menos el mismo espacio de caché. Dale GPUs enteras a un grupo en una máquina compartida. Comprueba la línea `#tokens` de cada proceso de paralelismo de datos antes de contar con la suma. El otro arreglo, dos servidores separados detrás de un gateway con pesos, el manual no lo midió.

## Seguimientos

- **Nivel 3:** ¿Por qué la copia grande se quedó casi ociosa mientras 59 solicitudes esperaban? Esperado: el ensayo de rendimiento es un bucle cerrado con 64 solicitudes abiertas, round robin puso la mitad de ellas en la copia pequeña, y el cliente no podía enviar trabajo nuevo a la copia grande hasta que la copia pequeña devolviera un slot.
- **Nivel 3:** ¿Por qué una partición de tensor rechazó el mismo par mientras el par de paralelismo de datos arrancó? Esperado: el paralelismo de tensor comprueba que cada proceso tenga al menos 90 por ciento de la memoria libre local, porque cada proceso sostiene la misma porción y pool, y la tarjeta compartida tenía 18.28 GB contra los 19.53 GB requeridos; el paralelismo de datos dimensiona el espacio de caché de cada copia por su cuenta y no tiene tal comprobación.
- **Nivel 4:** Enrutar por tokens totales elevó el par a 114.7 a 64 usuarios. ¿Está el problema resuelto? Esperado: no; una tarjeta sola dio 250.9, la ejecución enrutada por tokens también tuvo un reloj más alto que la ejecución round robin, de modo que parte de la ganancia es la tarjeta, y el arreglo es pools iguales, con GPUs enteras para cada copia o servidores separados detrás de un gateway con pesos.

## Respuestas incorrectas

- "Ambas copias cargaron, así que la segunda tarjeta está bien." Los pesos necesitan 15.28 GB en cada tarjeta; el espacio de caché se dimensiona desde lo que queda, y la tarjeta compartida tenía 3.17 GB libres contra 6.59, una octava parte del espacio de caché.
- "El controlador balancea la carga, así que una copia lenta recibe menos solicitudes." El round robin por defecto no mira pools ni colas; alternaba solicitudes, de modo que 63 de las 64 solicitudes abiertas terminaron en la copia pequeña.
- "El par es más lento por el reloj, así que córrelo otra vez cuando la tarjeta esté fría." El par sí corrió bajo el piso de reloj a 32 y 64 usuarios, pero ya era 16 a 41 por ciento más lento hasta 4 usuarios, y el registro muestra 59 solicitudes esperando en una copia; el espacio de caché explica la forma y el reloj explica parte del tamaño.

## Enseñado en

[La sección de paralelismo de SGLang](../../../manuals/sglang-101/sections/6-1-tp-size-dp-size-and-attn-dp-size.md) tiene el listing de los dos pools, el sweep y el arreglo de routing.