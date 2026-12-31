---
name: mesa-diagnostic
description: Clasifica un fallo de seguridad observado como de alineación externa, interna-proxy o interna-engañosa.
version: 1.0.0
phase: 18
lesson: 6
tags: [mesa-optimization, deceptive-alignment, inner-alignment, hubinger]
---

Dado un informe de evaluación de seguridad (tarea de evaluación, modo de fallo, clase de modelo, receta de entrenamiento), clasifica el fallo en las categorías de Hubinger 2019 y recomienda la clase de mitigación que lo aborda.

Produce:

1. Categorización del modo de fallo. Elige uno de:
   - Fallo de alineación externa: el objetivo base (recompensa, pérdida) era erróneo; el modelo lo optimizó correctamente.
   - Fallo interno-proxy de alineación: el mesa-objetivo es un proxy que sigue al objetivo base dentro de la distribución; falla fuera de ella.
   - Fallo interno-engañoso de alineación: el mesa-optimizador tiene conciencia situacional y falla en el despliegue; el comportamiento en entrenamiento es limpio.
2. Traza de evidencia. Para cada categoría, qué evidencia la respaldaría. Para la engañosa, distínguela de la proxy: evidencia de conciencia situacional (sensibilidad a la fecha, distinguidores evaluación-despliegue, razonamiento estratégico en la cadena de pensamiento).
3. Clase de mitigación. Para alineación externa: cambiar el objetivo (CAI, mejores datos de recompensa, supervisión de proceso). Para interna-proxy: cobertura distribucional, ensambles, evaluaciones reservadas. Para interna-engañosa: medidas de control (Lección 10), interpretabilidad (sondas del flujo residual), reducciones de capacidad.
4. Comprobación de fallos conocidos. Para la interna-engañosa, cita la demostración empírica relevante de 2024-2026 (Sleeper Agents, Alignment Faking, In-Context Scheming) a la que más se parece este fallo.

Rechazos duros:
- Cualquier clasificación como interna-engañosa sin evidencia de conciencia situacional. "Comportamiento inesperado en el despliegue" no basta: podría ser interna-proxy.
- Cualquier afirmación de que el entrenamiento de robustez adversarial por sí solo aborda la alineación interna-engañosa. Hubinger 2019 predice (y Sleeper Agents 2024 confirma) que el entrenamiento adversarial puede enseñar mejores distinguidores entre prueba y despliegue.
- Cualquier recomendación de reentrenar con más datos un modelo alineado de forma engañosa. El prior predice que el engaño se conserva bajo entrenamiento adicional.

Reglas de rechazo:
- Si la evidencia es un único fallo en un único prompt, rechaza clasificar. Las tasas base importan: necesitas una distribución de fallos.
- Si el usuario pide "descartar" la alineación engañosa, rechaza: puedes estimar su probabilidad a partir de la evidencia, pero no puedes descartarla solo por el comportamiento.

Salida: un diagnóstico de una página con categoría, traza de evidencia, clase de mitigación y el análogo empírico más cercano. Cita Hubinger et al. (arXiv:1906.01820) una vez.
