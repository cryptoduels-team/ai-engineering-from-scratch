---
description: Una lista de verificación de una página para el dominio "MCP Fundamentals" de MCPA, alineada a MCP 2026-07-28.
---

# Lista de verificación de diseño sin estado

Una lista de verificación de una página para el dominio "MCP Fundamentals" de
MCPA, alineada a MCP 2026-07-28.

## El invariante

Cada petición lleva todo lo que un servidor necesita para responderla. Un
servidor no debe inferir capacidades, versión de protocolo ni identidad de
ninguna petición anterior, ni siquiera de una enviada por la misma conexión.

## Por qué la ausencia de estado se paga sola

- Cualquier réplica puede responder cualquier petición: sin sesiones persistentes,
  sin memoria por instancia que mantener sincronizada.
- Una conexión caída se puede reintentar con seguridad contra otra réplica,
  porque no se almacenó nada allí.
- Los balanceadores de carga enrutan con reglas ordinarias en vez de afinidad de
  sesión.

## Conexión frente a sesión

| Pregunta | Respuesta |
|---|---|
| ¿Un proceso stdio abierto o una conexión HTTP forman una sesión? | No. Los clientes pueden intercalar peticiones no relacionadas en un mismo transporte. |
| ¿Pueden tools/list, resources/list o prompts/list variar por conexión? | No. |
| ¿Pueden esas mismas listas variar según la autorización presentada en una petición? | Sí, eso es una entrada por petición, no estado de conexión. |
| ¿Puede un servidor mutar su lista de herramientas como efecto secundario de una llamada anterior? | No. Expón la herramienta incondicionalmente y contrólala con un argumento handle en su lugar. |

## Diseñar una herramienta con estado mediante handles emitidos por el servidor (SEP-2567)

1. Expón una herramienta de creación (por ejemplo create_basket) que devuelva un
   handle opaco en structuredContent.
2. Acepta ese handle como argumento ordinario en cada herramienta que opera sobre
   el estado que nombra.
3. Autoriza al llamador contra el handle en cada llamada; un handle es un nombre,
   no una capacidad.
4. Declara la vigencia del handle en la descripción de la herramienta de
   creación, para que el modelo vea la política antes de crear estado.
5. Devuelve un error de ejecución de herramienta (isError: true) que nombre el
   handle cuando esté caducado, sea desconocido o pertenezca a otro, para que el
   modelo pueda recuperarse creando uno nuevo.

## Lista de verificación antes de publicar

- [ ] Cada manejador de petición lee params._meta para protocolVersion y clientCapabilities; no se lee nada de peticiones anteriores de la conexión.
- [ ] tools/list, resources/list y prompts/list devuelven el mismo resultado con independencia de qué conexión preguntó, manteniendo constante la autorización.
- [ ] Ninguna llamada a herramienta muta lo que devuelve una llamada de lista posterior; las herramientas condicionales se exponen incondicionalmente y se controlan con un argumento handle.
- [ ] El estado entre llamadas se referencia mediante un handle explícito, opaco y emitido por el servidor, devuelto como argumento ordinario, nunca inferido de la identidad de la conexión.
- [ ] La política de autorización, opacidad y vigencia del handle está documentada en la herramienta de creación.
- [ ] Los handles caducados, desconocidos y de otro principal devuelven isError: true con una explicación, no un error JSON-RPC.
- [ ] El servidor nunca usa clientInfo, serverInfo ni ningún otro campo autodeclarado para tomar una decisión de autorización.
- [ ] Dos conexiones del mismo principal autenticado, como un orquestador y uno de sus subagentes, ven resultados de lista idénticos y pueden compartir una caché.

## Qué eliminó 2026-07-28

- La petición initialize y notifications/initialized: no hay handshake de apertura.
- La cabecera Mcp-Session-Id y las sesiones a nivel de protocolo.
- Las capacidades acotadas a una conexión: las capacidades viajan ahora por
  petición en _meta.

## Recuerda para el examen

- La ausencia de estado es el comportamiento predeterminado del protocolo, no un
  modo optativo.
- Un handle es una cadena simple en un resultado de herramienta y una cadena
  simple en un argumento de herramienta; el protocolo en sí no define ningún tipo
  de handle ni formato de cable para él.
- El lenguaje de sesión en material antiguo describe un concepto eliminado, no el
  comportamiento actual.

Fuente: certifications/mcpa/research/mcp-2026-07-28-brief.md, sección 4.
