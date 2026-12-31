---
id: smallest-slice-that-decides
title: Define the first slice so it can change the decision
card: behavioral
kind: design
level: 2
roles: [applied-ai-engineer, forward-deployed-ai-engineer, agentic-ai-engineer]
rounds: [behavioral]
tags: [mvp, slicing, stop-rule, product-judgment]
minutes: 10
lessons: [phases/14-agent-engineering/50-choose-the-smallest-testable-slice]
manuals: []
practice: []
cheatsheet: [product-discovery]
related: [behavioral/riskiest-assumption-first, behavioral/prototype-became-production]
updated: 2026-11-03
---

Tu equipo acuerda lanzar una versión mínima viable de un asistente nuevo. Hay tres propuestas sobre la mesa: una interfaz pulida sobre datos sintéticos, un pipeline de datos funcional sin interfaz, y un replay de solo lectura sobre diez incidentes reales. ¿Cuál defiendes y cómo justificas la elección?

## Respuesta corta

Defiendo el replay sobre incidentes reales. Pequeño solo es útil cuando el slice prueba algo que importa, así que primero escribo el conjunto de prueba requerido a partir de las suposiciones abiertas de mayor riesgo y rechazo cualquier candidata que no lo cubra. La página pulida sobre datos falsos y el pipeline sin usuarios eliminan cada una la incertidumbre exacta que el equipo necesita probar.

## Respuesta completa

### Vertical significa evidencia de punta a punta

Un slice útil cruza el mínimo workflow real necesario para observar un resultado. Puede ser estrecho en usuarios, datos, duración y capacidad. No debe ser estrecho cortando la incertidumbre bajo test. El replay sobre diez incidentes reales prueba identificación de servicio y confianza del operador a la vez. Una página pulida sobre datos falsos puede probar comprensión pero no factibilidad de datos. Un auto-remediador en producción testearía todo a la vez con consecuencia inaceptable.

### La prueba requerida viene antes del puntaje

Tomo las suposiciones abiertas de mayor riesgo y las convierto en un conjunto de prueba. Una candidata es elegible solo si cubre ese conjunto. Entre las candidatas elegibles comparo valor del resultado, incertidumbre reducida, esfuerzo, consecuencia y reversibilidad. El gate de elegibilidad importa más que la aritmética. Una candidata más barata que prueba una suposición requerida sigue sin ser elegible incluso con puntaje alto.

### Los mínimos falsos que nombro en la sala

- El mínimo solo de interfaz elimina la incertidumbre de datos y operacional.
- El mínimo solo de infraestructura prueba posibilidad sin valor de usuario.
- El mínimo del happy path omite la excepción que crea la mayor parte del riesgo.
- El mínimo de demo produce un artefacto persuasivo pero ninguna medición repetible.
- El mínimo de plataforma construye maquinaria reutilizable antes de que un workflow se la haya ganado.

### La regla de paro

Antes de que alguien construya, escribo qué pasa si el slice falla: abandonar el resultado, cambiar el usuario objetivo, probar un mecanismo diferente, recolectar mejor evidencia, o estrechar más la autoridad. Si todo resultado posible lleva a "seguir construyendo", el slice no es un experimento.

## Preguntas de seguimiento

- **Nivel 2:** El replay falla. Nombra dos movimientos siguientes válidos. Esperado: cambiar el usuario objetivo o la situación, o probar un mecanismo diferente; ambos se escribieron en la regla de paro antes del build.
- **Nivel 2:** ¿Por qué aquí un replay le gana a un piloto en vivo? Esperado: produce evidencia reversible sobre confianza e identificación sin exponer usuarios reales a un sistema que nadie ha medido.
- **Nivel 3:** Un componente reutilizable aceleraría las tres propuestas. ¿Cuándo se construye? Esperado: después de que el slice haya producido evidencia decisiva; construir maquinaria de plataforma primero es el mínimo de plataforma.
- **Nivel 3:** ¿Cómo evitas que el replay se convierta en una demo? Esperado: una medición repetible con un umbral decidido de antemano, no un walkthrough persuasivo.

## Respuestas equivocadas

- "El build más pequeño es el que tiene menos features." La pequeñez se mide por la evidencia obtenida, no por el conteo de características.
- "Construye la interfaz primero para que los stakeholders vean progreso." Un artefacto persuasivo sin medición es el mínimo de demo.
- "Si el slice falla iteramos." Sin una regla de paro escrita, todo resultado lleva a más construcción y nada fue probado.

## Enseñado en

La [lección del slice más pequeño](../../../phases/14-agent-engineering/50-choose-the-smallest-testable-slice/) da el gate de prueba requerida, los mínimos falsos y la regla de paro.