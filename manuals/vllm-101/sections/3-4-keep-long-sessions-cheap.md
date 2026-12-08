# Mantén baratas las sesiones largas

> Los turnos viejos no cuestan nada mientras siguen en la caché, y el offload los conserva cuando el pool de GPU está lleno.

Una conversación larga se vuelve más lenta a medida que crece. Al terminar esta sección puedes mantener los turnos anteriores en caché sin un prefill completo.

## Por qué una sesión larga se vuelve lenta

Cada turno de un chat envía la conversación completa de nuevo. Sin caché, el servidor calcula cada turno anterior en cada petición, así que el primer token tarda más con cada turno.

La caché de prefijos elimina ese costo mientras los turnos anteriores siguen en la caché. El turno 10 empieza con los mismos tokens que el turno 9, así que los bloques del turno 9 son un acierto. Solo el mensaje nuevo del usuario y la respuesta necesitan cómputo.

La caché conserva un bloque solo hasta que una petición activa necesita la memoria. En un servidor ocupado, los bloques de un usuario que se pausó un minuto pueden haber desaparecido cuando ese usuario envíe el siguiente turno. La conversación completa se calcula entonces de nuevo.

## Mantén el prompt estable entre turnos

El acierto necesita los mismos tokens en el mismo orden:

- Envía los turnos anteriores exactamente como antes. No los recortes, resumas, ni reformatees entre turnos.
- Mantén el system prompt y la lista de tools iguales durante toda la sesión.
- Si tienes que acortar una conversación, corta turnos completos del medio, no del inicio. Un cambio al inicio hace que cada bloque posterior falle.

## Pasa bloques a memoria del host

Cuando el pool de GPU es demasiado pequeño para conservar sesiones inactivas, vLLM puede copiar bloques a memoria de CPU antes de descartarlos. Una petición posterior los recarga desde la memoria de CPU, lo cual es más rápido que un prefill completo de un contexto largo.

El offload nativo necesita un flag, la memoria de CPU a usar en GiB:

```bash
vllm serve Qwen/Qwen3-8B --kv-offloading-size 32
```

`--kv-offloading-backend` elige la implementación. `native` es el valor por defecto y usa el código en vLLM. `lmcache` usa la biblioteca LMCache, y necesita un proceso separado de servidor LMCache. El offload intercambia memoria de CPU y tiempo de transferencia PCIe por cómputo.

Sin medir en nuestro hardware. No hemos cronometrado una recarga desde memoria de CPU contra un prefill en la L4 ni en la GB10.

## Usa una caché compartida entre servidores

Con varios servidores detrás de un router, el siguiente turno de un usuario puede ir a un servidor que nunca vio los turnos anteriores. Existen dos arreglos. Un router que manda una sesión al mismo servidor conserva el acierto en ese servidor. Un almacén KV compartido, a través de un KV connector como LMCache o Mooncake, deja a cualquier servidor cargar los bloques. [La página de KV connector](#s-how-kv-connectors-move-the-cache) explica el segundo.

## Comprueba la caché de la sesión

Envía el turno 1 de una conversación, luego el turno 2 con el turno 1 al inicio. Lee los contadores de la caché de prefijos antes y después del turno 2:

```bash
curl -s localhost:8000/metrics | grep -E "^vllm:(external_)?prefix_cache_(queries|hits)_total"
```

Durante el turno 2, `vllm:prefix_cache_hits_total` sube en aproximadamente la longitud del turno 1, redondeada hacia abajo a bloques completos de 16 tokens. Comprobamos esto en una L4 con Qwen3-0.6B. El turno 1 tenía 2,182 tokens de prompt. En el turno 2 el contador subió en 2,176, que son 136 bloques completos. Con offload encendido, el log de arranque nombra el connector, `OffloadingConnector` para el backend nativo. Un bloque que volvió desde memoria de CPU cuenta en el contador `vllm:external_prefix_cache_hits_total`.

```takeaways
- La caché de prefijos hace gratis los turnos anteriores mientras sus bloques siguen en el pool.
- Envía los turnos anteriores sin cambios, y nunca cambies el inicio de la conversación.
- Haz offload de bloques a memoria de CPU cuando las sesiones inactivas no caben en el pool de GPU.
```

Sources: the vLLM source at v0.31.0 (vllm/config/cache.py, vllm/config/vllm.py, vllm/v1/kv_offload/base.py, vllm/v1/kv_offload/config.py, vllm/v1/kv_offload/factory.py, vllm/v1/metrics/loggers.py, vllm/distributed/kv_transfer/kv_connector/factory.py), vLLM documentation at v0.31.0 (docs/features/kv_offloading_usage.md, docs/design/prefix_caching.md), capture/gpu/out-l4/livecheck-2026-10-22.txt.