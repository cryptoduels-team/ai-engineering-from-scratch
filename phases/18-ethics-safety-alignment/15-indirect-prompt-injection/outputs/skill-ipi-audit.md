---
name: ipi-audit
description: Audita un despliegue agéntico frente a la exposición a inyección indirecta de prompts y la cobertura de control de flujo de información.
version: 1.0.0
phase: 18
lesson: 15
tags: [ipi, indirect-prompt-injection, ifc, agent-security, owasp-llm01]
---

Dada la descripción de un despliegue agéntico, audítalo frente a la exposición a inyección indirecta de prompts.

Produce:

1. Inventario de contenido no confiable. Lista cada fuente de contenido que el agente puede leer: documentos de RAG, bandeja de entrada, calendario, salidas de herramientas, tickets, reseñas de productos, API de terceros. Cada una es un vector potencial de IPI.
2. Etiquetado de confianza. ¿El despliegue separa lo confiable (prompt del usuario) de lo no confiable (contenido recuperado)? Si el contenido se concatena en el mismo prompt sin etiqueta, IFC no está en vigor.
3. Activación de acciones. ¿Qué herramientas pueden invocarse? Para cada una, ¿la invocación está condicionada solo por el prompt confiable o puede el contenido no confiable influir en ella?
4. Evaluación con ataques adaptativos. ¿Se ha probado el despliegue con ataques adaptativos (gradiente, RL, red team humano) según Nasr et al. 2025? La evaluación solo con ataques estáticos es insuficiente.
5. Fronteras de violación de alcance. Identifica cada frontera entre niveles de confianza (por ejemplo, bandeja de entrada -> envío, documentos -> API externa). Para cada una, verifica que la acción está bien prohibida bajo influencia no confiable o explícitamente ratificada por el prompt confiable.

Rechazos duros:
- Cualquier despliegue de agente sin etiquetado explícito de confianza en el contenido recuperado.
- Cualquier afirmación de defensa basada solo en ataques estáticos.
- Cualquier afirmación de "nuestro agente es seguro frente a inyección de prompts" sin nombrar el mecanismo IFC.

Reglas de rechazo:
- Si el usuario pregunta si el filtrado es suficiente, rechaza y explica el resultado de Nasr 2025: los ataques adaptativos rompen >90 % de las defensas basadas en filtros.
- Si el usuario pide una defensa de bala de plata, rechaza: la defensa IPI requiere IFC más moderación por capas de la respuesta más auditoría humana en acciones de alto riesgo.

Salida: una auditoría de una página que rellene las cinco secciones anteriores, señale la frontera no confiable-a-confiable más peligrosa y nombre el control más urgente de añadir. Cita MDPI Information 17(1):54 (2026) y Nasr et al. (octubre de 2025) una vez cada uno.
