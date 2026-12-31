---
id: gateway-admission-take-home
title: Build the admission gate of an MCP gateway
card: protocols
kind: take-home
level: 4
roles: [agentic-ai-engineer, forward-deployed-ai-engineer]
rounds: [take-home, coding]
tags: [mcp, gateway, admission, pagination, x-mcp-header, take-home]
minutes: 60
lessons: [phases/13-tools-and-protocols/15-mcp-security-tool-poisoning, phases/13-tools-and-protocols/28-mcp-tool-contracts-and-content, phases/19-capstone-projects/13-mcp-server-with-registry]
manuals: []
practice: [tool-call-parser]
cheatsheet: [mcp-gateways-operations, mcp-security-auth]
related: [protocols/descriptor-pin-rug-pull, protocols/empty-cursor-stops-early, protocols/header-body-mismatch-order]
updated: 2026-11-03
---

Take-home. Construye el módulo de admisión de un gateway MCP. Toma los resultados de `tools/list` de varios servidores y produce un conjunto admitido, un conjunto rechazado y un audit trail. Debe paginar cada lista completa, fijar el pin de cada descriptor, cualificar nombres antes de fusionar, rechazar un descriptor que espeje un parámetro sensible a una cabecera o coloque `x-mcp-header` en cualquier lugar que no sea una propiedad top-level directa, validar resultados estructurados contra output schemas en el path de invocación, y emitir eventos de auditoría de cabecera que llevan nombres y nunca valores. Describe tu diseño, las pruebas que envías, y la evidencia que una persona revisora debería esperar.

## Respuesta corta

Ejecuta las cinco puertas en orden y mantenlas separadas. Descubre con un bucle de cursor opaco que pare solo cuando `nextCursor` esté ausente o sea `null`; admite cada descriptor contra un digest canónico de descriptor completo, un full schema-tree walk para `x-mcp-header`, y una política de nombres sensibles; cualifica cada herramienta como `<server>.<tool>` antes de la fusión; y valida `structuredContent` contra el output schema publicado antes de que nada llegue al modelo. Las pruebas comprueban que un descriptor rechazado no bloquea las herramientas válidas, que un cursor de cadena vacía continúa, que una anotación bajo `oneOf`, `items` o `$ref` es rechazada, y que un `inputSchema` cambiado hace fallar el pin. La evidencia es el trace de páginas, los conjuntos admitido y rechazado, el registro de digests y los eventos de auditoría redactados.

## Respuesta completa

### Módulos

| Módulo | Responsabilidad |
|---|---|
| `discover` | bucle de cursor opaco por servidor; registra cada solicitud como un trace de páginas |
| `admit` | digest canónico, recorrido del esquema, política de cabecera, tripwire del scanner |
| `namespace` | nombres cualificados, mapeo al backend, política de colisión |
| `consume` | validación de argumentos antes del invoke, validación de resultados antes del uso por el modelo |
| `audit` | nombres de cabecera, categorías de rechazo, digests; ningún valor |

### Reglas de admisión

1. Canonicaliza el descriptor con claves ordenadas y separadores compactos, aplícale un hash, y almacena el digest bajo el nombre cualificado con evidencia del publicador y hora de aprobación. Una clave desconocida se pone en cuarentena. Un digest cambiado es un rug pull y se pone en cuarentena hasta re-aprobación.
2. Recorre el árbol entero de `inputSchema`. `x-mcp-header` es legal solo en un miembro directo de `inputSchema.properties`, con tipo string, integer o boolean, un nombre de header token no vacío único sin distinguir mayúsculas, y valores enteros dentro del rango seguro de JavaScript. Recházalo bajo un objeto anidado, una rama `oneOf`, `items`, un target `$ref` o cualquier output schema.
3. Rechaza un descriptor cuya propiedad espejada se nombre `password`, `secret`, `token`, `api_key` o `authorization`.
4. Ejecuta el scanner estático por role tags, instruction overrides, ocultamiento, acceso a secretos y destinos oscurecidos. Trata un hit como evidencia de revisión, no como un veredicto.
5. Un descriptor sin un objeto de input schema es rechazado; una herramienta sin argumentos declara `{"type": "object", "additionalProperties": false}`.
6. Almacena el namespace de publicador verificado y la identidad `server/discover` en vivo con el registro aprobado. En un refresco posterior, pon en cuarentena un servidor cuyo namespace o identidad en vivo difieran, incluso cuando cada digest de descriptor aún coincida.

### Namespacing y fusión

Los nombres cualificados son los nombres públicos del gateway. Registra el mapeo al backend aparte. Ordena antes de fusionar para que el orden local no dependa del timing del proceso. Nunca dejes que el orden de discovery decida una colisión.

### El path de invocación

Valida los argumentos antes de la llamada. Codifica los valores de cabecera espejados como ASCII visible simple o el sentinel base64 UTF-8 exacto. Valida `structuredContent` como cualquier valor JSON contra el output schema, incluyendo resultados con `isError: true`. Audita el nombre de cabecera y la decisión de encoding, nunca el valor.

### Pruebas a enviar

- Una lista de dos páginas cuya primera página devuelve `""` como cursor produce dos solicitudes.
- Un descriptor unsafe es rechazado y cada descriptor válido en el mismo servidor es admitido.
- Una anotación bajo `oneOf`, `items`, un `properties` anidado o una definición `$ref` es rechazada incluso cuando esa rama nunca se usa.
- Cambiar `inputSchema` sin cambiar la descripción hace fallar el pin.
- Un descriptor sin cambios detrás de una identidad `server/discover` cambiada se pone en cuarentena.
- Dos servidores que exponen ambos `search` se vuelven dos nombres cualificados y dos digests.
- Un resultado de array pasa un output schema de array y un objeto lo falla.
- Los eventos de auditoría de cabecera contienen nombres y ningún valor, comprobado por una prueba que busque el valor con grep.

### Evidencia para quien revisa

El capstone califica la evidencia de admisión: namespace de publicador verificado e identidad `server/discover` en vivo, discovery paginado determinista y completo, validación de descriptor antes de la exposición al modelo, salida estructurada validada, y metadata de enrutado que preserva las fronteras de autorización. Captura el descriptor, el trace de páginas, el conjunto admitido, el conjunto rechazado con una razón por descriptor, el registro de digests y un resultado validado. No declares compatibilidad de gateway solo desde un `tools/call` exitoso.

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué no parar la paginación cuando el array `tools` de una página está vacío? Esperado: la vaciedad es elección del servidor; continúa mientras `nextCursor` esté presente y no sea `null`.
- **Nivel 4:** Dos servidores devuelven descriptores byte-idénticos bajo nombres distintos. ¿Qué sostiene el registro? Esperado: dos claves cualificadas con dos digests; el mismo digest bajo claves distintas está bien, y un digest distinto bajo la misma clave es el rug pull.
- **Nivel 4:** El scanner marca una oración de advertencia legítima en una descripción. ¿Qué pasa? Esperado: revisión, no rechazo automático; el scanner es un tripwire y una persona aprueba el descriptor completo.
- **Nivel 4:** Un descriptor pasa cada verificación y está envenenado desde el día uno. ¿Qué lo atrapa? Esperado: nada automático; el diseño necesita una cola de revisión antes del primer pin, porque la igualdad de hashes prueba estabilidad y no seguridad.

## Respuestas incorrectas

- "Aplica un hash a la descripción; los schemas rara vez cambian." Los cambios de esquema y de anotación son el rug pull; fija el pin del descriptor canónico completo.
- "Confía en el orden determinista del servidor y sáltate el sort." El orden del registro local no debe depender del timing del arranque del proceso; ordena antes de fusionar.
- "Registra valores de cabecera para depurar más fácil." Un valor espejado puede ser routing data o, en un descriptor malo, un secreto; audita solo nombres y categorías de rechazo.

## Enseñado en

La [lección de tool poisoning](../../../phases/13-tools-and-protocols/15-mcp-security-tool-poisoning/) da el pin y el scanner, la [lección de tool contracts](../../../phases/13-tools-and-protocols/28-mcp-tool-contracts-and-content/) da las reglas de header y cursor, y el [capstone](../../../phases/19-capstone-projects/13-mcp-server-with-registry/) nombra la evidencia de admisión.