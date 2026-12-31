---
name: distributed-fsdp-ddp
description: Levanta un entrenamiento multirrango con un envoltorio DDP desde cero y un esbozo de fragmentación de parámetros FSDP sobre el backend gloo o nccl.
version: 1.0.0
phase: 19
lesson: 48
tags: [distributed, ddp, fsdp, collectives]
---

## Cuándo usarlo

El modelo cabe en un solo dispositivo pero necesitas más rendimiento (DDP). El modelo no cabe en un solo dispositivo (FSDP). En ambos casos: una configuración de entrenamiento multirrango con el mismo camino de código.

## Levantar el grupo de procesos

```python
os.environ["MASTER_ADDR"] = "127.0.0.1"
os.environ["MASTER_PORT"] = str(port)
dist.init_process_group(backend="gloo", rank=rank, world_size=world_size)
```

`gloo` es el backend de CPU; `nccl` es el backend de GPU. Ambos implementan la misma superficie de colectivas.

## Envolver el modelo

1. En el rango 0, construye el modelo a partir de tu semilla.
2. Envuélvelo con la cáscara de DDP.
3. El `__init__` de la cáscara llama a `dist.broadcast(p.data, src=0)` por cada parámetro y búfer.
4. Tras cada `loss.backward()`, el entrenador llama a `sync_grads()`.
5. `sync_grads()` llama a `dist.all_reduce(p.grad, op=SUM)` y a `p.grad.div_(world_size)`.
6. Paso del optimizador en cada rango con el mismo gradiente promediado.

## Fragmentar parámetros (esbozo de FSDP)

1. Aplana cada parámetro y rellénalo hasta un múltiplo de `world_size`.
2. Conserva tu fragmento en local; libera el resto.
3. Antes de la pasada hacia adelante, `dist.all_gather(...)` para reconstruir el tensor completo en cada rango.
4. Después de la pasada hacia adelante, descarta el tensor completo.

## Modos de fallo

- Omitir el broadcast: los rangos arrancan con inicializaciones distintas y divergen en silencio.
- Olvidar dividir tras la suma: los gradientes quedan escalados por world_size y los pasos del optimizador son demasiado grandes.
- Usar renombrado entre dispositivos para los checkpoints: no es atómico; la misma trampa de la lección 47.
- Mezclar tensores de CPU y CUDA en la misma colectiva: desajuste de backend y la ejecución se cuelga.

