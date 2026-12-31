---
description: Una referencia de una página para el dominio "Use Cases and Ecosystem" de MCPA, alineada a MCP 2026-07-28. Empieza con las cuatro preguntas, y luego revisa la fila que coincida.
---

# Matriz de decisión de casos de uso

Una referencia de una página para el dominio "Use Cases and Ecosystem" de MCPA, alineada a MCP 2026-07-28. Empieza con las cuatro preguntas, y luego revisa la fila que coincida.

## Las cuatro preguntas

1. ¿Quién inicia la acción: el modelo, la aplicación, el usuario o un sistema desatendido?
2. ¿Cuán sensibles son los datos detrás: públicos, o privados de un usuario o de una organización?
3. ¿Cuánto dura el trabajo: un par de petición y respuesta, o minutos y más?
4. ¿Necesita el resultado una superficie interactiva, y hay una persona presente para autorizar o dar consentimiento?

## La matriz

| Caso de uso | Primitiva | Transporte | Ruta de autenticación | Extensión | cacheScope |
|---|---|---|---|---|---|
| Herramientas de desarrollo (búsqueda local de código, acceso a archivos locales) | Herramienta | stdio | Credenciales del entorno, sin flujo OAuth | ninguna | private |
| Acceso a datos (contexto de solo lectura: tickets, documentos, registros) | Recurso | Streamable HTTP | OAuth 2.1 interactivo con PKCE | ninguna | private si es específico de un usuario; si no, public |
| Sistemas de registro empresariales | Herramienta o recurso | Streamable HTTP | Enterprise-Managed Authorization | `io.modelcontextprotocol/enterprise-managed-authorization` | private |
| Automatización de flujos y trabajos largos | Herramienta | Streamable HTTP | OAuth 2.1 interactivo, o client credentials si es desatendido | `io.modelcontextprotocol/tasks` | private |
| Interfaces interactivas (paneles, formularios, visores) | Herramienta | Streamable HTTP | OAuth 2.1 interactivo | `io.modelcontextprotocol/ui`, con respaldo en texto | private |
| Flujos reutilizables (skills) | Prompt, respaldado por Skills over MCP | Streamable HTTP | OAuth 2.1 interactivo | `io.modelcontextprotocol/skills` | public o private según el contenido |
| Integración máquina a máquina | Herramienta | Streamable HTTP | OAuth client credentials, sin persona presente | `io.modelcontextprotocol/oauth-client-credentials` | private |

## Cuándo MCP es la herramienta equivocada

Una capacidad sin sistema externo y sin segundo consumidor —formateo de cadenas, aritmética, componer un prompt a partir de variables locales— no necesita una frontera de protocolo. Un sobre JSON-RPC, una ida y vuelta de descubrimiento y una decisión de autorización solo se pagan cuando un cliente y un servidor necesitan de verdad interoperar a través de una frontera de proceso u organización. Si nada cruza esa frontera, usa una llamada a función simple.

## Cuatro preocupaciones operativas, en todo caso de uso

| Preocupación | Qué decidir |
|---|---|
| Ruta de autenticación | Credenciales del entorno (stdio), OAuth 2.1 interactivo (hay una persona presente), client credentials (desatendido, máquina a máquina) o enterprise-managed (política central del IdP) |
| cacheScope | `public` cuando los datos no tienen sensibilidad por usuario, `private` cuando la tienen; solo aplica a las seis operaciones cacheables, y nunca es por sí mismo un control de acceso |
| Consentimiento | Una elicitation por MRTR para una acción sensible o lenta con una persona presente; un alcance preautorizado sin elicitation cuando no hay nadie a quien preguntar |
| Observabilidad | Contexto de traza (`traceparent`, `tracestate`) propagado en `_meta`; registros de auditoría claveados por el principal autenticado, nunca por el `clientInfo` autodeclarado |

## Recuerda para el examen

- Las herramientas las controla el modelo, los recursos los impulsa la aplicación, los prompts los controla el usuario: esa división, no el transporte ni el formato de datos, decide la primitiva.
- Las extensiones son opt-in y están desactivadas por defecto; un servidor que ofrece una aun así degrada con elegancia para un llamador que no la ha declarado.
- cacheScope limita la compartición entre contextos de autorización. No es un control de acceso.

Fuente: `certifications/mcpa/research/mcp-2026-07-28-brief.md`, secciones 10 y 14.
