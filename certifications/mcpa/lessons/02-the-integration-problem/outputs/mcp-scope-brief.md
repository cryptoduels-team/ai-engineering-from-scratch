---
description: Una referencia de una página para el dominio "MCP Fundamentals" de MCPA, alineada a MCP 2026-07-28.
---

# Resumen de alcance de MCP

Una referencia de una página para el dominio "MCP Fundamentals" de MCPA, alineada
a MCP 2026-07-28.

## El argumento

Sin un protocolo compartido, N aplicaciones de IA y M sistemas necesitan N por M
integraciones personalizadas. Con MCP, cada aplicación implementa un cliente una
vez y cada sistema implementa un servidor una vez: N más M. Cuatro aplicaciones y
seis sistemas bajan de 24 integraciones a 10, y cada sistema nuevo añade una
implementación en vez de cuatro.

## Qué estandariza MCP

- Cómo se describe un servidor: `server/discover` devuelve las versiones
  soportadas, las capacidades y la identidad.
- Cómo aprende un cliente qué ofrece un servidor: `tools/list`, `resources/list`,
  `prompts/list`.
- Cómo se invoca una herramienta y cómo vuelven los resultados y los errores:
  `tools/call`, `CallToolResult`, errores JSON-RPC.
- El metadato por petición que lleva cada petición en `params._meta`: versión de
  protocolo y capacidades del cliente (obligatorio), identidad del cliente
  (recomendado).

## Qué deja MCP a la aplicación

Qué modelo usa el host, cómo construye los prompts, cómo renderiza la
conversación y cuándo pide aprobación al usuario.

## Participantes y primitivas

| Parte | Una frase | Controlada por |
|------|--------------|---------------|
| Host | La aplicación en la que trabaja el usuario | el usuario |
| Client | Habla con un servidor en nombre del host | el host |
| Server | Expone herramientas, recursos y prompts | su operador |
| Tool | Una acción con nombre, descripción y esquema de entrada | el modelo |
| Resource | Datos legibles identificados por una URI | la aplicación |
| Prompt | Una plantilla reutilizable | el usuario |

## Dos canales de error

| Situación | Canal | Ejemplo |
|-----------|---------|---------|
| La petición en sí es incorrecta | error JSON-RPC | herramienta desconocida: `-32602` |
| La herramienta encontró un problema que el modelo puede corregir | resultado con `isError: true` | argumento ausente o inválido |
| La petición usa una versión que el servidor no tiene | error JSON-RPC | `-32022` con `data.supported` |

## Recuerda para el examen

- En 2026-07-28 no hay handshake `initialize` ni sesión.
- Cada resultado lleva `resultType`.
- Una herramienta desconocida es `-32602`, no `-32601`.

Fuente: `certifications/mcpa/research/mcp-2026-07-28-brief.md`.
