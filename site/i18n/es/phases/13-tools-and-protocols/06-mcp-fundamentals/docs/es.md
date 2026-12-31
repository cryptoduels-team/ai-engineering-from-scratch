# Fundamentos de MCP: peticiones sin estado y JSON-RPC

> El MCP moderno no tiene handshake ni sesión de protocolo. Cada petición debe llevar metadatos suficientes para ser comprendida, autorizada, enrutada y reintentada por sí misma.

**Tipo:** Aprendizaje
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 13, Lecciones 01 a 05
**Tiempo:** ~55 minutos

## Objetivos de aprendizaje

- Distinguir las primitivas del servidor de MCP de sus características del lado del cliente.
- Construir peticiones y respuestas JSON-RPC 2.0 válidas para MCP `2026-07-28`.
- Adjuntar la versión del protocolo, las capacidades del cliente y la identidad del cliente a cada petición.
- Usar `server/discover` y manejar `UnsupportedProtocolVersionError` sin handshake.
- Trazar una petición independiente desde la validación hasta un resultado completo.

## El problema

Un servidor MCP puede recibir dos peticiones consecutivas de clientes distintos, con capacidades distintas, en el mismo proceso o worker HTTP. Si el servidor recuerda lo que declaró la petición anterior, puede aplicar los permisos incorrectos o devolver una forma de mensaje en el cable incorrecta.

MCP `2026-07-28` elimina esa ambigüedad. El núcleo del protocolo es sin estado. Un servidor debe decidir cómo manejar la petición actual a partir de la petición actual, no del historial de conexión.

Esto cambia el modelo mental. La secuencia antigua era primero la conexión, segundo el handshake, tercero las operaciones. La secuencia moderna es más simple:

1. El cliente envía una petición autodescriptiva.
2. El servidor valida la versión y las capacidades de esa petición.
3. El servidor maneja el método.
4. El servidor devuelve un resultado tipado o un error JSON-RPC.

La siguiente petición repite el mismo proceso desde cero.

## El concepto

### Primitivas del servidor

Los servidores MCP exponen tres primitivas principales:

1. **Tools** son acciones controladas por el modelo, descubiertas con `tools/list` e invocadas con `tools/call`.
2. **Resources** son datos direccionables por URI, descubiertos con `resources/list` y recuperados con `resources/read`.
3. **Prompts** son plantillas reutilizables, descubiertas con `prompts/list` y renderizadas con `prompts/get`.

Roots, sampling y logging permanecen en el esquema `2026-07-28` por compatibilidad, pero están deprecados. Las nuevas implementaciones deben usar entradas explícitas de tool o resource para roots, APIs directas del proveedor del modelo para sampling, y stderr u OpenTelemetry para logging. Elicitation sigue disponible mediante Multi Round-Trip Requests, en las que un servidor devuelve una petición de entrada y el cliente reintenta la operación original. Un servidor moderno nunca inicia una petición JSON-RPC independiente.

### Envoltorios JSON-RPC

MCP usa JSON-RPC 2.0:

- Petición: `{jsonrpc, id, method, params}`
- Respuesta: `{jsonrpc, id, result}` o `{jsonrpc, id, error}`
- Notificación: `{jsonrpc, method, params}` sin `id`

El `id` de la petición correlaciona una respuesta. No crea una sesión de protocolo.

### Metadatos requeridos de la petición

Cada petición moderna lleva un objeto `_meta` dentro de `params`:

```json
{
  "jsonrpc": "2.0",
  "id": 7,
  "method": "tools/list",
  "params": {
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientCapabilities": {},
      "io.modelcontextprotocol/clientInfo": {
        "name": "course-client",
        "version": "1.0.0"
      }
    }
  }
}
```

La versión del protocolo y las capacidades del cliente son obligatorias. La identidad del cliente es recomendada. Son datos de visualización y depuración autorreportados, no una credencial de seguridad.

El servidor no debe inferir ninguno de estos valores únicamente a partir de una petición anterior, un proceso stdio, una conexión HTTP o una cabecera de transporte.

### Resultados completos e identidad del servidor

Cada resultado moderno exitoso incluye `resultType`. Un resultado final normal usa `"complete"`. Los servidores también deberían identificarse en los metadatos del resultado:

```json
{
  "jsonrpc": "2.0",
  "id": 7,
  "result": {
    "resultType": "complete",
    "tools": [],
    "ttlMs": 30000,
    "cacheScope": "public",
    "_meta": {
      "io.modelcontextprotocol/serverInfo": {
        "name": "notes-server",
        "version": "1.0.0"
      }
    }
  }
}
```

`tools/list`, `resources/list`, `prompts/list`, `resources/templates/list`, `resources/read` y `server/discover` son resultados cacheables. Incluyen `ttlMs` y `cacheScope`. Un valor predeterminado seguro es `ttlMs: 0` y `cacheScope: "private"`. Los elementos de las listas deben tener un orden determinista para que las respuestas equivalentes produzcan claves de caché estables y un contexto de modelo estable.

### Descubrimiento sin handshake

Todo servidor moderno debe implementar `server/discover`. El cliente puede llamarlo antes de otro método para obtener:

- `supportedVersions`
- las `capabilities` del servidor
- las `instructions` de uso opcionales
- la identidad del servidor en el `_meta` del resultado
- pistas de caché

El descubrimiento es útil, pero no es una condición previa. Un cliente puede enviar `tools/list` primero porque esa petición ya lleva su versión del protocolo y sus capacidades.

Si la versión solicitada no está soportada, el servidor devuelve el código JSON-RPC `-32022` con:

```json
{
  "requested": "2027-01-01",
  "supported": ["2026-07-28"]
}
```

El cliente selecciona una versión moderna soportada por ambas partes y reintenta con un nuevo id de petición JSON-RPC.

### Ciclo de vida de una petición

Traza una petición moderna en este orden:

1. Analizar un envoltorio JSON-RPC.
2. Confirmar que `jsonrpc` es `"2.0"`, que existe un `id`, que `method` es una cadena y que `params` es un objeto.
3. Exigir la cadena de versión y el objeto de capacidades en `params._meta`; los metadatos con formato incorrecto o ausentes son `-32602`.
4. En un límite HTTP, comparar las cabeceras de versión, método y nombres aplicables con el cuerpo. Una discrepancia es `-32020` incluso cuando uno de los dos valores de versión no está soportado.
5. Después de establecer la igualdad, rechazar una versión coincidente pero no soportada con `-32022`.
6. Comprobar las capacidades requeridas, luego enrutar por `method` y validar los argumentos específicos del método.
7. Autenticar y autorizar la operación concreta antes de que se ejecute su handler.
8. Devolver un resultado completo con la identidad del servidor.
9. Descartar los metadatos de protocolo con ámbito de petición.

Ese orden evita que dos componentes interpreten llamadas distintas. Un gateway no debe autorizar `Mcp-Name: notes.read` mientras el origen ejecuta `params.name: notes.delete`. También mantiene la entrada con formato incorrecto, la confusión de cabeceras, la negociación de versión, el fallo de capacidades, la autorización y el fallo del handler como evidencias distintas.

Cerrar stdin o una respuesta HTTP termina la actividad de transporte. No termina una sesión de protocolo porque el MCP moderno no tiene ninguna sesión de protocolo.

### Compatibilidad legacy explícita

Las versiones hasta `2025-11-25` usan `initialize`, `notifications/initialized`, capacidades con ámbito de conexión y, en las versiones anteriores de Streamable HTTP, sesiones de protocolo opcionales. Ese comportamiento sigue siendo relevante cuando un cliente de doble era habla con un servidor antiguo.

Mantén las eras separadas. Una petición moderna se identifica por los metadatos obligatorios por petición. Una conexión legacy se selecciona únicamente mediante la ruta de fallback documentada. No envíes `initialize` como valor predeterminado para un servidor `2026-07-28`.

“Sin estado”, por tanto, tiene un significado específico de cada era. En `2026-07-28`, es un invariante del protocolo: cada petición ordinaria es interpretable de forma independiente y no existe ninguna sesión de MCP. En las versiones hasta `2025-11-25`, la inicialización y las capacidades negociadas pertenecen a una conexión, de modo que un adaptador de compatibilidad puede retener ese estado de conexión legacy. Una implementación de doble era no es una única máquina de estados permisiva. Es un núcleo moderno sin estado junto a un adaptador legacy aislado, con una decisión de selección explícita antes de que se ejecute cualquiera de los dos parsers.

Ninguno de los dos significados prohíbe el estado de aplicación duradero. Un flujo de trabajo, una tarea o un borrador pueden vivir detrás de un handle opaco en un almacén compartido. El cliente envía ese handle como entrada ordinaria, y cada réplica autentica y autoriza su uso. El contexto de protocolo no debe filtrarse en ese almacén como sustituto de la sesión eliminada.

```figure
mcp-tool-call
```

## Úsalo

`code/main.py` construye, valida, traza y despacha mensajes MCP modernos sin framework. Ejecuta:

```bash
python3 code/main.py
npx tsx code/main.ts
python3 -m unittest discover code/tests -v
```

Observa tres invariantes en la salida:

- Cada petición repite sus campos `_meta`.
- Cada resultado exitoso es `resultType: "complete"` e incluye la identidad del servidor.
- El resultado de lista está ordenado de forma determinista e incluye pistas de caché explícitas.

## Entrega

Esta lección entrega `outputs/skill-mcp-handshake-tracer.md`. El nombre de archivo histórico se mantiene estable, pero el artefacto es ahora un trazador de peticiones sin estado. Audita cada mensaje de forma independiente y etiqueta el tráfico de handshake legacy solo cuando está genuinamente presente.

## Ejercicios

1. Cambia la versión del protocolo de una petición a `2027-01-01`. Confirma que el código de error es `-32022` y que los datos anuncian la versión soportada.
2. Elimina `io.modelcontextprotocol/clientCapabilities` de la segunda petición. Confirma que el servidor no reutiliza las capacidades de la primera petición.
3. Invierte el registro de tools en memoria. Confirma que `tools/list` sigue devolviendo el mismo orden determinista.
4. Cambia `cacheScope` de `public` a `private`. Explica qué contextos de autorización pueden reutilizar la respuesta en cada caso.
5. Añade una prueba opcional de omisión de `clientInfo`. La petición debería seguir siendo válida porque la identidad del cliente es recomendada, no obligatoria.

## Términos clave

| Término | Significado |
|------|---------|
| Protocolo sin estado | Cada petición aporta los metadatos necesarios para interpretarla |
| Metadatos de la petición | Versión, capacidades del cliente e identidad de cliente recomendada en `params._meta` |
| `server/discover` | Método obligatorio del servidor para versiones, capacidades, instrucciones e identidad |
| `resultType` | Discriminador en cada resultado moderno exitoso |
| Resultado cacheable | Resultado que incluye las pistas obligatorias `ttlMs` y `cacheScope` |
| Era del protocolo | Metadatos modernos por petición o inicialización legacy con ámbito de conexión |
| Vida útil del transporte | Vida útil del proceso, la conexión o el flujo de respuesta, no estado de sesión de protocolo |
| `-32022` | Error de versión de protocolo no soportada, con la versión solicitada y las versiones soportadas |

## Lecturas adicionales

- [Arquitectura de MCP](https://modelcontextprotocol.io/specification/2026-07-28/architecture)
- [Protocolo base de MCP](https://modelcontextprotocol.io/specification/2026-07-28/basic)
- [Descubrimiento de servidores MCP](https://modelcontextprotocol.io/specification/2026-07-28/server/discover)
- [Registro de cambios de MCP 2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28/changelog)