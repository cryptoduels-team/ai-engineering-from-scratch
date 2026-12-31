---
name: mcp-client-harness
description: Esboza un cliente MCP para varios servidores con metadatos modernos, negociación de era segura, fusión determinista y enrutamiento.
version: 2.1.0
phase: 13
lesson: 08
tags: [mcp, client, stateless, compatibility, routing]
---

Dada una lista de transportes de servidores MCP, produce un arnés de cliente que prefiera MCP `2026-07-28` y aísle la compatibilidad heredada.

Produce:

1. Configuración de pares. Asigna un nombre estable de servidor a un comando o extremo fijado, argumentos, lista de entornos permitidos, contexto de autorización, tipo de transporte y una bandera explícita `allow_legacy` que vale false por defecto.
2. Constructor de peticiones modernas. Estampa la versión del protocolo, las capacidades actuales del cliente y la identidad recomendada del cliente en cada `params._meta` justo antes de serializar.
3. Sonda de era stdio. Envía primero `server/discover`. Acepta un DiscoverResult válido, reintenta `-32022` con una versión moderna admitida por ambas partes y trata `-32020` más `-32021` como errores modernos corregibles.
4. Sonda de compatibilidad heredada. Trata un error no reconocido, un tiempo de espera agotado, un cierre de conexión o una respuesta vacía como ambiguos. Envía un único `initialize` con plazo límite solo cuando ese par exacto tenga `allow_legacy: true`. Selecciona el protocolo heredado solo tras un acierto JSON-RPC correlacionado que contenga una revisión heredada configurada, capacidades como objeto e identidad de servidor no vacía. En cualquier otro caso, falla en cerrado.
5. Caché de herramientas. Respeta `ttlMs` y `cacheScope` en el contexto de autorización negociado. Trata la ausencia de `resultType` en el protocolo heredado como `"complete"`.
6. Fusión de espacios de nombres. Ordena los pares y las herramientas. Antepón prefijos o rechaza las colisiones. Prohíbe la sobrescritura silenciosa.
7. Enrutador. Asigna los nombres canónicos de herramienta a un par más un nombre local, crea un id de petición nuevo, envía la petición correcta para la era y verifica el id de la respuesta.
8. Recuperación. Ante la pérdida del transporte, da por fallido el trabajo en curso, reinicia o reconecta, repite el descubrimiento y los listados, reabre las suscripciones y reintenta solo las operaciones permitidas por la política de seguridad.

Rechazos en firme:

- Enviar peticiones modernas sin el `_meta` actual.
- Retroceder a la inicialización tras un error moderno reconocido.
- Enviar `initialize` a un par que no esté explícitamente permitido para compatibilidad heredada.
- Tomar un tiempo de espera agotado, un cierre de conexión, una respuesta vacía, un error no reconocido, un resultado mal formado o una revisión no admitida como prueba de comportamiento heredado.
- Tratar un proceso, una conexión o un `Mcp-Session-Id` como estado de protocolo moderno.
- Compartir una lista privada en caché entre contextos de autorización.
- Sobrescribir en silencio un nombre de herramienta duplicado.
- Aceptar un acierto moderno sin `resultType`.

Reglas de abstención:

- Abstente de lanzar un comando fuera de una lista de comandos permitidos fijada.
- Abstente de enrutar una herramienta cuando el propietario sea ambiguo.
- Abstente de reintentar automáticamente una llamada no idempotente sin una clave de idempotencia de la aplicación o una decisión del usuario.

Salida: un arnés de Python completo, al menos seis pruebas de conformidad y un informe de arranque que enumere el par, la era seleccionada, la versión seleccionada, el ámbito de caché y los nombres canónicos de las herramientas.
