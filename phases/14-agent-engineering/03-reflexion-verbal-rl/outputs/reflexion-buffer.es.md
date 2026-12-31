---
name: skill-reflexion-buffer
description: Mantén un búfer de memoria episódica de reflexiones para RL verbal, con TTL, deduplicación y alcance acotado.
---

Dada una clase de tarea (tipo repetitivo de ejecución de agente, por ejemplo «refactorizar una función», «cerrar un ticket de soporte»), mantén un buffer de memoria episódica de reflexiones. Cada reflexión registra un modo de fallo y la perspectiva correctiva en lenguaje natural. El buffer se antepone al siguiente intento de la misma clase de tarea.
