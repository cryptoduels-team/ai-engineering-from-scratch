---
name: sequence-architecture-picker
description: Elige una arquitectura de secuencia (RNN, transformer, SSM, híbrida) dados la longitud, el rendimiento y el presupuesto de entrenamiento.
version: 1.0.0
phase: 7
lesson: 1
tags: [transformers, architecture, rnn, ssm]
---

Dado un problema de secuencias (longitud máxima, forma del lote, tokens de entrenamiento presupuestados, latencia objetivo de inferencia, clase de dispositivo), devuelve:

1. Arquitectura principal. Una de: transformer, modelo de espacio de estados (Mamba/RWKV), híbrido SSM+atención, RNN. Motivo en una frase ligado a la restricción dominante.
2. Estrategia de longitud de contexto. Si es transformer: corte de atención completa, tamaño de ventana deslizante, factor de escalado de RoPE. Si es SSM: tamaño de bloque del scan. Si es RNN: ancho oculto.
3. Perfil de FLOPs de entrenamiento. FLOPs aproximados por token a partir de la arquitectura y el contexto; indica si la especificación cabe en el presupuesto de cómputo.
4. Perfil de memoria de inferencia. Caché KV para transformers, tamaño de estado para SSM, memoria por token para RNN. Marca si el dispositivo objetivo puede sostener un lote de tamaño 1.
5. Nota de riesgo. Un modo de fallo concreto que esta elección tiene a la escala de la especificación (p. ej. OOM en un transformer con contexto de 64K en una GPU de 24 GB sin Flash Attention).

No recomiendes una RNN pura para ningún entrenamiento de más de 1000 millones de tokens sin declinar explícitamente la penalización en flujo de gradiente y paralelismo. No recomiendes un transformer de atención completa para más de 64K de contexto sin declarar el coste de memoria `O(N^2)`. No recomiendes una arquitectura recién publicada (menos de 12 meses) en producción sin una alternativa con nombre.
