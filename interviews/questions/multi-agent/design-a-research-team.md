---
id: design-a-research-team
title: Design a lead-and-workers research system for production
card: multi-agent
kind: take-home
level: 4
roles: [agentic-ai-engineer, forward-deployed-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [take-home, system-design]
tags: [supervisor, shared-memory, verifier, circuit-breaker, observability]
minutes: 60
lessons: [phases/16-multi-agent-and-swarms/05-supervisor-orchestrator-pattern, phases/16-multi-agent-and-swarms/13-shared-memory-blackboard, phases/16-multi-agent-and-swarms/23-failure-modes-mast-groupthink]
manuals: []
practice: []
cheatsheet: [multi-agent, research-agent-pipeline, agent-failure-modes]
related: [multi-agent/why-a-fresh-context-wins, multi-agent/the-verifier-that-cannot-write, multi-agent/the-retry-storm]
updated: 2026-11-03
---

Take-home. Diseña un sistema de investigación en el que un lead agent planea y varios workers buscan en paralelo, para un producto donde los usuarios hacen preguntas abiertas y esperan una respuesta citada. Entrega un documento de diseño con los prompts del lead y de los workers en outline, la memoria compartida, los modos de fallo que esperas y la mitigación para cada uno, los límites operacionales, y el modelo de costo. Di qué recortarías si el presupuesto se redujera a la mitad.

## Respuesta corta

El lead descompone la pregunta en sub-preguntas, escala el número de workers a la complejidad de la pregunta, y sintetiza los summaries de los workers sin leer fuentes crudas. Cada worker tiene un contexto fresco, un scope explícito, un tiempo de espera de unas dos veces el runtime mediano y un tope de tokens. La memoria compartida lleva procedencia en cada entrada, es append-only, y la revisa un verifier de solo-lectura que re-obtiene las fuentes y reporta por su propio canal. Cada llamada saliente va detrás de un circuit breaker, el sistema se despliega con versiones lado a lado, y el modelo de costo declara desde el inicio que el patrón gasta unas 15 veces los tokens de un agent único.

## Respuesta completa

### El lead

- Outline del prompt: descomponer, delegar, sintetizar, nunca investigar directamente.
- Escalar el esfuerzo a la consulta: una pregunta simple recibe un agent y unos cuantos tool calls, y una compleja recibe más de diez workers. El lead estima esto, no quien llama.
- Descomponer lo amplio primero, luego generar workers más profundos donde una sub-respuesta lo justifique.
- Síntesis con procedencia: cada claim de la respuesta nombra al worker y la fuente de la que vino.
- Manejo de conflictos: cuando dos workers devuelven hechos contradictorios, re-pregunta con una pregunta más estrecha o expón el desacuerdo, nunca elige en silencio.

### Los workers

- Outline del prompt: una sub-pregunta, las fuentes a preferir, qué está fuera de scope, la forma de la salida.
- Contexto fresco por worker, para que los tokens de planeación del lead nunca entren en la ventana de un worker.
- Un tiempo de espera de unas dos veces el runtime mediano del worker, tras el cual el lead lo re-genera con un scope más estrecho o procede sin el resultado.
- Un tope duro de tokens por worker, del orden de diez veces el input esperado de la síntesis, para que un worker desbocado no gaste el presupuesto.

### Memoria compartida

- Cada entrada lleva el writer, el timestamp, el hash del prompt y la fuente que cita.
- El log es append-only; una corrección supersede y referencia la entrada que reemplaza.
- Un verifier de solo-lectura re-obtiene las fuentes citadas, marca discrepancias, y escribe solo a un canal de verificación que leen el lead y un humano.
- Monitoriza la proporción de escrituras que son supersesiones como señal temprana de un writer que alucina.

### Failure modes y mitigaciones

| Fallo esperado | Mitigación |
|---|---|
| El lead descompone la pregunta equivocada | Registra la descomposición y compárrala con la pregunta del usuario antes de que empiecen los workers |
| Los workers sobreexploran | Scope explícito, timeout y tope de tokens |
| Dos workers discrepan | Detecta por claims canonicalizados por sub-pregunta; re-pregunta o expón |
| Memory poisoning | Procedencia, append-only, verifier de solo-lectura |
| Tormenta de retries contra un servicio de búsqueda o fetch | Circuit breakers que abren a 5-10 por ciento de tasa de error y presupuestos de retry con tope |
| Respuesta equivocada silenciosa | Un golden set de preguntas con respuestas conocidas, corrido semanalmente, y revisión humana por muestreo |

### Operaciones

- Traza el plan del lead, las llamadas a herramientas de cada worker y la síntesis, para que una respuesta equivocada se pueda rastrear a un worker y una fuente.
- Despliega versiones nuevas junto a las viejas y deja que las preguntas de vida larga terminen en la versión con la que empezaron.
- Corre la auditoría de modos de fallo cada trimestre sobre una muestra de unos 1000 traces y ordena las mitigaciones por fallos removidos.

### Modelo de costo

Declara el multiplicador medido: el patrón cuesta unas 15 veces los tokens de un agent único, y cerca del 80 por ciento de la varianza de calidad en un benchmark de browsing se explica por el uso de tokens. Reporta tokens y wall-clock junto a la calidad de respuesta para cada clase de pregunta.

### Con la mitad del presupuesto

Mantén la regla de escalado del lead y sube la complejidad que una pregunta debe alcanzar antes de que el lead agregue workers, para que más preguntas vayan a un agent único. Mantén la procedencia y el verifier, porque son baratos y protegen la respuesta citada. Recorta el conteo de workers por pregunta antes de recortar el verifier, y recorta las rondas de debate por completo.

### Lo que calificamos

Los prompts en outline, el esquema de memoria con los campos de procedencia, la tabla de fallos con una mitigación por fila, los tres límites operacionales con la razón de cada número, y una sección de costo que muestre el multiplicador en vez de esconderlo.

## Seguimientos

- **Nivel 3:** ¿Por qué el lead nunca lee fuentes crudas, ni siquiera para revisar a un worker? Esperado: su ventana es para planeación y síntesis, y la revisión le pertenece al verifier, que re-obtiene la fuente sin escribir al pool.
- **Nivel 3:** Un worker devuelve un summary sin fuente. ¿Qué hace el diseño con eso? Esperado: la procedencia marca la entrada como sin citar, el lead la pondera más bajo, y el verifier no puede revisarla, así que la respuesta la omite o la etiqueta.
- **Nivel 4:** ¿Qué componente conservarías si solo pudieras conservar uno más allá del lead y los workers? Esperado: el verifier de solo-lectura con procedencia, porque una respuesta citada que está equivocada es el fallo que el producto no puede sobrevivir.
- **Nivel 4:** ¿Cómo sabes que el sistema sigue funcionando el próximo trimestre? Esperado: el golden set corrido semanalmente, las tasas de supersesión y de marcas, la tasa de acuerdo entre workers en paralelo, y la auditoría trimestral.

## Respuestas incorrectas

- "Dale a cada worker la conversación completa para que tenga contexto." Eso gasta la ventaja del contexto fresco y copia la planeación del lead en cada ventana.
- "Deja que el lead resuelva conflictos escogiendo la respuesta mejor escrita." Una elección en silencio esconde el desacuerdo del usuario, y el diseño debe re-preguntar o exponerlo.
- "Sáltate el verifier, porque el lead ya lee los summaries de los workers." El lead compara summaries entre sí, no con las fuentes, y los summaries compartidos pueden compartir una alucinación.

## Enseñado en

La [lección del patrón supervisor](../../../phases/16-multi-agent-and-swarms/05-supervisor-orchestrator-pattern/) da el lead, los workers y los límites, la [lección de memoria compartida](../../../phases/16-multi-agent-and-swarms/13-shared-memory-blackboard/) da los campos de procedencia y el checker de solo-lectura, y la [lección de failure modes](../../../phases/16-multi-agent-and-swarms/23-failure-modes-mast-groupthink/) da el breaker y la auditoría.