# Construcción de un cliente MCP: descubrimiento, enrutamiento y fallback de doble era

> Un cliente MCP moderno repite su contrato en cada solicitud. Su decisión de compatibilidad más difícil es saber cuándo un servidor antiguo es realmente antiguo y cuándo un servidor moderno está informando un error corregible.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 13, Lección 07
**Tiempo:** ~85 minutos

## Objetivos de aprendizaje

- Construir cada solicitud MCP `2026-07-28` con metadatos vigentes.
- Sondear servidores stdio con `server/discover` y seleccionar una versión mutuamente admitida.
- Autorizar un sondeo legacy limitado solo para pares explícitamente incluidos en la lista de permitidos.
- Aceptar una era legacy solo después de validar un resultado `initialize` positivo para una revisión admitida.
- Combinar listas deterministas de herramientas sin sobrescribir colisiones en silencio.
- Enrutar llamadas al par que posee cada herramienta sin inventar sesiones de protocolo.

## El problema

Un host de agente suele comunicarse con más de un servidor MCP. Debe descubrir cada servidor, combinar catálogos de herramientas, resolver nombres duplicados, enrutar llamadas y recuperarse de fallos de transporte.

La revisión `2026-07-28` hace que el estado estable sea más simple porque cada solicitud es autosuficiente. La compatibilidad hace que el arranque sea más sutil. Un cliente puede encontrarse con:

- un servidor moderno que admite la versión preferida;
- un servidor moderno que devuelve un error de versión o de encabezado reconocido;
- un servidor legacy que nunca ha oído hablar de `server/discover`;
- un servidor legacy que permanece en silencio hasta recibir `initialize`.

Tratar cada error de sondeo como legacy es peligroso. Una solicitud moderna malformada, un servidor sobrecargado, un proceso muerto y un servidor antiguo pueden producir el mismo timeout o cierre de conexión. Esas señales son ambiguas. El cliente debe combinar la intención explícita del operador con evidencia positiva del protocolo antes de elegir la era legacy.

## El concepto

### Un par, no una sesión de protocolo

Mantener un registro de par de transporte para cada proceso de servidor o endpoint:

- manejador de transporte o función de envío;
- era y versión de protocolo seleccionadas;
- últimas capacidades de servidor descubiertas;
- última lista determinista de herramientas;
- ids de solicitud pendientes para correlación;
- salud del transporte.

Esto es registro interno del cliente. No es estado de sesión de protocolo. En MCP moderno, el servidor sigue recibiendo la versión y las capacidades vigentes en cada solicitud.

### Construir cada solicitud moderna desde cero

```python
def modern_request(request_id, method, params, version, capabilities):
    return {
        "jsonrpc": "2.0",
        "id": request_id,
        "method": method,
        "params": {
            **params,
            "_meta": {
                "io.modelcontextprotocol/protocolVersion": version,
                "io.modelcontextprotocol/clientCapabilities": capabilities,
                "io.modelcontextprotocol/clientInfo": CLIENT_INFO,
            },
        },
    }
```

No adjuntar los metadatos una sola vez a un objeto de conexión y asumir que llegaron al cable. Estampar e inspeccionar la solicitud final serializada.

### Descubrimiento moderno

`server/discover` devuelve las versiones admitidas, las capacidades del servidor, las instrucciones, las pistas de caché y la identidad de servidor recomendada. Un cliente elige la versión moderna más alta mutuamente admitida.

El descubrimiento es opcional para un cliente exclusivamente moderno, pero se recomienda en stdio. Algunos servidores legacy aceptan una operación antes de la inicialización, por lo que enviar `tools/list` primero puede producir un éxito ambiguo. `server/discover` crea un límite de era limpio.

### El sondeo de compatibilidad stdio

Un cliente stdio de doble era envía `server/discover` con sus metadatos modernos preferidos antes de cualquier otra solicitud. Hay tres clases de resultado:

1. **DiscoverResult.** El servidor es moderno. Seleccionar una versión mutuamente admitida y continuar con metadatos por solicitud.
2. **Error moderno reconocido.** El servidor es moderno. Para `-32022`, elegir entre `data.supported` y reintentar con un id de solicitud nuevo. Para errores de encabezado o de capacidad, corregir la solicitud. No enviar `initialize`.
3. **Señal ambigua.** Un error JSON-RPC no reconocido, un timeout, un cierre de conexión o una respuesta vacía no identifica una era. Fallar en modo cerrado a menos que ese par exacto esté configurado para compatibilidad legacy.

Los errores de protocolo modernos reconocidos incluyen:

- `-32020` HeaderMismatch
- `-32021` MissingRequiredClientCapability
- `-32022` UnsupportedProtocolVersion

Los errores modernos reconocidos permanecen modernos incluso cuando el par está en la lista de permitidos legacy. Una vez que un servidor demuestra que entiende el vocabulario de errores moderno, enviar `initialize` sería una degradación.

No tratar `-32601` como evidencia legacy positiva. Solo hace que un par explícitamente incluido en la lista de permitidos sea elegible para un sondeo legacy. La misma regla se aplica a un timeout, un cierre de conexión o una respuesta vacía.

### La lista de permitidos es intención del operador, no evidencia

La compatibilidad legacy debe ser una propiedad explícita de la configuración de un par fijado:

```python
client.add_server("archive", archive_transport, allow_legacy=True)
```

Vincular esa elección al comando o endpoint configurado. No usar un comodín que permita a un servidor arbitrario adoptar por sí mismo una semántica más débil. Un par sin `allow_legacy=True` falla tras un resultado de descubrimiento ambiguo y nunca recibe `initialize`.

La lista de permitidos otorga permiso para sondear. No selecciona la era. El cliente envía un `initialize` bajo un plazo impuesto por el transporte y luego exige todos los elementos siguientes:

- una respuesta JSON-RPC `2.0` con el id de solicitud coincidente;
- exactamente un `result` y ningún `error`;
- una `protocolVersion` dentro del conjunto de revisiones legacy configurado del cliente;
- un campo `capabilities` con valor de objeto;
- un objeto `serverInfo` con campos `name` y `version` de cadena no vacía.

Un timeout, un cierre de conexión, una respuesta de error, un resultado malformado, un id no coincidente o una revisión no admitida produce un fallo en modo cerrado. Solo un resultado positivo estructuralmente válido selecciona la era legacy. El código pasa `legacy_probe_timeout_ms` al adaptador de transporte; un adaptador real de stdio o HTTP debe imponer ese plazo en lugar de solo registrarlo.

Almacenar en caché la era seleccionada para el par de transporte. No sondear de nuevo antes de cada llamada.

### Legacy es una rama de compatibilidad

Una vez que el sondeo limitado devuelve evidencia legacy positiva válida, el cliente usa la versión legacy seleccionada exactamente como la define esa revisión:

1. Verificar el sobre de la respuesta y el id de correlación.
2. Verificar que la revisión negociada esté dentro del conjunto legacy configurado.
3. Registrar las capacidades validadas y la identidad del servidor.
4. Enviar `notifications/initialized` solo después de que todas las comprobaciones pasen.
5. Usar las formas de solicitud legacy durante la vida útil de ese transporte.

Esta rama existe para la interoperabilidad con pares conocidos. No es el diseño predeterminado para servidores nuevos ni para solicitudes nuevas. Si el transporte se reinicia o su endpoint cambia, descartar la caché de era del par y negociar de nuevo.

### Descubrimiento y almacenamiento en caché de herramientas

Para cada par activo, llamar a `tools/list`. Un resultado moderno incluye `resultType`, `ttlMs` y `cacheScope`. Respetar la pista de frescura dentro del contexto de autorización correcto. Volver a obtener tras la expiración o tras un evento de cambio de lista suscrito.

Los clientes deben tratar la falta de `resultType` de un servidor legacy como `"complete"`. No exigir campos de caché modernos en una respuesta de una era negociada anterior.

El servidor debería devolver un orden determinista. El cliente también debería ordenar antes de combinar, de modo que el orden del registro local no dependa del momento de arranque del proceso.

### Fusión de espacios de nombres segura ante colisiones

Dos servidores pueden exponer ambos `search`. Elegir una política declarada:

1. **Prefijo en caso de colisión.** Mantener el primer nombre canónico y exponer las colisiones posteriores como `<server>/<tool>`.
2. **Rechazo en caso de colisión.** No cargar el duplicado y mostrar un error de configuración claro.
3. **Sobrescritura silenciosa.** Nunca usar esta. Oculta qué servidor recibe una acción seleccionada por el modelo.

Almacenar tanto los nombres canónicos como los locales. El modelo ve el nombre canónico. El `tools/call` saliente usa el nombre local que el servidor propietario declaró.

### Enrutamiento de una llamada

El enrutamiento es una búsqueda pura:

```text
canonical tool name
  -> peer name + local tool name
  -> new JSON-RPC request id
  -> modern request metadata or explicit legacy shape
  -> matching response id
```

No enviar una llamada cuando su transporte propietario no está disponible. Reconectar o reiniciar el transporte y luego volver a ejecutar el descubrimiento y `tools/list`. Las solicitudes modernas en curso perdidas en un transporte roto pueden reintentarse con un id JSON-RPC nuevo cuando la política de seguridad de la operación lo permite.

### Notificaciones y suscripciones

Los cambios modernos de listas y recursos llegan solo por un flujo `subscriptions/listen` abierto por el cliente. El cliente envía el filtro de notificaciones, espera `notifications/subscriptions/acknowledged` y correlaciona los eventos con el id de la solicitud de escucha en los metadatos de la notificación.

Al desconectarse, abrir una nueva solicitud de escucha y volver a obtener las listas o los recursos relevantes. Los flujos modernos no se reanudan con `Last-Event-ID`.

### Sin solicitudes iniciadas por el servidor

Los servidores modernos no llaman al cliente con solicitudes JSON-RPC independientes para sampling, elicitation o roots. Devuelven `input_required` y el cliente reintenta la solicitud original después de cumplir las solicitudes de entrada incrustadas.

No bloquear el lector de respuestas del par mientras se cumplen las entradas. Preservar la correlación y crear un id JSON-RPC nuevo para el reintento.

```figure
tp-client-merge
```

## Úsalo

`code/main.py` usa funciones de par en proceso, de modo que las decisiones de protocolo permanezcan visibles. Se conecta a dos pares modernos y a un par legacy incluido intencionalmente en la lista de permitidos, y luego combina y enruta sus herramientas. El callable de transporte recibe un presupuesto de timeout para que la rama de compatibilidad no pueda ocultar un sondeo sin límite.

```bash
cd code
python3 main.py
npx tsx main.ts
python3 -m unittest discover tests -v
```

Las pruebas demuestran límites que las demos normales pasan por alto:

- las solicitudes modernas repiten los metadatos;
- `-32022` reintenta el descubrimiento moderno sin inicialización;
- los errores modernos reconocidos nunca provocan una degradación, incluso para un par en la lista de permitidos;
- los timeouts, los cierres de conexión, las respuestas vacías y los errores no reconocidos no activan `initialize` sin una lista de permitidos;
- un par en la lista de permitidos se vuelve legacy solo después de un resultado `initialize` válido y admitido;
- los resultados legacy malformados y no admitidos dejan al par no disponible;
- una era seleccionada con éxito se almacena en caché durante la vida útil del transporte.

## Publícalo

Esta lección entrega `outputs/skill-mcp-client-harness.md`. Proporciona el andamiaje para el estampado de solicitudes modernas, la negociación de la era en stdio, la fusión determinista de espacios de nombres, el enrutamiento y una rama de compatibilidad legacy que falla en modo cerrado.

## Ejercicios

1. Hacer que un servidor falso devuelva `-32022` sin ninguna versión mutuamente admitida. Confirmar que el cliente falla en lugar de enviar `initialize`.
2. Añadir a la lista de permitidos un servidor legacy falso, hacer que su sondeo limitado `initialize` agote el tiempo de espera y demostrar que el par permanece `unknown` y no disponible.
3. Añadir listas de herramientas `cacheScope: "private"` para dos contextos de autorización. Confirmar que el cliente nunca comparte el resultado en caché de un contexto con el otro.
4. Cambiar la política de colisión a rechazo y hacer que el arranque falle con los nombres de ambos pares en el error.
5. Añadir un simulador finito de `subscriptions/listen`. En caso de pérdida del flujo, volver a escuchar con un id de solicitud nuevo y volver a obtener las herramientas.

## Términos clave

| Término | Significado |
|------|---------|
| Par | Registro del lado del cliente de un transporte de servidor y de sus datos descubiertos |
| Era de protocolo | Metadatos modernos por solicitud o semántica de inicialización legacy |
| Sondeo de descubrimiento | `server/discover` inicial usado para identificar la era stdio |
| Error moderno reconocido | Error que demuestra comportamiento moderno y prohíbe el fallback legacy |
| Lista de permitidos legacy | Configuración del operador que permite un sondeo de compatibilidad limitado para un par fijado |
| Evidencia legacy positiva | Resultado `initialize` válido y correlacionado para una revisión legacy explícitamente admitida |
| Espacio de nombres combinado | Nombres canónicos de herramientas a través de todos los pares activos |
| Política de colisiones | Regla de prefijo o de rechazo para nombres de herramientas duplicados |
| Caché de era | Comportamiento moderno o legacy seleccionado, almacenado para un par de transporte |
| Recuperación del transporte | Reiniciar o reconectar, redescubrir, volver a listar y reintentar de forma segura con un id nuevo |

## Lecturas adicionales

- [Especificación MCP 2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28/)
- [Descubrimiento de servidores MCP](https://modelcontextprotocol.io/specification/2026-07-28/server/discover)
- [Transporte stdio de MCP](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/stdio)
- [Versionado de MCP](https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning)
- [Herramientas de MCP](https://modelcontextprotocol.io/specification/2026-07-28/server/tools)