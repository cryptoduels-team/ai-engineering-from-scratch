# Ingeniería de conformidad MCP: versionado, evidencia y operaciones

> Un servidor no es conforme porque su camino feliz funcionó a través de un SDK. La conformidad vive en el cable, en las fronteras de versión, a través de los intermediarios y durante el rollback.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 13 · 09 (transportes), Fase 13 · 17 (gateways), Fase 13 · 30 (admisión en el registro)
**Tiempo:** ~100 minutos

## Objetivos de aprendizaje

- Convertir las reglas normativas de MCP en transcripciones de cable doradas y negativas.
- Mantener separado el comportamiento estricto de `2026-07-28` del fallback legacy acotado.
- Distinguir los campos desconocidos aditivos de un `resultType` desconocido no válido.
- Comparar la evidencia JSON-RPC cruda con una vista normalizada por el SDK.
- Probar la integridad de los encabezados y del cuerpo a través de una frontera de proxy real.
- Controlar los releases con evidencia de transcripción sanitizada, de salud y de rollback.

## El problema

Tu cliente llama a `tools/list` a través de un SDK y obtiene herramientas. La prueba de integración pasa.

Ese resultado deja preguntas importantes sin responder:

- ¿La solicitud llevaba los metadatos de protocolo modernos a nivel de solicitud?
- ¿Coincidían `MCP-Protocol-Version`, `Mcp-Method` y `Mcp-Name` con el cuerpo JSON-RPC?
- ¿La respuesta contenía un `resultType` válido en el cable, o lo sintetizó el SDK?
- ¿El cliente conservaría un campo aditivo futuro?
- ¿Un error moderno reconocido dispararía por accidente un handshake legacy?
- ¿Un proxy preservó el estado de origen y el error JSON-RPC?
- ¿El serializador de notificaciones emitió una respuesta prohibida?
- ¿Puede el equipo de operaciones demostrar por qué se promovió o se hizo rollback de un release sin almacenar secretos?

La conformidad es un conjunto de invariantes observables. Construye un arnés que capture esos invariantes antes de que el tráfico de producción tenga que descubrirlos.

```figure
mcp-conformance-operations
```

## Empieza por las eras de versión

MCP `2026-07-28` usa metadatos por solicitud autocontenidos. Una solicitud moderna lleva `params._meta.io.modelcontextprotocol/protocolVersion` y `params._meta.io.modelcontextprotocol/clientCapabilities`. Las claves exactas con espacio de nombres importan; los alias simples `protocolVersion` o `clientCapabilities` están mal formados. Cuando los encabezados de enrutamiento espejados están presentes en la frontera HTTP, sus valores deben coincidir con el cuerpo JSON-RPC. Los resultados exitosos modernos llevan `resultType`.

Las versiones hasta `2025-11-25` usan la era de inicialización anterior. Un resultado legacy sin `resultType` se interpreta como completo solo después de que el cliente haya seleccionado esa era anterior.

No crees un único validador permisivo que acepte ambas formas a la vez. Usa dos ramas:

| Rama | Evidencia de entrada | Ausencia de `resultType` | Inicialización |
|---|---|---|---|
| Moderna | `server/discover` exitoso o respuesta moderna reconocida | No válido | No es la ruta predeterminada |
| Legacy | Lista de permitidos configurada más un resultado legacy `initialize` válido tras una sonda moderna inconcluyente | Se interpreta como completo | Exigida por esa era |

La separación evita que un par moderno mal formado sea recompensado con una validación más débil.

### Modo estricto

El modo estricto exige prueba de comportamiento moderno. Un `server/discover` exitoso prueba la rama moderna. Un error JSON-RPC moderno reconocido también la prueba. Corrige la solicitud o detente. Nunca degrades porque el servidor devolvió `-32020`, `-32021` o `-32022`.

### Modo fallback

El modo fallback realiza una única sonda moderna acotada. Un timeout, una respuesta vacía, una conexión cerrada o una respuesta no reconocida es inconcluyente. No prueba que el par sea legacy. Solo un endpoint configurado explícitamente o incluido en la lista de permitidos por compatibilidad puede recibir entonces una sonda legacy acotada, y el cliente selecciona la rama legacy solo después de validar el resultado `initialize` de esa sonda y la revisión legacy negociada.

El fallback no es «probar legacy tras cualquier error». Un error moderno reconocido contiene información útil de corrección. Degradar después de eso puede ocultar una discrepancia de encabezado, una declaración de capacidad faltante o una versión no soportada.

Esto evita que un atacante, una interrupción o un proxy de filtrado fuercen una degradación descartando la respuesta moderna. Registra juntos la política del endpoint, la observación moderna inconcluyente, la evidencia legacy positiva exacta y la era seleccionada.

Registra la era seleccionada junto a cada transcripción. Sin ese dato, un campo faltante puede parecer aceptable en una ejecución de prueba y no válido en otra.

## Construye un corpus de transcripciones

Un fixture de transcripción registra lo que cruzó la frontera, no solo la llamada al SDK:

```json
{
  "name": "golden-modern-list",
  "era": "modern",
  "headers": {
    "MCP-Protocol-Version": "2026-07-28",
    "Mcp-Method": "tools/list"
  },
  "request": {
    "jsonrpc": "2.0",
    "id": 1,
    "method": "tools/list",
    "params": {
      "_meta": {
        "io.modelcontextprotocol/protocolVersion": "2026-07-28",
        "io.modelcontextprotocol/clientCapabilities": {}
      }
    }
  },
  "responseStatus": 200,
  "responseBody": {
    "jsonrpc": "2.0",
    "id": 1,
    "result": {
      "resultType": "complete",
      "tools": []
    }
  }
}
```

Conserva dos clases de fixtures.

### Transcripciones doradas

Las transcripciones doradas prueban el comportamiento aceptado:

- solicitud moderna de descubrimiento o de método con metadatos y encabezados coincidentes
- resultado completo con los campos requeridos
- resultado `input_required` cuando el método puede solicitar más entrada
- resultado de extensión solo después de que se anunció la capacidad correspondiente
- resultado legacy sin `resultType`, pero solo en la era legacy seleccionada
- procesamiento de notificación sin respuesta JSON-RPC

Una transcripción dorada es precisa, no extensa. Mantén los ID volátiles y las marcas de tiempo deterministas, o normalízalos antes de comparar.

### Transcripciones negativas

Las transcripciones negativas prueban el comportamiento de rechazo:

- discrepancia entre encabezado y cuerpo
- capacidades por solicitud faltantes
- versión de protocolo coincidente no soportada
- ausencia del `resultType` moderno
- `resultType` desconocido o no anunciado
- un `jsonrpc` de respuesta distinto de `2.0`, o un ID que difiere en valor o en tipo JSON
- una respuesta que contiene tanto `result` como `error`, o ninguno de los dos
- un error sin un `code` entero y un `message` de cadena
- un error de protocolo conocido mapeado a un estado HTTP equivocado
- una respuesta emitida para una notificación
- un sobre JSON-RPC mal formado
- colapso de un error de protocolo por parte del proxy

Para cada caso negativo, verifica la frontera de rechazo y el código de error estable. «La llamada falló» es demasiado débil. Un 500 generado por el proxy y un `-32020` de origen pueden parecer ambos un fallo mientras cuentan a los operadores historias completamente diferentes.

El fixture de discrepancia de encabezado debe incluir la respuesta JSON-RPC HTTP 400 real del servidor, con el ID de solicitud coincidente y el código de error `-32020`. Impónlo automáticamente siempre que el validador local observe `HeaderMismatch`; no conviertas la verificación de la respuesta en un flag opcional del fixture. Un caso con HTTP 500 y sin cuerpo falla incluso cuando el código de rechazo local fue correcto. Un arnés que se detiene cuando su propio validador de solicitudes lanza una excepción solo se ha probado a sí mismo, no el comportamiento de cable del servidor.

El proyecto oficial de conformidad de MCP es útil como suite externa y referencia versionada. Conserva también tus transcripciones locales: capturan tu proxy, tu SDK, tu autenticación, tus extensiones y tu ruta de release, lo que una suite general no puede conocer.

## Los valores de los encabezados deben coincidir con el cuerpo RPC

En el Streamable HTTP moderno, los intermediarios pueden enrutar o aplicar políticas usando encabezados espejados. El cuerpo JSON-RPC sigue siendo la fuente de verdad del protocolo. Una discrepancia es un fallo de integridad, no una pista para elegir uno de los valores.

Valida en este orden:

1. Analiza y valida el sobre JSON-RPC y los tipos de metadatos.
2. Compara `MCP-Protocol-Version` con `params._meta.io.modelcontextprotocol/protocolVersion`.
3. Compara `Mcp-Method` con `method`.
4. Cuando el método tiene un nombre de enrutamiento, compara `Mcp-Name` con el valor correspondiente del cuerpo.
5. Después de establecer la igualdad, decide si la versión coincidente y el conjunto de capacidades son soportados.

Este orden distingue la discrepancia `-32020` de la versión no soportada `-32022`. También evita que un gateway autorice el nombre del encabezado mientras el origen ejecuta un nombre del cuerpo diferente.

Los nombres de los campos HTTP no distinguen mayúsculas de minúsculas, mientras que sus valores sí. Normaliza los nombres de los encabezados antes de la búsqueda y rechaza los duplicados en conflicto. Para un `Mcp-Name` no seguro, no ASCII o con espacios en blanco al inicio o al final, decodifica el centinela UTF-8 exacto `=?base64?{Base64EncodedValue}?=` antes de compararlo con el cuerpo. Rechaza un centinela incompleto, Base64 no válido, UTF-8 no válido o un valor crudo no seguro con `-32020`. Los espacios en blanco circundantes crudos son no válidos incluso cuando el cuerpo contiene los mismos caracteres, porque ese valor requirió codificación de centinela antes del transporte.

Un intermediario puede rechazar un HTTP mal formado antes de que una solicitud llegue al servidor MCP, por lo que su fallo puede ser un error HTTP sin JSON-RPC. Captura si el rechazo vino del intermediario o del origen. El servidor MCP de origen debe usar el contrato de errores del protocolo cuando manejó una solicitud JSON-RPC válida.

## Los campos desconocidos no son resultados desconocidos

La compatibilidad hacia adelante requiere dos reglas diferentes.

### Campos desconocidos aditivos

Los objetos de resultado y los mapas `_meta` pueden ganar campos. Un validador debe preservar o ignorar un campo aditivo según su rol, a menos que el campo viole un contrato reservado. El ejemplo conserva el resultado crudo completo en la evidencia y acepta `futureHint` junto a un resultado conocido.

Si eres un proxy transparente, preservar un campo desconocido suele ser más seguro que eliminarlo. Si eres un cliente de aplicación, ignorarlo puede ser válido. Tu prueba diferencial debería aun así revelar que el SDK lo omitió, para que el comportamiento sea deliberado.

### `resultType` desconocido

`resultType` es un discriminador. Los resultados modernos del núcleo usan `complete` o `input_required`. Una extensión puede añadir otro valor solo cuando su capacidad fue anunciada. La extensión Tasks, por ejemplo, puede añadir `task` en ese contexto de capacidad negociado.

Un discriminador desconocido o no anunciado no puede tratarse de forma segura como completo. El cliente no conoce el ciclo de vida que estaría descartando. Recházalo.

La misma respuesta cruda puede contener, por tanto, un campo desconocido aceptable y un tipo de resultado desconocido inaceptable. Prueba ambos casos.

El discriminador es solo la primera capa. Valida el payload específico del método después de él. Un resultado `tools/list` completo necesita un array `tools` cuyos descriptores tengan nombres únicos no vacíos, descripciones útiles y valores `inputSchema` con raíz de objeto. Un resultado `task` es válido solo para un `tools/call` elegible con la capacidad Tasks y requiere `taskId`, un estado conocido, marcas de tiempo de creación y de actualización, y `ttlMs`, además de un intervalo de sondeo opcional válido. Un resultado `completion/complete` completo requiere un objeto `completion` con no más de 100 valores de cadena, un entero no negativo opcional `total` que no sea menor que los valores devueltos, y un booleano opcional `hasMore`. Un `resultType` bien escrito no puede hacer que un payload mal formado sea conforme.

## El invariante de las notificaciones

Una notificación JSON-RPC no lleva `id`. El receptor no debe enviar una respuesta de éxito o de error JSON-RPC.

Para una forma de notificación HTTP aceptada, el arnés espera un HTTP `202` con el cuerpo vacío. MCP `2026-07-28` no define notificaciones del núcleo de cliente a servidor sobre Streamable HTTP. El ejemplo usa una notificación de extensión del curso con espacio de nombres solo para probar el invariante del serializador unidireccional. No lo presentes como un nuevo método del núcleo.

Prueba el serializador, no solo el handler. Un handler puede devolver `None` mientras el middleware lo envuelve en un objeto JSON de éxito. Captura los bytes de egreso finales.

## Añade un diferencial de SDK

Los SDK a menudo convierten los objetos de cable en tipos convenientes del lenguaje. Eso es útil, pero un objeto normalizado no puede probar qué se recibió.

Para cada fixture de alto riesgo, captura:

1. Estado, encabezados y cuerpo de la respuesta crudos antes de la decodificación del SDK.
2. Valor de retorno o excepción normalizado por el SDK.
3. La proyección semántica esperada para la era seleccionada.
4. Campos elevados, sintetizados, eliminados o modificados por el SDK.

El ejemplo permite que solo el SDK elimine la contabilidad de cable conocida, como `resultType`, `_meta`, `ttlMs` y `cacheScope`, mientras se compara el payload de la aplicación. Reporta un `futureHint` descartado porque ese campo semántico desconocido desapareció.

No asumas que toda diferencia es un bug del SDK. El punto es hacer visible la transformación. Decide si tu componente es un endpoint de aplicación, que puede ignorar un campo aditivo, o un intermediario transparente, que debe preservarlo.

Ejecuta el diferencial con cada SDK y versión que entregues. Si dos SDK normalizan la misma transcripción de forma diferente, la política de release debe decir qué comportamiento es aceptable en lugar de elegir la salida más conveniente a posteriori.

## Captura evidencia del proxy

La mayoría de los fallos de MCP en producción ocurren a través de más de un proceso. Registra tres vistas:

| Vista | Evidencia mínima |
|---|---|
| Ingreso | encabezados de la solicitud, cuerpo JSON-RPC, tipo de contenido, ruta autenticada, hora de recepción |
| Origen | encabezados reenviados y digest del cuerpo, estado de origen, encabezados y cuerpo de la respuesta |
| Egreso | estado visible para el cliente, encabezados, cuerpo y hora de envío |

El ejemplo detecta dos transformaciones comunes:

- un error JSON-RPC HTTP 400 o 404 de origen se convierte en un 500 genérico del proxy
- el cuerpo JSON-RPC de egreso difiere del cuerpo de origen

Añade aserciones específicas del despliegue para el tipo de contenido, `Accept`, la compresión, el SSE por solicitud, los encabezados de caché y la correlación de trazas. Captura ambos lados de la terminación TLS cuando la política lo permita. Nunca registres credenciales solo para probar la ruta.

## Sanitiza antes de que la evidencia salga de la memoria

La sanitización es parte de las operaciones de conformidad, no un trabajo de limpieza posterior. Aplícala antes de la serialización, del hashing, de los logs, de los artefactos de prueba o de las subidas de fallo.

El ejemplo aplica case-folding a los nombres de las claves y elimina los separadores antes de la coincidencia, y luego reemplaza recursivamente los valores bajo claves como `Authorization`, `Cookie`, `Set-Cookie`, `X-Api-Key`, `accessToken`, `clientSecret`, `registrationAccessToken`, `token`, `password`, `secret` y `api_key`. La canonicalización y la lista de denegación deben usar la misma forma, de modo que las variantes camelCase, con guion, con guion bajo y con punto no puedan eludir la política de las demás. Un recolector de producción debería añadir una política de argumentos específica del método, porque una clave inofensiva como `query` puede seguir conteniendo datos personales o regulados.

Calcula el hash del paquete de evidencia sanitizado. Conserva las capturas crudas solo en un sistema aprobado de vida corta cuando una investigación específica las requiera. Un digest prueba qué paquete sanitizado impulsó la decisión; no revela el valor eliminado.

## Haz que la salud y el rollback sean parte del gate

La conformidad de protocolo es necesaria pero no suficiente para el release. Un candidato conforme todavía puede agotar el tiempo de espera, fugar memoria o sobrecargar una dependencia.

Define una ventana de salud antes del rollout:

- recuento mínimo de muestras
- tasa de error máxima
- percentil de latencia máximo
- límites de saturación o de recursos
- duración de la observación
- comparación con la línea base admitida

Define también la evidencia de rollback antes del rollout:

- versión previa exacta
- digest de la evidencia de admisión
- pins SHA-256 de artefacto y descriptor
- estado actual del Registry
- resultado de salud actual
- procedimiento de restauración de la ruta
- una atestación sobre esos campos exactos de una identidad de controlador de release de confianza

Exige que ese objetivo de rollback esté verificado y saludable antes de la promoción, no solo después de que el candidato falle. Un release exitoso sin una ruta de recuperación utilizable no está listo para producción.

Si un candidato falla y el objetivo de rollback carece de esa evidencia, retén el tráfico en lugar de adivinar. «Revertir a lo que estuviera ahí» no es un control operativo.

No reduzcas la preparación a comprobaciones de truthiness como una versión no vacía, `healthy: "yes"` o una cadena de evidencia arbitraria. El ejemplo exige tipos exactos, un estado activo, tres digests SHA-256, un firmante de confianza y una atestación HMAC-SHA-256 válida sobre el payload completo de rollback. Su clave de demostración determinista es un fixture no secreto. Inyecta en producción, en la frontera de release, una clave protegida, un resultado de verificación KMS o un verificador de atestación de clave pública.

El gate de release también rechaza evidencia vacía de transcripción, de diferencial de SDK o de proxy. Cada fuente debe llevar digests de evidencia válidos. Una ventana de salud verde no puede completar una frontera que nunca se observó.

## Constrúyelo

Ejecuta el arnés de biblioteca estándar:

```bash
cd phases/13-tools-and-protocols/31-mcp-conformance-versioning-and-operations
python3 code/main.py
npx tsx code/main.ts
```

La demo ejecuta exactamente quince transcripciones doradas y negativas, entre ellas resultados de completion válidos y mal formados, compara un resultado crudo con una vista de SDK, inspecciona un proxy que colapsó un error de origen, evalúa la salud, autentica la evidencia de rollback y selecciona ese objetivo.

Forma esperada:

```json
{
  "transcriptsPassed": 15,
  "transcriptsTotal": 15,
  "sdkDroppedFields": ["futureHint"],
  "proxyIssues": [
    "proxy collapsed a protocol error into HTTP 500",
    "proxy changed the origin JSON-RPC body"
  ],
  "releaseAction": "rollback",
  "evidenceDigest": "..."
}
```

Lee `code/main.py` en este orden:

1. `validate_request()` aplica las reglas específicas de era para la solicitud y los encabezados.
2. `validate_result()` separa los discriminadores legacy faltantes, los valores modernos válidos, las extensiones y los valores desconocidos.
3. `select_era()` implementa la política estricta y acotada de fallback.
4. `run_transcript()` evalúa los fixtures dorados y negativos.
5. `compare_sdk_view()` expone las diferencias de normalización.
6. `inspect_proxy()` compara la evidencia de ingreso, origen y egreso.
7. `redact()` elimina los secretos obvios antes del hashing de la evidencia.
8. `rollback_evidence_ready()` valida los campos exactos de pin y la atestación de release de confianza.
9. `ReleaseGate.evaluate()` une la evidencia no vacía de conformidad, SDK, proxy, salud y rollback.

## Úsalo

Ejecuta el arnés en cuatro puntos:

1. En cada cambio de implementación, con un adaptador de prueba en proceso.
2. Contra los binarios construidos de cliente y servidor sobre el transporte real.
3. A través del proxy o gateway desplegado en un entorno de staging.
4. Durante el rollout canary con evidencia de salud y de rollback en vivo.

Mantén los mismos nombres de caso estables en todas las capas. `negative-header-body-mismatch` debe significar el mismo invariante en los reportes unitarios, de extremo a extremo, de proxy y canary. El digest de la evidencia diferirá porque la frontera cambió; el requisito no.

Guarda los esquemas de los fixtures en el control de versiones. Guarda la evidencia de ejecución sanitizada en tu sistema de release. Guarda las capturas crudas de vida corta solo bajo controles de acceso de incidente.

## Laboratorio interactivo

### Laboratorio A: prueba la frontera de era

Desde el directorio `code`, abre Python:

```bash
cd phases/13-tools-and-protocols/31-mcp-conformance-versioning-and-operations/code
python3 -q
```

Ejecuta:

```python
from main import *
validate_result({"tools": []}, "legacy")
validate_result({"tools": []}, "modern")
```

La llamada legacy infiere `complete`. La llamada moderna lanza `ProtocolViolation`. Ahora prueba el fallback:

```python
select_era({"kind": "timeout"}, "fallback")
select_era(
    {"kind": "timeout"},
    "fallback",
    legacy_allowed=True,
    legacy_evidence={"kind": "initialize_success", "protocolVersion": LEGACY_VERSION},
)
select_era({"kind": "jsonrpc_error", "code": -32021}, "fallback")
```

El primer timeout falla de forma cerrada porque el silencio no es evidencia legacy. La segunda llamada selecciona legacy solo porque la configuración lo permite y se observó un resultado de inicialización legacy válido. El error reconocido de capacidad faltante prueba la rama moderna.

### Laboratorio B: campo aditivo frente a discriminador

```python
validate_result({"resultType": "complete", "tools": [], "futureHint": True}, "modern")
validate_result({"resultType": "future_mode", "tools": []}, "modern")
```

El primer resultado preserva `futureHint`. El segundo se rechaza porque el discriminador de ciclo de vida es desconocido.

### Laboratorio C: inspecciona una transformación del SDK

```python
compare_sdk_view(
    {"resultType": "complete", "tools": [], "futureHint": {"mode": "new"}},
    {"tools": []},
)
```

Decide si tu componente puede ignorar `futureHint` o debe reenviarlo. Escribe esa elección en la política de release. No borres el diferencial silenciosamente.

### Laboratorio D: repara el proxy

Modifica el intercambio de la demo para que el egreso preserve el estado y el cuerpo de origen. Ejecuta `python3 main.py` de nuevo. Los problemas del proxy deberían desaparecer, pero el diferencial de SDK todavía bloquea la promoción. Luego incluye `futureHint` en la vista de SDK y observa cómo la acción cambia a `promote` cuando toda fuente de evidencia pasa.

## Laboratorio de práctica

Añade transcripciones SSE por solicitud al arnés.

Requisitos:

- Captura el estado de la respuesta, el tipo de contenido, los eventos SSE ordenados y la terminación del stream.
- Prueba que cada evento JSON-RPC tiene un resultado o error válido específico de la era.
- Añade un caso negativo para un proxy que almacena en búfer el stream completo antes de reenviarlo.
- Añade un caso negativo para un evento SSE cuyo id JSON-RPC difiere del de la solicitud.
- Sanitiza los datos del evento antes de escribir la evidencia.
- Incluye la duración del stream, la latencia del primer evento y el conteo de eventos en la ventana de salud.
- Haz que el gate de release elija solo un objetivo de rollback con evidencia cuando el stream falle.

El éxito significa que el mismo caso corre directamente y a través del proxy, con un reporte que identifica la frontera exacta que cambió el comportamiento.

## Artefacto entregado

Esta lección entrega `outputs/skill-mcp-conformance-release-gate.md`. Úsalo para convertir un cambio de servidor, cliente, gateway o SDK en una matriz de conformidad versionada y una decisión de release. El artefacto requiere evidencia cruda de cable, casos negativos, selección explícita de era, diferenciales de SDK, prueba del proxy, sanitización, umbrales de salud y evidencia de rollback.

## Verifícalo

Ejecuta la demo y la suite determinista:

```bash
cd phases/13-tools-and-protocols/31-mcp-conformance-versioning-and-operations
python3 code/main.py
npx tsx code/main.ts
python3 -m unittest discover -s code/tests -v
```

La verificación debe probar:

- cada transcripción dorada y negativa incluida alcanza su resultado esperado
- las solicitudes modernas exigen las claves exactas de metadatos con espacio de nombres
- los nombres de los encabezados HTTP se emparejan sin distinguir mayúsculas de minúsculas y los valores `Mcp-Name` codificados se decodifican exactamente
- la discrepancia entre encabezado y cuerpo devuelve el código moderno de discrepancia
- se validan la versión de la respuesta, el ID, la exclusividad de resultado o error, la forma del error y el mapeo HTTP
- se aplican los requisitos de payload específicos del método para tool-list, task y completion
- cada `HeaderMismatch` observado exige una respuesta HTTP 400 JSON-RPC `-32020` real
- los espacios en blanco crudos `Mcp-Name` se rechazan, mientras que los espacios en blanco codificados exactamente con centinela hacen round-trip
- un `resultType` faltante es válido solo en la era legacy seleccionada
- los campos aditivos sobreviven a la validación cruda mientras que los tipos de resultado desconocidos fallan
- los tipos de resultado de extensión requieren su capacidad anunciada
- los errores modernos reconocidos nunca causan fallback legacy
- las notificaciones no producen ninguna respuesta JSON-RPC
- se distinguen la eliminación de contabilidad del SDK y la pérdida de campos semánticos
- el colapso de errores del proxy se detecta y las credenciales se sanitizan recursivamente en las variantes camelCase y de separadores
- la promoción requiere evidencia no vacía de transcripción, SDK y proxy, y evidencia operativa saludable
- la promoción y el rollback requieren ambos un objetivo de rollback autenticado, con pin, activo y saludable

## Modos de fallo en producción

| Fallo | Lo que reporta la prueba débil | Lo que el arnés debe probar |
|---|---|---|
| El SDK sintetiza un discriminador faltante | «tools/list pasó» | El resultado moderno crudo carecía de `resultType` y es no válido |
| El cliente se degrada después de `-32021` | «el reintento legacy funcionó» | Un error moderno reconocido prohíbe el fallback |
| Tipo de resultado desconocido tratado como completo | «respuesta analizada» | El discriminador de ciclo de vida no anunciado se rechaza |
| El proxy autoriza una herramienta y el origen ejecuta otra | «la solicitud llegó al servidor» | `Mcp-Name` es igual al nombre de enrutamiento del cuerpo en cada salto |
| El arnés lanza una excepción antes de leer la respuesta del servidor | «la prueba de discrepancia de encabezado pasó» | La respuesta HTTP 400 y JSON-RPC `-32020` se capturan y se validan |
| El proxy convierte un 400 de origen en un 500 genérico | «error upstream» | Los estados de origen y egreso y los cuerpos JSON-RPC se preservan |
| El middleware de notificaciones emite `{result: null}` | «el handler devolvió none» | El cuerpo de egreso final está vacío y no existe respuesta JSON-RPC |
| El SDK elimina un campo aditivo | «los objetos tipados coinciden» | Las vistas cruda y normalizada muestran el campo exacto descartado |
| El artefacto de fallo filtra un token bearer | «se subió el paquete de depuración» | La sanitización ocurrió antes del hashing, del logging o de la subida |
| El estilo de la clave de credenciales elude la sanitización | «la lista de denegación contiene api_key» | Las variantes CamelCase y de separadores comparten una única forma canónica de lista de denegación |
| El canary no tiene muestras pero parece saludable | «cero errores» | Se aplica el recuento mínimo de muestras |
| El rollback selecciona un build desconocido | «se restauró el despliegue anterior» | La versión del objetivo, el digest de admisión, los pins, el estado y la salud están presentes |

## Regla operativa

Prueba los bytes que envías, los bytes que cada intermediario reenvía, la semántica que expone cada SDK y la evidencia que el equipo de operaciones usará bajo presión. La compatibilidad es una rama explícita. El rollback es una acción de release respaldada por evidencia. Ninguna de las dos debería ser un efecto secundario accidental de un parser permisivo.

## Lecturas adicionales

- [Protocolo base de MCP 2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28/basic)
- [Negociación de versión de MCP](https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning)
- [MCP Streamable HTTP](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http)
- [Proyecto oficial de conformidad de MCP](https://github.com/modelcontextprotocol/conformance)