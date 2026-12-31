# Deja async scheduling encendido

> Async scheduling viene encendido por defecto para la mayoría de los modelos de generate, y unas cuantas configuraciones lo apagan sin un error.

Leíste sobre async scheduling y quieres saber si debes fijarlo. Al terminar esta sección puedes comprobar si tu servidor corre con él, y nombrar las configuraciones que lo apagan.

**Nuestro resultado:** en una L4 con throttle, apagar async scheduling hizo que un usuario fuera unos 3 por ciento más lento por token. Trátalo como un resultado sin confirmar, porque el clock estaba bajo y teníamos dos semillas.

## Sepa qué hace

Sin async scheduling, cada paso corre en orden. El scheduler elige un lote, la GPU lo corre, y el scheduler lee el resultado antes de elegir el siguiente lote. Mientras el scheduler trabaja, la GPU espera.

Con async scheduling, el scheduler elige el siguiente lote mientras la GPU aún corre el actual. Cuenta los tokens todavía no muestreados como placeholders, así que no agenda una petición más allá de su límite de tokens. La GPU pasa menos tiempo inactiva entre pasos. [La página de Model Runner V2](#s-what-model-runner-v2-changed) explica por qué el nuevo model runner hace esto posible.

## Sepa cuándo está encendido

En vLLM 0.31.0, la configuración tiene tres valores. `--async-scheduling` la enciende, `--no-async-scheduling` la apaga, y sin flag dejas que vLLM decida. Cuando no fijas ningún flag, vLLM la enciende salvo que, entre otros casos, se cumpla uno de estos:

- El modelo es un modelo de pooling, como un modelo de embeddings.
- El método de especulación es n-gram, suffix, Medusa, o MLP speculator. Los métodos EAGLE, MTP, DFlash, y DSpark, el método n-gram de GPU, y un modelo draft la mantienen encendido.
- Pipeline parallelism está encendido y corre el model runner anterior.
- El executor no lo soporte.

En esos casos, vLLM la apaga. Para la mayoría escribe una advertencia en el log, pero para un modelo de pooling solo una línea de debug. El servidor corre, así que el cambio es fácil de pasar por alto. Lee el log de arranque después de agregar un método de especulación o de cambiar el layout de paralelismo.

## Ve en qué se diferencian dos ejecuciones de una configuración

Corrimos la barrida de carga de la L4 dos veces el 2026-10-21 con `Qwen/Qwen3-8B`, en [la sesión a clock completo](#l4-sessions). Una ejecución no tenía flag, y uno tenía `--async-scheduling`. Para este modelo sin especulación, el flag fija lo que el valor por defecto ya fija. Así que las dos ejecuciones son la misma configuración.

Las dos ejecuciones diferieron en máximo 1.8 por ciento de salida y 0.8 por ciento de tiempo por token. Sus rangos de semillas se solaparon en toda concurrencia. Así que en esta tarjeta, una brecha de unos pocos puntos porcentuales entre dos configuraciones es variación entre ejecuciones. Solo no lo es cuando los rangos de semillas se separan. [Las notas de laboratorio](#s-ref-lab-notes) tienen la tabla completa bajo las configs `vllm-b` y `vllm-async`.

## Ve cuánto cuesta apagarlo

**Medimos** `--no-async-scheduling` contra el valor por defecto en [la sesión de GPU compartida](#l4-sessions) de nuestro nodo L4 el 2026-10-22, con `Qwen/Qwen3-8B`. Esa GPU tenía un pool de 2,928 tokens, así que probamos 1 y 4 usuarios.

| Usuarios, sesión de GPU compartida en la L4 | Mediana de TPOT, on / off | Salida tok/s, on / off | Reloj SM mediano, on / off | Semillas, on / off |
|---|---|---|---|---|
| 1 | 241.7 / 249.6 ms | 3.98 / 3.87 | 375 / 368 MHz | 2 / 2 |
| 4 | 272.6 / 277.2 ms | 13.02 / 12.85 | 428 / 450 MHz | 2 / 1 |

Con un usuario, el tiempo por token subió 3.3 por ciento con async scheduling apagado, y los rangos de semillas no se solaparon. Esa brecha es más grande que el 0.8 por ciento en que diferieron dos ejecuciones de una configuración. Pero medimos esa variación en la otra GPU a clock completo. Con cuatro usuarios, subió 1.7 por ciento, con una sola semilla.

La GPU corrió entre 368 y 450 MHz, muy por debajo de su clock completo. Las ejecuciones con async scheduling apagado con un usuario tenían un clock 2 por ciento más bajo, cerca del tamaño del efecto. Así que lee esto como un resultado sin confirmar. La ganancia es pequeña en estos tamaños de lote, y no la probamos a clock completo ni a alta concurrencia.

## Decide

No fijes ningún flag, y deja que vLLM elija. Si agregas un método de especulación o pipeline parallelism, lee el log para ver la advertencia. Si aparece la advertencia, mide el tiempo por token con y sin la función, porque pierdes async scheduling junto con la función.

```takeaways
- No fijes ningún flag, y deja que vLLM encienda async scheduling.
- Lee el log de arranque para ver la advertencia después de agregar especulación o pipeline parallelism.
- Trata una brecha pequeña con rangos de semillas solapados como variación entre runs.
```

Sources: capture/gpu/summary/l4.json (load.vllm-b, load.vllm-async, load.vllm), capture/gpu/summary/l4-gpu1.json (load.vllm-fast-b, load.vllm-no-async), the vLLM source at v0.31.0 (vllm/config/scheduler.py, vllm/config/vllm.py, vllm/v1/core/sched/async_scheduler.py), vLLM documentation at v0.31.0 (docs/design/model_runner_v2.md).