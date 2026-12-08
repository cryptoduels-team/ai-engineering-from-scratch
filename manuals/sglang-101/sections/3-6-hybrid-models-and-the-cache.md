# Modelos híbridos y la caché

> Las capas de ventana deslizante y Mamba guardan un estado que un árbol a nivel de token no puede dividir en cualquier posición, así que los modelos híbridos son donde se sientan muchos de los fallos de caché reportados en v0.5.22.

Un equipo sirve un modelo híbrido que mezcla capas de atención lineal con capas de atención completa. Activan HiCache y corren veinte peticiones que aciertan el nivel host. Las veinte respuestas son fluidas y están sobre el tema de un prompt distinto. El bloque de uso reporta cached tokens completos, y nada en los logs los advierte.

Al terminar esta sección puedes decir por qué los modelos híbridos rompen la imagen simple de [el árbol radix](#s-radixcache). También puedes probar la caché en tu modelo antes de que tus usuarios la prueben por ti.

## Tres tipos de estado de capa

El árbol radix de [la sección 3.3](#s-radixcache) funciona porque la atención completa guarda una clave y un valor por token. Un prefijo en caché de cualquier longitud es válido, así que el árbol puede dividir un nodo en cualquier token. Otros dos tipos de capa rompen esa regla.

**Atención de ventana deslizante (SWA):** atención que lee solo los últimos unos miles de tokens. Una capa SWA necesita solo la ventana, así que SGLang mantiene un pool más pequeño para las capas SWA y descarta el KV que sale de la ventana. Un prefijo en caché solo es útil donde el KV de la ventana todavía existe.

**Capa Mamba:** una capa de espacio de estados o atención lineal que guarda un estado recurrente de tamaño fijo por secuencia, actualizado token por token. El estado en el token 2,000 resume los 2,000 tokens. No se puede recortar hasta el token 1,500. Un prefijo solo puede reanudar donde SGLang guardó una instantánea del estado.

Nuestro modelo de captura no tiene ninguno de los dos. El log de arranque lo dice.

```listing
title: un modelo con solo capas de atención completa
source: capture/out/server-default.log
lang: text
note: Dos líneas del log de arranque de la configuración por defecto.
---
[2026-10-16 13:58:06] Tree cache initialized: source=default impl=UnifiedRadixCache hybrid_swa=False hybrid_ssm=False hicache_attached=False
…
[2026-10-16 13:58:08] Attention KV pool initialized: pool_size=181574 (buffer size 181575 incl. padding slot 0), 28 full-attention layers (0 sliding-window layers stay per-request), 8 kv_heads, 128 head_dim
```

Lee estas dos líneas en tu propio modelo primero. `hybrid_swa=True` o `hybrid_ssm=True` significa que todo lo de esta sección se aplica a ti.

## Cómo maneja SGLang cada tipo

`UnifiedRadixCache` mantiene un árbol con un componente para cada tipo de estado {{code}}. Cada nodo guarda datos del componente de atención completa y, cuando se necesite, de los componentes SWA y Mamba. Una coincidencia avanza solo mientras todos los componentes estén de acuerdo en que el estado en esa posición es válido.

Para SWA, el árbol guarda un marcador donde se descartó el KV de la ventana, y una coincidencia se detiene en el marcador. `--swa-full-tokens-ratio` fija el tamaño del pool SWA contra el pool completo. Su valor por defecto es `None`, y las anulaciones específicas del modelo lo fijan. La anulación de DeepSeek-V4 la fija en 0.1 {{code}}.

Para Mamba, el árbol guarda instantáneas de estado en algunos nodos y copia una instantánea cuando una petición la reutiliza. `--mamba-radix-cache-strategy` elige cómo SGLang guarda instantáneas: `auto` por defecto, `no_buffer`, `extra_buffer`, o `extra_buffer_lazy` {{code}}. `--mamba-track-interval` fija cada cuánto guarda decode una instantánea, cada 256 tokens por defecto.

```figure
id: fig-3-6
kind: tree
title: un prefijo de Mamba solo reanuda en una instantánea
claim: Una petición nueva que coincide con 1,800 tokens de un modelo Mamba reanuda desde la última instantánea en 1,792 tokens, y hace prefill de 8 tokens.
caption: Lee desde la raíz hacia abajo. Las instantáneas cada 256 tokens de decode siguen el valor por defecto de --mamba-track-interval. Los conteos de tokens son un ejemplo, no una captura.
```

## Qué sale mal, en los issues

Muchos bugs de caché reportados en v0.5.22 involucran modelos híbridos. Nosotros no corrimos un modelo híbrido. Estos cuatro issues muestran el rango.

1. **Una respuesta incorrecta de un acierto del nivel host.** El issue #39830 es la historia de apertura de esta sección {{issue #39830}}. Un modelo híbrido de atención lineal con HiCache dio respuestas fluidas a un prompt distinto en 20 de 20 aciertos del nivel host. Las peticiones en frío y los aciertos en GPU eran correctos.
2. **Cero reutilización para un prompt idéntico.** En el issue #22935, la coincidencia de un prompt repetido termina dentro de una arista, y la división de nodo crea un nodo sin estado de Mamba {{issue #22935}}. La coincidencia se detiene en el último nodo con estado, así que el prompt idéntico no reutiliza nada.
3. **Una estrategia que vuelve el primer token 4.7 veces más lento.** En el issue #37834, una opción forzaba la estrategia `no_buffer` {{issue #37834}}. La instantánea quedaba en una profundidad que las peticiones posteriores no podían alcanzar. En una carga de recuperación la tasa de aciertos cayó de 88.2 a 65.9 por ciento. El tiempo medio al primer token subió de 226 ms a 1,063 ms.
4. **Un valor por defecto que ralentizó decode.** El issue #36131 reporta un nuevo valor por defecto que libera los slots SWA fuera de la ventana {{issue #36131}}. Redujo el rendimiento de decode de un solo stream para modelos híbridos SWA en DGX Spark y Thor.

## Nuestra posición: prueba la caché en un modelo híbrido antes de confiar en él

En un modelo de atención completa, un acierto de caché incorrecto es lo bastante raro como para dejar la caché activada y seguir. En un modelo híbrido, corre tres comprobaciones antes de producción. Cada una toma minutos.

1. **Corrección.** Envía los mismos prompts en frío, con un acierto en GPU, y, si usas HiCache, con un acierto del nivel host. Compara las salidas a temperatura 0. Corre `--kv-canary log` durante la prueba, que revisa los slots de KV en busca de corrupción y mantiene el servidor corriendo {{code}}.
2. **Reutilización.** Repite un prompt y lee `#cached-token`. Un prompt idéntico que muestra un conteo pequeño tuvo el problema de división de nodo del issue #22935.
3. **Latencia.** Mide el tiempo al primer token con `--mamba-radix-cache-strategy auto` y con la estrategia que recomienda tu guía de despliegue. Conserva la más rápida solo si la tasa de aciertos se mantiene.

Luego lee los issues abiertos de tu familia de modelos antes de cada actualización. Entre 2026-09-01 y el tag de v0.5.22, unos 330 commits tocaron el código de caché en `python/sglang/srt/mem_cache`. En modelos híbridos, una nueva versión puede corregir uno de estos bugs y agregar otro.

```takeaways
- Lee hybrid_swa y hybrid_ssm en el log de arranque para cada modelo nuevo.
- Compara las salidas en frío, con acierto en GPU, y con acierto en host a temperatura 0 antes de producción.
- Corre --kv-canary log durante las pruebas de caché en modelos híbridos.
- Revisa que un prompt idéntico muestre un conteo de cached-token alto.
- Lee los issues de caché abiertos de tu familia de modelos antes de cada actualización.
```

Sources: python/sglang/srt/mem_cache/unified_radix_cache.py, python/sglang/srt/mem_cache/unified_cache/components/README.md, python/sglang/srt/arg_groups/fields/exec_.py (mamba_radix_cache_strategy, mamba_track_interval), python/sglang/srt/arg_groups/fields/schedule.py (swa_full_tokens_ratio), python/sglang/srt/arg_groups/model_overrides/deepseek_v4.py, python/sglang/srt/arg_groups/fields/observability.py (kv_canary) at v0.5.22, capture/out/server-default.log, issues #39830, #22935, #37834, and #36131; the GitHub commit list for path python/sglang/srt/mem_cache since 2026-09-01 at tag v0.5.22 (333 commits, counted 2026-10-22)