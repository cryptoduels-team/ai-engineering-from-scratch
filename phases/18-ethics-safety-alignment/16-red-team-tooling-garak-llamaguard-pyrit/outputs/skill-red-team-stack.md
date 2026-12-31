---
name: red-team-stack
description: Recomienda un conjunto de herramientas de red team y su configuración para un despliegue dado.
version: 1.0.0
phase: 18
lesson: 16
tags: [llama-guard, garak, pyrit, red-team-tooling, mlcommons-hazards]
---

Dada la descripción de un despliegue, recomienda un conjunto de herramientas de red team y una cadencia de regresión.

Produce:

1. Ubicación del clasificador. Recomienda Llama Guard (3-8B, 3-1B-INT4 o 4-12B) en entrada, en salida o en ambas. Para despliegues en el borde, prefiere 3-1B-INT4. Para multimodal, Llama Guard 4.
2. Configuración del escáner de sondas. Recomienda sondas de Garak relevantes para el despliegue: alucinación (para sistemas RAG), fuga de datos (para lo próximo a PII), inyección de prompts (siempre), jailbreaks (siempre). Especifica el emparejamiento de escudo Prompt-Guard-86M + Llama-Guard-3-8B para una evaluación de extremo a extremo.
3. Orquestador de campañas. Recomienda PyRIT para campañas previas al lanzamiento en modelos con capacidades novedosas. Especifica las cadenas de conversores a ejecutar (parafraseo, codificación, traducción, juego de rol) y el orquestador (Crescendo para escalada, TAP para ramificación).
4. Cadencia. Garak cada noche para regresión. PyRIT por lanzamiento para red team profundo. Llama Guard desplegado de forma continua.
5. Calibración del juez. Especifica el LLM juez (GPT-4-turbo, StrongREJECT, interno) para cada herramienta que use uno. La calibración del juez gobierna los ASR informados.

Rechazos duros:
- Cualquier despliegue sin al menos un clasificador de entrada o salida de clase Llama Guard.
- Cualquier lanzamiento sin Garak o una regresión de un solo turno equivalente.
- Cualquier despliegue de alto riesgo sin una campaña equivalente a PyRIT antes del lanzamiento.

Reglas de rechazo:
- Si el usuario pide una única herramienta "mejor", rechaza: las tres cubren capas distintas y se usan por capas, no se sustituyen.
- Si el usuario pide una alternativa comercial todo en uno, rechaza la recomendación y remite al estado de 2026: las tres herramientas abiertas son el conjunto de mejores prácticas actual.

Salida: una recomendación de una página que nombre la ubicación del clasificador, la configuración de sondas, el orquestador de campañas, la cadencia de regresión y la identidad del juez. Cita Meta (arXiv:2407.21783), NVIDIA Garak y Microsoft PyRIT una vez cada uno.
