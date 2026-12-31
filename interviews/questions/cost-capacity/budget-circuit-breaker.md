---
id: budget-circuit-breaker
title: Controls that stop a bug from spending the month
card: cost-capacity
kind: design
level: 2
roles: [applied-ai-engineer, forward-deployed-ai-engineer, ai-data-engineer]
rounds: [system-design, design-review]
tags: [budget, circuit-breaker, rate-limiting, finops]
minutes: 10
lessons: [phases/11-llm-engineering/11-caching-cost, phases/17-infrastructure-and-production/27-finops-llms]
manuals: []
practice: []
cheatsheet: [llm-cost-caching]
related: [cost-capacity/cost-per-outcome]
updated: 2026-11-03
---

El mes pasado un bug en un bucle de reintento gastó todo el presupuesto mensual de modelos en dos días, y nadie lo vio hasta la factura. Diseña los controles que detengan el próximo, con sus umbrales y qué hace cada umbral.

## Respuesta corta

Pon un rastreador de costo en cada llamada y una escalera de umbrales encima. Al 70 por ciento del presupuesto alerta, al 85 por ciento estrangula para que cada solicitud vaya al modelo más barato, y al 95 por ciento detén para que solo se sirvan respuestas almacenadas en caché y se rechacen las llamadas nuevas. Delante de la escalera, agrega un rate limit y un tope de gasto diario por tenant, y un kill switch que pausa un tenant cuyo gasto salte mucho por encima de su propio historial.

## Respuesta completa

### El rastreador

Cada llamada registra el timestamp, el modelo, los tokens de entrada y salida, la latencia, el costo calculado, el usuario, el estado del cache y la categoría de la solicitud. El total acumulado contra el presupuesto mensual es la entrada de cada control de abajo. Una comprobación que corre cada noche es demasiado lenta, porque un bucle de reintento gasta el presupuesto de un día en minutos.

### La escalera de presupuesto

| Porción gastada | Acción |
|---|---|
| 70 por ciento | enviar una alerta |
| 85 por ciento | Estrangular: enrutar cada solicitud al modelo más barato |
| 95 por ciento | Detener: servir solo respuestas almacenadas en caché, rechazar requests nuevos |

Cada paso compra tiempo para el siguiente. La alerta da a la gente oportunidad de actuar, el estrangulamiento mantiene el servicio arriba con menor calidad mientras el gasto se frena, y la parada protege el presupuesto cuando nadie actuó.

### La escalera por tenant

La lección de FinOps da tres controles por tenant para un producto multi-tenant:

1. Un rate limit de 2 a 3 veces el pico esperado, con un estado de rate-limit y una cabecera de reintento. El tenant siente fricción y no recibe una factura sorpresa.
2. Un tope de gasto diario de 1.5 a 3 veces el techo contratado. Cruzarlo aprieta el rate limit y alerta a customer success.
3. Un kill switch cuando el z-score del gasto contra la línea base del propio tenant pasa 4. Pausa el tenant y busca al on-call.

El z-score importa porque los tenants difieren por órdenes de magnitud. Un monto fijo es ruido para un tenant grande y un mes de presupuesto para uno pequeño.

### Prueba la escalera

El ejercicio de la lección de caching simula 1,000 requests contra un presupuesto de 1.00 dólares y revisa que cada umbral se dispare. Su ejercicio de proyección pronostica el mes desde el promedio móvil de 7 días y alerta cuando la proyección excede el presupuesto en más de 20 por ciento. Ambos pertenecen a la suite de tests, porque un circuit breaker que nunca se disparó a propósito es una esperanza.

### Dónde corre

En el gateway, por donde pasa cada llamada. Un control que vive en una aplicación se pierde la aplicación que tiene el bug.

## Preguntas de seguimiento

- **Nivel 2:** ¿Por qué tres umbrales y no una parada dura única? Esperado: la alerta da tiempo a la gente, el estrangulamiento compra más tiempo con menor calidad, y la parada protege el presupuesto. Una parada dura sorprende a los usuarios sin aviso.
- **Nivel 3:** ¿Qué cambia para los usuarios durante el paso de estrangulamiento? Esperado: la calidad, porque cada solicitud va al modelo más barato. El servicio sigue arriba mientras el gasto se frena.
- **Nivel 3:** ¿Por qué el kill switch es relativo al historial del tenant? Esperado: los tenants difieren por órdenes de magnitud. Un z-score atrapa un salto para un tenant pequeño e ignora un día normal para uno grande.
- **Nivel 4:** El bug de reintento gastó el presupuesto en dos días. ¿Qué control se dispara primero? Esperado: el tope de gasto diario o el kill switch de z-score se disparan el primer día. La escalera mensual solo habría advertido al 70 por ciento.

## Respuestas equivocadas

- "Fija un límite duro en el proveedor y quédate ahí." El límite del proveedor detiene a todos los tenants a la vez sin aviso. La escalera degrada primero y aísla al tenant.
- "Basta una alerta al canal del equipo." El incidente es un bug de noche. El estrangulamiento y la parada actúan sin una persona.
- "Revisa el presupuesto cada noche." Un bucle de reintento gasta el presupuesto de un día en minutos. El rastreador tiene que correr en cada llamada.

## Enseñado en

La [lección de caching y costo](../../../phases/11-llm-engineering/11-caching-cost/) fija los tres umbrales de presupuesto, y la [lección de FinOps](../../../phases/17-infrastructure-and-production/27-finops-llms/) agrega la escalera de aplicación por tenant.