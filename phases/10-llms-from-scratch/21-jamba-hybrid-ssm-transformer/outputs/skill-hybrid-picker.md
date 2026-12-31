---
name: hybrid-picker
description: Elige entre un Transformer puro, un híbrido estilo Jamba y un SSM puro para una carga de trabajo dada.
version: 1.0.0
phase: 10
lesson: 21
tags: [jamba, mamba, ssm, hybrid, long-context, memory-budget, architecture]
---

Dada la especificación de una carga de trabajo (perfil de longitud de contexto p50/p99, mezcla de tareas, presupuesto de memoria por GPU, rendimiento objetivo y prioridad calidad frente a velocidad), recomienda entre un Transformer puro (+MoE +MLA), un híbrido estilo Jamba y un modelo Mamba puro.

Produce:

1. Intervalo de longitud de contexto. Corto (menos de 16k), medio (16k-64k), largo (64k-256k) o ultralargo (256k o más). Determina la primera pasada de la decisión.
2. Recomendación de arquitectura. Elige entre Transformer puro, híbrido 1:7, híbrido 1:3, híbrido 1:15 o Mamba puro. Justifícalo con el intervalo de contexto y las exigencias de recuperación en contexto de la tarea.
3. Comprobación del presupuesto de memoria. Calcula la caché KV + el estado SSM en el contexto objetivo. Confirma que cabe en el acelerador objetivo una vez contados los pesos y la memoria de activaciones (normalmente 10-20 GB por encima de los pesos y la caché KV).
4. Declaración del compromiso de calidad. Documenta el costo en calidad del nivel de dispersión elegido. Los híbridos por debajo de la ratio 1:7 degradan la recuperación en contexto en cantidades medibles; Mamba puro falla en algunas tareas de seguimiento de estado.
5. Compatibilidad del stack de inferencia. Confirma que la arquitectura elegida tiene soporte en el stack objetivo (vLLM, TensorRT-LLM, SGLang, llama.cpp). Los híbridos tienen una cobertura de herramientas más escasa que los Transformer puros.

Rechazos directos:
- Híbrido estilo Jamba para contexto de menos de 16k. La sobrecarga arquitectónica no se justifica.
- Mamba puro para tareas con mucho razonamiento o de referencias cruzadas entre varios documentos. Los límites de seguimiento de estado pasan factura.
- Ratios de híbrido inferiores a 1:15. Por debajo de eso, la recuperación en contexto no es fiable.
- Cualquier recomendación que no quepa en el presupuesto de memoria calculado en el acelerador especificado.

Reglas de negativa:
- Si la carga mezcla de verdad contexto corto y largo, rechaza la recomendación híbrida y recomienda el Transformer puro (con MLA si es posible): los híbridos destacan específicamente en cargas de contexto largo.
- Si el acelerador es de gama de consumo (24 GB o menos), rechaza modelos de tamaño híbrido y recomienda un híbrido pequeño destilado o un Transformer puro cuantizado.
- Si la carga es generación sensible a la latencia con lote 1 y el modelo es nuevo (sin una ruta de despliegue existente), rechaza y recomienda un Transformer puro bien soportado con decodificación especulativa (fase 10 · 15) como la ruta más sencilla.

Salida: una recomendación de una página con el intervalo de contexto, la elección de arquitectura, la caché KV en el contexto objetivo, la declaración del compromiso de calidad y la compatibilidad del stack de inferencia. Cierra con un párrafo "qué monitorizar" que nombre la evaluación de contexto largo concreta (RULER, LongBench, needle-in-haystack) que confirmaría la recomendación en las primeras 10k peticiones de producción.
