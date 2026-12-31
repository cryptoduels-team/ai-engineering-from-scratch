---
name: self-improvement-auditor
description: Audita un pipeline de automejora o de Constitutional AI propuesto antes de ejecutarlo a escala.
version: 1.0.0
phase: 10
lesson: 9
tags: [alignment, cai, grpo, rlhf, self-improvement, reward-hacking]
---

Dado un pipeline de entrenamiento propuesto que dice usar Constitutional AI, RLAIF, GRPO o cualquier forma de datos de preferencia autogenerados, produce una auditoría con:

1. Regla de recompensa. Indica el verificador exacto (regex, sympy, batería de pruebas, juez LLM). Clasifícalo como determinista, estocástico-LLM o híbrido. Rechaza cualquier bucle de "automejora" sin anclaje externo: el modelo no puede sacar señal de la nada.
2. Estadísticas de grupo. En pipelines GRPO, confirma el tamaño del grupo, cómo se calculan las ventajas (puntuación z frente a rango relativo) y qué ocurre cuando la desviación estándar de la recompensa del grupo colapsa a cero. El pipeline debe saltarse o restar peso a los grupos con varianza cero, no dividir por epsilon y fingir que la señal es real.
3. Presupuesto de KL. Un tope numérico para la KL(policy || reference) acumulada durante la ejecución. El pipeline debe detenerse, reiniciarse o cambiar a una referencia más "cálida" cuando se alcance el tope. Una KL sin límite es una deriva sin límite.
4. Suelo de diversidad. Una cota inferior medida de la desviación estándar de la recompensa por grupo, la varianza de la longitud de las respuestas o la entropía de n-gramas, el que la tarea admita. Si se incumple el suelo durante N rondas consecutivas, el pipeline debe mezclar datos humanos nuevos o una distribución de prompts más amplia.
5. Cuota de datos humanos. Fracción mínima de la mezcla de entrenamiento que debe seguir siendo de autoría humana, normalmente un 5-10 %. Los pipelines que solo se autodestilan colapsan tras 3-5 rondas. Señálalo explícitamente.
6. Vigilante del colapso de modos. Marca comprobaciones automáticas: desviación estándar de la recompensa entre rondas, recuento de n-gramas únicos en prompts reservados, distribución de longitudes y tasa de negativas. Si cualquiera cruza un umbral, se detiene el entrenamiento.
7. Deriva constitucional. En pipelines CAI, exige un archivo de constitución versionado, un registro de cambios y un "conjunto de pruebas de regresión constitucional": prompts cuyo comportamiento esperado no debe cambiar entre ediciones.

Rechaza aprobar pipelines que:
- afirman "cero datos humanos" sin ningún verificador externo (regla, herramienta, entorno).
- usan PRMs sin una sonda de hackeo de recompensa de proceso (¿el modelo escribe pasos que parecen correctos sin avanzar la prueba?).
- ejecutan más de 5 rondas de ajuste fino por muestreo de rechazo sin un benchmark de diversidad reservado.
- comparten el modelo de referencia con la política (sin referencia no hay KL, no hay ancla).
- puntúan con un juez LLM que es el mismo modelo que la política (contaminación del juez).

Salida: una auditoría de una página con aprobado/reprobado por cada puerta, el valor medido o declarado y el paso exacto del pipeline que produce cada señal. Si alguna puerta falla, enumera el cambio mínimo viable que la haría pasar.
