# Acelera el decode con EAGLE3

> EAGLE3 paga con concurrencia baja, y la profundidad de draft que paga baja a medida que más usuarios comparten cada paso.

Tus usuarios esperan respuestas largas con carga baja. Al terminar esta sección puedes elegir la profundidad de draft para tu concurrencia.

**Nuestro resultado:** en nuestra L4 con clock fijo, EAGLE3 en profundidad 3 dio 1.6 veces la salida del baseline. Fue a 32 usuarios, con prompts random y salidas de 128 tokens.

## Enciéndelo

EAGLE3 agrega un pequeño draft model que adivina los siguientes tokens desde los hidden states del target model. El target model revisa las adivinaciones en un solo paso, como explica [la página de speculative decoding](#s-how-speculative-decoding-checks-drafts). El target model conserva solo las adivinaciones que él mismo habría escrito.

Necesitas un draft que alguien entrenó para tu target model. Para `Qwen/Qwen3-8B`, usamos `Tengyunw/qwen3_8b_eagle3`:

```bash
vllm serve Qwen/Qwen3-8B \
  --speculative-config '{"method": "eagle3", "model": "Tengyunw/qwen3_8b_eagle3", "num_speculative_tokens": 3}'
```

`num_speculative_tokens` es la profundidad del draft: el número de tokens que el draft adivina en cada paso. Si lo omites, vLLM toma el valor de la config del draft, si la config lo tiene. Fíjalo tú, para saber qué corre.

EAGLE3 mantiene async scheduling encendido. [La página de async scheduling](#s-leave-async-scheduling-on) lista los métodos que lo apagan.

## Conoce por qué importa la profundidad

Un draft más profundo puede dar más tokens por cada pasada del target model. Pero cada adivinación también cuesta trabajo en la revisión. Con un usuario, la GPU tiene cómputo sobrante en cada paso, así que las adivinaciones extra son casi gratis. Con muchos usuarios, cada paso ya está lleno, y las adivinaciones equivocadas quitan cómputo a los tokens reales.

## Ve lo que muestran nuestras ejecuciones

**Medimos** EAGLE3 en profundidades 1, 3, y 5 contra sin especulación en nuestra L4 con `Qwen/Qwen3-8B` el 2026-10-22. Fue [la sesión con el clock fijado a 900 MHz](#l4-sessions), y corrimos 1 y 32 usuarios con dos semillas cada uno. Los prompts vinieron del dataset random de la herramienta de benchmark, con 512 tokens de entrada y 128 tokens de salida.

```figure
id: fig-4-1
kind: chart
title: la salida de EAGLE3 por profundidad de draft
claim: Con el clock fijado, la profundidad de draft 3 dio la salida más alta a 32 usuarios, y 3 y 5 empataron con uno.
caption: Cada barra es la mediana de dos semillas. El run sin especulación con un usuario queda fuera, porque su clock cayó a 210 MHz. De capture/gpu/summary/l4.json.
```

| Usuarios, sesión L4 con clock fijado | Config | TPOT mediano | Salida tok/s | Reloj SM mediano |
|---|---|---|---|---|
| 32 | no speculation | 119.9 ms | 208.8 | 881 MHz |
| 32 | depth 1 | 100.4 ms | 271.1 | 900 MHz |
| 32 | depth 3 | 77.8 ms | 333.6 | 900 MHz |
| 32 | depth 5 | 83.7 ms | 289.5 | 885 MHz |
| 1 | depth 1 | 39.4 ms | 22.4 | 900 MHz |
| 1 | depth 3 | 27.8 ms | 31.3 | 900 MHz |
| 1 | depth 5 | 26.2 ms | 31.7 | 900 MHz |

A 32 usuarios, la profundidad 3 dio 1.6 veces la salida de sin especulación. Su rango de semillas no overlapó con ninguna otra config. La profundidad 5 dio menos salida que la 3, así que las adivinaciones extra costaron más de lo que dieron.

Con un usuario, la profundidad 3 recortó el tiempo por token de 39.4 a 27.8 ms contra la profundidad 1. La profundidad 5 dio casi lo mismo que la 3, y sus rangos de semillas overlapaban.

La ejecución sin especulación con un usuario cayó a 210 MHz, por debajo del lock. Un lock fija el clock más alto, y no puede evitar que la GPU haga throttle. Así que no comparamos EAGLE3 contra sin especulación con un usuario.

No recolectamos datos de acceptance de estas ejecuciones, así que no damos una acceptance length aquí.

El TPOT mediano cayó, pero las brechas entre los grupos de tokens crecieron. A 32 usuarios, el ITL mediano subió de 84 ms sin especulación a 133 ms en profundidad 3. Cada paso ahora envía varios tokens a la vez, así que el stream llega en grupos más grandes y menos frecuentes.

## Conoce los límites de nuestro resultado

Nuestra ganancia sostiene para prompts random y salidas de 128 tokens. Otros equipos encontraron que el tráfico real puede dar menos. Nosotros no medimos estos efectos:

- El paper de 2026 "SPEED-Bench: A Unified and Diverse Benchmark for Speculative Decoding", de investigadores de NVIDIA, encontró que los prompts sintéticos exageran el rendimiento especulativo de los prompts reales. También encontró que la mejor profundidad de draft cambia con el tamaño del lote.
- El paper de 2026 "Test-Time Speculation" estudió EAGLE-3 y otros drafts en respuestas de MATH que llegaban hacia 20,000 tokens. La acceptance length cayó de unas 3.7 a unas 1.5 a lo largo de esas respuestas.

Así que una ganancia en respuestas random cortas no predice una ganancia en respuestas largas de chat ni en trazas de razonamiento.

## Lee la acceptance a lo largo de una respuesta larga

Medimos la acceptance length contra la posición en la respuesta el 2026-10-23. Usamos `Qwen/Qwen3-8B-FP8` con un draft EAGLE3 y 3 tokens especulativos, en la segunda GPU de nuestro nodo L4. Cada uno de 8 prompts corrió con thinking encendido, greedy, con un usuario, hasta 4,096 tokens.

```listing
title: acceptance length media por posición en la respuesta
source: capture/gpu/out-l4/eagle3-acceptance-by-position.txt
lang: text
note: El rango entre prompts, con el número de prompts que llegaron a cada segmento entre paréntesis. La columna de SGLang viene de los mismos prompts en SGLang 0.5.22.
---
segment of the output   SGLang                 vLLM
0 to 256                2.05 to 2.64 (8)       2.14 to 2.51 (8)
256 to 512              1.95 to 2.64 (8)       2.09 to 2.55 (8)
512 to 1,024            2.11 to 2.77 (8)       2.12 to 2.79 (8)
1,024 to 2,048          2.09 to 2.47 (5)       1.72 to 2.66 (5)
2,048 to 4,096          2.33 and 2.48 (2)      2.35 and 2.60 (2)
```

Hasta 4,096 tokens, la acceptance length no cayó de forma estable. Se mantuvo en unos 2.1 a 2.8 tokens por cada paso en los dos engines. Solo 2 de los 8 prompts pasaron de 2,048 tokens, así que el último segmento descansa en dos respuestas. La GPU se compartía y no tenía clock lock, lo que cambia la velocidad pero no la acceptance. Nuestro límite de 4,096 tokens vino de la memoria que podíamos usar en esa GPU. Así que no llegamos al rango del paper.

En una segunda prueba el 2026-10-23 usamos `Qwen/Qwen3-8B` en BF16 en la primera GPU del nodo. Simulamos 8 usuarios con respuestas de hasta 2,048 tokens, sin activar ignore-eos. La longitud mediana de las respuestas osciló entre 1,800 y 2,000 tokens. Calculamos la aceptación a partir de los contadores de vLLM antes y después de cada ejecución:

```listing
title: acceptance de EAGLE3 en respuestas de unos 2,000 tokens, 8 usuarios
source: capture/gpu/out-l4/eagle3-long-outputs.txt
lang: text
note: La tabla del archivo. La comparación con salidas cortas está cortada.
---
engine          dataset    mean acceptance length   accepted per draft position 1 / 2 / 3
SGLang EAGLE3   GSM8K      2.68
SGLang EAGLE3   ShareGPT   2.32
vLLM EAGLE3     GSM8K      2.69                     0.77 / 0.54 / 0.38
vLLM EAGLE3     ShareGPT   2.35                     0.67 / 0.42 / 0.26
```

El primer token de draft fue aceptado el 77 por ciento del tiempo en GSM8K y el 67 por ciento en ShareGPT. Cada posición posterior, menos. En respuestas cortas de 128 tokens en la misma sesión, SGLang dio 2.69 a 2.78 en GSM8K y 2.33 a 2.43 en ShareGPT. Sus respuestas largas se quedaron dentro de 0.01 de esos rangos. No tenemos acceptance de respuestas cortas para vLLM de esta sesión, así que las filas de vLLM muestran solo el nivel en respuestas largas.

Lee la acceptance en tus propias respuestas largas antes de confiar en una ganancia. Las métricas del final de esta página la dan.

## Fija el clock antes de comparar

Nuestras primeras ejecuciones de EAGLE3 no tenían clock lock. Con un usuario, la ejecución sin especulación corrió a 210 MHz, y la ejecución de EAGLE3 a unos 1,400 MHz. Una brecha tan grande esconde el efecto de la especulación, así que dejamos esas ejecuciones a un lado.

Antes de comparar speculative decoding con sin especulación, fija el clock o regístralo para cada ejecución. Compara dos ejecuciones solo al mismo clock. El lock necesita root:

```bash
sudo nvidia-smi -lgc 900,900
sudo nvidia-smi -rgc
```

El primer comando fija el clock SM en 900 MHz, y el segundo libera el lock después de las ejecuciones.

## Elige la profundidad

- Para Qwen3-8B con este draft, empieza con una profundidad de 3. En nuestra L4 dio la mejor salida a 32 usuarios y empató con un usuario.
- Para un servidor ocupado, barre la profundidad en tu propio modelo. En nuestra L4, la profundidad 5 perdió salida a 32 usuarios.
- Si tu carga cambia mucho a lo largo del día, vLLM puede fijar la profundidad por tamaño de lote con `num_speculative_tokens_per_batch_size`. No lo probamos.

## Comprueba la ganancia en tus prompts

Corre una muestra de tu propio tráfico con y sin la config. Conserva tus longitudes de salida reales, y no uses `--ignore-eos`. Compara estos números:

1. La acceptance rate, desde los dos contadores de abajo.
2. El TPOT mediano y el rendimiento de salida.
3. El P99 ITL y el P99 TTFT, porque una ganancia en la mediana puede esconder una pérdida en la cola.
4. La acceptance rate solo de tus respuestas más largas, si tus respuestas llegan a miles de tokens.

Lee los dos contadores de `/metrics`:

```bash
curl -s http://localhost:8000/metrics | grep -E "spec_decode_num_(draft|accepted)_tokens"
```

Divide los tokens aceptados entre los tokens de draft. vLLM también escribe una línea `SpecDecoding metrics` al log, con la acceptance length media.

```takeaways
- Usa un draft entrenado para tu target model, y empieza con una profundidad de 3.
- Mide la acceptance rate y la latencia P99 en tu propio tráfico.
- Fija o registra el clock de GPU antes de comparar speculative decoding.
```

Sources: capture/gpu/summary/l4.json (load.vllm-lock-b, load.vllm-lock-eagle3-k1, load.vllm-lock-eagle3-k3, load.vllm-lock-eagle3-k5, and the unlocked load.vllm-eagle3 and load.vllm-eagle3-k5), the vLLM source at v0.31.0 (vllm/config/speculative.py, vllm/v1/spec_decode/metrics.py), vLLM documentation at v0.31.0 (docs/features/speculative_decoding/eagle.md, docs/features/speculative_decoding/dynamic_speculative_decoding.md), SPEED-Bench: A Unified and Diverse Benchmark for Speculative Decoding (arXiv 2604.09557, 2026), Test-Time Speculation (arXiv 2605.09329, 2026), capture/gpu/out-l4/eagle3-acceptance-by-position.txt, capture/gpu/out-l4/eagle3-long-outputs.txt.
