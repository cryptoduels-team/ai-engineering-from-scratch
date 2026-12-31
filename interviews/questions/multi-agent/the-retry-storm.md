---
id: the-retry-storm
title: A payment failure took the inventory service down
card: multi-agent
kind: debug
level: 3
roles: [agentic-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [debugging, system-design]
tags: [retry-storm, circuit-breaker, cascading-failure, retry-budget, mast]
minutes: 12
lessons: [phases/16-multi-agent-and-swarms/23-failure-modes-mast-groupthink]
manuals: []
practice: []
cheatsheet: [agent-failure-modes, multi-agent]
related: [multi-agent/a-worker-died-mid-run]
updated: 2026-11-03
---

Un servicio de pagos empieza a fallar cerca del 10 por ciento de sus solicitudes. En minutos el servicio de inventario, que nunca había fallado, cae, y los order agents que llaman a ambos se estancan. El servicio de pagos mismo se recuperó solo. Explica la cadena, nombra la familia del fallo, y di qué agregas para que no pueda repetirse.

## Respuesta corta

Esto es una tormenta de retries, un fallo de confiabilidad en cascada. El order agent reintentó cada pago fallido, cada retry corrió un chequeo nuevo de inventario, inventario vio el doble de su carga normal y empezó a hacer timeout, cada order luego reintenta también el chequeo de inventario, e inventario vio diez veces su carga y se cayó. El arreglo es clásico: un circuit breaker en cada llamada saliente que abre cuando la tasa de error downstream pasa un umbral y sirve un resultado almacenado en caché o default, más un presupuesto de retry con tope por solicitud.

## Respuesta completa

### La cadena

```text
payment fails about 10 percent of requests
  -> the order agent retries payment, with backoff but no cap
  -> each retry runs a new order-inventory check
  -> inventory sees about twice its normal load
  -> inventory starts to time out
  -> every order retries the inventory check
  -> inventory sees about ten times its normal load
  -> the cluster goes down
```

Nada en la cadena es un error del modelo. Es un fallo de coordinación entre componentes cuya lógica de retry se escribió componente por componente.

### La familia

La taxonomía de la lección coloca esto bajo fallos de confiabilidad en cascada, uno de los cinco patrones donde los agents amplifican los errores de otros. Va junto a la monocultura, la conformidad, la falta de un modelo de las creencias de los otros, y el compromise drift. De todas las mitigaciones de la taxonomía, el circuit breaker es de las pocas que se toman de los sistemas distribuidos sin cambiarla.

### El breaker

| Estado | Comportamiento |
|---|---|
| Closed | Las llamadas pasan, y el breaker registra cada resultado en una ventana |
| Open | Las llamadas se rechazan y se sirve un resultado almacenado en caché o default, hasta que pase un cooldown |
| Half-open | Una llamada sonda pasa; un éxito cierra el breaker y un fallo lo reabre |

El valor predeterminado de envío de la lección es abrir a una tasa de error de 5 a 10 por ciento. En la simulación de la lección el breaker acota la amplificación: el conteo de éxitos puede bajar, y el downstream sobrevive.

### El presupuesto de retries

Un breaker protege al callee. Un presupuesto de retries por solicitud protege al sistema de quien hace la llamada: un número fijo de intentos, tras el cual la solicitud falla y el fallo se registra. Los reintentos sin tope son la tormenta.

### Detectalo antes

La tasa de retry es uno de los proxies de fallo lento que lista la lección, junto con la tasa de acuerdo, la distribución de longitudes de salida y la distancia de edición entre versiones de agents. Un agent de detección que vigila un spike de retries nombra el patrón antes de que inventario se caiga.

## Seguimientos

- **Nivel 3:** ¿Por qué falla el servicio de inventario cuando el que tiene errores es pagos? Esperado: el bucle de retry del order agent re-ejecuta el chequeo de inventario en cada retry de pago, así que la carga de inventario rastrea los fallos de pagos.
- **Nivel 3:** ¿Qué sirve el breaker mientras está abierto? Esperado: un resultado almacenado en caché o default sobre el que el order agent puede actuar en modo degradado, así que el usuario recibe una respuesta más lenta en vez de ninguna.
- **Nivel 4:** ¿Dónde pertenece el umbral del breaker, y quién es su dueño? Esperado: en la configuración de quien hace la llamada por servicio downstream, propiedad del equipo que corre a quien hace la llamada, y revisado cuando cambia la tasa de error normal de la dependencia.
- **Nivel 4:** ¿Cómo pruebas el arreglo sin un incidente en producción? Esperado: un simulador que inyecta una tasa de fallo del 10 por ciento downstream y mide las llamadas totales con y sin el breaker, como hace la lección.

## Respuestas incorrectas

- "Agrega backoff exponencial a los retries de pagos." El backoff ralentiza la tormenta y no la acota, y el chequeo de inventario aun corre en cada retry.
- "Escala el servicio de inventario para absorber el pico." El pico es diez veces lo normal y está hecho de retries desperdiciados, y escalar paga la tormenta en vez de detenerla.
- "Esto es un problema del modelo, así que mejora el prompt del agent." Ninguna decisión del modelo está en la cadena, y un prompt no puede ver la tasa de error de un servicio downstream.

## Enseñado en

La [lección de failure modes](../../../phases/16-multi-agent-and-swarms/23-failure-modes-mast-groupthink/) simula la tormenta de retries con y sin el circuit breaker.