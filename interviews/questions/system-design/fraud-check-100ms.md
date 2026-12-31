---
id: fraud-check-100ms
title: A payment fraud check inside a hundred milliseconds
card: system-design
kind: design
level: 3
roles: [applied-ai-engineer, ai-data-engineer, inference-engineer, ai-evaluation-reliability-engineer]
rounds: [system-design]
tags: [fraud, online-inference, latency, label-delay, feedback-loop]
minutes: 20
lessons: [phases/02-ml-fundamentals/19-ml-system-design, phases/02-ml-fundamentals/20-model-monitoring-and-drift]
manuals: []
practice: []
cheatsheet: [ml-system-design]
related: [system-design/batch-vs-online-serving-choice, system-design/drift-monitoring-design, system-design/feedback-loop-clean-data]
updated: 2026-11-03
---

Un servicio de pagos debe aprobar, revisar o bloquear cada pago dentro de 100 ms, a 400 solicitudes por segundo en el pico. Las etiquetas de fraude llegan como chargebacks semanas después. Diseña el sistema: la tarea, el modo de serving y su dimensionamiento, el plan de datos y etiquetas, el rollout, los valores predeterminados de falla, y las dos cosas que lo romperán en silencio después del lanzamiento.

## Respuesta corta

La tarea es clasificación binaria de probabilidad de fraude con dos umbrales que parten el puntaje en aprobar, revisar y bloquear, servida online porque la decisión necesita los datos de la solicitud. A 400 solicitudes por segundo y 50 ms por solicitud hay unas 20 solicitudes en vuelo en cualquier momento, así que el servicio es pequeño, y el presupuesto deja espacio para un fetch de características más el modelo. Las etiquetas de chargeback llegan semanas después del pago, así que el entrenamiento usa un split temporal y features que existen en tiempo de pago, y el rollout va shadow, luego canary en una pequeña parte, con la regla heurística como valor predeterminado en tiempo de espera. Las dos fallas silenciosas son el feedback loop, donde los pagos bloqueados nunca reciben etiqueta, y el concept drift, donde el mismo carrito cambia su riesgo de fraude y solo los monitores de outcomes lo ven.

## Respuesta completa

### Tarea y decisión

| Pregunta | Respuesta |
|---|---|
| Predicción, por entidad | Probabilidad de que este pago sea fraude |
| Decisión | Aprobar, enviar a revisión, o bloquear, dentro de 100 ms |
| Cuándo, con qué datos | En la solicitud, con el pago, el historial de la tarjeta y el dispositivo |
| Éxito | Pérdidas por fraude abajo con la tasa de aprobación como guardrail |

### Serving y dimensionamiento

Batch no puede servir esto: el límite de staleness es cero porque el pago no existía hace un minuto. La inferencia online trae features y corre el modelo dentro del presupuesto. La ley de Little lo dimensiona: throughput por latencia es el número en progreso, así que 400 solicitudes por segundo a 50 ms cada una son 20 solicitudes en vuelo, muy por debajo de lo que manejan dos réplicas. El p99, no la media, debe mantenerse bajo el presupuesto; un p99 de 100 ms significa que 99 de 100 solicitudes terminan a tiempo.

### Datos y etiquetas

Los chargebacks llegan semanas después del pago, así que el outcome del tráfico reciente es desconocido. Entrena con un split temporal con el período etiquetado más reciente sellado aparte. Cada feature debe existir en tiempo de pago; cualquier cosa escrita después del outcome, como una bandera de disputa, filtra la etiqueta.

### Rollout

Shadow: puntúa pagos live y registra, nunca actúa; compara latencia, tasa de error y distribución de puntajes con la regla actual. Canary: actúa sobre una pequeña parte, a menudo 1 a 5 por ciento, amplía en pasos, haz rollback por configuración cuando se mueva un guardrail. Luego mide pérdidas contra un holdout.

### Defaults de falla

- El modelo hace timeout: aplica la línea base heurística que el equipo ya usa.
- Falta una característica o está fuera de rango: usa su default documentado y registrándolo.
- Una tarjeta nueva sin historial: la regla o el promedio de la población.
- La distribución de puntajes se mueve de repente: pausa los bloqueos automáticos y pagina a una persona.

### Las dos fallas silenciosas

1. El feedback loop. Un pago bloqueado nunca recibe un chargeback, así que el modelo reentrenado ve menos ejemplos de fraude de la región que bloquea y lentamente aprende que esa región es segura. Da una pequeña parte aleatoria de pagos una decisión de no bloqueo y registra el puntaje y la acción con cada fila, para que el entrenamiento posterior separe datos influenciados de limpios.
2. Concept drift. Los fraudeadores cambian tácticas, y pagos que eran seguros empiezan a hacer chargeback. Las entradas se ven iguales, así que los monitores de entrada se quedan tranquilos; solo el monitor de outcomes lo ve, y solo después del retraso de etiqueta. El drift de prior, como la tasa de fraude duplicándose durante un ataque, aparece antes en el monitor de predicción como una tasa de positivos en movimiento.

### Monitoreo

Salud del sistema al instante, entradas y predicciones al instante, outcomes unidos a medida que llegan los chargebacks y computados solo sobre la parte etiquetada. Política de alertas con tamaños de efecto, un alfa corregido y persistencia, para que la persona de guardia lea las alertas.

## Seguimientos

- **Nivel 3:** ¿Por qué un split temporal importa más aquí que un split aleatorio? Esperado: un split aleatorio filtra tácticas futuras al entrenamiento y exagera la performance en el fraude del mes siguiente.
- **Nivel 3:** La cola de revisión crece después del lanzamiento. ¿Qué guardrail lo atrapó y qué ajustas? Esperado: el guardrail de tasa de revisión; mueve el umbral de revisión, no el modelo.
- **Nivel 4:** La parte aleatoria de no bloqueo cuesta pérdidas de fraude reales. ¿Cómo la dimensionas? Esperado: como la parte más pequeña que conserva suficientes ejemplos de fraude etiquetados de la región bloqueada para reentrenar; preciala como el costo de los datos limpios contra el costo de un modelo que deriva a ciegas.
- **Nivel 4:** Reentrenar con las etiquetas del último trimestre después de un cambio de táctica empeora el modelo. ¿Por qué? Esperado: concept drift; la mayoría de las etiquetas aún describen la relación vieja, así que deben colectarse etiquetas nuevas antes de que reentrenar ayude.

## Respuestas equivocadas

- "Precalcula puntajes de fraude cada noche para cada tarjeta." El pago no existía anoche; la decisión necesita datos en tiempo de solicitud.
- "Reentrena semanalmente con todos los pagos bloqueados y aprobados." Los pagos bloqueados no tienen outcome, así que el conjunto de entrenamiento deriva hacia las propias decisiones del modelo.
- "Vigila el drift de features y verás cambiar a los fraudeadores." El concept drift deja las entradas sin cambios; solo los outcomes lo muestran.

## Enseñado en

La [lección de diseño de sistemas ML](../../../phases/02-ml-fundamentals/19-ml-system-design/) da el presupuesto de latencia, la ley de Little, las etapas de rollout y el feedback loop, y la [lección de monitoreo de modelos](../../../phases/02-ml-fundamentals/20-model-monitoring-and-drift/) explica las clases de drift y el retraso de etiqueta.