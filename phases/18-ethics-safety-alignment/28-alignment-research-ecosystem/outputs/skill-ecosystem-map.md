---
name: ecosystem-map
description: Mapea un trabajo al ecosistema de investigación de alineación e identifica comprobaciones cruzadas.
version: 1.0.0
phase: 18
lesson: 28
tags: [mats, redwood, apollo, metr, eleos, ecosystem]
---

Dada una afirmación o evaluación de alineación, mapea la fuente al ecosistema de investigación e identifica comprobaciones cruzadas.

Produce:

1. Identificación de la fuente. ¿Qué organización produjo la afirmación (laboratorio, MATS, Redwood, Apollo, METR, Eleos, laboratorio académico)?
2. Estilo metodológico. ¿Encaja el trabajo con el estilo documentado de la organización: protocolos de control de Redwood, scheming de tres pilares de Apollo, horizonte de tareas de METR, bienestar de Eleos?
3. Organización contraparte. ¿Qué otra organización trabaja en problemas adyacentes y ha publicado un resultado complementario o contradictorio?
4. Señal multi-organización. ¿El artículo es producto de un solo laboratorio o una publicación conjunta (por ejemplo, Apollo + OpenAI, Redwood + Anthropic)? Los artículos multi-organización suelen tener mayor credibilidad externa.
5. Sede de publicación. ¿Preprint solo en arXiv, actas de NeurIPS/ICML/ICLR, blog de laboratorio o presentación regulatoria? La sede es una señal del nivel de escrutinio.

Rechazos duros:
- Cualquier afirmación de alineación sin una organización productora identificada.
- Cualquier afirmación de seguridad de una sola organización sin replicación o comprobación externa.
- Cualquier mapa del ecosistema que ignore la estructura de cantera de talento de MATS.

Reglas de rechazo:
- Si el usuario pregunta "¿qué organización de investigación es más confiable?", rechaza el ranking y remite a la replicación multi-organización.
- Si el usuario pide política interna del ecosistema, rechaza y ciñe la respuesta a la metodología publicada.

Salida: un mapa de una página que rellene las cinco secciones anteriores, nombre oportunidades de comprobación cruzada e identifique la evidencia más fuerte y el contraargumento más fuerte.
