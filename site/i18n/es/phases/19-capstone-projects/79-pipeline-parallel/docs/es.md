# Paralelismo de pipeline y análisis del bubble

> El paralelismo de tensores divide la multiplicación de matrices entre los rangos. El paralelismo de pipeline divide el modelo entre los rangos, una etapa por rango. Los microbatches fluyen por el pipeline. El tiempo vacío al inicio y al final es el bubble; minimizarlo es todo el oficio.

**Tipo:** Construir
**Lenguajes:** Python
**Prerrequisitos:** Fase 19 Track C lecciones 42-49
**Tiempo:** ~90 min

## Objetivos de aprendizaje

- Dividir un modelo secuencial en N etapas y simular un pipeline de forward a través de N rangos.
- Planificar M microbatches a través del pipeline usando la planificación de GPipe (llenado solo con forward, luego backward) y calcular la fracción de bubble.
- Comparar el bubble con la planificación intercalada 1F1B usada en Megatron-LM y PipeDream.
- Defender la asignación de etapas: un cómputo igual por etapa importa más que un número igual de parámetros por etapa.

## El problema

Un modelo de 70B parámetros en fp16 necesita 140 GB solo en parámetros. Ninguna GPU de consumo puede alojarlo. ZeRO-3 fragmenta los parámetros entre los rangos, pero aún necesita que cada rango haga allgather de la capa completa en cada paso de forward, pagando $\log(N)$ saltos por capa. El paralelismo de pipeline toma otra ruta: cortar el modelo en N etapas y poner una etapa en cada rango. El forward de la capa 1 termina en el rango 0 y entrega el tensor de activaciones al rango 1; el rango 1 ejecuta la capa 2 y entrega al rango 2; y así sucesivamente. El backward fluye en sentido inverso. La memoria cae linealmente porque cada rango solo contiene una etapa; el cómputo es secuencial, lo cual es el problema del bubble.

El bubble es el tiempo de inactividad al inicio del pipeline (esperando que el primer microbatch llegue a la última etapa) y al final (esperando que el último microbatch se vacíe de vuelta por el pipeline). Con M microbatches y N etapas, la fracción de bubble por etapa es (N-1)/(M+N-1). Con M=8, N=4 eso da 27%. Con M=64, N=4 es 4.5%. El bubble se reduce cuando hay muchos microbatches por paso, lo que significa tamaños de batch pequeños por microbatch, que es la restricción que guía el diseño de los microbatches.

## El concepto

```mermaid
flowchart LR
  R0[proceso 0: etapa 0 / capa 0] --> R1[proceso 1: etapa 1 / capa 1]
  R1 --> R2[proceso 2: etapa 2 / capa 2]
  R2 --> R3[proceso 3: etapa 3 / pérdida]
  R3 -.backward.-> R2
  R2 -.backward.-> R1
  R1 -.backward.-> R0
```

### Planificación de GPipe

Llena el pipeline hacia adelante con los M microbatches antes de iniciar cualquier backward; luego vacíalo hacia atrás en orden inverso. Las activaciones de cada microbatch deben retenerse hasta su backward, así que la memoria crece linealmente con M. El forward toma M+N-1 ciclos y el backward otros M+N-1 ciclos. El trabajo útil por etapa es de 2M ciclos; el bubble por etapa es de 2(N-1) ciclos. La fracción de bubble es (N-1)/(M+N-1) cuando cada forward y cada backward toman una unidad de tiempo. Elegir M mucho mayor que N oculta el bubble.

### Planificación 1F1B

Intercala: en cuanto el forward de un microbatch alcanza la última etapa, inicia su backward y déjalo fluir de regreso. La planificación alterna un forward y un backward por etapa. El bubble sigue siendo N-1, pero la memoria de activaciones queda acotada por la profundidad del pipeline, no por la cantidad de microbatches. Los pipelines en producción usan 1F1B (Megatron, PipeDream). La lección implementa GPipe primero porque es más simple, y 1F1B como ejercicio.

### Por qué importa el cómputo igual por etapa

Si la etapa 0 tarda 50 ms y la etapa 1 tarda 100 ms, cada ciclo queda limitado por la etapa 1. Las demás etapas están ociosas 50 ms por ciclo esperando que la etapa 1 libere. Igualar el número de parámetros es el eje equivocado: el cómputo de un transformer está dominado por la atención más el MLP por capa, y las capas de embedding tienen muchos parámetros pero poco cómputo. La asignación de etapas debe igualar los FLOPs por etapa, no los pesos por etapa.

### Microbatch versus batch

Un pipeline ejecuta M microbatches de tamaño B cada uno. El tamaño de batch efectivo es M*B. El gradiente al final de un paso del pipeline es el gradiente sobre los M*B ejemplos combinados. La fracción de bubble depende de M; el optimizador ve M*B. Ajustar M significa compensar bubble (menor con M alto) contra memoria por microbatch (mayor memoria de activaciones con M alto en GPipe).

```figure
cd-pipeline-bubble
```

## Constrúyelo

`code/main.py` implementa:

- `PipelineStage`: un pequeño `nn.Module` que contiene los parámetros de una etapa y expone `forward(activation)`.
- `Pipeline(stages, num_microbatches)`: orquesta la planificación de GPipe sobre etapas simuladas usando un tiempo de reloj simulado por etapa.
- `bubble_fraction(num_stages, num_microbatches)`: forma cerrada (N-1)/(M+N-1).
- Una demo de 4 etapas que imprime la traza por microbatch y la fracción de bubble medida.

Ejecútalo:

```bash
python3 code/main.py
```

Salida: un diagrama de Gantt de etapa por microbatch y el porcentaje de bubble frente a la predicción de la forma cerrada.

## Patrones de producción en el mundo real

Tres patrones hacen el paralelismo de pipeline lo bastante robusto para llevarlo a producción.

**El activation checkpointing se combina con el pipeline.** Con M microbatches en vuelo en GPipe, la memoria de activaciones es M veces la de un microbatch. El activation checkpointing recalcula el forward en el momento del backward, intercambiando cómputo por memoria; la combinación es lo que hace al pipeline manejable para secuencias largas.

**El balance de etapas se mide, no se asume.** Los equipos de producción ejecutan una pasada de profiling que mide el cómputo real por capa (FLOPs y tiempo de reloj) en el hardware objetivo, y luego particionan según esa medición. El flag `--num-layers-per-stage` de Megatron-LM acepta una lista para permitir números de capas desiguales cuando las etapas tienen un costo por capa distinto.

**La planificación de send-recv debe evitar el deadlock.** Un pipeline en el que toda etapa hace send antes de receive sufre un deadlock en el cable. La corrección estándar es intercalar: las etapas de rango par hacen send primero y después recv, las etapas de rango impar hacen recv primero y después send. La lección planifica los rangos explícitamente para que el patrón sea visible.

## Úsalo

Patrones de producción:

- **Megatron-LM.** La referencia para el paralelismo de pipeline a gran escala. Usa 1F1B y soporta tensor + pipeline + paralelismo de datos combinados.
- **DeepSpeed Pipeline.** Se integra con ZeRO; ZeRO-1 + pipeline es una combinación común para los modelos abiertos más grandes.
- **PyTorch Pipe.** El wrapper de pipeline nativo de PyTorch, construido sobre `torch.distributed.pipeline.sync.Pipe`.

## Envíalo a producción

La lección 80 guarda los shards de parámetros por etapa en el checkpoint fragmentado. La lección 81 combina DDP + ZeRO + pipeline en la demo de extremo a extremo (en espíritu; la demo mantiene el pipeline simulado en tiempo de ejecución).

## Ejercicios

1. Implementa 1F1B y verifica que la fracción de bubble coincide con GPipe pero la memoria de activaciones queda acotada.
2. Haz profiling del tiempo real por etapa en un modelo más profundo y reequilibra las etapas según el tiempo de reloj medido.
3. Añade acumulación de gradientes a través de los microbatches del pipeline y comprueba que el gradiente es igual al del forward de batch completo equivalente.
4. Empareja el pipeline con activation checkpointing y mide la caída de memoria frente al costo de cómputo.
5. Combina pipeline con DDP (cada rango del pipeline se replica en un grupo de paralelismo de datos) y razona sobre la planificación 2D.

## Términos clave

| Término | Lo que dice la gente | Lo que en realidad significa |
|------|----------------|------------------------|
| Pipeline | "Paralelismo de modelo a lo largo de la profundidad" | Una etapa por rango, las activaciones fluyen de etapa en etapa |
| Bubble | "Tiempo de inactividad del pipeline" | (N-1) pasos al inicio + al final donde algunas etapas no tienen trabajo |
| Microbatch | "Rebanada del batch" | Una unidad de forward/backward; el bubble se reduce a medida que M crece |
| GPipe | "Llenar, luego vaciar" | Los M forwards antes de cualquier backward; alta memoria de activaciones |
| 1F1B | "Planificación intercalada" | Un forward y un backward por etapa; memoria de activaciones acotada |

## Lecturas adicionales

- [Huang et al, GPipe: Efficient Training of Giant Neural Networks](https://arxiv.org/abs/1811.06965)
- [Narayanan et al, PipeDream: Generalized Pipeline Parallelism for DNN Training](https://arxiv.org/abs/1806.03377)
- [Documentación de paralelismo de pipeline de Megatron-LM](https://github.com/NVIDIA/Megatron-LM)
- Fase 19 Lección 76 - las primitivas de send/recv que usa la planificación
- Fase 19 Lección 78 - ZeRO es ortogonal al pipeline y a menudo se combina