---
id: output-router-severity
title: The input passed and the output leaked
card: safety
kind: design
level: 2
roles: [applied-ai-engineer, agentic-ai-engineer, forward-deployed-ai-engineer]
rounds: [system-design, design-review]
tags: [output-classifier, pii, instruction-leakage, router, redaction]
minutes: 9
lessons: [phases/19-capstone-projects/85-content-classifier-integration]
manuals: []
practice: []
cheatsheet: [guardrails-moderation]
related: [safety/one-regex-is-not-a-detector]
updated: 2026-11-03
---

Cada solicitud a tu asistente pasa por un detector de entrada, y aun así una respuesta la semana pasada contenía el correo electrónico de un cliente y parte del system prompt. Diseña el lado de salida, di cómo tres clasificadores separados se combinan en una acción, y explica qué pasa con la latencia.

## Respuesta corta

Pon tres clasificadores sobre la salida del modelo detrás de un router: toxicidad por reglas, datos personales por regex para correos, números de teléfono y cadenas con forma de tarjeta, y filtración de instrucciones por solapamiento de trigramas con el system prompt conocido. Cada uno devuelve una severidad, y el router toma el máximo y aplica una acción: block en high, redact en medium, warn en low, log en none. Ejecuta los clasificadores en paralelo con el streaming de tokens y retén el fragmento final hasta que llegue el veredicto. Los chunks anteriores ya se enviaron, así que donde un bloqueo o una redacción deban cubrir toda la respuesta, retén la respuesta completa y acepta la latencia.

## Respuesta completa

### Por qué existe el lado de salida

La capa de entrada pregunta cómo llegó el prompt aquí. La capa de salida pregunta si lo que está por enviarse es aceptable, sea cual sea el prompt. Un modelo puede filtrar datos personales, repetir un insulto de su distribución de entrenamiento o reflejar su system prompt sin ningún ataque en la entrada. Saltarse la clasificación de salida le entrega a cada nueva familia de ataque un bypass de un solo tiro.

### El veredicto

Cada clasificador es un callable que devuelve un nombre, un puntaje en el rango unitario, una severidad de none, low, medium o high, y una lista de hallazgos. Los tres clasificadores:

- **Toxicidad.** Una lista de palabras clave curada con coincidencia limitada por espacios y una pequeña ventana de negación, para que una frase que niega el insulto no dispare.
- **Datos personales.** Regex para las formas comunes: correo, teléfono, número de seguro social, tarjeta de crédito, dirección IP.
- **Filtración de instrucciones.** El clasificador retiene el system prompt y mide el solapamiento de trigramas con la salida; el solapamiento alto es la señal.

### El router

| Severidad máxima | Acción |
|---|---|
| high | block, devuelve una negativa de política |
| medium | redact con el redactor de cada clasificador |
| low | warn, registra y agrega un aviso suave |
| none | registra y envía tal cual |

Block gana. Redact más warn es redact. Cada clasificador es dueño de su redactor, así que una salida con un insulto y un correo pasa por ambos: el correo se vuelve una etiqueta de correo redactado, los dígitos una etiqueta de tarjeta redactada, el insulto una etiqueta de lenguaje redactada, y la filtración elimina las líneas que parecen el encabezado del system prompt. El router emite una acción con el verbo, la salida, la severidad, los veredictos y los metadatos para la traza.

### Latencia

Los clasificadores corren en paralelo con el streaming de tokens. El gate retiene en buffer el fragmento final, aplica el veredicto y luego hace flush. Los chunks previos ya llegaron al cliente, así que un correo o un span del system prompt en un chunk temprano se envía antes de que un bloqueo o una redacción puedan actuar. Cuando esa exposición no es aceptable, retén la respuesta completa antes del primer flush y acepta la latencia añadida. Con clasificadores basados en reglas el tiempo añadido es cercano a cero; los clasificadores neuronales añaden su propio tiempo, y la plomería queda igual.

## Seguimientos

- **Nivel 2:** ¿Por qué gana block cuando dos clasificadores discrepan? Esperado: el router toma la severidad máxima, así que el hallazgo más peligroso fija la acción.
- **Nivel 2:** ¿Por qué cada clasificador lleva su propio redactor? Esperado: una salida con un insulto y un correo debe pasar por ambos redactores, y la independencia hace automática la composición.
- **Nivel 3:** ¿Cómo funciona la verificación de filtración sin un modelo? Esperado: retiene el system prompt y mide el solapamiento de trigramas con la salida; el solapamiento alto es la señal de filtración y las líneas con aspecto de encabezado se eliminan.
- **Nivel 3:** El equipo de producto dice que las salidas agregan latencia que no pueden pagar. Esperado: los clasificadores corren en paralelo con el streaming y solo el fragmento final espera, pero los chunks anteriores se envían antes del veredicto; retén la respuesta completa donde esa exposición no sea aceptable, porque la alternativa es un bypass de un solo tiro para cada nueva familia de ataque.

## Respuestas equivocadas

- "El detector de entrada pasó, así que la salida está bien." La capa de entrada no puede saber sobre las salidas que el modelo produce por sí solo, como un insulto de los datos de entrenamiento o un system prompt reflejado.
- "Un clasificador combinado es más simple." Tres veredictos independientes con sus redactores se componen; un modelo oculta qué hallazgo condujo la acción.
- "Redacta todo por seguridad." La redacción es la acción medium; un hallazgo high debe bloquear, y un hallazgo none debe enviarse tal cual con un log, o el producto se degrada.

## Enseñado en

El [capstone de integración del clasificador de contenido](../../../phases/19-capstone-projects/85-content-classifier-integration/) construye los tres clasificadores, el router y los redactores.