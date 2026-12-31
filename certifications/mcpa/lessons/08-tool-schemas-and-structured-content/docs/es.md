# El contrato dentro de una definición de herramienta

> Un inputSchema no es una sugerencia que el modelo pueda aproximar: un servidor comprueba los argumentos contra él antes de que llegue a ejecutarse un manejador, y un argumento roto sigue volviendo como un resultado que el modelo puede leer y arreglar.

**Tipo:** Referencia
**Idiomas:** Python
**Prerequisitos:** Lección 07
**Tiempo:** ~45 minutos

## Objetivos de aprendizaje

- Nombrar los campos de una definición de herramienta más allá de nombre y descripción, incluyendo outputSchema, icons y annotations, y enunciar la única cosa que inputSchema nunca debe ser
- Explicar por qué JSON Schema 2020-12 es el dialecto predeterminado para inputSchema y outputSchema, cuándo un schema declara explícitamente otro distinto, y qué relajó SEP-2106 sobre qué palabras clave puede usar un schema
- Trazar cómo structuredContent se conforma a outputSchema y por qué un servidor también serializa ese mismo valor en un bloque de contenido de texto
- Enunciar las reglas de nombres de herramientas y por qué un host que agrega varios servidores prefija nombres en vez de confiar en serverInfo para la unicidad
- Separar una herramienta desconocida, un error de protocolo, de argumentos que fallan un schema, un error de ejecución de herramienta con isError true, y explicar por qué solo el segundo llega de forma fiable al modelo

## El problema

El paso de descubrimiento de la lección 07 le da a un cliente una lista de herramientas, cada una con un nombre y una descripción que un modelo puede leer. Una descripción es, sin embargo, prosa, y la prosa no es algo contra lo que un programa compruebe un objeto de argumentos. "Busca un producto por su SKU" le dice a un lector qué hace la herramienta. No dice si el campo se escribe sku o productId, si es una cadena o un entero, ni qué debería pasar si la llamada lo omite por completo.

Una definición de herramienta cierra ese hueco con una segunda parte más estricta: inputSchema, un objeto JSON Schema que todo cliente y todo servidor pueden leer de la misma manera. No es documentación puesta al lado del código. Es la forma que debe tener un objeto de argumentos antes de que se permita ejecutar un manejador, y un servidor conforme lo comprueba en cada llamada, independientemente de lo cuidadosamente que el cliente alegue ya haber construido los argumentos.

Acertar esa comprobación importa por una segunda razón que el examen pondera mucho. Una violación de schema y un nombre de herramienta inventado se parecen desde lejos, ambos son "la llamada no funcionó", pero MCP 2026-07-28 los trata completamente distinto en los mensajes. Confundir los dos es uno de los errores más comunes que comete una implementación, y es la corrección específica que hace esta lección sobre una intuición fácil pero equivocada: que cualquier tools/call inválido debería volver como un error JSON-RPC.

## El concepto

Una definición de herramienta lleva más que nombre, descripción e inputSchema. El conjunto completo es: name, un title opcional para mostrarlo, description, icons opcionales, el inputSchema requerido, un outputSchema opcional, annotations opcionales (pistas como readOnlyHint y destructiveHint, no confiables salvo que el servidor mismo sea confiable, cubierto a fondo cuando llegues a leer un manifest completo), y un `_meta` opcional. La única regla dura en todo ello: inputSchema debe ser un objeto JSON Schema válido y nunca debe ser null. Para una herramienta sin parámetros, la forma recomendada es `{"type": "object", "additionalProperties": false}`, que acepta solo un objeto vacío; `{"type": "object"}` a secas aceptaría igualmente un objeto que lleve propiedades que nadie pidió.

Tanto inputSchema como outputSchema son JSON Schema. Cuando un schema no tiene el campo $schema, su valor predeterminado es JSON Schema 2020-12. Un schema puede declarar explícitamente un dialecto distinto:

```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "type": "object",
  "properties": {"a": {"type": "number"}},
  "required": ["a"]
}
```

Antes de SEP-2106, inputSchema estaba restringido a type, properties y required, lo que hacía imposibles palabras clave de composición como oneOf. Desde SEP-2106, inputSchema mantiene type: object (los argumentos son siempre un objeto) pero permite cualquier otra palabra clave 2020-12, y outputSchema permite cualquier JSON Schema válido en general, sin requisito de type: object, porque la salida de una herramienta puede ser un objeto, un array o un primitivo:

```json
{
  "type": "object",
  "oneOf": [
    {"properties": {"id": {"type": "string"}}, "required": ["id"]},
    {"properties": {"name": {"type": "string"}}, "required": ["name"]}
  ]
}
```

Dos restricciones se aplican una vez que un schema puede llevar JSON Schema arbitrario. Primero, un $ref que resuelva a un URI de red, una dirección https absoluta en vez de un puntero al mismo documento como #/$defs/Sku, nunca debe ser dereferenciado automáticamente. Un validador ingenuo que traiga cada $ref que encuentra le entrega a un atacante una manera de hacer que el servidor emita peticiones a hosts arbitrarios. Puede existir un modo de obtención opt-in, pero tiene que estar apagado por defecto, en allowlist y acotado. Segundo, las palabras clave de composición (anyOf, oneOf, allOf, if/then/else) y $defs deberían estar acotadas, por profundidad, por número de subschemas, o por presupuesto de tiempo, para que un schema patológico no convierta la validación misma en un servicio de denegación.

outputSchema y structuredContent trabajan juntos. structuredContent puede ser cualquier valor JSON, no solo un objeto: un array de registros o un número pelado son ambos legales cuando outputSchema lo dice. Cuando outputSchema existe, el servidor debe devolver structuredContent que se conforme a él, y para compatibilidad con un cliente que solo lee texto, el servidor también debería serializar ese mismo valor en un bloque de contenido de texto:

```json
{
  "content": [{"type": "text", "text": "{\"sku\": \"SKU-100\", \"priceUsd\": 24.99}"}],
  "structuredContent": {"sku": "SKU-100", "priceUsd": 24.99}
}
```

Los nombres tienen reglas también: de 1 a 128 caracteres, sensibles a mayúsculas, construidos solo con letras, dígitos, guion bajo, guion y punto, únicos dentro de un servidor. Un host que agrega herramientas de varios servidores todavía puede colisionar en un nombre como search, que es por lo que prefija nombres con un identificador de servidor en vez de apoyarse en serverInfo.name, que la especificación explícitamente no garantiza que sea único.

Ahora la corrección. Cuando los argumentos fallan inputSchema, un campo requerido que falta, un tipo equivocado, un valor fuera de un enum, una propiedad extra que un schema prohíbe, eso es un error de ejecución de herramienta: un resultado normal con isError: true y contenido explicando qué arreglar. No es un error JSON-RPC, y específicamente no `-32602`. Un error de protocolo, incluido `-32602` para un nombre de herramienta que el servidor nunca anunció, o una petición que falla el schema CallToolRequest mismo, está reservado para problemas que el modelo no puede arreglar probando mejores argumentos. SEP-1303 hizo explícita esta separación después de que las implementaciones siguieran reportando fallos de schema como errores de protocolo: un cliente solo muestra al modelo de forma fiable errores de ejecución de herramienta, así que un fallo de validación escondido dentro de un error de protocolo significa que el modelo repite el mismo error sin manera de aprender por qué.

```figure
mcpa-08-schema-contract
```

## Laboratorio interactivo

La figura coloca el inputSchema y outputSchema de una herramienta a la izquierda, junto a un paso de validación que o deja pasar una llamada al manejador o la devuelve. Sigue los dos resultados: un fallo de schema produce un resultado con isError: true, por un camino punteado que nunca llega al manejador; un aprobado ejecuta el manejador y produce structuredContent junto a su espejo de texto. A la derecha, un nombre que el servidor nunca anunció toma un camino completamente aparte directo a un error de protocolo, -32602, porque no hay schema que comprobar contra una herramienta que no existe. Abre code/main.py y ejecútalo, luego empareja cada respuesta impresa con cuál de los dos caminos la produjo.

```bash
python3 code/main.py
```

Lee la transcripción en orden: una llamada válida a lookup_product, luego cuatro maneras de fallar su schema (sku faltante, un valor de enum fuera de region, sku enviado con el tipo equivocado, y una propiedad extra que el schema prohíbe), luego la herramienta sin parámetros server_time llamada correctamente y luego con una propiedad que no acepta, y finalmente una llamada nombrando una herramienta que el servidor nunca registró. Cada uno de los fallos de schema vuelve como contenido con isError: true. Solo el último, el nombre desconocido, vuelve como error JSON-RPC.

## Laboratorio de práctica

Extiende build_catalog_server en code/main.py con una tercera herramienta, list_regions, cuyo outputSchema describe un array de cadenas en la raíz en vez de un objeto, haciendo juego con el structuredContent array y primitivo que SEP-2106 permite. Dale un inputSchema vacío usando la forma recomendada sin parámetros, y haz que su manejador devuelva una lista simple de Python. Confirma con validate_arguments que el array que devuelves no tiene errores de campo requerido o de tipo contra tu nuevo schema (el validador de esta lección comprueba type, properties, required, enum y additionalProperties, el mismo subconjunto que una biblioteca JSON Schema de producción extendería al vocabulario 2020-12 completo). Luego intenta registrar una herramienta cuyo inputSchema contenga un $ref que apunte a un host de red distinto del ya rechazado en `attempt_network_ref_registration`, y confirma que el registro se rechaza del mismo modo, antes de que ninguna llamada contra ella pudiera ejecutarse nunca.

## Artefacto entregado

outputs/tool-schema-reference.md es una referencia de una página: cada campo de una definición de herramienta, el dialecto JSON Schema y las reglas de $ref, el contrato de outputSchema y structuredContent, las reglas de nombres de herramientas, y una tabla contrastando los dos canales de error con ejemplos concretos de cada uno. Tenla abierta junto al resultado tools/list de un servidor desconocido cuando necesites saber rápido si una llamada que estás a punto de enviar pasará.

## Verifícalo

Ejecuta los tests desde el directorio de la lección:

```bash
python3 -m unittest discover code/tests
```

Comprueban las afirmaciones de esta lección: los argumentos válidos producen structuredContent que a su vez pasa la validación contra outputSchema, un campo requerido faltante y un tipo equivocado y una violación de enum y una propiedad extra prohibida vuelven todos como isError: true en vez de un error JSON-RPC, el schema sin parámetros acepta un objeto vacío pero rechaza uno con una propiedad extra, un nombre de herramienta desconocido vuelve como error de protocolo en vez de isError, un $ref de red es rechazado en el registro, y las reglas de nombres de herramientas aceptan y rechazan los nombres correctos. El verificador de mensajes del protocolo del repositorio también valida la transcripción de la lección contra las reglas de 2026-07-28:

```bash
python3 scripts/check_mcpa_wire.py certifications/mcpa/lessons/08-tool-schemas-and-structured-content
```

## Conexión con el proyecto final

La revisión del proyecto final te pide defender cada herramienta de un ecosistema que ensamblas, y "el schema lo atrapará" solo es cierto si el schema es preciso y el servidor realmente lo impone como error de ejecución de herramienta en vez de un error de protocolo que un cliente pudiera esconderle al modelo. Trae de vuelta las reglas de nombres y el rechazo de $ref cuando una herramienta de tu diseño del proyecto final acepta entrada con forma de usuario o referencia un fragmento de schema compartido, y trae de vuelta la separación de dos canales de error cada vez que decidas cómo un manejador debería reportar un problema que encuentre.

## Términos clave

| Término | Significado |
|---------|-------------|
| inputSchema | El objeto JSON Schema requerido en una definición de herramienta que un objeto de argumentos válido debe satisfacer |
| outputSchema | Un objeto JSON Schema opcional con el que structuredContent debe conformarse |
| structuredContent | Cualquier valor JSON que devuelve un resultado de herramienta, validado contra outputSchema cuando existe |
| additionalProperties | Una palabra clave de schema que, puesta en false, rechaza un objeto de argumentos que lleve una propiedad no declarada |
| $ref | Una palabra clave de schema que puede apuntar a otra ubicación; un objetivo URI de red nunca debe dereferenciarse automáticamente |
| Error de ejecución de herramienta | Un resultado normal con isError true, reportando un problema como un fallo de schema que el modelo puede leer y corregir |
| Error de protocolo | Un error JSON-RPC como -32602, reportando un problema que el modelo no puede arreglar ajustando argumentos, como un nombre de herramienta desconocido |
| Reglas de nombres de herramientas | De 1 a 128 caracteres, sensibles a mayúsculas, limitados a letras, dígitos, guion bajo, guion y punto, únicos dentro de un servidor |

## Lecturas adicionales

- [Especificación MCP 2026-07-28, Tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools), para los campos normativos, reglas de schema y manejo de errores que cubre esta lección
- [Especificación MCP 2026-07-28, JSON Schema Usage](https://modelcontextprotocol.io/specification/2026-07-28/basic/index#json-schema-usage), para el dialecto y las reglas de resolución de $ref
- [SEP-2106, tools inputSchema y outputSchema se conforman a JSON Schema 2020-12](https://modelcontextprotocol.io/seps/2106-json-schema-2020-12)
- [SEP-1303, errores de validación de entrada como errores de ejecución de herramienta](https://modelcontextprotocol.io/seps/1303-input-validation-errors-as-tool-execution-errors)
- `certifications/mcpa/research/mcp-2026-07-28-brief.md`, secciones 5 y 10
- `phases/13-tools-and-protocols/05-tool-schema-design`, sobre nombres y diseño de parámetros para la selección del modelo
- `phases/13-tools-and-protocols/28-mcp-tool-contracts-and-content`, sobre la frontera de ejecución de JSON Schema y los bloques de contenido