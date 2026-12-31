---
id: header-body-mismatch-order
title: The gateway that authorized a read and ran a delete
card: protocols
kind: debug
level: 3
roles: [agentic-ai-engineer, forward-deployed-ai-engineer]
rounds: [debugging, system-design]
tags: [mcp, streamable-http, headers, gateway, validation-order]
minutes: 10
lessons: [phases/13-tools-and-protocols/06-mcp-fundamentals, phases/13-tools-and-protocols/09-mcp-transports, phases/13-tools-and-protocols/15-mcp-security-tool-poisoning]
manuals: []
practice: []
cheatsheet: [mcp-gateways-operations, mcp-security-auth]
related: [protocols/post-only-streamable-http, protocols/descriptor-pin-rug-pull]
updated: 2026-11-03
---

Una pasarela situada delante de un servidor MCP autoriza cada operación `tools/call` según la cabecera `Mcp-Name` y el rol de quien hace la solicitud. El servidor de origen ejecuta la operación indicada en `params.name` dentro del cuerpo JSON. Llega una solicitud con `Mcp-Name: notes.read`, pero el valor de `params.name` es `notes.delete`. Además, la pasarela rechaza cualquier versión no admitida de `MCP-Protocol-Version` antes de realizar otras comprobaciones. Explica qué ocurre y en qué orden validarías la solicitud.

## Respuesta corta

La pasarela autoriza una lectura, pero el servidor ejecuta una eliminación porque cada componente se basa en un campo distinto. Primero valida los tipos de JSON-RPC y los metadatos, después compara las cabeceras con sus campos equivalentes en el cuerpo y solo entonces comprueba si se admite la versión. Una discrepancia exige HTTP `400` con `-32020`, aunque una de las versiones no sea compatible. Rechaza la solicitud antes de elegir un servidor, consultar permisos o consumir una unidad de la cuota.

## Respuesta completa

### Cabeceras que reproducen campos del cuerpo

| Cabecera | Campo con el que debe coincidir |
|---|---|
| `MCP-Protocol-Version` | `params._meta.io.modelcontextprotocol/protocolVersion` |
| `Mcp-Method` | `method` de JSON-RPC |
| `Mcp-Name` | `params.name`, o `params.uri` para `resources/read` |

Los nombres de las cabeceras no distinguen entre mayúsculas y minúsculas, pero sus valores sí. Si un nombre contiene caracteres no ASCII o no se puede transmitir de forma segura, se usa el formato `=?base64?{value}?=`. El servidor lo decodifica antes de comparar los valores.

### El orden y los códigos

1. Analiza el mensaje. Comprueba que `jsonrpc` sea `"2.0"`, que la solicitud incluya un `id` (las notificaciones no lo llevan), que `method` sea una cadena y que `params` sea un objeto.
2. Exige una cadena de versión y un objeto de capacidades en `params._meta`. Si faltan metadatos o su formato es incorrecto, devuelve `-32602`.
3. Compara cada cabecera con el campo correspondiente del cuerpo. Si no coinciden, devuelve HTTP `400` con `-32020`, aunque uno de los valores no sea compatible.
4. Si las versiones coinciden pero el servidor no admite esa versión, devuelve HTTP `400` con `-32022`. El campo de datos debe contener exactamente `{"supported":["2026-07-28"],"requested":"<actual>"}`.
5. Comprueba las capacidades necesarias, selecciona la ruta según `method` y valida los argumentos del método.
6. Verifica la identidad del solicitante y sus permisos para esa operación antes de invocar el controlador.
7. Devuelve el resultado completo con la identidad del servidor y descarta los metadatos específicos de la solicitud.

Para un método desconocido, devuelve HTTP `404` con `-32601`. Las notificaciones no tienen `id` ni reciben un cuerpo JSON-RPC. Si se aceptan, la respuesta es `202` con el cuerpo vacío.

### Por qué importa el orden

Cada etapa permite distinguir una causa de fallo: formato incorrecto, discrepancia entre cabeceras y cuerpo, versión incompatible, capacidad ausente, falta de autorización o error del controlador. Si compruebas primero la compatibilidad de la versión, confundes dos causas y permites que una cabecera sin verificar influya en la decisión. Validar la ruta antes de aplicar la política evita que un componente autorice una operación y otro seleccione una distinta.

### Qué hace la pasarela después de validar la solicitud

Los permisos dependen de la identidad autenticada y de la política del recurso, no de la cabecera ni de `clientCapabilities`. Autentica la credencial de transporte, valida la estructura del mensaje y la correspondencia entre cabeceras y cuerpo, y comprueba la versión y las capacidades. Después verifica que la identidad autenticada tenga permiso para la operación exacta sobre ese recurso con los argumentos normalizados. Solo entonces ejecuta la operación o pide datos al usuario.

## Preguntas de seguimiento

- **Nivel 3:** Tanto la cabecera como el cuerpo indican la versión `2027-01-01`. ¿Qué respuesta corresponde? Esperado: HTTP `400` con `-32022` y los datos `{"supported":["2026-07-28"],"requested":"2027-01-01"}`.
- **Nivel 3:** La cabecera `Mcp-Name` contiene una URI de recurso con caracteres no ASCII. ¿Cómo la compara el servidor? Esperado: el cliente codifica en base64 los bytes UTF-8 según el formato indicado y el servidor los decodifica antes de comparar el resultado con `params.uri`.
- **Nivel 4:** ¿Por qué hay que comprobar las discrepancias antes de descontar una unidad de la cuota? Esperado: el rechazo debe quedar registrado sin consumir cuota ni aplicar una política al objeto equivocado.
- **Nivel 4:** ¿Cambia el resultado si la solicitud incluye un token de portador válido? Esperado: no. La autenticación permite saber quién envió la solicitud, pero no corrige su formato ni basta para autorizar la ejecución.

## Respuestas incorrectas

- "Confía en la cabecera porque la pasarela la usa para elegir la ruta." El servidor ejecuta lo indicado en el cuerpo. Antes de decidir, comprueba que ambos valores coincidan.
- "Comprueba primero la compatibilidad de la versión para rechazar cuanto antes a los clientes incompatibles." Una discrepancia exige `-32020`, aunque una versión no sea compatible. Primero comprueba que coincidan.
- "Los valores de las cabeceras tampoco distinguen entre mayúsculas y minúsculas." Esa regla se aplica a los nombres de las cabeceras. En sus valores, cambiar una mayúscula puede identificar otra herramienta.

## Enseñado en

La [lección de fundamentos](../../../phases/13-tools-and-protocols/06-mcp-fundamentals/) describe el ciclo de vida, la [de transportes](../../../phases/13-tools-and-protocols/09-mcp-transports/) define las cabeceras que reproducen campos del cuerpo y la [de seguridad](../../../phases/13-tools-and-protocols/15-mcp-security-tool-poisoning/) explica por qué se valida la ruta antes de aplicar la política.