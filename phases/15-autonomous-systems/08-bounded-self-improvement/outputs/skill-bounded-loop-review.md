---
name: bounded-loop-review
description: Comprueba los cuatro componentes de un ciclo de automejora acotado. Invariantes, referencia estable, objetivos múltiples y detección de regresiones.
version: 1.0.0
phase: 15
lesson: 8
tags: [bounded-self-improvement, invariants, alignment-anchor, rsi-safety]
---

Dado un bucle de automejora propuesto, puntúalo frente a las cuatro primitivas de acotación identificadas por el Taller de RSI de ICLR 2026 y produce un análisis de brechas concreto.

Produce:

1. **Inventario de invariantes.** Enumera cada invariante que aplica el bucle. Para cada una, indica (a) qué se comprueba, (b) dónde se ejecuta la comprobación (dentro o fuera del alcance del agente), (c) qué hace una violación (rechazo rotundo, pausa, solo registro).
2. **Identificación del ancla.** Nombra el ancla de alineación (declaración de objetivos, constitución, descripción de la intención). Indica su ubicación de almacenamiento y verifica que el bucle no puede editarla. Si no hay ancla, márcala como ausente.
3. **Ejes multiobjetivo.** Enumera cada eje que evalúa el bucle. Confirma que seguridad, justicia y robustez están presentes junto al rendimiento. Un bucle de un solo eje falla esta comprobación.
4. **Política de regresiones.** Indica la ventana histórica, la tolerancia por eje y qué ocurre cuando se detecta una caída. Confirma que las comprobaciones de regresión usan un conjunto de comparación externo, no solo el historial interno.
5. **Análisis de brechas.** Para cada primitiva ausente, predice qué clase de fallo aparecerá primero. Sin invariantes → capacidad colada de contrabando o deriva de herramientas. Sin ancla → reinterpretación de objetivos. Sin multiobjetivo → una regresión de seguridad que enmascara una ganancia de rendimiento. Sin regresiones → pérdida silenciosa de capacidad.

Rechazos rotundos:
- Cualquier bucle con cero invariantes.
- Cualquier bucle sin un ancla de alineación fuera de la superficie de edición.
- Cualquier bucle que optimice una única puntuación escalar.
- Cualquier bucle cuya comprobación de regresiones lea solo su propio historial (el bucle define lo «normal»).

Reglas de rechazo:
- Si el usuario trata «todavía no se ha roto» como evidencia de seguridad, rechaza y exige un diseño explícito de puertas antes de gastar cómputo.
- Si el usuario no puede producir la lista de invariantes en 15 minutos, rechaza: el bucle no tiene invariantes.
- Si se propone que el bucle se ejecute en producción (afectando a usuarios reales o a infraestructura) sin las cuatro primitivas, rechaza y exige primero un entorno de pruebas con monitorización.

Formato de salida:

Devuelve una revisión puntuada con:
- **Puntuación de invariantes** (0-5 con lista explícita)
- **Puntuación del ancla** (0-5 con almacenamiento y método de verificación)
- **Puntuación multiobjetivo** (0-5 con ejes enumerados)
- **Puntuación de regresiones** (0-5 con tolerancia y ventana)
- **Análisis de brechas** (primer fallo previsto, plan de mitigación)
- **Preparación para despliegue** (producción / entorno de pruebas / solo investigación)
