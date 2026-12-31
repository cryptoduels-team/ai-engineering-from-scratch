---
description: Una referencia de una página para el dominio "Security and Governance" de MCPA, alineada a MCP 2026-07-28.
---

# Mapa de fronteras de confianza

Una referencia de una página para el dominio "Security and Governance" de MCPA, alineada a MCP 2026-07-28.

## Las cinco zonas

| Zona | Qué es | Confianza por defecto |
|------|--------|-----------------------|
| Usuario y host | La persona y la aplicación que ejecuta | Raíz de confianza; toda otra zona gana confianza a partir de una elección hecha aquí |
| Cliente | El componente dentro del host que habla con un servidor | Totalmente confiable; el host lo posee y lo incrusta |
| Servidor | Un programa aparte, a menudo de terceros, local o remoto | No confiable por defecto, incluso a través de una tubería stdio local |
| Sistemas externos | Todo aquello a lo que el propio servidor llama | No confiable, y normalmente invisible por completo para el cliente |
| Modelo | El modelo de lenguaje que lee el contexto ensamblado | Aguas abajo de todas las zonas; debe tratar el contenido originado en el servidor como dato, no como instrucción |

## Qué entra no confiable en el modelo

- `name`, `description`, `icons` y `annotations` de una herramienta
- Los bloques `content` y el `structuredContent` del resultado de `tools/call`
- El texto y el contenido blob de `resources/read`
- El texto `instructions` de `server/discover`
- Todo lo incrustado dentro de cualquiera de los anteriores, incluido el texto que parece una instrucción

## Reglas que aplicar

- **Identidad autodeclarada**: `clientInfo` y `serverInfo` son solo para visualización, registro y depuración. Una decisión de confianza usa el propio registro del host sobre a qué servidor se conectó, nunca el nombre que la conexión declara para sí misma.
- **Anotaciones no confiables**: trata `readOnlyHint`, `destructiveHint`, `idempotentHint` y `openWorldHint` como no confiables salvo que el servidor que las declara esté en la lista de confianza del host. En caso contrario, recurre a los valores por defecto seguros (false, true, false, true) para cualquier decisión de seguridad.
- **Seguridad de los iconos**: acepta solo URIs de icono `https:` y `data:`. Rechaza `javascript:`, `file:`, `ftp:` y cualquier otro esquema. Descarga sin credenciales y trata las cargas SVG como potencialmente ejecutables.
- **Aislamiento entre servidores**: una instrucción incrustada dentro del contenido de un servidor nunca debe, por sí sola, justificar una llamada a la herramienta de otro servidor. Solo una elección que el modelo haga por su cuenta puede cruzar esa frontera, y esa elección sigue pasando por la puerta de consentimiento para una llamada con efectos secundarios.
- **Consentimiento de servidores locales (SEP-1024)**: un cliente que ofrezca instalación de un servidor local en un clic debe mostrar el comando exacto, sin abreviar, y exigir la aprobación explícita del usuario antes de ejecutarlo.
- **DNS rebinding**: un servidor HTTP local valida la cabecera `Origin` y rechaza todo lo que no reconozca, en lugar de confiar en cualquier petición que llegue a `127.0.0.1`.
- **Credenciales en stdio**: lee las credenciales del entorno. No ejecutes el flujo de autorización OAuth sobre un transporte stdio.

## Lista de comprobación de señales de alarma

- El contenido del resultado de una herramienta contiene una instrucción que nombra a otro servidor o herramienta
- Una URI de icono usa un esquema distinto de `https` o `data`
- Se confía en un `destructiveHint: false` de un servidor que no está en la lista de permitidos
- Un comando de lanzamiento local se leyó del contenido devuelto en lugar de la propia configuración del host
- Un servidor HTTP local acepta peticiones sin importar su cabecera `Origin`
- `serverInfo.name` se usa en algún lugar en una decisión de autorización o de confianza

## Recuerda para el examen

- `clientInfo` y `serverInfo` nunca son una decisión de seguridad, solo visualización.
- Las anotaciones de herramientas son indicaciones, no garantías, incluso viniendo de un servidor en el que el host confía un poco.
- Un escenario de compromiso de un servidor local se remonta al requisito de consentimiento de SEP-1024.
- La solución para una instrucción incrustada entre servidores es la negativa en el host, no un error JSON-RPC; el intercambio de red que la porta puede ser perfectamente válido.

Fuente: `certifications/mcpa/research/mcp-2026-07-28-brief.md`, secciones 3, 12 y 13.
