---
id: stream-fails-after-200
title: Half an answer and then silence
card: production-mlops
kind: debug
level: 2
roles: [ai-evaluation-reliability-engineer, applied-ai-engineer, inference-engineer]
rounds: [debugging, coding]
tags: [sse, streaming, error-handling, demo]
minutes: 8
lessons: [phases/17-infrastructure-and-production/29-model-demo-interfaces]
manuals: []
practice: []
cheatsheet: [production-llm-app]
related: [production-mlops/checks-in-order-of-cost]
updated: 2026-11-03
---

Tu demo streamea tokens a la página por server-sent events. Los usuarios reportan que la página a veces muestra media respuesta y luego se detiene, sin mensaje. El registro del servidor muestra una excepción del modelo en exactamente esas requests. ¿Por qué el usuario no ve nada, y cómo arreglas el protocolo?

## Respuesta corta

El servidor envía la línea de status con status 200 antes del primer token. Cuando el modelo falla después de eso, el status no puede cambiar, así que el cliente ve un flujo que termina temprano y nada más. Envía un evento `error` dentro del flujo, y haz que la página muestre ese evento como un error. Además detén el generador cuando el cliente se desconecta, para que una pestaña cerrada detenga el modelo.

## Respuesta completa

### El problema del protocolo

Una respuesta streameada tiene una línea de status, y sale primero. Cada token después de ella es un fragmento del cuerpo. Una excepción en el generador después del primer token no puede convertir un 200 en un 500. La conexión se cierra, y la página no tiene manera de distinguir una respuesta corta de una falla.

### El arreglo en la lección

El generador del flujo atrapa la excepción y produce un evento más:

```text
event: error
data: {"code":"model_error","message":"...","hint":"...","request_id":"..."}
```

Luego retorna. La página lee cada frame y maneja tres nombres de evento: `token` añade texto, `done` termina la solicitud y muestra los totales, y `error` muestra el mensaje y la pista. El error lleva un identificador de solicitud, así que un reporte de usuario se mapea a un registro de log sin almacenar ninguna entrada.

### Dos detalles que lo hacen sostener

- La página bufferiza los bytes entrantes y corta frames en la línea en blanco, porque un fragmento de red puede terminar en medio de un evento. Un analizador que trate cada fragmento como un evento se rompe en respuestas largas.
- `json.dumps` escapa una newline dentro de un string, así que cada evento tiene una línea de data. Una newline cruda dentro de la data terminaría el evento temprano.

### Detén el modelo cuando el usuario se va

Cuando el usuario cierra la pestaña, el próximo write falla con un broken pipe. El controlador lo atrapa y cierra el generador, así que el modelo se detiene y la solicitud no cuesta nada más. La lección también fija un socket timeout en la clase del controlador, para que un cliente que deja de enviar no sostenga un thread del servidor.

### Registra la falla

El request handler registra una línea de log por cada solicitud en su bloque `finally`, con la ruta, el status, el código de error, la latencia y la longitud de entrada. Un flujo que falló con un evento de error aparece allí con su código, así que las fallas son contables.

## Preguntas de seguimiento

- **Nivel 2:** ¿Por qué el servidor no puede enviar un 500 cuando el modelo falla a mitad? Esperado: la línea de status salió antes del primer token, y una respuesta tiene un status.
- **Nivel 2:** Un usuario cierra la pestaña a mitad. ¿Qué debería hacer el servidor? Esperado: el write falla con un broken pipe, el controlador cierra el generador, y el modelo se detiene.
- **Nivel 3:** ¿Por qué la página bufferiza los bytes en vez de analizar cada fragmento como un evento? Esperado: un fragmento puede terminar en medio de un evento, así que el lector conserva el texto parcial hasta que llega la línea en blanco.
- **Nivel 3:** ¿Qué va en el evento de error además del mensaje? Esperado: un código estable que los tests puedan comparar, una pista con una acción, y el identificador de solicitud que une el reporte con un registro de log.

## Respuestas incorrectas

- "Bufferiza toda la respuesta y devuelve JSON en vez de eso." Eso remueve el streaming, y el usuario espera el último token en cada solicitud.
- "Envía el texto de error como otro token." La página no puede distinguir un error de la salida del modelo, y el evento done nunca llega.
- "Reintenta la request en el servidor cuando el modelo falle." El usuario ya tiene media respuesta. Un reintento duplica la salida y duplica el costo.

## Enseñado en

La [lección de interfaces de demo de modelos](../../../phases/17-infrastructure-and-production/29-model-demo-interfaces/) escribe el stream de eventos a mano y envía el evento de error después de la línea de status.