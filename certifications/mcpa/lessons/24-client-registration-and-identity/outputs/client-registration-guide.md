---
description: Una referencia de una página para el dominio "Security and Governance" de MCPA, alineada a MCP 2026-07-28.
---

# Guía de registro de clientes

Una referencia de una página para el dominio "Security and Governance" de MCPA, alineada a MCP 2026-07-28.

## Orden de prioridad del registro

1. Credenciales previamente registradas que ya constan para este servidor de autorización.
2. Un Client ID Metadata Document (CIMD), si el servidor de autorización anuncia `client_id_metadata_document_supported`.
3. Dynamic Client Registration (DCR), obsoleto, solo si existe un `registration_endpoint` y el CIMD no está disponible.
4. Pedir a la persona que usa el cliente que introduzca a mano la información del cliente.

## Qué comprueba un servidor de autorización en un CIMD

| Comprobación | Requisito |
|--------------|-----------|
| Esquema y ruta | client_id es una URL https con un componente de ruta real |
| Coincidencia exacta | El campo client_id del propio documento es igual a la URL descargada exactamente |
| Campos obligatorios | client_id, client_name y redirect_uris están todos presentes |
| URIs de redirección | Cada una es https, o http en localhost, y coincide con la petición de autorización |
| Seguridad de la descarga | Protección contra SSRF, caché respetando las cabeceras HTTP de caché, aviso extra enfático ante redirecciones solo a localhost |

## application_type de DCR

- `native`: aplicaciones de escritorio, aplicaciones móviles, herramientas de CLI y aplicaciones alojadas localmente a las que se llega por localhost.
- `web`: aplicaciones remotas basadas en navegador.
- Omitirlo hace que por defecto sea `web` en OIDC, lo que puede rechazar una URI de redirección de localhost.

## Vinculación con el servidor de autorización

- Clavea las credenciales persistidas por el emisor que las emitió.
- Detecta un cambio de servidor de autorización a través de la metadata actualizada de recurso protegido.
- Nunca reutilices credenciales de un servidor de autorización contra otro; vuelve a registrarte.
- Los ids de CIMD son portables entre servidores de autorización; los de DCR no.

## Confused deputy

Un proxy que reenvía muchos clientes descendientes registrados dinámicamente a un servidor de autorización de terceros a través de un único client id estático debe obtener el consentimiento del usuario para cada cliente descendiente individualmente antes de reenviar la petición de ese cliente.

## Extensiones de autorización

| Extensión | Encaja en | Cómo funciona |
|-----------|-----------|---------------|
| OAuth Client Credentials | Pipelines de CI, daemons, servicios en segundo plano, sin usuario interactivo | El cliente se autentica con una aserción bearer JWT (recomendado) o un secreto de cliente |
| Enterprise-Managed Authorization | Empleados detrás de un proveedor de identidad corporativo | El cliente canjea una aserción de identidad SSO por un ID-JAG, y luego el ID-JAG por un token de acceso MCP |

Ambas extensiones son opt-in, se declaran en `clientCapabilities.extensions` y nunca están activas por defecto.

## Recuerda para el examen

- Dynamic Client Registration está obsoleto; los Client ID Metadata Documents son la ruta preferida después del pre-registro.
- El client_id de un CIMD debe ser igual a la URL desde la que se descargó exactamente, o el servidor de autorización debe rechazarlo.
- Las credenciales se clavean por emisor, nunca se comparten entre servidores de autorización.

Fuente: `certifications/mcpa/research/mcp-2026-07-28-brief.md`, sección 12.
