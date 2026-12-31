# Solicitudes de varias rondas y petición de datos al usuario

> Un servidor que necesita la confirmación del usuario a mitad de llamada no mantiene una conexión abierta y espera. Termina la llamada, le entrega un recibo al cliente, y deja que una petición completamente nueva retome donde la primera se quedó.

**Tipo:** Referencia
**Idiomas:** Python
**Prerequisitos:** Lección 13
**Tiempo:** ~45 minutos

## Objetivos de aprendizaje

- Explicar por qué Multi Round-Trip Requests (MRTR) reemplazó a las peticiones iniciadas por el servidor como elicitation, sampling y roots, y qué compra ese intercambio a un servidor escalado horizontalmente
- Leer un InputRequiredResult y su reintento como mensajes JSON-RPC ordinarios: inputRequests, inputResponses, y un requestState que debe ser ecoado exactamente
- Distinguir la elicitation en modo form de la elicitation en modo URL y saber cuál debe usar un servidor para datos sensibles
- Proteger requestState con hmac y hashlib de la biblioteca estándar para que sobreviva a un cliente no confiable sin convertirse en una capacidad falseable
- Distinguir un requestState adulterado, expirado o mal ligado de uno funcional, y explicar por qué un servidor debe rechazar cada uno

## El problema

Una herramienta de despliegue está a punto de reemplazar la versión en marcha de un servicio. Antes de hacerlo, necesita que el usuario diga que sí. Ese único requisito solía ser caro de construir correctamente.

El patrón antiguo tenía al servidor manteniendo abierta la petición original, en un flujo, mientras enviaba una petición propia aparte, como `elicitation/create`, por esa misma conexión. El cliente respondía en una segunda petición, y el servidor tenía que emparejar esa respuesta con la primera que seguía esperando. Para un único proceso hablando con un único cliente, ese emparejamiento es trivial: el mismo proceso sostiene ambos extremos. El problema empieza en el momento en que el servidor es más de un proceso. Un balanceador de carga que enrutará la confirmación a una réplica distinta de la que sostiene la llamada original dejó al servidor necesitando una capa de almacenamiento compartido, o enrutamiento pegajoso que fija un cliente a una instancia, solo para reunirse las dos mitades de una conversación. Cualquiera de las dos soluciones es cara: un almacén compartido es una dependencia nueva con sus propios problemas de disponibilidad y limpieza, y el enrutamiento pegajoso rompe la distribución de carga uniforme de la que depende una flota de réplicas sin estado.

Ese costo recae con más fuerza sobre el caso común. La mayoría de herramientas son efímeras: nada de la lógica propia de la herramienta de despliegue necesita sobrevivir entre el momento en que pregunta "¿estás seguro?" y el momento en que escucha "sí". El núcleo sin estado de las lecciones anteriores ya estableció que un servidor no debe apoyarse en una conexión para recordar nada entre peticiones. Las peticiones iniciadas por el servidor rompieron esa promesa en el instante en que necesitaron una respuesta a mitad de llamada, porque el único lugar donde esa respuesta podía aterrizar, de forma segura y rápida, era de vuelta dentro del proceso que seguía bloqueándose por ella.

## El concepto

Multi Round-Trip Requests elimina la petición iniciada por el servidor por completo (SEP-2322). En vez de hacer una pregunta desde dentro de una llamada abierta, un servidor que necesita más información termina la llamada temprano con un tipo de resultado distinto, y el cliente inicia una petición completamente nueva e independiente una vez que tiene lo que el servidor pidió. El flujo tiene cuatro pasos: el cliente envía una petición; el servidor decide que necesita más y termina esa petición con `resultType: "input_required"`; el cliente reúne la información faltante; el cliente reintenta la petición original, ahora llevando las respuestas, como una petición con su propio id nuevo. Nada del paso cuatro depende de qué réplica del servidor respondió el paso uno, o el dos, o responderá el cuatro misma. Cualquier una puede, porque todo lo que necesitan viaja con la petición.

Un `InputRequiredResult` lleva dos campos opcionales, y toda respuesta de esta forma debe incluir al menos uno de ellos. `inputRequests` es un mapa de una clave de cadena elegida por el servidor a un objeto de petición que debe ser exactamente uno de `elicitation/create`, `sampling/createMessage` o `roots/list`. Un servidor nunca debe colocar un tipo de petición en ese mapa salvo que el cliente haya declarado la capacidad correspondiente en esta misma petición; si una herramienta siempre necesita confirmación y el llamador no ha declarado `elicitation`, la respuesta correcta es un error de protocolo, `-32021 MissingRequiredClientCapability`, nombrando lo que falta en `data.requiredCapabilities`, el mismo patrón que introdujo la lección de negociación de capacidades. Solo tres peticiones de cliente pueden recibir nunca un resultado `input_required`: `tools/call`, `prompts/get` y `resources/read`. Toda otra petición termina siempre como `complete`.

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "result": {
    "resultType": "input_required",
    "inputRequests": {
      "confirm": {
        "method": "elicitation/create",
        "params": {
          "mode": "form",
          "message": "Deploy checkout to production? This replaces the running release.",
          "requestedSchema": {
            "type": "object",
            "properties": {"confirmed": {"type": "boolean", "title": "Confirm deploy"}},
            "required": ["confirmed"]
          }
        }
      }
    },
    "requestState": "eyJwcmluY2lwYWwiOiJ1c2VyLWFsaWNlIn0.9f2c...redacted"
  }
}
```

`requestState` es el campo que permite a un servidor sin estado retomar esta conversación sin recordar nada. Es una cadena opaca, significativa solo para el servidor que la emitió. Un cliente no debe inspeccionarla, parsearla, ni cambiarle un solo byte; al reintentar el cliente o bien la ecoa exactamente, o bien la omite por completo si el servidor nunca envió una en primer lugar. Como esa cadena pasa a través de un cliente en el que el servidor no confía plenamente, la especificación la trata como controlada por un atacante en el momento en que influye en la autorización, el acceso a recursos o la lógica de negocio, y exige protección de integridad, un HMAC o un cifrado AEAD, que rechace cualquier cosa que falle la verificación. La buena práctica liga tres cosas dentro de la carga protegida y comprueba las tres en cada reintento: el principal autenticado, para que el token de confirmación de un usuario no pueda ser reproducido por otro; una expiración corta, para que un token obsoleto no reaparezca días después; y un digest de los parámetros salientes de la petición de origen, para que un token emitido para una llamada no pueda redirigirse a otra distinta con el mismo nombre de herramienta pero argumentos diferentes. Ninguna de esas tres comprobaciones garantiza por sí sola el uso único, así que un servidor para el que un token debe canjearse como máximo una vez todavía tiene que rastrearlo del lado del servidor.

El reintento mismo es una petición fresca con un id JSON-RPC fresco; nunca es el mismo id que la llamada que recibió `input_required`, porque las dos son peticiones independientes que ocurren en compartir el mismo `name` y `arguments`. Añade `params.inputResponses`, un mapa usando las mismas claves que el servidor emitió en `inputRequests`, con cada valor siendo el tipo de resultado correspondiente, un `ElicitResult`, un `CreateMessageResult` o un `ListRootsResult`.

```json
{
  "jsonrpc": "2.0",
  "id": 2,
  "method": "tools/call",
  "params": {
    "name": "deploy_release",
    "arguments": {"service": "checkout", "environment": "production"},
    "inputResponses": {"confirm": {"action": "accept", "content": {"confirmed": true}}},
    "requestState": "eyJwcmluY2lwYWwiOiJ1c2VyLWFsaWNlIn0.9f2c...redacted"
  }
}
```

Elicitation misma viene en dos modos. El modo form pide al cliente recolectar datos estructurados a través de un `requestedSchema` restringido a objetos planos de propiedades primitivas: cadenas, números, booleanos, y enums de selección simple o múltiple, nada anidado. El modo URL envía al usuario a una página que el cliente nunca renderiza ni inspecciona, para interacciones como un flujo OAuth de tercero o un formulario de pago; un servidor debe usar modo URL, nunca modo form, para contraseñas, API keys, tokens o datos de pago. Cada `ElicitResult` reporta una de tres acciones: `accept` (con `content` en modo form), `decline`, o `cancel`. Antes de 2026-07-28, una elicitation en modo URL también llevaba su propio `elicitationId` y un servidor podía enviar una notificación `notifications/elicitation/complete` cuando terminaba el paso fuera de banda, junto con un código de error, `-32042`, para señalizar que se requería una elicitation URL. Los tres fueron eliminados: el reintento ordinario portado por requestState que ya usa todo intercambio MRTR basta para dejar que el servidor conozca el resultado, así que la maquinaria extra ha desaparecido.

```figure
mcpa-14-mrtr
```

## Laboratorio interactivo

La figura dispone al cliente y al servidor como dos carriles y sigue un intento de despliegue a través de ambos viajes de ida y vuelta. La primera flecha es el `tools/call` ordinario; la respuesta termina esa petición con `input_required` en vez de bloquearse; una nota marca el hueco en el que el cliente está ausente reuniendo la respuesta del usuario; la segunda flecha es un `tools/call` nuevo e independiente llevando `inputResponses` y la cadena `requestState` exacta de la primera respuesta; la última flecha es el resultado `complete` ordinario. Nada cruza el hueco salvo lo que el cliente elige enviar de vuelta, y ninguna memoria del lado del servidor tiende un puente entre las dos peticiones.

## Laboratorio de práctica

Abre `code/main.py`. `DeployServer` expone una herramienta, `deploy_release`, que siempre pide confirmación antes de ejecutarse, usando elicitation en modo form y un `requestState` protegido por HMAC construido solo con `hmac` y `hashlib`. `mint_request_state` firma una carga que guarda el principal, una expiración medida en los ticks de reloj abstractos de la lección, y `digest_request`, un hash SHA-256 del nombre de la herramienta y los argumentos. `verify_request_state` recalcula la firma con `hmac.compare_digest`, luego comprueba el principal, la expiración y el digest a su vez, y finalmente comprueba que el nonce del token no haya sido ya gastado.

```bash
python3 code/main.py
```

Ejecútalo y busca seis resultados. Un cliente invitado que nunca declaró la capacidad `elicitation` es rechazado de inmediato con `-32021`, antes de que el servidor construya nunca una entrada `inputRequests` que no pudiera usar. Alice confirma un despliegue y el reintento completa con `structuredContent.deployed` true. Alice rechaza un despliegue distinto y el reintento aun así completa, `isError` false, porque un rechazo es un resultado normal, no un fallo; nada se despliega. Luego vienen cuatro ejemplos negativos deliberados, cada uno envuelto en la transcripción como una `violation` para que el verificador de mensajes del protocolo no confunda una demostración de entrada rota con un fallo de la lección: un reintento cuya firma de `requestState` fue volteada en un carácter, un reintento que llega después de la corta expiración del estado, un reintento de Mallory reproduciendo un estado que el servidor emitió para Alice, y un reintento que mantiene el estado válido propio de Alice pero cambia el entorno destino por debajo de él. Cada uno de esos cuatro vuelve como error de ejecución de herramienta, `isError: true`, con una razón en lenguaje llano, el mismo canal que usa un identificador expirado en otras partes de esta ruta. La especificación exige a un servidor rechazar el estado que falla la verificación pero no nombra el canal; este lab escoge un error de ejecución de herramienta para que el modelo pueda recuperarse, y un servidor podría igualmente responder con un resultado `input_required` fresco que vuelva a preguntar. Un modelo que lea esa respuesta puede llamar a la herramienta otra vez para una confirmación fresca; no puede arreglar una firma falseada, pero puede reintentar de forma limpia en vez de quedar atrapado en un fallo opaco.

## Artefacto entregado

`outputs/mrtr-implementation-checklist.md` es la versión de una página: lo que un servidor debe y no debe hacer cuando termina una llamada con `input_required`, cómo proteger `requestState`, lo que un cliente le debe a cambio, una tabla para elegir modo form contra modo URL, y las trampas que vale la pena releer antes del examen.

## Verifícalo

Ejecuta los tests desde el directorio de la lección:

```bash
python3 -m unittest discover code/tests
```

Comprueban los comportamientos que esta lección afirma: una llamada fresca devuelve `input_required` con `inputRequests` y `requestState`; un reintento con un id nuevo y una confirmación aceptada completa y registra el despliegue; el reintento ecoa `requestState` byte por byte; un rechazo completa sin desplegar nada; una firma adulterada, un estado expirado, un estado de otro principal, y un estado redirigido a argumentos distintos son cada uno rechazado como error de ejecución de herramienta; un estado canjeado no puede usarse una segunda vez; un cliente sin la capacidad `elicitation` nunca recibe una entrada `inputRequests` que no pudiera responder; y un argumento requerido faltante es un error de ejecución de herramienta en vez de un error de protocolo. El verificador de mensajes del protocolo del repositorio valida la misma transcripción contra las reglas de 2026-07-28 directamente:

```bash
python3 scripts/check_mcpa_wire.py certifications/mcpa/lessons/14-multi-round-trip-requests-and-elicitation
```

## Conexión con el proyecto final

El único intercambio de punta a punta del proyecto final incluye una elicitation MRTR para el consentimiento, protegida con el mismo tipo de `requestState` que esta lección construye: ligada a un principal, una expiración y un digest de la petición a la que pertenece, con un intento adulterado rechazado como parte del recorrido. Todo esto, el flujo de cuatro pasos, la regla del id nuevo, el eco exacto, y la separación entre un error de protocolo y un error de ejecución de herramienta, es lo que esa escena final asume que ya sabes de memoria.

## Términos clave

| Término | Significado |
|---------|-------------|
| MRTR | Multi Round-Trip Requests: el patrón que termina una llamada con input_required en vez de empujar una petición iniciada por el servidor |
| InputRequiredResult | Un resultado con resultType input_required, llevando inputRequests, requestState, o ambos |
| inputRequests | Un mapa de claves elegidas por el servidor a peticiones elicitation/create, sampling/createMessage o roots/list |
| inputResponses | El campo de reintento del cliente que lleva respuestas indexadas igual que inputRequests |
| requestState | Una cadena opaca, emitida por el servidor, que el cliente debe ecoar exactamente y nunca interpretar |
| Elicitation en modo form | Recolección estructurada de datos en banda validada contra un requestedSchema plano |
| Elicitation en modo URL | Interacción fuera de banda en una URL que el cliente nunca inspecciona, requerida para datos sensibles |
| Acción de ElicitResult | Una de accept, decline o cancel, todas resultados normales que un servidor debe manejar |
| Ligadura al principal | Ligar requestState al llamador autenticado para que no pueda ser reproducido por alguien más |
| Imposición de uso único | Una comprobación del lado del servidor de que el nonce de un requestState canjeado no pueda gastarse dos veces |

## Lecturas adicionales

- [Multi Round-Trip Requests](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr)
- [Elicitation](https://modelcontextprotocol.io/specification/2026-07-28/client/elicitation)
- [SEP-2322: Multi Round-Trip Requests](https://modelcontextprotocol.io/seps/2322-MRTR)
- [SEP-1036: URL Mode Elicitation for secure out-of-band interactions](https://modelcontextprotocol.io/seps/1036-url-mode-elicitation-for-secure-out-of-band-intera)
- `certifications/mcpa/research/mcp-2026-07-28-brief.md`, secciones 7 y 11
- `phases/13-tools-and-protocols/12-mcp-roots-and-elicitation`, que recorre elicitation desde el lado del autor del servidor