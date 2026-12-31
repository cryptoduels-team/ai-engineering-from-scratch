# Corre trabajos por lotes y offline

> Cuando nadie espera el primer token, sube la concurrencia hasta que el rendimiento deje de crecer.

Tienes que procesar un conjunto grande de prompts durante la noche. Al terminar esta sección puedes obtener la máxima cantidad de tokens por segundo cuando la latencia no importa.

**Nuestro resultado:** en nuestra L4 con Qwen3-8B, la salida dejó de crecer en 32 usuarios, cerca de 274 tokens por segundo.

## Elige la clase offline o el servidor

Para una lista fija de prompts, la clase offline `LLM` corre el engine en tu proceso de Python. No tiene capa HTTP ni cliente que ajustar:

```python
from vllm import LLM, SamplingParams

prompts = ["Summarize the history of Lisbon in three sentences.", "Write a haiku about the sea."]
llm = LLM(model="Qwen/Qwen3-8B")
params = SamplingParams(temperature=0.7, max_tokens=256)
outputs = llm.generate(prompts, params)
for out in outputs:
    print(out.outputs[0].text)
```

Pasa la lista completa en una sola llamada. El engine agenda todos los prompts él mismo y mantiene el lote lleno.

Para un archivo de peticiones OpenAI, usa el comando de batch:

```bash
vllm run-batch -i requests.jsonl -o results.jsonl --model Qwen/Qwen3-8B
```

Usa el servidor cuando otros programas deban enviar el trabajo, o cuando el job comparta la GPU con tráfico en vivo.

## Encuentra dónde deja de crecer el rendimiento

Cuando nadie espera un primer token, solo importa la salida total. Sube la concurrencia hasta que la salida deje de crecer.

Corrimos `Qwen/Qwen3-8B` con prompts de 512 tokens en nuestra L4, en [la sesión a clock completo](#l4-sessions) del 2026-10-17. La salida creció de 13.5 tok/s con un usuario a 273.9 tok/s con 32 usuarios. En 64 usuarios cayó a 241.4 tok/s, porque el pool estaba lleno y la GPU hizo throttle. En una ejecución aparte del 2026-10-18, una tasa fija de 4 peticiones por segundo dio 286.6 tok/s, a 1,245 contra 1,275 MHz. Así que en esta tarjeta, la máxima salida vino a unos 32 usuarios a la vez. Más usuarios solo hacían que cada petición esperara más.

El techo en tu configuración depende del modelo, de las longitudes de prompt y respuesta, y del pool. Corre [la barrida](#s-benchmark-your-server-in-15-minutes) con tus longitudes para encontrarlo.

## Sube los límites para un job por lotes

Dos límites topan el lote. Sus valores por defecto dependen de la memoria de la GPU y de cómo corras vLLM:

- `--max-num-seqs` topa las peticiones que corren a la vez.
- `--max-num-batched-tokens` topa los tokens en un paso. La clase offline `LLM` tiene un valor por defecto más grande que el servidor. La documentación de vLLM sugiere un valor por encima de 8,192 para rendimiento. Sugiere más aún para modelos pequeños en GPUs grandes.

[La página del presupuesto de tokens](#s-keep-long-prompts-from-stalling-short-ones) da el valor por defecto de cada límite para tu GPU.

Un presupuesto de tokens más grande deja que los prompts largos terminen su prefill en menos pasos. Los streams en ejecución reciben menos de cada paso, cosa que a un job por lotes no le importa.

Medimos el presupuesto en nuestro DGX Spark, donde 16,384 dio intervalos más largos entre tokens a una tasa baja. [La página de prompts largos](#s-keep-long-prompts-from-stalling-short-ones) tiene los números. No lo medimos para un job por lotes.

## Comprueba la ejecución

Observa `vllm:num_requests_running` y `vllm:kv_cache_usage_perc`. Si el uso de la caché se queda cerca de 1 y las peticiones esperan, el pool topa el lote. Agrega memoria con una caché KV en FP8 o una longitud máxima más corta. Si el conteo de activas se queda en el límite de `--max-num-seqs` con caché libre, sube el límite.

```takeaways
- Usa la clase offline LLM para una lista fija, y pasa la lista completa en una sola llamada.
- Sube la concurrencia hasta que la salida deje de crecer. En nuestra L4 fueron unos 32 usuarios.
- Sube el presupuesto de tokens para un job por lotes, porque un primer token lento no cuesta nada ahí.
```

Sources: capture/gpu/summary/l4.json (load.vllm, rate.vllm), vLLM documentation at v0.31.0 (docs/configuration/optimization.md), the vLLM source at v0.31.0 (vllm/entrypoints/llm.py, vllm/entrypoints/cli/).