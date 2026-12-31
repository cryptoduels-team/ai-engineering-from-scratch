## Pista 1

La respuesta es texto JSON, y cada campo `arguments` dentro de ella también es texto JSON. Llama a `json.loads` sobre el cuerpo, y luego llámalo de nuevo sobre cada cadena `arguments`.

## Pista 2

Escribe una función recursiva que tome un schema, un valor, una ruta y la lista de errores. Añade a la lista y no devuelve nada. `validate_args` la arranca desde la ruta vacía y muestra la ruta vacía como `/`.

## Pista 3

Comprueba `bool` antes que `int` cuando asignes el tipo JSON de un valor. En Python, `isinstance(True, int)` es true.

## Pista 4

Devuelve justo después de un error de tipo o de enum. Para un objeto, termina el bucle de `required` antes de recorrer las claves del valor. Escapa `~` antes que `/` en un segmento de ruta, o el `~` de `~1` se escaparía una segunda vez.