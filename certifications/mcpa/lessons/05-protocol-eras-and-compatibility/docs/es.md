# Distinguir un servidor MCP moderno de uno legacy

> El MCP moderno no tiene handshake de apertura, así que un cliente que debe funcionar con servidores actuales y antiguos tiene que deducir con qué tipo está hablando a partir de cómo se comporta el mismísimo primer intercambio, no de algo que cualquiera de los dos lados anuncie por adelantado.

**Tipo:** Referencia
**Idiomas:** Python
**Prerequisitos:** Lección 04
**Tiempo:** ~45 minutos

## Objetivos de aprendizaje

- Nombrar la línea de tiempo de revisiones desde 2024-11-05 hasta 2026-07-28 y el cambio principal que hizo cada revisión
- Definir modern, legacy y dual-era, y leer la matriz de compatibilidad para cada combinación de era de cliente y era de servidor
- Sondar un servidor en stdio con `server/discover` y clasificar su respuesta como modern, modern con otra versión, o legacy, sin atar la decisión a un código de error específico
- Explicar cómo un cliente negocia una versión tras un `UnsupportedProtocolVersionError` (código -32022) sin realizar un handshake
- Enunciar qué eliminó 2026-07-28 directamente, y por qué un servidor que solo habla versiones modernas todavía nombra sus versiones soportadas cuando rechaza un intento de conexión antiguo

## El problema

Los despliegues reales no se actualizan todos a la vez. Una librería de cliente se construye hoy y todavía tiene que hablar con servidores escritos con meses o años de diferencia, algunos actualizados el día que salió una revisión nueva y otros dejados exactamente como se instalaron. La revisión 2026-07-28 eliminó lo único que revisiones anteriores usaban para resolver eso: un intercambio de apertura que nombraba una versión antes de que empezara ningún trabajo real. Cada petición moderna es ahora auto-descriptiva, que es exactamente lo que hace que el protocolo sea sin estado, pero también significa que ya no existe un momento dedicado en el que cliente y servidor acuerdan las reglas del juego.

Así que un cliente escrito para ser útil a través de esa dispersión de servidores tiene un problema real que resolver antes de poder ser útil en absoluto: dada una conexión de la que aún no sabe nada, decidir, de forma barata y fiable, si lo que hay al otro lado lee metadatos modernos por petición o espera ser saludado al modo antiguo. Equivocarse y el intercambio falla de maneras confusas: un servidor moderno ve un método que no reconoce, o un servidor legacy intenta interpretar una petición a la que le falta todo lo que espera encontrar. Esta lección trata de tomar esa decisión a propósito, del modo en que la especificación la define, en vez de por accidente.

## El concepto

La tabla siguiente lista cada revisión con nombre del protocolo y el cambio que la define. Solo la más reciente es modern; todo lo anterior es legacy.

| Revisión | Era | Cambio principal |
|---|---|---|
| 2024-11-05 | Legacy | Primera revisión pública: transportes stdio y HTTP+SSE, más el handshake que abría cada conexión. |
| 2025-03-26 | Legacy | Streamable HTTP reemplaza HTTP+SSE; autorización OAuth 2.1; anotaciones de herramientas; contenido de audio. |
| 2025-06-18 | Legacy | Salida estructurada de herramientas; enlaces de recursos; elicitation; clasificación de servidor de recursos OAuth; el header MCP-Protocol-Version; batching de JSON-RPC eliminado. |
| 2025-11-25 | Legacy | Iconos; consentimiento de scope incremental; guía de nombres de herramientas; elicitation en modo URL; tareas experimentales; los errores de validación pasan a ser errores de ejecución de herramienta en vez de errores de protocolo. |
| 2026-07-28 | Modern | Núcleo sin estado, ya no handshake ni sesiones; añade `server/discover`, Multi Round-Trip Requests, `resultType` y `subscriptions/listen`; mueve las tareas a una extensión; depreca roots, sampling, logging y Dynamic Client Registration. |

Tres palabras cargan el resto de esta lección. **Modern** significa una revisión donde versión, identidad y capacidades viajan como metadatos por petición: 2026-07-28 y cualquier cosa posterior. **Legacy** significa una revisión que abre una conexión con un handshake `initialize` y mantiene estado para una sesión: 2025-11-25 y todo lo anterior. **Dual-era** describe una implementación, cliente o servidor, que soporta ambas, con una decisión explícita sobre con cuál está tratando antes de parsear nada más.

El trabajo entero de un cliente dual-era se reduce a una sola sonda. En stdio, antes de enviar cualquier petición que importe, envía `server/discover` llevando su versión preferida en `_meta`, y luego lee lo que vuelve:

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "error": {
    "code": -32022,
    "message": "Unsupported protocol version",
    "data": {
      "supported": ["2026-07-28", "2025-11-25"],
      "requested": "1900-01-01"
    }
  }
}
```

Tres resultados, tres conclusiones. Un `DiscoverResult` significa que el servidor es modern: elige una versión de sus `supportedVersions` y continúa. Un error moderno reconocido, el mostrado arriba es `UnsupportedProtocolVersionError`, todavía significa que el servidor es modern, solo que no en la versión que el cliente intentó primero: reintenta con una de las versiones listadas en `data.supported`, usando un id de petición nuevo, y no trates esto como razón para abandonar el camino modern. Cualquier otra cosa, un error que el cliente no reconoce como parte del pequeño conjunto de formas de error modernas, o ninguna respuesta dentro de un timeout razonable, significa que el servidor es legacy: recurre al handshake `initialize` legacy. La disciplina importante aquí es el tercer caso. El fallback nunca debe estar atado a un código de error específico, porque un servidor legacy no tiene obligación de responder a un método desconocido de la misma manera dos veces; podría contestar con Method not found, con Invalid params, o simplemente colgarse. Lo que identifica "legacy" es la ausencia de una respuesta moderna reconocible, no la presencia de alguna en particular.

En el transporte Streamable HTTP la misma idea toma otra forma, porque los servidores modernos también responden con `400 Bad Request` por varias razones ordinarias: una versión no soportada, una capacidad faltante, un header que discrepa del body. Un cliente dual-era intenta primero una petición modern y, ante un 400, lee el body de la respuesta antes de decidir nada. Un error JSON-RPC moderno reconocido en ese body todavía significa modern, así que el cliente corrige la petición o reintenta con una versión soportada en vez de recurrir. Un body vacío, o uno que no parsea como un error moderno reconocido, significa legacy, y el cliente recurre al handshake antiguo, y desde ahí posiblemente más aún al transporte deprecated que vino antes que Streamable HTTP.

La era es una propiedad del servidor, no de ninguna petición individual, así que un cliente debería cachear el resultado por la vida del proceso de la conexión en stdio, o por el origin en HTTP, y puede persistir ese supuesto a través de reinicios de la misma configuración. Si un supuesto cacheado resulta después ser incorrecto, por ejemplo porque el servidor fue actualizado, el cliente es libre de sondar de nuevo en vez de confiar para siempre en la respuesta vieja.

Hay una regla más que merece conocerse porque protege a los usuarios de ella menos beneficiados: un servidor que solo habla versiones modernas debería nombrar igualmente las versiones que sí soporta en cualquier error que devuelva a una petición `initialize`. Ese cliente no tiene camino de avance propio; la única información diagnóstica que puede mostrarle a una persona es lo que el servidor pusiera en ese único mensaje.

2026-07-28 eliminó toda la secuencia de apertura legacy, no solo la estrechó. Han desaparecido la petición `initialize` y la notificación `notifications/initialized` que solía seguirla. Igual que las sesiones de protocolo y el header que identificaba una, el stream GET independiente y el cierre de sesión que venía con él, y los dos métodos de vigilancia de recursos ahora reemplazados por `subscriptions/listen`. Un puñado de métodos con alcance de sesión ya no tienen dónde vivir, la reanudación de stream por event id ha desaparecido, y un servidor ya no puede dirigirse al cliente salvo en respuesta a algo que el cliente haya enviado. Ninguna de estas pertenece a una transcripción que alegue ser modern; si alguna vez necesitas mostrar una para un ejemplo de compatibilidad, márcala claramente como lo que es.

```figure
mcpa-05-era-matrix
```

## Laboratorio interactivo

La figura traza una sonda hacia sus tres finales posibles: una caja `DiscoverResult` que lleva directo a "úsalo", una caja `-32022` reconocida que lleva a "reintenta con una versión soportada", y una caja "otro error o timeout" que lleva al fallback. Nota que dos de los tres resultados todavía cuentan como modern. Solo el tercero cambia lo que el cliente envía a continuación.

## Laboratorio de práctica

Abre `code/main.py`. `LEGACY_EXAMPLES` está en `True` porque esta lección tiene una razón legítima para construir un intercambio de apertura al estilo antiguo: mostrar a un cliente dual-era recurriendo a él, y mostrar a un servidor moderno rechazándolo mientras nombra sus propias versiones. Cada mensaje de ese tipo se envuelve como `{"legacy": true, "message": {...}}` en la transcripción; cualquier otro mensaje del archivo es una petición o resultado modern ordinario y nunca se envuelve.

```bash
python3 code/main.py
```

El demo construye cuatro servidores y sondea cada uno con el mismo `DualEraClient`. `modern-server` soporta solo `2026-07-28`, así que la primera sonda devuelve un `DiscoverResult` de inmediato. `modern-other-version-server` es un segundo servidor moderno puramente sintético inventado para este lab, fijado a una versión posterior ficticia para que puedas ver el camino de reintento: la primera sonda vuelve `-32022`, y el cliente reintenta automáticamente con la versión nombrada en `data.supported`, sin tocar el camino de fallback en absoluto. `legacy-error-server` responde a un método no reconocido con un error Method not found plano, que el cliente lee correctamente como legacy, y `legacy-timeout-server` nunca responde a la sonda en absoluto, lo que el cliente también lee como legacy, demostrando que el fallback no depende de recibir ningún error en particular. Sondea `modern-server` una segunda vez y compara la longitud del log antes y después: no se envía nada nuevo, porque la era ya estaba cacheada. Por último, mira cómo `modern-only-server` rechaza una petición de apertura al estilo antiguo con un error que lista sus versiones soportadas, exactamente como debe un servidor modern-only.

## Artefacto entregado

`outputs/era-compatibility-matrix.md` es una referencia de una página: la línea de tiempo de revisiones, los tres términos de era, los algoritmos de sonda stdio e HTTP lado a lado, la matriz de compatibilidad completa para cada pareo de era de cliente y de servidor, y el puñado de hechos que merecen memorizarse antes del examen. Tenla junto a ti mientras construyes cualquier cosa que tenga que sobrevivir al contacto con servidores que no escribiste.

## Verifícalo

Ejecuta los tests desde el directorio de la lección:

```bash
python3 -m unittest discover code/tests
```

Comprueban las afirmaciones de esta lección: un `DiscoverResult` se lee como modern, un `-32022` reconocido dispara un reintento en vez de un fallback, un error no reconocido dispara un fallback, un timeout dispara el mismo fallback, una era cacheada se sirve sin enviar una nueva sonda, un servidor modern-only nombra sus versiones cuando rechaza una petición al estilo antiguo, cada intercambio legacy en la transcripción está envuelto, y ningún id de petición se reutiliza jamás en toda la ejecución. El verificador wire del repositorio valida la misma transcripción contra las reglas de 2026-07-28 directamente:

```bash
python3 scripts/check_mcpa_wire.py certifications/mcpa/lessons/05-protocol-eras-and-compatibility
```

## Conexión con el capstone

El intercambio del capstone en la lección 33 está escrito enteramente en términos modern, sin ninguna sonda en él, y eso solo es algo seguro de hacer porque esta lección existe: en algún punto aguas arriba de ese intercambio, un cliente ya ejecutó la sonda que esta lección enseña y decidió que la conexión merecía tratarse como modern. Cuando te pidan justificar por qué un diseño puede saltarse la detección de era, la respuesta es esta lección, no un supuesto.

## Términos clave

| Término | Significado |
|---------|-------------|
| Modern | Una revisión, 2026-07-28 o posterior, donde versión y capacidades viajan como metadatos por petición |
| Legacy | Una revisión, 2025-11-25 o anterior, que abre una conexión con un handshake y mantiene una sesión |
| Dual-era | Una implementación que soporta ambas eras, con una decisión explícita antes de parsear nada |
| `initialize` (legacy) | El handshake que abría una conexión legacy antes de 2026-07-28; eliminado en la era modern |
| `server/discover` | La petición que usa un cliente dual-era para sondear la era de un servidor en stdio |
| `DiscoverResult` | La respuesta que identifica a un servidor como modern y lista sus versiones soportadas |
| UnsupportedProtocolVersionError | Código -32022; un error modern reconocido que dispara un reintento, nunca un fallback |
| Caché de era | Almacenar la conclusión de la sonda por proceso de servidor u origin en vez de sondear cada petición |
| Matriz de compatibilidad | La tabla de resultados para cada combinación de era de cliente y era de servidor |
| Inspección del body 400 | En HTTP, leer el body de una respuesta 400 buscando un error modern reconocido antes de suponer legacy |
| Rechazo modern-only | Un servidor modern-only que nombra sus versiones soportadas cuando rechaza una petición de apertura al estilo antiguo |

## Lecturas adicionales

- [Versioning and Compatibility](https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning)
- [Transporte stdio, Backward Compatibility](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/stdio)
- [Transporte Streamable HTTP, Backward Compatibility](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http)
- [Inspector: Protocol eras](https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector/protocol-eras)
- [Changelog 2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28/changelog), [changelog 2025-11-25](https://modelcontextprotocol.io/specification/2025-11-25/changelog), [changelog 2025-06-18](https://modelcontextprotocol.io/specification/2025-06-18/changelog), [changelog 2025-03-26](https://modelcontextprotocol.io/specification/2025-03-26/changelog)
- `certifications/mcpa/research/mcp-2026-07-28-brief.md`, secciones 1 y 6