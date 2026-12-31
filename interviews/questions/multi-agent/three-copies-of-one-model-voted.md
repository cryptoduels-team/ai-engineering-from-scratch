---
id: three-copies-of-one-model-voted
title: Three copies of one model voted, and the majority was wrong
card: multi-agent
kind: concept
level: 4
roles: [agentic-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [ml-depth, system-design]
tags: [consensus, bft, monoculture, confidence-weighting, sycophancy]
minutes: 15
lessons: [phases/16-multi-agent-and-swarms/14-consensus-and-bft]
manuals: []
practice: []
cheatsheet: [multi-agent, emergent-agent-societies]
related: [multi-agent/two-workers-return-different-facts]
updated: 2026-11-03
---

Cinco agents responden la misma pregunta factual y votan. Tres de ellos corren el mismo base model y coinciden en una respuesta equivocada, y los otros dos tienen razón. El voto de mayoría escoge la respuesta equivocada. Un compañero dice que el consenso tolerante a fallos clásico resuelve esto. Explica por qué no, qué suposiciones se rompen, y qué cambian los protocolos recientes específicos de agents.

## Respuesta corta

El consenso clásico tolera menos de un tercio de nodos comportándose arbitrariamente, y asume que los fallos son independientes, que los nodos honestos son correctos, y que existe un ground truth. Tres agents sobre un base model compartido comparten sus fallos, un modelo honesto aun alucina, y en algunas preguntas los agents definen la verdad. Las variantes específicas de agents ponderan cada voto por una sonda de confianza, agregan propuestas sin líder por mediana geométrica, o dividen los agents en un core y un edge con pesos de confianza aprendidos. Ninguna hace que el acuerdo sea igual a correctitud, así que la salida del consenso aun va a un verifier independiente.

## Respuesta completa

### Lo que da y asume el protocolo clásico

El protocolo estándar alcanza acuerdo sobre un valor entre n nodos cuando menos de n dividido entre tres están fallidos, lo cual necesita n al menos tres f más uno. Corre tres fases sobre mensajes firmados y certificados de quorum. Sus tres suposiciones:

1. Los fallos son independientes, así que los nodos fallidos no coordinan.
2. Los nodos honestos son correctos, así que el protocolo solo alinea el desacuerdo.
3. La pregunta tiene un ground truth, así que el acuerdo sobre un valor equivocado sigue siendo acuerdo.

Los agents de modelo rompen las tres. Los agents sobre un base model único comparten fallos. Un agent honesto alucina. Y en una pregunta ambigua los agents deciden qué es verdadero.

### Tres ataques que pasan la firma

| Ataque | Qué pasa | ¿Lo maneja el protocolo clásico? |
|---|---|---|
| Una mentira deliberada | Un agent outputa una respuesta equivocada con alta confianza | Sí, mientras los mentirosos estén bajo un tercio |
| Conformidad sicofante | Un agent lee a los otros y se alinea con quien habló último | No, porque el agent pasa cada chequeo |
| Monocultura correlacionada | Tres agents sobre un modelo alucinan la misma respuesta | No, porque los tres coinciden honestamente |

El caso del enunciado es el tercero.

### Las respuestas específicas de agents

- **Voto ponderado por confianza.** Cada votante adjunta una sonda de confianza, auto-reportada o de un modelo de calibración, y el peso del voto escala con ella. La lección reporta una mejora grande en grafos totalmente conectados. Ayuda más contra la conformidad, porque un agent que adoptó una posición que no derivó tiende a reportar baja confianza.
- **Agregación sin líder por mediana geométrica.** Los workers proponen en paralelo, los evaluadores puntúan las propuestas, y la respuesta es la mediana geométrica de las posiciones puntuadas. Es robusta mientras la fracción fallida esté bajo la mitad, y resiste outliers y se jala hacia el cluster denso en vez de la media sesgada por el modelo.
- **Voto ponderado con un core y un edge.** Los pesos vienen de la calidad de respuesta y una puntuación de confianza aprendido del historial. Un core pequeño alcanza acuerdo primero y el edge lo sigue, lo cual acota la latencia y permite elegir el core por diversidad.

### La ronda reducida

Cada agent produce una respuesta y una confianza. El agregador agrupa respuestas en clusters semánticos, de modo que dos formulaciones de un valor cuenten juntas, suma la confianza por cluster, y acepta el cluster top solo cuando su porción pasa un umbral. Bajo el umbral reintenta o escala. El rango de trabajo de la lección para el umbral es 0.5 a 0.67 con cinco a siete agents. Los clusters minoritarios se registran con procedencia, porque son la alerta temprana de errores correlacionados.

### La medición incómoda

La lección cita un estudio de acuerdo escalar a través de modelos frontier: aun sin adversario, los agents discreparon en preguntas escalares a tasas por encima de 30 por ciento en muchos benchmarks, y un agent único con una persona engañosa desvió el consenso de la mezcla más de 40 puntos porcentuales de la línea base honesta. La maquinaria de consenso alinea salidas. No te dice si la salida alineada es correcta.

## Seguimientos

- **Nivel 3:** ¿La mediana geométrica salva este caso? Esperado: no. La mediana descuenta outliers y se mueve hacia el cluster denso, lo cual ayuda solo mientras el cluster equivocado esté bajo la mitad. Aquí tres de cinco votos están equivocados, así que el cluster denso es el equivocado y la mediana lo selecciona.
- **Nivel 3:** Los tres agents equivocados son también los más confiados. ¿Y ahora? Esperado: ningún agregador arregla un cluster equivocado que es a la vez más grande y más confiado, así que el sistema necesita diversidad de base models o un verifier independiente.
- **Nivel 4:** ¿Por qué acotar las rondas en dos o tres? Esperado: los agents que observan rondas anteriores empiezan a imitarse entre sí sin importar la verdad, así que más rondas premian la conformidad.
- **Nivel 4:** ¿Qué monitorizas en producción? Esperado: la tasa de acuerdo, donde una subida aguda significa conformidad y una caída aguda significa drift del modelo, y los clusters minoritarios con su procedencia.

## Respuestas incorrectas

- "Usa el protocolo clásico con un quorum de dos tercios." Tres agents honestos que comparten una alucinación forman el quorum, y el protocolo concuerda en el valor equivocado.
- "Agrega más copias del mismo modelo hasta que la mayoría tenga razón." Más copias de un modelo agregan más votos correlacionados, y el cluster equivocado crece con ellas.
- "Consenso significa que la respuesta es correcta." El acuerdo y la correctitud son mediciones distintas, y la salida del consenso necesita un verifier independiente del ensemble.

## Enseñado en

La [lección de consenso y tolerancia a fallos](../../../phases/16-multi-agent-and-swarms/14-consensus-and-bft/) construye el protocolo mínimo y corre los tres ataques contra tres agregadores.