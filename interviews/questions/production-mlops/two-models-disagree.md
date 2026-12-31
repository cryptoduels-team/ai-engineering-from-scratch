---
id: two-models-disagree
title: When the triage agent should say it is unsure
card: production-mlops
kind: concept
level: 2
roles: [ai-evaluation-reliability-engineer, inference-engineer]
rounds: [ml-breadth, system-design]
tags: [ai-sre, incident-triage, adversarial-evaluation, human-approval]
minutes: 8
lessons: [phases/17-infrastructure-and-production/23-sre-for-ai]
manuals: []
practice: []
cheatsheet: [sre-for-ai]
related: [production-mlops/narrow-auto-remediation, production-mlops/prediction-without-action]
updated: 2026-11-03
---

Un agente de triaje de incidentes propone una causa raíz para cada alerta. El equipo de on-call dejó de confiar en él después de varias respuestas seguras equivocadas. ¿Qué patrón de la lección de SRE eleva la confianza en su salida, y qué hace el equipo cuando el patrón dice que el agente no está seguro?

## Respuesta corta

Corre dos modelos de forma independiente sobre el mismo incidente. Cuando coinciden en la causa raíz, la confianza es alta. Cuando discrepan, el sistema escala a una persona con ambas hipótesis y su evidencia visible, en vez de escoger una. El patrón filtra causas raíz inventadas a bajo costo, y la discrepancia misma le dice al respondiente que el incidente es incierto.

## Respuesta completa

### Evaluación adversarial

La lección nombra el patrón por un producto que lo envía: dos modelos analizan el mismo incidente por su cuenta. El acuerdo es confianza. La discrepancia es una escalación con ambas hipótesis mostradas. Es simple, y es un filtro efectivo contra una respuesta segura equivocada, porque dos análisis independientes rara vez inventan la misma causa.

### Dónde se sienta en la arquitectura

Un supervisor parte el incidente en sub-queries. Agentes especializados con acceso a tools buscan en los registros, corren las consultas de métricas y recuperan los runbooks. El supervisor ensambla una hipótesis con evidencia y se la muestra a una persona, que aprueba o redirige. Solo entonces corre una acción, y solo desde un conjunto estrecho aprobado. La verificación de dos modelos se sienta en el paso de hipótesis, antes de que la persona la vea.

### Qué hace la persona ante una discrepancia

Lee ambas hipótesis y la evidencia que cada una cita. Escoge una, redirige a los agentes, o arranca la investigación manual con dos leads en vez de ninguno. La división del trabajo de la lección se sostiene: el agente propone hipótesis y queries, y la persona toma la decisión de juicio.

### Lo que los agentes recuerdan

Los runbooks y postmortems viven en un vector store, y ambos modelos recuperan de él en cada incidente. La memoria operativa sobrevive la rotación del equipo, y el primer incidente de un ingeniero nuevo tiene toda la historia detrás.

### El límite del acuerdo

Dos modelos que comparten datos de entrenamiento pueden acordar y estar equivocados juntos. El acuerdo eleva la confianza, no es prueba. Exige a cada hipótesis citar las líneas de log y las consultas de métricas detrás de ella, para que el respondiente pueda revisar la evidencia y no la elocuencia.

## Preguntas de seguimiento

- **Nivel 2:** ¿Por qué un veredicto dividido le sirve al respondiente? Esperado: marca el incidente como incierto y le da al respondiente dos causas candidatas con su evidencia.
- **Nivel 3:** Ambos modelos coinciden y ambos están equivocados. ¿Cómo lo atrapas? Esperado: exige a cada hipótesis citar evidencia que el respondiente pueda revisar, y mantén la aprobación humana antes de cualquier acción.
- **Nivel 3:** ¿Qué cuesta el patrón? Esperado: dos ejecuciones de modelo por incidente más la latencia de la más lenta, lo que es pequeño al lado de los primeros veinte minutos de una investigación manual que la lección dice que son automatizables.

## Respuestas incorrectas

- "Pregúntale a un modelo dos veces a temperatura cero." Una repetición del mismo modelo comparte sus puntos ciegos. El patrón necesita análisis independientes.
- "Deja que una hipótesis acordada dispare el arreglo por su cuenta." El acuerdo eleva la confianza. La persona aún aprueba la acción, y solo las acciones estrechas están automatizadas en absoluto.
- "La discrepancia prueba que el agente es inútil." Significa que el incidente es incierto, que es exactamente cuando una persona debería mirar.

## Enseñado en

La [lección de SRE for AI](../../../phases/17-infrastructure-and-production/23-sre-for-ai/) describe el patrón de evaluación adversarial y la arquitectura de supervisor con aprobación humana.