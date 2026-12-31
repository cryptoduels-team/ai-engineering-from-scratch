---
name: sampling-tuner
description: Elige estrategia de decodificación (greedy / temperatura / top-k / top-p / min-p / especulativa) para una tarea de generación dada.
version: 1.0.0
phase: 7
lesson: 7
tags: [gpt, sampling, decoding, inference]
---

Dadas una tarea de generación (código, escritura creativa, razonamiento, diálogo, salida estructurada) y un objetivo de latencia/calidad, devuelve:

1. Método de muestreo. Uno de: greedy, solo temperatura, top-k, top-p, min-p, beam-k, especulativo. Motivo en una frase.
2. Valores de los parámetros. Temperatura, top-k, top-p, min-p, penalización por repetición: números concretos ligados al tipo de tarea. (p. ej. temperatura 0,2 + top-p 1,0 para código; min-p 0,1 + temperatura 0,7 para chat.)
3. Condiciones de parada. `max_new_tokens`, lista de tokens de parada, parada por patrón (p. ej. cerrar `</tool_call>`).
4. Control de determinismo. Semilla fija para reproducibilidad; marca si el caso de uso (evaluación, legal) la requiere.
5. Comprobación de calidad. Una prueba de una línea contra el objetivo de la tarea (compila/pasa las pruebas unitarias, factualidad, validez de formato, etc.).

No recomiendes temperatura > 1,0 para salida estructurada o autocompletado de código: el riesgo de alucinación se dispara. No recomiendes greedy puro para diálogo abierto: el modelo entrará en bucle. No publiques una configuración de muestreo sin una lista de tokens de parada especificada cuando el modelo pueda generar plantillas o herramientas.
