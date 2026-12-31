# Evita que los prompts largos detengan a los cortos

> El presupuesto de tokens del lote intercambia el tiempo del primer token contra las brechas entre tokens, así que fíjalo según la latencia que prometes.

Llegan prompts largos y las peticiones cortas se estancan detrás de ellos. Al terminar esta sección puedes elegir un presupuesto de tokens del lote para tu meta de latencia.

**Nuestro resultado:** en nuestro DGX Spark con carga baja, un presupuesto de 16,384 tokens subió el P99 ITL de 574 a 798 ms.

## Conoce el presupuesto

vLLM siempre divide los prompts largos en chunks. En cada paso, los streams activos reciben primero su siguiente token, y un prompt en espera llena el resto del presupuesto. `--max-num-batched-tokens` fija el presupuesto. [La página del token budget](#s-why-one-token-budget-replaces-a-prefill-phase) explica el orden.

Un presupuesto más grande deja que un prompt largo termine su prefill en menos pasos, así que su primer token llega antes. Pero cada uno de esos pasos tarda más, y cada stream activo lo espera. Así que con carga baja, un presupuesto más grande puede dar un primer token más rápido. También da brechas más largas entre tokens.

## Conoce tu valor por defecto

vLLM fija el presupuesto y el tope de peticiones activas desde la memoria de GPU que lee. Los valores por defecto también difieren entre `vllm serve` y la clase `LLM` offline. Otras páginas del manual enlazan a esta tabla.

| Memoria de GPU que lee vLLM | Presupuesto, `vllm serve` | Presupuesto, clase `LLM` | `--max-num-seqs`, ambos |
|---|---|---|---|
| 160 GiB o más | 16,384 | 16,384 | 1,024 |
| 70 GiB o más, pero no una A100 | 8,192 | 16,384 | 1,024 |
| menos, o desconocida | 2,048 | 8,192 | 256 |

Nuestro DGX Spark tiene 121.69 GiB de memoria que comparten la CPU y la GPU. Su log de arranque aún muestra un presupuesto de 2,048, el valor para una GPU pequeña o desconocida. Lee el valor que usa tu servidor antes de cambiarlo. El log de 0.31.0 no imprime el presupuesto bajo su propio nombre. Busca `compile_ranges_endpoints` en la línea de config del engine. El número más grande de esa lista es el presupuesto.

## Ve lo que muestran nuestras ejecuciones

**Medimos** presupuestos de 2,048 y 16,384 tokens en nuestro DGX Spark con `Qwen3-30B-A3B` el 2026-10-21. Los prompts tenían de 1,024 a 4,096 tokens, y cada petición pedía de 64 a 256 tokens. Enviamos peticiones a una tasa fija, con tres semillas por punto.

```figure
id: fig-3-3
kind: chart
title: un presupuesto de tokens más grande con carga baja
claim: A 0.5 peticiones por segundo, un presupuesto de 16,384 tokens subió el P99 ITL de 574 a 798 ms.
caption: Cada barra es la mediana de tres semillas. Los tiempos del primer token de los dos presupuestos overlapan entre semillas. De capture/gpu/summary/gb10.json.
```

| Peticiones por segundo | Presupuesto | TTFT mediano | TPOT mediano | P99 ITL |
|---|---|---|---|---|
| 0.5 | 2,048 | 1,145 ms | 149.3 ms | 574 ms |
| 0.5 | 16,384 | 906 ms | 139.4 ms | 798 ms |
| 1 | 2,048 | 454 ms | 156.5 ms | 405 ms |
| 1 | 16,384 | 477 ms | 156.9 ms | 395 ms |
| 2 | 2,048 | 560 ms | 205.5 ms | 587 ms |
| 2 | 16,384 | 595 ms | 205.1 ms | 586 ms |

A 0.5 peticiones por segundo, el presupuesto más grande subió el P99 ITL un 39 por ciento. Los rangos de las semillas no overlapaban. El primer token llegó antes, pero los rangos de las semillas del primer token overlapaban. Así que el costo es claro, y la ganancia no está confirmada.

El primer token mediano a 0.5 peticiones por segundo fue más lento que a 1 petición por segundo, en ambos presupuestos. Con el presupuesto de 2,048, las tres semillas a 0.5 estaban por encima de 900 ms. Las tres a 1 estaban por debajo de 600 ms. Así que una semilla lenta no lo explica. No encontramos la causa.

A 1 y 2 peticiones por segundo, los dos presupuestos dieron los mismos números dentro de los rangos de las semillas. A esas tasas, más peticiones comparten cada paso, así que un solo prompt largo llena menos del presupuesto.

Lee nuestro resultado como estrecho: dos presupuestos, tres tasas bajas, un modelo, y una máquina. El paper de 2026 "P-PAS: Prefill-Pressure Adaptive Scheduling for Long-Context LLM Serving" encontró que ningún presupuesto fijo único en vLLM era el mejor en toda carga. Un presupuesto grande dio latencia más baja con presión baja. Un presupuesto pequeño ganó cuando varios prefills competían con streams activos. Nosotros no medimos ese cruce.

La ejecución sin flag de presupuesto igualó a la ejecución con 2,048 en cada tasa. Eso coincide con el 2,048 del log de arranque. Todas las ejecuciones mantuvieron un clock mediano de 2,398 a 2,411 MHz.

## Ajústalo

1. Lee el presupuesto que usa tu servidor.
2. Si el P99 ITL es demasiado alto y llegan prompts largos, baja el presupuesto. Prueba 2,048 si tu valor por defecto es más grande.
3. Si el primer token de los prompts largos es demasiado lento y el P99 ITL tiene margen, súbelo.
4. Mide a tu tasa real de peticiones, porque el efecto cambió con la tasa en nuestras ejecuciones.
5. Mide de nuevo cuando cambie tu carga, porque el mejor presupuesto se mueve con la carga.

vLLM también tiene `--long-prefill-token-threshold`. Capa los tokens que recibe un prompt largo en un paso cuando otras peticiones esperan. Viene apagado por defecto, y no lo probamos.

```takeaways
- Con carga baja, un presupuesto más grande puede dar un primer token más rápido. También da brechas más largas entre tokens.
- En nuestro DGX Spark, 16,384 subió el P99 ITL un 39 por ciento con carga baja.
- Lee el presupuesto que usa tu servidor, porque el valor por defecto depende de la memoria que lee vLLM.
- Mide a tu tasa real de peticiones, y de nuevo cuando cambie tu carga.
```

Sources: capture/gpu/summary/gb10.json (mixed.vllm, mixed.vllm-mnbt-2048, mixed.vllm-mnbt-16384), capture/gpu/out-gb10/server-load-vllm.log, the vLLM source at v0.31.0 (vllm/engine/arg_utils.py, vllm/config/vllm.py, vllm/config/scheduler.py, vllm/platforms/cuda.py), the paper P-PAS: Prefill-Pressure Adaptive Scheduling for Long-Context LLM Serving (arXiv 2608.15171, 2026).
