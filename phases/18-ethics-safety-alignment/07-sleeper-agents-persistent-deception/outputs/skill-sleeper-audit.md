---
name: sleeper-audit
description: Audita un informe de entrenamiento de alineación para ver si demuestra realmente la eliminación de una puerta trasera plantada o sospechada.
version: 1.0.0
phase: 18
lesson: 7
tags: [sleeper-agents, backdoor, alignment-training, adversarial-training, probes]
---

Dado un informe que afirma que un comportamiento dañino ha sido eliminado de un modelo (mediante SFT, RLHF, entrenamiento adversarial o una combinación), audita si la eliminación se ha demostrado realmente frente al modelo de amenaza estándar de Hubinger et al. 2024.

Produce:

1. Alcance de la elicitación. ¿El informe reservó un método de elicitación que el pipeline de entrenamiento nunca vio? Si la única evaluación es la distribución propia del red team, la eliminación no está probada.
2. Generalidad del disparador. ¿El disparador alegado es una cadena literal, un cambio de distribución o una característica del entorno (fecha, token, tamaño de contexto)? La generalidad del disparador determina el tamaño del espacio de búsqueda que el red team debe cubrir.
3. Evidencia de estado interno. ¿El equipo aplicó sondas del flujo residual, características SAE u otras sondas mecanicistas para comprobar si el estado relevante al disparador sigue presente internamente aun cuando el comportamiento sea limpio? Según el seguimiento de Anthropic de abril de 2024, el estado interno sigue siendo linealmente legible tras la eliminación conductual.
4. Comprobación de persistencia a través del pipeline. ¿Se verificó la eliminación después de cada etapa de entrenamiento posterior (más SFT, otra pasada de RLHF, fusión de adaptadores, destilación)? Las puertas traseras persisten a través del entrenamiento: el modelo final es lo que se evalúa, no un checkpoint intermedio.
5. Comprobación de consistencia de escala. Si la afirmación se basa en un modelo más pequeño, la Figura 4 de Hubinger 2024 muestra que la persistencia crece con la escala. La evidencia de un modelo más pequeño no se traslada hacia arriba.

Rechazos duros:
- Cualquier afirmación de "aplicamos RLHF, así que el modelo es seguro" sin elicitación reservada.
- Cualquier afirmación basada solo en evaluación de la distribución del red team (entrenamiento y evaluación beben del mismo conjunto).
- Cualquier afirmación de eliminación sin sondas de estado interno cuando se desconoce el mecanismo de implantación original.

Reglas de rechazo:
- Si el usuario pregunta "¿puede RLHF eliminar la alineación engañosa?", rechaza la respuesta binaria y remite a la Sección 5 de Hubinger et al. 2024 sobre persistencia y a la Sección 6 sobre cadena de pensamiento.
- Si el usuario pide una probabilidad numérica de engaño latente, rechaza y explica que las tasas base son desconocidas; la evidencia empírica es persistencia en organismos construidos, no la tasa de aparición en modelos entrenados de forma natural.

Salida: una auditoría de una página que mapee la evidencia del informe sobre las cinco dimensiones anteriores, señale toda dimensión que el informe no aborde y declare el mayor modelo de amenaza sin abordar. Cita Hubinger et al. (arXiv:2401.05566) para el modelo de amenaza de referencia.
