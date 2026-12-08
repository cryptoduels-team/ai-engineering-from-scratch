---
id: a-number-that-never-existed
title: A number that never existed reached the final report
card: multi-agent
kind: debug
level: 2
roles: [agentic-ai-engineer, ai-evaluation-reliability-engineer, applied-ai-engineer]
rounds: [debugging, ml-breadth]
tags: [memory-poisoning, shared-state, provenance, append-only, verifier]
minutes: 10
lessons: [phases/16-multi-agent-and-swarms/13-shared-memory-blackboard]
manuals: []
practice: []
cheatsheet: [multi-agent, agent-failure-modes]
related: [multi-agent/two-workers-return-different-facts]
updated: 2026-11-03
---

Tres agents comparten una memoria en una tarea de investigación. Un agent de retrieval lee una página y escribe que un estudio encontró una mejora del 42 por ciento. La página dice 4.2 por ciento. Un summarizer construye sobre la entrada, un analyst recomienda adopción con la fuerza del número, y el reporte final lo cita. Ningún agent crasheó y ningún test falló. ¿Cómo se llama este fallo, por qué es estructural, y cuáles son los tres cambios que lo detienen?

## Respuesta corta

Esto es memory poisoning. La alucinación de un agent entró al estado compartido, y todo agent aguas abajo la leyó como un hecho verificado, así que el error se volvió evidencia mientras se movía. Es estructural porque cualquier memoria compartida sin procedencia y sin un verifier independiente terminará haciendo esto. Los tres cambios son procedencia en cada escritura, un log append-only donde las correcciones superseden en vez de sobreescribir, y al menos un verifier de solo-lectura que re-obtiene las fuentes y reporta por un canal separado.

## Respuesta completa

### Por qué es peor que un crash

Sin estado compartido, el error del agent de retrieval se queda en su propio contexto, y un agent aguas abajo que re-obtenga la página podría atraparlo. Con estado compartido, el contexto del primer agent se convierte en el contexto de todos. El síntoma es una decaimiento lento de la precisión, no un fallo. Para cuando un humano lo nota, la cadena de razonamiento tiene varios pasos de profundidad y la causa raíz es una de las primeras entradas jamás escritas. La lección coloca esta familia en segundo lugar en la taxonomía medida de fallos multi-agent.

### Las tres mitigaciones

| Cambio | Qué hace |
|---|---|
| Procedencia en cada escritura | Cada entrada registra quién la escribió, cuándo, bajo qué prompt, y qué fuente cita, así que un lector aguas abajo puede ponderar una entrada por de dónde vino |
| Append-only con supersesión | Una corrección es una entrada nueva que apunta a la que reemplaza, así que la pista de auditoría se conserva y un lector puede ver que un valor fue controvertido |
| Un verifier de solo-lectura | Un agent que lee el pool, re-obtiene las fuentes citadas, señala una discrepancia, y no tiene handle de escritura al pool |

En la demo de la lección el verifier encuentra que la entrada no coincide con el texto obtenido, la entrada queda marcada, y el analyst ve la marca antes de escribir su veredicto.

### Por qué el verifier no debe escribir

Si la salida del verifier vuelve al pool, un pool envenenado envenena al verifier, y los veredictos del verifier llevan el veneno más lejos. Sus hallazgos van a un humano o a un agent de decisión separado por su propio canal. Aun puede ser engañado por una entrada mala, pero comprueba cada entrada contra la fuente original, y sus errores nunca se convierten en hechos compartidos.

### Qué monitorizar

Registra la proporción de escrituras que superseden una entrada anterior. Una proporción al alza es evidencia temprana de que los agents se están corrigiendo entre sí más seguido, que es cómo se ve el envenenamiento antes de que alguien lea un reporte equivocado.

## Seguimientos

- **Nivel 2:** ¿Por qué ayuda la procedencia a un lector que no puede re-obtener la fuente? Esperado: el lector puede ver que un claim descansa en una sola retrieval sin cita, y ponderarlo más bajo que un claim con una fuente y una marca del verifier.
- **Nivel 2:** ¿Qué hace el analyst cuando ve una marca en la entrada de la que depende? Esperado: se guarda la recomendación o la escribe con la marca adjunta, y el reporte final lleva una retractación en vez del número.
- **Nivel 3:** ¿Cuál de los tres cambios reemplazaría la partición por tema de la memoria? Esperado: ninguno, porque las particiones limitan qué agents leen una entrada, y una entrada envenenada en un tema aun envenena a todos sus suscritos.
- **Nivel 3:** El verifier mismo alucina una discrepancia. ¿Cuál es el daño? Esperado: una marca falsa sobre una entrada correcta, que un humano en el canal de verificación puede limpiar, y ningún hecho falso nuevo en el pool porque el verifier no puede escribir.

## Respuestas incorrectas

- "Agrega una línea a cada prompt que diga verificar números." El summarizer y el analyst no tenían fuente contra la cual verificar, solo la entrada compartida, y un prompt no les da una.
- "Deja que el verifier corrija la entrada en el lugar." Una corrección in situ destruye la pista de auditoría y le da al verifier un handle de escritura que un pool envenenado puede volver contra él.
- "Cámbiate de un pool compartido a pasar mensajes." Los mensajes son estado compartido con copia extra, y un número equivocado en un mensaje envenena al receptor del mismo modo.

## Enseñado en

La [lección de memoria compartida](../../../phases/16-multi-agent-and-swarms/13-shared-memory-blackboard/) corre el escenario de envenenamiento con y sin el verifier de solo-lectura.