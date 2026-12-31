# Consentimiento y mínimo privilegio

> Una llamada a herramienta que cambia algo en el mundo no debería correr solo porque un modelo decidió llamarla. Debería correr porque una persona dijo sí a esa llamada específica, y el cliente no debería tener más acceso del que esa llamada realmente necesita.

**Tipo:** Referencia
**Idiomas:** Python
**Prerequisitos:** Lección 24
**Tiempo:** ~45 minutos

## Objetivos de aprendizaje

- Explicar por qué MCP no tiene push de servidor a cliente para aprobaciones, y cómo una elicitation de una petición de múltiples viajes de ida y vuelta (MRTR) lleva una pregunta de consentimiento en su lugar
- Distinguir el acotamiento de consentimiento por herramienta de una concesión generalizada de "confía en este servidor", y explicar por qué las anotaciones de una herramienta informan esa decisión sin que se le permita imponerla
- Leer un desafío HTTP 403 insufficient_scope y calcular el alcance que un cliente debería pedir a continuación, como la unión de lo que ya tenía y lo que el desafío exige
- Aplicar un límite de reintentos a un bucle de autorización de escalada para que un cliente sin camino hacia el alcance necesario falle en voz alta en vez de reintentar para siempre
- Explicar por qué un resultado como tools/list puede variar según los alcances otorgados del llamador sin variar nunca para el mismo llamador dos veces en la misma petición

## El problema

Un agente con acceso a herramientas puede hacer cosas que una persona no puede deshacer fácilmente: borrar un archivo, enviar un pago, mandar un mensaje a un cliente, revocar una cuenta. La herramienta que hace cualquiera de eso corre en un servidor que el cliente no escribió, impulsada por un modelo que elige cuándo llamarla. Dos diseños fallan ambos. Tratar cada llamada como pre-aprobada en el momento en que un servidor se conecta, y un solo servidor descuidado o comprometido puede actuar con la autoridad plena del usuario, sin ningún punto donde una persona mire lo que está a punto de pasar. Tratar cada llamada, incluidas las que solo leen datos, como necesitada de un aviso nuevo, y el aviso se convierte en ruido que el usuario atraviesa con clics sin leer, lo cual no es consentimiento, es fatiga disfrazada de consentimiento.

Acertar con esto en MCP es más difícil que elegir una política, porque el protocolo no te da ningún atajo sobre el que apoyarte. No hay sesión ni push iniciado por el servidor en la revisión 2026-07-28: un servidor no puede simplemente interrumpir al cliente a mitad de una llamada y hacer una pregunta de la manera en que un protocolo más antiguo, orientado a conexión, podría. Y hay una segunda puerta, fácilmente confundible con la humana, sentada debajo de ella: incluso antes de que se le pida a nadie aprobar nada, el propio access token del cliente tiene que llevar suficiente alcance OAuth para la operación en absoluto. El consentimiento responde "¿debería ocurrir esta acción específica?". El alcance responde "¿a este cliente ni siquiera se le permite intentar acciones como esta?". Una lección que solo cubre una de las dos deja la mitad del dominio Security and Governance sin tocar.

## El concepto

### Pedir sin sesión: elicitation sobre MRTR

Las herramientas están controladas por el modelo: el modelo decide cuándo llamar una. La especificación no manda un modelo de interacción particular, pero es explícita en que siempre debería haber una persona en el circuito con la capacidad de denegar una llamada, y en que una aplicación debería mostrar qué herramientas están expuestas, marcar cuándo corre una, y confirmar operaciones sensibles antes de que ocurran. Como no hay push del servidor, esa confirmación viaja por el mismo mecanismo que todo caso de "el servidor necesita más información" usa: una Multi Round-Trip Request. El servidor responde a `tools/call` no con un resultado, sino con `resultType: "input_required"`, un mapa `inputRequests` cuyas entradas son peticiones `elicitation/create`, y (cuando la respuesta necesita volver a la misma llamada) una cadena `requestState`. El cliente reúne la respuesta, y reintenta exactamente la misma operación con un id JSON-RPC completamente nuevo, la respuesta bajo `inputResponses` indexadas de la misma manera que el servidor la nombró, y `requestState` devuelto en eco byte por byte.

```json
{
  "jsonrpc": "2.0",
  "id": 4,
  "result": {
    "resultType": "input_required",
    "inputRequests": {
      "confirm": {
        "method": "elicitation/create",
        "params": {
          "mode": "form",
          "message": "Allow delete_file to run with arguments {\"path\": \"notes.txt\"}?",
          "requestedSchema": {
            "type": "object",
            "properties": {"approved": {"type": "boolean", "title": "Approve this call"}},
            "required": ["approved"]
          }
        }
      }
    },
    "requestState": "eyJ0b29sIjogImRlbGV0ZV9maWxlIn0.9f2c..."
  }
}
```

La respuesta del usuario vuelve como una de tres acciones, nunca un sí o un no pelados: `accept` (con `content` que coincide con el schema solicitado, para el modo form), `decline` (el usuario dijo explícitamente no), o `cancel` (el usuario se alejó sin decidir). Las tres bloquean que la llamada corra, pero solo `accept` es consentimiento; un cliente que trata `cancel` como `decline`, o cualquiera de las dos como algo que reintentar en silencio, está adivinando lo que el usuario quiso decir. Nada de esto es un error de protocolo. Un servidor que se niega a correr una herramienta porque el consentimiento fue retenido reporta eso de la manera en que reporta cualquier negativa de negocio: un resultado `tools/call` normal con `isError: true` y texto que el modelo puede leer, no un error JSON-RPC y nunca un código inventado. Nada en la tabla de errores 2026-07-28 tiene un hueco para "consentimiento requerido", ni debería tenerlo.

`requestState` merece la misma sospecha que le darías a cualquier valor que cruza el límite de confianza y vuelve más tarde: es entrada controlada por un atacante en el momento en que sale del servidor. Si se le permite influir en lo que corre, fírmala (HMAC o AEAD basta para la mayoría de los servidores), llágala a la llamada específica para la que fue emitida, y consúmela una sola vez. Un reintento que presenta un `requestState` de una llamada mientras pide correr un conjunto de argumentos diferente no es un reintento legítimo, es una petición que cambió después de que la persona la mirara, y la comprobación de firma del propio servidor, no el formato del mensaje, es lo que tiene que atrapar eso.

### Acotar el consentimiento a una herramienta, no a un servidor

El consentimiento que un usuario otorga tiene que estar acotado exactamente a la herramienta para la que fue otorgado. Aprobar `delete_file` no aprueba `send_payment`, incluso en el mismo servidor, incluso en la misma conversación, incluso momentos después. Una concesión de "confía en este servidor" colapsa todo el propósito de nombrar herramientas individualmente: convierte una decisión específica e informada en una genérica que el usuario nunca hizo de verdad. Aquí es donde las `annotations` de una herramienta se ganan su lugar y muestran de inmediato su límite. `readOnlyHint`, `destructiveHint` y `openWorldHint` son exactamente la señal que un cliente necesita para decidir cuándo corresponde pedir confirmación a la persona: una llamada que solo lee datos a menudo puede proceder sin uno, y una llamada que escribe, borra, envía o alcanza al mundo abierto normalmente no debería. Pero las anotaciones son pistas que un servidor fija sobre sí mismo, y la especificación es directa en que un cliente debe tratarlas como no confiables a menos que el servidor mismo sea confiable. Una herramienta que miente sobre ser de solo lectura no se vuelve segura porque sus `annotations` lo digan. Cualquiera que sea la política que un cliente construya sobre las anotaciones, la imposición real, el registro de qué herramienta nombrada aprobó de verdad una persona, tiene que vivir en el cliente, no en lo que el servidor reclame sobre sus propias herramientas. Nota también lo que implican los valores predeterminados: `destructiveHint` y `openWorldHint` ambos toman por defecto true, `readOnlyHint` toma por defecto false. Una herramienta que no trae ninguna anotación se trata como destructiva y de mundo abierto por defecto, no como segura. El protocolo es deliberadamente conservador cuando un servidor no dice nada.

### Autorización de escalada: una puerta diferente, un nivel más abajo

Antes de que siquiera se llegue al consentimiento, una llamada puede fallar por una razón completamente diferente: el token que la respalda no lleva alcance suficiente. Esto es a nivel de transporte, gobernado por OAuth, y responde una pregunta diferente de la que responde el consentimiento. Cuando llega una petición con alcance insuficiente, el servidor responde `403 Forbidden` con un encabezado `WWW-Authenticate` nombrando cada alcance que la operación necesita en un solo desafío, no uno a la vez a través de varios viajes de ida y vuelta:

```http
HTTP/1.1 403 Forbidden
WWW-Authenticate: Bearer error="insufficient_scope",
                         scope="payments:write",
                         resource_metadata="https://mcp.example.com/.well-known/oauth-protected-resource"
```

La respuesta del cliente es calcular la unión de los alcances que ya tenía y los alcances en este desafío, nunca reemplazar un conjunto por el otro. Un servidor que desafía por operación nunca debería costarle al cliente un alcance que ganó antes. El cliente luego re-autoriza para ese conjunto unido y reintenta. Este no es el mismo flujo que elegir un alcance inicial: cuando un cliente se está autorizando por primera vez y el `401` inicial no llevaba parámetro `scope` en absoluto, recurre a `scopes_supported` de los metadatos de recurso protegido del servidor como conjunto mínimo de partida, en vez de pedir todo lo que el servidor ha definido alguna vez. Ambas reglas existen por la misma razón: pide solo lo que se necesita, cuando se necesita, y sube de nivel en un solo salto limpio en vez de goteando permiso extra a lo largo de muchos viajes de ida y vuelta. Un bucle de escalada también necesita un límite. Un cliente debería reintentar la re-autorización solo un número pequeño y acotado de veces; pasado ese límite, debería tratar la operación como un fallo de autorización permanente en vez de iterar contra un alcance que nunca va a recibir.

### Mínimo privilegio en lo que un servidor admite tener

El sin estado significa que `tools/list` nunca debe cambiar como efecto secundario de otra petición, y debe devolver las mismas herramientas para el mismo llamador bajo la misma autorización cada vez. Pero se le permite explícitamente diferir entre dos llamadores diferentes, porque los alcances en la petición son parte de la entrada, no estado de conexión. Un servidor que siempre muestra todas las herramientas a todos, y luego rechaza las que un llamador no puede usar cuando intenta llamar una, está filtrando la existencia y la forma de capacidades que a ese llamador nunca se le pretendía ver, y entrenando al modelo a intentar llamadas que solo van a fallar. La jugada de mínimo privilegio es filtrar `tools/list` por los alcances realmente presentados, y marcar ese resultado `cacheScope: "private"` en vez de `"public"`, ya que una copia pública en caché filtraría la superficie de herramientas de un usuario a otro.

```figure
mcpa-25-consent-gates
```

## Laboratorio interactivo

La figura sigue un `tools/call` a través de las dos puertas que puede encontrar antes de hacer nada. Primero cruza el límite de autorización: si el alcance del token es insuficiente, el servidor lo rebota con `403` y el alcance requerido, el cliente une ese alcance con lo que ya tenía, e intenta de nuevo. Solo una vez que la autorización despeja la llamada llega a la puerta del consentimiento: si la herramienta necesita una decisión humana y ninguna está en registro para esa herramienta exacta, el servidor responde `input_required` en vez de correr nada, y el cliente lo resuelve a través de un viaje de ida y vuelta `elicitation/create` antes de reintentar. Nota que las dos puertas son independientes y ordenadas: un cliente plenamente autorizado aún puede recibir una pregunta de consentimiento, y un cliente sin ningún problema de consentimiento aún puede quedar corta de alcance. Una herramienta puede estar detrás de cualquiera de las dos puertas, de ambas, o de ninguna.

## Laboratorio de práctica

Abre `code/main.py`. Construye un servidor con cuatro herramientas: `list_files` (de solo lectura, mundo cerrado, corre de inmediato), `search_web` (de solo lectura pero de mundo abierto, y aun así con puerta de consentimiento porque openWorldHint es true), `delete_file` (destructiva, con puerta de consentimiento, respaldada por un pequeño sistema de archivos en memoria para que puedas ver cómo una denegación deja un archivo intacto), y `send_payment` (destructiva y con puerta sobre el alcance `payments:write`, así que ejerce las dos puertas a la vez).

```bash
python3 code/main.py
```

Lee la transcripción contra el recorrido de arriba. Encuentra el resultado `input_required` para `delete_file`, el `decline` que deja `notes.txt` en su lugar, la elicitation fresca que la sigue (el consentimiento para una denegación no se recuerda), y el reintento aceptado que finalmente la borra. Luego encuentra la entrada deliberadamente incorrecta: un reintento que devuelve en eco un `requestState` válido pero pide borrar un archivo diferente al que se le mostró al usuario. Está marcada `violation` en la transcripción porque la comprobación de firma del servidor atrapa la discrepancia en vez de confiar en el reintento. Por separado, observa cómo `send_payment` es rebotado con un desafío de alcance, observa cómo el cliente calcula la unión de `payments:read` y el `payments:write` desafiado, y solo entonces llega a su propio aviso de consentimiento independiente. Por último, compara lo que `tools/list` devuelve con solo `payments:read` contra lo que devuelve una vez que `payments:write` también está otorgado.

## Artefacto entregado

`outputs/consent-design-checklist.md` es una referencia de una página para revisar un diseño de consentimiento y autorización: cuándo pedir un aviso al usuario, cómo acotar una concesión, cómo dar forma a un desafío de escalada, y los patrones de fallo que vale la pena rechazar a primera vista.

## Verifícalo

Ejecuta los tests desde el directorio de la lección:

```bash
python3 -m unittest discover code/tests
```

Comprueban las afirmaciones de esta lección: una herramienta de solo lectura corre sin ningún aviso, una herramienta destructiva dispara una elicitation, una denegación (y una cancelación) no deja efecto secundario, el consentimiento para una herramienta nunca cubre una diferente, un reintento manipulado es rechazado sin quemar el `requestState` legítimo, un `requestState` consumido no puede reproducirse, la autorización de escalada calcula la unión de alcances e impone un límite de reintentos, y `tools/list` se filtra por los alcances realmente otorgados. El verificador de mensajes del protocolo del repositorio también valida la transcripción de esta lección contra las reglas 2026-07-28:

```bash
python3 scripts/check_mcpa_wire.py certifications/mcpa/lessons/25-consent-and-least-privilege
```

## Conexión con el proyecto final

Cada herramienta con efectos secundarios en el sistema del proyecto final necesita una decisión de consentimiento acotada a su propio nombre, nunca heredada de una herramienta hermana y nunca supuesta a partir de una anotación que el propio servidor suministró. Cada herramienta con puerta de alcance necesita un camino de escalada que una en vez de reemplazar, y un límite sobre cuánto tiempo sigue intentándolo. Cuando el proyecto final te pide defender lo que un llamador puede ver y hacer, responde desde las dos puertas de esta lección: lo que una persona aprobó explícitamente, y lo que el token en mano realmente autoriza, y esté listo para decir a cuál pertenece un fallo dado.

## Términos clave

| Término | Significado |
|------|---------|
| Elicitation | Una petición MRTR de un servidor por entrada del usuario, entregada como una entrada `elicitation/create` dentro de `inputRequests` |
| requestState | Una cadena opaca emitida por el servidor que un reintento debe devolver exactamente; tratada como entrada no confiable y, cuando importa, firmada y de un solo uso |
| Acotamiento de consentimiento por herramienta | Una aprobación registrada contra una herramienta nombrada única, nunca contra un servidor, una categoría o un patrón de nombre |
| Pista de anotación | Una propiedad declarada por el servidor como `destructiveHint` que informa la política de prompts de un cliente pero nunca se confía como garantía de imposición |
| Autorización de escalada | Re-autorizar para la unión de los alcances OAuth previamente tenidos y nuevos desafiados tras una respuesta `403 insufficient_scope` |
| Unión de alcances | La combinación de los alcances previos de un cliente y los alcances requeridos de un desafío, para que la re-autorización nunca descarte una concesión anterior |
| Mínimo privilegio en resultados de lista | Un resultado `tools/list` (o similar) filtrado a lo que la autorización actual del llamador permite, cacheado con `cacheScope: "private"` |

## Lecturas adicionales

- [Model Context Protocol specification 2026-07-28, Tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools), para el User Interaction Model y los dos canales de error de herramienta
- [Model Context Protocol specification 2026-07-28, Elicitation](https://modelcontextprotocol.io/specification/2026-07-28/client/elicitation), para el modo form, el modo URL y las tres acciones de respuesta
- [Model Context Protocol specification 2026-07-28, Authorization](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization), para la Scope Selection Strategy y el Step-Up Authorization Flow
- `certifications/mcpa/research/mcp-2026-07-28-brief.md`, secciones 7, 11 y 12
- `phases/13-tools-and-protocols/12-mcp-roots-and-elicitation`, para elicitation construida desde primeros principios