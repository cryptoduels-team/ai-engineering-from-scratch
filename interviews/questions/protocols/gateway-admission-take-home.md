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

Take-home. Construye el módulo de admisión de un gateway MCP. Toma los resultados de `tools/list` de varios servidores y produce un conjunto admitido, un conjunto rechazado y un audit trail. Debe pagear cada lista completa, pinne cada descriptor, cualifica nombres antes de hacer merge, rechaza un descriptor que espeja un parámetro sensible a un header o coloca `x-mcp-header` en cualquier lugar que no sea una propiedad top-level directa, valida resultados estructurados contra output schemas en el path de invoke, y emite eventos de auditoría de header que llevan nombres y nunca valores. Describe tu diseño, los tests que envías, y la evidencia que un revisor debería esperar.

## Respuesta corta

Corre las cinco puertas en orden y mantenlas separadas. Discover con un loop de cursor opaco que pare solo cuando `nextCursor` esté ausente o sea `null`; admite cada descriptor contra un digest canónico de descriptor completo, un full schema-tree walk para `x-mcp-header`, y una política de nombres sensibles; cualifica cada tool como `<server>.<tool>` antes del merge; y valida `structuredContent` contra el output schema publicado antes de que nada llegue al modelo. Los tests prueban que un descriptor rechazado no bloquea las tools válidas, que un cursor de string vacío continúa, que una anotación bajo `oneOf`, `items` o `$ref` es rechazada, y que un `inputSchema` cambiado falla el pin. La evidencia es el trace de páginas, los conjuntos admitido y rechazado, el ledger de digests y los eventos de auditoría redactados.

## Respuesta completa

### Módulos

| Módulo | Responsabilidad |
|---|---|
| `discover` | loop de cursor opaco por servidor; registra cada request como un trace de páginas |
| `admit` | digest canónico, schema walk, política de header, tripwire del scanner |
| `namespace` | nombres cualificados, mapeo al backend, política de colisión |
| `consume` | validación de argumentos antes del invoke, validación de resultados antes del uso por el modelo |
| `audit` | nombres de header, categorías de rechazo, digests; ningún valor |

### Reglas de admisión

1. Canonicaliza el descriptor con keys ordenadas y separadores compactos, hashealo, y almacena el digest bajo el nombre cualificado con evidencia del publisher y hora de aprobación. Una key desconocida se pone en cuarentena. Un digest cambiado es un rug pull y se pone en cuarentena hasta re-aprobación.
2. Recorre el árbol entero de `inputSchema`. `x-mcp-header` es legal solo en un miembro directo de `inputSchema.properties`, con tipo string, integer o boolean, un nombre de header token no vacío único sin regardar mayúsculas, y valores enteros dentro del rango seguro de JavaScript. Recházalo bajo un objeto anidado, una rama `oneOf`, `items`, un target `$ref` o cualquier output schema.
3. Rechaza un descriptor cuya propiedad espejada se nombre `password`, `secret`, `token`, `api_key` o `authorization`.
4. Corre el scanner estático por role tags, instruction overrides, ocultamiento, acceso a secretos y destinos oscurecidos. Trata un hit como evidencia de revisión, no como un veredicto.
5. Un descriptor sin un objeto de input schema es rechazado; una tool sin argumentos declara `{"type": "object", "additionalProperties": false}`.
6. Almacena el namespace de publisher verificado y la identidad `server/discover` en vivo con el registro aprobado. En un refresh posterior, pon en cuarentena un servidor cuyo namespace o identidad en vivo difieran, incluso cuando cada digest de descriptor aún matche.

### Namespacing y merge

Los nombres cualificados son los nombres públicos del gateway. Registra el mapeo al backend aparte. Ordena antes de hacer merge para que el orden local no dependa del timing del proceso. Nunca dejes que el orden de discovery decida una colisión.

### El path de invoke

Valida los argumentos antes de la llamada. Codifica los valores de header espejados como ASCII visible simple o el sentinel base64 UTF-8 exacto. Valida `structuredContent` como cualquier valor JSON contra el output schema, incluyendo resultados con `isError: true`. Audita el nombre de header y la decisión de encoding, nunca el valor.

### Tests a enviar

- Una lista de dos páginas cuya primera página devuelve `""` como cursor produce dos requests.
- Un descriptor unsafe es rechazado y cada descriptor válido en el mismo servidor es admitido.
- Una anotación bajo `oneOf`, `items`, un `properties` anidado o una definición `$ref` es rechazada incluso cuando esa rama nunca se usa.
- Cambiar `inputSchema` sin cambiar la descripción falla el pin.
- Un descriptor sin cambios detrás de una identidad `server/discover` cambiada se pone en cuarentena.
- Dos servidores que exponen ambos `search` se vuelven dos nombres cualificados y dos digests.
- Un resultado de array pasa un output schema de array y un objeto lo falla.
- Los eventos de auditoría de header contienen nombres y ningún valor, chequeado por un test que busque el valor con grep.

### Evidencia para el revisor

El capstone califica la evidencia de admisión: namespace de publisher verificado e identidad `server/discover` en vivo, discovery paginado determinista y completo, validación de descriptor antes de la exposición al modelo, salida estructurada validada, y metadata de ruteo que preserva las fronteras de autorización. Capture el descriptor, el trace de páginas, el conjunto admitido, el conjunto rechazado con una razón por descriptor, el ledger de digests y un resultado validado. No reclamés compatibilidad de gateway desde un `tools/call` exitoso solo.

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué no parar la paginación cuando el array `tools` de una página está vacío? Esperado: la vaciedad es elección del servidor; continúa mientras `nextCursor` esté presente y no sea `null`.
- **Nivel 4:** Dos servidores devuelven descriptors byte-idénticos bajo nombres distintos. ¿Qué sostiene el ledger? Esperado: dos keys cualificadas con dos digests; el mismo digest bajo keys distintas está bien, y un digest distinto bajo la misma key es el rug pull.
- **Nivel 4:** El scanner marca una oración de advertencia legítima en una descripción. ¿Qué pasa? Esperado: revisión, no rechazo automático; el scanner es un tripwire y una persona aprueba el descriptor completo.
- **Nivel 4:** Un descriptor pasa cada verificación y está envenenado desde el día uno. ¿Qué lo atrapa? Esperado: nada automático; el diseño necesita una cola de revisión antes del primer pin, porque la igualdad de hashes prueba estabilidad y no seguridad.

## Respuestas incorrectas

- "Hashea la descripción; los schemas rara vez cambian." Los cambios de schema y de anotación son el rug pull; pinnea el descriptor canónico completo.
- "Confía en el orden determinista del servidor y sáltate el sort." El orden del registry local no debe depender del timing del arranque del proceso; ordena antes de hacer merge.
- "Loguea valores de header para hacer el debugging más fácil." Un valor espejado puede ser routing data o, en un descriptor malo, un secreto; audita solo nombres y categorías de rechazo.

## Enseñado en

La [lección de tool poisoning](../../../phases/13-tools-and-protocols/15-mcp-security-tool-poisoning/) da el pin y el scanner, la [lección de tool contracts](../../../phases/13-tools-and-protocols/28-mcp-tool-contracts-and-content/) da las reglas de header y cursor, y el [capstone](../../../phases/19-capstone-projects/13-mcp-server-with-registry/) nombra la evidencia de admisión.