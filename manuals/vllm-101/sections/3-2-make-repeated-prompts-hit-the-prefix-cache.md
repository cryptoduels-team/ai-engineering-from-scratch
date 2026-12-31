# Haz que los prompts repetidos acierten en la caché de prefijos

> La caché de prefijos viene encendida por defecto, y solo paga cuando la parte compartida del prompt viene primero.

Cada petición repite el mismo system prompt largo. Al terminar esta sección puedes ordenar un prompt para que la caché acierte, y probar el acierto con una métrica.

**Nuestro resultado:** en nuestra L4, la caché mantuvo el primer token cerca de 400 ms en cada longitud de prefijo. Sin ella, el primer token tomó 1,213 ms con 1,024 tokens compartidos.

## Ve lo que ahorra la caché

La caché de prefijos viene encendida por defecto en vLLM 0.31.0. Corrimos la misma carga con ella encendida y apagada en la L4 con `Qwen/Qwen3-8B`. Cada ejecución envió 4 grupos de 16 prompts a 8 usuarios. Los prompts de un grupo compartían un system prompt de la longitud de la tabla. Cada prompt agregaba después una pregunta de 128 tokens y pedía 64 tokens de vuelta.

| Tokens del prompt compartido, sesión L4 a clock completo | TTFT mediano, caché encendida | TTFT mediano, caché apagada | Salida tok/s, encendida / apagada |
|---|---|---|---|
| ninguno | 408 ms | 392 ms | 113.8 / 113.6 |
| 256 | 488 ms | 753 ms | 111.5 / 99.1 |
| 1,024 | 396 ms | 1,213 ms | 106.0 / 70.9 |
| 2,048 | 410 ms | 2,550 ms | 100.2 / 46.6 |
| 4,096 | 375 ms | 13,353 ms | 86.8 / 19.6 |

Con la caché encendida, el primer token tomó unos 400 ms en cada longitud de prefijo. Con la caché apagada, el primer token creció con la parte compartida, porque cada petición computaba todo el prompt de nuevo.

Lee las últimas dos filas con cuidado. Sin la caché, la GPU hizo throttle. El reloj mediano cayó a 1,035 MHz con 2,048 tokens y a 675 MHz con 4,096 tokens. La comparación más limpia es la fila de 1,024 tokens, donde ambas ejecuciones mantuvieron 1,410 MHz o más. Allí la caché recortó el primer token unas 3 veces y dio 50 por ciento más salida. Las ejecuciones con la caché encendida fueron el 2026-10-17 y 2026-10-18, y las ejecuciones con ella apagada el 2026-10-21.

El log del servidor reporta la tasa de aciertos cada pocos segundos:

```listing
title: la caché de prefijos en medio de un run con prefijo compartido
source: capture/gpu/out-l4/server-h2h-prefix-vllm.log
lang: text
note: El 87 por ciento de los tokens del prompt vino de la caché.
---
INFO 10-18 00:43:16 [loggers.py:320] Engine 000: Avg prompt throughput: 231.0 tokens/s, Avg generation throughput: 93.6 tokens/s, Running: 8 reqs, Waiting: 0 reqs, GPU KV cache usage: 77.2%, Prefix cache hit rate: 87.2%
```

```figure
id: fig-3-2b
kind: chart
title: la caché encendida y apagada
claim: Con la caché de prefijos encendida, el primer token se mantuvo cerca de 400 ms en cada longitud compartida en nuestra L4.
caption: Lee la escala log con cuidado: cada línea de la cuadrícula es unas tres veces la de abajo. Las bandas abarcan tres runs. De capture/gpu/summary/l4.json.
```

## Pon la parte compartida primero

La caché compara un prompt desde su primer token, un bloque de 16 tokens a la vez. Se detiene en el primer bloque que difiere. Así que un acierto de caché necesita los mismos tokens al inicio del prompt, en el mismo orden.

1. Pon primero las partes que nunca cambian: el system prompt, las definiciones de las herramientas, y las instrucciones fijas.
2. Pon después las partes que cambian poco, como los documentos de una sesión.
3. Pon al final las partes que cambian en cada petición: la pregunta del usuario, la hora, y el ID de la petición.

Un timestamp o un ID cerca del inicio del prompt cambia el primer bloque, y todos los bloques posteriores fallan. Revisa también tu plantilla de chat. Algunas plantillas ponen la fecha en el system prompt.

vLLM guarda en caché solo bloques completos. Una parte compartida de 20 tokens da un bloque en caché de 16, y los últimos 4 tokens siempre se calculan.

```figure
id: fig-3-2
kind: structure
title: un acierto de prefijo
claim: Una petición nueva reusa bloques en caché desde el inicio de su prompt y se detiene en el primer bloque que difiere.
caption: Lee primero la fila de arriba, luego la fila de abajo. Los bloques punteados se calculan de nuevo. Del código fuente de vLLM en 0.31.0.
```

## Mantén separados a los inquilinos

Dos usuarios con el mismo prefijo de prompt comparten bloques en caché. Eso ahorra cómputo, y también deja que el timing de un usuario revele qué envió otro. Para mantener separados a los inquilinos, envía un campo `cache_salt` con cada petición. Las peticiones con salts diferentes nunca comparten bloques. El adaptador LoRA también es parte de la clave del bloque, así que dos adaptadores nunca comparten bloques.

## Prueba el acierto

Lee dos contadores de `/metrics`:

```bash
curl -s localhost:8000/metrics | grep -E "^vllm:prefix_cache_(queries|hits)"
```

Los hits divididos entre las queries es tu tasa de aciertos. Para un prompt, envía el mismo prompt largo dos veces y compara el segundo primer token con el primero.

Si la tasa de aciertos es baja, la causa es casi siempre el orden del prompt. Un pool lleno es la siguiente causa, porque la caché conserva los bloques viejos solo hasta que una petición activa necesita la memoria.

```takeaways
- En nuestra L4, la caché de prefijos por defecto mantuvo el primer token cerca de 400 ms. Fue en cada longitud de prefijo.
- Pon la parte compartida del prompt primero y la parte que cambia al final.
- Usa cache_salt para mantener separados a los inquilinos.
- Prueba el acierto con los contadores de la caché de prefijos, no con una suposición.
```

Sources: capture/gpu/summary/l4.json (prefix.vllm, prefix.vllm-no-prefix-cache), capture/gpu/out-l4/server-h2h-prefix-vllm.log, capture/gpu/out-l4/server-h2h-prefix-vllm-no-cache.log, vLLM documentation at v0.31.0 (docs/design/prefix_caching.md), the vLLM source at v0.31.0 (vllm/v1/core/kv_cache_utils.py, vllm/config/cache.py).
