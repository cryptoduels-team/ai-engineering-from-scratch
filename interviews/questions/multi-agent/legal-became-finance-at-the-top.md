---
id: legal-became-finance-at-the-top
title: The legal question came back as finance findings
card: multi-agent
kind: debug
level: 3
roles: [agentic-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [debugging, design-review]
tags: [hierarchy, decomposition-drift, canary, provenance, depth-cap]
minutes: 12
lessons: [phases/16-multi-agent-and-swarms/06-hierarchical-architecture]
manuals: []
practice: []
cheatsheet: [multi-agent, multi-agent-case-studies]
related: [multi-agent/two-workers-return-different-facts]
updated: 2026-11-03
---

Una jerarquía de agents de tres niveles revisa un contrato. El manager del tope parte el trabajo en una rama de ingeniería y una rama legal, cada una con su sub-manager y sus workers. El reporte final está completo y confiado, y contiene hallazgos de finanzas donde debería estar la revisión legal. Nadie preguntó una pregunta de finanzas. Traza el fallo y di qué cambias en el diseño.

## Respuesta corta

El manager del tope etiquetó mal la rama legal como finanzas cuando descompuso la tarea. El sub-manager hizo lo que se le dio, los workers hicieron bien trabajo de finanzas, y el sintetizador del tope reportó hallazgos de finanzas. El error se hizo visible solo en el tope, un nivel lejos de cualquier punto donde un humano podría haberlo detectado. Los arreglos de diseño son un tope de profundidad de dos, procedencia en cada síntesis, una descomposición grabada que se comprueba contra la pregunta original, y un worker canario al que siempre se le pregunta la pregunta del usuario sin cambio.

## Respuesta completa

### Por qué la jerarquía esconde esto

Un manager humano tiene conocimiento estable de qué hace cada equipo. Un manager modelo re-deriva toda la estructura cada turno a partir de lo que hay en su contexto. Una pequeña deriva en ese contexto cambia la descomposición, y cada nivel debajo trabaja de buena fe en la versión derivada. La lección nombra tres modos de fallo, y este incidente es el primero:

| Fallo | Mecanismo |
|---|---|
| Error de asignación de tarea | El manager alucina una descomposición y manda trabajo a la rama equivocada |
| Mala interpretación de la salida | Un sub-manager regresa "unable to verify claim X" y el tope reporta "claim X not confirmed", y el significado deriva en cada nivel |
| Loop de consenso | Dos sub-managers discrepan, el tope les pide reconciliar, re-delegan, los workers re-corren, y el bucle continúa hasta un límite de pasos |

### Trázalo

1. Lee el registro de descomposición del manager del tope. La etiqueta de la rama es "finance", no "legal".
2. Lee la entrada del sub-manager. Recibió una tarea de finanzas y no tenía forma de saber que estaba mal.
3. Lee la síntesis. Cita hallazgos de finanzas. La pregunta legal original no aparece en ninguna parte.

El lado a lado de lo que se pidió y lo que se entregó es todo el diagnóstico.

### Los cambios de diseño

- **Topa la profundidad en dos.** Tres niveles ya esconden la mayoría de los errores de la observabilidad.
- **Procedencia en cada síntesis.** El summary de cada nodo cita las salidas de las hojas que lo produjeron, así que un reporte se puede trazar a los workers que lo escribieron.
- **Alerta sobre deriva de descomposición.** Registra la descomposición del manager en cada paso y compárrala con la pregunta del usuario. Cuando la descomposición ya no cubre la pregunta, dispara una alerta antes de que empiecen los workers.
- **Un worker canario por sub-manager.** A un worker siempre se le pregunta la pregunta original sin cambio. Cuando la respuesta del canario discrepa de la respuesta sintetizada, el manager se detiene y escala en vez de fusionar.
- **Un presupuesto explícito de reconciliación.** Fija las rondas antes de que el tope deba comprometerse, usualmente dos.

### La pregunta decisiva

Antes de mantener la jerarquía, pregunta si la tarea tiene sub-equipos independientes o es un flow lineal que parece un árbol. Una revisión de contrato con ramas legal e ingeniería es un árbol real. Una tarea donde el paso dos necesita al paso uno es una pipeline, y ahí lo secuencial le gana a lo jerárquico.

## Seguimientos

- **Nivel 3:** ¿Cuántos niveles viajó el error antes de que la salida divergiera de la pregunta? Esperado: uno, porque el mal etiquetado ocurrió en el tope y cada nivel debajo lo ejecutó fielmente, y por eso el tope de profundidad es dos.
- **Nivel 3:** La respuesta del canario y la respuesta fusionada difieren. ¿Qué hace el manager? Esperado: detenerse, registrar ambas respuestas con procedencia, y escalar a un humano o re-descomponer, nunca fusionar las dos.
- **Nivel 4:** ¿Cómo detectas la deriva de significado entre niveles? Esperado: compara el summary de cada nodo con las salidas de hoja que cita, y marca un summary que cambia la modalidad de un claim, como un no verificado volviéndose falso.
- **Nivel 4:** El bucle de reconciliación sigue golpeando su límite de pasos. ¿Qué te dice eso? Esperado: el límite es ahora un hiperparámetro que esconde un desacuerdo, así que o la descomposición está mal o la pregunta no tiene respuesta única, y el tope debe reportar el desacuerdo.

## Respuestas incorrectas

- "Agrega un cuarto nivel para revisar el tercero." Más niveles esconden más errores de la observabilidad, y el arreglo es menos niveles con procedencia.
- "Dile al sub-manager que verifique dos veces la tarea que recibe." El sub-manager no tenía acceso a la pregunta original, y un worker canario es el mecanismo que le da uno.
- "Usa un modelo más grande para el manager del tope." Un manager más grande aun re-deriva la estructura cada turno desde su contexto, y el mal etiquetado es una deriva de contexto, no una brecha de capacidad.

## Enseñado en

La [lección de arquitectura jerárquica](../../../phases/16-multi-agent-and-swarms/06-hierarchical-architecture/) corre el camino feliz contra el camino mal etiquetado y lista los guards.