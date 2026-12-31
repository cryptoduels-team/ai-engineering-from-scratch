---
id: an-empty-pool-and-an-oom
title: The pool was 95 percent empty and the server died
card: gpu-memory-quantization
kind: debug
level: 3
roles: [inference-engineer]
rounds: [debugging, ml-depth]
tags: [mem-fraction, kv-pool, out-of-memory, shared-machine, startup]
minutes: 10
lessons: []
manuals: [sglang-101#s-mem-fraction-static-and-startup-sizing]
practice: []
cheatsheet: []
related: []
updated: 2026-11-03
---

Un servidor SGLang en una estación de trabajo compartida corrió durante cuatro minutos, y luego un benchmark con 32 requests en vuelo lo tumbaron con un error de out-of-memory. El log del planificador justo antes del crash muestra `token usage: 0.05`. Explica cómo el pool estaba 95 por ciento vacío y aun así el servidor se quedó sin memoria, y qué configuras.

## Respuesta corta

El pool de KV se dimensiona una sola vez al arranque a partir de una instantánea de memoria libre, y la fraction automática dio el 87.2 por ciento de lo que había libre para los pesos y el pool. Treinta y dos solicitudes sostenían 16,095 tokens, 5 por ciento de un pool de 312,581 tokens, así que el pool había reservado 33 GB y usaba menos de 2 GB, y las activaciones del siguiente forward pass necesitaban memoria fuera del pool que el sistema operativo ya no tenía. En una máquina donde corre cualquier otra cosa, pasa `--mem-fraction-static` tú mismo; con 0.4 el mismo benchmark terminó las 128 requests a concurrencia 32.

## Respuesta completa

### Dos arranques, dos tamaños de pool

El manual arrancó el servidor dos veces con el mismo comando y sin fraction. El primer arranque vio 27.81 GB de memoria del sistema disponible, tomó un presupuesto KV de 24.25 GB y dimensionó un pool de 227,022 tokens. El segundo arranque vio 38.29 GB disponibles, tomó 33.39 GB y dimensionó 312,581 tokens. Nada cambió en SGLang entre las ejecuciones; otros programas usaban menos memoria en el segundo arranque. Ambos presupuestos eran el 87.2 por ciento de la memoria libre, porque la fraction automática se resolvió en 0.872.

### El crash

La última línea de decode antes del crash mostró 32 requests corriendo con 16,095 tokens y un token usage de 0.05. El pool había reservado 33 GB y usaba menos de 2 GB de eso. El siguiente forward pass necesitaba memoria para sus activaciones fuera del pool, el sistema operativo no tenía nada libre, un command buffer falló, el planificador murió, y el servidor mató todo su árbol de procesos. Un pool vacío y un crash por out-of-memory fueron el mismo evento.

### Cómo SGLang decide la división

La fraction es la porción de memoria para los pesos más el pool de KV. Todo lo demás, activaciones, graphs y otros programas, vive fuera de ella. En una GPU el valor automático viene de una reserva: 512 MB más 1.5 MB por cada token del prefill chunk, más para paralelismo de tensor y de pipeline y para los graphs, y al menos 10 GiB en una GPU con más de 60 GB. La fraction es la memoria menos la reserva, dividida entre la memoria. Cuando no se puede leer la capacidad del dispositivo, se vuelve 0.95. Tras cargar los pesos, SGLang vuelve a medir la memoria libre, y el presupuesto KV es esa memoria libre menos la porción fuera de la fraction de lo que había libre antes de cargar. En el backend de laptop la regla es más simple: el menor entre la fraction del working set del dispositivo y la fraction de memoria del sistema disponible en ese momento, y ese segundo término es la instantánea que se movió.

### Dónde falla el valor predeterminado

- Una máquina compartida: la instantánea al arranque no aguanta toda la vida del servidor.
- Capacidad desconocida: la fraction se vuelve 0.95 y deja 5 por ciento para las activaciones, que un reporte golpeó como un error de out-of-memory en el primer prefill.
- Memoria que la estimación no conoce: copias del draft model que se quedan en memoria mientras se dimensiona el pool target, y un prompt de 64K tokens que se quedó sin memoria en attention aunque el log reportaba espacio para 274,934 tokens.

### La solución, y la otra dirección

Con `--mem-fraction-static 0.4` el presupuesto pasó a 19.39 GB, 0.4 de la instantánea de 48.49 GB, y el pool sostenía 181,574 tokens, mucho más de lo que necesitan 32 requests de 640 tokens. Un pool más pequeño no costó nada en esta carga de trabajo, porque la carga nunca lo llenó. En una GPU dedicada confía primero en el valor automático. Súbelo en pasos de 0.02 solo cuando el log del planificador muestre un pool lleno y retracciones. Encuentra el límite superior en staging con tus prompts más largos, corre producción uno o dos pasos por debajo, y bájalo cuando los prompts largos fallen con errores de out-of-memory en attention.

### Qué medir

Lee la línea `max_total_num_tokens` al arranque, que es el resultado de todo el cálculo. Vigila `token usage` en las líneas de decode; cerca de 1.0 el pool está lleno. Lee la memoria libre de la máquina durante el prefill más pesado desde el sistema operativo. En el backend de laptop la métrica de memoria del cache leía 0.0 porque ese backend asigna su pool fuera de la contabilidad de la métrica; la línea de log del pool, unas 19,860 MB, es el número que hay que usar.

## Seguimientos

- **Nivel 3:** ¿Por qué el segundo arranque tuvo un pool más grande que el primero cuando nada cambió en SGLang? Esperado: otros programas usaban menos memoria en el segundo arranque, así que la instantánea de memoria libre creció de 27.81 a 38.29 GB y el pool creció con ella, de 24.25 a 33.39 GB con la misma fraction automática.
- **Nivel 3:** ¿Qué memoria cubre la fraction y qué vive fuera de ella? Esperado: los pesos más el pool de KV; las activaciones, los graphs, el scratch del autotuning y todo otro programa viven fuera de ella, y por eso un pool al 87 por ciento de la memoria libre no dejó nada para el siguiente forward pass.
- **Nivel 4:** En una GPU dedicada, ¿cuándo subes la fraction y en cuánto? Esperado: solo cuando el log del planificador muestre un pool lleno y retracciones, en pasos de 0.02; encuentra el límite superior en staging con tus prompts más largos, corre producción uno o dos pasos por debajo, y bájalo cuando los prompts largos fallen con errores de out-of-memory en attention.

## Respuestas incorrectas

- "Un token usage de 0.05 significa que el servidor estaba lejos de estar lleno." Significa que el pool estaba casi vacío; el pool ya había tomado la memoria y las activaciones fuera de él se quedaron sin ella, así que un pool vacío y un crash por out-of-memory fueron el mismo evento.
- "Sube la fraction para que el pool sea más grande y el crash desaparezca." El crash vino de memoria fuera del pool; una fraction más grande le quita más a las activaciones y a los otros programas, y 0.4 fue lo que lo arregló.
- "La fraction automática está calibrada, así que déjala." Asume que la máquina le pertenece al motor; en una máquina compartida la instantánea al arranque no aguanta toda la vida del servidor, y cuando la capacidad no se puede leer se vuelve 0.95 y falla en el primer prefill.
- "La línea del pool te dice la memoria que usa el servidor." El pool es la parte más grande y no el todo; un reporte midió de 25 a 40 GB de asignaciones de vida corta fuera de la contabilidad, del autotuner y del graph capture.

## Enseñado en

[--mem-fraction-static and startup sizing](../../../manuals/sglang-101/sections/3-2-mem-fraction-static-and-startup-sizing.md) tiene el log del crash, la fórmula y los arranques en la GB10.