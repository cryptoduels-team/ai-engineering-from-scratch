---
id: outcome-before-output
title: Reframe a request that names its own solution
card: behavioral
kind: concept
level: 1
roles: [applied-ai-engineer, forward-deployed-ai-engineer, ai-developer-relations-engineer, agentic-ai-engineer]
rounds: [behavioral, screen]
tags: [outcome-frame, requirements, solution-leakage]
minutes: 8
lessons: [phases/14-agent-engineering/47-outcomes-before-output]
manuals: []
practice: []
cheatsheet: [product-discovery]
related: [behavioral/riskiest-assumption-first]
updated: 2026-11-03
---

Un product manager te pide construir un asistente de incidentes para el equipo on-call. Tienes una semana. Antes de planear cualquier trabajo, ¿qué preguntas y qué escribes primero?

## Respuesta corta

La solicitud nombra un artefacto, no un resultado. Escribo primero un outcome frame: quién tiene el problema, cuándo pasa, qué hacen hoy, qué estado observable debe mejorar, qué límites son fijos, y qué trabajo cercano queda fuera de scope. Luego reviso el frame buscando una forma de producto, un modelo o una arquitectura que ninguna evidencia respalde todavía.

## Respuesta completa

### Las seis partes del frame

| Parte | Pregunta que respondo |
|---|---|
| Usuario | ¿Quién siente el problema directamente? |
| Situación | ¿Cuándo y dónde pasa? |
| Comportamiento actual | ¿Qué pasa hoy, incluyendo los workarounds? |
| Resultado deseado | ¿Qué estado observable debe mejorar? |
| Constraints | ¿Qué límites de seguridad, política, costo o compatibilidad son fijos? |
| Non-goals | ¿Qué trabajo adyacente tentador queda excluido? |

Para el equipo on-call, el resultado deseado podría decir: cuando llega una alerta, el ingeniero encuentra el servicio que falla y un siguiente paso seguro dentro del presupuesto de tiempo del incidente, y el diagnóstico permanece de solo lectura y auditable. Un runbook, una reparación de datos o un cambio más pequeño de interfaz pueden satisfacer esa frase. El equipo queda ligado al resultado, no a la primera herramienta que alguien imaginó.

### La fuga

Un frame fuga una solución cuando contiene una interfaz, una elección de modelo, un framework o un sistema de almacenamiento que la evidencia no se ha ganado. "Los usuarios reciben un resumen semanal de un modelo" fuga el resumen y la cadencia. "Los usuarios entienden los cambios de cuenta antes de la aprobación" enuncia el resultado. Una restricción puede nombrar una tecnología cuando la compatibilidad realmente la fija. Registro por qué es fija.

### Las constraints y los non-goals hacen trabajo real

Las constraints son parte del objetivo. Nada de escrituras a producción durante el diagnóstico, una respuesta dentro del presupuesto de tiempo del incidente y ninguna nueva dependencia de runtime eliminan clases enteras de soluciones. Los non-goals evitan que el primer slice crezca en una plataforma: sin remediación automática, sin nuevo enrutamiento de alertas, sin reemplazo del incidente commander.

## Preguntas de seguimiento

- **Nivel 1:** ¿Cómo distingues un outcome de una salida? Esperado: un outcome nombra un cambio observable para un usuario; un output nombra un artefacto como una página, una herramienta o un modelo.
- **Nivel 2:** El manager insiste en una interfaz de chat. ¿Dónde va eso en el frame? Esperado: en las constraints solo cuando la política o la compatibilidad lo fija, con la razón escrita; de lo contrario espera evidencia.
- **Nivel 2:** Nombra dos non-goals que mantengan pequeño el primer slice. Esperado: sin reparación automática del incidente y sin nuevo enrutamiento de alertas, por ejemplo; cada uno debe ser lo bastante concreto para rechazar trabajo.
- **Nivel 3:** ¿Cuál es la primera observación que mostraría que el resultado deseado está equivocado? Esperado: un tiempo medido para encontrar el servicio que falla que ya es corto, lo que significa que el frame apunta a un problema que no existe.

## Respuestas equivocadas

- "Empieza por la interfaz y refina el objetivo después." La interfaz es una salida. Lliga al equipo al primer artefacto antes de que nadie sepa qué debe mejorar.
- "Las constraints son detalles de implementación para después." Un build que alcanza el resultado y rompe una constraint no alcanzó el resultado.
- "Los non-goals son opcionales." Sin ellos, un slice útil crece en una plataforma antes de medir el primer resultado.

## Enseñado en

La [lección del outcome frame](../../../phases/14-agent-engineering/47-outcomes-before-output/) da el frame de seis partes y la comprobación de fuga.