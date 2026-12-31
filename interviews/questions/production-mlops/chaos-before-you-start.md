---
id: chaos-before-you-start
title: What must exist before the first chaos experiment
card: production-mlops
kind: concept
level: 1
roles: [ai-evaluation-reliability-engineer, inference-engineer]
rounds: [screen, system-design]
tags: [chaos-engineering, slo, runbooks, on-call]
minutes: 6
lessons: [phases/17-infrastructure-and-production/24-chaos-engineering-llm]
manuals: []
practice: []
cheatsheet: [sre-for-ai]
related: [production-mlops/budget-burn-pauses-chaos, production-mlops/rollback-without-redeploy]
updated: 2026-11-03
---

Un equipo nuevo quiere correr su primer experimento de chaos contra el servicio de modelos la próxima semana. ¿Qué revisas antes de estar de acuerdo, y qué sale mal cuando falta una pieza?

## Respuesta corta

Cinco cosas tienen que estar en su lugar: service level indicators con objetivos, observabilidad con traces, métricas y logs, un rollback automatizado, runbooks estructurados y un dueño on-call. Cada una te deja medir el experimento, pararlo o reparar el daño. Cuando falta una, el experimento no es un test. Es un incidente que agendaste.

## Respuesta completa

### Los cinco prerrequisitos

1. **SLI y SLO.** Sin un objetivo no puedes decir si el experimento dañó algo.
2. **Observabilidad.** Traces, métricas y logs en un dashboard. Debes ver el efecto mientras ocurre.
3. **Rollback automatizado.** El rollback por policy flag de la lección de progressive delivery. Un rollback que necesita un redeploy es demasiado lento para un experimento.
4. **Runbooks.** Secciones estructuradas: síntoma, hipótesis, verificar, actuar. On-call los lee bajo presión.
5. **On-call.** Alguien que responde cuando el experimento encuentra algo.

### Los primeros experimentos

Empieza con un pod kill de una réplica de decode bajo tráfico estable, y observa el reruteo y la recuperación. Si eso se ve seguro, gradúa a chaos de red. El primer experimento específico de modelo es un proveedor devolviendo errores de rate-limit por unos minutos, para ver que el mecanismo alternativo se active. La mayoría de los equipos aprende aquí que su fallback nunca fue totalmente probado.

### La cadencia

Experimentos pequeños semanales en staging o sobre una porción pequeña de producción. Un game day mensual sobre un escenario con postmortem. Una auditoría trimestral cross-equipo con un mapa de dependencias.

## Preguntas de seguimiento

- **Nivel 1:** ¿Qué experimento va primero, y por qué? Esperado: matar una réplica de decode bajo tráfico estable, porque prueba reruteo y recuperación con un blast radius pequeño.
- **Nivel 2:** Nombra una falla que una herramienta genérica de chaos de red no puede reproducir para un servicio de modelos. Esperado: una tormenta de evicción del KV cache bajo carga de ráfaga, o un prompt que estanca el tokenizador.
- **Nivel 2:** ¿Por qué el rollback importa más que el dashboard durante un experimento? Esperado: el dashboard muestra el daño, y el rollback lo detiene. Sin el rollback el daño continúa hasta que alguien lo arregla a mano.
- **Nivel 3:** El equipo quiere solo staging. ¿Cuándo producción es el lugar correcto? Esperado: cuando staging no puede reproducir la shape del tráfico, el estado del cache o el comportamiento del proveedor, y solo con las guardas de seguridad en su lugar.

## Respuestas incorrectas

- "Sáltate los prerrequisitos y aprende haciendo." Sin un SLO, un rollback y un dueño on-call, el experimento es una caída que causaste a propósito.
- "Un dashboard es observabilidad." Chaos necesita traces, métricas y logs con correlación por trace-id, para que puedas distinguir fallas del experimento de las naturales.
- "Corre el experimento más grande primero para encontrar el riesgo más grande." Empieza con un kill de réplica, luego haz crecer el blast radius.

## Enseñado en

La [lección de chaos engineering](../../../phases/17-infrastructure-and-production/24-chaos-engineering-llm/) lista los cinco prerrequisitos, los cuatro planos y los primeros experimentos.