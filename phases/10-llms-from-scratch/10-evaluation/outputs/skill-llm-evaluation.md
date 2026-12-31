---
name: skill-llm-evaluation
description: Marco de decisión para elegir la estrategia de evaluación de LLM adecuada según el tipo de tarea, el presupuesto y los requisitos
version: 1.0.0
phase: 10
lesson: 10
tags: [evaluation, evals, benchmarks, llm-as-judge, elo, metrics]
---

# Estrategia de evaluación de LLM

Al evaluar un sistema LLM, aplica este marco de decisión para elegir el enfoque adecuado.

## Cuándo usar cada tipo de evaluación

**Benchmarks (MMLU, HumanEval, SWE-bench):** estás haciendo la selección inicial del modelo. Necesitas reducir de 10 modelos candidatos a 3. Los benchmarks dan una clasificación aproximada a costo cero. No los uses como evaluación final.

**Evaluaciones propias:** estás construyendo para producción. Tienes una tarea concreta con modos de fallo concretos. Las evaluaciones propias son la única evaluación que predice el rendimiento real. Mínimo 50 casos de prueba para un prototipo, 200 o más para producción.

**LLM como juez:** tu tarea es abierta (resumen, escritura, conversación). La coincidencia exacta y las métricas de solapamiento de tokens son demasiado rígidas. El juez LLM cuesta ~$0.01 por veredicto y coincide con los humanos alrededor del 80 % de las veces. Usa siempre una rúbrica, no un prompt vago.

**Evaluaciones humanas:** el riesgo es alto y las métricas automáticas no coinciden. La evaluación humana es la verdad de referencia, pero cuesta $0.10-$2.00 por veredicto. Resérvala para casos ambiguos y para la calibración periódica de las métricas automáticas.

**ELO de comparaciones por pares:** estás comparando varios modelos en la misma tarea. Las comparaciones por pares son más fiables que la puntuación absoluta, porque los humanos (y los jueces LLM) juzgan mejor en términos relativos.

## Selección de la función de puntuación

- **Coincidencia exacta**: clasificación, extracción de entidades, salidas estructuradas con respuestas conocidas
- **F1 de tokens**: tareas de extracción donde importa el crédito parcial
- **ROUGE-L**: resumen, traducción
- **BLEU**: traducción automática
- **LLM como juez**: generación abierta, calidad conversacional, utilidad
- **Basada en ejecución**: generación de código (ejecuta el código, comprueba si pasan las pruebas)
- **Cumplimiento de esquema**: salidas estructuradas (¿coincide el JSON con el esquema?)

## Señales de alarma en el diseño de la evaluación

- Conjunto de evaluación con menos de 50 casos: los resultados no tienen significado estadístico
- Sin casos límite: mides el rendimiento del camino feliz, que siempre es mayor que el del mundo real
- Una sola métrica: distintas métricas cuentan historias distintas; usa al menos dos
- Sin versionado: no puedes seguir la mejora sin conjuntos de evaluación versionados
- Contaminación del conjunto de evaluación: nunca incluyas ejemplos de evaluación en los datos de ajuste fino ni en los prompts de few-shot
- Probar un solo modelo: necesitas una línea base (aunque sea una heurística sencilla) para comparar

## Lista de comprobación del pipeline de evaluación

1. Define la tarea con precisión (no "responder preguntas", sino "clasificar tickets de soporte en 5 categorías")
2. Crea casos de prueba para el camino feliz, los casos límite y las regresiones conocidas
3. Selecciona 2-3 funciones de puntuación adecuadas para el tipo de tarea
4. Fija umbrales de aprobado/reprobado según los requisitos de producción
5. Automatiza la ejecución: un comando ejecuta el conjunto completo
6. Versiona todo: casos de prueba, funciones de puntuación, prompts y versiones del modelo
7. Ejecuta en cada cambio: actualizaciones de prompt, cambios de modelo, despliegues de código
8. Sigue las tendencias: una puntuación aislada es ruido, una línea de tendencia es señal
9. Calibra contra el juicio humano cada trimestre
10. Añade casos de regresión cada vez que se descubra un fallo en producción
