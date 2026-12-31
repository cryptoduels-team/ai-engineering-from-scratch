# --quantization y --kv-cache-dtype

> La cuantización compra memoria primero y velocidad después, y SGLang mantiene pesos, kernels GEMM y caché KV como tres decisiones separadas para que compres solo lo que necesitas.

Cloudflare servía Kimi K2.6 con una caché KV en BF16 y subía la concurrencia paso a paso. A 32 peticiones concurrentes el servidor producía 1,558 tok/s. A 64 se quedó sin memoria. Con una caché KV en FP8 el mismo servicio alcanzó 2,192 tok/s a 64 peticiones, cerca de 41% sobre el mejor resultado BF16 {{field Cloudflare 2026-08}}. La caché FP8 era más lenta por token en cada concurrencia donde ambas versiones corrían. Ganó porque cabían el doble de peticiones.

Al terminar esta sección puedes distinguir la cuantización de pesos de la cuantización de la caché KV. También puedes cargar un checkpoint cuantizado sin romper la detección. También puedes dimensionar la ganancia de memoria antes de medir la velocidad, y decidir dónde corresponde una precisión menor.

## Tres decisiones, tres flags

**Cuantización de pesos:** almacenar los pesos del modelo en menos bits, como FP8, FP4, o INT4. Encoge los pesos y el tráfico de memoria de cada GEMM. `--quantization` selecciona el método.

**Backend GEMM:** la biblioteca de kernels que multiplica pesos cuantizados. `--fp8-gemm-backend` y `--fp4-gemm-backend` lo seleccionan, y ambos valen `auto`, que elige por generación de GPU.

**Dtype de la caché KV:** el formato de las claves y valores en caché. `--kv-cache-dtype` lo selecciona, por separado de los pesos. Su valor `auto` usa el dtype del modelo.

Un modelo puede correr con pesos FP8 y una caché KV BF16, o pesos BF16 con una caché KV FP8. Cada decisión mueve un presupuesto distinto, así que trátalas como tres decisiones.

## Pesos: offline primero

En v0.5.22, `--quantization` acepta 31 nombres de método. La mayoría describe un checkpoint que alguien ya cuantizó: AWQ, GPTQ, ModelOpt FP8 y FP4, compressed-tensors, GGUF, Quark, y otros. Algunos cuantizan pesos BF16 mientras el modelo carga: `fp8`, `mxfp8`, `nvfp4_online`, y `mlx_q4` o `mlx_q8` en Apple silicon.

**Cuantización offline:** el checkpoint ya almacena pesos de pocos bits y sus escalas. **Cuantización online:** SGLang convierte pesos de precisión completa al cargar.

Cuando cargues un checkpoint cuantizado, no pases `--quantization`. La comprobación de la config del modelo lee `quantization_config.quant_method` desde el checkpoint y lo usa. Si pasas un método que difiere, la comprobación solo acepta pares conocidos compatibles, como `modelopt_fp4` sobre un checkpoint `modelopt`. Para una requantización registra que debes validar de nuevo la precisión. Cada otra diferencia lanza un error al arrancar.

```figure
id: fig-4-4
kind: flow
title: cómo decide SGLang el formato de pesos
claim: El checkpoint nombra su propio método de cuantización, y un flag --quantization solo ayuda cuando casa con ese método o con una mejora conocida.
caption: Lee cada fila de izquierda a derecha. La flecha rosa termina en un error de arranque. La última fila es la ruta CUDA en v0.5.22. De _verify_quantization y el override de GPTQ Marlin en v0.5.22.
```

El flag también puede bloquear una mejora. Un checkpoint GPTQ cargado sin flag es detectado, convertido en tiempo de ejecución, y servido por el kernel Marlin. El código de mejora acepta esa conversión solo cuando no pasaste ningún método o pasaste `gptq_marlin`.

El PR #32114 eliminó el kernel GPTQ de CUDA plano el 2026-09-10. En una compilación CUDA el registro de métodos no tiene entrada `gptq`. El parser de flags aun acepta `--quantization gptq`. La comprobación de la config del modelo entonces salta la mejora de Marlin y lanza `Unknown quantization method: gptq`. Leímos esta ruta en el código y no la corrimos en una GPU.

## La caché KV: capacidad, con una escala

`--kv-cache-dtype` acepta `auto`, `bf16`, `fp8_e4m3`, `fp8_e5m2`, `mxfp8` (solo FA4), `nvfp4`, y `fp4_mx_block16`. FP8 reduce a la mitad los bytes por token y FP4 a un cuarto: el mismo pool contiene dos o cuatro veces más tokens. [La sección 3.1](#s-kv-bytes-per-token-and-the-kv-pool) muestra cómo computar los bytes por token para tu modelo.

FP8 necesita una escala por tensor. El texto de ayuda de `--quantization-param-path` dice que suministres el archivo de escalas cuando el dtype de la caché KV es FP8. Sin él, cada escala vale 1.0, y la precisión puede caer {{code}}. Corre una comprobación de precisión cada vez que cambies el dtype de la caché KV.

El equipo de vLLM trata una escala de 1.0 como el peor caso para la precisión. Probaron cachés KV FP8 sin calibrar en 2026, y la mayoría de los modelos se mantuvieron cerca de BF16 en sus pruebas. Nominaron Kimi-K2.5 en el backend FlashMLA como un modelo que necesita escalas calibradas. No medimos estos resultados nosotros mismos.

Cloudflare publicó su comprobación. En Kimi K2.6, BF16 contra KV FP8 puntuó 94.24 y 94.09 en GSM8K, 89.11 y 89.04 en MMLU, y 80.29 y 79.29 en MMLU-Pro {{field Cloudflare 2026-08}}. Esos son sus números en su modelo, y tu modelo puede diferir.

Corrimos nuestra propia comprobación el 2026-10-23, en nuestra L4: las primeras 500 preguntas de GSM8K, 8-shot y greedy, con `Qwen/Qwen3-8B` y `Qwen/Qwen3-8B-FP8`. Ningún checkpoint tiene escalas KV, así que las ejecuciones de KV FP8 usaron una escala de 1.0.

```listing
title: precisión GSM8K, 500 preguntas, 8-shot, Qwen3-8B en SGLang 0.5.22
source: capture/gpu/out-l4/gsm8k-fp8-accuracy.txt
lang: text
note: Las filas de SGLang. Las filas de vLLM del mismo archivo están recortadas.
---
engine   config                     correct   accuracy   Wilson 95% interval
SGLang   BF16                       458/500   91.6%      88.8 to 93.7
SGLang   FP8 weights                456/500   91.2%      88.4 to 93.4
SGLang   FP8 KV cache               458/500   91.6%      88.8 to 93.7
SGLang   FP8 weights + FP8 KV       460/500   92.0%      89.3 to 94.1
…
```

Los cuatro intervalos se solapan, así que esta ejecución no mostró ninguna diferencia. Con 500 preguntas, no puede descartar una pérdida de unos cuantos puntos. Eso es un modelo y un benchmark, así que no elimina la comprobación sobre tu modelo.

### Comprueba que tus escalas cargan

La advertencia `Using FP8 KV cache but no scaling factors provided` se imprime cada vez que no pasas `--quantization-param-path` {{code}}. Un checkpoint también puede llevar sus escalas en sus archivos de pesos. Así que la advertencia sola no te dice cuáles escalas usa el servidor.

Primero, busca escalas en el checkpoint. Busca en el índice de pesos nombres de tensor que terminen en `k_scale` o `v_scale`:

```bash
grep -oE '"[^"]*(k|v)_scale"' model.safetensors.index.json | sort -u
```

Corrimos esta búsqueda en el índice de `Qwen/Qwen3-30B-A3B-Instruct-2507-FP8` el 2026-10-22. Lista escalas de pesos y ninguna escala KV, así que nuestro servidor FP8 de abajo usó una escala KV de 1.0.

Luego lee el log de carga. Antes del PR #35455, SGLang descartaba las escalas KV de checkpoints compressed-tensors, y el log reportaba cada parámetro `k_scale` como no encontrado {{issue #35455}}. La solución está en el código fuente de v0.5.22 {{code}}. Una advertencia sobre un `k_scale` o `v_scale` faltante aun significa que el loader saltó esas escalas. En un checkpoint con escalas cercanas a 1.0, el PR midió GSM8K en 0.960 con escalas descartadas y 0.965 con escalas cargadas.

Por último, corre tus propios prompts con y sin FP8, y compara las respuestas antes de ir a producción.

## La cuantización es una decisión de capacidad

```figure
id: fig-4-5
kind: comparison
title: BF16 contra caché KV FP8 en Kimi K2.6
claim: La caché KV FP8 es unos cuantos por ciento más lenta en cada carga que ambas pueden correr, y sigue escalando cuando BF16 se queda sin memoria.
caption: Tokens de salida por segundo por concurrencia, como los reportó Cloudflare el 2026-08-03. Las barras discontinuas son BF16 y las sólidas son FP8. El rosa marca el run de memoria agotada. No se publicó ninguna versión de SGLang.
```

Cloudflare también probó pesos INT4 en GLM 5.2 {{field Cloudflare 2026-08}}. El decode se volvió más rápido, 60 a 92 tok/s con concurrencia 1 y 1,672 a 1,933 tok/s a 64. El prefill se volvió más lento, de unos 10,160 tok/s con FP8 a unos 8,660 con INT4.

El decode está limitado por el tráfico de memoria, así que los pesos más pequeños ayudan. El prefill está limitado por cómputo, y dequantizar INT4 cuesta cómputo. Cloudflare separó las dos fases entre servidores y corre INT4 para decode y FP8 para prefill. [La sección 6.3](#s-prefill-decode-disaggregation) explica la separación.

## Lo que medimos en un GB10

Servimos `Qwen/Qwen3-30B-A3B-Instruct-2507` dos veces en un solo NVIDIA GB10. El primer servidor cargó el checkpoint BF16. El segundo cargó el checkpoint FP8 `Qwen/Qwen3-30B-A3B-Instruct-2507-FP8` con `--kv-cache-dtype fp8_e4m3`. Ambos usaron `--mem-fraction-static 0.7`, y no pasamos ningún flag `--quantization`.

```listing
title: el servidor FP8 detecta su checkpoint y dimensiona su pool
source: capture/gpu/out-gb10/server-fp8.log
lang: text
note: Cuatro líneas del log de arranque. Los timestamps están recortados.
---
… Detected fp8 checkpoint.
… Using FP8 KV cache but no scaling factors provided. Defaulting to scaling factors of 1.0.
… Load weight end. elapsed=152.29 s, type=Qwen3MoeForCausalLM, quant=fp8, fmt=e4m3, avail mem=83.63 GB, mem usage=29.75 GB.
… KV Cache is allocated. dtype: torch.float8_e4m3fn, #tokens: 1083008, K size: 24.79 GB, V size: 24.79 GB
```

**Medimos** lo que compraron las dos decisiones. Los pesos pasaron de 57.75 GB a 29.75 GB, y el tiempo de carga de 323.61 s a 152.29 s. El pool pasó de 227,243 tokens a 1,083,008 tokens, 4.77 veces más.

Dos efectos se multiplican en ese número. Los pesos más pequeños liberaron 28.00 GB, y el pool creció 28.78 GB, de 20.80 a 49.58 GB en las unidades del log. Cada token tomó entonces la mitad de bytes, 49,152 contra 98,304 para 48 capas con 4 cabezas KV de tamaño 128.

La segunda línea del listing es la advertencia de la subsección anterior. No dimos ningún archivo de escala, así que cada escala vale 1.0. Ambos servidores escribieron los mismos 12 tokens para nuestra primera petición con temperatura 0. Eso es un prompt, y no es una comprobación de precisión.

La velocidad cambió en cada carga. La tabla viene de los servidores del barrido, que tenían pools de 234,600 y 1,084,458 tokens. El barrido corrió tres seeds en cada concurrencia:

| Concurrencia | BF16 Salida tok/s | FP8 Salida tok/s | BF16 TPOT mediano | FP8 TPOT mediano |
|---|---|---|---|---|
| 1 | 29.14 | 51.50 | 32.52 ms | 18.41 ms |
| 8 | 74.11 | 137.00 | 102.21 ms | 54.96 ms |
| 32 | 150.66 | 283.19 | 201.91 ms | 104.12 ms |
| 64 | 235.38 | 440.86 | 254.06 ms | 131.78 ms |

```figure
id: fig-4-3b
kind: chart
title: FP8 mueve toda la curva de latencia y rendimiento
claim: En el GB10, los pesos FP8 y la KV FP8 dieron más tokens por segundo y menos tiempo por token en cada concurrencia de 1 a 64.
caption: Cada punto es una concurrencia, de c1 a c64. El eje x es tokens de salida por segundo y el eje y es el TPOT mediano. El ciruelo es BF16 y el verde es FP8. De capture/gpu/summary/gb10.json.
```

Este resultado difiere del resultado de Cloudflare de arriba. Ahí, la caché FP8 era un poco más lenta por token y ganó en capacidad. Aquí, los pesos también eran FP8. El decode en esta máquina lee pesos de una memoria con ancho de banda modesto. Así, la mitad de bytes casi duplicó la velocidad.

## La misma prueba en una L4 de 24 GB

El GB10 tiene 121.7 GiB de memoria, así que su pool BF16 nunca se quedó corto. Queríamos ver el otro caso, así que corrimos el mismo par en una NVIDIA L4 con `Qwen/Qwen3-8B` y `Qwen/Qwen3-8B-FP8`. Ambos servidores usaron `--mem-fraction-static 0.85`. El barrido esperó a que la tarjeta enfriara hasta 72°C antes de cada ejecución.

```listing
title: el servidor BF16 en la L4
source: capture/gpu/out-l4/server-load-default.log
lang: text
note: Dos líneas del log de arranque. Los timestamps están recortados.
---
… Load weight end. elapsed=3.92 s, type=Qwen3ForCausalLM, avail mem=6.59 GB, mem usage=15.28 GB.
… KV Cache is allocated. dtype: torch.bfloat16, #tokens: 24094, K size: 1.65 GB, V size: 1.65 GB
```

```listing
title: el servidor FP8 en la L4
source: capture/gpu/out-l4/server-load-fp8.log
lang: text
note: Dos líneas del log de arranque. Los timestamps están recortados.
---
… Load weight end. elapsed=2.54 s, type=Qwen3ForCausalLM, quant=fp8, fmt=e4m3, avail mem=13.06 GB, mem usage=8.81 GB.
… KV Cache is allocated. dtype: torch.float8_e4m3fn, #tokens: 142369, K size: 4.89 GB, V size: 4.89 GB
```

**Medimos** un pool de 24,094 tokens para BF16 y 142,369 tokens para FP8, 5.91 veces más. Cada petición del barrido tenía 512 tokens de entrada y 128 tokens de salida. El pool BF16 contenía unas 37 peticiones así.

| Concurrencia | Salida tok/s BF16 | Salida tok/s FP8 | TTFT mediano BF16 | TTFT mediano FP8 |
|---|---|---|---|---|
| 1 | 13.42 | 24.53 | 189.16 ms | 140.72 ms |
| 16 | 201.09 | 313.92 | 211.78 ms | 147.52 ms |
| 32 | 270.11 | 507.20 | 2,969.61 ms | 199.09 ms |
| 64 | 250.85 | 735.91 | 18,348.57 ms | 296.42 ms |

```figure
id: fig-4-3c
kind: chart
title: En una tarjeta de 24 GB el pool BF16 se llena
claim: En una L4, el rendimiento BF16 se detuvo en 270 tokens por segundo con concurrencia 32, y FP8 siguió subiendo hasta 736 a 64.
caption: Rendimiento de salida contra concurrencia máxima, tres seeds por punto. El ciruelo es BF16 y el verde son pesos FP8 con una caché KV FP8. De capture/gpu/summary/l4.json.
```

El log del scheduler del barrido muestra la causa con concurrencia 64. El servidor BF16 corrió como máximo 38 peticiones, con token usage en 0.99 y 26 peticiones en la cola. El servidor FP8 corrió las 64 peticiones con token usage 0.29 y la cola vacía. El rendimiento BF16 cayó de 32 a 64 porque más peticiones esperaron, y cada petición en espera sumó su espera a TTFT.

Con concurrencia 1 el tamaño del pool no importa, y FP8 aun fue más rápido: 39.66 ms por token contra 60.16 ms. Es otra vez el efecto del GB10. Decode en una L4 lee cada peso por cada token, y los pesos FP8 son la mitad de bytes.

En esta tarjeta el resultado de goodput es claro. Nuestra meta era TTFT debajo de 1 s y TPOT debajo de 100 ms. BF16 sirvió 0 peticiones por segundo dentro de la meta con concurrencia 32 y 64. FP8 sirvió 2.87 peticiones por segundo dentro de la meta con 64.

### Cuando el pool es demasiado pequeño para los prefijos

La prueba de la L4 de arriba le dio a BF16 un pool lleno. Luego dimos a ambas compilaciones el mismo presupuesto más pequeño, `--mem-fraction-static 0.74`, y corrimos el barrido de prefijo compartido de [la sección 3.3](#s-radixcache). Cada ejecución envió 64 prompts en 4 grupos de 16 con 8 usuarios, con un system prompt compartido de 0 a 4,096 tokens. Cuatro grupos a 4,096 tokens necesitan unos 16,000 tokens de prefijo en la caché.

```listing
title: dos pools desde un presupuesto de memoria
source: capture/gpu/out-l4/server-small-pool-bf16-fp8.log
lang: text
note: El pool BF16 y el pool FP8 con la misma fracción de memoria de 0.74.
---
[2026-10-18 19:35:26] KV Cache is allocated. dtype: torch.bfloat16, #tokens: 6559, K size: 0.45 GB, V size: 0.45 GB
[2026-10-18 22:02:58] KV Cache is allocated. dtype: torch.float8_e4m3fn, #tokens: 107299, K size: 3.68 GB, V size: 3.68 GB
```

| Tokens del prompt compartido | Salida tok/s, BF16 / FP8 | TTFT mediano, BF16 / FP8 |
|---|---|---|
| 0 | 113.5 / 180.1 | 354 / 255 ms |
| 1,024 | 95.0 / 164.1 | 470 / 349 ms |
| 2,048 | 25.9 / 155.1 | 12,576 / 380 ms |
| 4,096 | 10.9 / 134.8 | 40,126 / 372 ms |

**Medimos** un cliff para BF16 y ninguno para FP8. El pool BF16 contenía 6,559 tokens, así que a 2,048 tokens compartidos los cuatro prefijos ya no cabían. Su primer token mediano pasó de 470 ms a 12.6 s. El pool FP8 contenía 107,299 tokens y conservó cada prefijo, con un primer token por debajo de 400 ms en cada longitud. A 2,048 tokens compartidos, FP8 dio 6.0 veces la salida de BF16.

Una advertencia pertenece a la última fila. Las ejecuciones BF16 a 4,096 tokens compartidos quedaron bajo nuestro piso de reloj de 1,000 MHz tras tres intentos. Su mediana fue 390 MHz. Lee la fila de 2,048 como el resultado. Sus ejecuciones BF16 tenían un reloj mediano de 1,275 MHz, por encima del piso. Aun así, la mitad de sus muestras tenía la bandera térmica activada.

Las ejecuciones FP8 tenían un reloj mediano de 1,200 a 1,260 MHz.

La máquina [Inside an LLM Serving GPU](https://aiengineeringfromscratch.com/inside-an-llm-serving-gpu?workload=shared&shared=2048&frac=0.74) corre la prueba del pool pequeño en una L4. Este enlace abre BF16 con una fracción de 0.74 y 2,048 tokens compartidos. Los cuatro prefijos no caben juntos en 6,559 tokens, así que el árbol desaloja prefijos y las peticiones los computan de nuevo. Cambia los pesos a FP8 para conservar cada prefijo en 107,299 tokens.

## Nuestra posición

Usa un checkpoint cuantizado offline y no pases ningún flag `--quantization`. La documentación de SGLang da el mismo consejo {{docs}}. La cuantización online agrega tiempo de carga y te da un checkpoint que nadie evaluó.

Elige el dtype de la caché KV por memoria, no por velocidad. Si tu servidor encola peticiones porque el pool está lleno, FP8 es la capacidad más barata que medimos. Nuestras ejecuciones cambiaron los pesos y la caché KV juntos. Para una caché KV FP8 sola, la evidencia es el reporte de campo en [la sección 3.1](#s-kv-bytes-per-token-and-the-kv-pool), y necesitas un archivo de escalas. Si el pool tiene espacio, conserva el dtype del modelo.

En nuestro GB10 con Qwen3-30B-A3B, los pesos FP8 con una caché KV FP8 dieron 1.73 a 1.88 veces el rendimiento en cada concurrencia. El decode en esa tarjeta espera a la memoria, así que los pesos más pequeños son más rápidos. Comprueba la precisión en tus propias tareas antes de servirlo.

Cuantiza por fase cuando corras prefill y decode en servidores separados. Los pesos más pequeños ayudan al decode, y pueden ralentizar el prefill.

## Incidentes

**La caché BF16 se agotó a 64 peticiones.** Cloudflare {{field Cloudflare 2026-08}} reportó que Kimi K2.6 con una caché KV BF16 se quedó sin memoria con concurrencia 64. La caché FP8 contenía unos 1.37 millones de tokens contra unos 686,000 y sirvió la misma carga.

**Un contenedor no podía correr NVFP4.** Un reporte de campo de joshua8.ai {{field joshua8 2026-01}} usó una RTX PRO 6000 Blackwell. NVFP4 no corría en su contenedor de SGLang, así que comparó SGLang en GPTQ-INT4 contra vLLM en NVFP4. Compara motores en el mismo formato de pesos, o el resultado mide el formato.

**FP4 necesita una generación de GPU.** Un resumen de usuario en Pivot News {{field Pivot News 2026-05}} reportó que SGLang se cayó cuando tarjetas RTX 4090 se unieron a un pipeline Blackwell. Su ruta FP4 requería capacidad de cómputo 10.0 y no tenía ruta de software para tarjetas más viejas. Este reporte nos llegó a través de un resumen secundario de un post de Reddit.

```takeaways
- Carga checkpoints cuantizados sin --quantization y deja que SGLang lea el método.
- Reemplaza --quantization gptq con ningún flag o gptq_marlin en compilaciones CUDA.
- Suministra un archivo de escalas KV y comprueba la precisión antes de servir una caché KV FP8.
- Busca k_scale y v_scale en el índice del checkpoint, y lee el log de carga buscando escalas no encontradas.
- Elige el dtype de la caché KV por longitud de cola y uso del pool, y luego mide la velocidad.
- Lee la línea KV Cache is allocated para ver el tamaño de pool que compra cada decisión.
```

Sources: capture/gpu/out-gb10/server-default.log, server-fp8.log, server-fp8.command.txt, generate.txt, fp8-generate.txt, capture/gpu/summary/gb10.json, capture/gpu/summary/l4.json, capture/gpu/out-l4/server-load-default.log, server-load-fp8.log, python/sglang/srt/arg_groups/choices.py (QUANTIZATION_CHOICES), arg_groups/fields/model.py (kv_cache_dtype, quantization_param_path), configs/model_config.py (_verify_quantization), layers/quantization/__init__.py (get_quantization_config), layers/quantization/gptq/gptq.py (override_quantization_method), layers/quantization/fp8.py, and docs/docs/advanced_features/quantization.mdx at v0.5.22; model_executor/model_runner_components/load_model_utils.py (load_kv_cache_scales) and layers/quantization/compressed_tensors/compressed_tensors.py (kv_cache_scheme) at v0.5.22; PR #32114; PR #35455 (compressed-tensors KV scales, merged 2026-08-20); the model.safetensors.index.json of Qwen/Qwen3-30B-A3B-Instruct-2507-FP8 (read 2026-10-22); the vLLM team, The State of FP8 KV-Cache and Attention Quantization in vLLM (2026-04-22); field reports by Cloudflare (2026-08-03), joshua8.ai (2026-01-10), and Pivot News (2026-05-19); capture/gpu/out-l4/server-small-pool-bf16-fp8.log, capture/gpu/summary/l4.json (prefix.small-pool, prefix.fp8-small-pool), capture/gpu/out-l4/server-load-c64-scheduler.log, capture/gpu/out-l4/gsm8k-fp8-accuracy.txt
