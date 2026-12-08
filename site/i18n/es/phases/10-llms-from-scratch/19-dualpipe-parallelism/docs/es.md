# Paralelismo DualPipe

> DeepSeek-V3 se entrenó en 2.048 GPU H800 con expertos MoE dispersos entre los nodos. La comunicación all-to-all de expertos entre nodos costaba 1 hora-GPU de comunicación por cada 1 hora-GPU de cómputo. Las GPU estaban inactivas la mitad del tiempo. DualPipe (DeepSeek, dic. 2024) es un pipeline bidireccional que solapa el cómputo forward y backward con las comunicaciones all-to-all que estos disparan. Las burbujas caen, el throughput sube, y mantener dos copias de los parámetros del modelo (el "dual" que da nombre a la técnica) es barato una vez que el Expert Parallelism, de todos modos, ya está dispersando los expertos entre los rangos. Esta lección es un recorrido tipo Learn de lo que DualPipe hace realmente y de por qué el refinamiento DualPipeV de Sea AI Lab elimina el coste de parámetros 2x a costa de una burbuja marginalmente más ajustada.

**Type:** Learn
**Languages:** Python (stdlib, simulador de planificación), Rust
**Prerequisites:** Fase 10 · 05 (entrenamiento distribuido, FSDP, DeepSpeed), Fase 10 · 14 (arquitecturas de modelos abiertos y MoE)
**Time:** ~60 minutos

## Objetivos de aprendizaje

- Nombrar los cuatro componentes de un chunk forward-backward de DualPipe y por qué cada uno obtiene su propia ventana de solapamiento.
- Explicar el problema de la burbuja de pipeline a gran escala, y qué significa "bubble-free" en la práctica frente a lo que significa en marketing.
- Trazar a mano una planificación DualPipe para 8 rangos PP y 16 micro-batches y confirmar que los flujos forward y reverso llenan mutuamente sus slots inactivos.
- Enunciar el trade-off que asume DualPipeV (Sea AI Lab, 2025): elimina la replicación 2x de parámetros a costa de una burbuja algo mayor cuando el Expert Parallelism está inactivo.

## El problema

Entrenar un modelo MoE de 671B en 2k GPU H800 choca con tres cuellos de botella que se acumulan:

1. **Presión de memoria.** Cada GPU aloja una porción del modelo. La memoria de activaciones con secuencia de 8k, a lo largo de 61 capas y 128 cabezas, es enorme.
2. **Burbujas de pipeline.** El paralelismo de pipeline tradicional (GPipe, 1F1B) deja las GPU inactivas mientras esperan la entrada o el gradiente de su etapa. Con 8 etapas, aproximadamente el 12% del tiempo de GPU puede ser burbuja incluso con planificación 1F1B.
3. **All-to-all entre nodos.** MoE con paralelismo de expertos dispersa los expertos entre los nodos. Cada pasada forward dispara un all-to-all para enviar los tokens a sus expertos, y otro para reunirlos. Con 2k GPU esto se convierte fácilmente en una relación cómputo-comunicación de 1:1.

Cada uno de estos problemas tiene soluciones separadas: gradient checkpointing para la memoria, Zero Bubble (Sea AI Lab, 2023) para las burbujas de pipeline, y kernels de comunicación expert-paralela para el all-to-all. Lo que hace DualPipe es hacer que jueguen juntas. La planificación solapa cómputo y comunicación dentro de un único chunk forward-backward, inyecta micro-batches desde ambos extremos del pipeline simultáneamente y usa la planificación resultante para ocultar el all-to-all dentro de las ventanas de cómputo.

Resultado reportado: eliminación casi total de las burbujas de pipeline, más del 95% de utilización de GPU en el entrenamiento de 14,8 billones de tokens de DeepSeek-V3.

## El concepto

### Repaso del paralelismo de pipeline

Divide un modelo de N capas entre P dispositivos. El dispositivo `i` aloja las capas `i * N/P .. (i+1) * N/P - 1`. Un micro-batch fluye hacia adelante por los dispositivos 0 a P-1 y luego hacia atrás desde P-1 hasta 0. Cada dispositivo solo puede iniciar su etapa forward cuando el dispositivo anterior envía su salida, y solo puede iniciar el backward cuando el dispositivo de aguas abajo envía el gradiente de aguas arriba.

GPipe (Huang et al., 2019) planifica un micro-batch a la vez, lo que desperdicia la mayor parte del tiempo de GPU. 1F1B (Narayanan et al., 2021) intercala pasadas forward y backward para múltiples micro-batches. Zero Bubble (Qi et al., 2023) divide la pasada backward en dos partes — backward-for-input (B) y backward-for-weights (W) — y las planifica para llenar la burbuja. Tras Zero Bubble, el pipeline queda casi ajustado.

DualPipe es el siguiente paso. Añade dos ideas encima:

### Idea 1: descomposición del chunk

Cada chunk forward se divide en cuatro componentes:

- **Atención.** Proyecciones Q/K/V, atención, proyección de salida.
- **All-to-all dispatch.** Comunicación entre nodos que envía los tokens a sus expertos.
- **MLP.** El cómputo de los expertos MoE.
- **All-to-all combine.** Comunicación entre nodos que trae de vuelta las salidas de los expertos.

Un chunk backward añade las versiones de gradiente de cada uno de ellos. DualPipe los planifica de modo que el all-to-all dispatch ocurra en paralelo con el cómputo de atención del chunk siguiente, y el all-to-all combine ocurra en paralelo con el cómputo MLP del chunk posterior.

### Idea 2: planificación bidireccional

La mayoría de las planificaciones de pipeline inyectan micro-batches en la etapa 0 y fluyen hacia la etapa P-1. DualPipe inyecta micro-batches desde AMBOS extremos. La etapa 0 ve micro-batches forward que se originan allí; la etapa P-1 también ve micro-batches forward que se originan allí. Los dos flujos se encuentran en el medio.

Para que esto funcione, el dispositivo `i` debe alojar TANTO la capa del inicio del pipeline `i` COMO la capa del final del pipeline `P - 1 - i`. Esa es la parte "dual" de DualPipe: cada dispositivo mantiene dos copias de las capas del modelo que necesita servir (una por cada dirección). A la escala de DeepSeek-V3, esto es un coste de replicación de parámetros de 2x. Es asumible porque el Expert Parallelism ya reparte los expertos MoE de forma tan dispersa que duplicar las capas no expertas es poca cosa.

Lo crucial es que el flujo forward en una dirección y el flujo backward en la otra se solapan exactamente donde estarían las burbujas en una planificación de una sola dirección. Las burbujas desaparecen.

### Una planificación trazada a mano

Considera P = 4 rangos, 8 micro-batches, divididos en 4 forward / 4 reverso. El tiempo avanza de izquierda a derecha; las filas son los rangos de los dispositivos.

```
           Time →
rank 0:  F1 F2 F3 F4  F5R F6R F7R F8R  B1 B2 B3 B4  ...
rank 1:     F1 F2 F3  F4/F5R F6R F7R   B1 B2 ...
rank 2:        F1 F2  F3/F5R F4/F6R    B1 ...
rank 3:           F1  F2/F5R F3/F6R    ...
```

Para leer la notación "F4/F5R": el rango 1 está ejecutando el forward del micro-batch 4 (que va de izquierda a derecha en el pipeline) Y el forward del micro-batch 5 (que va de derecha a izquierda) en el mismo slot de tiempo. Eso es lo que significa "bidireccional" operativamente.

En el rango 2 los flujos cruzados se solapan antes; en el rango 0 y en el P-1 se solapan más tarde. En la fase estable central de la planificación, cada rango ejecuta el forward de una dirección X solapado con el backward de una dirección Y. El cómputo está ocupado. Los all-to-all dispatch del pase forward se ocultan dentro del cómputo backward. Los all-to-all combine se ocultan dentro del cómputo forward. Las burbujas quedan expulsadas.

### Contabilidad de burbujas

Burbuja de pipeline 1F1B estándar (tiempo desperdiciado por rango):

```
bubble_1F1B = (P - 1) * forward_chunk_time
```

El refinamiento de Zero Bubble la reduce, pero no hasta cero. DualPipe, en la fase estable, tiene burbuja cero si el número de micro-batches es divisible por dos veces la profundidad del pipeline. Fuera de la fase estable (warmup y cooldown) hay algo de burbuja, pero no crece con el número de micro-batches — una propiedad clave que destaca el artículo.

En términos de marketing: "bubble-free". En términos técnicos: las burbujas no crecen con el número de micro-batches. El análisis posterior de Sea AI Lab (DualPipeV / Cut-in-half) muestra el zero-bubble completo solo cuando el Expert Parallelism no es el cuello de botella; con all-to-all impulsado por EP, siempre hay algún compromiso de planificación.

### DualPipeV — el refinamiento

Sea AI Lab (2025) observó que la replicación 2x de parámetros es un desperdicio cuando el solapamiento de la comunicación EP no es el objetivo. Su planificación DualPipeV pliega la inyección bidireccional en una planificación "V-shape" (en forma de V) que se ejecuta sobre una única copia de parámetros. La burbuja es algo mayor que la de DualPipe, pero el ahorro de memoria es sustancial. DeepSeek adoptó DualPipeV en su implementación open-source de DualPipe como un modo EP-off.

El trade-off:

| Feature | DualPipe | DualPipeV | 1F1B | Zero Bubble |
|---------|---------|-----------|------|------------|
| Feature | DualPipe | DualPipeV | 1F1B | Zero Bubble |
| Copias de parámetros por dispositivo | 2 | 1 | 1 | 1 |
| Burbuja vs micro-batches | constante | crecimiento pequeño | crece | crece |
| Solapamiento cómputo-comunicación | total | parcial | mínimo | parcial |
| Cuándo usar | MoE con EP intensivo | denso o con EP ligero | línea base | cualquier pipeline |

### Qué significa esto para una ejecución de 14,8 billones de tokens

El preentrenamiento de DeepSeek-V3 consumió 14,8 billones de tokens en 2.048 GPU H800 y aproximadamente 2,8 millones de horas de GPU. Con 1F1B ingenuo, habrían perdido un 12-15% de eso en burbujas de pipeline — 340-420 mil horas de GPU, suficiente para entrenar un modelo completo de 70B. DualPipe recuperó la mayor parte. Cuantificar directamente la contribución es difícil sin los logs internos, pero la afirmación del artículo es más del 95% de utilización de GPU promediada durante todo el entrenamiento.

Para ejecuciones más pequeñas (menos de 1k GPU), DualPipe es excesivo — las burbujas de pipeline son pequeñas en relación con el coste total, y el entrenamiento de modelos densos rara vez toca el cuello de botella del all-to-all. Para el entrenamiento MoE de frontera a escala de varios miles de GPU, es efectivamente un requisito.

### Dónde se ubica en el stack

- Complementario a **FSDP** (Fase 10 · 05). FSDP fragmenta los parámetros del modelo entre los rangos; DualPipe planifica el cómputo entre los rangos. Se combinan.
- Compatible con el sharding de gradientes de **ZeRO-3**. La contabilidad de la replicación en dos copias debe cooperar con los gradientes fragmentados de ZeRO.
- Requiere **kernels all-to-all personalizados** afinados para la topología específica del clúster. Los kernels open-source de DeepSeek son la implementación de referencia.

```figure
expert-capacity
```

## Úsalo

`code/main.py` es un simulador de planificaciones de pipeline. Toma `(P, n_micro_batches, schedule)` e imprime la utilización en fase estable de cada uno de 1F1B, Zero Bubble, DualPipe y DualPipeV. Es una herramienta de enseñanza — los números coinciden con las afirmaciones cualitativas de los artículos, no son una afirmación sobre el speedup medido en producción.

El valor del simulador: ejecútalo con distintas P y distintos números de micro-batches y observa cómo la fracción de burbuja crece para 1F1B pero no para DualPipe.

Consideraciones de integración para una ejecución de entrenamiento real:

- Elige una profundidad de paralelismo de pipeline que divida de forma limpia tu número de micro-batches.
- Asegúrate de que tu malla de paralelismo de expertos soporte all-to-all bidireccional. Los kernels de DeepSeek son la referencia.
- Espera dedicar una semana de tiempo de depuración a la propia planificación la primera vez. La contabilidad es farragosa.
- Monitoriza la utilización de GPU por rango, no solo en agregado. El beneficio de DualPipe viene de ajustar a los stragglers.

## Envíalo a producción

Esta lección produce `outputs/skill-dualpipe-planner.md`. Dada una especificación del clúster de entrenamiento (número de GPU, topología, interconexión, forma del modelo), recomienda una estrategia de paralelismo de pipeline, el algoritmo de planificación a utilizar y la fracción de burbuja esperada a la escala objetivo.

## Ejercicios

1. Ejecuta `code/main.py` sobre `(P=8, micro_batches=16, schedule=dualpipe)` y `(P=8, micro_batches=16, schedule=1f1b)`. Calcula la diferencia de utilización de GPU y exprésala como horas de GPU recuperadas por millón de tokens de entrenamiento.

2. Dibuja a mano la tabla de la planificación para `(P=4, micro_batches=8, schedule=dualpipe)`. Marca cada slot de tiempo con el ID del micro-batch y la dirección. Identifica el primer slot de tiempo en el que las burbujas están ausentes.

3. Lee la Figura 5 del informe técnico de DeepSeek-V3 (arXiv:2412.19437). Identifica la ventana de solapamiento para el all-to-all dispatch dentro de un chunk forward de DualPipe. Explica cómo la planificación de cómputo lo oculta.

4. Calcula el overhead de parámetros 2x de DualPipe para un modelo denso de 70B con P=8 etapas de pipeline y un modelo MoE de 671B con P=16 etapas de pipeline. Muestra por qué el overhead del caso MoE es proporcionalmente menor (la mayoría de los parámetros son expertos, fragmentados en un grupo EP grande).

5. Compara DualPipe con Chimera (un planificador bidireccional competidor de 2021). Identifica las dos propiedades específicas que DualPipe añadió y que Chimera no tenía, usando la Sección 3.4 del artículo como referencia.

## Términos clave

| Término | Lo que dice la gente | Qué significa en realidad |
|------|----------------|------------------------|
| Burbuja de pipeline | "Tiempo inactivo por rango" | Ciclos de GPU desperdiciados porque una etapa del pipeline está esperando su entrada o su gradiente |
| 1F1B | "La planificación de pipeline por defecto" | Planificación intercalada de un forward / un backward; la línea base que DualPipe supera |
| Zero Bubble | "Sea AI Lab 2023" | Divide el backward en B (gradiente de la entrada) y W (gradiente de los pesos); deja el pipeline casi totalmente ajustado |
| DualPipe | "La planificación de DeepSeek-V3" | Pipeline bidireccional + solapamiento cómputo-comunicación; las burbujas no crecen con el número de micro-batches |
| DualPipeV | "Cut-in-half" | Refinamiento V-shape que elimina la replicación 2x de parámetros a costa de burbujas ligeramente mayores |
| Chunk | "Unidad de trabajo del pipeline" | Una pasada forward o backward de un micro-batch a través de una etapa del pipeline |
| All-to-all dispatch | "Enviar tokens a los expertos" | Comunicación entre nodos que enruta los tokens hacia sus expertos MoE asignados |
| All-to-all combine | "Traer de vuelta las salidas de los expertos" | Comunicación entre nodos que reúne las salidas de los expertos después del MLP |
| Expert Parallelism (EP) | "Expertos repartidos entre GPU" | Fragmenta los expertos MoE entre los rangos de modo que distintas GPU alojan distintos expertos |
| Pipeline Parallelism (PP) | "Capas repartidas entre GPU" | Fragmenta las capas del modelo entre los rangos; la dimensión que DualPipe planifica |
| Fracción de burbuja | "Tiempo de GPU desperdiciado" | (bubble_time / total_time); la fracción que DualPipe empuja hacia cero |

## Lecturas adicionales

- [DeepSeek-AI — DeepSeek-V3 Technical Report (arXiv:2412.19437), Sección 3.3.2 y Figura 5](https://arxiv.org/abs/2412.19437) — la referencia principal de DualPipe
- [DeepSeek — Repositorio de GitHub de DualPipe](https://github.com/deepseek-ai/DualPipe) — la implementación open-source de referencia, incluyendo el modo DualPipeV (Cut-in-half)
- [Qi et al. — Zero Bubble Pipeline Parallelism (arXiv:2401.10241, Sea AI Lab 2023)](https://arxiv.org/abs/2401.10241) — el predecesor Zero Bubble
- [Sea AI Lab — DualPipe could be better without the Dual](https://sail.sea.com/blog/articles/63) — el análisis de DualPipeV que inspiró el modo EP-off de DeepSeek
- [Narayanan et al. — PipeDream / 1F1B (arXiv:1806.03377, 2018-2021)](https://arxiv.org/abs/1806.03377) — la planificación 1F1B contra la que compara DualPipe
- [Huang et al. — GPipe (arXiv:1811.06965, 2018)](https://arxiv.org/abs/1811.06965) — el artículo original de paralelismo de pipeline y el problema de las burbujas