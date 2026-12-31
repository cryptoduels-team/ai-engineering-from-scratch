# Sirve contextos largos y modelos híbridos

> Un contexto largo y un modelo híbrido cambian cada uno cómo cuenta memoria vLLM, y ambos pueden fallar al arrancar por una razón que el error esconde.

Quieres un contexto más largo que el por defecto, o sirves un modelo que mezcla capas de atención. Puede tener capas de ventana deslizante o de espacio de estados. Al terminar esta sección puedes fijar la longitud máxima a propósito y leer qué hace la caché para cada tipo de capa.

No corrimos un modelo de contexto largo ni un modelo híbrido para este manual. Esta página viene de la documentación de vLLM, del código fuente en 0.31.0, y de las notas de versión.

## Fija la longitud máxima a propósito

Si no fijas `--max-model-len`, vLLM toma la longitud de la config del modelo. Para `Qwen/Qwen3-8B` esa son 40,960 tokens. A 144 KiB por token, una petición a esa longitud necesita 5.6 GiB de caché KV. En una GPU de 24 GB, los 16.4 GB de pesos pueden dejar espacio para menos de una petición así. Entonces el arranque falla.

Fija `--max-model-len` al prompt más la respuesta más larga que envíen tus usuarios. El tamaño del pool se queda igual. Un límite más corto solo evita que una petición reclame todo el pool, y deja pasar la comprobación de arranque.

## Comprueba la longitud tras una actualización

Algunos modelos extienden su contexto con un método de escalado como YaRN. En la versión 0.30.0, vLLM cambió su manejo de YaRN para coincidir con la biblioteca Hugging Face Transformers. Para algunos modelos, la longitud que vLLM deriva de la config se volvió más corta. Las notas de versión dan un modelo que pasó de 131,072 a 32,768 tokens.

Tras una actualización, lee la longitud derivada en el log de arranque. Si cambió, fija `--max-model-len` tú mismo, o comprueba que el modelo aún soporte la longitud más larga.

## Sepa cómo un modelo híbrido usa la caché

Un modelo híbrido tiene más de un tipo de capa. vLLM pone cada tipo en su propio grupo de caché KV. La tabla da las reglas para cada grupo.

| Tipo de capa | Qué guarda | Cuándo un prefijo en caché es un acierto |
|---|---|---|
| Atención completa | claves y valores de cada token | cada bloque del prefijo sigue en la caché |
| Ventana deslizante | claves y valores de la última ventana de tokens | los bloques dentro de la última ventana siguen en la caché |
| Espacio de estados, como Mamba | un estado por petición, no una entrada por token | debe existir un estado guardado para ese punto del prompt, y las reglas para guardarlo cambiaron entre versiones |

El diseño de grupos deja a un solo pool servir todos los tipos. También significa que la tasa de aciertos de la caché de prefijos de un modelo híbrido difiere. No es la misma que la de un modelo de atención completa con los mismos prompts.

## Evita los flags eliminados y renombrados

El soporte híbrido cambia rápido. Tres cambios entre 0.29 y 0.32 importan:

- El modo `all` para la caché Mamba quedó obsoleto en 0.30, y hacía que vLLM usara el model runner anterior. La versión 0.32 lo eliminó.
- La versión 0.31 renombró `--enable-mamba-fine-grained-prefix-cache` a `--enable-mamba-shared-prefix-checkpoint`.
- Tras la eliminación del modo `all`, un issue abierto reporta que `--mamba-block-size` no tiene efecto.

Si un modelo híbrido arranca más lento o usa más memoria tras una actualización, comprueba estos flags primero. `--disable-hybrid-kv-cache-manager` apaga los grupos, como prueba de si los grupos causan el problema.

## Comprueba la configuración

Arranca el servidor y lee la línea del pool. Da la concurrencia máxima a tu longitud máxima:

```bash
grep "GPU KV cache size" server.log
```

La línea del pool se imprime solo cuando el arranque tiene éxito. Si el arranque se detiene con el error sobre la caché KV y la longitud máxima, baja `--max-model-len`. Repite hasta que la línea del pool se imprima. Luego lee su concurrencia, y compárala con los usuarios que planeas servir a longitud completa.

```takeaways
- Fija la longitud máxima del modelo a tu petición más larga, no al límite del modelo.
- Lee la longitud derivada tras cada actualización.
- Espera una tasa de aciertos de caché de prefijos distinta en un modelo híbrido. Pruébala con tus prompts.
```

Sources: vLLM documentation at v0.31.0 (docs/design/hybrid_kv_cache_manager.md, docs/configuration/optimization.md), the vLLM source at v0.31.0 (vllm/config/scheduler.py, vllm/config/cache.py), the release notes for v0.30.0, v0.31.0, and v0.32.0, vLLM issue 60838, the model config of Qwen/Qwen3-8B.