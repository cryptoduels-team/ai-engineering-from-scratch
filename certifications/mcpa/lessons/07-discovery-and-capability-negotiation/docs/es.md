# Descubrir un servidor y negociar lo que puede hacer

> Un servidor se describe a sí mismo una vez vía `server/discover`, pero cada petición todavía declara sus propias capacidades: nada de lo que el servidor necesita se asume solo porque un cliente preguntara qué estaba disponible.

**Tipo:** Referencia
**Idiomas:** Python
**Prerequisitos:** Lección 06
**Tiempo:** ~45 minutos

## Objetivos de aprendizaje

- Leer una petición `server/discover` y su `DiscoverResult`: `supportedVersions`, `capabilities`, `instructions`, `serverInfo`, `ttlMs`, `cacheScope`
- Explicar por qué implementar `server/discover` es obligatorio para un servidor mientras llamarlo sigue siendo opcional para un cliente
- Leer las formas de `ServerCapabilities` y `ClientCapabilities` y decir qué promete cada flag
- Explicar por qué un servidor no debe apoyarse en una capacidad que el cliente no declaró en esa petición específica, y qué lleva `MissingRequiredClientCapabilityError` (`-32021`)
- Recorrer un reintento de negociación de versión desde `UnsupportedProtocolVersionError` (`-32022`) hasta que un cliente elige una versión mutuamente soportada

## El problema

La lección 06 dio a un host un cliente por servidor y un reparto claro de responsabilidades, pero dejó una pregunta abierta: la primera vez que un cliente habla con un servidor que nunca ha visto, ¿cómo aprende qué es ese servidor y qué puede hacer, sin una conversación de configuración a la que preguntar? El núcleo sin estado de la lección 04 ya descartó un intercambio inicial `initialize` y una sesión que recuerde la respuesta. Cada petición todavía tiene que ser auto-descriptiva.

Eso corta en ambas direcciones. Un cliente necesita una manera rápida de aprender la identidad de un servidor, sus versiones de protocolo soportadas, y la forma de lo que ofrece, idealmente en un solo viaje de ida y vuelta en vez de sondear por separado `tools/list`, `resources/list` y `prompts/list` solo para armar una imagen. Y un servidor, precisamente porque no puede apoyarse en estado de conexión, no puede suponer que porque un cliente preguntara hace cinco peticiones cómo se ve el soporte de elicitation o sampling, ese mismo cliente siga dispuesto y capaz de manejar una petición de elicitation en esta llamada. Los dos problemas, aprender lo que ofrece un servidor y probar lo que un cliente puede aceptar actualmente, suenan similares pero corren en direcciones opuestas, y 2026-07-28 los resuelve con dos mecanismos distintos que es fácil confundir si solo hojeas los nombres de los campos.

## El concepto

`server/discover` es el primer mecanismo. Un servidor **MUST** implementarlo; un cliente **MAY** llamarlo, o saltar directo a la petición que realmente quiere y manejar un desajuste de versión si vuelve uno. La petición no lleva nada más allá del `_meta` estándar:

```json
{
  "jsonrpc": "2.0",
  "id": "discover-1",
  "method": "server/discover",
  "params": {
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientCapabilities": {}
    }
  }
}
```

El resultado, un `DiscoverResult`, es un `CacheableResult`, así que siempre lleva `ttlMs` y `cacheScope` junto a sus propios campos: `supportedVersions` (la lista de la que el cliente debería elegir para peticiones posteriores), `capabilities` (un objeto `ServerCapabilities`), y una cadena `instructions` opcional, guía en lenguaje natural para el modelo, no un duplicado de las descripciones de herramientas. La identidad del servidor mismo viaja en `result._meta["io.modelcontextprotocol/serverInfo"]`, un nombre y versión que el servidor reporta sobre sí mismo. Ese campo es una cortesía, no una credencial: úsalo para mostrarlo, registrarlo y depurarlo, y nunca dejes que impulse una decisión de autorización o confianza, porque nada en el protocolo lo verifica.

`ServerCapabilities` lista lo que un servidor ofrece como un conjunto de flags: `tools {listChanged}`, `resources {listChanged, subscribe}`, `prompts {listChanged}`, `completions {}`, `logging {}` (deprecated, aún presente, cubierto a fondo cuando llegues a la lección 15), y `extensions {}` (un mapa de identificadores de extensión a objetos de configuración, el tema de la lección 30). Un objeto vacío para una capacidad como `completions` significa "soportada, sin ajustes extra que reportar". Una clave ausente significa que el servidor no ofrece esa primitiva en absoluto. `ClientCapabilities` es la imagen espejo, describiendo lo que un cliente puede aceptar: `elicitation {form, url}` para los dos modos cubiertos en la lección 14, `sampling` y `roots` (ambos deprecados, rutas de migración en la lección 15), y `extensions {}`. Dos formas, mismas reglas de nomenclatura, dirección de viaje opuesta.

Esta es la parte que desconcierta a un lector que solo hojeó los nombres de los campos: `DiscoverResult.capabilities` es lo que el *servidor* puede hacer, reportado una vez, cacheable, y seguro de reutilizar hasta que la pista `ttlMs` se vuelva obsoleta. No dice nada sobre lo que un *cliente* puede aceptar actualmente. Eso es un hecho aparte, por petición, llevado en `_meta["io.modelcontextprotocol/clientCapabilities"]` en cada petición individual, sea discover o no. Un servidor que necesita usar una capacidad del cliente, por ejemplo pedir una pregunta de elicitation en modo form en medio del manejo de una llamada de herramienta, debe comprobar las `clientCapabilities` de *esa petición específica*, nunca un valor que recuerde de una llamada de descubrimiento anterior o de un `tools/call` anterior. Esto es la ausencia de estado de la lección 04 aplicado directamente a las capacidades: ninguna inferencia de peticiones anteriores, jamás, ni siquiera en la misma conexión.

Cuando un servidor necesita una capacidad que la petición actual no declaró, devuelve `MissingRequiredClientCapabilityError`:

```json
{
  "jsonrpc": "2.0",
  "id": 7,
  "error": {
    "code": -32021,
    "message": "notify_oncall requires a capability this request did not declare",
    "data": {
      "requiredCapabilities": {
        "elicitation": {}
      }
    }
  }
}
```

`data.requiredCapabilities` tiene forma exactamente igual a `ClientCapabilities`, nombrando las categorías que faltaban para que el cliente pueda reintentar declarándolas, no adivinar. En HTTP el código de estado para este error es `400 Bad Request`.

La selección de versión es la otra mitad de la negociación, y no está atada al descubrimiento en absoluto: cualquier petición puede dispararla. Si una petición nombra una versión de protocolo que el servidor no implementa, el servidor debe rechazarla con `UnsupportedProtocolVersionError`:

```json
{
  "jsonrpc": "2.0",
  "id": 8,
  "error": {
    "code": -32022,
    "message": "Unsupported protocol version",
    "data": {
      "supported": ["2026-07-28"],
      "requested": "2025-11-25"
    }
  }
}
```

El cliente debería elegir una versión de `data.supported` y reintentar la misma petición con un id nuevo. Nota lo que esto no es: pedir una cadena de revisión antigua y real a través de la forma `_meta` moderna no es lo mismo que ser un cliente antiguo. Un cliente antiguo envía una petición `initialize` en vez de metadatos por petición; eso es una era, definida por la forma del mensaje, no un número de versión. Un servidor solo-moderno que reciba una petición `initialize` real de un cliente antiguo debería todavía nombrar sus versiones soportadas en cualquier error que envíe de vuelta, el único diagnóstico que un cliente antiguo puede mostrarle a su usuario, la misma disciplina que espera el modelo de eras de la lección 05 en todas partes.

```figure
mcpa-07-discover
```

## Laboratorio interactivo

La figura separa visualmente los dos mecanismos. El carril superior muestra `server/discover`: opcional para el cliente, un solo viaje de ida y vuelta que devuelve versiones soportadas, capacidades, instrucciones y pistas de caché juntas. El carril inferior muestra lo que pasa en cada `tools/call`, haya o no corrido descubrimiento: las `clientCapabilities` propias de la petición se comprueban frescas. No declares nada y la herramienta que necesita elicitation vuelve `-32021`, nombrando exactamente lo que faltó. Decláralo, en esa petición, y la misma llamada completa. Nada de la primera llamada discover exitosa se arrastra al segundo carril.

## Laboratorio de práctica

Abre `code/main.py`. `DeployServer` implementa `server/discover` y una herramienta con puerta, `notify_oncall`, cuya definición dice que requiere la capacidad `elicitation` antes de ejecutarse, más una herramienta sin puerta, `list_incidents`, que no necesita nada extra.

```bash
python3 code/main.py
```

Lee los intercambios impresos en orden. El primer par es un `server/discover` plano, devolviendo `supportedVersions`, `capabilities`, `instructions` y pistas de caché. El segundo par llama a `notify_oncall` con `clientCapabilities: {}` y recibe `-32021` con `data.requiredCapabilities` nombrando `elicitation`. El tercer par repite la misma llamada, esta vez con `elicitation` declarado en el `_meta` de esa petición, y completa con normalidad. El cuarto par llama un nombre de herramienta que el servidor no tiene, `close_all_incidents`, que es un error de protocolo, `-32602`, no un problema de capacidad. Los dos últimos pares muestran negociación de versión: un `server/discover` pidiendo `2025-11-25` vuelve `-32022` nombrando `["2026-07-28"]` como `data.supported`, y la siguiente llamada del cliente elige esa versión y triunfa, con un id de petición nuevo. Prueba a declarar `elicitation` una vez y luego a soltarlo en una llamada posterior; el servidor se niega otra vez, porque nunca recordó la declaración anterior.

## Artefacto entregado

`outputs/capability-negotiation-cheatsheet.md` recoge la tabla de campos del `DiscoverResult`, las formas de `ServerCapabilities` y `ClientCapabilities` lado a lado, las formas de data de `-32021` y `-32022`, y una lista de comprobación breve de reintento, todo citando el informe.

## Verifícalo

Ejecuta los tests desde el directorio de la lección:

```bash
python3 -m unittest discover code/tests
```

Comprueban que `server/discover` devuelve `supportedVersions`, un objeto `capabilities` completo, `instructions` y pistas de caché; que una llamada a la que le falta una capacidad requerida vuelve `-32021` nombrándola; que declarar la capacidad en la petición de reintento deja que la llamada complete; que una herramienta que no necesita nada extra nunca tiene que declarar nada; que una herramienta desconocida es `-32602` mientras que un método desconocido es `-32601`; que un desajuste de versión nombra tanto `supported` como `requested`; que el reintento del cliente usa un id nuevo; y que una petición a la que le falta `_meta` por completo es rechazada. El verificador de mensajes del protocolo del repositorio valida la misma transcripción contra las reglas de 2026-07-28 directamente:

```bash
python3 scripts/check_mcpa_wire.py certifications/mcpa/lessons/07-discovery-and-capability-negotiation
```

## Conexión con el proyecto final

La jugada de apertura del proyecto final es una llamada `server/discover` que devuelve pistas de caché que el resto del intercambio respeta, seguida de una llamada de herramienta que solo triunfa porque el cliente declaró la capacidad correcta en esa petición específica, y luego un intercambio de elicitation MRTR condicionado precisamente a esa declaración. Cada paso descansa sobre la separación que traza esta lección: el descubrimiento describe al servidor, una vez, con caché; la declaración de capacidad describe al cliente, en cada petición, fresca.

## Términos clave

| Término | Significado |
|---------|-------------|
| `server/discover` | La petición que un servidor debe implementar para anunciar sus versiones, capacidades e identidad |
| `DiscoverResult` | El resultado cacheable del descubrimiento: `supportedVersions`, `capabilities`, `instructions` opcional, `ttlMs`, `cacheScope` |
| `ServerCapabilities` | Lo que un servidor ofrece: tools, resources, prompts, completions, logging, extensions |
| `ClientCapabilities` | Lo que un cliente puede aceptar en una petición: elicitation, sampling, roots, extensions |
| `serverInfo` | El nombre y versión auto-declarados del servidor, para mostrarlo y registrarlo, nunca para decisiones de seguridad |
| `MissingRequiredClientCapabilityError` | `-32021`, devuelto cuando una petición necesita una capacidad que su propio `clientCapabilities` no declaró |
| `UnsupportedProtocolVersionError` | `-32022`, devuelto con `data.supported` y `data.requested` cuando una petición nombra una versión que el servidor no implementa |
| Negociación por petición | La regla de que los hechos de capacidad y versión se leen solo de la petición actual, nunca se infieren de una anterior |

## Lecturas adicionales

- [Descubrimiento: server/discover](https://modelcontextprotocol.io/specification/2026-07-28/server/discover)
- [Versioning and Compatibility](https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning)
- [Visión general del protocolo base y las reglas de _meta](https://modelcontextprotocol.io/specification/2026-07-28/basic/index)
- [Referencia del schema: DiscoverResult, ClientCapabilities, ServerCapabilities](https://modelcontextprotocol.io/specification/2026-07-28/schema#discoverresult)
- `certifications/mcpa/research/mcp-2026-07-28-brief.md`, sección 6