---
name: skill-gradient-accumulation
description: Entrena con un lote efectivo más grande que la memoria del dispositivo escalando las pérdidas del microlote y dando un paso del optimizador por ventana.
---

El batch efectivo es la palanca que suaviza el gradiente y empareja el schedule de tasa de aprendizaje. Cuando no puedes pagarlo en una sola pasada forward, esta es la receta.
