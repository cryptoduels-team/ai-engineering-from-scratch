# Recursos: contenido direccionable para un servidor sin estado

> Una herramienta responde a una pregunta haciendo algo. Un recurso la responde siendo algo que el host ya puede señalarsele al modelo, direccionado por un URI en vez de invocado por un nombre.

**Tipo:** Referencia
**Idiomas:** Python
**Prerequisitos:** Lección 11
**Tiempo:** ~45 minutos

## Objetivos de aprendizaje

- Leer `resources/list`, `resources/templates/list` y `resources/read` como tres métodos distintos con tres resultados distintos.
- Expandir una plantilla URI RFC 6570 en un URI concreto, y luego leerlo como cualquier otro recurso.
- Explicar por qué un recurso faltante es un error JSON-RPC `-32602` con `data.uri`, nunca un resultado con un array `contents` vacío.
- Elegir `ttlMs` y `cacheScope` para una lectura según si su contenido es compartido o pertenece a un solo llamador.
- Sanear un URI antes de que llegue al almacenamiento para que una plantilla nunca pueda usarse para leer fuera de la raíz propia de un servidor.

## El problema

Un host que quiere poner el README de un proyecto, el body de un ticket, o una nota guardada de un usuario en el contexto del modelo no le está pidiendo al modelo que haga nada. Está eligiendo qué debería saber el modelo ya antes de responder. Enruta esa elección por una herramienta e heredas semánticas de herramienta que no quieres: el modelo decide si llamarla, la llamada puede fallar la validación de argumentos, y cada lectura plana ahora se ve como una acción en la transcripción. Enrótala alrededor de MCP por completo, leyendo un archivo directo del disco dentro del host, y pierdes lo único para lo que MCP fue construido: un servidor que puede mudarse a otra máquina, sentarse detrás de otro transporte, o pertenecer a otro equipo, sin que el host cambie una línea de código.

Los recursos cierran exactamente este hueco. Son contenido, no acciones, direccionados por un URI en vez de invocados por un nombre, y la aplicación, no el modelo, decide cuándo uno entra en el contexto. Un servidor de notas que expone `notes://alice/welcome` se comporta igual si el host lo renderiza en una barra lateral, lo alimenta al modelo automáticamente, o nunca lo toca en absoluto en una vuelta dada. El trabajo del protocolo se detiene en describir el contenido y responder lecturas correctamente; lo que un host hace con un recurso una vez lo ha leído sigue siendo decisión de la aplicación, del mismo modo que las herramientas dejaron el prompt y la interfaz a la aplicación.

## El concepto

Los recursos se sitúan del lado guiado por la aplicación de la separación de control de MCP: las herramientas son controladas por el modelo, los prompts son controlados por el usuario, y los recursos son elegidos por el host. Un cliente descubre qué está disponible y lo pide en los términos del host, lo que signifique una heurística automática, un selector en la interfaz, o un conjunto fijo que el host incluye siempre.

Tres métodos cubren toda la superficie. `resources/list` devuelve los recursos actualmente visibles para el llamador: un `uri`, un `name`, una `description` opcional, `mimeType` y `icons`. El conjunto puede estar vacío y puede cambiar con el tiempo, pero no debe variar por conexión, solo por la autorización presentada en la petición, porque el núcleo sin estado de la lección 04 prohíbe a un servidor recordar qué conexión preguntó la última vez. `resources/templates/list` devuelve URIs parametrizados descritos con plantillas RFC 6570, como `file:///project/{+path}`, para familias de recursos demasiado grandes o demasiado dinámicas para enumerar una por una. `resources/read` toma un `uri` y devuelve uno o más ítems de contenido en `contents`.

Un ítem de contenido toma una de dos formas. El contenido de texto es `{uri, mimeType, text}`. El contenido binario es `{uri, mimeType, blob}`, donde `blob` son bytes codificados en base64. Una sola lectura puede devolver más de un ítem de contenido: un recurso que representa un directorio puede leer de vuelta cada archivo debajo de él en un único array `contents`, cada entrada llevando su propio `uri` y `mimeType`.

Los esquemas URI son una decisión de diseño, no una formalidad. Usa `https://` solo cuando un cliente capaz pudiera traer el mismo contenido directamente de la web sin pasar por el servidor en absoluto; si el servidor es el único camino al contenido, prefiere `file://`, `git://`, o un esquema propio, de acuerdo con RFC 3986. Un URI `file://` no tiene que nombrar un camino real en un filesystem real. Solo tiene que ser un identificador estable, con namespace, que el servidor entienda, que es exactamente por lo que un servidor puede servir `file:///project/{+path}` desde un árbol en memoria y aun así sanear cada expansión como si estuviera recorriendo un directorio real: normaliza el segmento de camino contra una raíz sintética antes de buscarlo nunca, para que ninguna secuencia de segmentos `..` pueda sacar la búsqueda fuera de esa raíz.

Los errores importan aquí de un modo en que no importan para las herramientas. Si el URI solicitado no existe, el servidor devuelve un error JSON-RPC, código `-32602` (Invalid params), con `data.uri` nombrando lo que se pidió. SEP-2164 puso el error ahí deliberadamente: `-32602` es el significado ordinario de un parámetro inválido, y un URI inexistente es exactamente eso, un argumento que el cliente suministró y que no corresponde a nada que el servidor tenga. Servidores más antiguos usaban `-32002`, un código del rango de errores de servidor de JSON-RPC que la especificación nunca reservó formalmente para este significado; un servidor 2026-07-28 no debe emitirlos, aunque un cliente bien portado todavía los reconoce de un par antiguo con el que ocurra en hablar. Lo que un servidor nunca debe hacer, con ningún código de los dos, es devolver un resultado normal con un array `contents` vacío. Un array vacío no puede decir si el recurso existe y resulta estar en blanco, o no existe en absoluto, así que el protocolo cierra esa ambigüedad haciendo de la ausencia una respuesta distinta, con forma de error.

`resources/read` es uno de los seis métodos cuyos resultados completos deben llevar pistas de caché: `ttlMs`, cuántos milisegundos puede el cliente tratar la respuesta como fresca, y `cacheScope`, ya sea `public` o `private`. Un recurso que se lee igual para cada llamador, un changelog público, digamos, puede usar `public` con un `ttlMs` largo. Un recurso con alcance a los datos de un usuario debe usar `private`, para que una caché nunca deje que la lectura de un llamador satisfaga la petición de otro. `cacheScope` describe quién puede compartir una copia cacheada; por sí solo no ejecuta control de acceso, así que el servidor sigue autorizando cada lectura independientemente del scope que reporte después.

Los recursos también llevan anotaciones opcionales, `audience`, `priority` y `lastModified`, pistas que un host puede usar para decidir qué mostrar primero, y una bandera de capacidad, `subscribe`, que permite a un cliente vigilar un URI por cambios vía `subscriptions/listen` con un filtro `resourceSubscriptions` en vez de la llamada subscribe independiente y retirada. La mecánica completa de ese flujo, el acuse de recibo, el demultiplexado y la cancelación, tiene su propio tratamiento más adelante, pero la forma de la petición es el mismo `_meta` sin estado, por petición, que has usado desde la lección del envoltorio.

```figure
mcpa-12-resource-read
```

## Laboratorio interactivo

La figura sigue un URI desde una plantilla hasta un resultado. A la izquierda, una plantilla, `file:///project/{+path}`, expande un segmento de camino en un URI concreto; el `+` mantiene las barras diagonales en un camino anidado en vez de escapirlas como haría una expansión `{path}` pelada. La caja del medio es `resources/read` mismo, que sanea el URI expandido contra la raíz del servidor antes de realizar nunca una búsqueda. Desde ahí el diagrama se bifurca: un URI que resuelve a algo real devuelve un resultado completo llevando `contents`, `ttlMs` y `cacheScope`; un URI que no resuelve a nada, ya sea porque nunca se registró o porque un segmento `..` intentó hacerlo salir de la raíz, devuelve `-32602` nombrando el URI en `data.uri`, nunca un array `contents` silenciosamente vacío. Traza ambos caminos antes de pasar al código: son los mismos dos resultados que todo servidor de recursos debe implementar correctamente.

## Laboratorio de práctica

Abre `code/main.py`. Construye un servidor de workspace en memoria: un `README.md`, un directorio de dos archivos bajo `src/`, un `logo.png` binario, un changelog bajo control de versiones bajo un URI `git://`, y una nota privada bajo un URI `user://`. Ejecútalo desde el directorio de la lección.

```bash
python3 code/main.py
```

Lee la transcripción impresa contra la sección de concepto. `resources/list` devuelve el catálogo ordenado por URI, cada entrada llevando `cacheScope: public` y un `ttlMs`. `resources/templates/list` devuelve una plantilla, `file:///project/{+path}`; la demostración la expande con `path=src/utils.py` y lee el resultado directamente de vuelta. Leer `file:///project/src`, la entrada de directorio, devuelve dos ítems de contenido en un array `contents`, uno por archivo debajo de él. Leer `logo.png` devuelve un campo `blob` en vez de `text`; decodifícalo y comprueba los bytes contra la fuente. Leer `user://alice/notes/welcome` devuelve `cacheScope: private` con un `ttlMs` corto, porque ese contenido pertenece a un usuario en vez de a todos los que pueden alcanzar el servidor. Las dos últimas lecturas son los fallos deliberados: un URI que nunca se registró vuelve `-32602` con `data.uri` fijado, y un URI construido caminando segmentos `..` fuera de la raíz del proyecto no resuelve a nada y falla del mismo modo, sin aterrizar nunca en ningún archivo fuera de la raíz aislada. Cambia qué archivo expande la plantilla, añade un recurso tuyo, y vuelve a ejecutar para ver que tanto el catálogo como la lectura lo recojan sin ningún cambio en el cliente.

## Artefacto entregado

`outputs/resource-design-guide.md` es una referencia de una página para diseñar y revisar recursos: una tabla de elección de esquema, los tres métodos y qué devuelve cada uno, las dos formas de contenido, una lista de comprobación de manejo de errores construida alrededor de `-32602` y `data.uri`, una tabla de decisión de alcance de caché, y una lista de comprobación breve de seguridad para el saneo de URIs. Tenla junto a los manejadores de recursos de un servidor mientras los escribes o revisas.

## Verifícalo

Ejecuta los tests desde el directorio de la lección:

```bash
python3 -m unittest discover code/tests
```

Comprueban las afirmaciones de esta lección: el catálogo está ordenado y lleva pistas de caché, la plantilla expande y lee el archivo correcto, una lectura binaria lleva un `blob` en base64, un URI faltante falla con `-32602` y `data.uri`, un segmento `..` nunca puede resolver fuera de la raíz del proyecto, una lectura de directorio devuelve múltiples ítems de contenido, una nota privada lleva `cacheScope: private`, y las peticiones sin los metadatos de protocolo correctos son rechazadas del mismo modo que rechaza a los demás métodos. El verificador de mensajes del protocolo del repositorio valida la misma transcripción contra las reglas de 2026-07-28:

```bash
python3 scripts/check_mcpa_wire.py certifications/mcpa/lessons/12-the-resources-primitive
```

## Conexión con el proyecto final

La transcripción única de punta a punta del proyecto final necesita al menos una lectura de recurso junto a su llamada de herramienta y su flujo de consentimiento, y necesita acertar el manejo de errores de la lectura bajo las mismas reglas que esta lección comprueba: un recurso faltante es `-32602` con `data.uri`, nunca un array `contents` vacío pelado, y cada lectura completa lleva `ttlMs` y `cacheScope`. Lleva también adelante el hábito de sanear antes de buscar; es la misma disciplina de la que dependen las comprobaciones de autorización del proyecto final.

## Términos clave

| Término | Significado |
|---------|-------------|
| Recurso | Contenido guiado por la aplicación identificado por un URI |
| `resources/list` | Devuelve el catálogo de recursos visible para el llamador, con pistas de caché |
| `resources/templates/list` | Devuelve plantillas URI RFC 6570 para familias de recursos |
| `resources/read` | Devuelve uno o más ítems de contenido en `contents` para un URI |
| Contenido de texto | `{uri, mimeType, text}` |
| Contenido binario | `{uri, mimeType, blob}`, codificado en base64 |
| `-32602` | Invalid params; el código para un URI de recurso faltante o inválido, llevando `data.uri` |
| `ttlMs` | Cuánto, en milisegundos, puede un cliente tratar una lectura cacheada como fresca |
| `cacheScope` | `public` (compartible) o `private` (ligado a un contexto de autorización) |
| `subscriptions/listen` | La manera moderna de vigilar un recurso por cambios, reemplazando el `resources/subscribe` retirado |

## Lecturas adicionales

- [Especificación MCP 2026-07-28: Resources](https://modelcontextprotocol.io/specification/2026-07-28/server/resources)
- [Especificación MCP 2026-07-28: Caching](https://modelcontextprotocol.io/specification/2026-07-28/server/utilities/caching)
- `certifications/mcpa/research/mcp-2026-07-28-brief.md`, sección 10
- `phases/13-tools-and-protocols/10-mcp-resources-and-prompts`, que construye un servidor de recursos y prompts a fondo