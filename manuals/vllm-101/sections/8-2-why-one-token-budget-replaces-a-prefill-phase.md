# Por qué un presupuesto de tokens reemplaza una fase de prefill

> Esta página explica el loop del scheduler, decode primero, y la preemption por recomputación.

La mayoría de las explicaciones del serving de LLM describen una fase de prefill y una fase de decode. El scheduler de vLLM no tiene ninguna de las dos. Al terminar esta sección puedes explicar qué hace el scheduler en un paso. También puedes explicar por qué ese diseño hace que el chunked prefill sea el valor por defecto.

## Una pregunta para cada petición

El scheduler hace la misma pregunta sobre cada petición: ¿cuántos tokens le faltan por calcular a esta petición? Una petición nueva necesita todos sus tokens de prompt. Una petición activa necesita un token, o más con speculative decoding. Un comentario en el código fuente del scheduler dice lo mismo con sus propias palabras. No existe fase de decode ni fase de prefill, solo un conteo de tokens por calcular.

En cada paso, el scheduler tiene un presupuesto de tokens, fijado por `--max-num-batched-tokens`. Para `vllm serve` en una GPU con menos de 70 GiB, como la L4, el valor por defecto es 2,048. Gasta el presupuesto en este orden:

1. Da a cada petición activa los tokens que necesita, hasta el presupuesto.
2. Admite peticiones en espera mientras queden presupuesto y espacio para peticiones activas. `--max-num-seqs` limita las peticiones activas. Para `vllm serve`, el valor por defecto es 256 en una GPU con menos de 70 GiB. Es 1,024 en una más grande que no sea una A100.

Un prompt largo que no cabe en el resto del presupuesto recibe una parte del presupuesto ahora y el resto en pasos posteriores. Eso es chunked prefill. Viene encendido por defecto, porque el diseño del presupuesto no necesita nada más para soportarlo.

```figure
id: fig-8-2
kind: timeline
title: un presupuesto de tokens
claim: Cada paso gasta 2,048 tokens: las peticiones activas reciben primero un token de decode, y un prompt nuevo llena el resto en chunks.
caption: Cada fila es un paso del scheduler. Los chunks de prompt se dibujan a escala, y los bloques de decode se ensanchan para que se puedan ver. El espacio punteado es presupuesto sin usar. Del código fuente de vLLM en 0.31.0.
```

## Por qué va decode primero

Las peticiones activas van primero, así que un usuario que ya ve un stream lo sigue viendo. Un prompt nuevo espera el presupuesto que queda. La documentación de vLLM enuncia el intercambio. Un presupuesto más pequeño da un stream más suave. Uno más grande da un primer token más rápido para prompts largos.

El valor pequeño por defecto de 2,048 es una elección a favor del stream. Las GPUs con 70 GiB o más reciben 8,192, y [la página de prompts largos](#s-keep-long-prompts-from-stalling-short-ones) lista la regla.

## Qué pasa cuando la memoria se agota

Una petición activa necesita un bloque KV nuevo cada 16 tokens. Si no hay ningún bloque libre, el scheduler hace preemption de una petición. Bajo la política por defecto first-come, escoge la petición activa más nueva. Libera todos sus bloques y pone la petición de nuevo al frente de la cola de espera. Cuando la petición corre de nuevo, vLLM calcula sus tokens de nuevo desde el inicio.

Las versiones anteriores de vLLM también podían copiar los bloques a memoria de CPU y volverlos. El engine actual solo recomputa, porque la documentación juzga la recomputación más barata en esta arquitectura. El costo aparece como un tiempo más largo para la petición con preemption, y como el contador `vllm:num_preemptions`.

## Por qué un solo presupuesto

Un solo presupuesto para cada clase de trabajo mantiene simple al scheduler. La caché de prefijos solo baja el conteo de tokens por calcular. Speculative decoding solo sube el conteo para una petición activa. El mismo loop atiende a todos. El costo es que un solo número decide el balance entre el primer token y el stream. Ningún valor único de ese número le sirve a toda carga.

```takeaways
- El scheduler da a cada petición los tokens que aún necesita, desde un presupuesto para cada paso.
- Las peticiones activas reciben el presupuesto primero, así el stream se mantiene suave.
- Cuando la memoria se agota, vLLM libera una petición y la calcula de nuevo después.
```

Sources: the vLLM source at v0.31.0 (vllm/v1/core/sched/scheduler.py, vllm/config/scheduler.py), vLLM documentation at v0.31.0 (docs/configuration/optimization.md).
