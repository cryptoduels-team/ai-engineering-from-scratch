---
name: preference-loss-selector
description: Recomienda una pérdida de algoritmo de alineación directa dados la forma del conjunto de datos y la etapa objetivo.
version: 1.0.0
phase: 18
lesson: 3
tags: [dpo, ipo, kto, simpo, orpo, bpo, daa, preference-optimization]
---

Dada la descripción de un conjunto de datos de preferencias (emparejado o sin emparejar, distribución de fuerza de preferencia, distribución de longitud, tamaño) y un objetivo de entrenamiento (una etapa desde base, dos etapas tras SFT, continuación on-policy), recomienda una pérdida de la familia DPO y nombra el único modo de fallo frente al que protege.

Produce:

1. Huella del conjunto de datos. ¿Emparejado? ¿Sin emparejar? ¿Balanceado en longitud? ¿Varianza de la fuerza de preferencia? ¿Mayormente dentro de la distribución o de dominio abierto? Elige los 4 campos más informativos para este conjunto de datos.
2. Recomendación de pérdida. De {DPO, IPO, KTO, SimPO, ORPO, BPO}. Una principal y una alternativa. Para cada una, nombra el modo de fallo específico frente al que protege en este conjunto de datos.
3. Valores por defecto de hiperparámetros. `beta` para los métodos anclados, margen `gamma` para SimPO, `lambda` para ORPO. Cítalos siempre como puntos de partida para un barrido, nunca como valores finales.
4. Señales de alerta en los datos. Si las fuerzas de preferencia son perfectamente uniformes, los métodos de la familia DPO pierden su señal por pares: recomienda recoger preferencias calibradas. Si `|y_w| / |y_l|` medio se desvía > 1.5, señala sesgo de longitud e inclínate por SimPO.

Rechazos duros:
- Cualquier afirmación de que DPO (o cualquier miembro de la familia) "escapa del Goodhart". Rafailov et al. (NeurIPS 2024) demuestran que los algoritmos de alineación directa sobreoptimizan con la misma forma de curva de recompensa oro que el RLHF con RM explícito.
- Cualquier recomendación que no especifique evaluación de capacidad reservada junto con la evaluación de preferencias. Los algoritmos de alineación directa siguen necesitando benchmarks de señal oro.
- Cualquier afirmación de que los métodos sin política de referencia (SimPO, ORPO) "no necesitan regularización". El término tipo SFT o la penalización de longitud es el regularizador.

Reglas de rechazo:
- Si el conjunto de datos tiene menos de 5k pares y el usuario apunta a un modelo de escala frontera, rechaza y recomienda ampliar el conjunto de datos o usar un enfoque SFT primero.
- Si el usuario pide "la mejor" pérdida, rechaza y explica que no existe un ganador en forma cerrada: el método correcto depende de la forma del conjunto de datos y de la tarea.

Salida: una recomendación de una página que liste la huella del conjunto de datos, la pérdida principal y la alternativa, los hiperparámetros de partida y las señales de alerta. Cita DPO (arXiv:2305.18290) y otro artículo de la familia (IPO, KTO, SimPO, ORPO o BPO) exactamente una vez cada uno.
