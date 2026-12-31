# Glosario

> Cada término de abajo tiene un solo significado a lo largo del manual y nombra la sección que lo define.

Cada término se define una vez, en la sección que nombra la última columna. Los significados vienen del código de SGLang en el tag, las capturas, y los papers que citan las secciones.

| Término | Significado en este manual | Definido en |
|---|---|---|
| Acceptance length | El número de tokens comprometidos por verify pass: los tokens draft aceptados más un token bonus | [4.4](#s-speculative-decoding) |
| Attention backend | La clase que calcula la atención sobre la caché KV por páginas para un lote | [4.2](#s-attention-backend) |
| Attention data parallelism | Dentro de un grupo TP, las capas de atención corren en paralelo de datos mientras las capas feed-forward o de expertos siguen divididas entre todas las GPUs | [6.1](#s-tp-size-dp-size-and-attn-dp-size) |
| Invariancia de lote | Una propiedad del kernel: el resultado para una fila no depende de las otras filas, porque el orden de reducción está fijo | [4.6](#s-deterministic-inference-and-logprobs) |
| Bootstrap room | El número que un servidor de prefill y un servidor de decode usan para encontrarse con la mitad de una petición del otro | [6.3](#s-prefill-decode-disaggregation) |
| Breakable graph | Una captura que termina un segmento en cada op que debe correr de forma eager, corre esa op, e inicia el siguiente segmento | [4.1](#s-forwardmode-and-cuda-graphs) |
| Capture bucket | Un tamaño de lote para el que SGLang registra un decode graph al arrancar | [4.1](#s-forwardmode-and-cuda-graphs) |
| Concurrency (benchmark) | La suma de la latencia end-to-end de cada petición dividida entre la duración de la ejecución | [5.1](#s-sglang-benchmark-serving) |
| Constrained decoding | Quitar cada token que rompería la gramática antes de que el muestreador elija uno | [4.5](#s-structured-outputs-with-xgrammar) |
| Counter | Un total de Prometheus que solo crece, leído con una tasa sobre una ventana | [5.2](#s-the-metrics-endpoint) |
| CUDA graph | Un registro de lanzamientos de kernel con shapes y direcciones fijos que la GPU reproduce con una sola llamada de CPU | [4.1](#s-forwardmode-and-cuda-graphs) |
| Data parallelism (DP) | Varias copias completas del modelo, cada una con sus propias peticiones y su propia caché KV | [6.1](#s-tp-size-dp-size-and-attn-dp-size) |
| Decode | El bucle que produce cada token siguiente, un forward pass por token y por petición | [1.3](#s-what-the-server-does-with-your-request) |
| DetokenizerManager | El proceso que convierte ids de token de salida en texto y lo devuelve al TokenizerManager. Es el gestor del detokenizador | [2.1](#s-sglang-serve-and-the-three-processes) |
| Draft model | Un modelo o cabeza pequeño que propone los siguientes tokens de forma barata | [4.4](#s-speculative-decoding) |
| EPLB | El balanceador de carga del paralelismo de expertos, que registra el uso de expertos y mueve expertos entre GPUs | [6.2](#s-moe-serving-deepep-and-eplb) |
| Expert parallelism (EP) | Los expertos de cada capa MoE se dividen entre GPUs, y los tokens se mueven hacia los expertos | [6.2](#s-moe-serving-deepep-and-eplb) |
| ForwardMode | La etiqueta sobre un lote que le dice al model runner qué tipo de paso correr | [4.1](#s-forwardmode-and-cuda-graphs) |
| Gauge | Un valor que el scheduler sobrescribe en cada intervalo de log, así que un scrape ve solo el último valor | [5.2](#s-the-metrics-endpoint) |
| GEMM backend | La biblioteca de kernels que multiplica pesos cuantizados | [4.3](#s-quantization) |
| Goodput | Peticiones por segundo que cumplen una meta de TTFT y una meta de TPOT al mismo tiempo | [1.3](#s-what-the-server-does-with-your-request) |
| Grammar queue | La lista de peticiones cuya gramática todavía se está compilando | [4.5](#s-structured-outputs-with-xgrammar) |
| Grouped-query attention | Varias cabezas de query comparten una cabeza de clave y valor, así que un modelo tiene menos cabezas KV que cabezas de atención | [3.1](#s-kv-bytes-per-token-and-the-kv-pool) |
| HiCache | La caché jerárquica, que extiende el árbol radix desde la memoria GPU a la memoria del host y al storage | [3.5](#s-eviction-policies-and-hicache) |
| Histogram | Un conjunto de contadores, uno por bucket, del que lees percentiles con una tasa sobre una ventana | [5.2](#s-the-metrics-endpoint) |
| ITL | Cada intervalo entre dos chunks en streaming, agrupados entre todas las peticiones | [5.1](#s-sglang-benchmark-serving) |
| KV cache | Las claves y los valores almacenados de cada token anterior, para cada capa, guardados para que decode no los calcule de nuevo | [3.1](#s-kv-bytes-per-token-and-the-kv-pool) |
| KV cache dtype | El formato de las claves y los valores en caché | [4.3](#s-quantization) |
| KV pool | La memoria que guarda las claves y los valores de cada token que el servidor conserva | [1.2](#s-check-that-the-server-is-healthy) |
| L1, L2, L3 | Los niveles de HiCache: el pool de GPU, un pool en memoria del host fijada, y un backend de storage compartido opcional | [3.5](#s-eviction-policies-and-hicache) |
| Logprob | La probabilidad logarítmica de un token bajo la distribución de la que muestreó el servidor | [4.6](#s-deterministic-inference-and-logprobs) |
| Mamba layer | Una capa de espacio de estados o atención lineal que guarda un estado de tamaño fijo por secuencia | [3.6](#s-hybrid-models-and-the-cache) |
| Tasa de coincidencia | Los caracteres de una petición nueva que coinciden con el árbol del gateway, divididos entre la longitud de la petición | [6.4](#s-sgl-model-gateway) |
| Memory release | `POST /release_memory_occupation` libera memoria GPU por tag, y `POST /resume_memory_occupation` la devuelve | [7.2](#s-sglang-as-an-rl-rollout-engine) |
| Model world | El conjunto de GPUs que entre todas guardan una copia del modelo | [6.1](#s-tp-size-dp-size-and-attn-dp-size) |
| Multi-head latent attention (MLA) | La atención de DeepSeek, que guarda un latent comprimido por token en lugar de claves y valores por cabeza | [3.1](#s-kv-bytes-per-token-and-the-kv-pool) |
| Native API | Los endpoints de SGLang, principalmente `POST /generate` | [2.5](#s-streaming-stop-strings-and-the-openai-api) |
| New token ratio | La porción de la salida restante que el scheduler espera que use una petición corriendo | [2.3](#s-admission-and-retraction) |
| Offline quantization | El checkpoint ya guarda pesos de pocos bits y sus escalas | [4.3](#s-quantization) |
| Online quantization | SGLang convierte pesos de precisión completa al cargar | [4.3](#s-quantization) |
| OpenAI API | Los endpoints `/v1/chat/completions`, `/v1/completions`, y `/v1/models` en el formato de OpenAI | [2.5](#s-streaming-stop-strings-and-the-openai-api) |
| Overlap scheduling | Correr el trabajo de CPU de un lote al mismo tiempo que el trabajo de GPU de otro lote | [2.4](#s-the-overlap-scheduler) |
| Pause and resume | `POST /pause_generation` con un modo, cuyo valor por defecto `abort` termina cada petición corriendo | [7.2](#s-sglang-as-an-rl-rollout-engine) |
| Peak concurrent requests | El conteo más alto de peticiones activas en cualquier punto dentro de una segunda de una ejecución de benchmark | [5.1](#s-sglang-benchmark-serving) |
| Pipeline parallelism (PP) | Capas completas van a distintas GPUs en orden, y `--pp-size` fija el número de etapas | [6.1](#s-tp-size-dp-size-and-attn-dp-size) |
| Prefill | El forward pass sobre todo el prompt, que calcula sus claves y valores y el primer token de salida | [1.3](#s-what-the-server-does-with-your-request) |
| Prefill-decode disaggregation (PD) | Dos tipos de servidores SGLang, uno para prefill y uno para decode, con el KV movido entre ellos | [6.3](#s-prefill-decode-disaggregation) |
| RadixCache | Un árbol radix sobre secuencias de tokens cuyos nodos guardan los índices de slots KV de los tokens en sus aristas | [3.3](#s-radixcache) |
| ReqToTokenPool | Una tabla con una fila por petición corriendo y una columna por posición de token | [3.1](#s-kv-bytes-per-token-and-the-kv-pool) |
| Retraction | Quitar peticiones corriendo del lote de decode para liberar sus slots KV y ponerlas de vuelta en la cola | [2.3](#s-admission-and-retraction) |
| Schedule policy | La regla que ordena la cola de espera antes de la admisión, fijada con `--schedule-policy` | [2.2](#s-the-scheduler-loop-and-schedule-policy) |
| Scheduler | El proceso aparte que es dueño de la GPU, arma cada lote, lo corre, y muestrea | [2.1](#s-sglang-serve-and-the-three-processes) |
| Scheduler loop | La función que corre para siempre en el proceso scheduler, un lote por turno | [2.2](#s-the-scheduler-loop-and-schedule-policy) |
| Sliding-window attention (SWA) | Atención que lee solo los últimos unos miles de tokens | [3.6](#s-hybrid-models-and-the-cache) |
| Stop condition | Una regla que termina una petición: un stop token, una stop string, una regex, un límite de longitud, un abort, o el fin de una gramática | [2.5](#s-streaming-stop-strings-and-the-openai-api) |
| Tail-Optimized LRU (tlru) | Una política de evicción que conserva solo la parte de una conversación que necesita la meta de latencia del siguiente turno | [3.5](#s-eviction-policies-and-hicache) |
| Tensor parallelism (TP) | Las matrices de pesos de cada capa se cortan en `--tp-size` rebanadas, una por GPU | [6.1](#s-tp-size-dp-size-and-attn-dp-size) |
| Throughput | Tokens de salida por segundo entre todos los usuarios | [1.3](#s-what-the-server-does-with-your-request) |
| TokenizerManager | El objeto en el proceso principal que recibe cada petición, aplica el chat template, y la tokeniza. Es el tokenizador | [2.1](#s-sglang-serve-and-the-three-processes) |
| TokenToKVPoolAllocator | La lista libre de slots KV | [3.1](#s-kv-bytes-per-token-and-the-kv-pool) |
| TPOT | Para cada petición, el tiempo después del primer token dividido entre los tokens de salida restantes | [5.1](#s-sglang-benchmark-serving) |
| TreeNode | Un nodo del árbol radix, con sus hijos indexados por su primer token y el token que corre en su arista | [3.3](#s-radixcache) |
| TTFT | El tiempo desde enviar una petición hasta recibir el primer chunk en streaming | [5.1](#s-sglang-benchmark-serving) |
| Solapamiento de dos lotes (TBO) | El scheduler corta un lote en dos micro-lotes, así que uno corre atención mientras el otro espera a la comunicación | [6.2](#s-moe-serving-deepep-and-eplb) |
| Verify pass | Un forward del modelo objetivo sobre todos los tokens propuestos, que acepta el prefijo coincidente más largo y agrega un token | [4.4](#s-speculative-decoding) |
| Weight quantization | Guardar los pesos del modelo en menos bits, como FP8, FP4, o INT4 | [4.3](#s-quantization) |
| Weight-update session | `begin_weight_update`, una o más llamadas `update_weights_from_*`, luego `end_weight_update` | [7.2](#s-sglang-as-an-rl-rollout-engine) |

Sources: the term definitions in every file under sections/; front.md.