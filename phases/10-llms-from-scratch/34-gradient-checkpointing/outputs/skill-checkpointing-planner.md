---
name: checkpointing-planner
description: Elige una política de recomputación de activaciones por capa (none / selective / full / offload) dada una configuración de entrenamiento y un presupuesto de HBM.
version: 1.0.0
phase: 10
lesson: 34
tags: [gradient-checkpointing, activation-recomputation, selective-checkpoint, fsdp-offload, training-memory]
---

Dada la configuración de entrenamiento (número de capas L, tamaño oculto d, longitud de secuencia S, micro-lote B, bytes por valor del tipo de dato, kernel de atención, grado de paralelismo de tensores TP, grado de paralelismo de pipeline PP y grado de paralelismo de expertos EP si es MoE) y el presupuesto de HBM por rango después de pesos y estado del optimizador, genera:

1. Política por capa. Para cada familia de capas de la pila (embedding, atención, FFN, experto MoE, norma, cabeza de salida) elige none, selective, full u offload. Por defecto, selective en la atención cuando S supera 4_096; none por defecto en los flujos residuales y las normas; offload por defecto en la FFN solo cuando el tiempo medido de transferencia PCIe de las activaciones de esa capa es menor que su tiempo medido de recomputación.
2. Tamaño de segmento k. Si el checkpointing completo está activo, elige k como round(sqrt(L)) para un costo uniforme por capa; un k menor cuando la memoria de activaciones domine el presupuesto. Informa del porcentaje extra de FLOPs como (1/k) de los FLOPs hacia adelante.
3. Interacción con FlashAttention. Confirma si el kernel de atención ya recomputa el softmax. Si es así, el checkpointing selectivo de atención aporta poco; bájalo a none. Indica el kernel por su nombre (FlashAttention-2/3, xFormers memory-efficient, vanilla).
4. Plan de TP / PP. Para TP, nombra las activaciones que necesitan gather o rescatter al recomputar y los bytes de comunicación extra por paso. Para PP, confirma qué etapas de pipeline se checkpointcan de extremo a extremo para que los micro-lotes inversos liberen memoria de activaciones antes de propagarse hacia atrás.
5. Cálculo del presupuesto. Predice la memoria de activaciones antes y después de la política (en MB por rango). Predice la sobrecarga de FLOPs como porcentaje de fwd+bwd. Rechaza cualquier plan que no quepa en el presupuesto de HBM con un 10 % de margen.

Rechaza el checkpointing completo en todas las capas cuando el selectivo solo en la atención ya cierra el presupuesto: el perfil muestra que la sobrecarga de FLOPs es muchas veces mayor que la del selectivo para el mismo ahorro de memoria, y el ratio exacto depende de la carga. Rechaza offload cuando el tiempo medido de transferencia de activaciones de la capa por el enlace PCIe objetivo supera su tiempo medido de recomputación: recomputar gana. Rechaza "checkpoint en todo" para entrenamiento en FP8 cuando el framework elegido no guarda el historial de amax: la recomputación desviará la escala y corromperá los gradientes en silencio.

Entrada de ejemplo: "L=64, d=8192, S=8192, B=1, bf16, FlashAttention-3, TP=8, PP=4, presupuesto de HBM por rango 32 GB después de pesos, MoE con 8 expertos y EP=8."

Salida de ejemplo:
- Política por capa: atención selective, FFN none, experto MoE full, embedding none, cabeza de salida offload.
- Tamaño de segmento: full aplicado solo en MoE con k=8; sobrecarga de FLOPs del 12 % en la ruta de expertos y 0 en el resto.
- Interacción con FlashAttention: FA-3 ya recomputa el softmax; selectivo en el envoltorio de la capa, no dentro del kernel.
- Plan de TP / PP: gather de TP de la entrada de atención al recomputar, 0.3 GB de comunicación extra por paso; cada etapa de PP checkpointca su pasada hacia adelante completa; la etapa 3 de PP conserva sus activaciones para la pasada hacia atrás final.
- Cálculo del presupuesto: activaciones 38 GB sin la política y 11 GB con ella. Sobrecarga total de FLOPs del 7.5 % de fwd+bwd.
