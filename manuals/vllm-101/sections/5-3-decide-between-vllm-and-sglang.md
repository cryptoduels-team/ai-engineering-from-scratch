# Decide entre vLLM y SGLang

> Con un número fijo de usuarios, los dos engines empataron en rendimiento en nuestras máquinas, y la forma del tráfico decidió la latencia.

Estás eligiendo un engine de serving y quieres una medición, no una reputación. Al terminar esta sección puedes emparejar tu tráfico con uno de nuestras ejecuciones lado a lado. También puedes decir hasta dónde llega el resultado.

**Nuestro resultado:** en nuestra L4, el rendimiento empató dentro del 3 por ciento hasta 32 usuarios. En nuestro DGX Spark, la peor brecha de tokens de vLLM fue unas dos veces la de SGLang desde 32 usuarios.

## Sepa qué comparamos

Corrimos vLLM 0.31.0 y SGLang 0.5.22 con sus valores por defecto en dos máquinas:

- Una NVIDIA L4 con `Qwen/Qwen3-8B` en BF16, en [la sesión a clock completo](#l4-sessions). Los dos pools tenían unos 24,100 tokens. Las ejecuciones de carga fueron el 2026-10-17, y las ejecuciones de tasa y de olas el 2026-10-18.
- Un DGX Spark con `Qwen/Qwen3-30B-A3B-Instruct-2507` en BF16. Los pools tenían 234,960 tokens para vLLM y entre 233,303 y 251,910 tokens para SGLang. Cada ejecución de SGLang fue el mismo día que su ejecución de vLLM, 2026-10-21.

Cada punto es la mediana de tres semillas, de [un solo cliente de benchmark](#s-benchmark-your-server-in-15-minutes) para los dos engines. Esto son dos modelos en dos tarjetas. Trata los resultados como una guía de lo que deberías medir, no como una regla.

## Lee el resultado para tu tráfico

| Tu tráfico | Lo que medimos | Elige |
|---|---|---|
| Muchos usuarios a la vez, cerca del límite del pool | Rendimiento empató dentro del 3 por ciento hasta 32 usuarios en la L4. vLLM dio el primer token antes, SGLang dio un stream más suave. | vLLM por el primer token, SGLang por el stream |
| Una tasa fija de peticiones más allá de lo que la GPU puede servir | A 4 peticiones por segundo, vLLM dio 11 por ciento más salida en la L4 | vLLM |
| Prompts de longitud mixta, 16 usuarios a la vez | vLLM tuvo el P99 ITL más bajo en las dos máquinas | vLLM por defecto |
| Prompts de la misma longitud, 16 usuarios a la vez | SGLang tuvo el P99 ITL más bajo en las dos máquinas | SGLang |
| Prompts largos de longitud mixta a una tasa fija, DGX Spark | vLLM tuvo el P99 ITL más bajo a 0.5 peticiones por segundo, SGLang a 2 | mide a tu tasa |
| Prefijos repetidos que caben en el pool | Ambas cachés dieron el primer token a menos de unos 100 ms la una de otra | cualquiera de las dos |
| Un modelo mixture-of-experts en un DGX Spark, muchos usuarios | Rendimiento empató. El P99 ITL de vLLM fue unas dos veces el valor de SGLang desde 32 usuarios. | SGLang por el stream |

## Ve los números detrás de cada fila

**Muchos usuarios a la vez, L4.** A 32 usuarios, vLLM dio 273.9 tok/s y SGLang 271.3. El primer token mediano tomó 1,813 ms en vLLM y 2,871 ms en SGLang. El P99 ITL fue 619 ms en vLLM y 102 ms en SGLang. Con 64 usuarios la salida difería en 6 por ciento. La ejecución de vLLM tenía un clock mediano más bajo, 1,013 contra 1,215 MHz, así que no contamos esa brecha.

Estas ejecuciones no reiniciaron la caché de prefijos. Los corrimos de nuevo con un reinicio a 900 MHz el 2026-10-23, y la dirección se mantuvo. A 32 usuarios el primer token mediano fue de 2.0 a 2.1 s en vLLM y 3.2 s en SGLang. El P99 ITL fue de 668 a 964 ms en vLLM y de 105 a 106 ms en SGLang. Con 16 usuarios fue 522 ms contra 82 ms.

**Una tasa fija, L4.** A 4 peticiones por segundo, vLLM dio 286.6 tok/s y SGLang 257.5. Los rangos de semillas no se solaparon. A 8 peticiones por segundo los rangos se solaparon. Las ejecuciones a 16 peticiones por segundo corrieron por debajo de nuestro piso de clock. Ese es el clock más bajo que aceptamos para una ejecución, así que los dejamos fuera.

**Longitudes mixtas e iguales, las dos máquinas.** Nuestra carga de olas envió 64 prompts con 16 usuarios. La razón de longitudes fija cuánto varían las longitudes de prompt y de salida. [Las notas de laboratorio](#s-ref-lab-notes) la definen. Con longitudes mixtas en la L4, el P99 ITL fue 191 ms en vLLM y 363 ms en SGLang. Con longitudes iguales fue 502 ms en vLLM y 81 ms en SGLang.

El DGX Spark mostró la misma dirección: 188 contra 198 ms con longitudes mixtas, y 394 contra 159 ms con longitudes iguales.

**Mixture of experts, DGX Spark.** Con 64 usuarios, vLLM dio 239.3 tok/s y SGLang 245.1, dentro de la dispersión de las semillas. El P99 ITL fue 528 ms en vLLM y 271 ms en SGLang, y 478 contra 220 ms con 32 usuarios. Los rangos de semillas no se solaparon. El primer token mediano también fue más largo en vLLM en cada carga desde 2 usuarios.

**Prompts largos a una tasa baja, DGX Spark.** Con prompts de unos 1,000 a 4,000 tokens a 0.5 peticiones por segundo, vLLM tuvo el menor P99 ITL: 571 contra 922 ms. A 1 y 2 peticiones por segundo, SGLang tuvo el más bajo. Para esta barrida el pool de SGLang era 7 por ciento más grande que el pool de vLLM. Lee esta fila con cuidado.

```figure
id: fig-5-3
kind: chart
title: rendimiento en la L4
claim: En nuestra L4 con Qwen3-8B, vLLM y SGLang escribieron la misma salida dentro del 3 por ciento hasta 32 usuarios.
caption: Los dos servidores tenían el mismo pool KV. Las bandas cubren tres runs. De capture/gpu/summary/l4.json.
```

```figure
id: fig-5-3b
kind: chart
title: la peor brecha de tokens en la GB10
claim: En nuestro DGX Spark, la brecha de tokens en el percentil 99 de vLLM fue más del doble que la de SGLang con 32 usuarios.
caption: Una línea más alta es un stream más entrecortado. Las bandas cubren tres runs. De capture/gpu/summary/gb10.json.
```

## Decide

Elige primero por las cosas que no cambian con el ajuste:

1. **Soporte del modelo.** Comprueba que tu modelo y su cuantización corran en el engine y en la versión que fijas.
2. **Tiempo de arranque.** En nuestro DGX Spark, vLLM tomó 330 segundos para cargar los 57 GiB de pesos.
3. **Tu hardware.** Un resultado en una L4 o una GB10 no se transfiere a una GPU de datacenter sin una prueba.

Luego corre [la barrida](#s-benchmark-your-server-in-15-minutes) con tu propio tráfico y con los dos engines. Usa un solo cliente de benchmark y pools iguales.

```takeaways
- Con un número fijo de usuarios, los engines empataron en rendimiento dentro de unos pocos puntos porcentuales. Fue así en las dos máquinas. A una tasa fija más allá de la capacidad, vLLM dio 11 por ciento más en la L4.
- vLLM dio el stream más suave con longitudes de prompt mixtas, y SGLang con longitudes iguales.
- En el DGX Spark con un modelo mixture-of-experts, SGLang dio el stream más suave con carga alta.
- Elige primero por soporte del modelo, arranque, y hardware, y luego mide tu propio tráfico.
```

Sources: capture/gpu/summary/l4.json (load, rate, waves, and prefix for vllm and sglang), capture/gpu/summary/gb10.json (load, mixed, and waves for vllm and sglang), capture/gpu/out-l4/server-h2h-vllm.log, capture/gpu/out-gb10/server-load-vllm.log, capture/gpu/out-l4/load-flushed-vs-unflushed.txt.