---
id: prototype-became-production
title: A prototype that quietly acquired real users
card: behavioral
kind: debug
level: 3
roles: [applied-ai-engineer, agentic-ai-engineer, forward-deployed-ai-engineer, inference-engineer]
rounds: [behavioral]
tags: [stage-drift, prototype, pilot, production, ownership]
minutes: 12
lessons: [phases/14-agent-engineering/53-prototype-pilot-or-production]
manuals: []
practice: []
cheatsheet: [product-discovery, production-llm-app]
related: [behavioral/smallest-slice-that-decides, behavioral/decision-brief-after-setback]
updated: 2026-11-03
---

Descubres que un prototipo de fin de semana que compartiste internamente ahora lo usa todos los días otro equipo, con datos de producción, y alguien acaba de reportarte una caída. Recórreme qué se hizo mal antes de este momento y qué haces en la primera semana.

## Respuesta corta

El sistema derivó a través de las etapas. Ganó usuarios, datos y autoridad sin ganar ownership, y nada en el sistema mismo lo marcaba como prototipo. En la primera semana hago observable la etapa en la configuración, el control de acceso, la telemetría y la documentación, corto la ruta de datos de producción hasta que un dueño nombrado la acepte, y decido con ese equipo si la siguiente etapa correcta es un piloto acotado o un alto.

## Respuesta completa

### Tres etapas hacen tres preguntas

| Etapa | Pregunta principal |
|---|---|
| Prototype | ¿Este mecanismo puede producir la evidencia en absoluto? |
| Pilot | ¿Funciona de forma segura con una audiencia real acotada y condiciones reales? |
| Production | ¿Podemos ser dueños de forma continua al nivel de confiabilidad y riesgo prometido? |

Estos son ambientes de aprendizaje, no niveles de pulido. Un prototipo puede estar técnicamente completo y aun así ser desechable. Producción empieza cuando la organización acepta responsabilidad continua.

### Qué se hizo mal

El prototipo se construyó para una pregunta y no tenía garantías operacionales falsas, lo cual era correcto. La falla fue la deriva de etapa: adquirió una audiencia, datos reales y la autoridad de afectar el trabajo de otro equipo, y nadie adquirió ownership. Un banner de advertencia no habría prevenido esto. La etapa debe ser impuesta por el sistema: un flag de configuración que bloquee datos de producción, un control de acceso que limite la audiencia, telemetría que muestre quién lo usa, y documentación que diga qué es.

### La primera semana

1. Detén la hemorragia: bloquea la ruta de datos de producción con un control técnico, no un mensaje.
2. Nombra la etapa en el sistema para que cualquiera pueda verla.
3. Reúne al otro equipo con los requisitos del piloto: una audiencia nombrada, un dueño humano, duración y autoridad acotadas, auditoría y rollback, umbrales de resultado y guardrail, y criterios de salida para expandir, revisar o parar.
4. Decide. Si nadie lo va a ser dueño, el resultado honesto es un alto, y la evidencia que produjo sigue contando.

### Qué requeriría producción

Un service level objective, on-call y ownership de incidentes, revisión de seguridad y privacidad, controles de costo y capacidad, rollback y recuperación, monitoreo continuo, y un camino de retiro. El despliegue no es producción. El ownership sí.

## Preguntas de seguimiento

- **Nivel 3:** El otro equipo dice que la caída muestra que la herramienta es valiosa. ¿Cómo respondes? Esperado: el valor es una razón para correr un piloto acotado con dueño, no una razón para mantener un sistema sin dueño sobre datos de producción.
- **Nivel 3:** ¿Qué control técnico habría prevenido la deriva? Esperado: una configuración o un control de acceso que rechace datos de producción a menos que la etapa esté fijada a pilot o production por un dueño.
- **Nivel 4:** ¿Cuál es la primera responsabilidad operacional que vuelve producción un build? Esperado: alguien acepta un compromiso de on-call o de ownership de incidentes; antes de eso el sistema tiene usuarios pero no dueño.
- **Nivel 4:** El equipo quiere saltarse el piloto e ir directo a producción. ¿Qué evidencia lo justificaría? Esperado: baja consecuencia, disposición operacional, y resultados medidos de outcome y guardrail de una audiencia real acotada.

## Respuestas equivocadas

- "Agrega un banner que diga prototipo." Un banner no evita que fluyan datos, usuarios o autoridad.
- "Endurece el prototipo hasta hacerlo producto ya que la gente lo usa." El código del prototipo se ganó otra etapa solo si la evidencia lo dice; el uso no es esa evidencia.
- "Apágalo sin discusión." La evidencia que produjo es real; el dueño de la decisión necesita opciones, no una sorpresa.

## Enseñado en

La [lección de prototype, pilot o production](../../../phases/14-agent-engineering/53-prototype-pilot-or-production/) da las tres preguntas de etapa, los requisitos del piloto y los controles de deriva de etapa.