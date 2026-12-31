---
id: dev-platform-or-telemetry-tool
title: Pick an observability stack without locking in
card: production-mlops
kind: tradeoff
level: 3
roles: [ai-evaluation-reliability-engineer, inference-engineer, ai-data-engineer]
rounds: [system-design, design-review]
tags: [observability, opentelemetry, evals, vendor-lock-in]
minutes: 12
lessons: [phases/17-infrastructure-and-production/13-llm-observability, phases/14-agent-engineering/24-agent-observability-platforms]
manuals: []
practice: []
cheatsheet: [genai-observability]
related: [production-mlops/keep-every-error-trace, production-mlops/five-minute-detection]
updated: 2026-11-03
---

Tu equipo debe elegir un stack de observabilidad para un servicio de modelos nuevo. Media mitad del equipo quiere una plataforma todo-en-uno con evals, versiones de prompt y session replays. La otra mitad quiere un gateway delgado que registre cada llamada y nada más. ¿Cómo decides, y qué patrón te deja evitar la elección?

## Respuesta corta

Decide por cuatro ejes: el framework en el que corres, la licencia que puedes aceptar, el presupuesto, y si debes self-host o no. Una plataforma de desarrollo empaquetada calza con un equipo que itera sobre prompts y necesita evals ligados a traces. Un gateway o herramienta de telemetría calza con un equipo que necesita instrumentación portable que no dependa de un framework. El patrón que evita la elección es emitir spans de OpenTelemetry con las convenciones GenAI desde cada llamada y enviarlos a más de un lugar: un gateway para el día a día, una plataforma de evals para regresiones, y un archive para análisis a largo plazo.

## Respuesta completa

### Dos categorías de herramienta

Las plataformas de desarrollo empaquetan observabilidad con evals, gestión de prompts, versionado de datasets y session replay. Corres experimentos, comparas prompts y haces regression-test de un prompt nuevo contra los ganadores viejos. Los gateways y herramientas de telemetría registran el prompt, la respuesta, los tokens, la latencia, el modelo y el costo, y ahí paran.

### Los cuatro ejes

| Eje | Pregunta |
|---|---|
| stack | un framework, un SDK crudo, o varios proveedores |
| licencia | solo open source, una licencia source-available, o comercial |
| presupuesto | un tier gratuito, un plan de equipo, o un contrato enterprise |
| self-host | requerido, bienvenido, o nunca |

### La trampa

Instrumentar dentro del framework de agente ata los traces a ese framework. Instrumentar en la capa HTTP o SDK es portable, así que un cambio de framework o un segundo framework no pierde el historial.

### El patrón de pegamento

1. Emite spans de OpenTelemetry con las convenciones GenAI desde cada llamada al modelo.
2. Rutéalos a un gateway o herramienta de telemetría para la vista diaria.
3. Envía una copia a una plataforma de evals para regresiones.
4. Archívalos en un data lake para análisis a largo plazo.

Cada herramienta que lea las convenciones puede leer los mismos spans, así que el stack es una decisión de ruteo, no una reescritura.

### Qué insistir en cualquier caso

- Versiones de prompt ligadas a traces. Cuando producción se degrada, debes poder hacer bisect hasta el cambio de prompt que lo causó.
- Una estrategia de evals. Tracing sin evaluación es logging caro.
- Una política de muestreo a escala, porque la retención completa a volumen cuesta más que las llamadas que registra.

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué instrumentar en la capa SDK y no dentro del framework? Esperado: los hooks del framework te atan al framework. La capa SDK sigue funcionando cuando cambias de framework o añades un segundo.
- **Nivel 3:** ¿Qué se rompe cuando las versiones de prompt no están ligadas a traces? Esperado: cuando producción se degrada no puedes hacer bisect hasta el cambio de prompt que lo causó.
- **Nivel 4:** Envías los mismos spans a dos backends. ¿Qué revisas para que concuerden? Esperado: la misma versión de convenciones, las mismas reglas de muestreo en ambos exporters, y una sola fuente de verdad para la atribución de costo, para que dos dashboards no muestren dos facturas.

## Respuestas incorrectas

- "Elige la herramienta con más features." Las características que no usas cuestan dinero y te acoplan. Elige por stack, licencia, presupuesto y hosting.
- "Tracing basta, los evals pueden venir después." Traces sin evals son logs con precio. Una regresión se esconde en ellos hasta que un usuario la reporta.
- "El gateway registra cada llamada, así que sáltate la plataforma." Un proxy ve llamadas, no pasos de agente ni sesiones. Pierde los traces multi-paso que necesita una regresión de agente.

## Enseñado en

La [lección del stack de observabilidad](../../../phases/17-infrastructure-and-production/13-llm-observability/) da las dos categorías, los cuatro ejes y el patrón de pegamento, y la [lección de observabilidad de agentes](../../../phases/14-agent-engineering/24-agent-observability-platforms/) advierte contra el tracing sin evals.