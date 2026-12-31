# Leer la especificación de MCP

> La especificación es texto normativo, no un tutorial: un MUST decide una implementación, un SHOULD deja margen a criterio, y el estado Deprecated de una funcionalidad te indica exactamente cuánto tiempo más puedes apoyarte en ella.

**Tipo:** Referencia
**Idiomas:** Python
**Prerequisitos:** Lección 00
**Tiempo:** ~45 minutos

## Objetivos de aprendizaje

- Navegar la estructura de la especificación: qué partes debe soportar toda implementación MUST y qué partes se añaden según necesidad
- Leer correctamente la fuerza de las palabras clave de RFC 2119 y RFC 8174, incluida la regla de que las palabras en minúsculas no llevan peso normativo
- Explicar la relación entre schema.ts y schema.json, y por qué el archivo TypeScript es la fuente de verdad
- Distinguir una revisión Draft, Current o Final del estado propio de una funcionalidad: Active, Deprecated o Removed
- Trazar una entrada del changelog hasta el SEP que la produjo, y calcular la fecha de eliminación más temprana de una funcionalidad Deprecated a partir de su ventana

## El problema

Cada hecho de esta currícula remonta a un único documento: la especificación en modelcontextprotocol.io, construida a partir de un schema TypeScript. Un equipo que aprende MCP de un post de blog, de una sesión de entrenamiento cuyos datos son anteriores a la revisión actual, o de la memoria de una versión anterior, se aleja de lo que la especificación requiere realmente, y el examen está escrito contra la especificación, no contra lo que solía ser cierto. Una implementación que recordara correctamente la revisión 2025-06-18 y no volviera a leer el texto actual seguiría equivocándose en 2026-07-28, porque un MUST de una revisión antigua puede ser reemplazado por una regla distinta, y una funcionalidad que solía estar en el centro del protocolo puede pasar a Deprecated con una ruta de migración adjunta mientras sigue funcionando exactamente igual que antes.

Leer la especificación es una habilidad en sí misma: saber dónde vive el texto normativo, a qué compromete realmente las palabras clave de una implementación, cómo la madurez del documento difiere del estado de una funcionalidad individual, y cómo trazar una afirmación hasta la propuesta que la produjo en vez de confiar en un resumen.

## El concepto

La especificación está organizada en un número reducido de partes: arquitectura, el protocolo base, versionado y compatibilidad, patrones de mensajes, autorización, funcionalidades de servidor, funcionalidades de cliente, y utilidades, con extensiones opcionales apiladas encima. La página de overview indica con claridad cuáles son obligatorias: todas las implementaciones MUST soportar el protocolo base, el versionado y los patrones de mensajes. Todo lo demás, incluida la autorización, las funcionalidades de servidor, las de cliente y las utilidades, MAY implementarse según lo que la aplicación necesite realmente. Esa sola frase merece recordarse por sí misma, porque marca el suelo: un servidor sin recursos y sin prompts, que ofrece solo herramientas vía stdio y sin autorización alguna, sigue siendo un servidor MCP conforme, siempre que acierte con el protocolo base, el versionado y los patrones de mensajes.

Cada forma de mensaje en esta currícula, y cada forma de mensaje que el examen pueda preguntar, viene al final de un único archivo: schema.ts, el schema TypeScript del repositorio de la especificación. Las páginas de prosa son una explicación legible de ese schema, no una fuente de verdad independiente; donde la prosa y el schema parezcan discrepar, gana schema.ts. schema.json se genera automáticamente desde schema.ts para las herramientas que no pueden parsear TypeScript, y no lleva autoridad propia. Cuando una pregunta gira en torno a la forma exacta de un resultado o un error, el schema es donde vive realmente la respuesta.

El lenguaje normativo de la especificación sigue BCP 14, la combinación de RFC 2119 y RFC 8174: las palabras MUST, MUST NOT, REQUIRED, SHALL, SHALL NOT, SHOULD, SHOULD NOT, RECOMMENDED, NOT RECOMMENDED, MAY y OPTIONAL llevan su fuerza definida solo cuando aparecen en mayúsculas sostenidas, exactamente como se muestran aquí. Una frase que dice que un cliente no debe agrupar peticiones, escrita en minúsculas, es prosa ordinaria sin ninguna fuerza normativa; las mismas palabras como MUST NOT son una prohibición dura. Leer bien la fuerza significa notar el caso, no solo el vocabulario. MUST y MUST NOT fijan un suelo por debajo del cual una implementación no puede caer. SHOULD y SHOULD NOT describen un valor por defecto fuerte que una razón específica y comprendida puede anular. MAY y OPTIONAL describen una elección real sin valor por defecto en ningún sentido.

Una revisión de la especificación, el documento fechado completo, está en uno de tres estados. Las revisiones Draft están en progreso y no listas para consumo. Current es la única revisión en uso activo; hoy 2026-07-28 es Current, y todavía puede recibir cambios retrocompatibles. El identificador en sí es una fecha en formato YYYY-MM-DD que marca el último día en que se hicieron cambios incompatibles hacia atrás, que es por lo que una revisión Current puede absorber correcciones compatibles sin ser renombrada. Las revisiones Final están pasadas y completas; no cambiarán más. Como el protocolo es sin estado, un cliente que quiere saber qué versión habla realmente un servidor no tiene que adivinar por la documentación: puede llamar a server/discover, el punto de entrada de la especificación, y leer la respuesta de vuelta en los mensajes.

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "server/discover",
  "params": {
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientCapabilities": {}
    }
  }
}
```

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "result": {
    "resultType": "complete",
    "supportedVersions": ["2026-07-28"],
    "capabilities": {"tools": {"listChanged": false}},
    "ttlMs": 300000,
    "cacheScope": "public"
  }
}
```

Una funcionalidad dentro de una revisión Current, un mensaje, una capacidad, un transporte, lleva su propio estado, aparte de la etiqueta Draft, Current o Final de la revisión. Active significa implementarla tal como está escrita, sin eliminación planeada. Deprecated significa que la funcionalidad sigue completamente especificada y funcionando, pero hay una ruta de migración documentada y está programada para desaparecer; las implementaciones nuevas no deberían adoptarla. Removed significa que ha sido eliminada del borrador de la especificación y no aparecerá en la siguiente revisión Current. Roots, Sampling, Logging y Dynamic Client Registration están todos en Deprecated en 2026-07-28, no removed: siguen funcionando exactamente como especifican, y un servidor o cliente que los soporte hoy seguirá funcionando mañana. El registro de funcionalidades deprecated es la página única que lista toda funcionalidad actualmente en estado Deprecated o Removed, para que un lector nunca tenga que reconstruir esa imagen a partir de entradas de changelog dispersas.

La política de deprecación fija un suelo, no un horario fijo. Una funcionalidad debe permanecer Deprecated al menos doce meses antes de ser siquiera elegible para eliminación, y esa ventana se mide desde el lanzamiento de la revisión que primero la marca Deprecated, no desde cuando la propuesta que la deprecó alcanzó Final por casualidad. La fecha en que la ventana se cumple es la eliminación más temprana de la funcionalidad, la primera revisión Current publicada en o después de ese punto; si la funcionalidad se elimina realmente en esa revisión, en una posterior, o permanece Deprecated mucho más, es una decisión del Core Maintainer tomada durante la preparación del lanzamiento. Como Roots, Sampling, Logging y Dynamic Client Registration fueron marcados todos Deprecated en la revisión publicada el 2026-07-28, su eliminación más temprana compartida es la primera revisión publicada en o después de 2027-07-28, calculada desde esa fecha de lanzamiento en vez de desde la línea de tiempo propia de cada propuesta.

Todo cambio sustancial de la especificación, una funcionalidad nueva, un cambio disruptivo, un cambio de gobernanza, pasa por una Specification Enhancement Proposal: un archivo markdown en el directorio seps que declara la motivación, el texto exacto de la especificación, la justificación, la compatibilidad hacia atrás y las implicaciones de seguridad. Un SEP pasa por los estados draft e in-review y es aceptado o rechazado, y solo alcanza final cuando existe una implementación de referencia y, para cambios en la línea de estándares con comportamiento observable, un escenario de conformidad. Un SEP del Extensions Track sigue el proceso idéntico pero describe una extensión opcional en vez de una adición al protocolo central. Cada entrada del changelog de la especificación nombra el SEP que la produjo; leer ese SEP es cómo un implementador cuidadoso, o un candidato de examen cuidadoso, confirma una afirmación en vez de confiar en un resumen de una línea. El ciclo de vida de funcionalidades y la política de deprecación en sí, la regla en la que se apoya esta lección para Active, Deprecated y Removed, es SEP-2596, un SEP de Process que alcanzó el estado Final documentando exactamente el mecanismo descrito arriba.

El agrupamiento en lotes de JSON-RPC es el ejemplo disuasorio para el que se escribió la política de ciclo de vida: se añadió en la revisión publicada el 2025-03-26 y se eliminó una versión después, el 2025-06-18, sin periodo de deprecación alguno. Bajo 2026-07-28, ese tipo de cambio no debería volver a ocurrir sin al menos un estado Deprecated de doce meses y una ruta de migración documentada primero.

```figure
mcpa-01-spec-map
```

## Laboratorio interactivo

La figura dispone la especificación alrededor de una sola raíz: tres cajas marcadas MUST que soportan el protocolo base, el versionado y los patrones de mensajes, y cuatro cajas marcadas MAY que soportan autorización, funcionalidades de servidor, funcionalidades de cliente y utilidades. Debajo, tres recuadros trazan el ciclo de vida propio de una funcionalidad, Active a Deprecated a Removed, un estado que viaja con la funcionalidad, no con la revisión. Una caja puede ser MUST mientras que todo lo que hay debajo de ella, incluida exactamente qué herramientas o recursos elige exponer un servidor dado, queda enteramente en manos de la implementación.

## Laboratorio de práctica

Abre `code/main.py`. No tiene llamadas de red y modela la especificación como datos en vez de hablar con un servidor real: un registro de funcionalidades deprecated, un pequeño changelog indexado por número de SEP, y un clasificador de palabras clave.

```bash
python3 code/main.py
```

Lee la salida impresa contra la sección de concepto de arriba. `classify_requirement` lee una frase y devuelve su fuerza, y muestra que las mismas palabras escritas en minúsculas devuelven `unspecified` en vez de `forbidden`. `feature_state` responde si roots, sampling o el agrupamiento en lotes de JSON-RPC cuentan como active, deprecated o removed a fecha de una revisión dada, y `earliest_removal` calcula la fecha 2027-07-28 directamente desde la ventana de deprecación en vez de tenerla hardcodeada en ninguna parte. `changelog_lookup` toma un número de SEP y devuelve la entrada que lo cita. Al final, el demo envía una petición `server/discover` e imprime el intercambio, junto con algo que sale mal a propósito: una petición a la que le falta su bloque `_meta` requerido, que un servidor conforme debe rechazar en vez de suponer. Añade una entrada nueva a `DEPRECATED_REGISTRY` con su propia ventana, o cambia a qué funcionalidad sigue `include-context-this-server-all-servers`, y vuelve a ejecutar para ver que `earliest_removal` y `feature_state` recogen el cambio sin que se mueva ningún otro código.

## Artefacto entregado

`outputs/spec-reading-guide.md` es una referencia de una página que puedes tener abierta mientras lees la especificación real: la lista de soporte MUST, la tabla de fuerza de palabras clave, la diferencia entre el estado de una revisión y el estado de una funcionalidad, y las reglas de timing de deprecación con sus puntos de anclaje exactos. Úsala como lista de comprobación antes de decirle a un compañero de equipo, o responder una pregunta de examen, sobre si algo sigue vigente.

## Verifícalo

Ejecuta los tests desde el directorio de la lección:

```bash
python3 -m unittest discover code/tests
```

Comprueban las afirmaciones de esta lección: MUST y MUST NOT se clasifican como required y forbidden, las mismas palabras en minúsculas se clasifican como unspecified, SHOULD y MAY se clasifican como recommended y optional, SHOULD NOT y NOT RECOMMENDED se clasifican ambos como not recommended, una funcionalidad es active antes de su propia revisión de deprecación y deprecated en o después de ella, una funcionalidad que solo tiene fecha de eliminación y ningún estado Deprecated nunca se reporta como current, la eliminación más temprana se calcula desde la ventana de doce meses en vez de venir escrita en el código, una funcionalidad que sigue el horario de otra comparte su eliminación más temprana, un nombre de funcionalidad no reconocido se maneja sin lanzar excepción, una entrada de changelog puede encontrarse por su número de SEP mientras que un SEP desconocido no devuelve nada, y una revisión consultada reporta correctamente Current, Final o unknown. El verificador de mensajes del protocolo del repositorio también valida la transcripción de la lección contra las reglas de 2026-07-28:

```bash
python3 scripts/check_mcpa_wire.py certifications/mcpa/lessons/01-reading-the-specification
```

## Conexión con el proyecto final

El proyecto final ensambla un intercambio completo 2026-07-28 de punta a punta, y asume que puedes decir, sin consultar nada, si una forma de mensaje, un código de error, o una funcionalidad que usa sigue vigente. Cada lección posterior de esta ruta cita una página o un SEP específico de la manera en que esta te enseñó a leerlos: por fuerza de palabra clave, por estado de funcionalidad, y por el SEP que realmente produjo la regla. Cuando el capstone, o una pregunta de examen, descansa en si algo es un MUST o un SHOULD, o en si una funcionalidad está Deprecated en vez de Removed, estás leyendo el mismo registro y las mismas palabras clave que esta lección modeló como datos.

## Términos clave

| Término | Significado |
|---------|-------------|
| Protocolo base | Las formas de mensaje JSON-RPC que toda implementación MUST soportar |
| BCP 14 | La regla de RFC 2119 y RFC 8174 de que MUST, SHOULD y MAY llevan peso normativo solo en mayúsculas sostenidas |
| schema.ts | El archivo TypeScript que es la fuente de verdad de cada mensaje y estructura de MCP |
| Revisión Current | La única revisión de la especificación en uso activo; hoy 2026-07-28 |
| Draft, Current, Final | Los tres estados por los que pasa una revisión de la especificación |
| Active | El estado de una funcionalidad cuando se implementa según sus requisitos normativos sin eliminación planeada |
| Deprecated | El estado de una funcionalidad cuando sigue especificada y funcionando pero programada para eliminarse con una ruta de migración |
| Removed | El estado de una funcionalidad una vez eliminada del borrador de la especificación |
| Eliminación más temprana | La primera revisión Current publicada en o después de que transcurre la ventana mínima de una funcionalidad Deprecated |
| SEP | Una Specification Enhancement Proposal, el documento markdown que propone y registra un cambio de la especificación |

## Lecturas adicionales

- [Especificación MCP 2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28)
- [Especificación MCP 2026-07-28, Base Protocol](https://modelcontextprotocol.io/specification/2026-07-28/basic)
- [Especificación MCP 2026-07-28, Changelog](https://modelcontextprotocol.io/specification/2026-07-28/changelog)
- [Especificación MCP 2026-07-28, Deprecated Features](https://modelcontextprotocol.io/specification/2026-07-28/deprecated)
- [Feature Lifecycle and Deprecation Policy](https://modelcontextprotocol.io/community/feature-lifecycle)
- [SEP Guidelines](https://modelcontextprotocol.io/community/sep-guidelines)
- `certifications/mcpa/research/mcp-2026-07-28-brief.md`, secciones 1 y 15
- `phases/13-tools-and-protocols/31-mcp-conformance-versioning-and-operations`, que construye un arnés de conformidad sobre estas reglas de versión y era