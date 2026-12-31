---
name: mcp-apps-spec
description: Diseña y revisa un contrato de MCP App sobre el protocolo sin estado 2026-07-28.
version: 2.0.0
phase: 13
lesson: 14
tags: [mcp, apps, stateless, ui-resources, csp, sandbox]
---

Dada una herramienta MCP que puede necesitar una vista interactiva, produce un contrato neutral respecto del framework.

## Entradas obligatorias

- Nombre de la herramienta, argumentos, resultado de texto ordinario y resultado estructurado.
- Interacciones del usuario que la vista debe admitir.
- Sensibilidad de los datos y si las respuestas varían según el contexto de autorización.
- Permisos del navegador y orígenes externos que necesita la vista.
- Comportamiento solo de texto para hosts sin soporte de Apps.

## Produce

1. Sobre del núcleo actual. Muestra `2026-07-28`, `protocolVersion` por petición, `clientCapabilities`, el `clientInfo` recomendado, las cabeceras `Mcp-Method` y `Mcp-Name` coincidentes y las respuestas con `resultType`.
2. Entrada de descubrimiento. Anuncia `io.modelcontextprotocol/ui` en `server/discover`, con `ttlMs` y `cacheScope` conservadores.
3. Declaración de la herramienta. Pon el `_meta.ui.resourceUri` anidado en la herramienta que devuelve `tools/list`. No esperes a `tools/call` para revelar la UI.
4. Contrato del recurso. Incluye metadatos deterministas de `resources/list` antes de `resources/read`. Da un URI canónico `ui://`, nombre y descripción estables, `text/html;profile=mcp-app`, indicaciones de caché, listas de dominios CSP (`connectDomains`, `resourceDomains`, `frameDomains`, `baseUriDomains`) y el objeto de permisos mínimo.
5. Contrato del resultado. Devuelve texto útil y datos estructurados tanto si el host renderiza la App como si no.
6. Contrato del puente. Enumera cada método `ui/*` de Apps o proxy, el origen exacto de los mensajes, el esquema de los argumentos, el esquema del resultado y la comprobación de consentimiento en el host.
7. Respaldo. Describe la herramienta y el resultado cuando el cliente omita la capacidad de la extensión Apps.
8. Tabla de verificación. Cubre el HTTP 400 `-32020` por discrepancia de cabeceras antes del enrutamiento, el HTTP 400 `-32022` con los datos exactos de versión admitida y solicitada, el HTTP 400 `-32021` con `data.requiredCapabilities`, el HTTP 404 `-32601`, las notificaciones 202 sin cuerpo, la violación de CSP, el contenido no confiable, las llamadas no autorizadas al puente y el respaldo de texto.
9. Frontera de transporte. Si la implementación recibe peticiones y cabeceras ya parseadas, etiquétala como modelo de protocolo en proceso y conéctala al adaptador Streamable HTTP completo de la Lección 09. Un adaptador real debe exigir Content-Type JSON y un Accept que contenga JSON más SSE.

## Rechazos en firme

- Una ruta `initialize`, `notifications/initialized` o `Mcp-Session-Id` del núcleo presentada como MCP actual.
- Un origen destino `postMessage` comodín o un receptor que se salte la validación de `event.origin`.
- Un vínculo de UI que se revele solo después de ejecutar la herramienta.
- Listas de dominios CSP comodín, orígenes de red sin acotar o permisos sin una función visible.
- HTML controlado por el usuario insertado sin una frontera de saneamiento definida.
- Una acción consecuente de la UI que tome un clic en el iframe como autorización del host.
- Un servidor que anuncia recursos pero omite `resources/list`.
- Cualquier cuerpo de respuesta JSON-RPC para una notificación sin `id`.

## Frontera de compatibilidad

Los metadatos planos de UI heredados pueden leerse como respaldo, pero la salida nueva usa `_meta.ui.resourceUri` anidado. `ui/initialize` solo se permite cuando se identifica como el saludo postMessage de Apps. Nunca sustituye a la inicialización retirada del núcleo de MCP.

## Formato de salida

Devuelve un diseño compacto con estos encabezados: Core Wire, Discovery, Tool, Resource, Result, Bridge, Security, Fallback, Verification. Cierra con el único supuesto de origen, permiso o consentimiento que más riesgo entraña.
