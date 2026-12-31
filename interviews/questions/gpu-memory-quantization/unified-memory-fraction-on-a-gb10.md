---
id: unified-memory-fraction-on-a-gb10
title: Pick the memory fraction on unified memory
card: gpu-memory-quantization
kind: estimate
level: 3
roles: [inference-engineer]
rounds: [ml-depth, system-design]
tags: [unified-memory, gb10, mem-fraction, kv-pool, startup]
minutes: 10
lessons: []
manuals: [vllm-101#s-size-memory-on-a-dgx-spark, sglang-101#s-mem-fraction-static-and-startup-sizing]
practice: []
cheatsheet: []
related: []
updated: 2026-11-03
---

Corres un modelo de 30B con capas de mixture-of-experts en BF16 sobre una GB10, una máquina donde CPU y GPU beben de una sola memoria de 128 GB y el sistema operativo y otros programas viven en el mismo pool. ¿Cómo eliges la memory fraction, qué no garantiza la fraction en esta máquina, y por qué el tamaño del pool difiere entre dos arranques con el mismo comando?

## Respuesta corta

Suma los pesos, la KV cache que quieres y unos cuantos GiB para el perfil de arranque y los graphs, divide entre el total, y deja espacio para el page cache del kernel y para los otros programas, que usan la misma memoria. Con una fraction de 0.75 la ejecución de vLLM del manual tomó 91.3 de 121.69 GiB: 56.93 GiB de pesos, 31.32 GiB de caché, unos 342,000 tokens a 96 KiB cada uno, y unos 3 GiB para el resto, lo que dejó unos 30 GiB para todo lo demás. La fraction es un plan y no un límite duro en memoria unificada, y el pool se mueve entre arranques porque el motor lo dimensiona a partir de una instantánea de memoria libre que el file cache del kernel cambia.

## Respuesta completa

### Qué significa memoria de GPU aquí

La GB10 no tiene memoria de GPU separada. La CPU y la GPU usan un solo pool de memoria LPDDR5x, vendido como 128 GB; el registro de arranque reportó 121.69 GiB en total. En una GPU integrada vLLM lee la memoria libre del sistema operativo, porque el driver reporta de menos, y libera su memoria de GPU en caché cuando todo el sistema está más lleno que el 80 por ciento. Así que la fraction es una porción de toda la máquina, no de una tarjeta separada.

### El presupuesto con 0.75

| Parte | Tamaño |
|---|---|
| La porción para vLLM, 0.75 de 121.69 GiB | 91.3 GiB |
| Los pesos | 56.93 GiB |
| Libre para la KV cache | 31.32 GiB |
| El resto, para el perfil y los graphs | unos 3 GiB |

A 96 KiB por token la caché sostiene unos 342,000 tokens, suficiente para más de 500 usuarios con 640 tokens cada uno. Unos 30 GiB se quedaron para el sistema y todo otro programa. El manual corrió una sola fraction y lo dice.

### La fraction no es un límite duro

Dos reportes muestran al motor tomando más que su porción durante el perfil de arranque en esta máquina. Uno corrió una fraction de 0.70, usó unos 112 GiB contra una porción de unos 83 GiB, y la máquina dejó de responder. Otro golpeó una estimación negativa de la memoria de los graphs con un método especulativo, así que la caché creció demasiado y el arranque se quedó sin memoria. La propia corrida del manual coincidió con la porción de 0.75, sin especulación. Para darle a la caché un tamaño fijo en su lugar, ajústalo en bytes con `--kv-cache-memory-bytes`, y comprueba que los pesos, la caché y unos cuantos GiB para el perfil dejen espacio para el sistema operativo.

El manual de SGLang agrega un reporte de campo de 25 a 40 GB de asignaciones de vida corta fuera de la contabilidad de memoria, del autotuner del kernel y del graph capture, que congeló un host hasta que el servidor corrió en un contenedor con un límite de memoria y una fraction de 0.50. En una GB10 compartida, corre el servidor en un contenedor con un límite de memoria y registra la memoria libre una vez por segundo durante el arranque.

### Por qué el pool se mueve entre arranques

SGLang dimensiona el pool a partir de una instantánea de memoria libre tras cargar los pesos, y mide los pesos como la caída de memoria disponible. Seis arranques BF16 de un mismo comando con los mismos pesos en la GB10 leyeron los pesos entre 54.78 y 57.92 GB y dieron pools de 227,243 a 258,017 tokens, 14 por ciento de diferencia. El file cache del kernel cambió durante cada carga. En memoria unificada el tamaño del pool de un arranque es una estimación para el siguiente, así que lee la línea del pool en cada arranque.

### Los otros programas ven el pool

El pool son decenas de GB y el motor lo asigna en unos cuantos segundos, así que todo otro programa ve ir esa memoria. Un daemon de guarda de memoria en la GB10 del manual pausó el planificador tres veces durante el arranque porque creció 36.7 GiB en 5 segundos con 34.2 GiB restantes. Avisa a los demás usuarios de la máquina antes de arrancar, y no alertes solo por las líneas de out-of-memory del driver; alerta cuando un servidor no llegue a estar healthy.

### Cuando un pool más grande paga

Subir la fraction de SGLang de 0.7 a 0.82 en la GB10 hizo crecer el pool BF16 de 234,600 a 383,065 tokens, 63 por ciento, y cambió el rendimiento en cerrado menos de un 2 por ciento con 64 usuarios, 238.72 contra 235.38 tokens por segundo, porque el token usage tuvo un pico de 11 por ciento. Bajo una tasa de llegada fija por encima de lo que la máquina sirve, el pool más pequeño estaba 96 por ciento lleno con 101 requests esperando, el pool más grande sostuvo las 480 requests, y la máquina completó 5.19 contra 3.88 requests por segundo, 34 por ciento más. Dimensiona el pool desde el token usage en carga pico, bursts incluidos, y no desde la memoria libre.

### Espera un primer arranque lento

Cargar 56.93 GiB tomó 330 s en esta máquina, porque cada tensor se copia desde un archivo mapeado en memoria uno a la vez, unos 1.7 ms por tensor desde la vista del archivo contra 0.2 ms desde memoria del host. Mantén los pesos en el disco local, y mantén el servidor corriendo.

## Seguimientos

- **Nivel 3:** `free -g` muestra casi nada de memoria disponible mientras el servidor está ocioso. ¿Qué haces? Esperado: baja la fraction en 0.05 y arranca de nuevo; el sistema y su page cache comparten el pool, y si la línea de caché es más grande de lo que la porción permite, ajusta el tamaño de la caché en bytes en su lugar.
- **Nivel 3:** El mismo comando dio pools de 227,243 y 258,017 tokens en dos días. ¿Está algo roto? Esperado: no; el motor dimensiona el pool a partir de una instantánea de memoria libre tras cargar los pesos, y el file cache del kernel cambió durante cada carga, así que los pesos medidos se movieron unos 3 GB y el pool con ellos; lee la línea del pool en cada arranque.
- **Nivel 4:** Pasar de 0.7 a 0.82 no hizo nada con 64 usuarios y dio un tercio más de rendimiento en una sobrecarga. Reconcilia los dos. Esperado: en el cerrado el pool nunca estuvo lleno, el token usage tuvo un pico de 11 por ciento, así que un pool más grande no tenía nada que hacer; bajo una tasa de llegada fija por encima de lo que la máquina sirve, el pool pequeño estaba 96 por ciento lleno con 101 requests esperando y el pool más grande sostuvo las 480, así que dimensiona el pool desde el token usage en carga pico con sus bursts.

## Respuestas incorrectas

- "La fraction limita lo que el servidor puede tomar." En memoria unificada fija la porción que el motor planea; un reporte usó unos 112 GiB con una fraction de 0.70 durante el perfil de arranque contra una porción de unos 83 GiB, y la máquina dejó de responder.
- "Ajusta la fraction lo más alta posible para obtener el pool más grande." El sistema y su page cache usan la misma memoria, y la memoria que no necesitas es memoria que otro programa no puede usar; en la GB10 un pool 63 por ciento más grande cambió el rendimiento en cerrado menos de un 2 por ciento.
- "El tamaño del pool de ayer es el tamaño del pool." Seis arranques con el mismo comando dieron pools 14 por ciento apartados, porque la instantánea de memoria libre cambió; lee la línea cada vez.
- "Un primer arranque lento significa que algo está mal." Cargar 56.93 GiB desde un mapeo respaldado por archivo tomó 330 s en esta máquina, unos 1.7 ms por tensor contra 0.2 ms desde memoria del host; mantén los pesos en almacenamiento local y mantén el servidor corriendo.

## Enseñado en

[Size memory on a DGX Spark](../../../manuals/vllm-101/sections/2-3-size-memory-on-a-dgx-spark.md) y [--mem-fraction-static and startup sizing](../../../manuals/sglang-101/sections/3-2-mem-fraction-static-and-startup-sizing.md) miden la fraction en la misma máquina.