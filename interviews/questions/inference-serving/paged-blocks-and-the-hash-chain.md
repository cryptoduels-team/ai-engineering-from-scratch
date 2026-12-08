---
id: paged-blocks-and-the-hash-chain
title: Why the KV cache is a pool of 16-token blocks
card: inference-serving
kind: concept
level: 2
roles: [inference-engineer]
rounds: [ml-depth, system-design]
tags: [kv-cache, paged-attention, block-table, prefix-cache, preemption]
minutes: 8
lessons: [phases/17-infrastructure-and-production/04-vllm-serving-internals]
manuals: [vllm-101#s-how-the-block-pool-manages-kv-memory, vllm-101#s-why-one-token-budget-replaces-a-prefill-phase]
practice: []
cheatsheet: []
related: []
updated: 2026-11-03
---

Explica cómo vLLM mantiene la KV caché en memoria GPU. ¿Por qué no le da a cada request su propio buffer, cómo reconoce un prompt que ya ha visto, y qué pasa cuando la memoria se agota?

## Respuesta corta

La KV caché es un pool de bloques de 16 tokens, y un request toma bloques de a uno a medida que crece, mapeados por una pequeña block table. Un buffer por request desperdicia memoria dos veces: en longitud que el request nunca alcanza, y en brechas entre requests de tamaños diferentes. Cada block lleno recibe un hash que se encadena con el hash del block anterior, de modo que un hash nombra un prefijo entero, y un request nuevo camina su cadena y se detiene en el primer miss. Cuando no hay ningún block libre, el scheduler preempta el request más nuevo y lo computa de nuevo más tarde.

## Respuesta completa

### Bloques, no buffers

En el arranque vLLM parte la caché en bloques de 16 tokens y los mantiene todos en un pool. Los bloques de un request no necesitan estar uno junto al otro. Una block table mapea las posiciones de tokens del request a números de block. El paper original llamó a esto PagedAttention, por la forma en que un sistema operativo pagea la memoria.

La lección da el tamaño del desperdicio que esto remueve. Un allocador clásico que reserva la longitud completa para cada request pierde 60 a 80 por ciento de la memoria a fragmentación. Con bloques el desperdicio se queda bajo 4 por ciento. Para un modelo 70B a 8192 tokens, una secuencia reservada es de unos 1.25 GB en BF16, y un request que usa 1500 tokens desperdicia cerca del 82 por ciento de ella.

### La cadena de hashes

Cuando un block se llena, vLLM hashea sus tokens junto con el hash del block anterior. La cadena significa que un hash nombra un prefijo entero, no solo 16 tokens. El hash también cubre los otros inputs que cambian las keys y los values: el adaptador LoRA, las imágenes en el prompt, y una salt opcional por request. Un request nuevo computa la misma cadena sobre su prompt y busca cada hash en un mapa. Cada block antes del primer miss es un hit y no necesita cómputo. Solo los bloques llenos se cachean, así que la cola de un prompt por debajo de 16 tokens siempre se computa.

Desde la versión 0.11 el hash es SHA-256 por defecto. Existe un hash más rápido, y la documentación advierte que una colisión podría devolver los bloques equivocados o filtrar datos entre tenants.

### Eviction

Un block que ningún request usa va a una free list y conserva su hash. Un request posterior con el mismo prefijo aun puede usarlo. Cuando vLLM necesita un block nuevo, toma la cabeza de la free list, el block usado hace más tiempo. Solo entonces desaparece el contenido viejo. Así que la caché es el pool: no existe una memoria de caché separada, y un servidor ocupado conserva menos prefijos viejos que uno ocioso.

### Cuando la memoria se agota

Un request en corrida necesita un block nuevo cada 16 tokens. Si no hay ninguno libre, el scheduler preempta un request. Bajo la política default de primero-que-llega escoge el request en corrida más nuevo, libera todos sus bloques, y lo pone de vuelta al frente de la cola de espera. Cuando el request corre de nuevo, vLLM computa sus tokens de nuevo desde el inicio. Versiones anteriores podían copiar bloques a memoria CPU y de vuelta; el engine actual solo recomputa, porque la documentación lo juzga más barato. El costo se ve como un tiempo más largo para el request preemptado y en el contador `vllm:num_preemptions`.

### Modelos híbridos

Un modelo con capas de sliding-window o de espacio de estado no mantiene una entrada por token en cada capa. Cada tipo de capa recibe su propio grupo con su propio tamaño de página y su propia regla de hit. Los grupos comparten un pool.

## Seguimientos

- **Nivel 2:** Cada request empieza con los mismos 25 tokens. ¿Cuántos de ellos vienen de la caché? Esperado: 16, un block lleno; los últimos 9 tokens se computan en cada request porque solo los bloques llenos se cachean.
- **Nivel 3:** Dos tenants envían el mismo system prompt. ¿Qué puede aprender uno del otro, y qué campo lo detiene? Esperado: comparten bloques, así que el timing de un tenant puede revelar lo que envió el otro; una cache_salt por tenant entra al hash, de modo que los dos nunca comparten un block.
- **Nivel 4:** Bajo la política default, ¿qué request preempta vLLM cuando no hay ningún block libre, y cuál es su costo? Esperado: el request en corrida más nuevo; todos sus bloques se liberan, va a la cabeza de la cola de espera, y sus tokens se computan de nuevo desde el inicio, lo cual registra el contador de preemption.

## Respuestas incorrectas

- "vLLM hace swap de los requests preemptados a memoria CPU." Versiones anteriores podían; el engine actual solo recomputa, porque la documentación juzga el recompute más barato, y el costo se ve en el tiempo de ese request y en el contador de preemption.
- "La caché de prefijo tiene su propio presupuesto de memoria." La caché es el pool; un block liberado conserva su hash en la free list hasta que se necesita un block nuevo, así que un servidor ocupado conserva menos prefijos viejos que uno ocioso.
- "El hash de un block cubre solo sus propios 16 tokens." Está encadenado con el hash del block anterior, de modo que un hash nombra un prefijo entero, y también cubre el adaptador, las imágenes y la salt.

## Enseñado en

[How the block pool manages KV memory](../../../manuals/vllm-101/sections/8-3-how-the-block-pool-manages-kv-memory.md) explica el pool, [la sección del presupuesto de tokens](../../../manuals/vllm-101/sections/8-2-why-one-token-budget-replaces-a-prefill-phase.md) cubre la preemption, y [la lección de internos del engine de servicio](../../../phases/17-infrastructure-and-production/04-vllm-serving-internals/docs/en.md) da los números de fragmentación.