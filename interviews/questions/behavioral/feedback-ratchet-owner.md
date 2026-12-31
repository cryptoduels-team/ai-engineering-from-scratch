---
id: feedback-ratchet-owner
title: Turn telemetry nobody owns into a learning loop
card: behavioral
kind: design
level: 4
roles: [ai-evaluation-reliability-engineer, applied-ai-engineer, agentic-ai-engineer, forward-deployed-ai-engineer]
rounds: [behavioral]
tags: [feedback-loop, ownership, routing, retirement]
minutes: 15
lessons: [phases/14-agent-engineering/54-build-the-feedback-ratchet, phases/14-agent-engineering/52-design-success-metrics]
manuals: []
practice: []
cheatsheet: [delegation-feedback, eval-driven-agents]
related: [behavioral/correction-to-control, behavioral/retire-a-rule, behavioral/metric-before-result]
updated: 2026-11-03
---

Hedas un equipo que recolecta traces, scores de evaluación, tickets de soporte y logs de incidentes de un asistente. Nadie puede nombrar un cambio que cualquiera de eso haya causado. Diseña el mecanismo que convierte esas señales en mejoras, y cuéntame cómo evitas que se convierta en otro backlog.

## Respuesta corta

La pieza faltante es la promoción: un camino definido de una observación a un cambio duradero con dueño y prueba. Cada señal se conecta a un resultado, una restricción o una suposición, se traza a una causa raíz y se enruta a la capa más temprana que es dueña de esa causa, que es la evaluación, el contexto, la política, el runtime o un ítem de backlog moldeado. Cada acción resultante lleva un dueño, una prioridad derivada de la consecuencia y la recurrencia, el artefacto por cambiar, la verificación, una ventana de revisión y una condición de retiro, así que el bucle produce controles que luego se re-examinan en vez de reglas que solo se acumulan.

## Respuesta completa

### El bucle

1. Observa una señal concreta.
2. Conéctala a un resultado, una restricción o una suposición.
3. Identifica la capa del sistema más temprana que es dueña de la causa.
4. Crea un cambio acotado.
5. Verifica que la recurrencia se volvió menos probable.
6. Revisa si el control debe permanecer.

### Enruta a la capa dueña

| Señal | Destino |
|---|---|
| Falso positivo, regresión, resultado incorrecto | Evaluación o test |
| Contexto faltante, trabajo duplicado, dato desactualizado | Fuente de contexto o ruta de retrieval |
| Acción insegura o hueco de autoridad | Política o límite de permisos |
| Timeout, tormenta de reintentos, dependencia no disponible | Control de runtime |
| Necesidad de producto nueva o tradeoff sin resolver | Ítem de backlog moldeado |

Un timeout pertenece al runtime, no al backlog general, y una respuesta incorrecta pertenece a un test, no a otro párrafo de prompt. La causa se arregla en la capa efectiva más temprana.

### El ownership es parte del control

Una mejora sin dueño es una observación con mejor formato. Cada acción recibe un dueño, una prioridad basada en consecuencia y recurrencia, el artefacto por cambiar, la verificación que prueba el cambio, una ventana de revisión o de expiración y una condición de retiro.

### Por qué no es un backlog

Un backlog guarda deseos. El ratchet guarda controles con prueba y expiración. Los controles se revisan cuando la arquitectura cambia, cuando un invariante de nivel inferior reemplaza una instrucción de nivel superior, cuando la falla protegida se mantuvo ausente a través de la ventana, o cuando el control bloquea trabajo legítimo más de lo que previene daño. El retiro también necesita evidencia.

### Las métricas cierran el bucle

Las señales solo significan algo contra métricas definidas antes del resultado: outcome, guardrail y counter-metric, cada una con un umbral, una ventana y una fuente. El ratchet luego cambia el marco de resultado, las suposiciones, el slice o el plan de medición para evidencia de producto, y los tests, el contexto, el scope o el handoff para correcciones de coding agents. Los incidentes pueden cambiar ambas.

## Preguntas de seguimiento

- **Nivel 3:** Dos equipos comparten el asistente y discrepan sobre un tradeoff que expone una señal. ¿A dónde va? Esperado: a un ítem de backlog moldeado con un dueño de decisión humano; el ratchet no resuelve desacuerdos de producto por sí solo.
- **Nivel 4:** ¿Cómo priorizas entre muchas señales? Esperado: por consecuencia y recurrencia juntas, para que un evento grave único y uno menor frecuente suban por encima de uno menor raro.
- **Nivel 4:** ¿Qué prueba que el bucle funciona después de un trimestre? Esperado: controles nombrados que se trazan a señales, resultados de verificación que muestran que la recurrencia cayó, y retiros con su evidencia; no el volumen de telemetría recolectada.

## Respuestas equivocadas

- "Construye un dashboard para que todos vean las señales." La visibilidad sin promoción ni ownership no cambia nada.
- "Agrega cada lección aprendida al system prompt." La prosa es la capa más débil; un límite de permisos puede hacer imposible la acción insegura, y un test puede bloquear un release que repite la falla.
- "Mantén cada control para siempre porque se ganó." Los controles decaen y entran en conflicto; cada uno necesita una condición de retiro y una revisión periódica.

## Enseñado en

La [lección del feedback ratchet](../../../phases/14-agent-engineering/54-build-the-feedback-ratchet/) da la tabla de enrutamiento y los campos de ownership, y la [lección de métricas de éxito](../../../phases/14-agent-engineering/52-design-success-metrics/) da el contrato de métricas contra el cual se juzgan las señales.