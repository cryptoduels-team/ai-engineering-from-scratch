---
id: empty-cursor-stops-early
title: The pagination loop that ends two pages short
card: protocols
kind: code-reading
level: 2
roles: [agentic-ai-engineer, ai-developer-relations-engineer]
rounds: [coding, debugging]
tags: [mcp, pagination, cursor, tools-list, code-reading]
minutes: 7
lessons: [phases/13-tools-and-protocols/28-mcp-tool-contracts-and-content]
manuals: []
practice: []
cheatsheet: [mcp-client-transports]
related: [protocols/two-error-layers]
updated: 2026-11-03
---

Un cliente recolecta la lista de herramientas de un servidor MCP con este bucle:

```python
tools = []
cursor = None
while True:
    result = call("tools/list", cursor=cursor)
    tools.extend(result["tools"])
    if not result.get("nextCursor"):
        break
    cursor = result["nextCursor"]
```

Contra un servidor el cliente solo ve la primera página, y el trace muestra una sola solicitud. Lee el código y encuentra el bug. Luego nombra dos cosas más que un cliente nunca debe hacer con un cursor.

## Respuesta corta

El bucle prueba el cursor por truthiness, y una cadena vacía es un cursor válido. El servidor devolvió `""` después de su primera página, la prueba lo leyó como `false`, y el bucle paró antes de la segunda solicitud. Para solo cuando `nextCursor` esté ausente o sea `null`, y envía el valor de vuelta exactamente como se recibió. Un cliente tampoco debe decodificar un cursor ni comparar dos cursores por orden.

## Respuesta completa

### La única decisión que recibe un cliente

```python
if result.get("nextCursor") is None:
    break
cursor = result["nextCursor"]
```

El servidor escoge el tamaño de página y el formato del cursor. El servidor de ejemplo en la lección devuelve a propósito `""` después de su primera página, y el trace correcto es una solicitud sin cursor seguida de una solicitud con el cursor `""`.

### Los cursores son opacos

No decodifiques un cursor, ni lo incrementes, ni lo compares con un cursor previo, ni infieras un número de página desde él. Un servidor puede firmar un cursor, ligarlo a una versión de catálogo, o mapearlo a estado privado. Ese es el detalle del servidor y puede cambiar sin aviso. Un cursor inválido devuelve JSON-RPC invalid params, `-32602`.

### Por qué importa el bug

La lista de herramientas es la primera puerta del pipeline del contrato: discover, admit, invoke, execute, consume. Un cliente que suelta las últimas páginas expone un catálogo parcial al modelo y puede perderse el descriptor que se le pidió admitir o rechazar. El discovery debe ser determinista y completo antes de que arranque la admisión.

## Preguntas de seguimiento

- **Nivel 2:** Llega una página con `nextCursor` presente y un array `tools` vacío. ¿Continúas? Esperado: sí; continúa siempre que `nextCursor` esté presente y no sea `null`.
- **Nivel 2:** Un cursor parece base64. ¿Puede el cliente decodificarlo para saltar adelante? Esperado: no; el valor es opaco, y el servidor puede firmarlo o ligarlo a una versión de catálogo.
- **Nivel 3:** ¿Qué debería poner un servidor en un cursor para que un cliente no pueda abusar de él? Esperado: un token firmado o mapeado por el servidor, ligado a una versión de catálogo donde haga falta, con un valor inválido o vencido rechazado como `-32602`.
- **Nivel 4:** ¿Qué evidencia prueba un discovery paginado completo para un gateway? Esperado: el trace de páginas, los conjuntos de descriptores admitidos y rechazados, y una comprobación de que llamadas repetidas dan el mismo orden lógico.

## Respuestas incorrectas

- "Una cadena vacía significa que no hay más páginas." Es un cursor válido. Solo la ausencia o `null` termina el bucle.
- "Analiza el cursor para calcular el número de página." El formato pertenece al servidor y puede ser estado firmado o privado.
- "Compara el cursor nuevo con el viejo para detectar un bucle." Los clientes no deben comparar cursores por orden.

## Enseñado en

La [lección de tool contracts](../../../phases/13-tools-and-protocols/28-mcp-tool-contracts-and-content/) muestra el trace de cursor de dos solicitudes y la regla del cursor opaco.