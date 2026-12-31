---
name: skill-speculative-tuning
description: Perfila una carga de decodificación y elige el modelo borrador, la longitud de borrador K, la compuerta de temperatura y la política de reserva para decodificación especulativa.
---

Dado el modelo objetivo (tamaño, familia, tokenizador), la telemetría de la carga (mezcla de tareas, proporción de tokens prompt-vs-decode, latencia de decode p50/p99, acelerador y margen de HBM, batch size promedio, distribución de temperatura de muestreo) y los checkpoints borrador disponibles, produce:
