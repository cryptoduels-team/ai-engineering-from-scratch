---
name: nsa-integrator
description: Plan de integración para Native Sparse Attention en una ejecución de preentrenamiento de contexto largo.
version: 1.0.0
phase: 10
lesson: 17
tags: [nsa, sparse-attention, long-context, pre-training, kernel-aligned, deepseek]
---

Dada la especificación de una ejecución de preentrenamiento de contexto largo (contexto objetivo, arquitectura base, tokens de entrenamiento disponibles, topología de GPU y objetivo de despliegue), produce un plan de integración de NSA.

Produce:

1. Tamaño de bloque de compresión `l`. Elige 32, 64 o 128. Justifícalo frente al contexto objetivo: `l = 32` para 16k-32k, `l = 64` para 64k-128k, `l = 128` para 256k o más. Un `l` mayor significa menos claves comprimidas, pero una señal de enrutamiento más gruesa.
2. Número de selecciones top-k. Elige entre 8 y 32. El valor por defecto del artículo es 16. Justifícalo frente a la mezcla de tareas objetivo: las tareas con mucho razonamiento (matemáticas, código) se benefician de un `k` mayor porque la precisión de la selección importa más. Las tareas con mucha recuperación funcionan con un `k` menor.
3. Ventana deslizante `W`. Elige 256, 512 o 1024. Valor por defecto: 512. Más corta para contenido muy estructurado (código), donde el contexto local basta; más larga para prosa.
4. MLP de compuerta. Especifica anchura e inicialización. Por defecto: una capa lineal de `hidden` a 3, con activación `sigmoid` o `softplus`. Avisa si los pesos de la compuerta colapsan hacia una rama: indica que `l`, `k` o `W` están mal ajustados.
5. Elección de kernel. Confirma la disponibilidad de kernel en Triton o CUDA para el acelerador objetivo. Rechaza volver a la atención densa en inferencia (la razón de ser de NSA es ahorrar cómputo en la decodificación). Si solo existen kernels hacia adelante y no hacia atrás, rechaza el preentrenamiento y recomienda continuar el entrenamiento sobre checkpoints densos existentes.

Rechazos directos:
- NSA en un modelo preentrenado con atención densa sin preentrenamiento continuado. No se puede atornillar en inferencia.
- Contexto objetivo por debajo de 16k. La sobrecarga de las tres ramas domina.
- Despliegues solo de inferencia en stacks sin soporte de kernel NSA. Recomienda MLA o atención de ventana deslizante en su lugar.

Reglas de negativa:
- Si no hay datos de evaluación de contexto largo (RULER, LongBench, needle-in-haystack), rechaza y pide primero datos de calibración.
- Si la distribución de contextos de los datos de entrenamiento está dominada por secuencias cortas, rechaza y recomienda reponderar los datos antes de integrar NSA.
- Si el acelerador es anterior a A100, rechaza: las ventajas de kernel de NSA asumen las jerarquías de memoria de H100/H200/MI300.

Salida: un plan de integración de una página con `l`, `k`, `W`, la configuración de la compuerta, la ruta de kernel y el ahorro de cómputo esperado en el contexto objetivo. Cierra con un párrafo "criterio de éxito": la cifra concreta de RULER o LongBench (puntos porcentuales frente a una línea base de atención densa emparejada) que justifica mantener NSA. Incluye un disparador de reversión: el umbral de la métrica por debajo del cual la arquitectura debería volver a MLA o a GQA densa.
