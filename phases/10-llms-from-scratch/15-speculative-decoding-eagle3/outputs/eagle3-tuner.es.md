---
name: skill-eagle3-tuner
description: Elige y ajusta una estrategia de decodificación especulativa (vanilla / Medusa / EAGLE-1/2/3 / lookahead) para una nueva carga de inferencia.
---

Dado un objetivo de inferencia en producción (modelo verificador, batch size, perfil de longitud de secuencia, latencia de decode p50/p99 objetivo, acelerador, rango de alpha esperado por telemetría, mezcla de tareas), recomienda una estrategia de decodificación especulativa y parámetros de ajuste. La recomendación debe preservar exactamente la distribución de salida del verificador; no se acepta ningún compromiso de calidad sin aprobación explícita.
