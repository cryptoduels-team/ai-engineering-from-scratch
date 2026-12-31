---
description: Una referencia de una página para elegir el canal, el código, la forma de datos y el estado HTTP correctos cuando falla una petición MCP 2026-07-28. Combínala con `docs/en.md` para el recorrido completo. Fuente: `certifications/mcpa/research/mcp-2026-07-28-brief.md`, sección 5.
---

# Tabla de decisión de códigos de error

Una referencia de una página para elegir el canal, el código, la forma de datos y el estado HTTP correctos cuando falla una petición MCP 2026-07-28. Combínala con `docs/en.md` para el recorrido completo. Fuente: `certifications/mcpa/research/mcp-2026-07-28-brief.md`, sección 5.

## Paso 1: elegir el canal

| El fallo es sobre | Canal | Forma |
|---|---|---|
| La petición en sí: un método desconocido, una herramienta desconocida, un sobre mal formado, un fallo del servidor | Error de protocolo | `{"jsonrpc": "2.0", "id": ..., "error": {"code": ..., "message": ..., "data": ...}}` |
| Lo que la herramienta encontró una vez ejecutada: una entrada mala, una llamada a API fallida, una regla de negocio, un handle caducado | Error de ejecución de herramienta | Un resultado `complete` normal: `{"content": [...], "isError": true}` |

Si dudas de cuál encaja, prefiere el error de ejecución de herramienta. Solo las herramientas desconocidas, las peticiones mal formadas y los fallos del servidor pertenecen al canal de error de protocolo; el modelo no puede actuar sobre un error de protocolo como puede hacerlo sobre contenido `isError`.

## Paso 2: elegir el código (solo errores de protocolo)

| Código | Nombre | Se dispara cuando | Estado HTTP |
|---|---|---|---|
| -32700 | Parse error | El cuerpo no es JSON válido; `id` es `null` porque no se pudo leer ninguno | no especificado por la especificación; normalmente 400 |
| -32600 | Invalid Request | JSON válido, pero no un objeto JSON-RPC 2.0 bien formado | no especificado por la especificación |
| -32601 | Method not found | El método en sí no es uno que este servidor implemente | 404 |
| -32602 | Invalid params | Herramienta desconocida, `_meta` obligatorio ausente, recurso no encontrado, nombre o argumento de prompt inválido, cursor inválido, nivel de log inválido | 400 |
| -32603 | Internal error | El propio servidor falló | no especificado por la especificación |
| -32020 | HeaderMismatch | Una cabecera HTTP no concuerda con el cuerpo, o falta una cabecera obligatoria | 400 |
| -32021 | MissingRequiredClientCapability | El servidor necesita una capacidad que el `clientCapabilities` de esta petición no declaró; lleva `data.requiredCapabilities` | 400 |
| -32022 | UnsupportedProtocolVersion | La versión de protocolo solicitada no se admite; lleva `data.supported` y `data.requested` | 400 |

## Paso 3: nunca emitas estos

| Código | Por qué está prohibido |
|---|---|
| -32000 a -32019 | Subrango heredado anterior a la política de asignación de 2026-07-28. Las implementaciones nuevas no deben asignar ni usar códigos aquí. |
| -32002 | Fue el código de recurso no encontrado hasta 2025-11-25. SEP-2164 lo reemplazó por -32602. |
| -32042 | Fue el código de elicitation por URL requerida, solo en 2025-11-25. No tiene código de reemplazo; usa el flujo de elicitation en su lugar. |
| Cualquier otro -32020 a -32099 | Reservado para la especificación MCP. Solo están definidos -32020, -32021 y -32022; un código sin definir en esta banda está prohibido. |

Una implementación conforme se niega a construir uno de estos códigos antes de que llegue siquiera a un socket, no después. Incorpora esa negativa a la función que arme tus respuestas de error (ver `safe_error` en `code/main.py`), para que los números prohibidos no puedan salir del proceso.

## Paso 4: colocar correctamente un código definido por la aplicación

Si ni un código MCP definido ni `isError` encajan, un código nuevo debe quedar por completo fuera de `-32768` a `-32000` (por ejemplo, un entero positivo pequeño acordado entre tu propio cliente y tu servidor). Prefiere `isError` primero; SEP-1303 existe precisamente para que las implementaciones dejen de inventar códigos para problemas que el modelo podría leer y corregir por sí mismo.

## Eventos de transporte sin código JSON-RPC

| Evento | Estado HTTP | ¿Lleva un error JSON-RPC? |
|---|---|---|
| POST de notificación aceptado | 202 Accepted | No, sin cuerpo alguno |
| GET o DELETE al extremo MCP | 405 Method Not Allowed | No |
| Token bearer ausente o inválido | 401 Unauthorized | No, es una respuesta de la capa OAuth |
| Permiso insuficiente | 403 Forbidden | No, es una respuesta de la capa OAuth |

## La única excepción a "devolver siempre el id de la petición"

Una respuesta de error omite `id` solo cuando el id no se pudo leer en absoluto, por ejemplo un fallo de análisis del cuerpo crudo. Toda otra respuesta, resultado o error, lleva el mismo id que llevaba la petición.
