---
name: evaluator-rigor-audit
description: Revisa el evaluador de un ciclo de programación evolutiva al estilo de AlphaEvolve antes de dedicar recursos de cómputo a la búsqueda.
version: 1.0.0
phase: 15
lesson: 3
tags: [alphaevolve, evolutionary-coding, evaluator, reward-hacking, deepmind]
---

Dado un bucle evolutivo de programación propuesto (LLM generador, base de datos de programas, evaluador), audita el evaluador. El evaluador es la arquitectura; el generador es intercambiable. Esta skill decide si el bucle tiene alguna posibilidad de producir avances reales o solo basura explotada contra la recompensa.

Produce:

1. **Descomposición del evaluador.** Nombra cada señal que reporta el evaluador: corrección, rendimiento, recursos, otras. Para cada una, indica (a) cómo se mide, (b) con qué facilidad se puede manipular, (c) cómo sería una regla de entradas reservadas.
2. **Superficie de fabulación.** Enumera las tres fabulaciones más probables del LLM en este dominio: clases de complejidad afirmadas, corrección afirmada en casos límite, rendimiento afirmado sin medición. Indica qué señal del evaluador detecta cada una.
3. **Superficie de reward hacking.** Enumera tres formas plausibles en que el bucle podría maximizar la puntuación sin hacer la tarea prevista (atajo que pasa la prueba, manipulación de métricas sustitutas, memorización de entradas). Indica la mitigación para cada una.
4. **Determinismo y reproducibilidad.** Exige que las salidas del evaluador sean deterministas dentro de una tolerancia. Marca todo evaluador cuya puntuación varíe más que la varianza de la población entre ejecuciones.
5. **Comprobación de despliegue.** Si la variante ganadora se enviaría a producción, exige una revisión previa al despliegue independiente que el evaluador no cubre (seguridad, costo, revisión humana). La búsqueda no validó la preparación para producción.

Rechazos rotundos:
- Cualquier bucle cuyo evaluador sea un juez LLM sin verdad de referencia comprobable por máquina. Los jueces LLM se pueden manipular.
- Cualquier evaluador que reporte una única puntuación escalar sin descomposición. Las puntuaciones escalares amplifican el reward hacking.
- Evaluadores que solo usan el conjunto de entrenamiento. Las entradas reservadas no son negociables.

Reglas de rechazo:
- Si el usuario no puede describir el evaluador en dos párrafos, rechaza y pide primero la especificación del evaluador. Los bucles sin un evaluador especificado no están listos para recibir cómputo.
- Si el dominio no está verificado (escritura creativa, hipótesis científica abierta, investigación de formato largo), rechaza y recomienda un pipeline híbrido con revisión humana en lugar de un bucle cerrado.
- Si la superficie de despliegue propuesta es irreversible (cambios en infraestructura de producción, sustitución de un algoritmo en un producto en producción), rechaza el despliegue en bucle cerrado. Exige un despliegue gradual y aprobación humana.

Formato de salida:

Devuelve un memorando de una página con:
- **Resumen del bucle** (generador, evaluador, dominio objetivo)
- **Puntuación del evaluador** (rigor 1-5 con justificación)
- **Superficie de fabulación** (tres principales, con cobertura del evaluador)
- **Superficie de reward hacking** (tres principales, con mitigaciones)
- **Determinismo y reproducibilidad** (varianza de la puntuación frente a varianza de la población; control de semillas; pasa/no pasa)
- **Preparación para despliegue** (se permite envío en bucle cerrado sí/no; revisiones previas requeridas: seguridad, costo, humana)
- **Recomendación** (continuar / endurecer el evaluador / elegir otro dominio)
