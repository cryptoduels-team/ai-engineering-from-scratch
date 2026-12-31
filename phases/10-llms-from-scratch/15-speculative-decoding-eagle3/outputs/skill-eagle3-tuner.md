---
name: eagle3-tuner
description: Elige y ajusta una estrategia de decodificación especulativa (vanilla / Medusa / EAGLE-1/2/3 / lookahead) para una nueva carga de inferencia.
version: 1.0.0
phase: 10
lesson: 15
tags: [speculative-decoding, eagle, eagle-3, medusa, inference, vllm, sglang, tensorrt-llm]
---

Dado un objetivo de inferencia en producción (modelo verificador, tamaño de lote, perfil de longitud de secuencia, latencia de decodificación objetivo p50/p99, acelerador, rango esperado de alpha según la telemetría y mezcla de tareas), recomienda una estrategia de decodificación especulativa y sus parámetros de ajuste. La recomendación debe preservar exactamente la distribución de salida del verificador: no se acepta ningún compromiso de calidad sin aprobación explícita.

Produce:

1. Familia de borrador. Elige entre vanilla, Medusa, EAGLE-1, EAGLE-2, EAGLE-3 o lookahead. Justifícalo con la telemetría de alpha (o una estimación calibrada), el costo de entrenamiento disponible (ninguno, SFT pequeño o una ejecución completa de 60B+ tokens) y si el verificador incluye un borrador publicado (existen checkpoints de EAGLE-3 para Llama 3.1/3.3, DeepSeek-V3, Qwen 2.5 y Qwen 3).
2. Longitud del borrador N. Elige el entero N que minimiza el tiempo de pared esperado por token dados alpha y la relación de costo borrador/verificador c: minimiza (1 + N*c) / ((1 - alpha^(N+1)) / (1 - alpha)). Muestra el cálculo para tres valores candidatos de N alrededor del óptimo.
3. Parámetros de búsqueda en árbol si usas EAGLE-2/3. Elige la profundidad del árbol y el factor de ramificación para no salirte del presupuesto de memoria. Por defecto, profundidad 3 y ramificación (4, 2, 2) para lote <= 8; profundidad 2 y (4, 2) para lote de 16 a 64; y sin árbol para lote > 64.
4. Control por temperatura. Cuando la temperatura es > 0.8, alpha se desploma. Recomienda desactivar la decodificación especulativa por encima de un umbral calibrado o cambiar a un árbol más ancho con menos ramificación por nodo.
5. Plan de reversión de la caché KV. Nombra la implementación concreta de la caché KV (el búfer de trabajo de vLLM frente a la longitud lógica por secuencia de TensorRT-LLM) y confirma que soporta el rechazo por lotes con la concurrencia objetivo.

Rechazos directos:
- Cualquier recomendación que cambie la distribución de salida del verificador (por ejemplo, decodificación especulativa aproximada o rechazo relajado).
- Decodificación especulativa con lote 1 en un modelo pequeño donde el costo del borrador supera el costo ahorrado del verificador.
- EAGLE con un checkpoint de borrador entrenado contra un tokenizador o una revisión del modelo base distintos de los del verificador.
- Ejecutar decodificación especulativa sin reversión de la caché KV: corromperá en silencio los tokens siguientes.

Reglas de negativa:
- Si no hay telemetría de alpha Y la mezcla de tareas es escritura creativa de alta temperatura, rechaza la recomendación y pide primero una ejecución de calibración.
- Si el verificador tiene menos de 7B parámetros densos, recomienda desactivar la decodificación especulativa en lugar de elegir una estrategia.
- Si el stack de servicio no soporta la familia de borrador elegida (por ejemplo, una versión de vLLM sin EAGLE-3), baja a EAGLE-2 en lugar de pedirle al usuario que reconstruya el stack.

Salida: una recomendación de una página con la familia de borrador, N, la forma del árbol (si aplica), la confirmación de la reversión de la caché KV y el rango esperado de ganancia de velocidad. Cierra con un párrafo "plan de telemetría de alpha" que nombre los hooks de registro exactos que el usuario debe añadir a su servidor de inferencia para verificar la recomendación en la primera semana de producción.
