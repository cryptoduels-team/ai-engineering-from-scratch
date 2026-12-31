# Cómo se capturan compile y CUDA graphs

> Esta página explica torch.compile, los graphs piecewise y full, y los tamaños de captura.

vLLM gasta la última parte de cada arranque en compilar y capturar. Al terminar esta sección puedes decir qué enciende cada nivel de optimización. También puedes decir por qué un CUDA graph full no puede cubrir todo lote.

## Dos herramientas separadas

**torch.compile** traza el código Python del modelo en un graph y genera kernels fusionados. La fusión une operaciones pequeñas, como un norm y un paso de cuantización, en un solo kernel. El código compilado va a una caché bajo `~/.cache/vllm/torch_compile_cache`. Un segundo arranque con la misma configuración se salta la mayor parte del trabajo. El servidor termina todas las compilaciones antes de servir la primera petición.

**Un CUDA graph** registra una secuencia de lanzamientos de kernel con shapes fijos y la reproduce con una sola llamada de CPU. Un paso de decode para un lote pequeño son cientos de kernels cortos. Un graph elimina el costo de CPU de lanzar cada uno.

## Los modos de graph

Un graph necesita shapes fijos, y la atención no siempre los tiene. Un lote puede mezclar prompts de distintas longitudes. vLLM maneja esto con modos:

| Modo | Qué registra |
|---|---|
| `NONE` | nada |
| `PIECEWISE` | todo salvo la atención, en piezas alrededor de cada llamada de atención |
| `FULL_DECODE_ONLY` | el paso completo, solo para lotes de decodes de un solo token |
| `FULL_AND_PIECEWISE` | el paso completo donde el backend de atención lo permite, y piezas en otro caso |

El valor por defecto es `FULL_AND_PIECEWISE`. En tiempo de ejecución, un dispatcher elige un modo para cada lote a partir de su conteo de tokens y su conteo de peticiones. También mira si el lote es uniforme. Si el backend de atención no puede reproducir un graph full para un lote, el dispatcher usa el piecewise.

En la L4 y la GB10, FlashAttention 2 soporta graphs full solo para lotes uniformes, como pasos de decode puros. Un lote mixto con un prompt nuevo corre piecewise.

## Los niveles de optimización

`-O0` a `-O3` fijan compile y graphs juntos:

| Nivel | Compile | Graphs | Fusiones |
|---|---|---|---|
| `-O0` | off | off | off |
| `-O1` | on | piecewise | norm y cuantización de activación |
| `-O2`, el valor por defecto | on | full y piecewise | más, como all-reduce con norm |
| `-O3` | igual a `-O2` en 0.31.0 | | |

Un flag que fijes tú gana sobre el nivel. `--enforce-eager` apaga compile y graphs en un solo interruptor. Desde 0.31.0 también apaga el warmup de kernels en el arranque, que `-O0` conserva.

## Tamaños de captura

vLLM captura graphs para una lista de tamaños de lote. Un lote más grande que el tamaño más grande corre sin un graph full. `--max-cudagraph-capture-size` fija el tamaño más grande, y `--cudagraph-capture-sizes` fija la lista. Más tamaños cuestan tiempo de arranque y memoria de GPU, que sale del pool KV.

`vllm bench startup` mide el arranque con una caché de compilación fría y una cálida. Así puedes ver cuánto cuesta cada elección.

```takeaways
- torch.compile fusiona kernels, y los CUDA graphs eliminan el costo de lanzamiento. Son herramientas separadas.
- El modo por defecto registra graphs full donde el backend de atención lo permite, y piezas en otro caso.
- -O2 es el valor por defecto, -O3 iguala a -O2 en 0.31.0, y --enforce-eager también se salta el warmup.
```

Sources: the vLLM source at v0.31.0 (vllm/config/compilation.py, vllm/config/model.py, vllm/v1/attention/backends/flash_attn.py, vllm/benchmarks/startup.py), vLLM documentation at v0.31.0 (docs/design/optimization_levels.md, docs/design/torch_compile.md, docs/design/cuda_graphs.md), the release notes for v0.31.0.