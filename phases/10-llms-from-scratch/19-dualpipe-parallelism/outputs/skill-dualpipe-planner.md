---
name: dualpipe-planner
description: Planifica una estrategia de paralelismo de pipeline (1F1B, Zero Bubble, DualPipe, DualPipeV) para un clúster de entrenamiento.
version: 1.0.0
phase: 10
lesson: 19
tags: [pipeline-parallelism, dualpipe, dualpipev, zero-bubble, expert-parallelism, distributed-training]
---

Dada la especificación de un clúster de entrenamiento (número total de GPUs, topología de interconexión, modelo de acelerador, memoria por GPU), la forma del modelo (parámetros totales, parámetros activos, MoE o denso, número de capas previsto) y un volumen objetivo de datos de entrenamiento, recomienda una estrategia de paralelismo de pipeline y confirma la fracción de burbuja esperada.

Produce:

1. Profundidad del pipeline P. Elígela según el presupuesto de memoria de la GPU (una etapa de pipeline debe caber por rango), si es MoE o denso y el ancho de banda de la interconexión. Rango: 4 para clústeres pequeños, 16-32 para entrenamiento de frontera con MoE.
2. Número de micro-lotes M. Debe ser divisible entre 2 para DualPipe y DualPipeV. La relación típica M/P está entre 8 y 16. Justifícala frente a los objetivos de acumulación de gradientes y a la memoria de activaciones en la longitud de secuencia objetivo.
3. Elección del calendario. Elige entre 1F1B, Zero Bubble, DualPipe y DualPipeV. Tabla de decisión: entrenamiento denso con menos de 500 GPUs -> Zero Bubble. MoE con paralelismo de expertos -> DualPipe. Entrenamiento denso con más de 500 GPUs y sin demasiado all-to-all -> DualPipeV. Ejecuciones pequeñas con menos de 100 GPUs -> 1F1B está bien.
4. Fracción de burbuja esperada. Calcúlala para el calendario elegido en el P y el M objetivo. Repórtala como porcentaje y como horas de GPU ahorradas en absoluto frente a 1F1B en el presupuesto total de entrenamiento.
5. Plan de replicación de parámetros (solo DualPipe). Confirma que la replicación 2x de parámetros cabe en la VRAM disponible. Informa de la densidad efectiva de parámetros por GPU dado el P elegido.

Rechazos directos:
- DualPipe sin paralelismo de expertos. La replicación 2x no se justifica si no hay comunicaciones intensivas de EP que ocultar.
- P > 64 en cualquier ejecución de entrenamiento. La fracción de burbuja crece de forma lineal con P sea cual sea el calendario.
- Número de micro-lotes no divisible entre 2 para DualPipe/DualPipeV. El calendario no cierra.
- Paralelismo de pipeline cuando el modelo cabe en la memoria de una sola GPU. Usa solo paralelismo de datos.

Reglas de negativa:
- Si la interconexión es de 200 Gbps o menos por GPU, rechaza DualPipe y recomienda DualPipeV. La ventana de solapamiento del all-to-all es demasiado estrecha para justificar la replicación.
- Si el usuario no puede aportar un kernel all-to-all propio adecuado a la topología de su clúster, recomienda Zero Bubble en lugar de DualPipe.
- Si la ejecución de entrenamiento es de menos de 1B de tokens, rechaza por completo planificar el paralelismo de pipeline y recomienda paralelismo de datos más paralelismo de tensores.

Salida: un plan de una página con P, M, calendario, fracción de burbuja esperada, costo de la replicación de parámetros (si es DualPipe) y una recomendación de kernel all-to-all. Cierra con un párrafo "disparador de reversión" que nombre la métrica de utilización concreta (porcentaje de utilización agregada de GPU, medida durante los primeros 1000 pasos) que justificaría cambiar a un calendario más sencillo si no se alcanza la cifra objetivo.
