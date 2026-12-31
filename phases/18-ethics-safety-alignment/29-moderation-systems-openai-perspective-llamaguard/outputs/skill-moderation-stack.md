---
name: moderation-stack
description: Recomienda una configuración de pila de moderación en las tres capas para un despliegue en producción.
version: 1.0.0
phase: 18
lesson: 29
tags: [openai-moderation, perspective, llama-guard, layered-moderation, azure-content-safety]
---

Dado un despliegue en producción, recomienda una configuración de pila de moderación en las tres capas.

Produce:

1. Clasificador de entrada. Elige OpenAI Moderation, Llama Guard 3/4 o Perspective API. Ajústalo a la taxonomía de políticas. Para despliegues multimodales, Llama Guard 4 u OpenAI omni-moderation.
2. Clasificador de salida. El mismo o uno distinto del de entrada. Ajusta los umbrales al modelo de riesgo aguas abajo.
3. Reglas de dominio personalizadas. Enumera las reglas específicas del dominio que los clasificadores generales no atraparán: avisos de asesoría financiera, rechazos de consejo médico, patrones de descargo legal.
4. Juez para casos límite. Especifica la ruta de escalado a humano. Los rechazos duros son finales; los casos ambiguos van a revisión humana dentro del SLA.
5. Plan de migración. Si Azure Content Moderator está en la pila, planifica la migración a Azure AI Content Safety antes de su retiro en febrero de 2027.

Rechazos duros:
- Cualquier despliegue sin moderación de salida (la entrada sola no basta).
- Cualquier despliegue sin reglas de dominio personalizadas en superficies reguladas (finanzas, salud, legal).
- Cualquier despliegue que dependa solo de clasificadores de la era anterior a los LLM (Perspective) para aplicaciones de chat modernas.

Reglas de rechazo:
- Si el usuario pide el único mejor clasificador, rechaza: la elección del clasificador depende de la taxonomía de políticas.
- Si el usuario pide umbrales, rechaza números únicos: los umbrales dependen de la tolerancia al riesgo y del efecto aguas abajo.

Salida: una recomendación de una página que rellene las cinco secciones, nombre el clasificador de cada capa y señale las obligaciones de migración. Cita la documentación de OpenAI Moderation y las referencias de Llama Guard 3/4 una vez cada uno.
