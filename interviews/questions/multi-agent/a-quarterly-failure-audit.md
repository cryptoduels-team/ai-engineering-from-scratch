---
id: a-quarterly-failure-audit
title: Design the quarterly failure audit for an agent team
card: multi-agent
kind: design
level: 4
roles: [agentic-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [system-design, design-review]
tags: [mast, failure-audit, verification-gap, slow-failure, golden-dataset]
minutes: 15
lessons: [phases/16-multi-agent-and-swarms/23-failure-modes-mast-groupthink]
manuals: []
practice: []
cheatsheet: [agent-failure-modes, multi-agent]
related: [multi-agent/the-retry-storm, multi-agent/a-number-that-never-existed]
updated: 2026-11-03
---

Un producto multi-agent lleva dos trimestres en producción. Los fallos llegan como un flujo de tickets sin relación y nada se arregla sistemáticamente. Diseña la auditoría que convierte el flujo en una lista ordenada de arreglos, y di qué clase de fallo ponderarías más pesadamente aunque no sea la más frecuente.

## Respuesta corta

Muestrea unos 1000 execution traces reales cada trimestre, categoriza cada fallo en las tres categorías raíz de la taxonomía publicada y los cinco patrones de groupthink, computa la tasa de fallo por categoría, ordena las mitigaciones por cuántos fallos removería cada una, y comprométete con dos o tres para el trimestre. Pondera más pesadamente los verification gaps aunque fueran la categoría más pequeña por conteo, porque son silenciosos: una salida equivocada plausible no produce excepción, ni alerta, ni ticket hasta que un humano lo nota.

## Respuesta completa

### La línea base contra la que te miden

La taxonomía de referencia se construyó con 1642 execution traces a través de 7 sistemas multi-agent de código abierto y encontró tasas de fallo entre 41 y 86.7 por ciento. Tres categorías raíz:

| Categoría | Porción | Cómo se ve |
|---|---|---|
| Problemas de especificación | 41.77 por ciento | Ambigüedad de rol, una tarea sub-especificada, criterios de éxito implícitos |
| Fallos de coordinación | 36.94 por ciento | Escrituras no sincronizadas a estado compartido, mensajes perdidos, drift de estado |
| Verification gaps | 21.30 por ciento | Un agent reclama éxito y nadie revisa, cada agent confía en el anterior |

Junto a ellas están los cinco patrones de groupthink: monocultura, conformidad, falta de un modelo de las creencias de los otros, compromise drift y fallos en cascada.

### La auditoría, paso a paso

1. **Muestrea.** Saca unos 1000 traces reales, estratificados por tipo de tarea, no los que produjeron tickets.
2. **Categoriza.** Mapea cada fallo a una categoría raíz y a cualquier patrón de groupthink. Dos revisores por trace hasta que las categorías se estabilicen.
3. **Computa.** Tasa de fallo por categoría para tu sistema. Las porciones publicadas son un prior, no tu número.
4. **Ordena.** Para cada mitigación candidata, cuenta los fallos que habría removido.
5. **Compromete.** Dos o tres mitigaciones para el trimestre, cada una con un dueño y una fecha de re-auditoría.

La disciplina importa más que las elecciones. Sin la auditoría, los fallos se funden en el ruido.

### El menú de mitigaciones

- Especificación: contratos de rol explícitos que digan qué hace y qué no hace un agent, tests de aceptación escritos antes del dispatch, una comprobación pre-flight de la definición de la tarea.
- Coordinación: estado compartido versionado con concurrencia optimista, acuses de recibo para mensajes críticos, checkpoints de sincronización de estado periódicos.
- Verificación: un verifier independiente de solo-lectura con su propio acceso a fuentes, contratos de handoff que requieran una revisión antes de que empiece el siguiente agent, logging de resultados.
- Cascadas: circuit breakers en cada call saliente con un umbral default abierto en 5 a 10 por ciento de tasa de error, y presupuestos de retry con tope.

### Por qué los verification gaps pesan más

Un fallo ruidoso, un crash o un tiempo de espera, es barato de detectar. Un fallo de correctitud silencioso no se encuentra en registros de excepciones. Por eso los verification gaps son la categoría más cara por fallo. Invierte en revisión humana por muestreo, un golden dataset pequeño auditado a mano corrido semanalmente, y cross-checks entre agents en salidas importantes.

### Atrapa fallos lentos antes de la auditoría

Instrumenta proxies de drift: la tasa de acuerdo entre agents en paralelo, la tasa de retry, la distribución de longitudes de salida, y la distancia de edición entre versiones sucesivas de un agent. La lección también describe un trío de agents especializados, detección, diagnóstico y validación, que mejoró el éxito de mitigación en 1.5 veces; empieza solo con detección y agrega diagnóstico cuando los síntomas son ruidosos.

### Hazla vinculante

Fija un presupuesto de fallos por categoría, un objetivo explícito para la tasa. Cuando una categoría excede su presupuesto, la siguiente release espera.

## Seguimientos

- **Nivel 3:** ¿Por qué muestrear traces en vez de auditar tickets? Esperado: los tickets son los fallos ruidosos, y los silenciosos nunca producen un ticket, así que una muestra estratificada es la única forma de verlos.
- **Nivel 3:** ¿Qué proxy instrumentarías primero? Esperado: la tasa de acuerdo entre agents en paralelo, porque una subida aguda señala conformidad y una caída aguda señala drift, y ambas preceden a errores visibles.
- **Nivel 4:** La auditoría encuentra que los problemas de especificación dominan. ¿Cuál es el arreglo más barato? Esperado: una comprobación pre-flight de la definición de la tarea por un agent separado antes del dispatch, con contratos de rol que incluyan qué no hace cada agent.
- **Nivel 4:** ¿Cómo evitas que la auditoría se vuelva un reporte sobre el que nadie actúa? Esperado: el presupuesto de fallos con una regla de stop-shipping, dueños por mitigación, y la fecha de re-auditoría en el calendario antes de que empiece el trimestre.

## Respuestas incorrectas

- "Arregla primero la categoría más frecuente." La frecuencia no es costo, y los verification gaps silenciosos cuestan más por fallo que los problemas de especificación ruidosos.
- "Audita una vez al año, cuando el sistema esté estable." Las categorías se mueven a medida que el sistema crece, y un año de fallos sin rankear es el flujo con el que empezaste.
- "Agrega más agents para que se revisen entre sí." Los agents que comparten un modelo comparten sus puntos ciegos, y la revisión que importa es un verifier independiente con su propio acceso a fuentes.

## Enseñado en

La [lección de failure modes](../../../phases/16-multi-agent-and-swarms/23-failure-modes-mast-groupthink/) da la taxonomía, los pasos de la auditoría y los proxies de fallos lentos.