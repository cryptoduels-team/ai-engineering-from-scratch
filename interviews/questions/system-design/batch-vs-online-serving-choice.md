---
id: batch-vs-online-serving-choice
title: Batch or online serving for a two-hour freshness limit
card: system-design
kind: tradeoff
level: 2
roles: [applied-ai-engineer, ai-data-engineer, inference-engineer]
rounds: [system-design]
tags: [batch-inference, online-inference, staleness, cost]
minutes: 12
lessons: [phases/02-ml-fundamentals/19-ml-system-design]
manuals: []
practice: []
cheatsheet: [ml-system-design]
related: [system-design/churn-model-system, system-design/fraud-check-100ms]
updated: 2026-11-03
---

Un puntaje de ranking de un feed no puede tener más de dos horas para 5,000,000 de items, y el pico de serving es de 120 solicitudes por segundo. Precia batch y online serving con el modelo de costos de la lección, escoge uno, y di qué cambiaría la elección.

## Respuesta corta

Con un job batch de una hora y un límite de staleness de dos horas, el job debe correr cada hora, lo que el modelo de costos de la lección precia en 24.0 corridas al día sobre 5,000,000 de items por $48.50 al día. Dos réplicas online dimensionadas para 120 QPS de pico cuestan $24.00 al día y sirven los datos más frescos. Online gana aquí; la elección se invierte cuando el límite de frescura se relaja lo suficiente para recortar las ejecuciones, o cuando el tráfico de pico crece lo suficiente como para necesitar muchas réplicas.

## Respuesta completa

### Cómo se precia cada plan

| Propiedad | Batch | Online |
|---|---|---|
| Frescura | Tan viejo como la última corrida más el tiempo de corrida | El dato de la solicitud |
| Latencia de solicitud | Una lectura de key-value, unos pocos milisegundos | Fetch de características más tiempo de modelo, 35 ms en el modelo |
| Motor de costo | Entidades por corridas por día | Réplicas dimensionadas para el QPS de pico, mínimo de dos |
| Entidades nuevas | Sin puntaje hasta la siguiente corrida | Puntuado en la primera solicitud |
| Cuándo se rompe | Los puntajes viejos siguen legibles | Las solicitudes fallan o hacen timeout |

Batch debe terminar dentro del límite de staleness, así que el tiempo entre corridas es el límite menos el tiempo del job. Cada ejecución puntúa cada entidad independientemente de si alguien la pregunta. Online paga por réplicas ociosas entre picos, con un piso de dos por disponibilidad.

### La aritmética para esta carga

El límite de staleness de dos horas menos un job de una hora deja una hora entre corridas, así que 24.0 corridas por día. Cada ejecución puntúa los 5,000,000 de items completos. Por eso el plan batch cuesta $48.50 al día mientras el plan online se queda en su piso de dos réplicas de $24.00, ya que 120 QPS de pico caben dentro de la capacidad de dos réplicas.

### Qué lo invierte

- Un límite de staleness más largo recorta corridas y costo batch en proporción; el job nocturno de churn en la misma lección cuesta menos de un dólar.
- Un límite de staleness más corto que un job batch hace batch inviable a cualquier precio.
- Un pico mucho más alto necesita más réplicas y sube el costo online linealmente con el tráfico de pico.
- Un presupuesto de latencia por debajo del tiempo de modelo de la ruta online descarta online, y un híbrido sirve items conocidos desde un store e items nuevos online.

### De qué no trata la decisión

La frescura y el costo deciden; la calidad del modelo no cambia entre los dos planes. Los modos de falla difieren: un job batch roto deja puntajes viejos pero legibles, mientras un servicio online roto falla solicitudes, así que el diseño online necesita un valor predeterminado como el último puntaje almacenado o la heurística.

## Seguimientos

- **Nivel 2:** ¿Por qué el plan online está en su mínimo aquí? Esperado: dos réplicas es el piso de disponibilidad, y 120 QPS de pico caben dentro de lo que dos réplicas manejan, así que el tráfico no conduce el conteo.
- **Nivel 2:** El job toma más que el límite de staleness. ¿Qué devuelve el planificador? Esperado: inviable; ningún schedule satisface el límite, así que los presupuestos o el job deben cambiar.
- **Nivel 3:** Diseña el híbrido. Esperado: batch puntúa items conocidos en el schedule relajado, online puntúa items nuevos y solicitudes que necesitan datos frescos; precialo como la suma de un plan batch más barato y un nivel online pequeño.
- **Nivel 3:** ¿A qué chequeo del documento de diseño alimenta esto? Esperado: al chequeo de ajuste de serving, que precia el modo elegido contra los presupuestos de staleness, latencia y costo y falla un modo que incumple cualquiera de ellos.

## Respuestas equivocadas

- "Batch siempre es más barato." El costo batch escala con corridas por día por entidades; un límite de frescura ajustado lo hace el plan caro.
- "Online siempre es más fresco, así que siempre es mejor." Más fresco cuesta réplicas, y un proceso nocturno no puede usar una frescura que no lee.
- "Escoge por precisión del modelo." La precisión es la misma en ambos planes; la elección trata sobre frescura, latencia y costo.

## Enseñado en

La [lección de diseño de sistemas ML](../../../phases/02-ml-fundamentals/19-ml-system-design/) construye el modelo de costos batch y online y lo corre sobre la carga de ranking de feed.