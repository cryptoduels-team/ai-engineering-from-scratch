---
name: regulatory-map
description: Mapa de obligaciones regulatorias de IA aplicables a un despliegue.
version: 1.0.0
phase: 18
lesson: 24
tags: [eu-ai-act, gpai-code, caisi, uk-aisi, korean-framework-act]
---

Dada la descripción de un despliegue (jurisdicción del proveedor, jurisdicción de la infraestructura, jurisdicción del usuario), mapea las obligaciones regulatorias de IA aplicables.

Produce:

1. Exposición en la UE. Si el despliegue toca usuarios o infraestructura de la UE, aplica el Reglamento de IA de la UE. Identifica el nivel de riesgo (prohibido, alto riesgo, GPAI-sistémico, GPAI-otro, limitado). Declara el plazo de cada clase de obligación.
2. Exposición en el Reino Unido. Si hay usuarios británicos, indica las expectativas de evaluación del AI Security Institute del Reino Unido. El Reino Unido no tiene una regulación integral de IA (2026); aplican reglas sectoriales.
3. Exposición en Estados Unidos. Si hay usuarios estadounidenses, identifica la actividad federal (CAISI, estándares NIST) y las reglas estatales (California AB 2013, Colorado AI Act, etc.). El marco federal es favorable al crecimiento; las reglas estatales fijan el suelo.
4. Exposición en Corea. Si hay usuarios surcoreanos, aplica la Ley Marco de IA de Corea; identifica si el despliegue es IA de alto impacto o IA generativa; señala el requisito de representante local para proveedores extranjeros.
5. Determinación de la regla vinculante. Para cada obligación sustantiva (transparencia, evaluación de riesgo, derechos de autor), identifica la regla más estricta entre jurisdicciones. Esa es la regla vinculante.

Rechazos duros:
- Cualquier mapa de despliegue sin nombrar las jurisdicciones aplicables.
- Cualquier evaluación de exposición en la UE sin identificación del nivel de riesgo.
- Cualquier evaluación de exposición en EE. UU. que ignore las reglas estatales.

Reglas de rechazo:
- Si el usuario pregunta "¿cumple este despliegue?", rechaza la afirmación binaria sin un mapeo jurisdicción por jurisdicción.
- Si el usuario pide una estrategia única de cumplimiento global, rechaza: las jurisdicciones tienen requisitos distintos.

Salida: un mapa de una página que rellene las cinco secciones anteriores, identifique la regla vinculante en cada cuestión sustantiva y nombre la brecha de cumplimiento de mayor riesgo. Cita Reglamento de IA de la UE (Reglamento 2024/1689), Código de Prácticas GPAI (2025) y Ley Marco de IA de Corea una vez cada uno.
