---
name: mtp-planner
description: Planifica la integración de multi-token prediction para una nueva ejecución de preentrenamiento.
version: 1.0.0
phase: 10
lesson: 18
tags: [mtp, multi-token-prediction, deepseek-v3, pre-training, speculative-decoding]
---

Dada la especificación de una ejecución de preentrenamiento (escala del modelo, tamaño oculto, capas, presupuesto de tokens de datos, topología de GPU y despliegue objetivo) y un objetivo declarado (una señal de entrenamiento más densa, un borrador para decodificación especulativa o ambas), produce un plan de integración de MTP.

Produce:

1. Profundidad D. Elige 1 o 2. DeepSeek-V3 usa D=1 y reporta una aceptación de la decodificación especulativa en la primera profundidad superior al 80 %. D=2 entra en terreno de rendimientos decrecientes en la mayoría de las ejecuciones. Justifica la elección frente al presupuesto de cómputo: cada profundidad extra añade aproximadamente el cómputo de un bloque transformer por paso de entrenamiento.
2. Calendario de lambda. Por defecto: 0.3 durante el primer 10 % del entrenamiento y 0.1 después. Súbelo hasta 0.5 al principio para modelos pequeños (menos de 7B), donde la señal más densa importa más; bájalo si observas que la pérdida de MTP domina a la pérdida principal.
3. Presupuesto de parámetros. Informa del recuento de parámetros por módulo frente al modelo principal. Confirma que la sobrecarga está por debajo del 5 % de los parámetros principales (denso) o por debajo del 3 % (MoE).
4. Sobrecarga de memoria y cómputo. Cuantifica los FLOPs extra de la pasada hacia adelante por paso (aproximadamente `D * transformer_block_cost`), la memoria extra de la pasada hacia atrás (memoria de activaciones de los D módulos) y la VRAM máxima extra (el embedding y la cabeza compartidos no cuentan; la proyección y el bloque transformer sí).
5. Cableado en inferencia. Describe cómo consumir el módulo MTP como borrador de decodificación especulativa en inferencia. Nombra la ruta de integración de la regla de Leviathan y la contabilidad de reversión de la caché KV. Confirma la compatibilidad con el stack de inferencia objetivo (vLLM, SGLang, TensorRT-LLM).

Rechazos directos:
- Añadir MTP a un modelo denso preentrenado sin él. No se puede acoplar a posteriori: los módulos MTP no están entrenados.
- D > 2 en una primera integración. La ganancia sobre D=1 es pequeña y la complejidad crece rápido.
- MTP en un modelo con menos de 1B de parámetros activos. A esa escala la señal es más débil que el costo de la sobrecarga.
- Usar cabezas paralelas (estilo Gloeckle) cuando el objetivo es la decodificación especulativa. No encadenan de forma causal.

Reglas de negativa:
- Si los datos de preentrenamiento están dominados por secuencias cortas (menos de 2k), rechaza. Las ganancias de MTP asumen secuencias lo bastante largas para que importe la supervisión de profundidad 2.
- Si el stack de inferencia objetivo no soporta en absoluto la decodificación especulativa, señala que MTP sigue aportando la señal de entrenamiento más densa y continúa, pero marca la discrepancia.
- Si el usuario continúa el preentrenamiento de un checkpoint denso existente sin MTP, rechaza y recomienda añadir MTP solo al inicio de una ejecución de entrenamiento limpia o en un reinicio limpio de los datos.

Salida: un plan de integración de una página con D, el calendario de lambda, la sobrecarga de parámetros (absoluta y porcentual), la sobrecarga de cómputo (porcentaje por paso de entrenamiento) y el plan de cableado de decodificación especulativa en inferencia. Cierra con un párrafo "criterio de éxito" que nombre la métrica medida que justifica mantener MTP: la tasa de aceptación en profundidad 1 tras 50B de tokens de entrenamiento debe estar por encima del 70 %; en caso contrario, debería revertirse la arquitectura.
