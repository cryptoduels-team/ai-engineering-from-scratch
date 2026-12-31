---
id: cheap-model-drift
title: The router saved half the bill, then the escalations climbed
card: cost-capacity
kind: debug
level: 3
roles: [applied-ai-engineer, forward-deployed-ai-engineer, ai-data-engineer]
rounds: [debugging, ml-depth]
tags: [model-routing, cascade, drift, online-quality]
minutes: 12
lessons: [phases/17-infrastructure-and-production/16-model-routing]
manuals: []
practice: []
cheatsheet: [llm-routing-gateways]
related: [cost-capacity/semantic-threshold, cost-capacity/gateway-latency-budget]
updated: 2026-11-03
---

Hace seis meses un router en cascada recortó la factura a más de la mitad sin pérdida medible de calidad. Desde entonces la tasa de escalaciones subió de 8 a 22 por ciento, y un sales engineer reporta que la demo de un competidor ahora responde mejor que tu producto. Diagnostícalo.

## Respuesta corta

El tráfico derivó y el router no. Su clasificador aprendió la mezcla de preguntas de hace seis meses, los usuarios ahora hacen preguntas más largas y difíciles, y el primer pase del modelo barato falla su propia comprobación de confianza más seguido, que es lo que registra la tasa de escalaciones al alza. La calidad cayó en silencio en las solicitudes que no se escalaban. Pon un gate de calidad online en cada ruta, reentrena el clasificador con el tráfico actual, y trata una tasa de escalaciones por encima de ~30 por ciento como prueba de que el modelo barato está sobre-enrutado.

## Respuesta completa

### El modo de falla contra el que advierte la lección

Una ruta envía una gran porción del tráfico a un modelo más débil. Con los meses la distribución de tareas se mueve: los usuarios se vuelven más exigentes y hacen preguntas más largas. El router no se da cuenta, porque su clasificador fue entrenado con el trimestre anterior. La calidad cae unos cuantos puntos en tareas de reasoning, nadie se queja lo suficientemente fuerte, y el equipo se entera por un benchmark de la competencia. Los números de la lección para el patrón: 40 por ciento enrutado a lo barato, una caída de 3 a 5 por ciento de calidad, desapercibida durante un trimestre.

### Tres causas de una tasa de escalaciones al alza

1. **Desplazamiento de distribución.** Más prompts largos y más preguntas de varios pasos. La señal de longitud de la lección dice que los prompts por encima de 4K tokens a menudo necesitan el modelo frontier, y los prompts por debajo de 500 tokens usualmente no. Si la mezcla subió, más primeros pases fallan.
2. **El modelo barato cambió.** Una actualización del proveedor detrás del mismo alias, o un bump de versión de rutina, mueve la señal de confianza y el comportamiento de rechazo.
3. **Umbrales viejos.** El corte de confianza y el conjunto de embeddings de preguntas conocidamente difíciles se ajustaron sobre tráfico viejo.

Cada causa tiene su propia corrección: reentrena el clasificador con tráfico etiquetado reciente, fija la versión del modelo y registra el modelo servido en cada llamada, y refresca el conjunto difícil y el corte con un eval nuevo.

### Gates sobre tráfico vivo

La lección pone gates a las rutas con señales vivas, no con el conjunto offline:

- pulgares arriba y abajo por ruta;
- un evaluador automatizado sobre una muestra held-out del 5 por ciento por ruta;
- la tasa de escalaciones, donde una cascada que eleva más del 30 por ciento de los requests está sobre-enrutando;
- la tasa de rechazos por ruta.

### Lo que cuesta la cascada ahora

El patrón de cascada fue diseñado para ~1.2 veces la latencia mediana y ~2 veces en la porción escalada, con cerca del 10 por ciento escalado. Al 22 por ciento escalado, una quinta parte de los requests paga por dos llamadas a modelo y el camino lento, así que el ahorro se encogió mientras la calidad caía.

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué el eval offline no atrapó la pérdida? Esperado: el conjunto de eval se construyó con la distribución vieja. Pontúa el modelo con preguntas que los usuarios ya no hacen.
- **Nivel 3:** ¿Qué métrica online da el aviso más temprano? Esperado: la tasa de escalaciones por ruta. Sube cuando el modelo barato falla su propia comprobación de confianza más seguido, antes de que los pulgares o una muestra del evaluador muestren la pérdida.
- **Nivel 4:** El proveedor actualizó el modelo barato detrás del mismo alias. ¿Cómo lo sabes? Esperado: un cambio abrupto en escalaciones o scores del evaluador en una fecha sin deploy por tu parte. Fija la versión del modelo y registra el modelo servido en cada llamada.
- **Nivel 4:** ¿Dónde pones la alarma de la tasa de escalaciones? Esperado: cerca del objetivo de diseño, ~10 por ciento escalado para el patrón de cascada, con el 30 por ciento de la lección como línea dura de sobre-enrutamiento.

## Respuestas equivocadas

- "El modelo barato empeoró, cámbialo." Posible, y el primer sospechoso es el clasificador viejo del router contra tráfico que derivó.
- "La calidad está bien, el score del eval no se movió." El conjunto de eval viene de la distribución vieja y no puede ver las preguntas nuevas.
- "Sube el corte de confianza para que más vaya al modelo frontier." Eso recompra calidad a un costo sin encontrar la causa. Reentrena el router y ponle un gate online.

## Enseñado en

La [lección de model routing](../../../phases/17-infrastructure-and-production/16-model-routing/) nombra la deriva del modelo barato y los gates de calidad online que la atrapan.