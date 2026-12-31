---
name: long-context-eval
description: Diseña una batería de evaluación de contexto largo para un modelo y un caso de uso dados.
version: 1.0.0
phase: 5
lesson: 28
tags: [nlp, long-context, evaluation]
---

Dados un modelo objetivo, una longitud de contexto objetivo y un caso de uso, produce:

1. Pruebas. Rejilla de profundidad × longitud con NIAH, multi-salto con RULER y una tarea propia del dominio.
2. Muestreo. Profundidades 0, 0.25, 0.5, 0.75 y 1.0 en cada longitud.
3. Métricas. Tasa de éxito en recuperación, tasa de éxito en razonamiento, tiempo hasta el primer token y coste por consulta.
4. Punto de corte. Longitud efectiva de recuperación (90 % de éxito) y longitud efectiva de razonamiento (70 % de éxito). Informa de ambas.
5. Regresión. Arnés fijo, nueva ejecución en cada actualización de modelo y exposición de las diferencias.

Niégate a fiarte de la ventana de contexto que anuncia la ficha del modelo. Niégate a una evaluación solo con NIAH para cualquier carga de trabajo de varios saltos. Niégate a tomar las puntuaciones de contexto largo que el proveedor informa de sí mismo como evidencia independiente.
