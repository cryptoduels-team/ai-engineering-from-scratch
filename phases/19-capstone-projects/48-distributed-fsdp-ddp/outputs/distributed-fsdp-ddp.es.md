---
name: skill-distributed-fsdp-ddp
description: Levanta un entrenamiento multirrango con un envoltorio DDP desde cero y un esbozo de fragmentación de parámetros FSDP sobre el backend gloo o nccl.
---

El modelo cabe en un dispositivo pero necesitas más throughput (DDP). El modelo no cabe en un dispositivo (FSDP). En ambos casos: una configuración de entrenamiento multi-rango con la misma ruta de código.
