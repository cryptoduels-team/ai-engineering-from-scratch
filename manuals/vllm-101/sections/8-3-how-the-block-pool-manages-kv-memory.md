# Cómo el block pool maneja la memoria KV

> Esta página explica los bloques con clave de hash, la evicción, y los grupos KV para modelos híbridos.

vLLM empezó como un paper sobre una idea: guardar la caché KV en bloques de tamaño fijo, igual que un sistema operativo guarda memoria en páginas. Al terminar esta sección puedes explicar cómo vLLM vuelve a encontrar un bloque para un prefijo repetido. También puedes decir qué bloque sale primero.

## Bloques, no un buffer por petición

Al arrancar, vLLM divide la caché KV en bloques de 16 tokens y los mantiene a todos en un solo pool. Una petición recibe bloques de a uno a medida que crece. Sus bloques no necesitan estar juntos en memoria. Una tabla pequeña mapea las posiciones de tokens de la petición a números de bloque.

Esto elimina los dos desperdicios de un buffer por petición. Ninguna memoria queda reservada para una longitud que la petición nunca alcanza. No se forman huecos entre peticiones de distintas longitudes. El paper original llamó a esto PagedAttention.

## Volver a encontrar un prefijo

Cuando un bloque se llena, vLLM calcula un hash de sus tokens junto con el hash del bloque anterior. La cadena significa que un hash nombra un prefijo completo, no solo 16 tokens. El hash también cubre otras entradas que cambian las claves y los valores. Estas son el adaptador LoRA, las imágenes en el prompt, y una salt opcional por petición.

Una petición nueva calcula la misma cadena de hashes sobre su prompt. El engine busca cada hash en un mapa y se detiene en el primer fallo. Cada bloque antes del fallo es un acierto, y sus tokens no necesitan cómputo. Solo se guardan en caché bloques completos, así que la última parte de un prompt de menos de 16 tokens siempre se calcula.

Desde la versión 0.11, el hash es SHA-256 por defecto. Existe un hash más rápido como opción, pero la documentación advierte que una colisión podría regresar las entradas de caché equivocadas, o filtrar datos entre inquilinos.

```figure
id: fig-8-3
kind: structure
title: el block pool
claim: La caché KV es un solo pool de bloques de 16 tokens que las peticiones toman en cualquier orden, mapeado por una tabla de bloques por petición.
caption: Los bloques de color pertenecen a la petición del mismo color. Los bloques discontinuos están libres. Del código fuente de vLLM en v0.31.0.
```

## Evicción

Un bloque que ninguna petición usa pasa a una lista de libres, y conserva su hash. Una petición posterior con el mismo prefijo aún puede usarlo. Cuando vLLM necesita un bloque nuevo, toma el bloque al inicio de la lista de libres, que es el que lleva más tiempo sin usar. Solo entonces el contenido viejo desaparece.

Así que la caché es el pool. No existe una memoria de caché separada, y un servidor ocupado conserva menos prefijos viejos que uno inactivo.

## Los modelos híbridos tienen grupos

Un modelo con capas de ventana deslizante o de espacio de estados no conserva una entrada por token en cada capa. El engine pone cada tipo de capa en su propio grupo. Cada grupo tiene su propio tamaño de página y su propia regla para un acierto de caché. Una capa de ventana deslizante, por ejemplo, solo necesita los bloques dentro de la última ventana. Los grupos comparten un solo pool. [La página de contextos largos](#s-serve-long-contexts-and-hybrid-models) cubre lo que esto significa para tu configuración.

```takeaways
- La caché KV es un solo pool de bloques de 16 tokens que las peticiones toman a medida que crecen.
- Una cadena de hashes encuentra un prefijo repetido, bloque por bloque.
- El bloque sin usar por más tiempo sale primero, y solo cuando se necesita un bloque nuevo.
```

Sources: the vLLM source at v0.31.0 (vllm/v1/core/kv_cache_manager.py, vllm/v1/core/block_pool.py, vllm/v1/core/kv_cache_utils.py, vllm/config/cache.py), vLLM documentation at v0.31.0 (docs/design/prefix_caching.md, docs/design/hybrid_kv_cache_manager.md), the PagedAttention paper (SOSP 2023).