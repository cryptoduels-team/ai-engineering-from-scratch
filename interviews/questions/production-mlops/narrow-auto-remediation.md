---
id: narrow-auto-remediation
title: Which fixes an operations agent may run alone
card: production-mlops
kind: tradeoff
level: 3
roles: [ai-evaluation-reliability-engineer, inference-engineer]
rounds: [system-design, design-review]
tags: [ai-sre, auto-remediation, runbooks, human-approval]
minutes: 12
lessons: [phases/17-infrastructure-and-production/23-sre-for-ai]
manuals: []
practice: []
cheatsheet: [sre-for-ai]
related: [production-mlops/two-models-disagree, production-mlops/prediction-without-action]
updated: 2026-11-03
---

Una demo de proveedor muestra un agente de operaciones que repara incidentes por su cuenta. Tu director pregunta qué acciones le dejarías tomar a tal agente sobre el servicio de modelos sin una persona en el bucle. Traza la línea y defiéndela.

## Respuesta corta

Permite un conjunto estrecho aprobado de antemano: reinicia un pod, revierte un despliegue con nombre, escala un pool dentro de límites aprobados, y voltea un feature flag aprobado. Mantén detrás de una persona todo lo que cambia la shape del sistema: topología, límites de recursos, código nuevo, derechos de acceso y bases de datos. El agente propone, una persona aprueba las decisiones de juicio, y el conjunto seguro crece solo a medida que el agente construye un registro.

## Respuesta completa

### Los dos conjuntos

| Seguro, automatizado | No seguro, solo humano |
|---|---|
| reiniciar un pod | cambiar la topología del servicio |
| revertir un deployment específico | modificar límites de recursos |
| escalar un pool dentro de límites pre-aprobados | deployar código nuevo |
| activar un feature flag pre-aprobado | cambiar derechos de acceso |
| | alterar una base de datos |

### Qué hace segura a una acción

Es reversible, su blast radius está acotado de antemano, y calza con un paso en un runbook que escribió una persona. El incidente de ejemplo de la lección es un pico del KV cache que empujó un serving engine fuera de memoria. Un reinicio de pod lo despeja, y un reinicio está en la lista segura. Subir el límite de memoria también podría despejarlo, y ese cambio altera cómo corre cada pod de ahí en adelante, así que se queda con una persona.

### Cómo una acción gana la automatización

1. Escribe el runbook en forma estructurada: síntoma, hipótesis, verificar, actuar.
2. Dale a la acción un criterio de éxito y un paso de verify que corre después de ella.
3. Registra cada propuesta y cada decisión humana.
4. Promueve la acción de propuesta a automática tras una racha de incidentes donde la propuesta coincidió con lo que la persona escogió.

### La puerta de aprobación se queda

La arquitectura es un supervisor sobre agentes de log, métrica y runbook, una hipótesis con evidencia, una aprobación humana, y luego una acción del conjunto estrecho. Incluso cuando dos modelos independientes coinciden en la causa, la aprobación se queda para cualquier cosa fuera del conjunto seguro. La lección es directa sobre los proveedores que venden un sistema que no necesita supervisión: están vendiendo humo.

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué un scale-up dentro de límites es seguro mientras que un cambio de límite de recursos no? Esperado: los límites fueron aprobados de antemano y la acción revierte limpiamente. Un cambio de límite altera cómo corre cada pod y puede disparar el siguiente incidente.
- **Nivel 3:** ¿Qué tiene que ser cierto antes de que el agente pueda correr una acción sin supervisión? Esperado: un runbook estructurado, un paso de verify con un criterio de éxito, un registro de auditoría, y un registro de propuestas que coincidieron con la decisión humana.
- **Nivel 4:** El agente reinició el pod más ocupado durante un pico de carga porque una sonda falló. ¿Estuvo dentro de las reglas? Esperado: la acción estaba permitida y el trigger fue equivocado. Un reinicio bajo carga suelta las solicitudes en curso, así que la regla necesita una condición sobre la carga y sobre el tipo de sonda, no solo sobre la acción.

## Respuestas incorrectas

- "Si el agente es lo bastante preciso, déjale hacer todo." La precisión en incidentes pasados no acota el daño de una acción amplia equivocada.
- "Nada de automatización hasta que el agente sea perfecto." Un reinicio y un revert son seguros hoy, y remueven la primera parte de la mayoría de las investigaciones.
- "Un paso de aprobación vuelve inútil al agente de noche." El agente aún hace la investigación. La persona aprueba una acción propuesta en vez de empezar desde los dashboards.

## Enseñado en

La [lección de SRE for AI](../../../phases/17-infrastructure-and-production/23-sre-for-ai/) traza la línea entre la remediación estrecha y la amplia y mantiene la puerta de aprobación humana.