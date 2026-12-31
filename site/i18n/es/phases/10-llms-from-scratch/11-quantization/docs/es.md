# Cuantización: Haciendo que los modelos quepan

> Un modelo de 70B en FP16 necesita 140GB. Dos A100 solo para los pesos. Cuantizar a FP8: una GPU de 80GB. INT4: un MacBook.

**Tipo:** Construir
**Lenguajes:** Python (con numpy)
**Prerrequisitos:** Fase 10, Lecciones 01-10 (LLMs from Scratch)
**Tiempo:** ~120 minutos

## Objetivos de aprendizaje

- Implementar cuantización simétrica y asimétrica de FP16 a INT8 e INT4, incluyendo escalado por tensor y por canal
- Calcular el ahorro de memoria de la cuantización y determinar qué precisión cabe en la VRAM de una GPU dada
- Explicar la diferencia entre la cuantización post-entrenamiento (PTQ) y el entrenamiento consciente de la cuantización (QAT)
- Aplicar GPTQ o AWQ para cuantizar un modelo real y medir el compromiso entre exactitud y memoria en un benchmark

## El problema

Llama 3 70B tiene 70 mil millones de parámetros. Cada parámetro es un número de punto flotante de 16 bits. Eso son 140 mil millones de bytes. 140GB. Una sola A100 tiene 80GB de VRAM. No puedes ni cargar los pesos, y mucho menos ejecutar inferencia, en una sola GPU. Necesitas dos A100 a $2/hora cada una solo para servir un modelo.

Pero 16 bits por parámetro es un desperdicio. La mayoría de los pesos en una red neuronal se agrupan cerca de cero. El rango dinámico completo de FP16 (de 0.000000059 a 65,504) está casi totalmente sin usar. Si mides la distribución real de los pesos en Llama 3 70B, el 95% cae entre -0.1 y +0.1. Estás quemando 16 bits para representar valores que cabrían en 4.

La cuantización reemplaza números de alta precisión por números de menor precisión. De FP16 a FP8 la memoria se reduce a la mitad. De FP16 a INT4, a un cuarto. Ese modelo de 140GB pasa a 35GB. Cabe en una sola GPU de consumo. Si llevas la cuantización a 2 bits (agresiva, con pérdida, pero usable para algunas tareas), el mismo modelo corre en un portátil de 16GB.

El costo es la exactitud. Cada bit que eliminas destruye información. La cuestión es cuánta exactitud pierdes y dónde. Un modelo INT4 bien cuantizado retiene el 95-99% de la calidad del original en la mayoría de los benchmarks. Una cuantización ingenua a INT4 puede destruir el modelo por completo. La diferencia es la técnica.

Las cuantizaciones comunitarias de Llama 3 a INT4 con GPTQ muestran en torno a 1-2 puntos de perplejidad perdidos en WikiText. Mistral publicó checkpoints FP8 de Mixtral 8x22B sin pérdida de calidad medible en MMLU. El formato GGUF impulsa llama.cpp, ejecutando modelos de 70B en MacBooks con chips de la serie M. La cuantización no es un truco. Es el camino estándar de despliegue para todo modelo mayor que 7B.

## El concepto

### Formatos numéricos: qué hace cada bit

Cada número de punto flotante tiene tres partes: signo, exponente y mantisa (también llamada significando). El signo es un bit. El exponente determina el rango (cuán grande o pequeño puede ser el número). La mantisa determina la precisión (cuántos decimales obtienes).

```
FP32:  [1 sign] [8 exponent] [23 mantissa]  = 32 bits
FP16:  [1 sign] [5 exponent] [10 mantissa]  = 16 bits
BF16:  [1 sign] [8 exponent] [7  mantissa]  = 16 bits
FP8:   [1 sign] [4 exponent] [3  mantissa]  = 8  bits (E4M3)
FP8:   [1 sign] [5 exponent] [2  mantissa]  = 8  bits (E5M2)
INT8:  [1 sign] [7 value]                   = 8  bits (uniform steps)
INT4:  [1 sign] [3 value]                   = 4  bits (16 levels total)
```

**FP32** es la precisión completa. 23 bits de mantisa te dan unos 7 dígitos decimales de precisión. Rango: aproximadamente de $1.2 \times 10^{-38}$ a $3.4 \times 10^{38}$. El entrenamiento solía hacerse exclusivamente en FP32. Aún lo hace para la acumulación (sumas acumuladas durante la multiplicación de matrices).

**FP16** reduce a la mitad los bits. 10 bits de mantisa dan unos 3.3 dígitos decimales. El exponente se encoge a 5 bits, reduciendo el rango drásticamente (valor máximo ~65,504). Esto es aceptable para los pesos (que se agrupan cerca de cero) pero peligroso para activaciones y gradientes que pueden dispararse durante el entrenamiento. El entrenamiento en FP16 requiere escalado de la pérdida (loss scaling) para prevenir el subdesbordamiento (underflow).

**BF16** (Brain Float 16) conserva el exponente de 8 bits de FP32 pero reduce la mantisa a 7 bits. Mismo rango que FP32, menos precisión que FP16. Google lo diseñó específicamente para deep learning. La intuición: para las redes neuronales, el rango importa más que la precisión. Un gradiente de $10^{-20}$ que en FP16 subdesborda a cero sobrevive en BF16. Un peso de 0.07342 que se redondea a 0.0734 en BF16 es lo bastante cercano. Todo entrenamiento moderno usa BF16 o una mezcla BF16/FP32.

**FP8** viene en dos variantes. E4M3 (4 de exponente, 3 de mantisa) se usa para pesos y activaciones durante la inferencia. E5M2 (5 de exponente, 2 de mantisa) se usa para gradientes durante el entrenamiento, donde el rango importa más que la precisión. La inferencia FP8 en GPUs H100 logra una aceleración del 30-50% sobre FP16 con pérdida de calidad insignificante.

**INT8** es un formato entero. Sin exponente, sin mantisa. Solo 256 valores espaciados uniformemente de -128 a 127. Necesitas un factor de escala para mapear pesos de punto flotante a este rango. La ventaja: la aritmética entera es más rápida y más eficiente energéticamente que la de punto flotante. La multiplicación de matrices INT8 en una A100 corre a 624 TOPS frente a 312 TFLOPS para FP16.

**INT4** va más lejos. Solo 16 valores posibles. El factor de escala hace el trabajo pesado. La calidad depende por completo de cómo elijas la escala y de qué pesos cuantices. Los métodos INT4 de vanguardia (GPTQ, AWQ) retienen el 95%+ de la calidad del modelo original.

```mermaid
graph LR
    subgraph Formats["Panorama de formatos numéricos"]
        direction TB
        FP32["FP32\n32 bits\n4 bytes/param\nEstándar de oro para entrenamiento"]
        BF16["BF16\n16 bits\n2 bytes/param\nPredeterminado para entrenamiento"]
        FP16["FP16\n16 bits\n2 bytes/param\nBase para inferencia"]
        FP8["FP8\n8 bits\n1 byte/param\n30-50% más rápido"]
        INT8["INT8\n8 bits\n1 byte/param\nRendimiento 2x"]
        INT4["INT4\n4 bits\n0.5 bytes/param\nCompresión 4x"]
    end

    FP32 -->|"entrenamiento"| BF16
    BF16 -->|"inferencia"| FP16
    FP16 -->|"Nativo en H100"| FP8
    FP16 -->|"Despliegue <br/>en servidor"| INT8
    FP16 -->|"Edge/portátil"| INT4

    style FP32 fill:#1a1a2e,stroke:#0f3460,color:#fff
    style BF16 fill:#1a1a2e,stroke:#0f3460,color:#fff
    style FP16 fill:#1a1a2e,stroke:#ffa500,color:#fff
    style FP8 fill:#1a1a2e,stroke:#51cf66,color:#fff
    style INT8 fill:#1a1a2e,stroke:#51cf66,color:#fff
    style INT4 fill:#1a1a2e,stroke:#e94560,color:#fff
```

### Cómo funciona la cuantización

La operación central es simple. Toma un tensor de valores de punto flotante, encuentra un factor de escala, multiplica, redondea al entero más cercano y almacena los enteros junto con el factor de escala.

**Cuantizar:**
```
scale = max(abs(tensor)) / max_int_value
quantized = round(tensor / scale)
```

**Desquantizar:**
```
reconstructed = quantized * scale
```

Para INT8 con un rango simétrico (-127 a 127):
```
scale = max(abs(tensor)) / 127
quantized = clamp(round(tensor / scale), -128, 127)
```

El error es el error de redondeo. Cada valor puede desviarse en como máximo `scale / 2`. El error total en una capa depende de cuántos pesos tengas y de qué tan sensible es el modelo a las perturbaciones en esos pesos.

**Cuantización por tensor vs. por canal.** Por tensor usa un factor de escala para toda la matriz de pesos. Simple pero con pérdida: si una columna tiene valores grandes y otra tiene valores pequeños, los valores pequeños pierden la mayor parte de su precisión. Por canal usa un factor de escala por canal de salida (por fila o columna de la matriz de pesos). Más sobrecarga (almacenas N factores de escala en lugar de 1) pero una calidad drásticamente mejor. Todo método de cuantización en producción usa por canal o una granularidad más fina.

**La cuantización asimétrica** añade un desplazamiento de punto cero: `quantized = round(tensor / scale) + zero_point`. Esto maneja distribuciones que no están centradas en cero. Las activaciones ReLU, por ejemplo, son siempre no negativas. La cuantización simétrica desperdicia la mitad del rango entero en valores negativos que nunca aparecen. La cuantización asimétrica mapea el rango real [min, max] al rango entero completo.

### Jerarquía de sensibilidad

No todo en un modelo tolera la cuantización por igual. Hay una jerarquía clara.

**Pesos (los más robustos).** Los pesos del modelo cambian lentamente durante el entrenamiento y siguen una distribución aproximadamente gaussiana centrada cerca de cero. Se cuantizan bien. Los pesos INT8 con escalas por canal producen resultados casi sin pérdida. INT4 requiere métodos más sofisticados pero funciona.

**Activaciones (sensibilidad moderada).** Las activaciones son los valores intermedios que fluyen por la red durante la inferencia. Tienen un rango dinámico más amplio que los pesos y contienen outliers. Una sola cabeza de atención puede producir valores de activación 100 veces mayores que la media. Estos outliers son críticos para la calidad del modelo. Cuantizarlos de forma ingenua destruye información. Soluciones: mantener los canales con outliers en mayor precisión (LLM.int8()), usar escalas de activación por token o por canal.

**Caché KV (alta sensibilidad).** La caché de clave-valor almacena los estados de atención de todos los tokens anteriores. Con longitudes de contexto largas, la caché KV domina la memoria. Para un modelo de 70B con contexto de 32K, la caché KV sola ocupa 40GB en FP16. Cuantizar la caché KV a FP8 o INT8 ahorra una memoria enorme, pero cualquier error se acumula a través de todos los cálculos de atención futuros. El impacto en la calidad escala con la longitud de la secuencia.

**Logits de atención (los más sensibles).** El softmax en la atención es muy sensible a pequeños cambios en sus entradas. Un error de cuantización de 0.01 en un logit previo al softmax puede desplazar la distribución de atención de manera significativa. La mayoría de los esquemas de cuantización mantienen el cálculo de atención en mayor precisión (FP16 o BF16) incluso cuando todo lo demás está cuantizado.

```mermaid
graph TD
    subgraph Sensitivity["Sensibilidad de cuantización (de baja a alta)"]
        direction LR
        W["Pesos\nDistribución gaussiana, cerca de cero\nINT4 funciona bien"]
        A["Activaciones\nRango más amplio, valores atípicos\nINT8 con cuidado"]
        KV["Caché KV\nLos errores se acumulan\nFP8 u INT8"]
        ATT["Logits de atención\nSoftmax amplifica el error\nMantener en FP16"]
    end

    W -->|"seguro"| A
    A -->|"con cuidado"| KV
    KV -->|"peligroso"| ATT

    style W fill:#1a1a2e,stroke:#51cf66,color:#fff
    style A fill:#1a1a2e,stroke:#ffa500,color:#fff
    style KV fill:#1a1a2e,stroke:#e94560,color:#fff
    style ATT fill:#1a1a2e,stroke:#ff0000,color:#fff
```

### PTQ vs. QAT

**La cuantización post-entrenamiento (PTQ)** cuantiza un modelo ya entrenado. Sin reentrenamiento. Tomas los pesos FP16, calculas factores de escala, redondeas y despliegas. Rápida (de minutos a horas) y barata. Funciona bien para INT8 y FP8. Para INT4, la PTQ ingenua suele fallar gravemente porque los errores de redondeo se acumulan. Los métodos PTQ avanzados (GPTQ, AWQ) usan datos de calibración para minimizar el error de cuantización.

**El entrenamiento consciente de la cuantización (QAT)** inserta operaciones de cuantización falsa en el pase hacia adelante durante el entrenamiento. El modelo aprende a colocar sus pesos donde los errores de redondeo son pequeños. Los gradientes fluyen a través de la cuantización falsa usando el estimador de paso recto (straight-through estimator, STE): se finge que la operación de redondeo tiene gradiente 1. QAT produce mejores modelos INT4 e INT2 que PTQ pero requiere una ejecución completa del entrenamiento. Google usó QAT para el servicio eficiente de Gemini. Meta usó QAT para algunos objetivos de despliegue de Llama.

| Aspecto | PTQ | QAT |
|--------|-----|-----|
| Costo | De minutos a horas | Ejecución completa de entrenamiento |
| Calidad en INT8 | Excelente (< 0.1% de pérdida) | Excelente |
| Calidad en INT4 | Buena con GPTQ/AWQ (1-3% de pérdida) | Mejor (< 1% de pérdida) |
| Calidad en INT2 | Pobre | Usable para algunas tareas |
| Datos de calibración | 128-1024 ejemplos | Conjunto completo de entrenamiento |
| Cuándo usarlo | Despliegue, iteración | Calidad máxima a ancho de bits bajo |

### GPTQ, AWQ, GGUF

**GPTQ (GPT Quantization)** es un método PTQ de una sola pasada. Cuantiza los pesos una capa a la vez, usando un pequeño conjunto de datos de calibración (128 ejemplos es lo típico) para medir el Hessiano (información de segundo orden sobre cuán sensible es la salida a cada peso). Los pesos que el Hessiano indica como importantes se cuantizan con más cuidado. GPTQ fue el primer método que hizo práctica la cuantización INT4 para los LLMs. TheBloke en Hugging Face popularizó GPTQ al publicar versiones cuantizadas de cientos de modelos.

**AWQ (Activation-Aware Weight Quantization)** observa que una pequeña fracción de los pesos (cerca del 1%) es desproporcionadamente importante porque multiplica con valores grandes de activación. AWQ identifica estos pesos salientes usando datos de calibración y los escala hacia arriba antes de la cuantización (luego escala hacia abajo las activaciones correspondientes). Esto mantiene los pesos importantes en un rango donde la cuantización INT4 es precisa. AWQ típicamente iguala o supera ligeramente la calidad de GPTQ, siendo 1.5-2 veces más rápido de aplicar.

**GGUF (GPT-Generated Unified Format)** es el formato de archivo usado por llama.cpp y su ecosistema. Soporta cuantización mixta: distintas capas obtienen distintos anchos de bits. Las primera y última capas (embedding y cabeza de salida) se mantienen típicamente en mayor precisión. Las capas intermedias obtienen INT4 o INT3. Los archivos GGUF son autocontenidos: pesos, tokenizador y metadatos, todo en un archivo. El formato está diseñado para la inferencia en CPU y Apple Silicon, donde cargar el modelo completo en memoria y ejecutar las multiplicaciones de matrices en la CPU o en la GPU Metal es el camino estándar. Q4_K_M es la variante de cuantización GGUF más popular, equilibrando calidad y tamaño.

```mermaid
graph TD
    subgraph Methods["Métodos de cuantización"]
        direction TB
        GPTQ_["GPTQ\nGuiado por Hessian\nOptimización por capa\nPopular en HuggingFace"]
        AWQ_["AWQ\nConsciente de activaciones\nEscalado de pesos salientes\n1.5-2x más rápido que GPTQ"]
        GGUF_["GGUF\nPrecisión mixta\nOptimizado para CPU + Metal\nEcosistema llama.cpp"]
    end

    subgraph Use["Mejor para"]
        GPU["Inferencia en GPU\n(CUDA, ROCm)"]
        EDGE["Edge / Portátil\n(CPU, Metal)"]
    end

    GPTQ_ --> GPU
    AWQ_ --> GPU
    GGUF_ --> EDGE

    style GPTQ_ fill:#1a1a2e,stroke:#ffa500,color:#fff
    style AWQ_ fill:#1a1a2e,stroke:#51cf66,color:#fff
    style GGUF_ fill:#1a1a2e,stroke:#0f3460,color:#fff
```

### Medición de calidad

¿Cómo sabes si tu modelo cuantizado sigue siendo bueno?

**Perplejidad.** La métrica más común. Menor es mejor. Calcula la perplejidad en un conjunto de datos reservado (WikiText-2 es el estándar) tanto para el modelo original como para el cuantizado. El delta te dice cuánta información destruyó la cuantización. Reglas generales: delta < 0.5 es excelente, 0.5-1.0 es bueno, 1.0-2.0 es aceptable para la mayoría de las tareas, > 2.0 significa que algo salió mal.

**Benchmarks específicos de tarea.** Ejecuta el modelo cuantizado en MMLU, HumanEval, GSM8K o tu suite de evaluación personalizada. Compara contra el original. La cuantización afecta de manera desigual a las distintas capacidades. Las tareas de matemáticas y código son más sensibles a la pérdida de precisión que el conocimiento general.

**Comparación de salidas.** Genera respuestas de ambos modelos con los mismos prompts y compara. LLM-as-judge (Lección 10) funciona bien aquí. Calcula una tasa de victorias: ¿en qué fracción de los prompts el modelo cuantizado iguala o supera al original?

**Latencia y rendimiento.** La cuantización existe para hacer los modelos más rápidos y baratos. Mide tokens por segundo, tiempo hasta el primer token y uso de memoria. Un modelo cuantizado que es más lento que el original es peor que inútil.

| Modelo | Formato | Tamaño | Perplejidad (WikiText-2) | MMLU | Tokens/seg (A100) |
|-------|--------|------|------------------------|------|-------------------|
| Llama 3 70B | FP16 | 140GB | 3.12 | 79.5% | 38 |
| Llama 3 70B | FP8 | 70GB | 3.14 | 79.3% | 55 |
| Llama 3 70B | GPTQ INT4 | 35GB | 4.32 | 77.8% | 72 |
| Llama 3 70B | AWQ INT4 | 35GB | 4.18 | 78.1% | 75 |
| Llama 3 70B | GGUF Q4_K_M | 40GB | 4.25 | 77.9% | 28 (CPU) |

El patrón: FP8 es casi gratis. INT4 cuesta 1-2 puntos de MMLU pero duplica el rendimiento y reduce la memoria a un cuarto. El compromiso vale la pena para casi cualquier despliegue.

### Cifras reales

De FP16 a FP8 en H100: aceleración de la inferencia del 30-50%, < 0.1% de pérdida de calidad. Esta es la cuantización indiscutible. Todo despliegue en H100 debería usarla.

De FP16 a INT8 (LLM.int8()): reducción de memoria de 2x, < 0.5% de pérdida de calidad. El enfoque de precisión mixta mantiene las características de outliers en FP16 mientras cuantiza todo lo demás a INT8.

De FP16 a INT4 (GPTQ/AWQ): reducción de memoria de 4x, 1-3% de pérdida de calidad según el modelo y el método. Permite modelos de 70B en una sola GPU de 48GB.

De FP16 a INT4 (GGUF Q4_K_M): reducción de memoria de 3.5x, 1-2% de pérdida de calidad. Optimizado para inferencia en CPU. Un modelo de 70B en Q4_K_M ocupa unos 40GB y corre a 10-15 tokens/segundo en un M3 Max con 64GB.

De FP16 a INT2: reducción de memoria de 8x, 5-15% de pérdida de calidad. Solo viable para tareas específicas y estrechas donde puedas tolerar la degradación. Frontera de investigación, no listo para producción de uso general.

```figure
quantization
```

## Constrúyelo

### Paso 1: Representaciones de los formatos numéricos

Construye la representación a nivel de bits de cada formato para ver exactamente qué hacen el signo, el exponente y la mantisa.

```python
import numpy as np


def float_to_fp32_bits(value):
    bits = np.float32(value).view(np.uint32)
    sign = (bits >> 31) & 1
    exponent = (bits >> 23) & 0xFF
    mantissa = bits & 0x7FFFFF
    return {"sign": int(sign), "exponent": int(exponent), "mantissa": int(mantissa),
            "exponent_bits": format(int(exponent), '08b'),
            "mantissa_bits": format(int(mantissa), '023b'),
            "value": float(value),
            "actual_exponent": int(exponent) - 127}


def float_to_fp16_bits(value):
    fp16 = np.float16(value)
    bits = fp16.view(np.uint16)
    sign = (bits >> 15) & 1
    exponent = (bits >> 10) & 0x1F
    mantissa = bits & 0x3FF
    return {"sign": int(sign), "exponent": int(exponent), "mantissa": int(mantissa),
            "exponent_bits": format(int(exponent), '05b'),
            "mantissa_bits": format(int(mantissa), '010b'),
            "value": float(fp16),
            "actual_exponent": int(exponent) - 15}


def float_to_bf16_bits(value):
    fp32_bits = np.float32(value).view(np.uint32)
    bf16_bits = (fp32_bits >> 16).astype(np.uint16)
    sign = (bf16_bits >> 15) & 1
    exponent = (bf16_bits >> 7) & 0xFF
    mantissa = bf16_bits & 0x7F
    reconstructed = np.uint32(bf16_bits.astype(np.uint32) << 16).view(np.float32)
    return {"sign": int(sign), "exponent": int(exponent), "mantissa": int(mantissa),
            "exponent_bits": format(int(exponent), '08b'),
            "mantissa_bits": format(int(mantissa), '07b'),
            "value": float(reconstructed),
            "actual_exponent": int(exponent) - 127}


def simulate_fp8_e4m3(value):
    sign = 1 if value < 0 else 0
    abs_val = abs(value)
    max_val = 448.0
    abs_val = min(abs_val, max_val)
    if abs_val == 0:
        return {"sign": sign, "exponent": 0, "mantissa": 0, "value": 0.0,
                "exponent_bits": "0000", "mantissa_bits": "000"}
    exp = int(np.floor(np.log2(abs_val)))
    exp = max(-6, min(8, exp))
    mantissa_val = abs_val / (2.0 ** exp) - 1.0
    mantissa_quant = round(mantissa_val * 8) / 8
    mantissa_quant = max(0, min(0.875, mantissa_quant))
    reconstructed = (1.0 + mantissa_quant) * (2.0 ** exp)
    if sign:
        reconstructed = -reconstructed
    mantissa_int = int(round(mantissa_quant * 8))
    return {"sign": sign, "exponent": exp + 7, "mantissa": mantissa_int,
            "exponent_bits": format(exp + 7, '04b'),
            "mantissa_bits": format(mantissa_int, '03b'),
            "value": float(reconstructed),
            "actual_exponent": exp}


def display_format_comparison(value):
    fp32 = float_to_fp32_bits(value)
    fp16 = float_to_fp16_bits(value)
    bf16 = float_to_bf16_bits(value)
    fp8 = simulate_fp8_e4m3(value)

    print(f"\n  Value: {value}")
    print(f"  {'Format':<8} {'Stored Value':>14} {'Error':>12} {'Sign':>5} {'Exp Bits':>10} {'Man Bits':>25}")
    print(f"  {'-'*76}")
    print(f"  {'FP32':<8} {fp32['value']:>14.6f} {abs(fp32['value'] - value):>12.8f} {fp32['sign']:>5} {fp32['exponent_bits']:>10} {fp32['mantissa_bits']:>25}")
    print(f"  {'FP16':<8} {fp16['value']:>14.6f} {abs(fp16['value'] - value):>12.8f} {fp16['sign']:>5} {fp16['exponent_bits']:>10} {fp16['mantissa_bits']:>25}")
    print(f"  {'BF16':<8} {bf16['value']:>14.6f} {abs(bf16['value'] - value):>12.8f} {bf16['sign']:>5} {bf16['exponent_bits']:>10} {bf16['mantissa_bits']:>25}")
    print(f"  {'FP8e4m3':<8} {fp8['value']:>14.6f} {abs(fp8['value'] - value):>12.8f} {fp8['sign']:>5} {fp8['exponent_bits']:>10} {fp8['mantissa_bits']:>25}")
```

### Paso 2: Cuantización simétrica (por tensor y por canal)

Las operaciones fundamentales de cuantización. Por tensor usa una escala para toda la matriz. Por canal usa una escala por fila o columna.

```python
def quantize_symmetric(tensor, num_bits=8):
    qmin = -(2 ** (num_bits - 1))
    qmax = 2 ** (num_bits - 1) - 1
    abs_max = np.max(np.abs(tensor))
    if abs_max == 0:
        return np.zeros_like(tensor, dtype=np.int32), 1.0
    scale = abs_max / qmax
    quantized = np.clip(np.round(tensor / scale), qmin, qmax).astype(np.int32)
    return quantized, float(scale)


def dequantize_symmetric(quantized, scale):
    return quantized.astype(np.float64) * scale


def quantize_per_channel(tensor, num_bits=8, axis=0):
    qmin = -(2 ** (num_bits - 1))
    qmax = 2 ** (num_bits - 1) - 1

    if axis == 0:
        abs_max = np.max(np.abs(tensor), axis=1, keepdims=True)
    else:
        abs_max = np.max(np.abs(tensor), axis=0, keepdims=True)

    abs_max = np.where(abs_max == 0, 1.0, abs_max)
    scales = abs_max / qmax
    quantized = np.clip(np.round(tensor / scales), qmin, qmax).astype(np.int32)
    return quantized, scales.squeeze()


def dequantize_per_channel(quantized, scales, axis=0):
    if axis == 0:
        return quantized.astype(np.float64) * scales.reshape(-1, 1)
    else:
        return quantized.astype(np.float64) * scales.reshape(1, -1)


def quantize_asymmetric(tensor, num_bits=8):
    qmin = 0
    qmax = 2 ** num_bits - 1
    t_min = np.min(tensor)
    t_max = np.max(tensor)
    if t_max == t_min:
        return np.zeros_like(tensor, dtype=np.int32), 1.0, 0
    scale = (t_max - t_min) / (qmax - qmin)
    zero_point = int(np.round(qmin - t_min / scale))
    zero_point = max(qmin, min(qmax, zero_point))
    quantized = np.clip(np.round(tensor / scale + zero_point), qmin, qmax).astype(np.int32)
    return quantized, float(scale), int(zero_point)


def dequantize_asymmetric(quantized, scale, zero_point):
    return (quantized.astype(np.float64) - zero_point) * scale
```

### Paso 3: Medición de calidad

Mide cuánta información destruye la cuantización. Error cuadrático medio, relación señal-ruido y similitud coseno entre los tensores original y reconstruido.

```python
def quantization_error(original, reconstructed):
    diff = original - reconstructed
    mse = float(np.mean(diff ** 2))
    rmse = float(np.sqrt(mse))
    max_error = float(np.max(np.abs(diff)))
    signal_power = float(np.mean(original ** 2))
    snr_db = 10 * np.log10(signal_power / max(mse, 1e-20))

    orig_flat = original.flatten()
    recon_flat = reconstructed.flatten()
    norm_orig = np.linalg.norm(orig_flat)
    norm_recon = np.linalg.norm(recon_flat)
    if norm_orig == 0 or norm_recon == 0:
        cosine_sim = 0.0
    else:
        cosine_sim = float(np.dot(orig_flat, recon_flat) / (norm_orig * norm_recon))

    return {"mse": mse, "rmse": rmse, "max_error": max_error,
            "snr_db": float(snr_db), "cosine_similarity": cosine_sim}


def compare_quantization_methods(tensor, num_bits=8):
    q_pt, s_pt = quantize_symmetric(tensor, num_bits)
    recon_pt = dequantize_symmetric(q_pt, s_pt)
    err_pt = quantization_error(tensor, recon_pt)

    q_pc, s_pc = quantize_per_channel(tensor, num_bits, axis=0)
    recon_pc = dequantize_per_channel(q_pc, s_pc, axis=0)
    err_pc = quantization_error(tensor, recon_pc)

    q_asym, s_asym, zp = quantize_asymmetric(tensor, num_bits)
    recon_asym = dequantize_asymmetric(q_asym, s_asym, zp)
    err_asym = quantization_error(tensor, recon_asym)

    print(f"\n  Quantization Comparison ({num_bits}-bit, tensor shape {tensor.shape}):")
    print(f"  {'Method':<20} {'MSE':>12} {'SNR (dB)':>10} {'Cosine Sim':>12} {'Max Error':>12}")
    print(f"  {'-'*68}")
    print(f"  {'Per-tensor sym':<20} {err_pt['mse']:>12.8f} {err_pt['snr_db']:>10.2f} {err_pt['cosine_similarity']:>12.8f} {err_pt['max_error']:>12.8f}")
    print(f"  {'Per-channel sym':<20} {err_pc['mse']:>12.8f} {err_pc['snr_db']:>10.2f} {err_pc['cosine_similarity']:>12.8f} {err_pc['max_error']:>12.8f}")
    print(f"  {'Asymmetric':<20} {err_asym['mse']:>12.8f} {err_asym['snr_db']:>10.2f} {err_asym['cosine_similarity']:>12.8f} {err_asym['max_error']:>12.8f}")

    return {"per_tensor": err_pt, "per_channel": err_pc, "asymmetric": err_asym}
```

### Paso 4: Barrido de anchos de bits

Cuantiza el mismo tensor a distintos anchos de bits (2, 3, 4, 8, 16) y mide la calidad en cada nivel. Esto muestra exactamente dónde está el precipicio de calidad.

```python
def bit_width_sweep(tensor):
    print(f"\n  Bit-Width Sweep (tensor shape {tensor.shape}):")
    print(f"  {'Bits':>6} {'Levels':>8} {'MSE':>14} {'SNR (dB)':>10} {'Cosine Sim':>12} {'Compression':>12}")
    print(f"  {'-'*64}")

    results = []
    for bits in [2, 3, 4, 8, 16]:
        q, s = quantize_per_channel(tensor, bits, axis=0)
        recon = dequantize_per_channel(q, s, axis=0)
        err = quantization_error(tensor, recon)
        levels = 2 ** bits
        compression = 32.0 / bits

        print(f"  {bits:>6} {levels:>8} {err['mse']:>14.8f} {err['snr_db']:>10.2f} {err['cosine_similarity']:>12.8f} {compression:>11.1f}x")
        results.append({"bits": bits, "levels": levels, "error": err, "compression": compression})

    return results
```

### Paso 5: Experimento de sensibilidad

Simula la cuantización de distintas partes de un transformer y mide qué componentes son más sensibles. Esto demuestra la jerarquía de sensibilidad: pesos < activaciones < caché KV < atención.

```python
def simulate_transformer_layer(input_data, weights, kv_scale=1.0):
    hidden = input_data @ weights["qkv"]
    seq_len = hidden.shape[1]
    d_model = weights["qkv"].shape[1] // 3
    q, k, v = hidden[:, :, :d_model], hidden[:, :, d_model:2*d_model], hidden[:, :, 2*d_model:]

    attn_scores = (q @ k.transpose(0, 2, 1)) / np.sqrt(d_model) * kv_scale
    attn_max = np.max(attn_scores, axis=-1, keepdims=True)
    attn_exp = np.exp(attn_scores - attn_max)
    attn_weights = attn_exp / np.sum(attn_exp, axis=-1, keepdims=True)

    attn_output = attn_weights @ v
    output = attn_output @ weights["out"]
    return output, {"q": q, "k": k, "v": v, "attn_scores": attn_scores,
                    "attn_weights": attn_weights, "attn_output": attn_output}


def sensitivity_experiment(batch_size=2, seq_len=16, d_model=64, num_bits=8):
    np.random.seed(42)
    input_data = np.random.randn(batch_size, seq_len, d_model) * 0.1

    weights = {
        "qkv": np.random.randn(d_model, 3 * d_model) * (2.0 / d_model) ** 0.5,
        "out": np.random.randn(d_model, d_model) * (2.0 / d_model) ** 0.5,
    }

    baseline_output, baseline_internals = simulate_transformer_layer(input_data, weights)

    experiments = {}

    q_qkv, s_qkv = quantize_per_channel(weights["qkv"], num_bits, axis=0)
    q_out, s_out = quantize_per_channel(weights["out"], num_bits, axis=0)
    quantized_weights = {
        "qkv": dequantize_per_channel(q_qkv, s_qkv, axis=0),
        "out": dequantize_per_channel(q_out, s_out, axis=0),
    }
    weight_quant_output, _ = simulate_transformer_layer(input_data, quantized_weights)
    experiments["Weights only"] = quantization_error(baseline_output, weight_quant_output)

    _, fresh_internals = simulate_transformer_layer(input_data, weights)
    q_act, s_act = quantize_per_channel(
        fresh_internals["attn_output"].reshape(-1, d_model), num_bits, axis=0
    )
    quant_attn_out = dequantize_per_channel(q_act, s_act, axis=0).reshape(batch_size, seq_len, d_model)
    act_quant_output = quant_attn_out @ weights["out"]
    experiments["Activations only"] = quantization_error(baseline_output, act_quant_output)

    q_k, s_k = quantize_per_channel(fresh_internals["k"].reshape(-1, d_model), num_bits, axis=0)
    q_v, s_v = quantize_per_channel(fresh_internals["v"].reshape(-1, d_model), num_bits, axis=0)
    quant_k = dequantize_per_channel(q_k, s_k, axis=0).reshape(batch_size, seq_len, d_model)
    quant_v = dequantize_per_channel(q_v, s_v, axis=0).reshape(batch_size, seq_len, d_model)
    attn_scores_kv = (fresh_internals["q"] @ quant_k.transpose(0, 2, 1)) / np.sqrt(d_model)
    attn_max_kv = np.max(attn_scores_kv, axis=-1, keepdims=True)
    attn_exp_kv = np.exp(attn_scores_kv - attn_max_kv)
    attn_weights_kv = attn_exp_kv / np.sum(attn_exp_kv, axis=-1, keepdims=True)
    kv_quant_output = (attn_weights_kv @ quant_v) @ weights["out"]
    experiments["KV cache only"] = quantization_error(baseline_output, kv_quant_output)

    noise_scale = np.std(fresh_internals["attn_scores"]) * 0.05
    noisy_scores = fresh_internals["attn_scores"] + np.random.randn(*fresh_internals["attn_scores"].shape) * noise_scale
    noisy_max = np.max(noisy_scores, axis=-1, keepdims=True)
    noisy_exp = np.exp(noisy_scores - noisy_max)
    noisy_weights = noisy_exp / np.sum(noisy_exp, axis=-1, keepdims=True)
    attn_quant_output = (noisy_weights @ fresh_internals["v"]) @ weights["out"]
    experiments["Attention logits (5% noise)"] = quantization_error(baseline_output, attn_quant_output)

    print(f"\n  Sensitivity Experiment ({num_bits}-bit quantization):")
    print(f"  {'Component':<30} {'MSE':>14} {'SNR (dB)':>10} {'Cosine Sim':>12}")
    print(f"  {'-'*68}")
    for name, err in sorted(experiments.items(), key=lambda x: x[1]["mse"]):
        print(f"  {name:<30} {err['mse']:>14.8f} {err['snr_db']:>10.2f} {err['cosine_similarity']:>12.8f}")

    return experiments
```

### Paso 6: GPTQ simulado

GPTQ cuantiza una columna a la vez, usando el Hessiano para decidir cómo distribuir el error de redondeo. Esta es una versión simplificada que captura la idea central: usar datos de calibración para medir la importancia de los pesos y luego cuantizar los pesos menos importantes de manera más agresiva.

```python
def simulated_gptq(weight_matrix, calibration_inputs, num_bits=4):
    n_in, n_out = weight_matrix.shape
    qmin = -(2 ** (num_bits - 1))
    qmax = 2 ** (num_bits - 1) - 1

    H = np.zeros((n_in, n_in))
    for x in calibration_inputs:
        x = x.reshape(-1, 1) if x.ndim == 1 else x
        for row in range(x.shape[0]):
            xi = x[row].reshape(-1, 1)
            H += xi @ xi.T
    H /= len(calibration_inputs)
    H += np.eye(n_in) * 1e-4

    weight_importance = np.diag(H)

    quantized = np.zeros_like(weight_matrix, dtype=np.int32)
    scales = np.zeros(n_out)
    errors = np.zeros(n_out)

    W = weight_matrix.copy()

    for col in range(n_out):
        w_col = W[:, col]
        abs_max = np.max(np.abs(w_col))
        if abs_max == 0:
            scales[col] = 1.0
            continue
        scale = abs_max / qmax
        scales[col] = scale

        q_col = np.clip(np.round(w_col / scale), qmin, qmax).astype(np.int32)
        quantized[:, col] = q_col

        quant_error = w_col - q_col * scale
        errors[col] = np.sqrt(np.mean(quant_error ** 2))

        if col < n_out - 1:
            importance_weights = weight_importance / (np.max(weight_importance) + 1e-10)
            for next_col in range(col + 1, min(col + 4, n_out)):
                compensation = quant_error * importance_weights * 0.1
                W[:, next_col] += compensation

    return quantized, scales, {"column_errors": errors,
                               "mean_error": float(np.mean(errors)),
                               "max_error": float(np.max(errors))}


def dequantize_gptq(quantized, scales):
    result = np.zeros_like(quantized, dtype=np.float64)
    for col in range(quantized.shape[1]):
        result[:, col] = quantized[:, col] * scales[col]
    return result
```

### Paso 7: Simulación de AWQ

AWQ identifica los pesos salientes (los que multiplican con activaciones grandes) y los protege escalándolos antes de la cuantización.

```python
def simulated_awq(weight_matrix, calibration_inputs, num_bits=4, salient_fraction=0.01):
    n_in, n_out = weight_matrix.shape
    qmin = -(2 ** (num_bits - 1))
    qmax = 2 ** (num_bits - 1) - 1

    activation_magnitudes = np.zeros(n_in)
    for x in calibration_inputs:
        if x.ndim == 1:
            activation_magnitudes += np.abs(x)
        else:
            activation_magnitudes += np.mean(np.abs(x), axis=0)
    activation_magnitudes /= len(calibration_inputs)

    n_salient = max(1, int(n_in * salient_fraction))
    salient_indices = np.argsort(activation_magnitudes)[-n_salient:]

    scale_factors = np.ones(n_in)
    for idx in salient_indices:
        col_max = np.max(np.abs(weight_matrix[idx, :]))
        if col_max > 0:
            scale_factors[idx] = min(4.0, 1.0 / (col_max + 1e-8) * np.mean(np.abs(weight_matrix)))

    scaled_weights = weight_matrix * scale_factors.reshape(-1, 1)

    quantized, scales = quantize_per_channel(scaled_weights, num_bits, axis=0)
    dequantized = dequantize_per_channel(quantized, scales, axis=0)

    result = dequantized / scale_factors.reshape(-1, 1)

    err = quantization_error(weight_matrix, result)

    return result, {"salient_indices": salient_indices,
                    "scale_factors": scale_factors[salient_indices],
                    "error": err,
                    "n_salient": n_salient}
```

### Paso 8: Pipeline completo

Conecta todo junto. Compara la cuantización ingenua, por canal, GPTQ y AWQ sobre la misma matriz de pesos.

```python
def full_quantization_comparison(d_in=256, d_out=512, num_bits=4, n_calibration=32):
    np.random.seed(42)

    weight = np.random.randn(d_in, d_out) * 0.02
    outlier_rows = np.random.choice(d_in, size=5, replace=False)
    weight[outlier_rows] *= 10

    calibration = [np.random.randn(8, d_in) * 0.1 for _ in range(n_calibration)]

    q_naive, s_naive = quantize_symmetric(weight, num_bits)
    recon_naive = dequantize_symmetric(q_naive, s_naive)
    err_naive = quantization_error(weight, recon_naive)

    q_pc, s_pc = quantize_per_channel(weight, num_bits, axis=0)
    recon_pc = dequantize_per_channel(q_pc, s_pc, axis=0)
    err_pc = quantization_error(weight, recon_pc)

    q_gptq, s_gptq, gptq_info = simulated_gptq(weight, calibration, num_bits)
    recon_gptq = dequantize_gptq(q_gptq, s_gptq)
    err_gptq = quantization_error(weight, recon_gptq)

    recon_awq, awq_info = simulated_awq(weight, calibration, num_bits)
    err_awq = awq_info["error"]

    print(f"\n  Full Quantization Comparison ({num_bits}-bit, {d_in}x{d_out} matrix)")
    print(f"  Matrix has {len(outlier_rows)} outlier rows (10x scale)")
    print()
    print(f"  {'Method':<20} {'MSE':>14} {'SNR (dB)':>10} {'Cosine Sim':>12}")
    print(f"  {'-'*58}")
    print(f"  {'Naive per-tensor':<20} {err_naive['mse']:>14.8f} {err_naive['snr_db']:>10.2f} {err_naive['cosine_similarity']:>12.8f}")
    print(f"  {'Per-channel':<20} {err_pc['mse']:>14.8f} {err_pc['snr_db']:>10.2f} {err_pc['cosine_similarity']:>12.8f}")
    print(f"  {'Simulated GPTQ':<20} {err_gptq['mse']:>14.8f} {err_gptq['snr_db']:>10.2f} {err_gptq['cosine_similarity']:>12.8f}")
    print(f"  {'Simulated AWQ':<20} {err_awq['mse']:>14.8f} {err_awq['snr_db']:>10.2f} {err_awq['cosine_similarity']:>12.8f}")

    test_input = np.random.randn(4, d_in) * 0.1
    baseline = test_input @ weight
    output_naive = test_input @ recon_naive
    output_pc = test_input @ recon_pc
    output_gptq = test_input @ recon_gptq
    output_awq = test_input @ recon_awq

    print(f"\n  End-to-End Output Error (matmul with test input):")
    print(f"  {'Method':<20} {'Output MSE':>14} {'Output Cosine':>14}")
    print(f"  {'-'*50}")
    for name, output in [("Naive", output_naive), ("Per-channel", output_pc),
                          ("GPTQ", output_gptq), ("AWQ", output_awq)]:
        out_err = quantization_error(baseline, output)
        print(f"  {name:<20} {out_err['mse']:>14.8f} {out_err['cosine_similarity']:>14.8f}")

    return {"naive": err_naive, "per_channel": err_pc, "gptq": err_gptq, "awq": err_awq}


def memory_calculator(num_params_billions, bits_per_param):
    bytes_per_param = bits_per_param / 8
    total_bytes = num_params_billions * 1e9 * bytes_per_param
    total_gb = total_bytes / (1024 ** 3)
    return total_gb


def print_memory_table():
    print("\n  Memory Requirements by Model and Precision:")
    print(f"  {'Model':<15} {'FP32':>8} {'FP16':>8} {'FP8':>8} {'INT8':>8} {'INT4':>8} {'INT2':>8}")
    print(f"  {'-'*64}")
    for name, params in [("7B", 7), ("13B", 13), ("34B", 34), ("70B", 70), ("405B", 405)]:
        fp32 = memory_calculator(params, 32)
        fp16 = memory_calculator(params, 16)
        fp8 = memory_calculator(params, 8)
        int8 = memory_calculator(params, 8)
        int4 = memory_calculator(params, 4)
        int2 = memory_calculator(params, 2)
        print(f"  {name:<15} {fp32:>7.1f}G {fp16:>7.1f}G {fp8:>7.1f}G {int8:>7.1f}G {int4:>7.1f}G {int2:>7.1f}G")


if __name__ == "__main__":
    np.random.seed(42)

    print("=" * 70)
    print("QUANTIZATION: MAKING MODELS FIT")
    print("=" * 70)

    print("\nSTEP 1: Number Format Comparison")
    print("-" * 50)
    for val in [0.1, 3.14159, -0.00073, 42.5, 0.0000012]:
        display_format_comparison(val)

    print("\n\nSTEP 2: Memory Requirements")
    print("-" * 50)
    print_memory_table()

    print("\n\nSTEP 3: Quantization Methods Comparison")
    print("-" * 50)
    weight_matrix = np.random.randn(128, 256) * 0.02
    weight_matrix[0] *= 15
    weight_matrix[42] *= 8
    compare_quantization_methods(weight_matrix, num_bits=8)
    compare_quantization_methods(weight_matrix, num_bits=4)

    print("\n\nSTEP 4: Bit-Width Sweep")
    print("-" * 50)
    sweep_tensor = np.random.randn(64, 128) * 0.05
    bit_width_sweep(sweep_tensor)

    print("\n\nSTEP 5: Sensitivity Experiment")
    print("-" * 50)
    print("\n  INT8:")
    sensitivity_experiment(num_bits=8)
    print("\n  INT4:")
    sensitivity_experiment(num_bits=4)

    print("\n\nSTEP 6: GPTQ vs AWQ vs Naive (INT4)")
    print("-" * 50)
    full_quantization_comparison(d_in=256, d_out=512, num_bits=4)

    print("\n\nSTEP 7: Distribution Analysis")
    print("-" * 50)
    np.random.seed(0)
    simulated_weights = np.random.randn(1000) * 0.02
    abs_vals = np.abs(simulated_weights)
    pct_in_range = np.mean(abs_vals < 0.1) * 100
    print(f"\n  Simulated weight distribution (1000 params, std=0.02):")
    print(f"  Weights in [-0.1, 0.1]: {pct_in_range:.1f}%")
    print(f"  Weights in [-0.05, 0.05]: {np.mean(abs_vals < 0.05) * 100:.1f}%")
    print(f"  Weights in [-0.01, 0.01]: {np.mean(abs_vals < 0.01) * 100:.1f}%")
    print(f"  Max absolute value: {np.max(abs_vals):.6f}")
    print(f"  Mean absolute value: {np.mean(abs_vals):.6f}")

    histogram = np.histogram(simulated_weights, bins=20)
    print(f"\n  Weight histogram:")
    max_count = max(histogram[0])
    for i in range(len(histogram[0])):
        bar_len = int(histogram[0][i] / max_count * 40)
        lo = histogram[1][i]
        hi = histogram[1][i + 1]
        print(f"  [{lo:>7.4f}, {hi:>7.4f}] {'#' * bar_len} ({histogram[0][i]})")

    print("\n\n" + "=" * 70)
    print("DONE")
    print("=" * 70)
```

## Úsalo

### Cuantización con GPTQModel

```python
# pip install gptqmodel
# from gptqmodel import GPTQConfig, GPTQModel
#
# model_id = "meta-llama/Llama-3.1-8B"
# quant_config = GPTQConfig(bits=4, group_size=128)
#
# model = GPTQModel.load(model_id, quant_config)
# model.quantize(calibration_texts[:128], batch_size=1)
# model.save("llama-8b-gptq-int4")
```

### Cuantización a AWQ con LLM Compressor

```python
# pip install llmcompressor
# from transformers import AutoModelForCausalLM, AutoTokenizer
# from llmcompressor import oneshot
# from llmcompressor.modifiers.quantization import QuantizationModifier
# from llmcompressor.modifiers.transform.awq import AWQModifier
#
# model_id = "meta-llama/Llama-3.1-8B"
# model = AutoModelForCausalLM.from_pretrained(model_id)
# tokenizer = AutoTokenizer.from_pretrained(model_id)
#
# recipe = [
#     AWQModifier(duo_scaling="both"),
#     QuantizationModifier(ignore=["lm_head"], scheme="W4A16_ASYM", targets=["Linear"]),
# ]
# oneshot(
#     model=model,
#     dataset="perfectblend",
#     splits="train[:512]",
#     recipe=recipe,
#     max_seq_length=512,
#     num_calibration_samples=256,
# )
# model.save_pretrained("llama-8b-awq-int4", save_compressed=True)
# tokenizer.save_pretrained("llama-8b-awq-int4")
```

AutoGPTQ y AutoAWQ, las herramientas originales para estos dos métodos, están archivadas. GPTQModel y LLM Compressor son los sucesores mantenidos.

### Conversión a GGUF

```bash
# git clone https://github.com/ggml-org/llama.cpp
# cmake -S llama.cpp -B llama.cpp/build && cmake --build llama.cpp/build --config Release
# pip install -r llama.cpp/requirements.txt
# hf download meta-llama/Llama-3.1-8B --local-dir Llama-3.1-8B
# python llama.cpp/convert_hf_to_gguf.py Llama-3.1-8B --outtype f16 --outfile llama-8b-f16.gguf
# llama.cpp/build/bin/llama-quantize llama-8b-f16.gguf llama-8b-q4km.gguf Q4_K_M
# llama.cpp/build/bin/llama-server -m llama-8b-q4km.gguf -c 4096 -ngl 99
```

El conversor no tiene salida K-quant (`--outtype` acepta `f32`, `f16`, `bf16`, `q8_0`, `tq1_0`, `tq2_0` o `auto`), así que `llama-quantize` produce el archivo Q4_K_M.

### Servir modelos cuantizados

```python
# pip install vllm
# vllm serve llama-8b-awq-int4 --max-model-len 8192
```

vLLM soporta nativamente los modelos AWQ y GPTQ y lee el método de cuantización desde la configuración del checkpoint, así que no se necesita la flag `--quantization`. Se encarga de la desquantización durante la multiplicación de matrices y usa paged attention para la caché KV. Para FP8 en H100, añade `--quantization fp8_per_tensor` para cuantizar los pesos de un checkpoint de 16 bits al momento de la carga.

## Envíalo

Esta lección produce `outputs/skill-quantization.md`, un marco de decisión para elegir la estrategia de cuantización adecuada. Dado el tamaño de tu modelo, el hardware objetivo y los requisitos de calidad, te indica qué formato, método y pasos de validación usar. Incluye cálculos de presupuesto de memoria, recomendaciones de precisión por componente y recetas de despliegue para vLLM, llama.cpp y TensorRT-LLM.

## Ejercicios

1. Implementa la cuantización por grupos. En lugar de una escala por canal, usa una escala por grupo de 128 pesos dentro de un canal. Esto es lo que GPTQ y AWQ realmente usan. Compara tamaños de grupo de 32, 64, 128 y 256 sobre la misma matriz de pesos. Los grupos más pequeños dan mejor calidad pero más sobrecarga de almacenamiento para los factores de escala.

2. Construye un cuantizador de precisión mixta. Cuantiza la primera y la última capa de una red multicapa a INT8 mientras cuantizas las capas intermedias a INT4. Compara la calidad de salida de extremo a extremo contra INT4 uniforme e INT8 uniforme. Mide el ahorro de memoria frente al enfoque totalmente INT8.

3. Implementa el estimador de paso recto (straight-through estimator, STE) para el entrenamiento consciente de la cuantización. Inserta operaciones de cuantización/desquantización falsa en el pase hacia adelante de una red simple de dos capas entrenada en una tarea de regresión. Compara la pérdida final entre un modelo entrenado normalmente (y luego PTQ a INT4) contra un modelo entrenado con QAT desde el inicio.

4. Construye un cuantizador consciente de outliers inspirado en LLM.int8(). Detecta los canales donde la magnitud de activación excede 6 veces la media. Mantén esos canales en FP16 y cuantiza todo lo demás a INT8. Mide la calidad de extremo a extremo en la capa del transformer del Paso 5 con umbrales de outliers variables (3x, 6x, 10x).

5. Implementa un dashboard de calidad de cuantización. Dada una matriz de pesos, calcula y muestra: el histograma de la distribución de pesos, la distribución del error de cuantización, los factores de escala por canal, los canales peor cuantizados (mayor error de reconstrucción) y la similitud coseno entre las salidas originales y las cuantizadas en 100 entradas aleatorias. Identifica qué canales deberían mantenerse en mayor precisión.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|----------------|----------------------|
| FP16 | "Media precisión" | Flotante de 16 bits con 5 bits de exponente y 10 de mantisa, valor máximo 65,504, formato estándar de inferencia |
| BF16 | "Brain float" | Flotante de 16 bits con 8 bits de exponente (mismo rango que FP32) y 7 de mantisa, diseñado por Google para el entrenamiento |
| FP8 | "Flotante de ocho bits" | Dos variantes: E4M3 (inferencia, más precisión) y E5M2 (entrenamiento, más rango), nativo en H100 |
| INT8 | "Entero de ocho bits" | 256 valores uniformemente espaciados de -128 a 127, necesita un factor de escala para mapear desde flotantes |
| INT4 | "Entero de cuatro bits" | 16 niveles en total, requiere métodos sofisticados (GPTQ, AWQ) para mantener la calidad |
| Cuantización por canal | "Una escala por fila" | Usa un factor de escala separado para cada canal de salida en lugar de uno para todo el tensor, reduce drásticamente el error |
| GPTQ | "El método del Hessiano" | Cuantización post-entrenamiento que usa información de segundo orden para minimizar el error de salida, una capa a la vez |
| AWQ | "Consciente de las activaciones" | Escala los pesos salientes (los que se multiplican por activaciones grandes) antes de la cuantización para protegerlos |
| GGUF | "El formato de llama.cpp" | Archivo de modelo autocontenido con capas de precisión mixta, optimizado para inferencia en CPU y Apple Silicon |
| PTQ | "Cuantizar después del entrenamiento" | Convertir los pesos de un modelo entrenado a menor precisión sin reentrenar, rápido pero limitado en compresión extrema |
| QAT | "Cuantizar durante el entrenamiento" | Inserta cuantización falsa en el pase hacia adelante para que el modelo aprenda a tolerar el redondeo, mejor en INT4/INT2 |
| Datos de calibración | "Los 128 ejemplos" | Un pequeño conjunto de datos que se pasa por el modelo para calcular estadísticas de activación y fijar los factores de escala |
| Factor de escala | "El multiplicador" | Convierte entre el rango de punto flotante y el rango entero: `float_val = int_val * scale` |
| Delta de perplejidad | "Cuánto peor" | Diferencia de perplejidad entre el modelo original y el cuantizado, < 0.5 es excelente, > 2.0 es un problema |

## Lecturas adicionales

- [Frantar et al., 2022 -- "GPTQ: Accurate Post-Training Quantization for Generative Pre-trained Transformers"](https://arxiv.org/abs/2210.17323) -- el artículo que hizo práctica la cuantización INT4 para los LLMs mediante redondeo de pesos guiado por el Hessiano
- [Lin et al., 2023 -- "AWQ: Activation-aware Weight Quantization for LLM Compression and Acceleration"](https://arxiv.org/abs/2306.00978) -- protección de los pesos salientes mediante escalado antes de la cuantización, igualando o superando a GPTQ
- [Dettmers et al., 2022 -- "LLM.int8(): 8-bit Matrix Multiplication for Transformers at Scale"](https://arxiv.org/abs/2208.07339) -- INT8 de precisión mixta que mantiene las características outlier en FP16, habilitando inferencia INT8 sin pérdida de calidad
- [Xiao et al., 2023 -- "SmoothQuant: Accurate and Efficient Post-Training Quantization for Large Language Models"](https://arxiv.org/abs/2211.10438) -- migración de la dificultad de cuantización de las activaciones a los pesos para despliegue W8A8
- [Micikevicius et al., 2022 -- "FP8 Formats for Deep Learning"](https://arxiv.org/abs/2209.05433) -- el artículo de NVIDIA/ARM/Intel que define los formatos E4M3 y E5M2, hoy nativos en H100