---
id: churn-model-system
title: Design the churn system, not the churn model
card: system-design
kind: design
level: 2
roles: [applied-ai-engineer, ai-data-engineer, ai-evaluation-reliability-engineer]
rounds: [system-design]
tags: [churn, batch-inference, baselines, feedback-loop]
minutes: 20
lessons: [phases/02-ml-fundamentals/19-ml-system-design]
manuals: []
practice: []
cheatsheet: [ml-system-design]
related: [system-design/metric-layers-churn-auc, system-design/batch-vs-online-serving-choice, system-design/feedback-loop-clean-data]
updated: 2026-11-03
---

Una empresa de suscripciones con 2,000,000 de usuarios quiere reducir el churn. El equipo de retención puede enviar una oferta de rescate a una pequeña parte de los usuarios cada noche. Diseña el sistema end to end: la predicción, la decisión, el modo de serving, las líneas base, el rollout, y los valores predeterminados de falla. Enuncia la carga y los presupuestos que supones.

## Respuesta corta

La tarea es clasificación binaria: la probabilidad de que un usuario cancele en los próximos 30 días, para que el job nocturno pueda elegir el 5 por ciento superior para una oferta. Puntajes nocturnos para cada usuario encajan en batch inference; el modelo de costos de la lección precia una ejecución al día sobre la base de usuarios en menos de un dólar, mientras un servicio online dimensionado para 40 QPS de pico cuesta $24.00 al día por una frescura que nadie necesita. El modelo debe ganarle a la regla de días inactivo con un lift definido, salir por etapas shadow y canary, y caer a esa regla cuando algo falle.

## Respuesta completa

### Del objetivo a una tarea

| Pregunta | Respuesta |
|---|---|
| Qué se predice, de qué entidad | Cancelación en los próximos 30 días, por usuario |
| Qué decisión la usa | El job nocturno envía una oferta al 5 por ciento superior |
| Cuándo se necesita, con qué datos | Cada noche, de datos hasta esa noche |
| Cómo sabemos que la decisión mejoró | Churn a 30 días en el grupo tratado contra un holdout aleatorio |

### Carga y presupuestos

Entidades: 2,000,000 de usuarios. Solicitudes: una lectura de puntaje por visita de usuario. Frescura: un día está bien, porque el job corre una vez por noche. Presupuesto de latencia: una lectura de key-value en tiempo de solicitud, unos pocos milisegundos. Costo: el plan batch precia en $0.91 por día por una corrida sobre la base de usuarios, contra $24.00 por día por las dos réplicas mínimas de un servicio online. Un híbrido puede puntuar usuarios nuevos online en su primera visita, ya que batch no tiene puntaje para ellos hasta la siguiente corrida.

### Métricas y líneas base

Offline: precisión en el 5 por ciento superior. Online: tasa de aceptación de la oferta y parte de usuarios puntuados. Negocio: churn en tratado contra holdout. Guardrails: costo de oferta por usuario salvado, tasa de baja de suscripción. Tres líneas base: la clase mayoritaria, que puntúa cero en F1 porque nunca predice churn; una regla de una característica de días inactivo ajustada con datos de entrenamiento; y el proceso actual. En la demo de la lección el modelo alcanza un F1 de 0.564 contra la regla ajustada en 0.500, un lift de 0.064 por encima del mínimo de 0.02, así que el modelo se gana su lugar. Con características más débiles la regla se lanzaría en su lugar.

### Datos

Las etiquetas vienen de la tabla de cancelaciones, con un retraso de 30 días. Cada feature debe existir en el momento del puntaje; una razón de cancelación escrita a posteriori filtra la etiqueta. Sella el período más reciente para el split de prueba.

### Rollout

Shadow primero: puntúa usuarios live, registra, nunca actúa. Luego canary: actúa para una pequeña parte, a menudo 1 a 5 por ciento, y amplía en pasos con un switch de rollback. Luego una prueba A/B contra el holdout para la métrica de negocio. Mantén el modelo viejo desplegado y cambia el tráfico por configuración.

### Ciclo de retroalimentación y fallos

Las ofertas retienen a algunos usuarios, así que el mes siguiente los usuarios de alto riesgo parecen leales y el modelo reentrenado aprende que sus características no predicen churn. Mantén un holdout aleatorio que nunca reciba la oferta y registra el puntaje y la decisión con cada fila. Defaults de falla: un job nocturno fallido sirve los últimos puntajes buenos por un tiempo fijo, luego la regla; un feature faltante toma su default documentado y registra; un movimiento súbito en la distribución de puntajes pausa las ofertas automáticas y alerta a una persona.

## Seguimientos

- **Nivel 2:** ¿Por qué la línea base de la mayoría puntúa cero? Esperado: F1 cuenta predicciones positivas, y la clase mayoritaria es "se queda", así que no hay ninguna.
- **Nivel 2:** El equipo de retención quiere frescura horaria. ¿Qué cambia? Esperado: más corridas por día suben el costo batch en proporción, y la ruta online se vuelve más barato en algún punto; precia ambos con el modelo de costos.
- **Nivel 3:** ¿Cómo evitas que el modelo aprenda sus propias intervenciones? Esperado: un holdout aleatorio que nunca recibe ofertas, más el registro de puntaje y decisión para que el entrenamiento separe filas influenciadas de limpias.
- **Nivel 3:** ¿Cuál es el valor predeterminado seguro cuando el servicio del modelo está caído durante la ejecución nocturna? Esperado: servir los últimos puntajes buenos por una ventana fija, luego caer a la regla de días inactivo.

## Respuestas equivocadas

- "Sírvelo online para que los puntajes estén siempre frescos." La decisión corre una vez por noche; las réplicas online cuestan más por una frescura que el proceso no puede usar.
- "Usa AUC como métrica offline." La decisión usa un umbral; la precisión en la parte contactada es la métrica que le coincide.
- "Reentrena mensualmente con todos los usuarios." Los usuarios tratados llevan la intervención en sus etiquetas; sin un holdout el modelo se degrada con cada reentrenamiento.

## Enseñado en

La [lección de diseño de sistemas ML](../../../phases/02-ml-fundamentals/19-ml-system-design/) precia el job nocturno de churn contra un servicio online, compara el modelo con sus líneas base, y lista los defaults de falla.