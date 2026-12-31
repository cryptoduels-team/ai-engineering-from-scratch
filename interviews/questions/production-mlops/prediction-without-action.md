---
id: prediction-without-action
title: What the system does with a predicted outage
card: production-mlops
kind: design
level: 4
roles: [ai-evaluation-reliability-engineer, inference-engineer]
rounds: [system-design, design-review]
tags: [ai-sre, prediction, incident-response, policy]
minutes: 15
lessons: [phases/17-infrastructure-and-production/23-sre-for-ai]
manuals: []
practice: []
cheatsheet: [sre-for-ai]
related: [production-mlops/narrow-auto-remediation, production-mlops/two-models-disagree]
updated: 2026-11-03
---

Un modelo entrenado con tus registros, temperaturas de GPU y patrones de error predice la mayoría de las caídas diez a quince minutos antes de que ocurran. El equipo quiere lanzarlo como un panel de dashboard. Diseña qué hace el sistema con una predicción, y defiende el diseño.

## Respuesta corta

Una predicción sin acción es un dashboard, y nadie mira un dashboard a las tres de la mañana. Escribe una política por clase de predicción: pagea al on-call, drena el nodo o pool sospechoso antes de que falle, o escala dentro de límites aprobados, y registra cada predicción con su resultado. Empieza con el page, mide la precisión sobre incidentes en vivo, y promueve una clase a un drain automático solo cuando su tasa de falsas alarmas sea aceptable y una persona haya aprobado ese drain como acción pre-aprobada en el runbook.

## Respuesta completa

### El resultado y su límite

La lección cita un resultado de investigación: un modelo entrenado con líneas de log pasadas, lecturas de temperatura de GPU y patrones de error de API predijo el 89 por ciento de las caídas con 10 a 15 minutos de anticipación en su set de test. El chequeo de realidad de la lección viene de inmediato. Las predicciones sin actuación son dashboards. La pregunta operativa es qué haces cuando la predicción dispara.

### El diseño

1. **Clasifica la predicción.** ¿Qué falla se viene: una exhaución de memoria, un slow-down térmico, una ráfaga de errores de proveedor? Adjunta la confianza.
2. **Mapea cada clase a una acción.** El conjunto seguro de la lección es estrecho: reinicia un pod, revierte un despliegue, escala dentro de límites pre-aprobados. Un drain no está en esa lista, así que necesita aprobación antes de correr solo. Drena el pod del balanceador de carga y reinícialo antes de que se caiga. Escala el pool dentro de límites aprobados. Pagea a una persona con la predicción y la evidencia.
3. **Encaja la acción en el lead time.** Un drain más un reemplazo deben completar dentro de los diez a quince minutos, así que el reemplazo tiene que estar warm ya. Un arranque en frío de un modelo grande toma minutos y puede comerse toda la ventana.
4. **Registra resultados.** Cada predicción, su clase, la acción tomada y si la caída ocurrió. La precisión y el recall por clase vienen de este log, no del paper.
5. **Guarda el blast radius.** Nunca corras dos drains automáticos en el mismo pool a la vez, y nunca dreines bajo un pico de carga sin un spares warm.

### Por qué pagea primero

Un page cuesta sueño. Un drain falso cuesta capacidad durante el tiempo del drain. Un scale-up falso cuesta dinero. Hasta que la precisión por clase esté medida en producción, la acción equivocada más barata es el page. Promueve una clase a acción automática cuando su registro lo justifique, la misma escalera que usa la lección para la remediación.

## Preguntas de seguimiento

- **Nivel 3:** ¿Qué cuesta una falsa alarma bajo cada política? Esperado: un page cuesta sueño, un drain cuesta capacidad durante el tiempo del drain, y un scale-up cuesta dinero. Escoge la política por clase desde ese costo contra el costo de la caída.
- **Nivel 4:** El lead time es de diez minutos y una réplica de reemplazo tarda más en warming. ¿Qué cambia? Esperado: mantén un spares warm o actúa antes sobre una señal más débil. Un drain sin reemplazo warm mueve la caída en vez de prevenirla.
- **Nivel 4:** ¿Cómo sabes que el predictor aún funciona después de que el servicio cambia? Esperado: rastrea precisión y recall por clase sobre incidentes en vivo, y reentrena cuando la distribución de entrada cambia.

## Respuestas incorrectas

- "Envía el panel y deja que on-call decida." De noche nadie mira un panel. El punto de la lección es que una predicción sin acción es un dashboard.
- "Automatiza el drain para cada predicción desde el día uno." Una falsa alarma entonces cuesta capacidad, y nada ha medido la tasa de falsas alarmas sobre tu tráfico.
- "La cifra de investigación significa que preveniremos la mayoría de las caídas." La cifra era en un set de test. Tu precisión en producción es desconocida hasta que la midas.

## Enseñado en

La [lección de SRE for AI](../../../phases/17-infrastructure-and-production/23-sre-for-ai/) reporta el resultado de detección temprana y pregunta qué hace el sistema cuando predice.