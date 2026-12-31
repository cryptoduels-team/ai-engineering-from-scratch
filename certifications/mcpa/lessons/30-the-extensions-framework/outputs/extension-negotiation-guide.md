---
description: Una referencia de una página para el dominio "Use Cases and Ecosystem" de MCPA, alineada a MCP 2026-07-28.
---

# Guía de negociación de extensiones

Una referencia de una página para el dominio "Use Cases and Ecosystem" de MCPA, alineada a MCP 2026-07-28.

## Formato del identificador

`{vendor-prefix}/{extension-name}`, con un prefijo obligatorio (la misma regla que las claves de `_meta`, salvo que aquí el prefijo no se puede omitir).

| Quién | Prefijo | Ejemplo |
|----|--------|---------|
| Extensiones oficiales | `io.modelcontextprotocol` | `io.modelcontextprotocol/oauth-client-credentials` |
| Extensiones de terceros | un dominio invertido que el autor posee | `com.example/my-extension` |
| Inválido | sin prefijo alguno | `my-extension` (le falta la barra y el prefijo obligatorios) |

## Dónde declara cada lado su apoyo

| Lado | Ubicación | Forma |
|------|----------|-------|
| Cliente | `params._meta["io.modelcontextprotocol/clientCapabilities"].extensions`, en cada petición | mapa de identificador a objeto de ajustes |
| Servidor | resultado de `server/discover`, `capabilities.extensions` | mapa de identificador a objeto de ajustes |

Un objeto de ajustes vacío, `{}`, significa "admitido, nada que configurar". Las declaraciones son por petición; nada se arrastra de una llamada anterior, porque 2026-07-28 no tiene handshake `initialize` ni sesión donde guardarlo.

## Tabla de decisión de negociación

| El cliente la declara | El servidor la declara | La extensión es obligatoria para esta llamada | Desenlace |
|---|---|---|---|
| Sí | Sí | No (opcional) | Activa: se ejecuta el comportamiento mejorado |
| Sí | Sí | Sí | Activa: se ejecuta el comportamiento mejorado |
| No, o identificador mal formado | Sí o No | No (opcional) | Retrocede al comportamiento del núcleo |
| No, o identificador mal formado | Sí o No | Sí | Rechazada: `-32021 MissingRequiredClientCapability`, `data.requiredCapabilities` la nombra |
| Sí | No | Cualquiera | No activa: el servidor nunca la implementó, así que no puede ejecutarse |

Un identificador mal formado, uno sin su prefijo obligatorio, nunca se activa aunque aparezca en ambos lados. Validar la forma del identificador es parte de calcular el conjunto activo.

## Lista de comprobación del ciclo de vida

1. **Proponer**: un SEP del Extensions Track en el repositorio principal `modelcontextprotocol/modelcontextprotocol`, usando las directrices estándar de SEP.
2. **Implementar**: una implementación de referencia funcional en un SDK oficial, obligatoria antes de que los Core Maintainers siquiera la revisen.
3. **Revisar**: los Core Maintainers revisan el SEP y tienen la autoridad final sobre su aceptación.
4. **Publicar**: un pull request la añade a un repositorio de extensión, un repositorio bajo la organización de GitHub `modelcontextprotocol` con prefijo `ext-`, por ejemplo `ext-auth` o `ext-apps`.
5. **Adoptar**: otros clientes, servidores y SDK pueden implementarla; ninguno está obligado.

Antes de que exista un SEP, un Working Group o un Interest Group puede incubar una idea en un repositorio `experimental-ext-`, claramente marcado como no oficial; los Core Maintainers pueden archivarlo o retirarlo a su discreción.

Las extensiones se versionan de forma independiente del protocolo del núcleo y entre sí. Un cambio incompatible (quitar o renombrar un campo, cambiar el tipo de un campo, cambiar lo que significa un comportamiento existente o añadir un campo obligatorio nuevo) debe publicarse bajo un identificador nuevo, normalmente con un sufijo `-v2` añadido, nunca bajo el antiguo.

## Extensiones oficiales hoy

| Extensión | Identificador | SEP | En una línea |
|-----------|-----------|-----|----------|
| Tasks | `io.modelcontextprotocol/tasks` | SEP-2663 | Handles duraderos de trabajo para trabajo de larga duración; sondea en lugar de bloquear |
| MCP Apps | `io.modelcontextprotocol/ui` | SEP-1865 | Una herramienta apunta a una interfaz renderizable en sandbox en lugar de solo texto |
| Skills over MCP | `io.modelcontextprotocol/skills` | SEP-2640 | Descubre y lee instrucciones de flujo reutilizables mediante la primitiva de recursos |
| OAuth Client Credentials | publicada desde `ext-auth` | -- | Autenticación máquina a máquina sin navegador |
| Enterprise-Managed Authorization | publicada desde `ext-auth` | -- | Control de acceso centralizado para proveedores de identidad empresariales |

El soporte de todas y cada una es opt-in por cliente. Consulta la matriz de soporte de clientes del sitio de extensiones antes de que un diseño dé por hecho que un cliente concreto ya implementa alguna.

## Recuerda para el examen

- El prefijo de un identificador de extensión es obligatorio, no una convención.
- Las declaraciones son por petición, en `_meta` y en `server/discover`, nunca un handshake único.
- Una extensión opcional retrocede al comportamiento del núcleo; una obligatoria que nunca se activa mutuamente se rechaza con `-32021`, no con `-32601` ni `-32602`.
- Un cambio incompatible en una extensión necesita un identificador nuevo; una adición no incompatible no.
- Las extensiones están desactivadas por defecto en cliente y servidor; la conformidad con la especificación del núcleo nunca exige implementar ninguna.

Fuente: `certifications/mcpa/research/mcp-2026-07-28-brief.md`, sección 14.
