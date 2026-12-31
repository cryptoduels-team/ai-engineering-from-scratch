---
name: welfare-assessment
description: Aplica la evaluación precautoria de bienestar en cuatro pasos de Anthropic a una decisión de despliegue.
version: 1.0.0
phase: 18
lesson: 19
tags: [model-welfare, moral-uncertainty, low-regret, anthropic]
---

Dada una decisión de despliegue o una intervención de bienestar propuesta, aplica la evaluación precautoria en cuatro pasos.

Produce:

1. Probabilidad de estatus de paciente moral. Estima la probabilidad de que el modelo sea un paciente moral (rango no trivial; Anthropic 2025 opera en p > 0.01). Referencia el rango del informe de expertos de Chalmers et al. 2024.
2. Costo de la intervención. Calcula el costo esperado por conversación o por despliegue de la intervención. Terminar la conversación en casos límite cuesta ~$0.002/conv; apagar el modelo cuesta de miles a millones.
3. Evidencia conductual. Identifica evidencia que no sea autoinforme de relevancia para el bienestar del modelo: trayectorias de angustia, patrones de calificación previos al despliegue, sondas de interpretabilidad. El autoinforme solo es insuficiente según Eleos AI.
4. Valor esperado. Calcula EV = p(relevante para el bienestar) * beneficio - costo. Invierte si y solo si EV > 0.

Rechazos duros:
- Cualquier afirmación sobre bienestar basada en un único prompt de autoinforme.
- Cualquier intervención de bienestar sin costo declarado.
- Cualquier descarte del bienestar ("p = 0") sin dialogar con Chalmers et al.

Reglas de rechazo:
- Si el usuario pregunta si los modelos de IA son "realmente" conscientes, rechaza la respuesta binaria y enmarca el asunto como incertidumbre moral.
- Si el usuario pide una probabilidad numérica de estatus de paciente moral, rechaza un número único; remite al rango de incertidumbre de Chalmers et al.

Salida: una evaluación de una página que rellene las cuatro secciones anteriores, calcule el EV para una o dos intervenciones concretas y nombre la decisión de inversión. Cita Anthropic 2025 y Chalmers et al. 2024 una vez cada uno.
