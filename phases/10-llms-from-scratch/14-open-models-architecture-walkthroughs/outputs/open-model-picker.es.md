---
name: skill-open-model-picker
description: Elige una familia de LLM abierto, la cuantización y el stack de inferencia para un objetivo de despliegue dado.
---

Dado un destino de despliegue (tipo de GPU, VRAM por GPU, número de GPU, longitud de contexto objetivo, latencia p50/p99 objetivo, solicitudes concurrentes máximas) y un perfil de tarea (chat, código, razonamiento, recuperación de contexto largo, uso de herramientas), recomienda un modelo abierto más un stack de serving con razonamiento explícito sobre cada uno de los seis controles arquitectónicos de la Lección 14.
