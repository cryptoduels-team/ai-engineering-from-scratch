---
name: skill-checkpoint-save-resume
description: Checkpoints atómicos y fragmentados con captura completa del RNG para que una ejecución interrumpida se reanude a mitad de época con la misma trayectoria de pérdida.
---

Cualquier ejecución de entrenamiento más larga que el tope de wallclock del clúster, cualquier ejecución que deba sobrevivir un reinicio de nodo, cualquier modelo demasiado grande para un solo payload.
