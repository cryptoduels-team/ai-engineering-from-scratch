---
id: plan-you-would-reject
title: What you check before you approve an execution plan
card: behavioral
kind: debug
level: 2
roles: [agentic-ai-engineer, applied-ai-engineer, inference-engineer, ai-evaluation-reliability-engineer]
rounds: [behavioral, design-review]
tags: [planning, evidence, dependencies, review]
minutes: 10
lessons: [phases/14-agent-engineering/44-plan-from-evidence]
manuals: []
practice: []
cheatsheet: [agent-planning]
related: [behavioral/leave-work-resumable, behavioral/split-that-only-looks-parallel]
updated: 2026-11-03
---

Un compañero, o un coding agent, te entrega este plan para un cambio a una API pública: actualizar el punto de acceso, agregar tests, actualizar la documentación. Quieren aprobación para empezar. ¿Qué pides antes de decir que sí, y qué te haría rechazar el plan de inmediato?

## Respuesta corta

Esa lista repite la solicitud en futuro. Pido cinco cosas por ítem: un identificador estable, el cambio más pequeño, los hechos del repositorio que lo justifican, los ítems de los que depende, y la comprobación exacta que lo cierra. Rechazo un plan con un identificador duplicado, un ítem sin evidencia o prueba, una dependencia de un ítem desconocido, un ciclo, o un paso irreversible programado antes de que se resuelva la incertidumbre de la que depende.

## Respuesta completa

### Por qué falla el plan de tres líneas

Nada en él dice qué se encontró en el repositorio, por qué esos archivos son los correctos, qué contrato cambia primero, ni qué puede correr al mismo tiempo. Alguien puede completar cada línea y aun así crear retrabajo.

### Los cinco compromisos

| Compromiso | Propósito |
|---|---|
| Identificador | Una referencia estable para dependencias y handoff |
| Cambio | El cambio de comportamiento o contrato más pequeño |
| Evidencia | Hechos del repositorio que justifican el cambio |
| Dependencias | Trabajo que debe ser verdadero primero |
| Prueba | La comprobación exacta que cierra el ítem |

### Ordena por dependencia, no por prosa

Cuando varias superficies dependen de un comportamiento, el contrato va primero. Tests, implementación y documentación comparten entonces una definición en vez de inventar cuatro. Un grafo de dependencias también muestra concurrencia segura: la implementación y la documentación pueden avanzar juntas después de que el contrato se fija, y el gate de integración espera a ambos.

### La evidencia debe poder cambiar el plan

Un helper existente elimina una abstracción planificada. Un test de compatibilidad fuerza un paso de migración. Una restricción de despliegue mueve un cambio de esquema a otra tarea. Si un fragmento de evidencia no puede cambiar el plan, es decoración, no evidencia.

### La lista de rechazo

Los primeros cinco chequeos son mecánicos: identificadores duplicados, ítems sin evidencia, ítems sin prueba, dependencias desconocidas, ciclos. El último chequeo necesita juicio: ¿la primera acción irreversible, como una migración o un release público, ocurre antes de que se resuelva la incertidumbre relevante? Lo señalo explícitamente en la revisión.

## Preguntas de seguimiento

- **Nivel 2:** Un ítem lista dos comandos de prueba. ¿Qué haces? Esperado: lo divide en dos ítems, porque un ítem necesita una prueba de finalización clara.
- **Nivel 2:** Dos ítems dependen el uno del otro. ¿Qué suele esconder eso? Esperado: un desacuerdo de producto o diseño sin resolver; el ciclo es el síntoma, la decisión faltante es la causa.
- **Nivel 3:** El plan vive en un hilo de chat como casillas marcadas. ¿Por qué es un problema? Esperado: una sesión puede terminar en cualquier momento, y otra persona no puede ver qué prueba corrió ni qué ítem está desbloqueado ahora; el plan pertenece junto al trabajo.
- **Nivel 3:** Un ítem de migración necesita aprobación humana. ¿Cómo lo expresas en el grafo? Esperado: como un ítem explícito con la aprobación como su prueba, que cada ítem dependiente espera.

## Respuestas equivocadas

- "Confía en el autor y revisa el resultado después." El retrabajo encontrado en la revisión cuesta más que un plan rechazado antes de editar.
- "Un plan más largo es un mejor plan." La longitud no agrega nada; la evidencia y la prueba en cada ítem sí.
- "Las dependencias son obvias por el orden de la lista." El orden de la prosa esconde qué pasos pueden correr juntos y cuáles deben esperar.

## Enseñado en

La [lección de plan respaldado por evidencia](../../../phases/14-agent-engineering/44-plan-from-evidence/) da los cinco compromisos y las reglas de validación.