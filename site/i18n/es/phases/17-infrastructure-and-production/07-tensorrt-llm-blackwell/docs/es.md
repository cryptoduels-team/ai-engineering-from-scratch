# Compilación de inferencia especializada en hardware — FP8 y NVFP4 en Blackwell

> La compilación de inferencia especializada en hardware sacrifica portabilidad por rendimiento, y TensorRT-LLM — exclusivo de NVIDIA, afinado para Blackwell — es el ejemplo más claro de que ese intercambio compensa. En GB200 NVL72 con orquestación de Dynamo, SemiAnalysis InferenceX midió $0.012 per million tokens on a 120B model in Q1-Q2 2026, against $0.09/M en H100 + vLLM — una brecha económica de 7x. El stack combina dos formatos de punto flotante con dos técnicas de serving: FP8 sigue siendo crítico para la caché KV y los kernels de atención porque tiene el rango dinámico que estos necesitan; NVFP4 (microescalado de 4 bits) se encarga de pesos y activaciones; la predicción multi-token (MTP) y el prefill/decode desagregado añaden otro 2-3x por encima. El soporte de modelos Day-0 carga pesos FP4 directamente sin conversión post-entrenamiento. El inconveniente para los equipos de ingeniería en 2026: TRT-LLM es open-source pero específico de NVIDIA — especializado en CUDA y Blackwell — así que adoptarlo sacrifica portabilidad por rendimiento. Haz las cuentas con tu mezcla de modelos y hardware antes de decidirte.

**Tipo:** Aprendizaje
**Lenguajes:** Python, TypeScript (stdlib, calculadora de memoria y coste en FP8/NVFP4 de juguete)
**Prerrequisitos:** Fase 17 · 04 (Internos del motor de serving), Fase 10 · 13 (Cuantización)
**Tiempo:** ~75 minutos

## Objetivos de aprendizaje

- Explicar por qué FP8 sigue siendo crítico para la caché KV y la atención incluso cuando los pesos están en NVFP4.
- Calcular la huella de HBM de un modelo frontera bajo BF16, FP8 y NVFP4, y razonar de dónde provienen los ahorros.
- Nombrar las características específicas de Blackwell que TRT-LLM aprovecha (FP4 Day-0, MTP, serving desagregado, primitivas all-to-all).
- Decidir cuándo vale la pena el bloqueo NVIDIA de TRT-LLM dada la brecha de coste de 7x frente a vLLM en Hopper.

## El Problema

La frontera de la economía de inferencia en 2026 es "cuántos tokens por dólar". La respuesta depende de cuatro elecciones apiladas: generación de hardware (Hopper H100/H200 vs Blackwell B200/GB200), precisión (BF16 → FP8 → NVFP4), motor de serving (vLLM vs SGLang vs TRT-LLM) y orquestación (plana vs desagregada vs Dynamo).

En Hopper con vLLM, un MoE de 120B opera a ~0,09 USD por millón de tokens. En Blackwell con TRT-LLM + Dynamo, el mismo modelo corre a ~0,012 USD — 7x más barato. Parte de esa brecha es hardware (Blackwell ofrece 11-15x de rendimiento de LLM por GPU frente a Hopper). Parte es el stack: pesos FP4, draft de MTP, prefill/decode desagregado y all-to-all con NVLink 5 para la comunicación de expertos MoE.

No puedes replicar esto fuera del stack de NVIDIA. Ese es el compromiso — portabilidad a cambio de economía. Entender qué elecciones de stack aportan qué fracción de la brecha es el objetivo de esta lección.

## El Concepto

### Por qué FP8 sigue siendo el mínimo para la caché KV

Un error común en 2026: asumir que NVFP4 aplica en todas partes. No es así. La caché KV necesita FP8 (punto flotante de 8 bits) porque almacena las claves y los valores de la atención, que cubren un rango dinámico amplio. Cuantizar KV a FP4 provoca una pérdida de exactitud catastrófica — la cola de la distribución se desploma y los scores de atención colapsan. Los bits de exponente de FP8 le dan a la caché KV el rango que necesita.

NVFP4 (2025-2026) aplica a pesos y activaciones. Microescalado: cada bloque de pesos tiene su propio factor de escala, de modo que bloques pequeños pueden cubrir rangos dinámicos distintos sin la pérdida que implica una escala por tensor. Para las activaciones, FP4 aguanta porque las activaciones tienen rango pequeño dentro de una capa.

La configuración típica de Blackwell:

- Pesos: NVFP4 (microescalado de 4 bits).
- Activaciones: NVFP4.
- Caché KV: FP8.
- Acumulador de atención: FP32 (estabilidad del softmax).

### Las primitivas específicas de Blackwell que TRT-LLM usa

- **Pesos FP4 Day-0**: los proveedores de modelos publican pesos FP4 directamente; TRT-LLM los carga sin conversión post-entrenamiento. Sin paso AWQ / GPTQ para FP4.
- **Predicción multi-token (MTP)**: la misma idea que EAGLE (Fase 17 · 05), pero integrada en el build de TRT-LLM.
- **Serving desagregado**: prefill y decode en pools de GPU separados, con la caché KV transferida por NVLink o InfiniBand. La misma idea que Dynamo (Fase 17 · 20).
- **Primitivas de comunicación all-to-all**: NVLink 5 redujo a un tercio la latencia de comunicación de expertos MoE frente a Hopper. Los kernels MoE de TRT-LLM están afinados para esto.
- **Microescalado NVFP4 + MXFP8**: manejo de factores de escala acelerado por hardware en los Tensor Cores de Blackwell.

### Los números que deberías memorizar

- HGX B200 a $0.02/M tokens en GPT-OSS-120B vía TRT-LLM.
- GB200 NVL72 a $0.012/M tokens vía Dynamo (orquestando TRT-LLM).
- H100 + vLLM ≈ $0.09/M tokens en una carga de trabajo comparable.
- Ganancia de rendimiento de 2.8x en tres meses de actualizaciones de TRT-LLM (2026).
- 11-15x de rendimiento de LLM por GPU, Blackwell frente a Hopper.
- MLPerf Inference v6.0 (abril de 2026): Blackwell domina todas las tareas presentadas.

### Lo que FP4 cuesta realmente en calidad

NVFP4 es agresivo. En cargas de trabajo intensivas en razonamiento (chain-of-thought, matemáticas, code-gen con contexto largo), los pesos en FP4 se degradan de forma visible. La calibración por bloque mitiga pero no elimina. Los equipos que lanzan modelos de razonamiento suelen usar pesos FP8 + activaciones FP4 como compromiso, o se quedan en H200 con FP8 en todo.

La regla: valida siempre la calidad en la tarea sobre tu eval set antes de comprometerte con pesos NVFP4.

### Por qué esta es una decisión de bloqueo NVIDIA

TRT-LLM es C++ + CUDA + kernels de código cerrado. Los modelos deben compilarse para un SKU de GPU concreto. Ni AMD, ni Intel, ni ARM. Si tu estrategia de infraestructura es multi-proveedor, TRT-LLM no es una opción para el nivel servido con TRT-LLM — puedes seguir sirviendo desde vLLM en hardware mixto. Si eres solo NVIDIA, la brecha de 7x paga el bloqueo.

### Receta práctica para 2026

Con una factura anual de inferencia de más de $100M, quedarse en Hopper + vLLM deja sobre la mesa entre 7 y 10x. Migra las cargas de trabajo dominantes en coste a Blackwell + TRT-LLM + Dynamo. Mantén el nivel de experimentación en H100 + vLLM para conservar la velocidad de iteración de modelos. Valida la calidad de cada modelo convertido a NVFP4 antes de producción.

### El bonus de la desagregación

El serving desagregado de TRT-LLM (pools separados de prefill y decode) se cubre a fondo en la Fase 17 · 20. En Blackwell, los multiplicadores se apilan: pesos FP4 × aceleración de MTP × ubicación desagregada × enrutamiento consciente de la caché. La cifra de 7x supone este stack completo.

```figure
pipeline-parallel
```

## Úsalo

`code/main.py` calcula la huella de HBM, el rendimiento de decode (régimen limitado por memoria) y los $/M-tokens de un modelo en tres stacks: H100 + BF16 + vLLM, H100 + FP8 + vLLM, B200 + NVFP4/FP8 + TRT-LLM. Ejecútalo para ver el efecto combinado y la fracción de la brecha que aporta cada cambio.

## Publícalo

Esta lección produce `outputs/skill-trtllm-blackwell-advisor.md`. Dados una carga de trabajo, un tamaño de modelo y un volumen anual de tokens, decide si el stack Blackwell + TRT-LLM compensa asumir el bloqueo NVIDIA.

## Ejercicios

1. Ejecuta `code/main.py`. En un MoE de 120B con un 30% de parámetros activos, calcula el rendimiento de decode limitado por ancho de banda de memoria en H100 BF16, H100 FP8 y B200 NVFP4/FP8. ¿De dónde proviene el mayor salto?
2. Un cliente gasta $2M/año en H100 + vLLM. ¿Cuál es el número de GPUs Blackwell en el punto de equilibrio que deben comprar para amortizar una migración a TRT-LLM en 12 meses, dada la brecha económica de 7x?
3. Observas que la exactitud cae 3 puntos en MATH tras la conversión de pesos a NVFP4. Nombra dos rutas de recuperación: una con prioridad en calidad (mantener pesos FP8) y otra con prioridad en coste (calibrar con datos del dominio).
4. Lee los resultados de inferencia de MLPerf v6.0. ¿Qué tarea presenta la menor brecha de Blackwell sobre Hopper, y por qué?
5. Calcula el HBM necesario para un modelo de 405B con pesos NVFP4 + caché KV FP8 con un contexto de 128k. ¿Cabe en un único nodo GB200 NVL72?

## Términos clave

| Término | Lo que la gente dice | Lo que realmente significa |
|------|------------------------|
| FP8 | "flotante de ocho bits" | Punto flotante de 8 bits; se usa para la caché KV y la atención por su rango dinámico |
| NVFP4 | "micro de cuatro bits" | Formato FP de microescalado de 4 bits de NVIDIA; pesos y activaciones en Blackwell |
| MXFP8 | "MX ocho" | Variante de FP8 con microescalado; acelerada por hardware en los Tensor Cores de Blackwell |
| Day-0 FP4 | "publicar pesos FP4" | Los proveedores de modelos publican pesos ya en FP4; sin paso de conversión post-entrenamiento |
| MTP | "predicción multi-token" | El draft integrado de decodificación especulativa de TRT-LLM (Fase 17 · 05) |
| Serving desagregado | "prefill/decode divididos" | Prefill y decode en pools de GPU separados; KV transferido por NVLink/IB |
| All-to-all | "comunicación de expertos MoE" | Patrón de comunicación que enruta tokens hacia las GPUs de expertos; NVLink 5 lo reduce 3x |
| InferenceX | "benchmark de inferencia de SemiAnalysis" | El benchmark de coste por token aceptado por la industria en 2026 |

## Lecturas adicionales

- [NVIDIA — Blackwell Ultra MLPerf Inference v6.0](https://developer.nvidia.com/blog/nvidia-blackwell-ultra-sets-new-inference-records-in-mlperf-debut/) — resultados de MLPerf de abril de 2026.
- [NVIDIA — MoE Inference on Blackwell](https://developer.nvidia.com/blog/delivering-massive-performance-leaps-for-mixture-of-experts-inference-on-nvidia-blackwell/) — all-to-all con NVLink 5 y kernels MoE.
- [TensorRT-LLM Overview](https://nvidia.github.io/TensorRT-LLM/overview.html) — documentación oficial del motor.
- [NVIDIA — Introducing Dynamo](https://developer.nvidia.com/blog/introducing-nvidia-dynamo-a-low-latency-distributed-inference-framework-for-scaling-reasoning-ai-models/) — orquestación desagregada por encima de TRT-LLM.
- [MLPerf Inference](https://mlcommons.org/benchmarks/inference-datacenter/) — la suite de benchmarks que publica las cifras de Blackwell.