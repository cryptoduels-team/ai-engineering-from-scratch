---
description: Una referencia de una página para construir Multi Round-Trip Requests y elicitation en un servidor o cliente, alineada a MCP 2026-07-28.
---

# Lista de comprobación para implementar MRTR

Una referencia de una página para construir Multi Round-Trip Requests y elicitation en un servidor o cliente, alineada a MCP 2026-07-28.

## Lado del servidor: terminar una llamada con input_required

- Solo termina una petición con resultType input_required cuando la petición sea tools/call, prompts/get o resources/read. Ninguna otra petición de cliente puede recibirlo.
- Incluye al menos uno de inputRequests o requestState en todo InputRequiredResult.
- Cada entrada de inputRequests nombra una clave elegida por el servidor y un objeto de petición que sea exactamente uno de elicitation/create, sampling/createMessage o roots/list.
- Nunca incluyas un tipo de inputRequests que el cliente solicitante no declaró en el clientCapabilities de esa petición. Si una herramienta necesita siempre elicitation y la petición carece de la capacidad, rechaza con -32021 (data.requiredCapabilities) en lugar de adivinar.
- No supongas que el cliente vaya a reintentar alguna vez. No mantengas ningún recurso abierto, en memoria ni de otra forma, esperando la respuesta.

## Proteger requestState

- Trata requestState como entrada controlada por un atacante en cuanto cruza el cliente, incluso si los bytes los produjo tu propio servidor.
- Si requestState afecta a la autorización, al acceso a recursos o a la lógica de negocio, protege su integridad con HMAC o un cifrado AEAD. Rechaza el estado que no supere la verificación.
- Vincula la carga útil a tres cosas y comprueba las tres en cada reintento: el principal autenticado (no clientInfo, que es autodeclarado), una caducidad corta y un resumen de los parámetros relevantes de la petición de origen (método, nombre de herramienta, argumentos).
- Exige un solo uso en el servidor cuando un token deba canjearse como máximo una vez. Las comprobaciones de firma y caducidad por sí solas no impiden la repetición de un token aún válido.
- Nunca codifiques secretos, credenciales ni datos personales directamente en requestState, ni siquiera cifrado; trátalo como algo que los intermediarios registran, cachean y copian.

## Lado del cliente: gestionar el reintento

- Trata requestState como totalmente opaco: no lo analices, no lo inspecciones, no lo decodifiques ni tomes decisiones a partir de su contenido.
- Si el InputRequiredResult trajo inputRequests, construye todas las entradas solicitadas antes de reintentar. Si no lo trajo, el cliente puede reintentar de inmediato.
- Si el InputRequiredResult trajo requestState, devuelve exactamente la misma cadena en el reintento. Si no lo trajo, no añadas uno.
- Usa siempre un id JSON-RPC nuevo en el reintento. Es una petición independiente, no una continuación del id original.
- inputRequests y requestState se aplican solo al siguiente reintento de esa única petición original; nunca los reutilices en una llamada no relacionada que corra en paralelo.

## Cómo elegir elicitation en modo formulario o en modo URL

| Situación | Modo | Por qué |
|---|---|---|
| Confirmar una acción destructiva, elegir de una lista corta, rellenar un formulario corto | form | Datos estructurados que el cliente puede validar contra requestedSchema y mostrar al usuario |
| Recoger una contraseña, clave de API, token de acceso o dato de pago | url | El modo formulario nunca debe llevarlos; el modo URL los mantiene fuera del cliente MCP por completo |
| Ejecutar un flujo OAuth de terceros en nombre del usuario | url | El servidor actúa como su propio cliente OAuth ante el tercero; el token bearer del cliente hacia el servidor MCP es ajeno y no cambia |

- El requestedSchema del modo formulario es un objeto plano de propiedades primitivas solamente: string, number, integer, boolean y enumerados de selección única o múltiple. Sin objetos anidados, sin arrays de objetos.
- ElicitResult.action es accept, decline o cancel. Accept lleva content en el modo formulario y nada en el modo URL. Gestiona los tres; no trates decline ni cancel como un error.
- El modo URL lleva solo un mode, un message y un url en 2026-07-28. No hay elicitationId ni notifications/elicitation/complete: ambos se eliminaron junto con el código de error heredado -32042. El servidor conoce el desenlace solo cuando el cliente reintenta la petición original con el requestState que se le dio.

## Comprobación rápida de trampas

- Un reintento que reutiliza el id original es incorrecto; debe ser nuevo.
- Un reintento que cambia u omite un requestState que el servidor envió es incorrecto; debe devolverse exactamente.
- La especificación exige que un servidor rechace el requestState que no supera la verificación, pero no prescribe el canal. Este laboratorio responde a un requestState manipulado o caducado como se trata un handle caducado, con un error de ejecución de herramienta (isError true) que el modelo puede leer y atender volviendo a llamar a la herramienta; volver a preguntar con un nuevo resultado input_required también es una opción válida.
- Un servidor que empuja elicitation/create por un flujo abierto sin terminar la llamada original está implementando el patrón anterior a 2026-07-28 que SEP-2322 reemplazó.

Fuente: `certifications/mcpa/research/mcp-2026-07-28-brief.md`, secciones 7 y 11.
