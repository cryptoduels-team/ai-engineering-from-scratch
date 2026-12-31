---
id: public-demo-controls
title: Put a model demo behind a public link safely
card: system-design
kind: design
level: 2
roles: [applied-ai-engineer, ai-developer-relations-engineer, forward-deployed-ai-engineer]
rounds: [system-design]
tags: [demo, rate-limit, token-bucket, validation, privacy]
minutes: 15
lessons: [phases/17-infrastructure-and-production/29-model-demo-interfaces]
manuals: []
practice: []
cheatsheet: [production-llm-app]
related: [system-design/demo-to-product-signals, system-design/streaming-and-fallback]
updated: 2026-11-03
---

Un revisor y un cliente quieren probar tu modelo desde un enlace, en un teléfono, sin tu notebook. Cada llamada al modelo cuesta dinero. Diseña la demo: el contrato de entrada, el orden de los chequeos, los controles para un enlace público, y lo que al log se le permite guardar.

## Respuesta corta

Escribe el contrato primero: una cadena de 1 a 500 caracteres sin caracteres de control, una llamada al modelo con costo conocido, y una salida que incluye un error JSON con una pista. Corre los chequeos en orden de costo: tamaño del cuerpo, access token, token bucket por cliente, validación de entrada, tope diario, y solo entonces la llamada al modelo. Devuelve un código de error estable con un mensaje, una pista y un identificador de solicitud, y registra la ruta, el status, la latencia y la longitud de la entrada con un hash con clave del cliente, nunca el texto ni la dirección.

## Respuesta completa

### El contrato

| Parte | Pregunta | Respuesta en la lección |
|---|---|---|
| Entrada | Qué tipo, tamaño y caracteres | Una cadena de 1 a 500 caracteres, sin caracteres de control |
| Llamada al modelo | Cuánto tarda y cuánto cuesta | Latencia y costo conocidos por llamada |
| Salida | Qué ve el usuario en éxito y en falla | Una etiqueta y una respuesta, o un error JSON con una pista |

Un notebook no tiene límite en ninguna parte. La demo fija uno en cada una, y el servidor lo aplica a cada cliente, porque cualquier cliente puede saltarse la página.

### Chequeos en orden de costo

1. Lee el content length y rechaza un cuerpo de más de 4,096 bytes antes de leerlo.
2. Comprueba el access token cuando se requiere uno.
3. Toma un token del bucket del cliente; rechaza con 429 y un encabezado `Retry-After` cuando está vacío.
4. Analiza y valida el cuerpo: objeto JSON, texto presente, dentro del límite, sin caracteres de control, con 422 para un campo malo.
5. Carga el tope diario; rechaza con 503 y `Retry-After` cuando el presupuesto del día está gastado.
6. Llama al modelo.

Una petición mala se detiene en el primer chequeo fallido y cuesta casi nada. El paso pagado va al final, así que solo las solicitudes válidas cuentan contra el tope.

### Controles una vez que el enlace es público

| Riesgo | Control |
|---|---|
| Un cliente inunda | Un token bucket por cliente: una capacidad para ráfagas, una tasa de recarga para la carrera larga |
| Desconocidos encuentran el enlace | Un access token opcional en la cabecera de autorización |
| El costo total crece | Un tope de uso diario sobre todos los clientes, contado en ventanas de 86,400 segundos |
| Entrada grande u extraña | Límite de body, límite de texto, chequeo de caracteres de control |
| Los registros guardan entrada privada | Registros con la longitud de la entrada y un hash con clave del cliente |

Un rate limit controla cada cliente y no el total; cien clientes educados aún pueden gastar el presupuesto, que es para lo que sirve el tope.

### Errores sobre los que un usuario puede actuar

Cada error tiene la misma forma: un `code` estable para clientes y pruebas, un `message` con los números que el usuario necesita, una `hint` con una acción, y un `request_id` que une un reporte de usuario con un registro de log. Un stack trace no hace ninguno de esos trabajos para un extraño.

### Feedback y streaming

La página deshabilita el botón mientras corre una solicitud, muestra el tiempo transcurrido, y muestra el tiempo al primer token cuando llega, para que el usuario distinga un modelo lento de una página rota y no vuelva a clickar. Los tokens fluyen como server-sent events sobre un cuerpo POST, no una URL GET, así que la entrada nunca aterriza en un access log.

### Qué guarda el log

Ruta, status, código de error, latencia y longitud de entrada, más un hash con clave de la dirección del cliente para conteos por cliente. Nunca el texto de entrada, nunca la ruta cruda, nunca la dirección. La página les dice a los usuarios qué se guarda.

## Seguimientos

- **Nivel 2:** ¿Por qué el tope diario corre después de la validación y no antes? Esperado: para que solo las solicitudes válidas cuenten contra el presupuesto; una solicitud rechazada no debería gastarlo.
- **Nivel 2:** Detrás de un proxy inverso toda petición tiene la dirección del proxy. ¿Qué se rompe? Esperado: todos los usuarios comparten un bucket; lee la dirección del cliente de una cabecera que solo tu proxy fija y confía en él desde ninguna otra parte.
- **Nivel 3:** ¿Por qué enviar la entrada en un cuerpo POST en vez de la URL para el event stream? Esperado: los servidores y proxies escriben las URLs en los access logs, así que un GET guardaría texto del usuario.
- **Nivel 3:** Un framework construye la página por ti. ¿Qué controles siguen siendo tu trabajo? Esperado: el rate limit, el tope de costo y la privacidad del log; los frameworks ahorran trabajo en el formulario y el streaming, no en los riesgos de un enlace público.

## Respuestas equivocadas

- "Valida en el navegador con un atributo de longitud máxima." El navegador solo ayuda a usuarios honestos; el servidor repite cada chequeo.
- "Un rate limit por cliente basta para controlar el costo." Acota cada cliente, no la suma; el tope diario acota el total.
- "Registra la solicitud completa para poder debugear reportes." El log guarda entonces texto de usuario y direcciones; un request id une un reporte con un registro sin ninguno de los dos.

## Enseñado en

La [lección de interfaces de demo de modelos](../../../phases/17-infrastructure-and-production/29-model-demo-interfaces/) da el contrato, los chequeos ordenados, el token bucket, el tope de uso y el log privado.