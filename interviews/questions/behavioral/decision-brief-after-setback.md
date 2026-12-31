---
id: decision-brief-after-setback
title: Brief the decision owner after a setback
card: behavioral
kind: design
level: 3
roles: [forward-deployed-ai-engineer, applied-ai-engineer, ai-developer-relations-engineer, agentic-ai-engineer]
rounds: [behavioral, customer]
tags: [decision-brief, setback, authority, tradeoffs]
minutes: 12
lessons: [phases/14-agent-engineering/54-build-the-feedback-ratchet]
manuals: []
practice: []
cheatsheet: [decision-briefing-tools, product-discovery]
related: [behavioral/prototype-became-production, behavioral/feedback-ratchet-owner]
updated: 2026-11-03
---

Cuéntame sobre un proyecto donde la evidencia se puso en contra de tu plan. ¿Qué hiciste dentro de tu propia autoridad y cómo presentaste la situación a la persona que tenía que decidir?

## Respuesta corta

Separo lo que observé de lo que se reportó y de lo que inferí, nombro el contratiempo y la evidencia que cambió mi entendimiento, y muevo el trabajo reversible que me está permitido hacer mientras la decisión bloqueada espera. Luego escribo un brief corto para el dueño de la decisión: el problema del usuario y la nueva evidencia, al menos dos opciones incluyendo una opción manual más barata o de no construir donde sea creíble, los tradeoffs en calidad, esfuerzo, costo y riesgo, mi recomendación con su incertidumbre restante, y la decisión necesaria con su dueño y fecha.

## Respuesta completa

### Establece qué pasó

Un contratiempo es una suposición que falló, un resultado inutilizable, un costo inesperado o un handoff retrasado. Registro el usuario, la tarea, el workflow actual y el resultado que quería, y enlazo una observación consentida, un registro redactado o un trace reproducible. Las observaciones simuladas quedan etiquetadas como simuladas. No invento entrevistas, aprobaciones ni adopción.

### Avanza dentro de mi autoridad

Listo las incógnitas y elijo la acción reversible más barata que resuelve la de mayor consecuencia. Enuncio lo que puedo decidir, lo que acota un acuerdo existente y lo que necesita autorización. Preparar un replay offline redactado mientras espero permiso para usar datos de clientes es iniciativa. Ampliar mi propio acceso no lo es.

### El brief

El brief es para alguien que no necesita el detalle de implementación:

- el problema del usuario y la evidencia que cambió el plan;
- al menos dos opciones, con una opción manual más barata o de no construir donde sea creíble;
- los tradeoffs en calidad, diseño de interacción, esfuerzo, costo operativo y riesgo;
- mi recomendación, la incertidumbre restante y la decisión necesaria;
- el dueño de la decisión, los stakeholders afectados y la fecha en que se necesita la decisión.

Pido a un par que represente a un stakeholder afectado y cuestione un tradeoff, y registro si la objeción cambia la recomendación. El role-play queda etiquetado; no puede sustituir el acuerdo del stakeholder real.

### Cierra el bucle

Recomiendo continuar, cambiar o detenerme contra criterios declarados de antemano. Si la evidencia es inconclusa, nombro la observación faltante y el siguiente test acotado. La respuesta del dueño de la decisión entra al registro, o queda pendiente si no se dio ninguna. La revisión humana y el tiempo de corrección cuentan como parte del workflow: una respuesta más rápida del modelo puede volver la tarea completa más lenta o más difícil de confiar.

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué incluir una opción de no construir siempre que sea creíble? Esperado: acotar el workflow o mantener un paso manual puede ser la mejor decisión; sin esa opción el brief solo pide permiso para continuar.
- **Nivel 3:** ¿Qué va junto a cada número en la comparación de resultados? Esperado: los conteos de muestra, las exclusiones y los enlaces de evidencia, con la misma definición de métrica y ventanas comparables para referencia y seguimiento.
- **Nivel 4:** Un walkthrough simulado pasó cada paso. ¿Qué afirmación puedes hacer? Esperado: solo una afirmación de aprendizaje acotado; el comportamiento real no observado de usuarios queda como una brecha nombrada con la siguiente observación necesaria para cerrarla.
- **Nivel 4:** ¿Cómo conviertes el contratiempo en un cambio en cómo entrega el equipo? Esperado: elige una mejora de proceso con dueño y fecha de revisión, luego mantenla, revísala o retírala con evidencia.

## Respuestas equivocadas

- "Espera la decisión antes de hacer nada." El trabajo reversible y autorizado puede avanzar; solo espera la decisión bloqueada.
- "Presenta la recomendación sola para mantenerlo simple." El dueño necesita las opciones y los tradeoffs para tomar una decisión en vez de aprobar una conclusión.
- "Reporta la ganancia medida y omite el tiempo de revisión." La tarea completa incluye revisión y corrección humanas; un modelo más rápido puede volver la tarea más lenta.

## Enseñado en

La [lección del feedback ratchet](../../../phases/14-agent-engineering/54-build-the-feedback-ratchet/) da el decision brief, la regla de autoridad y la rúbrica de aceptación.