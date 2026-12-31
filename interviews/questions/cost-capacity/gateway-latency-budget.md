---
id: gateway-latency-budget
title: Which gateways fit in a 20 ms tail budget
card: cost-capacity
kind: estimate
level: 2
roles: [inference-engineer, applied-ai-engineer, forward-deployed-ai-engineer]
rounds: [screen, system-design]
tags: [ai-gateway, latency-budget, ttft, p99]
minutes: 8
lessons: [phases/17-infrastructure-and-production/19-ai-gateways]
manuals: []
practice: []
cheatsheet: [llm-routing-gateways]
related: [cost-capacity/budget-circuit-breaker]
updated: 2026-11-03
---

Tu SLA es un time to first token P99 por debajo de 320 ms. El modelo solo mide 300 ms en P99. Estás eligiendo un gateway para ponerle delante. ¿Qué clases de gateway caben en el presupuesto, y qué haces cuando el que quieres no cabe?

## Respuesta corta

El gateway tiene como máximo 20 ms en la cola. Un gateway edge-managed de 1 a 3 ms y un gateway de alto rendimiento de 3 a 8 ms caben, un proxy ligero de 5 a 15 ms cabe con poco margen, y un gateway de control-plane de 20 a 40 ms no cabe. Si necesitas las características del lento, divide los roles: mantén el gateway rápido en la ruta de las solicitudes, corre las características pesadas fuera de banda, o recompra el presupuesto desde el modelo con un primer token más rápido.

## Respuesta completa

### El presupuesto

El objetivo son 320 ms y el modelo toma 300 ms, así que el gateway puede agregar 20 ms, y eso es en la cola. Un objetivo P99 significa el P99 propio del gateway, no su mediana, y un gateway que es rápido cuando está ocioso puede ser lento bajo carga. La suma de las dos colas es solo una estimación de cribado. Antes de comprometerte con el SLA, mide el P99 de primer token end-to-end a través del gateway bajo carga.

### Las clases

| Clase | Overhead en la lección | Cabe |
|---|---|---|
| edge-managed, cero ops | 1 a 3 ms | sí |
| alto rendimiento, construido sobre un API gateway maduro | 3 a 8 ms | sí |
| proxy open-source ligero | 5 a 15 ms | con poco margen |
| control plane con guardrails y auditoría | 20 a 40 ms | no |

La regla práctica de la lección coincide: para un P99 bajo 100 ms, elige la clase edge o la de alto rendimiento. Para un P99 bajo 500 ms, cualquier clase sirve.

### Cuando quieres el lento

La clase de control plane trae redacción de PII, detección de jailbreak y pistas de auditoría. Tres maneras de mantenerlas dentro del presupuesto:

1. Divide los roles. Pon el gateway rápido en la ruta de las solicitudes y corre la observabilidad y la auditoría fuera de la ruta. La lección nota que los despliegues en producción combinan una herramienta de observabilidad con un gateway de escala en exactamente esta división.
2. Conserva solo lo que debe ir inline. La redacción debe correr antes de que el proveedor vea el prompt, así que se queda en la ruta. La auditoría y el tracing no.
3. Recompra presupuesto desde el modelo. El prefix caching baja el tiempo de primer token, y un tier de modelo más rápido también.

### La escala también decide

El proxy ligero se derrumba alrededor de 2000 requests por segundo con un footprint de 8 GB en el benchmark publicado, y la lección lo coloca por debajo de 500 requests por segundo. Si el tráfico va a crecer más allá de eso, la clase de alto rendimiento es la única que cabe tanto en la latencia como en la escala.

## Preguntas de seguimiento

- **Nivel 2:** ¿Por qué medir el gateway en P99 y no en su mediana? Esperado: el SLA es un P99, y la cola del gateway se suma a la cola del modelo.
- **Nivel 3:** El valor del gateway lento es la redacción de PII. ¿Cómo la mantienes dentro del presupuesto? Esperado: mantén la redacción inline porque debe correr antes de que el proveedor vea el prompt, mueve la observabilidad y la auditoría fuera de la ruta, y luego mide si el overhead restante cabe.
- **Nivel 3:** El tráfico se triplicará el año próximo. ¿Qué clase sobrevive? Esperado: el proxy ligero se derrumba alrededor de 2000 requests por segundo, así que planea la mudanza a la clase de alto rendimiento antes de eso.

## Respuestas equivocadas

- "Todo gateway agrega unos cuantos milisegundos, elige por features." Los overheads de la lección van de 1 a 40 ms, y 40 ms es el doble de este presupuesto.
- "Pon el gateway detrás del modelo, no delante." El gateway enruta y hace fallback antes del modelo. Detrás del modelo no protege nada.
- "Suma la mediana del gateway al P99 del modelo." Dos colas no se suman así. Mide la cola propia del gateway bajo carga.

## Enseñado en

La [lección de AI gateways](../../../phases/17-infrastructure-and-production/19-ai-gateways/) da el overhead de latencia por clase de gateway y los techos de escala.