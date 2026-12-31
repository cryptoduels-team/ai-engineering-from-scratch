# Sharding del estado del optimizador con ZeRO

> Adam guarda dos estimaciones de momentos por parámetro, ambas en float32. Un modelo de 7B parámetros arrastra 56 GB de estado del optimizador. ZeRO stage 1 divide eso entre N ranks; cada rank posee 1/N del optimizador. Tras el step local, los shards de parámetros actualizados se difunden de vuelta, cada rank reconstruye el modelo completo y comienza el siguiente step. La ganancia es una caída de memoria lineal en la mayor asignación individual del stack de entrenamiento.

**Tipo:** Construir
**Lenguajes:** Python
**Prerrequisitos:** Fase 19, Track C, lecciones 42-49
**Tiempo:** ~90 min

## Objetivos de aprendizaje

- Dividir el estado del optimizador (primer momento, segundo momento, copia maestra fp32) entre N ranks de modo que cada rank posea 1/N.
- Usar reduce_scatter para entregar a cada rank únicamente la suma de gradientes de su shard, y después allgather para difundir de vuelta los shards de parámetros actualizados.
- Calcular la tabla de ahorro de memoria para stage 1, stage 2 y stage 3 frente a DDP vanilla.
- Defender la elección entre stage 1, stage 2 y stage 3 según el tamaño del modelo y el presupuesto de ancho de banda.

## El problema

DDP vanilla replica todo: parámetros, gradientes y estado del optimizador están presentes por completo en cada rank. Para un modelo de 7B parámetros en fp16 eso significa 14 GB de parámetros, 14 GB de gradientes y 56 GB de estado del optimizador (los dos momentos float32 de Adam) por rank. El entrenamiento en precisión mixta añade encima una copia maestra float32 de los pesos de 28 GB. El estado del optimizador es el término más grande y el más fácil de dividir porque solo se toca durante el step, no durante el forward ni el backward.

ZeRO stage 1 divide el estado del optimizador. Cada rank guarda 1/N de los momentos de Adam. Tras el backward, en lugar de hacer allreduce del gradiente completo y hacer el step localmente, ZeRO hace reduce_scatter para que cada rank reciba solo el gradiente sumado de su shard. El rank aplica el step del optimizador a su shard de los parámetros maestros. Los shards de parámetros actualizados se difunden después vía allgather de vuelta, de modo que cada rank tenga el modelo completo para el siguiente forward. La memoria del optimizador se reduce en un factor N. El tráfico en el cable por step es el mismo que en DDP: un reduce_scatter más un allgather equivale a un allreduce en ancho de banda. Gana la memoria y el rendimiento se mantiene.

## El concepto

```mermaid
flowchart TD
  A[propagación hacia delante y retropropagación del modelo completo] --> B[gradientes completos en cada proceso]
  B --> C[reduce_scatter de gradientes]
  C --> D[el proceso r recibe el fragmento r del gradiente sumado]
  D --> E[paso de Adam sobre el fragmento r usando estado local del optimizador]
  E --> F[fragmento de parámetro r actualizado]
  F --> G[allgather de fragmentos de parámetros]
  G --> H[la siguiente pasada hacia delante vuelve a usar el modelo completo]
```

### Stages de ZeRO

| Stage | Qué se divide | Memoria por rank | Comunicación por step |
|-------|----------------|------------------|---------------|
| DDP | nada | params + grads + optim | 1x allreduce |
| ZeRO-1 | estado del optimizador | params + grads + optim/N | 1x reduce_scatter + 1x allgather |
| ZeRO-2 | optim + grads | params + grads/N + optim/N | 1x reduce_scatter + 1x allgather |
| ZeRO-3 | optim + grads + params | params/N + grads/N + optim/N | 1x allgather por capa + 1x reduce_scatter por capa |

Stage 1 es la ganancia más barata porque el estado del optimizador domina el presupuesto. Stage 2 necesita lógica de acumulación de gradientes por shard, pero el ancho de banda es el mismo. Stage 3 (FSDP) paga comunicación por capa en cada forward y backward, a cambio de la caída de memoria por shard de parámetros. La lección implementa stage 1 por completo.

### El cálculo de memoria, con números reales

Para un modelo con P parámetros entrenado con Adam en precisión mixta:

| Término | Vanilla | ZeRO-1 | Por qué |
|------|---------|--------|-----|
| Parámetros fp16 | 2P bytes | 2P bytes | necesarios para el forward |
| Gradientes fp16 | 2P bytes | 2P bytes | necesarios para el backward |
| Copia maestra fp32 | 4P bytes | 4P/N bytes | solo lo usa el optimizador |
| Primer momento fp32 | 4P bytes | 4P/N bytes | solo lo usa el optimizador |
| Segundo momento fp32 | 4P bytes | 4P/N bytes | solo lo usa el optimizador |
| Total | 16P bytes | 4P + 12P/N bytes |   |

Con N=8: vanilla 16P, ZeRO-1 5.5P, una caída del 65%. Con N=64: vanilla 16P, ZeRO-1 4.19P, una caída del 74%.

### Por qué reduce_scatter supera a allreduce-then-shard

El allreduce entrega a cada rank el gradiente sumado completo. Si solo necesitas el shard r, el (N-1)/N del gradiente que se redujo se desperdicia en el rank r. Reduce_scatter entrega exactamente el shard que posee cada rank; los bytes por rank son los mismos que en el allreduce (ya que allreduce es reduce_scatter + allgather), pero la segunda mitad se sustituye después por el allgather de los shards de parámetros. El neto por el cable es idéntico al de DDP; la memoria queda dividida.

```figure
cd-zero-shard
```

## Constrúyelo

`code/main.py` implementa:

- `flatten_params(module)` y `unflatten_into(module, flat)`, que empaquetan los parámetros de un modelo en un único tensor contiguo y los desempaquetan de vuelta. El layout plano es lo que convierte el sharding por rank en un simple slice.
- `ZeroOptimizer(model, world_size, rank, lr)`, que posee el shard del rank de la copia maestra y de los momentos de Adam.
- `step()`, que ejecuta reduce_scatter sobre el gradiente plano, aplica Adam al shard del rank y hace allgather de los parámetros actualizados de vuelta.
- Una demo que entrena un MLP de 3 capas durante 20 steps e imprime el presupuesto de memoria por step junto a un baseline de DDP vanilla.

Ejecútalo:

```bash
python3 code/main.py
```

Salida: la pérdida por step y la tabla de memoria que muestra que ZeRO-1 guarda 1/N del estado del optimizador en cada rank frente a la copia completa de DDP.

## Patrones de producción en el mundo real

Tres patrones endurecen ZeRO lo suficiente para llevarlo a producción.

**El checkpointing por shards importa.** El estado del optimizador de ZeRO-1 está repartido entre ranks; el checkpoint tiene que registrar qué rank posee qué. La lección 80 construye el manifiesto de checkpoints por shards que reanuda una ejecución de ZeRO en el mismo world size. Sin él, el estado guardado no se puede leer al reiniciar.

**La precisión mixta es el punto.** ZeRO es una técnica de precisión mixta; la copia maestra fp32 es lo que se divide. Ejecutar ZeRO sin precisión mixta paga el impuesto de memoria del maestro fp32 sin la ganancia correspondiente en el forward fp16. Las ejecuciones de producción siempre combinan ZeRO con autocast o pesos en bf16.

**Stage 1 es una ganancia casi gratuita.** La comunicación es idéntica a la de DDP en ancho de banda. El ahorro de memoria es lineal en N. El único coste es el bookkeeping del shard del optimizador. Los stacks de producción usan stage 1 por defecto salvo que la memoria de gradientes o de parámetros también sea un problema. Stage 2 divide los gradientes sin ancho de banda adicional; solo stage 3 divide los propios parámetros, y cambia comunicación por capa por esa memoria.

## Úsalo

Patrones de producción:

- **DeepSpeed ZeRO.** La implementación de referencia. `deepspeed_config.json` selecciona stage 1/2/3 y los tamaños de partición.
- **PyTorch FSDP.** El equivalente nativo de PyTorch. `ShardingStrategy.SHARD_GRAD_OP` es ZeRO-2; `FULL_SHARD` es ZeRO-3.
- **HuggingFace Accelerate.** Envuelve tanto DeepSpeed como FSDP bajo una config uniforme.

## A producción

La lección 79 (pipeline parallel) es el eje de sharding ortogonal: en lugar de dividir el estado del optimizador del mismo modelo, el pipeline divide las capas entre ranks. La lección 81 compone DDP + ZeRO sobre la demo de extremo a extremo.

## Ejercicios

1. Extiende a ZeRO-2 dividiendo los gradientes: cada rank solo guarda el gradiente de su shard, lo cual se logra poniendo a cero la porción fuera del shard tras el backward.
2. Añade un profiler de memoria que imprima el uso real de bytes fp32 en el rank 0 frente a lo que predice la fórmula.
3. Mide el tiempo wall-clock por step de DDP vanilla frente a ZeRO-1 y descompónlo en forward, backward y comunicación.
4. Implementa el gradient clipping bajo ZeRO-1: la norma L2 debe computarse sobre todos los shards mediante allreduce de la norma local al cuadrado.
5. Implementa un "ZeRO naive" con allreduce en lugar de reduce_scatter y mide la diferencia de tiempo en el cable. Defiende la elección de reduce_scatter con números.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|----------------|------------------------|
| ZeRO-1 | "Divide el optimizador" | Cada rank guarda 1/N del maestro fp32 + los momentos de Adam |
| ZeRO-2 | "Divide también los gradientes" | Cada rank también descarta los gradientes fuera de su shard tras el reduce_scatter |
| ZeRO-3 | "Divide los params" | Cada rank guarda 1/N de los params fp16; allgather por capa en el forward |
| Copia maestra | "pesos fp32" | La copia de parámetros en alta precisión que el optimizador actualiza |
| Reduce_scatter | "Parte la suma" | Entrega a cada rank solo el gradiente sumado de su shard |

## Lecturas adicionales

- [Rajbhandari et al, ZeRO: Memory Optimizations Toward Training Trillion Parameter Models](https://arxiv.org/abs/1910.02054)
- [Documentación de DeepSpeed ZeRO](https://www.deepspeed.ai/tutorials/zero/)
- [Documentación de PyTorch FSDP](https://pytorch.org/docs/stable/fsdp.html)
- Fase 19, lección 76 - el reduce_scatter y el allgather sobre los que se apoya esta lección
- Fase 19, lección 80 - el checkpointing por shards que el estado de ZeRO debe usar