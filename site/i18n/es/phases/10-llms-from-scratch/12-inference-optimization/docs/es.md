# Optimización de inferencia

> Dos fases definen la inferencia de LLMs. Prefill procesa tu prompt en paralelo — limitada por cómputo. Decode genera tokens de uno en uno — limitada por memoria. Cada optimización apunta a una o ambas.

**Tipo:** Construir
**Lenguajes:** Python
**Prerrequisitos:** Fase 10, Lecciones 01-08 (arquitectura Transformer, atención)
**Tiempo:** ~120 minutos

## Objetivos de aprendizaje

- Implementar la caché KV para eliminar el cómputo redundante durante la generación autorregresiva de tokens
- Explicar las fases de prefill y decode de la inferencia de LLMs y por qué cada una tiene cuellos de botella distintos (limitada por cómputo vs limitada por memoria)
- Implementar batching continuo y los conceptos de PagedAttention para maximizar la utilización de la GPU bajo solicitudes concurrentes
- Comparar las técnicas de optimización de inferencia (caché KV, decodificación especulativa, flash attention) y sus compromisos entre rendimiento y latencia

## El problema

Despliegas Llama 3 70B en 4 GPUs A100. Un solo usuario obtiene ~50 tokens por segundo. Se siente rápido. Luego 100 usuarios acceden al endpoint simultáneamente. El rendimiento cae a 3 tokens/segundo/usuario. Tu factura GPU de $25,000/mes sirve respuestas más despacio de lo que escribe una persona.

El modelo en sí no cambia entre 1 usuario y 100 usuarios. Mismos pesos, misma arquitectura, mismas matemáticas. Lo que cambia es cómo programas el trabajo. La inferencia ingenua desperdicia más del 90% del cómputo de GPU disponible. Un usuario que espera el token 47 mantiene ocupado un slot completo del batch mientras el bus de memoria de la GPU permanece inactivo entre matmuls. Mientras tanto, el prompt de 2,000 tokens de un usuario nuevo podría llenar ese tiempo muerto con cómputo útil.

Esto no es un problema de escalado. Es un problema de planificación. Las técnicas de esta lección — caché KV, batching continuo, PagedAttention, decodificación especulativa, caché de prefijos — son las que separan un $25k/month inference bill from a $5k/mes que sirve el mismo tráfico.

vLLM sirviendo Llama 3 70B en 4xA100-80GB alcanza ~50 tokens/segundo/usuario con baja concurrencia, y sostiene 15-25 TPS/usuario con 100 solicitudes concurrentes mediante batching continuo y PagedAttention. Sin estas optimizaciones, el mismo hardware sirve 5 TPS/usuario a esa concurrencia. Mismas GPUs, mismo modelo, 4x el rendimiento.

## El concepto

### Prefill vs Decode

Cada solicitud de inferencia de LLM tiene dos fases distintas.

**Prefill** procesa el prompt de entrada completo. Todos los tokens son conocidos, así que la atención puede computarse en paralelo a lo largo de la secuencia completa. Es una multiplicación de matrices grande — los núcleos de la GPU se mantienen ocupados. El cuello de botella es el cómputo: cuántos FLOPS puede entregar tu hardware por segundo. Una A100 entrega 312 TFLOPS (BF16). El prefill de un prompt de 4,096 tokens en un modelo de 70B toma ~400ms en una sola A100.

**Decode** genera los tokens de salida de uno en uno. Cada token nuevo atiende a todos los tokens anteriores, pero solo se produce un token por pase hacia adelante. Las matrices de pesos tienen el mismo tamaño que durante el prefill, pero las multiplicas por un solo vector en lugar de por una matriz. Los núcleos de la GPU terminan en microsegundos y luego esperan a que llegue el siguiente lote de pesos desde la memoria. El cuello de botella es el ancho de banda de memoria: qué tan rápido puedes transmitir los pesos del modelo desde la HBM hasta las unidades de cómputo. Una A100 tiene 2 TB/s de ancho de banda. Un modelo de 70B en FP16 ocupa 140 GB. Leer el modelo completo una vez toma 70ms — ese es tu límite inferior para un solo paso de decode.

```mermaid
graph LR
    subgraph "Prefill (ligado a cómputo)"
        P1["Todos los tokens del prompt"] --> P2["Atención paralela"]
        P2 --> P3["Aprovechamiento completo del matmul"]
    end

    subgraph "Decode (ligado a memoria)"
        D1["Un token a la vez"] --> D2["Generación secuencial"]
        D2 --> D3["Esperando lecturas de memoria"]
    end

    P3 --> D1
```

La **relación ops:byte** (también llamada intensidad aritmética) captura este compromiso. Mide cuántas operaciones realizas por cada byte cargado desde la memoria.

```
ops:byte = FLOPs por token / bytes leídos de memoria
```

Durante el prefill con un batch de 4,096 tokens, realizas ~4,096 operaciones de multiplicación-acumulación por cada peso cargado. La relación es alta — estás limitado por cómputo. Durante el decode con tamaño de batch 1, realizas ~1 operación por peso cargado. La relación es baja — estás limitado por memoria.

La idea fundamental: *el decode está limitado por memoria porque lees el modelo completo para producir un solo token*. Cada optimización que sigue reduce lo que lees, aumenta el batch de tokens procesados por lectura, o evita las lecturas por completo.

### Caché KV

Durante la atención, la query de cada token atiende a los vectores de key y value de todos los tokens anteriores. Sin caché, generar el token N requiere recomputar las proyecciones de key y value para todos los N-1 tokens precedentes. El token 1 se proyecta al generar el token 2, otra vez para el token 3, y otra vez para el token 4. Para el token 1,000, has proyectado el token 1 un total de 999 veces.

La caché KV almacena las proyecciones de key y value de todos los tokens anteriores. Al generar el token N, solo computas la key y el value del token N, y luego los concatenas con la K/V cacheada de los tokens 1 a N-1.

```mermaid
graph TD
    subgraph "Sin caché KV"
        A1["Token 5: recalcula K,V de los tokens 1-4"]
        A2["Token 6: recalcula K,V de los tokens 1-5"]
        A3["Token 7: recalcula K,V de los tokens 1-6"]
    end

    subgraph "Con caché KV"
        B1["Token 5: calcula K5,V5, lee K1-4,V1-4 de la caché"]
        B2["Token 6: calcula K6,V6, lee K1-5,V1-5 de la caché"]
        B3["Token 7: calcula K7,V7, lee K1-6,V1-6 de la caché"]
    end
```

**Fórmula de memoria de la caché KV:**

```
KV cache size = 2 * num_layers * num_kv_heads * head_dim * seq_len * bytes_per_param
```

Para Llama 3 70B (80 capas, 8 KV heads con GQA, head_dim=128, BF16):

```
por token: 2 * 80 * 8 * 128 * 2 bytes = 327,680 bytes = 320 KB
con 4,096 tokens: 320 KB * 4,096 = 1.28 GB
con 128K tokens: 320 KB * 131,072 = 40 GB
```

Una sola conversación con contexto de 128K para Llama 3 70B consume 40 GB de caché KV — la mitad de la memoria de una A100. Con 100 usuarios concurrentes a 4K tokens cada uno, solo la caché KV requiere 128 GB. Por eso la gestión de la caché KV es el reto central de la optimización de inferencia.

### Batching continuo

El batching estático espera a que llegue un batch de N solicitudes, las procesa juntas y espera a que *todas* terminen antes de aceptar nuevas solicitudes. Si una solicitud necesita 500 tokens y otra necesita 10, la solicitud corta permanece inactiva durante 490 pasos de decode después de haber terminado.

El batching continuo (también llamado batching a nivel de iteración) inserta nuevas solicitudes en el batch tan pronto como cualquier solicitud se completa. El batch se reevalúa en cada paso de decode. Una solicitud que termina tras 10 tokens se reemplaza inmediatamente por una solicitud en espera.

```mermaid
sequenceDiagram
    participant GPU
    participant R1 as Solicitud 1 (50 tokens)
    participant R2 as Solicitud 2 (10 tokens)
    participant R3 as Solicitud 3 (30 tokens)
    participant R4 as Solicitud 4 (en espera)

    Note over GPU: Batching estático
    GPU->>R1: Procesa el lote [R1, R2, R3]
    Note over R2: R2 termina en el paso 10
    Note over R2: Desperdicia 40 pasos...
    Note over R3: R3 termina en el paso 30
    Note over R3: Desperdicia 20 pasos...
    GPU->>R4: Por fin arranca R4 en el paso 50

    Note over GPU: Batching continuo
    GPU->>R1: Procesa el lote [R1, R2, R3]
    Note over R2: R2 termina en el paso 10
    GPU->>R4: Inserta R4 en el paso 11
    Note over R3: R3 termina en el paso 30
```

La mejora del rendimiento depende de cuánto varían las longitudes de salida. Con longitudes uniformes, el batching continuo se equipara al batching estático. Con longitudes variables (el caso común), el batching continuo puede entregar un rendimiento 2-5x mayor porque los slots de la GPU nunca quedan vacíos.

### PagedAttention

La caché KV de cada solicitud es un bloque contiguo de memoria. A medida que las solicitudes llegan y se van, la memoria se fragmenta — exactamente como la fragmentación de RAM en los sistemas operativos. Una solicitud de 4K tokens necesita 1.28 GB contiguos. Aunque tengas 2 GB libres en total, quizá no tengas 1.28 GB *contiguos*. O desperdicias memoria o rechazas la solicitud.

PagedAttention (de vLLM) aplica memoria virtual al estilo de los sistemas operativos a la caché KV. En lugar de asignar un bloque contiguo por solicitud, asigna "páginas" de tamaño fijo (típicamente de 16 tokens cada una). Las páginas pueden estar en cualquier lugar de la memoria física de la GPU. Una tabla de páginas mapea las posiciones lógicas de la secuencia de cada solicitud a ubicaciones físicas de páginas.

```mermaid
graph TD
    subgraph "Asignación contigua"
        C1["Solicitud A: bloque de 2GB"]
        C2["[libre: 0.5GB]"]
        C3["Solicitud B: bloque de 1GB"]
        C4["[libre: 1.5GB, pero fragmentado]"]
    end

    subgraph "PagedAttention"
        P1["Pool de páginas: 256 páginas de 16 tokens"]
        P2["Solicitud A: páginas 3,7,12,45,88..."]
        P3["Solicitud B: páginas 1,4,9,22,67..."]
        P4["Sin fragmentación, sin desperdicio"]
    end
```

PagedAttention también habilita **copy-on-write** para prefijos compartidos. Si 50 solicitudes comparten el mismo system prompt, las páginas de caché KV de ese system prompt se almacenan una vez y son referenciadas por las 50 solicitudes. Solo cuando una solicitud diverge (mensajes de usuario distintos) obtiene sus propias páginas. Esto recorta drásticamente el uso de memoria en aplicaciones con system prompts compartidos.

vLLM reporta un desperdicio de memoria casi nulo (~4% frente a ~60-80% en la asignación ingenua) mediante PagedAttention.

### Decodificación especulativa

El decode es lento porque es secuencial — generas un token, lo realimentas, generas el siguiente. Pero ¿y si pudieras adivinar los siguientes 5 tokens de forma barata y luego verificarlos todos a la vez?

La decodificación especulativa usa un **modelo draft** pequeño y rápido para generar K tokens candidatos. El gran **modelo objetivo** procesa después los K candidatos en un solo pase hacia adelante (que se parece a un prefill — paralelo, limitado por cómputo, eficiente). Si el modelo objetivo concuerda con las predicciones del modelo draft, aceptas los K tokens en el tiempo de un solo pase hacia adelante del modelo objetivo. Si discrepa en la posición j, aceptas los tokens 1 hasta j-1 y descartas el resto.

```mermaid
graph LR
    D["Modelo preliminar (1B)"] -->|"Genera 5 tokens<br/>~5ms"| C["Candidatos: the cat sat on the"]
    C --> T["Modelo objetivo (70B)"]
    T -->|"Verifica los 5 en una pasada<br/>~70ms"| V{"¿Coincide?"}
    V -->|"4 de 5 coinciden"| A["Acepta 4 tokens en 75ms<br/>vs 280ms secuencial"]
    V -->|"No coincide <br/>en la pos 5"| R["Rechaza el token 5<br/>Remuestrea del objetivo"]
```

La aceleración depende de la **tasa de aceptación** — con qué frecuencia las predicciones del modelo draft coinciden con el modelo objetivo. Para un Llama 3 8B sirviendo de draft para Llama 3 70B, tasas de aceptación de 70-85% son típicas en lenguaje natural. Esto se traduce en una aceleración del decode de 2-3x.

Tres enfoques para la decodificación especulativa:

| Método | Fuente del draft | Tasa de aceptación | Overhead |
|--------|-------------|-----------------|----------|
| Draft-target (Leviathan et al.) | Modelo pequeño separado | 70-85% | Memoria del modelo draft |
| EAGLE (Li et al.) | Cabeza ligera sobre el modelo objetivo | 75-90% | ~1% de parámetros extra |
| Búsqueda de n-gramas | Tabla de n-gramas de tokens | 40-60% | Despreciable |

**EAGLE** entrena una pequeña cabeza autorregresiva sobre los hidden states del modelo objetivo. Predice el embedding del siguiente token usando las features de la penúltima capa del modelo objetivo. Como opera sobre las representaciones del propio modelo objetivo (no las de un modelo separado), logra tasas de aceptación más altas con memoria extra mínima. EAGLE-2 añade un árbol de draft dinámico que ajusta el número de candidatos según el contexto.

La **decodificación especulativa por n-gramas** mantiene una tabla de continuaciones de n-gramas del contexto actual o de un corpus preconstruido. Si el draft coincide con lo que apareció antes en la misma conversación (patrones repetitivos, código, salida estructurada), se dispara sin ningún overhead de red neuronal. Las tasas de aceptación son más bajas en promedio, pero el costo por especulación es esencialmente nulo.

La decodificación especulativa es *matemáticamente exacta* — la distribución de salida es idéntica a la distribución del modelo objetivo. No es una aproximación. El paso de verificación garantiza que cada token aceptado tiene exactamente la probabilidad que el modelo objetivo le habría asignado.

### Caché de prefijos

Muchas solicitudes comparten el mismo prefijo. Un system prompt de chatbot. Un bloque de contexto RAG. Un conjunto de ejemplos few-shot. Sin caché de prefijos, cada solicitud recomputa la caché KV de estos tokens compartidos desde cero.

La caché de prefijos almacena la caché KV de los prefijos comunes y la reutiliza entre solicitudes. Cuando llega una solicitud nueva con un prefijo conocido, el sistema copia (o referencia) las entradas KV cacheadas y solo computa la KV del sufijo único.

Para un system prompt de 2,000 tokens compartido entre todas las solicitudes, la caché de prefijos elimina ~400ms de prefill por solicitud. A 100 solicitudes/segundo, eso ahorra 40 segundos de cómputo de GPU por segundo — más trabajo del que puede hacer una GPU entera.

RadixAttention de SGLang implementa la caché de prefijos con un radix tree (trie) que indexa los prefijos por su contenido de tokens. Cualquier solicitud que coincida con un prefijo almacenado obtiene su caché KV gratis. El árbol permite coincidencias parciales de prefijo — si compartes 1,500 de 2,000 tokens de prefijo con una entrada cacheada, reutilizas esos 1,500 y recomputas solo 500.

### Motores de inferencia

Tres motores dominan el serving de LLMs en producción:

| Motor | Innovación clave | Mejor para |
|--------|---------------|----------|
| vLLM | PagedAttention, batching continuo | Serving de propósito general, la mayor compatibilidad |
| SGLang | RadixAttention (caché de prefijos), generación estructurada | Chatbots multiturno, decodificación restringida |
| TensorRT-LLM | Fusión de kernels de NVIDIA, cuantización FP8 | Rendimiento máximo por GPU en hardware NVIDIA |

**vLLM** es el punto de partida por defecto. Soporta la gama más amplia de modelos, corre en cualquier fabricante de GPU (NVIDIA, AMD, Intel) y logra un rendimiento sólido mediante PagedAttention + batching continuo. La API compatible con OpenAI significa que puedes colocarlo como reemplazo directo de cualquier llamada a la API de OpenAI.

**SGLang** se construye sobre las mismas bases que vLLM pero añade RadixAttention para la caché de prefijos y un lenguaje específico de dominio para programas LLM estructurados. Si tu carga de trabajo implica conversaciones multiturno, uso de herramientas o decodificación restringida (salida JSON, generación guiada por regex), SGLang suele superar a vLLM por 2-5x gracias a la reutilización de prefijos.

**TensorRT-LLM** compila modelos en kernels optimizados para GPUs NVIDIA. Fusiona operaciones (atención + lineal + activación en un solo kernel), usa FP8 en GPUs H100 y se integra con NVIDIA Triton Inference Server para el despliegue en producción. Logra el mayor rendimiento por GPU en hardware NVIDIA, pero requiere más configuración y solo funciona en GPUs NVIDIA.

Cifras reales para Llama 3 70B (4xA100-80GB, BF16):

| Métrica | vLLM | SGLang | TensorRT-LLM |
|--------|------|--------|---------------|
| Rendimiento (1 usuario) | ~50 TPS | ~55 TPS | ~65 TPS |
| Rendimiento (100 usuarios) | ~2,500 TPS total | ~3,200 TPS total | ~3,000 TPS total |
| Tiempo hasta el primer token | ~400ms | ~300ms (acierto de prefijo) | ~350ms |
| Contexto máximo | 128K | 128K | 128K |

### El marco ops:byte

No puedes optimizar lo que no mides. La relación ops:byte te dice si estás limitado por cómputo o por memoria, lo cual determina qué optimizaciones importan.

```
Techo de cómputo: pico de FLOPS de la GPU
Techo de memoria:  ancho de banda pico * razón ops:byte
```

Cuando ops:byte es bajo (decode, batches pequeños), tocas el techo de ancho de banda de memoria. Añadir más cómputo (reloj más alto, más núcleos) no ayuda. Necesitas reducir las lecturas de memoria (cuantización, compresión de la caché KV) o aumentar el tamaño de batch para amortizar las lecturas entre más trabajo útil.

Cuando ops:byte es alto (prefill, batches grandes), tocas el techo de cómputo. Optimizar el ancho de banda de memoria no ayuda. Necesitas GPUs más rápidas, fusión de kernels o precisión reducida para exprimir más FLOPS.

| Escenario | ops:byte | Límite | Optimizar con |
|----------|----------|-------|---------------|
| Prefill, batch=1 | ~4,096 | Cómputo | Fusión de kernels, FP8 |
| Decode, batch=1 | ~1 | Memoria | Cuantización, compresión KV |
| Decode, batch=32 | ~32 | Memoria | Batch más grande, batching continuo |
| Decode, batch=256 | ~256 | En transición | Ambos importan |
| Decode, batch=1024 | ~1,024 | Cómputo | Fusión de kernels, paralelismo de tensores |

El punto de cruce en la A100 está alrededor de ops:byte = 156 (312 TFLOPS / 2 TB/s). Por debajo de 156, estás limitado por memoria. Por encima de 156, estás limitado por cómputo. El batching continuo empuja el decode hacia este punto de cruce empaquetando más tokens por iteración.

```figure
context-window-slide
```

## Constrúyelo

### Paso 1: Caché KV desde cero

Construimos una caché KV multi-head que almacena las proyecciones de key y value por capa y por cabeza, y muestra el patrón de crecimiento de memoria.

```python
import numpy as np

class KVCache:
    def __init__(self, num_layers, num_heads, head_dim, max_seq_len, dtype=np.float16):
        self.num_layers = num_layers
        self.num_heads = num_heads
        self.head_dim = head_dim
        self.max_seq_len = max_seq_len
        self.dtype = dtype

        self.k_cache = np.zeros(
            (num_layers, num_heads, max_seq_len, head_dim), dtype=dtype
        )
        self.v_cache = np.zeros(
            (num_layers, num_heads, max_seq_len, head_dim), dtype=dtype
        )
        self.seq_len = 0

    def update(self, layer_idx, new_keys, new_values):
        num_new = new_keys.shape[1]
        end = self.seq_len + num_new
        self.k_cache[layer_idx, :, self.seq_len:end, :] = new_keys
        self.v_cache[layer_idx, :, self.seq_len:end, :] = new_values
        return (
            self.k_cache[layer_idx, :, :end, :],
            self.v_cache[layer_idx, :, :end, :]
        )

    def advance(self, num_tokens):
        self.seq_len += num_tokens

    def memory_bytes(self):
        return self.k_cache.nbytes + self.v_cache.nbytes

    def used_bytes(self):
        per_token = 2 * self.num_layers * self.num_heads * self.head_dim * np.dtype(self.dtype).itemsize
        return per_token * self.seq_len
```

### Paso 2: Atención con caché KV

Una atención multi-head simplificada que usa la caché KV para los pasos de decode.

```python
def scaled_dot_product_attention(query, keys, values):
    head_dim = query.shape[-1]
    scores = np.matmul(query, keys.transpose(0, 1, 3, 2)) / np.sqrt(head_dim)
    seq_len_q = scores.shape[-2]
    seq_len_k = scores.shape[-1]
    if seq_len_q > 1:
        mask = np.triu(np.ones((seq_len_q, seq_len_k), dtype=np.float32), k=seq_len_k - seq_len_q + 1)
        scores = scores + mask * (-1e9)
    max_scores = np.max(scores, axis=-1, keepdims=True)
    exp_scores = np.exp(scores - max_scores)
    attn_weights = exp_scores / np.sum(exp_scores, axis=-1, keepdims=True)
    return np.matmul(attn_weights, values)


class MultiHeadAttention:
    def __init__(self, d_model, num_heads):
        self.num_heads = num_heads
        self.head_dim = d_model // num_heads
        scale = np.sqrt(2.0 / d_model)
        self.W_q = np.random.randn(d_model, d_model).astype(np.float32) * scale
        self.W_k = np.random.randn(d_model, d_model).astype(np.float32) * scale
        self.W_v = np.random.randn(d_model, d_model).astype(np.float32) * scale
        self.W_o = np.random.randn(d_model, d_model).astype(np.float32) * scale

    def forward(self, x, kv_cache=None, layer_idx=0):
        batch, seq_len, d_model = x.shape
        Q = np.matmul(x, self.W_q).reshape(batch, seq_len, self.num_heads, self.head_dim).transpose(0, 2, 1, 3)
        K = np.matmul(x, self.W_k).reshape(batch, seq_len, self.num_heads, self.head_dim).transpose(0, 2, 1, 3)
        V = np.matmul(x, self.W_v).reshape(batch, seq_len, self.num_heads, self.head_dim).transpose(0, 2, 1, 3)

        if kv_cache is not None:
            K_full, V_full = kv_cache.update(layer_idx, K[0], V[0])
            K = K_full[np.newaxis, :, :, :]
            V = V_full[np.newaxis, :, :, :]
            if seq_len == 1:
                kv_cache.advance(1)

        attn_out = scaled_dot_product_attention(Q, K, V)
        attn_out = attn_out.transpose(0, 2, 1, 3).reshape(batch, -1, d_model)
        return np.matmul(attn_out, self.W_o)
```

### Paso 3: Simulador de batching continuo

Esto simula la diferencia de planificación entre batching estático y batching continuo.

```python
import heapq

class Request:
    def __init__(self, request_id, prompt_tokens, output_tokens, arrival_step):
        self.request_id = request_id
        self.prompt_tokens = prompt_tokens
        self.output_tokens = output_tokens
        self.arrival_step = arrival_step
        self.tokens_generated = 0
        self.start_step = None
        self.end_step = None

    def is_done(self):
        return self.tokens_generated >= self.output_tokens


def simulate_static_batching(requests, batch_size):
    step = 0
    completed = []
    queue = list(requests)
    queue.sort(key=lambda r: r.arrival_step)

    while queue:
        batch = []
        while queue and len(batch) < batch_size:
            r = queue.pop(0)
            r.start_step = max(step, r.arrival_step)
            batch.append(r)

        if batch:
            step = max(step, max(r.start_step for r in batch))
            max_output = max(r.output_tokens for r in batch)
            for r in batch:
                r.tokens_generated = r.output_tokens
                r.end_step = step + max_output
            step += max_output
            completed.extend(batch)

    return completed


def simulate_continuous_batching(requests, batch_size):
    step = 0
    completed = []
    queue = sorted(requests, key=lambda r: r.arrival_step)
    queue_idx = 0
    active = []
    waiting = []

    while queue_idx < len(queue) or active or waiting:
        while queue_idx < len(queue) and queue[queue_idx].arrival_step <= step:
            waiting.append(queue[queue_idx])
            queue_idx += 1

        while waiting and len(active) < batch_size:
            r = waiting.pop(0)
            r.start_step = step
            active.append(r)

        if not active:
            if waiting:
                step += 1
                continue
            elif queue_idx < len(queue):
                step = queue[queue_idx].arrival_step
                continue
            else:
                break

        for r in active:
            r.tokens_generated += 1

        done = [r for r in active if r.is_done()]
        for r in done:
            r.end_step = step + 1
            completed.append(r)
        active = [r for r in active if not r.is_done()]

        step += 1

    return completed


def batching_stats(completed):
    latencies = [r.end_step - r.arrival_step for r in completed]
    total_time = max(r.end_step for r in completed) - min(r.arrival_step for r in completed)
    total_tokens = sum(r.output_tokens for r in completed)
    return {
        "avg_latency": np.mean(latencies),
        "p50_latency": np.median(latencies),
        "p99_latency": np.percentile(latencies, 99),
        "total_time": total_time,
        "throughput": total_tokens / total_time if total_time > 0 else 0,
    }
```

### Paso 4: Caché de prefijos

Una caché de prefijos basada en un trie que almacena entradas KV para prefijos compartidos.

```python
class TrieNode:
    def __init__(self):
        self.children = {}
        self.kv_data = None
        self.hit_count = 0


class PrefixCache:
    def __init__(self, max_entries=1000):
        self.root = TrieNode()
        self.max_entries = max_entries
        self.total_entries = 0
        self.hits = 0
        self.misses = 0

    def _walk(self, token_ids):
        node = self.root
        depth = 0
        for tid in token_ids:
            if tid not in node.children:
                break
            node = node.children[tid]
            depth += 1
        return node, depth

    def lookup(self, token_ids):
        node, depth = self._walk(token_ids)
        if depth > 0:
            self.hits += 1
            current = self.root
            for tid in token_ids[:depth]:
                current = current.children[tid]
                current.hit_count += 1
            kv_entries = []
            current = self.root
            for tid in token_ids[:depth]:
                current = current.children[tid]
                if current.kv_data is not None:
                    kv_entries.append(current.kv_data)
            return depth, kv_entries
        self.misses += 1
        return 0, []

    def insert(self, token_ids, kv_per_token):
        node = self.root
        for i, tid in enumerate(token_ids):
            if tid not in node.children:
                if self.total_entries >= self.max_entries:
                    return i
                node.children[tid] = TrieNode()
                self.total_entries += 1
            node = node.children[tid]
            if i < len(kv_per_token):
                node.kv_data = kv_per_token[i]
        return len(token_ids)

    def hit_rate(self):
        total = self.hits + self.misses
        return self.hits / total if total > 0 else 0.0
```

### Paso 5: Simulador de decodificación especulativa

Simulamos la decodificación especulativa draft-target con tasas de aceptación configurables.

```python
class DraftModel:
    def __init__(self, vocab_size, acceptance_rate=0.8):
        self.vocab_size = vocab_size
        self.acceptance_rate = acceptance_rate

    def generate(self, context, num_tokens):
        tokens = np.random.randint(0, self.vocab_size, size=num_tokens)
        return tokens

    def get_probs(self, context, token):
        probs = np.random.dirichlet(np.ones(self.vocab_size))
        return probs


class TargetModel:
    def __init__(self, vocab_size):
        self.vocab_size = vocab_size

    def get_probs(self, context, tokens=None):
        if tokens is not None:
            return [np.random.dirichlet(np.ones(self.vocab_size)) for _ in tokens]
        return np.random.dirichlet(np.ones(self.vocab_size))


def speculative_decode(draft_model, target_model, context, num_speculative=5,
                       draft_cost=1.0, target_cost=10.0, verify_cost=12.0):
    total_tokens = 0
    total_cost = 0.0
    accepted_counts = []
    context = list(context)

    max_tokens = 100

    while total_tokens < max_tokens:
        draft_tokens = draft_model.generate(context, num_speculative)
        total_cost += draft_cost * num_speculative

        target_probs = target_model.get_probs(context, draft_tokens)
        total_cost += verify_cost

        accepted = 0
        for i, token in enumerate(draft_tokens):
            draft_p = draft_model.get_probs(context + list(draft_tokens[:i]), token)
            target_p = target_probs[i]

            r = np.random.random()
            acceptance_prob = min(1.0, target_p[token] / (draft_p[token] + 1e-10))

            if r < draft_model.acceptance_rate:
                accepted += 1
                context.append(token)
                total_tokens += 1
            else:
                new_token = np.random.choice(draft_model.vocab_size, p=target_p)
                context.append(new_token)
                total_tokens += 1
                break

        accepted_counts.append(accepted)

        if accepted == num_speculative:
            bonus_probs = target_model.get_probs(context)
            bonus_token = np.random.choice(draft_model.vocab_size, p=bonus_probs)
            context.append(bonus_token)
            total_tokens += 1

    sequential_cost = total_tokens * target_cost
    return {
        "total_tokens": total_tokens,
        "speculative_cost": total_cost,
        "sequential_cost": sequential_cost,
        "speedup": sequential_cost / total_cost if total_cost > 0 else 1.0,
        "avg_accepted": np.mean(accepted_counts),
        "acceptance_rate": np.mean(accepted_counts) / num_speculative,
    }


def compare_speculation_strategies(vocab_size=1000, num_trials=20):
    results = {}

    for name, acceptance_rate, spec_tokens in [
        ("Draft-target (8B->70B)", 0.78, 5),
        ("EAGLE", 0.85, 6),
        ("N-gram", 0.50, 4),
        ("No speculation", 0.0, 0),
    ]:
        if spec_tokens == 0:
            results[name] = {
                "speedup": 1.0,
                "acceptance_rate": 0.0,
                "avg_accepted": 0.0,
            }
            continue

        trial_results = []
        for _ in range(num_trials):
            draft = DraftModel(vocab_size, acceptance_rate=acceptance_rate)
            target = TargetModel(vocab_size)
            context = list(np.random.randint(0, vocab_size, size=10))
            result = speculative_decode(draft, target, context, num_speculative=spec_tokens)
            trial_results.append(result)

        results[name] = {
            "speedup": np.mean([r["speedup"] for r in trial_results]),
            "acceptance_rate": np.mean([r["acceptance_rate"] for r in trial_results]),
            "avg_accepted": np.mean([r["avg_accepted"] for r in trial_results]),
        }

    return results
```

### Paso 6: Perfilador de memoria de la caché KV

Calcula los requisitos de memoria de la caché KV para configuraciones de modelos reales.

```python
MODEL_CONFIGS = {
    "Llama-3-8B": {
        "num_layers": 32, "num_kv_heads": 8, "head_dim": 128,
        "model_params_b": 8, "gqa": True,
    },
    "Llama-3-70B": {
        "num_layers": 80, "num_kv_heads": 8, "head_dim": 128,
        "model_params_b": 70, "gqa": True,
    },
    "Llama-3-405B": {
        "num_layers": 126, "num_kv_heads": 8, "head_dim": 128,
        "model_params_b": 405, "gqa": True,
    },
    "Mistral-7B": {
        "num_layers": 32, "num_kv_heads": 8, "head_dim": 128,
        "model_params_b": 7, "gqa": True,
    },
    "GPT-4-est": {
        "num_layers": 120, "num_kv_heads": 96, "head_dim": 128,
        "model_params_b": 1800, "gqa": False,
    },
}


def kv_cache_memory(config, seq_len, dtype_bytes=2):
    per_token = 2 * config["num_layers"] * config["num_kv_heads"] * config["head_dim"] * dtype_bytes
    total = per_token * seq_len
    return {
        "per_token_bytes": per_token,
        "per_token_kb": per_token / 1024,
        "total_bytes": total,
        "total_mb": total / (1024 ** 2),
        "total_gb": total / (1024 ** 3),
    }


def memory_budget(config, gpu_memory_gb, model_dtype_bytes=2, kv_dtype_bytes=2):
    model_memory_gb = config["model_params_b"] * 1e9 * model_dtype_bytes / (1024 ** 3)
    overhead_gb = gpu_memory_gb * 0.1
    available_for_kv = gpu_memory_gb - model_memory_gb - overhead_gb

    if available_for_kv <= 0:
        return {"error": "Model does not fit in GPU memory", "model_memory_gb": model_memory_gb}

    per_token = 2 * config["num_layers"] * config["num_kv_heads"] * config["head_dim"] * kv_dtype_bytes
    max_tokens = int(available_for_kv * (1024 ** 3) / per_token)

    return {
        "gpu_memory_gb": gpu_memory_gb,
        "model_memory_gb": round(model_memory_gb, 1),
        "overhead_gb": round(overhead_gb, 1),
        "available_for_kv_gb": round(available_for_kv, 1),
        "max_total_tokens": max_tokens,
        "max_users_at_2k": max_tokens // 2048,
        "max_users_at_4k": max_tokens // 4096,
        "max_users_at_32k": max_tokens // 32768,
    }
```

## Utilízalo

Con vLLM:

```python
from vllm import LLM, SamplingParams

llm = LLM(
    model="meta-llama/Meta-Llama-3-70B-Instruct",
    tensor_parallel_size=4,
    enable_prefix_caching=True,
    max_model_len=8192,
    gpu_memory_utilization=0.9,
)

params = SamplingParams(temperature=0.7, max_tokens=256)
outputs = llm.generate(["Explain inference optimization in one paragraph."], params)
```

Con SGLang para caché de prefijos + salida estructurada:

```python
import sglang as sgl

@sgl.function
def classify(s, text):
    s += sgl.system("You are a classifier. Output JSON only.")
    s += sgl.user(f"Classify this text: {text}")
    s += sgl.assistant(sgl.gen("result", regex=r'\{"label": "(positive|negative|neutral)"\}'))

runtime = sgl.Runtime(model_path="meta-llama/Meta-Llama-3-70B-Instruct", tp_size=4)
sgl.set_default_backend(runtime)

results = classify.run_batch([
    {"text": "This product is amazing!"},
    {"text": "Terrible experience."},
    {"text": "It was okay I guess."},
])
```

Con TensorRT-LLM:

```python
import tensorrt_llm
from tensorrt_llm.runtime import ModelRunner

runner = ModelRunner.from_dir("./llama-70b-trt-engine/", rank=0)

outputs = runner.generate(
    batch_input_ids=[tokenizer.encode("Explain KV caching.")],
    max_new_tokens=256,
    temperature=0.7,
)
```

## Ponlo en producción

Esta lección produce:
- `outputs/skill-inference-optimization.md` — una skill para diagnosticar y optimizar el serving de inferencia de LLMs

## Ejercicios

1. Modifica el perfilador de caché KV para comparar la cuantización de caché KV en FP16 vs FP8 vs INT4. Para Llama 3 70B a contexto de 4K, calcula el máximo de usuarios concurrentes para cada caso en 4xA100-80GB. La cuantización de KV a INT4 debería aumentar la capacidad de usuarios en aproximadamente 4x.

2. Extiende el simulador de batching continuo para rastrear la utilización de la GPU (fracción de slots de batch ocupados por paso). Grafica la utilización a lo largo del tiempo tanto para el batching estático como para el continuo, con 50 solicitudes cuyas longitudes de salida siguen una distribución de Pareto (shape=1.5, scale=20). El batching continuo debería mantener una utilización >80%.

3. Implementa una versión de la caché KV con grouped-query attention (GQA) donde `num_kv_heads < num_query_heads`. Llama 3 70B usa 64 query heads pero solo 8 KV heads. Calcula el ahorro de memoria frente a la atención multi-head completa (una reducción de 8x en el tamaño de la caché KV).

4. Construye una caché de prefijos que use evicción LRU. Fija max_entries en 500 y genera 1,000 solicitudes donde el 60% comparta uno de 5 prefijos comunes. Mide la tasa de aciertos y compárala con la de una caché ilimitada. Con una buena evicción, la tasa de aciertos debería mantenerse por encima del 55%.

5. Extiende el simulador de decodificación especulativa para implementar especulación basada en árboles (al estilo EAGLE-2). En lugar de una sola cadena de K tokens de draft, genera un árbol de candidatos (p. ej., 2 ramas en cada uno de 3 niveles = 8 candidatos hoja). Compara el total de tokens aceptados por ronda de verificación frente a la especulación lineal.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|----------------|----------------------|
| Prefill | "Procesar el prompt" | Computar la atención sobre todos los tokens de entrada en paralelo — limitado por cómputo porque la multiplicación de matrices completa mantiene ocupados los núcleos de la GPU |
| Decode | "Generar tokens" | Producir un token por pase hacia adelante, leyendo todos los pesos del modelo cada vez — limitado por memoria porque el cómputo termina antes de que lleguen los siguientes pesos |
| Caché KV | "Cachear los estados de atención" | Almacenar las proyecciones de key y value de todos los tokens anteriores para no recomputarlas en cada paso de decode — intercambia memoria por cómputo |
| Batching continuo | "Batching dinámico" | Insertar nuevas solicitudes en el batch en marcha tan pronto como cualquier solicitud termina, evaluando en cada iteración de decode en lugar de esperar al batch completo |
| PagedAttention | "Memoria virtual para la caché KV" | Asignar la caché KV en páginas de tamaño fijo en lugar de bloques contiguos, eliminando la fragmentación de memoria y habilitando copy-on-write para prefijos compartidos |
| Decodificación especulativa | "Borrador y verificación" | Usar un modelo draft rápido para proponer varios tokens y luego verificarlos todos en un solo pase hacia adelante del modelo objetivo — matemáticamente exacto, aceleración de 2-3x |
| EAGLE | "Decodificación autoespeculativa" | Una variante de la decodificación especulativa que entrena una cabeza ligera sobre los hidden states del propio modelo objetivo, logrando tasas de aceptación más altas que un modelo draft separado |
| Caché de prefijos | "Reutilizar la KV del system prompt" | Almacenar entradas de caché KV ya computadas para prefijos comunes (system prompts, ejemplos few-shot) y reutilizarlas entre solicitudes para saltarse el prefill redundante |
| Relación ops:byte | "Intensidad aritmética" | La razón entre operaciones de cómputo y bytes de memoria leídos — determina si una carga de trabajo está limitada por cómputo (relación alta) o por memoria (relación baja) |
| Tiempo hasta el primer token | "TTFT" | Latencia desde recibir una solicitud hasta producir el primer token de salida — dominada por el tiempo de prefill en prompts largos |

## Lecturas adicionales

- Kwon et al., "Efficient Memory Management for Large Language Model Serving with PagedAttention" (2023) — el artículo de vLLM que introdujo la gestión de caché KV paginada, hoy el estándar de la industria para el serving de inferencia
- Leviathan et al., "Fast Inference from Transformers via Speculative Decoding" (2023) — el artículo fundamental que demuestra que la especulación draft-verify produce distribuciones exactas del modelo objetivo logrando una aceleración de 2-3x
- Li et al., "EAGLE: Speculative Sampling Requires Rethinking Feature Uncertainty" (2024) — logra tasas de aceptación más altas entrenando una cabeza sobre las features del propio modelo objetivo en lugar de usar un modelo draft separado
- Zheng et al., "SGLang: Efficient Execution of Structured Language Model Programs" (2024) — introduce RadixAttention para la caché de prefijos y un modelo de programación para programas LLM de múltiples llamadas
- Williams et al., "Roofline: An Insightful Visual Performance Model for Multicore Architectures" (2009) — el artículo original de Roofline que formalizó el marco ops:byte para razonar sobre los cuellos de botella de cómputo frente a memoria