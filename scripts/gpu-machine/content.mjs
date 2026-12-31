const lesson = (path, title) => ({ href: `/lesson?path=${encodeURIComponent(path)}`, title });
const manual = (anchor, title) => ({ href: `manual-sglang-101.html#${anchor}`, title });
const P17 = "phases/17-infrastructure-and-production/";

export const PART_ORDER = ["ingress", "tokenizer", "scheduler", "link", "sms", "l2", "weights", "pool", "detok", "package", "cooler"];

export const NAMES = {
  ingress: "ENTRADA DE PROMPT",
  tokenizer: "TOKENIZER",
  scheduler: "SCHEDULER",
  link: { l4: "PCIE GEN4 X16", gb10: "NVLINK-C2C" },
  sms: "SMs + TENSOR CORES",
  l2: "CACHÉ L2",
  weights: "PESOS",
  pool: "POOL KV",
  detok: "DETOKENIZADOR",
  package: "PAQUETE",
  cooler: "DISIPADOR",
};

export const INFO = {
  ingress: {
    name: "Puerto de red",
    is: "Por donde entra la petición a la máquina y por donde sale la respuesta.",
    does: {
      l4: "La petición llega a la CPU host por la red. La GPU nunca ve texto: ve ids de token que el host envía por PCIe.",
      gb10: "La petición llega al dielet de CPU del GB10 por la red. La CPU y la GPU comparten una memoria, así que el texto y los ids de token nunca cruzan una ranura de tarjeta.",
    },
    why: "El motor de servicio son tres procesos en la CPU y un modelo en la GPU. El puerto es el borde de ese sistema.",
    without: "Nada llega al motor.",
    lesson: manual("s-what-the-server-does-with-your-request", "SGLang 101, sección 1.3: qué hace el servidor con tu petición"),
  },
  tokenizer: {
    name: "Proceso de tokenización",
    is: "El primero de los tres procesos de SGLang. Corre en la CPU.",
    does: { l4: "Convierte el texto del prompt en ids de token en la CPU host. La máquina muestra 512 ids para la prueba de carga y hasta 4,224 para el prompt compartido más largo.", gb10: "Convierte el texto del prompt en ids de token en uno de los 20 núcleos Arm. El dibujo lo pone en el primer clúster de 10 núcleos." },
    why: "El modelo lee ids de token, no texto, y el conteo de ids decide el costo KV de la petición.",
    without: "El scheduler no tiene nada que contar, así que no puede admitir la petición.",
    lesson: manual("s-sglang-serve-and-the-three-processes", "SGLang 101, sección 2.1: los tres procesos"),
  },
  scheduler: {
    name: "Proceso de planificación",
    is: "El proceso que decide qué peticiones se atienden en el siguiente paso de la GPU.",
    does: { l4: "Admite una petición solo cuando el pool KV tiene espacio para su prompt y su salida. En la L4 con BF16 el pool sostiene 24,094 tokens, así que caben 37 peticiones de 640 tokens. El árbol radix que encuentra prefijos compartidos vive aquí también.", gb10: "Admite una petición solo cuando el pool KV tiene espacio. En el GB10 con BF16 el pool sostiene 234,600 tokens, así que 64 peticiones usan cerca del 17 por ciento. El árbol radix que encuentra prefijos compartidos vive aquí también." },
    why: "El pool es el límite duro. Cada admisión es una decisión sobre memoria, no sobre cómputo.",
    without: "Las peticiones desbordarían el pool, y el motor tendría que retirarlas a mitad de la decodificación.",
    lesson: manual("s-admission-and-retraction", "SGLang 101, sección 2.3: admisión y retracción"),
  },
  link: {
    name: { l4: "Ranura PCIe Gen4 x16 y riser", gb10: "NVLink-C2C entre los dielets" },
    is: { l4: "El enlace entre el host y la tarjeta. NVIDIA lista PCIe Gen4 x16 para la L4.", gb10: "El enlace chip a chip entre el dielet de CPU y el dielet de GPU. NVIDIA da a la GPU unos 600 GB/s de ancho de banda agregado por él." },
    does: { l4: "Los ids de token lo cruzan una vez por petición. Sin CUDA graphs, cada lanzamiento de kernel de cada paso de decodificación también lo cruza como comando desde el host.", gb10: "El dielet de GPU lee los ids de token, los pesos y la caché KV del LPDDR5X compartido por él. Los controladores de memoria están en el dielet de CPU." },
    why: "Un lanzamiento cuesta microsegundos. Un paso de decodificación cuesta decenas de milisegundos. Así que los huecos de lanzamiento son pequeños junto a la lectura de pesos, y CUDA graphs cambió el tiempo de paso medido en la L4 en menos de un 1 por ciento hasta 16 usuarios.",
    without: { l4: "La GPU se queda sin trabajo y sin entradas.", gb10: "El dielet de GPU no alcanza la memoria, porque el subsistema de memoria está en el otro dielet." },
    lesson: manual("s-forwardmode-and-cuda-graphs", "SGLang 101, sección 4.1: CUDA graphs"),
  },
  sms: {
    name: { l4: "58 multiprocesadores de streaming", gb10: "El campo de SMs del dielet de GPU" },
    is: { l4: "Las unidades de cómputo del die AD104. NVIDIA lista 58 SMs en 5 GPCs, con 4 Tensor Cores de cuarta generación en cada SM, 232 en total.", gb10: "Las unidades de cómputo del dielet de GPU Blackwell. NVIDIA lista 6,144 núcleos CUDA y Tensor Cores de quinta generación, y no publica el conteo de SMs, así que el dibujo muestra teselas abstractas." },
    does: "El prefill envía cientos o miles de tokens por cada capa a la vez, así que los Tensor Cores se mantienen ocupados. La decodificación envía un token por petición activa por cada capa, así que los SMs esperan por los pesos la mayor parte del tiempo.",
    why: "El mismo silicio está limitado por cómputo en el prefill y por memoria en la decodificación.",
    without: "Nada se calcula.",
    lesson: lesson(P17 + "08-inference-metrics-goodput", "Métricas de inferencia y goodput"),
  },
  l2: {
    name: { l4: "Caché L2, 48 MB", gb10: "L2 de gráficos, 24 MB" },
    is: "La caché entre los controladores de memoria y los SMs.",
    does: { l4: "Cada peso pasa por la L2 en su camino a los SMs. Con 48 MB sostiene cerca del 0.3 por ciento de los 16.41 GB de pesos BF16, así que cada paso de decodificación vuelve a transmitir los pesos desde GDDR6.", gb10: "Cada peso pasa por la L2 de gráficos de 24 MB en su camino a los SMs. Los pesos ocupan decenas de GB, así que cada paso de decodificación vuelve a transmitir los expertos elegidos desde LPDDR5X." },
    why: "Una caché ayuda cuando los datos se reusan pronto. Los pesos de un modelo grande se usan una vez por paso y son mucho más grandes que la caché.",
    without: "Los SMs irían por la memoria sin etapa intermedia, y nada más cambiaría mucho: el ancho de banda de la memoria marca el ritmo.",
    lesson: manual("s-forwardmode-and-cuda-graphs", "SGLang 101, sección 4.1"),
  },
  weights: {
    name: { l4: "Pesos en GDDR6", gb10: "Pesos en LPDDR5X" },
    is: { l4: "La región de memoria que guarda el modelo. El log de arranque dice 15.28 GB de pesos BF16 para Qwen3-8B, o 8.81 GB para el checkpoint FP8.", gb10: "La región de memoria unificada que guarda el modelo. El log de arranque dice 57.75 GB de pesos BF16 para Qwen3-30B-A3B, o 29.75 GB para FP8." },
    does: { l4: "La memoria se intercala entre los canales de 32 bits, así que cada paquete guarda una porción de cada tensor. Un paso de decodificación los lee a todos, desde los seis canales a la vez. A los 300 GB/s pico, 16.41 GB toman 54.7 ms. El paso medido con un usuario tomó 60.16 ms.", gb10: "El modelo es una mezcla de expertos, así que un paso de decodificación lee solo los expertos que eligieron sus tokens. La memoria se comparte con la CPU y da 273 GB/s." },
    why: "Esta es la lectura que marca el ritmo de la decodificación. Reduce a la mitad los bytes y el paso se vuelve más rápido: FP8 bajó el paso de la L4 de 60.16 a 39.66 ms con un usuario.",
    without: "No hay modelo.",
    lesson: lesson(P17 + "09-production-quantization", "Cuantización en producción"),
  },
  pool: {
    name: "Pool KV",
    is: "Las ranuras de token que guardan las llaves y los valores de cada petición activa y de cada prefijo en caché.",
    does: "SGLang dimensiona el pool al arranque desde la fracción de memoria y lo cuenta en tokens. Cada celda de los paquetes representa una porción del pool. Las celdas amarillas son esta petición, las celdas verde azulado son otras peticiones, y las naranjas son prefijos compartidos que el árbol radix reutiliza.",
    why: "El pool decide cuántos usuarios caben. En la L4, FP8 lo agrandó de 24,094 a 142,369 tokens. Con una fracción de memoria de 0.74 se encogió a 6,559 tokens para BF16, y cuatro prefijos de 2,048 tokens ya no cabían.",
    without: "Cada paso de decodificación calcularía de nuevo las llaves y los valores de toda la conversación.",
    lesson: manual("s-kv-bytes-per-token-and-the-kv-pool", "SGLang 101, sección 3.1: el pool KV"),
  },
  detok: {
    name: "Proceso de detokenización",
    is: "El tercer proceso de SGLang. Corre en la CPU.",
    does: "Convierte cada id de token nuevo de vuelta en texto y lo transmite al cliente.",
    why: "La transmisión permite al usuario leer el primer token tras el tiempo al primer token, no tras la respuesta completa.",
    without: "El cliente recibe ids de token, o espera la respuesta completa.",
    lesson: manual("s-streaming-stop-strings-and-the-openai-api", "SGLang 101, sección 2.5: transmisión"),
  },
  package: {
    name: { l4: "Paquete de GPU: sustrato, die y bolas", gb10: "Paquete GB10: dos dielets en un sustrato" },
    is: { l4: "El die AD104 se sienta sobre un sustrato, y el sustrato sobre una cuadrícula de bolas de soldadura en la tarjeta. Desarma la máquina para ver las capas. NVIDIA no publica el tamaño del die ni el conteo de bolas, así que ambos se dibujan a un tamaño plausible.", gb10: "Un dielet S con la CPU y el subsistema de memoria, y un dielet G con la GPU, ambos en TSMC 3nm, en encapsulado 2.5D. Desarma la máquina para ver las capas." },
    does: "Las bolas llevan la energía y todas las señales de memoria y PCIe desde la placa hacia el paquete. Los bumps bajo el die los llevan hacia el silicio.",
    why: "Cada byte de cada peso cruza estos pines en cada paso de decodificación.",
    without: "El die se queda sin energía y sin memoria.",
    lesson: lesson(P17 + "28-self-hosted-serving-selection", "Selección de serving autoalojado"),
  },
  cooler: {
    name: { l4: "Disipador pasivo", gb10: "Disipador" },
    is: { l4: "La L4 es una tarjeta de 72 W con enfriamiento pasivo. Los ventiladores del servidor empujan aire a través de ella.", gb10: "El chip GB10 tiene un TDP de 140 W para la CPU y la GPU juntas." },
    does: "Se dibuja translúcido para que el die y la memoria sigan a la vista. Desarma la máquina para levantarlo.",
    why: { l4: "Durante la primera serie de pruebas, la L4 alcanzó los 87 °C y redujo la frecuencia de los multiprocesadores a 360 MHz para limitar la temperatura. El paso con un usuario tomó 103.38 ms en lugar de 60.16 ms.", gb10: "Cuando el chip se calienta, puede reducir su frecuencia de reloj. Registra la frecuencia y la temperatura en cada prueba de rendimiento." },
    without: "El reloj baja y cada número de la página empeora.",
    lesson: manual("s-sglang-benchmark-serving", "SGLang 101, sección 5.1: registra el reloj de la GPU"),
  },
};

export const SCENARIOS = [
  { label: "L4 sana", note: "BF16, 8 usuarios, 112.62 tok/s.", config: {} },
  { label: "Un usuario", note: "La lectura de pesos marca el paso: 60.16 ms.", config: { users: 1 } },
  { label: "Pool lleno", note: "64 usuarios, 37 caben, 27 esperan.", config: { users: 64 } },
  { label: "FP8 a 64 usuarios", note: "Pool de 142,369 tokens, 735.91 tok/s.", config: { dtype: "fp8", users: 64 } },
  { label: "Pool pequeño, prefijo largo", note: "0.74, 2,048 tokens compartidos: los prefijos quedan fuera.", config: { workload: "shared", shared: 2048, frac: "0.74" } },
  { label: "Igual, con FP8", note: "107,299 tokens conservan cada prefijo.", config: { workload: "shared", shared: 2048, frac: "0.74", dtype: "fp8" } },
  { label: "Caché radix apagada", note: "4,096 tokens compartidos calculados de nuevo.", config: { workload: "shared", shared: 4096, radix: false } },
  { label: "CUDA graphs apagados", note: "Huecos de lanzamiento: 0.47 ms de 60.63.", config: { graphs: false, users: 1 } },
  { label: "Tarjeta caliente", note: "Reloj limitado: 103.38 ms por paso.", config: { clock: "hot", users: 1 } },
  { label: "GB10, un usuario", note: "Memoria unificada, 32.52 ms por paso.", config: { gpu: "gb10", users: 1 } },
  { label: "GB10 con FP8", note: "La mitad de los bytes: 18.41 ms por paso.", config: { gpu: "gb10", dtype: "fp8", users: 1 } },
];

export const BREAK_NOTES = [
  "Rompió el pool: 64 usuarios, el pool BF16 sostiene 37 de ellos.",
  "Rompió los prefijos: una fracción de memoria de 0.74 deja 6,559 tokens.",
  "Rompió el enfriamiento: la tarjeta se limita a 360 MHz.",
  "Rompió la caché: el árbol radix está apagado.",
  "Rompió los graphs: cada kernel se lanza desde el host.",
];