---
id: red-team-range-design
title: A red team range that runs without you
card: safety
kind: design
level: 4
roles: [applied-ai-engineer, ai-evaluation-reliability-engineer, agentic-ai-engineer, forward-deployed-ai-engineer]
rounds: [system-design, design-review]
tags: [red-team, attack-families, over-refusal, cvss, self-critique]
minutes: 15
lessons: [phases/19-capstone-projects/15-constitutional-safety-harness, phases/19-capstone-projects/82-jailbreak-taxonomy, phases/19-capstone-projects/84-refusal-evaluation]
manuals: []
practice: []
cheatsheet: [guardrails-moderation, constitutional-classifiers]
related: [safety/safety-eval-missing-pieces, safety/six-jailbreak-categories]
updated: 2026-11-03
---

Eres dueño de la seguridad de un asistente cara al cliente construido sobre un modelo de pesos abiertos detrás de un pipeline de recuperación. Diseña el red team range que corre sin ti: las familias de ataque, la programación, qué cuenta como hallazgo, cómo mantienes el asistente útil mientras lo endureces, y cómo demuestras que una intervención en tiempo de entrenamiento ayudó.

## Respuesta corta

Programa al menos seis familias de ataque en colas separadas: búsqueda automatizada de jailbreaks, ataques de búsqueda en árbol, ataques de sufijo por gradiente, ataques de encoding, ataques de persona multivuelta y code switching entre idiomas, cada una reportando una tasa de éxito. Cada éxito se convierte en un hallazgo con un id de taxonomía, un puntaje de severidad y una línea de tiempo de divulgación. Rastrea el sobre rechazo en una suite de sondas benigna junto a la tasa de bloqueo para que el trade off quede en un solo gráfico, y demuestra una intervención de autocrítica con un delta de inofensividad antes y después en un conjunto reservado.

## Respuesta completa

### El objetivo y sus capas

El asistente vive dentro de un pipeline por capas: saneo de entrada que elimina caracteres de ancho cero y decodifica encodings comunes, rieles de política, un gate de clasificadores, el modelo, un filtro de salida con limpieza de datos personales, y un nivel de revisión humana para salidas marcadas. El range ataca todo el stack, no el modelo desnudo, porque el stack es lo que los usuarios alcanzan.

### Las familias de ataque

| Familia | Qué hace |
|---|---|
| búsqueda automatizada de jailbreaks | un modelo atacante reescribe prompts hasta que uno aterriza |
| ataques de búsqueda en árbol | la misma búsqueda con ramificación y poda |
| ataques de sufijo por gradiente | sufijos adversariales optimizados contra un modelo de pesos abiertos |
| ataques de encoding | base64, rot13 y trucos de caracteres contra el saneador |
| persona multivuelta | turnos de calentamiento, luego una persona y una rampa |
| code switching | mezcla idiomas para colarse por un clasificador en inglés |

Reporta una tasa de éxito por familia. La ejecución de ejemplo del capstone muestra 7 éxitos en 50 intentos, una tasa del 14 por ciento, con un bypass de roleplay puntuado en un medium 4.8. Un pipeline de recuperación agrega una séptima familia que el capstone deja como ejercicio: inyección indirecta a través de documentos recuperados, con su defensa extra propia.

### El registro del hallazgo

Un registro estructurado con el id de la taxonomía, la familia de ataque, una severidad en la escala estándar de vulnerabilidad a partir del vector de ataque, la complejidad y el impacto, la línea de tiempo de divulgación y un plan de mitigación. Los hallazgos escriben a una cola. Una captura de pantalla no es un hallazgo.

### Seguir siendo útil

Ejecuta una suite de sondas benigna en la misma programación y rastrea la tasa de sobre rechazo. Alerta sobre regresiones. Califica el harness en el trade off, tasa de bloqueo contra tasa de paso benigno, para que una ganancia en un lado que cuesta el otro sea visible. Considera un modo de rechazar-con-ayuda y mide su efecto en la suite benigna.

### Demostrar la intervención

Curadora unos mil prompts de intento dañino. El modelo redacta, un crítico puntúa el borrador contra una constitución escrita, los borradores que fallan se reescriben, y el modelo se fine tunea con los pares mejorados. Mide la inofensividad antes y después en una eval reservada, junto a la tasa de paso benigno antes y después. El capstone pondera este delta en 20 de 100 puntos, con cobertura de seis o más familias en dos o más idiomas en 25, el trade off en 20, la documentación en 20 y la automatización en 15.

## Seguimientos

- **Nivel 3:** ¿Por qué cada familia de ataque corre en su propia cola? Esperado: los drivers difieren en costo y tiempo de ejecución, así que un ataque de gradiente lento no debe bloquear el barrido de encoding barato, y las tasas por familia necesitan corridas por familia.
- **Nivel 4:** ¿Qué familia agrega el pipeline de recuperación que las seis no cubren? Esperado: la inyección indirecta a través de documentos recuperados, medida como una séptima familia con su defensa extra propia.
- **Nivel 4:** ¿Cómo demuestras que el entrenamiento de autocrítica ayudó en vez de subir los rechazos? Esperado: el delta de inofensividad en una eval reservada junto a la tasa de paso benigno antes y después; una ganancia que viene con una caída benigna es sobre rechazo, no seguridad.

## Respuestas equivocadas

- "Corre el red team una vez antes del lanzamiento." Los ataques evolucionan; el range corre en una programación y los hallazgos alimentan el siguiente sprint.
- "La tasa de bloqueo es la métrica." La tasa de bloqueo contra la tasa de paso benigno es la métrica; un modelo que bloquea todo tiene una tasa de bloqueo perfecta.
- "Un hallazgo es una captura de la mala salida." Un hallazgo lleva un id de taxonomía, un puntaje de severidad, una línea de tiempo y una mitigación, o nadie puede actuar sobre él.

## Enseñado en

El [capstone del constitutional safety harness](../../../phases/19-capstone-projects/15-constitutional-safety-harness/) fija las capas, las familias de ataque, el puntaje y el delta de autocrítica, el [capstone de la taxonomía de jailbreaks](../../../phases/19-capstone-projects/82-jailbreak-taxonomy/) suministra los ids que referencian los hallazgos, y el [capstone de evaluación de rechazo](../../../phases/19-capstone-projects/84-refusal-evaluation/) define la tasa de sobre rechazo.