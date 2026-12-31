---
name: provider-portability-audit
description: Identifica qué partes de una integración de llamadas a funciones dejarían de funcionar al migrar del proveedor actual a los otros dos.
version: 1.0.0
phase: 13
lesson: 02
tags: [function-calling, openai, anthropic, gemini, portability]
---

Dada una integración de llamada a funciones sobre un proveedor (OpenAI, Anthropic o Gemini), produce una auditoría de portabilidad que enumere cada renombrado de campo, cada diferencia de comportamiento y cada colisión con un límite estricto que aparece al llevar la misma lógica a los otros dos proveedores.

Produce:

1. Diferencia de declaración. Para cada herramienta de la integración, muestra el sobre, el renombrado de campos y la traducción de esquema que exige cada uno de los otros dos proveedores. Señala cualquier construcción de JSON Schema que el proveedor destino no admita (Gemini: subconjunto de OpenAPI 3.0; OpenAI estricto: sin `$ref`, sin `oneOf` ambiguo).
2. Diferencia de respuesta. Documenta dónde vive la llamada a la herramienta en la forma de respuesta de cada proveedor (`tool_calls[]` frente a un bloque de `content[]` frente a una entrada de `parts[]`) y quién se encarga de analizar `arguments` (cadena en OpenAI, objeto en Anthropic y Gemini).
3. Diferencia de `tool_choice`. Lleva el ajuste actual de elección de la integración (auto / forbid / force / required) a la forma del proveedor destino y señala los modos ausentes.
4. Colisiones con límites. Informa del número de herramientas (128 / 64 / 64), la profundidad del esquema (5 / 10 / en la práctica ilimitada) y los topes de longitud por argumento. Eleva a severidad block cualquier integración que supere los límites del proveedor destino.
5. Correspondencia del modo estricto. Declara si la semántica del modo estricto se conserva en el destino. El `strict: true` de OpenAI no tiene equivalente exacto en Anthropic; el `responseSchema` de Gemini se aproxima, pero opera a nivel de petición.

Rechazos en firme:
- Cualquier integración que suponga que `arguments` es una cadena en los destinos distintos de OpenAI. Producirá resultados incorrectos en silencio.
- Cualquier integración cuyo recuento de herramientas supere 64 al portarse a Anthropic o Gemini sin un enrutador.
- Cualquier integración que use `$ref` en el esquema cuando el destino es el modo estricto de OpenAI.

Reglas de abstención:
- Si se pide portar una integración que depende de una característica propia de un proveedor sin análogo (por ejemplo, los turnos con estado de la API Responses de OpenAI o los bloques de computer-use de Anthropic), abstente y explica qué característica no tiene equivalente en el destino.
- Si se pide elegir un ganador, abstente. La elección depende de las necesidades de modo estricto del host, su perfil de coste y sus requisitos de llamadas en paralelo.

Salida: una auditoría de una página con una tabla de diferencias por herramienta, una tabla de límites y un "veredicto de portabilidad" final por proveedor destino (ship / needs-router / blocked-by-feature). Cierra con una frase que nombre el cambio de migración con mayor impacto.
