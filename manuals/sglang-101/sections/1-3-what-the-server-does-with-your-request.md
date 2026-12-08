# Qué hace el servidor con tu petición

> Cada petición tiene dos fases con costos distintos, y cuatro números te dicen cómo un servidor las maneja para todos sus usuarios.

Enviaste dos peticiones en [la sección 1.1](#s-install-sglang-and-serve-your-first-model), y ambas regresaron en menos de un segundo. Con diez usuarios, el mismo servidor puede hacer que algunos esperen segundos por la primera palabra. La razón está en las dos fases de cada petición.

Al terminar esta sección puedes nombrar las dos fases de una petición y los cuatro números por los que se juzga un servidor. También puedes decir qué controla SGLang y qué queda con el modelo y contigo.

## Dos fases con dos costos distintos

**Prefill:** el forward pass sobre todo el prompt. Calcula las claves y los valores de cada token del prompt en un solo lote y produce el primer token de salida. **Decode:** el bucle que produce cada token siguiente, un forward pass por token y por petición.

Las dos fases usan la GPU de maneras distintas. El prefill tiene muchos tokens en cada paso, así que mantiene ocupadas las unidades aritméticas. Decode tiene un token nuevo por petición en cada paso.

Cada paso de decode lee los pesos que el paso necesita, y las claves y los valores ya en caché, para hacer poca aritmética. En un modelo denso, son todos los pesos. En un modelo mixture-of-experts, son los pesos compartidos y los expertos que eligió el router. El ancho de banda de memoria fija la velocidad de decode, y el cómputo fija la velocidad de prefill.

Medimos la diferencia en un Mac con un modelo 0.6B. Un prompt de 512 tokens alcanzó su primer token en una mediana de 163 ms. Después de eso, cada token nuevo tomó 4.38 ms de media.

```listing
title: una petición a la vez, 512 tokens de entrada y 128 de salida
source: capture/out/bench-random-c1.txt
lang: text
note: Recortado del resumen del benchmark. Están recortados los percentiles de latencia distintos de la mediana y el bloque inter-token.
---
Max request concurrency:                 1         
Successful requests:                     16        
…
Median TTFT (ms):                        162.98    
…
Mean TPOT (ms):                          4.38      
```

Eso es como máximo unos 0.32 ms por token de prompt contra 4.38 ms por token de salida, un factor de unos 14 en este Mac. Los 0.32 ms son un límite superior, porque el TTFT también incluye la cola y el primer paso de decode. En nuestro L4 con Qwen3-8B el factor fue de unos 160: 189 ms para un prompt de 512 tokens, contra 60 ms por token de salida. Un motor de serving puede compartir y saltar trabajo de prefill. Mayormente agrupa en lotes el trabajo de decode, así que esa única lectura de los pesos sirve a muchas peticiones. [La sección 4.4](#s-speculative-decoding) muestra la otra forma de recortar pasos de decode.

```figure
id: fig-1-1
kind: comparison
title: prefill contra decode en el Mac de la captura
claim: La mediana del TTFT dividida por la longitud del prompt es de unos 0.32 ms por token de prompt, y un token de salida cuesta 4.38 ms en decode.
caption: Lee de izquierda a derecha. Ambas columnas provienen de un run de benchmark con una petición a la vez. De capture/out/bench-random-c1.txt.
```

## Los cuatro números

Juzga un servidor por cuatro números juntos. Un informe que da uno solo te dice poco.

- **Tiempo al primer token (TTFT):** cuánto espera un usuario antes de la primera palabra. El prefill y la cola lo fijan.
- **Tiempo por token de salida (TPOT):** el intervalo medio entre tokens después del primero. La **latencia inter-token (ITL)** es el mismo intervalo, medido token por token, así que su cola muestra paradas. Decode fija ambos.
- **Rendimiento:** tokens de salida por segundo entre todos los usuarios. El lote lo fija.
- **Goodput:** peticiones por segundo que cumplen una meta de TTFT y una meta de TPOT al mismo tiempo. Tus usuarios sienten este número.

Los tres primeros se compensan entre sí. Un lote más grande sube el rendimiento y vuelve los tokens de cada usuario más lentos. Un chunk de prefill grande termina un prompt largo antes y detiene todos los decodes del lote mientras corre. [La sección 5.1](#s-sglang-benchmark-serving) muestra el intercambio en un barrido real.

La herramienta de benchmark de SGLang imprime TTFT, TPOT, ITL y rendimiento. No imprime goodput en la versión 0.5.22, así que calcúlalo a partir de los registros de cada petición. La [lección de métricas de inferencia](phases/17-infrastructure-and-production/08-inference-metrics-goodput) construye ese cálculo.

## Lo que controla SGLang, y lo que no

SGLang controla el tiempo entre una petición y sus tokens. Decide qué tokens del prompt calcular, cuáles reutilizar, y cuándo corre cada petición.

```figure
id: fig-1-2
kind: layers
title: lo que controla SGLang
claim: SGLang controla la tokenización, la planificación, la caché KV y el forward pass, mientras el modelo y el operador controlan la calidad, la memoria y el enrutamiento.
caption: Lee de arriba abajo, del cliente a los pesos. Las capas grises están fuera de SGLang. Del código fuente de v0.5.22 y capture/out/server-default.log.
```

Tres cosas quedan fuera. El modelo decide qué dice la respuesta. En nuestro Mac, un modelo 0.6B al que se le pidió nombrar un planeta respondió "Ardens", que no es un planeta. SGLang sirvió esa respuesta correctamente y rápido, y ningún motor de serving puede hacer que un modelo acierte.

Tú, el operador, decides cuánta memoria recibe SGLang y a qué máquina va una petición. SGLang tiene un router aparte para ese segundo trabajo, y [la sección 6.4](#s-sgl-model-gateway) lo cubre.

## El camino de una petición

Dentro de SGLang, tu petición `/generate` cruzó tres procesos. El TokenizerManager convirtió el texto en ids de token. El scheduler encontró dos de los cinco tokens de prompt en la caché y calculó los otros tres. El detokenizer convirtió los nuevos ids de token en texto.

El scheduler registró su parte de la petición en una línea:

```listing
title: la vista del scheduler de la petición en nuestro L4
source: capture/gpu/out-l4/server-default.log
lang: text
note: La línea de prefill y la línea de respuesta de la petición /generate de la sección 1.1.
---
[2026-10-17 14:43:41] Prefill batch, #new-seq: 1, #new-token: 3, #cached-token: 2, token usage: 0.00, #running-req: 0, #queue-req: 0, #pending-token: 0, cuda graph: True, input throughput (token/s): 2.82
[2026-10-17 14:43:41] INFO:     127.0.0.1:58314 - "POST /generate HTTP/1.1" 200 OK
```

`#new-token: 3` y `#cached-token: 2` suman los cinco tokens de prompt. Este par es la línea más útil que imprime SGLang. [La sección 3.4](#s-prefix-friendly-prompts) la usa sola para encontrar un prompt que falla la caché.

```figure
id: fig-1-3
kind: sequence
title: una petición /generate a través de los tres procesos
claim: El TokenizerManager, el scheduler y el detokenizer tocaron la petición una vez cada uno, y el prefill calculó 3 de 5 tokens.
caption: Lee de arriba abajo. Los números son de nuestra petición en el L4 de la sección 1.1. De capture/gpu/out-l4/generate.txt y capture/gpu/out-l4/server-default.log.
```

## Nuestra posición

Elige SGLang por la forma de tu tráfico, nunca por un número de titular. Los agentes, el chat con un prompt de sistema fijo, y la recuperación con un preámbulo fijo comparten prefijos largos. Para ese tráfico, la caché de prefijos ahorra trabajo de prefill en cada petición. Si cada prompt es único y largo, mide dos motores con tus propios prompts antes de decidir.

Desconfía de cualquier benchmark de SGLang que no nombre su versión. El número más repetido en la web, "SGLang 29% faster than vLLM", viene de una prueba offline que lista SGLang v0.2.3 {{field AIMultiple 2026-01}}. [La sección 5.3](#s-reading-other-peoples-benchmarks) muestra dónde coinciden las pruebas independientes, y nuestros propios runs cara a cara.

Para ver cómo el scheduler, la caché y cada forward pass hacen este trabajo, lee las partes 2 a 4. Empieza por [la sección 2.1](#s-sglang-serve-and-the-three-processes), que sigue la petición a través de los tres procesos.

```takeaways
- Reporta TTFT, TPOT, rendimiento y goodput juntos, a una concurrencia declarada.
- Espera que decode cueste de decenas a centenas de veces más por token que prefill.
- Revisa #new-token y #cached-token en el log del scheduler para cada petición que depures.
- Elige SGLang cuando tus prompts compartan prefijos, y mídelo cuando no lo hagan.
```

Sources: capture/out/bench-random-c1.txt, capture/out/generate.txt, capture/out/server-default.log, capture/gpu/out-l4/server-default.log; python/sglang/benchmark/serving.py and python/sglang/srt/entrypoints/http_server.py at v0.5.22; AIMultiple, "LLM Inference Engines" (https://aimultiple.com/inference-engines, 2026-01-25), capture/gpu/summary/l4.json (load.default)