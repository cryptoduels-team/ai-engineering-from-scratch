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

Explica cómo vLLM mantiene la caché KV en memoria GPU. ¿Por qué no le da a cada solicitud su propio buffer, cómo reconoce un prompt que ya ha visto, y qué pasa cuando la memoria se agota?

## Respuesta corta

La caché KV se divide en bloques de 16 tokens, y cada solicitud recibe un bloque adicional a medida que crece, mapeados por una pequeña block table. Un buffer por solicitud desperdicia memoria dos veces: en longitud que la solicitud nunca alcanza, y en brechas entre solicitudes de tamaños diferentes. Cada bloque lleno recibe un hash que se encadena con el hash del bloque anterior, de modo que un hash nombra un prefijo entero, y una solicitud nueva camina su cadena y se detiene en el primer miss. Cuando no hay ningún bloque libre, el planificador desaloja por preempta la solicitud más nueva y la computa de nuevo más tarde.

## Respuesta completa

### Bloques, no buffers

En el arranque vLLM parte la caché en bloques de 16 tokens y los mantiene todos en un espacio de caché. Los bloques de una solicitud no necesitan estar uno junto al otro. Una block table mapea las posiciones de tokens de la solicitud a números de block. El paper original llamó a esto PagedAttention, por la forma en que un sistema operativo pagea la memoria.

La lección da el tamaño del desperdicio que esto remueve. Un allocador clásico que reserva la longitud completa para cada solicitud pierde 60 a 80 por ciento de la memoria a fragmentación. Con bloques el desperdicio se queda bajo 4 por ciento. Para un modelo 70B a 8192 tokens, una secuencia reservada es de unos 1.25 GB en BF16, y una solicitud que usa 1500 tokens desperdicia cerca del 82 por ciento de ella.

### La cadena de hashes

Cuando un block se llena, vLLM calcula el hash de sus tokens junto con el hash del block anterior. La cadena significa que un hash nombra un prefijo entero, no solo 16 tokens. El hash también cubre los otros inputs que cambian las claves y los valores: el adaptador LoRA, las imágenes en el prompt, y una salt opcional por solicitud. Una solicitud nueva computa la misma cadena sobre su prompt y busca cada hash en un mapa. Cada bloque antes del primer miss es un acierto y no necesita cómputo. Solo los bloques llenos se almacenan en caché, así que la cola de un prompt por debajo de 16 tokens siempre se computa.

Desde la versión 0.11 el hash es SHA-256 por defecto. Existe un hash más rápido, y la documentación advierte que una colisión podría devolver los bloques equivocados o filtrar datos entre tenants.

### Eviction

Un bloque que ninguna solicitud usa va a una free list y conserva su hash. Una solicitud posterior con el mismo prefijo aun puede usarlo. Cuando vLLM necesita un bloque nuevo, toma la cabeza de la free list, el bloque usado hace más tiempo. Solo entonces desaparece el contenido viejo. Así que la caché es el espacio de caché: no existe una memoria de caché separada, y un servidor ocupado conserva menos prefijos viejos que uno ocioso.

### Cuando la memoria se agota

Una solicitud en corrida necesita un bloque nuevo cada 16 tokens. Si no hay ninguno libre, el planificador aplica preemption a una solicitud. Bajo la política por defecto de primero en llegar escoge la solicitud en corrida más nueva, libera todos sus bloques, y la vuelve a poner al frente de la cola de espera. Cuando la solicitud corre de nuevo, vLLM computa sus tokens de nuevo desde el inicio. Versiones anteriores podían copiar bloques a memoria CPU y de vuelta; el motor actual solo recomputa, porque la documentación lo juzga más barato. El costo se ve como un tiempo más largo para la solicitud desalojada y en el contador `vllm:num_preemptions`.

### Modelos híbridos

Un modelo con capas de sliding-window o de espacio de estado no mantiene una entrada por token en cada capa. Cada tipo de capa recibe su propio grupo con su propio tamaño de página y su propia regla de acierto. Los grupos comparten un espacio de caché.

## Seguimientos

- **Nivel 2:** Cada solicitud empieza con los mismos 25 tokens. ¿Cuántos de ellos vienen de la caché? Esperado: 16, un block lleno; los últimos 9 tokens se computan en cada solicitud porque solo los bloques llenos se almacenan en caché.
- **Nivel 3:** Dos tenants envían el mismo prompt del sistema. ¿Qué puede aprender uno del otro, y qué campo lo detiene? Esperado: comparten bloques, así que el timing de un tenant puede revelar lo que envió el otro; una cache_salt por tenant entra al hash, de modo que los dos nunca comparten un block.
- **Nivel 4:** Bajo la política por defecto, ¿qué solicitud desaloja vLLM cuando no hay ningún bloque libre, y cuál es su costo? Esperado: la solicitud en corrida más nueva; todos sus bloques se liberan, va a la cabeza de la cola de espera, y sus tokens se computan de nuevo desde el inicio, lo cual registra el contador de preemption.

## Respuestas incorrectas

- "vLLM hace swap de las solicitudes desalojadas a memoria CPU." Versiones anteriores podían; el motor actual solo recomputa, porque la documentación juzga el recompute más barato, y el costo se ve en el tiempo de esa solicitud y en el contador de preemption.
- "La caché de prefijo tiene su propio presupuesto de memoria." La caché es el espacio de caché; un bloque liberado conserva su hash en la free list hasta que se necesita un bloque nuevo, así que un servidor ocupado conserva menos prefijos viejos que uno ocioso.
- "El hash de un bloque cubre solo sus propios 16 tokens." Está encadenado con el hash del bloque anterior, de modo que un hash nombra un prefijo entero, y también cubre el adaptador, las imágenes y la salt.

## Enseñado en

[How the block pool manages KV memory](../../../manuals/vllm-101/sections/8-3-how-the-block-pool-manages-kv-memory.md) explica el pool, [la sección del presupuesto de tokens](../../../manuals/vllm-101/sections/8-2-why-one-token-budget-replaces-a-prefill-phase.md) cubre la preemption, y [la lección de internos del engine de servicio](../../../phases/17-infrastructure-and-production/04-vllm-serving-internals/docs/en.md) da los números de fragmentación.