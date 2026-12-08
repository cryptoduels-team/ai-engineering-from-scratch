## Por qué los arguments son una cadena

La lección de function calling muestra que un proveedor envía `arguments` como una cadena JSON, y los demás envían un objeto. Una cadena permite al proveedor enviar los arguments en streaming, token por token. El costo es un segundo `json.loads`, y esa llamada puede fallar cuando el modelo escribe JSON malo. Un parser que lanza `ValueError` le permite al agente enviar el error de vuelta al modelo.

## Por qué las rutas y un orden fijo

La lección del registro de herramientas devuelve rutas de JSON pointer, porque un modelo corrige `/lines/1/qty: expected integer, got number` más rápido que una frase. Un orden de errores fijo hace que la salida sea la misma en cada ejecución. Así un test puede compararla, y un bucle de reintento puede ver cuándo el modelo no progresa.

## La trampa del booleano

En Python, `bool` es una subclase de `int`. Sin una comprobación separada, `true` pasa como entero y como número. JSON Schema mantiene estos tipos separados, así que el validador también debe hacerlo.

## Hacia dónde va esto

La lección del registro añade `minLength`, `maxLength` y `pattern`, y sugiere `$ref` después. Las lecciones de MCP validan la entrada de las herramientas con el mismo tipo de schema antes de que un servidor ejecute la herramienta.