---
id: metric-before-result
title: Set the success metric before the first result exists
card: behavioral
kind: design
level: 2
roles: [ai-evaluation-reliability-engineer, applied-ai-engineer, forward-deployed-ai-engineer, ai-data-engineer]
rounds: [behavioral]
tags: [metrics, guardrails, thresholds, gqm]
minutes: 10
lessons: [phases/14-agent-engineering/52-design-success-metrics]
manuals: []
practice: []
cheatsheet: [product-discovery, eval-driven-agents]
related: [behavioral/smallest-slice-that-decides, behavioral/feedback-ratchet-owner]
updated: 2026-11-03
---

Cuéntame sobre una vez que definiste cómo se juzgaría un proyecto antes de tener ningún resultado. ¿Qué escribiste y qué te negaste a dejar abierto para después?

## Respuesta corta

Empiezo desde el objetivo, derivo las preguntas que plantea, y solo entonces elijo las métricas más pequeñas que las responden. Cada métrica recibe una dirección, un umbral, una ventana, una fuente y una población antes de que se observe ningún valor, y cada métrica de resultado se empareja con un guardrail y una counter-metric. También escribo de antemano las decisiones de pass, fail y ambiguous, porque un equipo que ve el resultado primero mueve el umbral para proteger el build.

## Respuesta completa

### Objetivo, pregunta, métrica

Para una herramienta de incidentes el objetivo era recortar el tiempo para identificar el servicio afectado sin aumentar acciones inseguras. Las preguntas siguieron: qué tan rápido se encuentra el servicio correcto, con qué frecuencia es correcto, el diagnóstico permanece de solo lectura, y el workflow aumenta el descarte de alertas o la carga del operador. Las métricas hicieron operacional cada pregunta.

### Una métrica necesita un contrato

| Campo | Ejemplo |
|---|---|
| Nombre | segundos medianos de identificación |
| Dirección | como máximo |
| Umbral | 120 |
| Ventana | diez replays de incidentes |
| Fuente | el log de eventos del replay |
| Población | los engineers on-call del piloto |
| Tipo | outcome o guardrail |

Sin una fuente y una ventana un número no se puede reproducir. Sin un umbral no puede manejar una decisión.

### Tres tipos de métrica

- Outcome: ¿mejoró el estado deseado?
- Guardrail: ¿se mantuvo verdadera una restricción fija?
- Counter-metric: ¿la ganancia local movió costo o daño a otra parte?

La velocidad sola no basta. La corrección, las escrituras a producción, la carga del operador y las alertas perdidas protegen contra un resultado rápido pero inseguro. Un plan sin guardrail es inválido incluso cuando las métricas de resultado parecen completas.

### Decide antes de medir

El ejemplo de la lección: pass cuando la tasa de servicio correcto es al menos 0.9 y el tiempo mediano es como máximo 120 segundos; fail ante cualquier escritura a producción o una tasa correcta por debajo de 0.75; ambiguous cuando la ganancia es pequeña con varianza amplia, lo que exige un conjunto de replays más grande. Una tasa correcta estable entre 0.75 y 0.9 no coincide con ninguna de las tres reglas, así que también escribo una regla para eso antes del replay: no pasa, y nombra el siguiente test. El replay offline da repetibilidad y cobertura de bordes. Un piloto acotado da comportamiento real y confianza. Uso la evidencia más barata que responde la decisión actual y no expongo usuarios reales solo porque el código está listo.

## Preguntas de seguimiento

- **Nivel 2:** Una métrica es fácil de recolectar pero no puede cambiar la decisión. ¿Qué haces con ella? Expected: quítala; la medición responde una decisión, no decora un dashboard.
- **Nivel 2:** Da una counter-metric para la herramienta de incidentes. Expected: el tiempo de revisión agregado para el incidente commander, o las escalaciones que se movieron a otro equipo.
- **Nivel 3:** La métrica de resultado pasa y el guardrail falla. ¿Cuál es el veredicto? Expected: fail; una restricción fija que se rompió significa que el resultado no se alcanzó.
- **Nivel 3:** Los resultados vuelven ambiguous. ¿Qué se escribió ya para ese caso? Expected: el siguiente paso, como un conjunto de replays más grande, decidido antes del resultado para que nadie discuta el umbral después.

## Respuestas equivocadas

- "Elige la métrica después de ver lo que el sistema puede hacer." El umbral entonces se mueve para proteger el build y la medición no decide nada.
- "Una buena métrica de resultado basta." Sin un guardrail, un resultado rápido pero inseguro pasa.
- "Corre un piloto en vivo ya que la implementación está lista." La disposición no es razón para exponer usuarios; primero viene la evidencia más barata que responde la decisión.

## Enseñado en

La [lección de métricas de éxito](../../../phases/14-agent-engineering/52-design-success-metrics/) da el contrato de métrica, los tres tipos de métrica y la regla de decidir antes de medir.