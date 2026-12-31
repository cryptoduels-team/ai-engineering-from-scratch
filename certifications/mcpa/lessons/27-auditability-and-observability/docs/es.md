# Cómo vincular la auditoría y la observabilidad con un identificador de traza

> Un id de traza es el único valor que sigue una sola llamada a través de un cliente, un servidor, y lo que ese servidor llame a continuación, y una cadena de hashes es lo que te permite probar, meses después, que el registro de lo que pasó no ha sido editado en silencio.

**Tipo:** Referencia
**Idiomas:** Python
**Prerequisitos:** Lección 26
**Tiempo:** ~45 minutos

## Objetivos de aprendizaje

- Propagar el contexto de traza de OpenTelemetry, las claves `traceparent`, `tracestate` y `baggage`, a través de `_meta` en los formatos W3C que define SEP-414, a través de un cliente, un servidor y la llamada aguas arriba que ese servidor hace en nombre de un llamador
- Generar y validar los cuatro segmentos de un valor `traceparent` W3C (versión, id de traza, id de padre, banderas) en hex en minúsculas, y derivar un tramo hijo que mantiene el id de traza mientras acuña un id de padre nuevo en cada salto
- Explicar por qué el registro está obsoleto a favor de `stderr` en stdio u OpenTelemetry para observabilidad estructurada, y qué sigue haciendo un nivel de registro por petición a pesar de esa deprecación
- Construir un registro de auditoría que nombre a un principal autenticado en vez del `clientInfo` auto-reportado, redacte un argumento marcado antes de que una entrada exista, y correlacione actividad por id de petición e id de traza
- Verificar un registro de auditoría con cadena de hashes, explicar exactamente dónde se hace visible la manipulación y por qué, y tratar un registro sin esa propiedad como una afirmación más que como evidencia

## El problema

La clave de API de una cuenta es rotada. La llamada que la rotó en realidad tocó dos programas: la herramienta de mesa de servicio que invocó un agente de soporte, y la bóveda de credenciales a la que esa herramienta pidió, entre bastidores, persistir el nuevo valor. Un mes después un revisor hace una pregunta simple: prueba que esta rotación ocurrió, prueba quién la pidió, y prueba que lo que me estás mostrando no ha sido editado desde que fue escrito. Dos archivos de registro, uno por servicio, cada uno en su propio reloj y indexado por ids de petición que no significan nada fuera de su propio proceso, no responden eso. Plantean una segunda pregunta antes de que la primera se resuelva siquiera: ¿cómo sabes que estas dos líneas describen el mismo evento en absoluto?

La lección de controles de riesgo y seguridad construyó la capa que decide si una llamada tiene permitido ocurrir en absoluto: un descriptor fijado, un escaneo de una instrucción inyectada, una regla contra reenviar una credencial aguas arriba. Nada de eso prueba qué corrió de verdad. Un control es una puerta; un registro es una memoria. Esta lección construye la memoria: un valor que ensarta una sola petición a través de cada programa que toca, y un registro, conservado de forma independiente por cada uno de esos programas, en el que un revisor puede confiar en que no fue reescrito después del hecho.

## El concepto

MCP ya respondió la mitad de este problema por accidente. Como el protocolo es sin estado, un servidor no puede inferir nada sobre una petición a partir de una conexión compartida, así que cada petición ya lleva su propia identidad en `_meta`, una versión de protocolo y un conjunto de capacidades, de la manera en que la lección de json-rpc-and-meta cubrió primero. Ese mismo bloque resulta ser también exactamente donde debe estar un id de correlación, y SEP-414 le da ese id un nombre y un formato en vez de dejar que cada SDK se invente el suyo: `traceparent`, `tracestate` y `baggage`, reservadas como la única excepción deliberada a la regla de prefijos de `_meta` para que MCP se mantenga compatible con el tooling de OpenTelemetry que ya lee esos nombres de clave desnudos exactos.

Un valor `traceparent` es cuatro segmentos separados por guiones, siempre hex en minúsculas, siempre de las mismas longitudes: una versión de dos caracteres, un id de traza de 32 caracteres, un id de padre de 16 caracteres, y un byte de banderas de dos caracteres.

```json
{
  "jsonrpc": "2.0",
  "id": 2,
  "method": "tools/call",
  "params": {
    "name": "reset_api_key",
    "arguments": {"account_id": "acct-42", "new_key": "k-8f2c9e"},
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientCapabilities": {},
      "traceparent": "00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01"
    }
  }
}
```

El id de traza nombra la operación entera y nunca cambia durante su duración. El id de padre nombra un tramo, una porción de trabajo de un salto, y un participante bien porteado nunca reutiliza el id de padre de alguien más como propio. Cuando `ops-desk` recibe esa petición y, para rotar realmente la clave, tiene que llamar a `credential-vault`, no reenvía el traceparent sin cambio: acuña un id de padre nuevo, mantiene el mismo id de traza, y envía ese par como el `traceparent` propio de la llamada saliente.

```python
def child_traceparent(value):
    parsed = parse_traceparent(value)
    return make_traceparent(parsed["trace_id"], new_span_id(), sampled=parsed["flags"] != "00")
```

Un id de traza de todos ceros o un id de padre de todos ceros es inválido de entrada, la manera del formato W3C de atrapar un generador que nunca realmente corrió. `tracestate` y `baggage` se comportan diferente: a diferencia del id de padre, nada sobre reenviarlas requiere que un salto las cambie, así que los servidores de esta lección pasan ambas directamente, el mismo valor que un llamador estableció en la primera llamada sigue visible, sin modificar, en el último salto de la operación.

Aquí también es donde el registro sale de la imagen. El registro está obsoleto a partir de esta revisión: se espera que un servidor que antes se apoyaba en `notifications/message` para visibilidad escriba a `stderr` en stdio o adopte OpenTelemetry para cualquier cosa que necesite ser estructurada. El mecanismo no desaparece de la noche a la mañana. Una petición que aún establece `io.modelcontextprotocol/logLevel` en su `_meta` puede aún recibir `notifications/message` en ese nivel o superior, en el flujo de respuesta propio de esa petición, y en ningún otro lugar. Lo que el registro nunca te dio, ni siquiera en su versión más útil, es durabilidad: es una fuente en vivo que quien la mira o la ve o la pierde, desaparecido en el momento en que nadie está mirando. Un id de traza resuelve la correlación. No resuelve por sí solo la pregunta real del revisor, que es sobre un registro que sobrevive al momento en que fue escrito.

Ese registro es la entrada de auditoría, y se gana el nombre solo si responde cinco cosas: quién, qué, cuándo, por qué canal volvió el resultado, y cómo correlacionarlo con todo lo demás que pasó en la misma operación. Quién es el principal autenticado, la identidad a la que una credencial validada, como un token de portador, resuelve de verdad, nunca el `io.modelcontextprotocol/clientInfo` auto-reportado que un llamador puede poner a lo que le guste; ese campo ya fue marcado como solo para mostrarlo, nunca señal de seguridad, desde la lección de json-rpc-and-meta. Qué es el método, la herramienta y sus argumentos, con cualquier cosa marcada como sensible reemplazada por un marcador fijo antes de que la entrada exista en ninguna forma, para que el secreto crudo nunca se escriba ni una sola vez. Cuándo es una marca de tiempo. El canal es cualquiera de los tres en los que la petición realmente terminó: un resultado de herramienta completado, un resultado de ejecución de herramienta `isError`, o un error de protocolo JSON-RPC. La correlación es el id de petición, único para un salto, emparejado con el id de traza, compartido por cada salto de la misma operación, de modo que el registro propio de `ops-desk` y el registro propio de `credential-vault`, dos cadenas de hashes completamente separadas conservadas por dos programas separados, puedan aún leerse juntas por cualquiera que sepa buscar un id de traza coincidente.

El registro solo prueba algo si no puede ser reescrito en silencio, y para eso es la cadena de hashes. Cada entrada almacena el hash de la entrada anterior más un digest de sus propios campos, así que las entradas forman una cadena en vez de una pila. Editar el contenido de una entrada sin tocar su hash almacenado se atrapa de inmediato: recalcular el digest de esa entrada desde su nuevo contenido ya no coincide con lo registrado, y la verificación se detiene justo ahí. Una edición más cuidadosa, una que también recalcula y sobrescribe el hash propio de esa entrada para hacer coincidir la manipulación, aún falla, solo una entrada más tarde, porque la entrada siguiente en la cadena aún almacena el hash original como su propio eslabón hacia atrás, y ese eslabón ya no coincide con nada de lo que la entrada manipulada produce ahora. Cubrir la edición de forma invisible significaría reescribir cada entrada después de ella, en orden, lo cual es un problema diferente, mucho más difícil, que editar una línea. Nada de esto detiene una escritura, de la manera en que lo hace una comprobación de permisos; solo hace detectable una escritura no autorizada, que es exactamente la propiedad que un revisor que pregunta "prueba que esto no fue editado" realmente está pidiendo.

```figure
mcpa-27-trace-propagation
```

## Laboratorio interactivo

La figura sigue un `traceparent` desde la llamada de un cliente hacia `ops-desk`, a través del salto hacia `credential-vault`, y de vuelta, con el id de traza constante mientras el id de padre cambia en cada flecha. Debajo, dos pequeños libros de contabilidad representan las cadenas de hashes independientes de los dos servidores, etiquetados con el mismo id de traza aunque ningún registro toca nunca las entradas o hashes del otro.

`code/main.py` construye exactamente ese par de servidores. `ops-desk` expone `list_recent_grants`, una llamada read-only sin nada que redactar, y `reset_api_key`, que marca su argumento `new_key` y, para hacer realmente la rotación, llama el `store_secret` de `credential-vault` a través de `ctx.call_upstream(...)`. Ejecútalo desde la raíz del repositorio:

```bash
python3 certifications/mcpa/lessons/27-auditability-and-observability/code/main.py
```

Lee primero los mensajes del protocolo: el `traceparent` de la petición `reset_api_key` y el `traceparent` de la petición anidada `store_secret` comparten el mismo segmento de id de traza de 32 caracteres y solo difieren en el id de padre. Luego lee los dos registros de auditoría que imprime. La entrada de `ops-desk` para `reset_api_key` muestra `new_key` como un marcador fijo mientras `account_id` se queda legible, y la entrada de `credential-vault` para `store_secret` redacta `secret` de la misma manera, de forma independiente, porque cada servidor aplica su propia política de redacción a su propio registro. Encuentra la entrada de `ops-desk` cuyo principal se lee `unauthenticated`: esa llamada llevaba un token de portador que nadie emitió, así que ninguna herramienta corrió, y aun así el intento mismo queda en registro. Las dos últimas líneas llaman `verify()` sobre el registro limpio de `ops-desk`, luego manipulan en el sitio los argumentos de su primera entrada y llaman `verify()` de nuevo; el resultado voltea y nombra la entrada donde la cadena realmente se rompió.

## Laboratorio de práctica

Extiende la cadena un salto más. Dale a `credential-vault` su propio servidor `upstream`, `key-escrow`, con una herramienta, `escrow_key`, que simplemente acuse recibo. Actualiza el manejador de `store_secret` para que llame a `ctx.call_upstream("escrow_key", {"account_id": arguments["account_id"]})` antes de devolver, el mismo patrón que `reset_api_key` ya usa para alcanzar `credential-vault`. Ejecuta la demostración de nuevo y confirma tres cosas en el registro de mensajes: el `traceparent` de la petición `escrow_key` lleva el id de traza idéntico al de la llamada original del cliente y al de `store_secret`, un id de padre nuevo, y un id de petición que no colisiona con nada más en los mensajes, porque aún viene del único `IdSequence` compartido. Luego llama `verify()` sobre los registros de los tres servidores, `ops-desk`, `credential-vault` y `key-escrow`, y confirma que cada uno devuelve `(True, None)` de forma independiente, probando que tres cadenas de hashes separadas conservadas por tres programas separados pueden aún atarse a una operación con nada más que un id de traza compartido.

## Artefacto entregado

`outputs/audit-and-telemetry-spec.md` es una referencia de una página: la disposición del campo `traceparent` con longitudes válidas y la regla de rechazo de todos ceros, los cinco campos que debe llevar una entrada de auditoría, las reglas de redacción y de cadena de hashes enunciadas como procedimientos verificables, y la razón de una línea por la que `clientInfo` nunca puede sustituir a un principal. Mantenla junto a la matriz amenaza-control de la lección de controles de riesgo y seguridad; una nombra qué se permite que ocurra, la otra prueba qué ocurrió.

## Verifícalo

Ejecuta los tests desde el directorio de la lección:

```bash
python3 -m unittest discover code/tests
```

Comprueban las afirmaciones de esta lección: un `traceparent` coincide con el formato W3C y uno mal formado o de todos ceros es rechazado, un tramo hijo mantiene el id de traza de su padre mientras acuña un id de padre nuevo, `tracestate` y `baggage` llegan a la llamada aguas arriba sin cambio, un argumento marcado es redactado en los registros de ambos servidores de forma independiente, el principal registrado es el sujeto del token en vez del nombre `clientInfo` auto-reportado del llamador, una llamada no autenticada aún se registra antes de ser denegada, una cadena limpia verifica, una edición ingenua se atrapa en la entrada que cambió, una edición más cuidadosa que también parchea su propio hash aún se atrapa una entrada más tarde, y dos entradas en los registros de dos servidores diferentes correlacionan por id de traza mientras sus ids de petición difieren. El verificador de mensajes del protocolo del repositorio también valida la transcripción de la lección contra las reglas 2026-07-28:

```bash
python3 scripts/check_mcpa_wire.py certifications/mcpa/lessons/27-auditability-and-observability
```

## Conexión con el proyecto final

La lección 33 ensambla un intercambio que ejercita todos los dominios, y su propia lista de comprobación nombra dos cosas que esta lección construye directamente: un id de traza preservado de extremo a extremo, y una cadena de auditoría que verifica. Para cuando ese intercambio llegue a una llamada a herramienta, ya está llevando un `traceparent` que las reglas de formato de esta lección aceptarían, y se espera que el servidor que la maneje escriba una entrada nombrando a un principal real, no un nombre para mostrar, a un registro que un revisor pueda realmente comprobar. Lleva el brief del campo hacia adelante y esté listo para señalar un id de traza cruzando un salto, no solo describir la idea de uno.

## Términos clave

| Término | Significado |
|------|---------|
| `traceparent` | La clave `_meta` con formato W3C que lleva una versión, id de traza, id de padre y banderas para un salto de una traza |
| Id de traza | El valor hex de 32 caracteres compartido por cada tramo de una operación, sin cambio de salto a salto |
| Id de padre | El valor hex de 16 caracteres que nombra un tramo; se acuña uno nuevo en cada salto |
| `tracestate` | Estado de traza específico de proveedor que se propaga sin cambio junto a `traceparent` |
| `baggage` | Contexto clave-valor definido por el usuario que se propaga sin cambio a través de cada salto de una traza |
| Principal | La identidad autenticada a la que resuelve una credencial validada, nunca un campo auto-reportado |
| Redacción | Reemplazar un argumento marcado con un marcador fijo antes de que exista una entrada de auditoría |
| Cadena de hashes | El hash de cada entrada cubre su propio contenido más el hash de la entrada anterior, para que una entrada editada sea detectable |
| Canal de resultado | En cuál de un resultado completado, un resultado `isError`, o un error de protocolo terminó de verdad una llamada |
| Correlación | Unir registros entre registros separados por un id de traza compartido, incluso cuando sus ids de petición difieren |

## Lecturas adicionales

- [MCP specification 2026-07-28, Base Protocol](https://modelcontextprotocol.io/specification/2026-07-28/basic), para las claves reservadas de `_meta` y la sección de contexto de traza de OpenTelemetry
- [SEP-414, OpenTelemetry trace context en `_meta`](https://modelcontextprotocol.io/seps/414-request-meta)
- [Logging (deprecated)](https://modelcontextprotocol.io/specification/2026-07-28/server/utilities/logging)
- `certifications/mcpa/research/mcp-2026-07-28-brief.md`, secciones 3, 11 y 13
- `phases/13-tools-and-protocols/20-opentelemetry-genai`, para la jerarquía de spans y los atributos `gen_ai.*` que un servidor de origen de trazado completo espera junto con la propagación `_meta` de esta lección