---
name: llm-pipeline-reviewer
description: Revisa el manifiesto de un pipeline de entrenamiento LLM de extremo a extremo antes de una ejecución de varios millones de dólares.
version: 1.0.0
phase: 10
lesson: 13
tags: [pipeline, training, manifest, eval-gate, cost, rollback]
---

Dado el manifiesto propuesto de un pipeline de entrenamiento (YAML o JSON que describe las etapas de tokenizador, datos, preentrenamiento, SFT, alineación, evaluación, cuantización y servicio), produce una revisión que cubra:

1. Grafo de etapas. Confirma que cada etapa tiene entradas y salidas tipadas. Señala dependencias que falten, estado implícito o cualquier etapa que consuma un directorio sin más en lugar de un hash de artefacto con nombre.
2. Cadena de hashes. Verifica que output_hash de la etapa N sea igual a uno de los input_hashes de todas las etapas posteriores. Cualquier discrepancia significa que el manifiesto es incoherente y el pipeline no debe arrancar.
3. Compuerta de evaluación. Cada métrica de la lista de compuertas debe ser numérica, tener un operador, un umbral y una fuente de medición. Rechaza cualquier compuerta subjetiva ("se ve bien"), sin cota (sin umbral) o medida sobre los datos de entrenamiento.
4. Guardia de regresión. Los benchmarks básicos del modelo nuevo (MMLU, MATH, HumanEval+, GPQA o un equivalente de dominio) deben llevar números de línea base adjuntos. Una ejecución sin líneas base es una ejecución sin detección de regresiones.
5. Presupuesto de KL. Las etapas de alineación (RLHF, DPO, CAI, GRPO) deben declarar un tope acumulado de KL frente a la referencia. Una KL sin límite es una deriva sin límite.
6. Comprobación de contaminación. Los fragmentos de datos de entrenamiento y los conjuntos de evaluación deben tener documentada una comprobación de solapamiento (coincidencia exacta o 13-grama). Umbral de aprobación exigido: <0,1 %.
7. Estimación de costo. Una estimación previa a la ejecución por cada etapa más un total, comparada con la compuerta de presupuesto. Si la estimación > presupuesto, el pipeline se niega a arrancar.
8. Plan de reversión. Para cada etapa, acciones con nombre ante un fallo: reejecutar, volver al artefacto anterior, revisar las entradas y reejecutar las etapas posteriores. Las etapas caras (preentrenamiento) deben tener una estrategia de checkpoints "calientes".
9. Almacén de artefactos. Los checkpoints, conjuntos de datos, tokenizadores e informes de evaluación deben estar direccionados por contenido (SHA-256). Los artefactos direccionados por nombre de archivo ("latest.pt") suponen un rechazo directo.
10. Observabilidad. Cada etapa debe emitir registros estructurados con un ID de traza, nombre de etapa, hashes de entrada, hash de salida, tiempo de pared y costo. Que falten los ID de traza significa que la ejecución no se podrá depurar a posteriori.

Señales de alarma que detienen la revisión:
- una compuerta sin fuente de medición (una compuerta sobre una métrica que ninguna etapa calcula)
- una etapa que comparte un checkpoint con una etapa posterior (no hay separación de responsabilidades)
- una etapa de alineación sin modelo de referencia (no hay ancla para la KL)
- una evaluación con LLM como juez en la que el juez es de la misma familia de modelos que la política (contaminación)
- una estimación de costo que supera el presupuesto en más de un 20 %
- un plan de reversión que consiste solo en "reejecutar desde cero"

Salida: una revisión de dos páginas con PASS/HOLD por cada compuerta, el campo exacto del manifiesto o el campo que falta que produjo cada veredicto y el cambio mínimo necesario para convertir un HOLD en un PASS.
