# Cómo funciona el motor de inferencia: PagedAttention, lotes continuos y procesamiento inicial por fragmentos

> El rendimiento de un motor de serving moderno descansa en tres valores por defecto que se acumulan entre sí, no en un solo truco. PagedAttention está siempre activo. El continuous batching inyecta nuevas peticiones en el batch activo entre iteraciones de decode. El chunked prefill divide en trozos los prompts largos para que los tokens de decode nunca sufran inanición. Activa las tres y un Llama 3.3 70B FP8 en una H100 SXM5 alcanza 2.200-2.400 tok/s con 128 concurrentes — aproximadamente un 25% por encima del valor por defecto del propio vLLM y 3-4x un bucle ingenuo en PyTorch. Esta lección lee el scheduler y el kernel de atención de vLLM — el motor de referencia para las tres técnicas — a un nivel que puedes diagramar, y termina con un batcher continuo de juguete en `code/main.py` que planifica prefill y decode igual que lo hace vLLM.

**Tipo:** Aprendizaje
**Lenguajes:** Python, TypeScript (stdlib, scheduler de continuous batching de juguete)
**Prerrequisitos:** Fase 17 · 01 (Model Serving), Fase 11 (LLM Engineering)
**Tiempo:** ~75 minutos

## Objetivos de aprendizaje

- Explicar PagedAttention como un asignador de KV cache: bloques, tablas de bloques y por qué la fragmentación se mantiene por debajo del 4% bajo carga de producción.
- Diagramar el continuous batching a nivel de iteración: cómo las secuencias terminadas salen del batch y otras nuevas entran sin vaciarlo.
- Describir el chunked prefill en una frase y nombrar qué métrica de latencia protege (pista: es la cola del ITL de los decodes concurrentes, no el rendimiento medio).
- Comprobar una combinación de características de vLLM contra la matriz de compatibilidad de tu versión antes de activar todas las optimizaciones a la vez.

## El problema

Un bucle de serving ingenuo en PyTorch atiende una petición cada vez: tokenizar, prefill, decode hasta EOS, devolver. Con un usuario funciona. Con cien, es una fila de gente paciente. La solución obvia — el static batching — hace padding de cada petición hasta el prompt más largo de la ventana, hace padding de cada decode hasta la salida esperada más larga, y detiene todo el batch en la secuencia más lenta. Pagas por padding que nunca usas, y las peticiones rápidas esperan a las lentas.

vLLM resuelve tres problemas a la vez. PagedAttention evita que la fragmentación del KV cache se coma el 60-80% de la memoria de la GPU, como ocurre con la asignación contigua clásica. El continuous batching deja que las peticiones entren y salgan del batch entre cada iteración de decode, así que el batch siempre está lleno de trabajo real. El chunked prefill parte un prompt de 32k tokens en trozos de ~512 tokens que se intercalan con el decode, de modo que un prompt largo no congela cada token de decode en la GPU.

El valor por defecto en producción en 2026 es tener las tres activadas. Necesitas entender qué hace cada una porque los modos de fallo están todos en el scheduler, no en el modelo.

## El concepto

### PagedAttention como sistema de memoria virtual

Un KV cache ocupa `num_layers × 2 × num_heads × head_dim × seq_len × bytes_per_element` por secuencia. Para un Llama 3.3 70B con 8192 tokens, eso es aproximadamente 1,25 GB por secuencia en BF16. Si reservas por adelantado 8192 slots para cada petición pero la petición media solo usa 1500 tokens, desperdicias aproximadamente el 82% del HBM que reservaste. El batching clásico paga este desperdicio.

PagedAttention toma prestada la idea de la memoria virtual del sistema operativo. El KV cache no es contiguo por secuencia. Se asigna en bloques de tamaño fijo (16 tokens por defecto). Cada secuencia tiene una tabla de bloques que mapea sus posiciones lógicas de tokens a IDs de bloques físicos. Cuando una secuencia crece más allá de sus bloques asignados, se añade un bloque más. Cuando termina, sus bloques vuelven al pool.

La fragmentación baja del 60-80% (clásico) a menos del 4% (PagedAttention). No activas PagedAttention con un flag — es el único asignador que trae vLLM. El knob es `--gpu-memory-utilization` (0.9 por defecto), que le dice a vLLM cuánto HBM reservar para bloques de KV tras cargar los pesos y las activaciones.

### Continuous batching a nivel de iteración

El antiguo "dynamic batching" esperaba una ventana (digamos 10 ms) para llenar un batch y luego ejecutaba prefill + decode + decode + decode hasta que todas las secuencias terminaban. Las secuencias rápidas salían antes y se quedaban inactivas mientras la GPU terminaba con las lentas.

El continuous batching opera entre cada paso de decode. Llama al conjunto de secuencias en ejecución la lista `RUNNING`. En cada iteración:

1. Cualquier secuencia en `RUNNING` que acaba de llegar a EOS o a su max_tokens se elimina.
2. El scheduler mira la cola de espera. Si hay bloques de KV libres, admite nuevas secuencias (prefill o reanudadas).
3. La pasada forward se ejecuta sobre lo que esté ahora en `RUNNING`, emitiendo un nuevo token por secuencia.

El tamaño de batch nunca se rellena hasta un número fijo. Las secuencias en distintas posiciones de su salida comparten una única pasada forward fusionada. En el vLLM de 2026 esto se llama el `V1 scheduler`. La invariante clave: el scheduler se ejecuta una vez por iteración de decode, no una vez por petición.

### Chunked prefill protege la cola del ITL

El prefill está limitado por cómputo. Un prompt de 32k tokens en un Llama 3.3 70B lleva ~800 ms de prefill puro en una H100. Mientras corre el prefill, los tokens de decode de todas las demás secuencias del batch esperan. En un bucle de serving, la latencia del primer token (TTFT) de un prompt largo se convierte en un pico de latencia entre tokens (ITL) para decenas de otros usuarios.

El chunked prefill divide el prefill en trozos de tamaño fijo (512 tokens por defecto) y planifica cada trozo como una unidad. Entre trozos, el scheduler puede hacer avanzar las secuencias de decode un token. Cambias un pequeño golpe de latencia absoluto en el prefill (unos pocos ms por trozo) por un jitter mucho menor en el tiempo de decode. El ITL P99 bajo carga mixta baja de ~50 ms a ~15 ms en benchmarks publicados.

### Los tres valores por defecto interactúan

Las tres características se presuponen entre sí. PagedAttention le da al scheduler un recurso de KV de granularidad fina con el que negociar. El continuous batching necesita ese recurso de granularidad fina para que admitir una nueva secuencia no fuerce una reorganización global. El chunked prefill es una decisión que el scheduler toma sobre la misma lista `RUNNING` — es una política más del scheduler, no un sistema separado.

No necesitas conocer cada flag. Necesitas saber qué optimiza el scheduler: goodput bajo un presupuesto de bloques de KV, sujeto al troceado del chunked prefill.

### Comprueba la matriz de compatibilidad

Comprueba cada combinación de características contra la matriz de compatibilidad de tu versión exacta de vLLM antes de activarlas todas a la vez, porque lo que se combina bien cambia entre releases. En v0.18.0 la matriz de características marca el speculative decoding como compatible con chunked prefill y prefix caching, y la página de speculative decoding enumera dos incompatibilidades conocidas: pipeline parallelism hasta v0.15.0 y draft-model speculation hasta v0.10.0. En cuanto al método de draft en sí, el valor por defecto en 2026 suele ser EAGLE-3 (`"method": "eagle3"`), cubierto en la Phase 17 · 05.

### Números que deberías recordar

- Llama 3.3 70B FP8, H100 SXM5, 128 concurrentes, las tres activadas: 2.200-2.400 tok/s.
- Mismo modelo, vLLM por defecto (sin chunked prefill): ~1.800 tok/s.
- Mismo modelo, bucle forward ingenuo en PyTorch: ~600 tok/s.
- Desperdicio por fragmentación del KV bajo PagedAttention a carga de producción: <4%.
- ITL P99 bajo carga mixta: ~15 ms con chunked prefill, ~50 ms sin él.

### Qué aspecto tiene el scheduler

```
while True:
    finished = [s for s in RUNNING if s.is_done()]
    for s in finished: release_blocks(s); RUNNING.remove(s)

    while WAITING and hay_bloques_libres_para(WAITING[0]):
        s = WAITING.pop(0)
        allocate_initial_blocks(s)
        RUNNING.append(s)

    # planifica los bloques de precarga y la decodificación en un solo lote
    batch = []
    for s in RUNNING:
        if s.in_prefill:
            batch.append(next_prefill_chunk(s))   # e.g. 512 tokens
        else:
            batch.append(decode_one_token(s))     # 1 token

    run_forward(batch)                            # one fused GPU call
```

`code/main.py` es exactamente este bucle en Python de stdlib, con conteos de tokens falsos y latencia de forward falsa. Ejecutarlo muestra cómo el chunked prefill mantiene vivas las secuencias de decode durante un prefill largo.

```figure
tensor-parallel
```

## Úsalo

`code/main.py` simula un scheduler al estilo vLLM con características activables. Ejecútalo para ver:

- Modo `NAIVE`: una petición cada vez, sin batching.
- Modo `STATIC`: padding y espera, batching clásico.
- Modo `CONTINUOUS`: admisión y liberación a nivel de iteración.
- Modo `CONTINUOUS + CHUNKED`: trozos de prefill intercalados con decode.

La salida muestra el rendimiento total (tokens por segundo virtual), la media de TTFT y el ITL P99. La fila `CONTINUOUS + CHUNKED` debería dominar en tráfico mixto.

## Entrégalo

Esta lección produce `outputs/skill-vllm-scheduler-reader.md`. Dada una configuración de serving (tamaño de batch, utilización de la memoria de KV, tamaño del chunked prefill, configuración de speculative decoding), produce un diagnóstico del scheduler que señala cuál de los tres valores por defecto está actuando como cuello de botella y qué ajustar.

## Ejercicios

1. Ejecuta `code/main.py`. Compara `STATIC` con `CONTINUOUS` en un workload con peticiones cortas y largas mezcladas. ¿De dónde viene la brecha de rendimiento — de la eficiencia del prefill, de la del decode o de la latencia de cola?
2. Modifica el scheduler de juguete para añadir `--max-num-batched-tokens`. ¿Cuál es el valor correcto para una H100 ejecutando un Llama 3.3 70B FP8? (Pista: es una función del tamaño de bloque de KV y del número de bloques libres, no del HBM bruto.)
3. Relee las release notes de vLLM v0.18.0. ¿Qué combinaciones de flags son mutuamente excluyentes? Enúmeralas.
4. Calcula el desperdicio por fragmentación del KV cache para un trace de 1.000 peticiones con media de 1.500 tokens de salida y desviación estándar de 600 tokens, bajo (a) asignación contigua por petición con máximo de 8192 y (b) PagedAttention con bloques de 16 tokens.
5. Explica en un párrafo por qué el chunked prefill ayuda al ITL P99 pero no al rendimiento de forma aislada. ¿De dónde viene en la práctica la ganancia de rendimiento?

## Términos clave

| Término | Lo que dice la gente | Lo que significa realmente |
|------|------------------------|--------|
| PagedAttention | "el truco del KV" | Asignador de bloques de tamaño fijo para el KV cache; fragmentación <4% |
| Block table | "la tabla de páginas" | Mapa por secuencia de la posición lógica de tokens al bloque de KV físico |
| Continuous batching | "dynamic batching, pero bien hecho" | Decisiones de admisión y liberación tomadas en cada iteración de decode |
| Chunked prefill | "partir el prefill" | Partir un prefill largo en trozos de 512 tokens intercalados con decode |
| TTFT | "tiempo del primer token" | Prefill + cola + red; dominado por el prefill en prompts largos |
| ITL | "latencia entre tokens" | Tiempo entre tokens de decode consecutivos; dominado por el tamaño de batch |
| Goodput | "rendimiento que cumple el SLO" | Peticiones/seg que aún cumplen los objetivos de TTFT e ITL (la Phase 17 · 08 lo reporta como la proporción de peticiones) |
| V1 scheduler | "el nuevo scheduler" | El scheduler de vLLM en 2026; ejecuta continuous batching con chunked prefill |
| `--gpu-memory-utilization` | "el knob de memoria" | Fracción del HBM reservada para bloques de KV después de pesos y activaciones |

## Lecturas adicionales

- [Documentación de vLLM — Speculative Decoding](https://docs.vllm.ai/en/latest/features/spec_decode/) — fuente oficial de la compatibilidad entre chunked prefill y speculative decoding.
- [Release Notes de vLLM (NVIDIA)](https://docs.nvidia.com/deeplearning/frameworks/vllm-release-notes/index.html) — cadencia de releases de 2026 y comportamiento específico por versión.
- [Blog de vLLM — PagedAttention](https://blog.vllm.ai/2023/06/20/vllm.html) — el artículo original que sigue definiendo cómo pensar el asignador.
- [Paper de PagedAttention (arXiv:2309.06180)](https://arxiv.org/abs/2309.06180) — análisis de la fragmentación y diseño del scheduler.
- [Aleksa Gordic — Inside vLLM](https://www.aleksagordic.com/blog/vllm) — recorrido detallado del scheduler V1 con flame graphs.