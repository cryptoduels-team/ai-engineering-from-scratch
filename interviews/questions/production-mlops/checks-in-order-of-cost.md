---
id: checks-in-order-of-cost
title: Order the checks before a paid model call
card: production-mlops
kind: design
level: 2
roles: [applied-ai-engineer, inference-engineer, ai-evaluation-reliability-engineer]
rounds: [system-design, design-review]
tags: [rate-limiting, validation, http-status, demo]
minutes: 10
lessons: [phases/17-infrastructure-and-production/29-model-demo-interfaces]
manuals: []
practice: []
cheatsheet: [production-llm-app]
related: [production-mlops/stream-fails-after-200]
updated: 2026-11-03
---

Estás por compartir un link público a una demo de modelos. Cada solicitud que llega al modelo cuesta dinero. Diseña la secuencia de verificaciones que pasa una solicitud antes de que el modelo corra, y da el status HTTP de cada rechazo.

## Respuesta corta

Corre las verificaciones baratas primero y el paso pagado al final. Rechaza un cuerpo demasiado grande desde su header `Content-Length` antes de leerlo, revisa el access token, toma un token del bucket de rate del cliente, analiza y valida el JSON, cobra el tope de uso diario, y solo entonces llama al modelo. Cada rechazo devuelve un error JSON con un código estable, un mensaje y una pista, y los statuses en ese orden son 413, 401, 429, 422 y 503.

## Respuesta completa

### Por qué importa el orden

Una solicitud mala se detiene en la primera verificación que falla, y esa verificación debería costarle casi nada al servidor. La llamada al modelo es el único paso que cuesta dinero, así que viene al final. El navegador puede repetir algunas verificaciones con `maxlength` y `required`, pero esas ayudan solo a los usuarios honestos. Cualquier cliente puede enviar una solicitud sin la página, así que el servidor repite cada verificación.

### La secuencia

| Paso | Rechazo | Status |
|---|---|---|
| la ruta existe | endpoint desconocido | 404 |
| `Content-Length` presente y numérico | faltante, o no es un número | 411, 400 |
| tamaño del cuerpo bajo el límite | más de 4,096 bytes, rechazado antes de la lectura | 413 |
| el cuerpo llega a tiempo | el cliente deja de enviar | 408 |
| access token, cuando está configurado | faltante o incorrecto | 401 |
| token bucket por cliente | bucket vacío, con `Retry-After` | 429 |
| content type y objeto JSON | tipo equivocado, o no es un objeto | 415, 400 |
| campos | faltantes, vacíos, demasiado largos, caracteres de control | 422 |
| tope de uso diario | el presupuesto del día está gastado, con `Retry-After` | 503 |
| llamada al modelo | | 200 |

El tope se cobra después de la validación, para que solo las solicitudes válidas cuenten contra el día.

### La shape del error

Cada rechazo tiene el mismo body JSON: un `code` que el código del cliente y los tests comparan, un `message` que enuncia el hecho con sus números, un `hint` con una acción, y un `request_id` que une un reporte de usuario con un registro de log.

### Dos límites, no uno

El token bucket acota a cada cliente: una capacidad para la ráfaga y una tasa de recarga para el largo plazo. No acota el total. Cien clientes que cada uno se queda bajo el límite aún pueden gastar todo el presupuesto, así que el tope de uso cuenta todas las llamadas al modelo en un día y rechaza después de un número fijo.

### Detrás de un proxy

La clave del bucket es la dirección del cliente. Detrás de un reverse proxy cada solicitud llega desde el proxy, así que todos los clientes comparten un bucket. Lee la dirección del cliente desde la cabecera que tu propio proxy fija, y confía en ese header solo desde el proxy.

### Registra cada solicitud

Un registro por solicitud, en el bloque `finally`, incluyendo las rechazadas: la ruta, el status, el código de error, la latencia y la longitud de entrada. La dirección del cliente se vuelve un hash con clave. El texto nunca se almacena, y la página lo dice.

## Preguntas de seguimiento

- **Nivel 2:** ¿Por qué el tope de uso viene después de las verificaciones de campos? Esperado: para que solo las solicitudes válidas cuenten contra el total del día.
- **Nivel 2:** ¿Por qué rechazar por la cabecera antes de leer el cuerpo? Esperado: detiene una subida grande antes de que el servidor gaste memoria y tiempo en ella.
- **Nivel 3:** Detrás de un reverse proxy un usuario pesado pone a todos con rate limit. ¿Por qué? Esperado: cada solicitud llega desde la dirección del proxy, así que todos los clientes comparten un bucket. Lee la dirección del cliente desde la cabecera del proxy, y confía en él solo desde el proxy.
- **Nivel 3:** ¿Qué hace el servidor con un cuerpo rechazado antes de responder 413? Esperado: lee y descarta hasta 64 KiB, porque un close con datos sin leer puede disparar un reset TCP y el cliente pierde la respuesta.

## Respuestas incorrectas

- "Valida el texto primero, luego revisa el tamaño." Leer el cuerpo antes de la verificación de tamaño gasta el costo que la verificación existe para evitar.
- "Un rate limit basta, sáltate el tope." Un límite por cliente acota a cada cliente. Cien clientes bajo el límite aún gastan todo el presupuesto.
- "Devuelve 500 con el stack trace, los desarrolladores pueden leerlo." Un desconocido no puede actuar sobre un stack trace. Un error necesita un código, un hecho y una próxima acción.

## Enseñado en

La [lección de interfaces de demo de modelos](../../../phases/17-infrastructure-and-production/29-model-demo-interfaces/) ordena las verificaciones por costo y define la shape del error, el token bucket y el tope de uso.