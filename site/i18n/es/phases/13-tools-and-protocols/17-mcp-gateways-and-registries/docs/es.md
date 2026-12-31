# Pasarelas MCP sin estado y admisión de Registry

> Una pasarela debe hacer explícita cada ruta. El protocolo 2026-07-28 le da fronteras de método, nombre, versión, capacidad, identidad, caché y traza sin una sesión de transporte.

**Tipo:** Aprendizaje
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 13 · 15 (seguridad), Fase 13 · 16 (autorización)
**Tiempo:** ~75 minutos

## Objetivos de aprendizaje

- Agregar varios servidores MCP detrás de un único endpoint 2026-07-28 sin afinidad de sesión.
- Validar los metadatos por solicitud y las cabeceras de enrutamiento antes de aplicar política o reenviar.
- Fusionar herramientas con espacios de nombres estables, orden determinista, anclajes de descriptor, RBAC y caché privada.
- Tratar los registros del Registry como evidencia de descubrimiento que aún requiere una política de admisión.
- Enrutar correctamente el SSE con ámbito de solicitud, `subscriptions/listen`, los reintentos MRTR y las llamadas de la extensión Tasks.
- Aislar el soporte heredado de handshake y sesiones de la ruta moderna.

## El problema

Conectar un cliente directamente a un servidor es sencillo. Un despliegue mayor necesita una respuesta consistente a preguntas más difíciles:

- ¿Qué servidores están permitidos?
- ¿Qué principal puede ver y llamar a cada herramienta?
- ¿Qué sucede cuando dos backends exponen el mismo nombre?
- ¿Cómo se revisan los cambios de descriptor?
- ¿Dónde se aplican los límites de tasa y los eventos de auditoría?
- ¿Puede cualquier instancia manejar la siguiente solicitud?

Una pasarela se sitúa entre los clientes y los servidores MCP de backend. Presenta un único endpoint MCP, aplica políticas transversales y reenvía las solicitudes aprobadas.

Los diseños de pasarela antiguos a menudo multiplexaban una sesión de cliente en varias sesiones de backend y reescribían `Mcp-Session-Id`. Ese es un diseño de compatibilidad heredado. El núcleo 2026-07-28 no tiene sesiones de protocolo.

## El concepto

### La ruta moderna de la pasarela

Para cada solicitud:

1. Autenticar al principal a partir de la autorización de transporte.
2. Validar `MCP-Protocol-Version`, `Mcp-Method`, `Mcp-Name` y `params._meta`.
3. Autorizar el principal, recurso, método, herramienta y argumentos.
4. Aplicar las políticas de descriptor, de registro, de tasa y de datos.
5. Crear una solicitud nueva y autocontenida para el backend seleccionado.
6. Validar el resultado del backend y devolver un resultado de pasarela.
7. Registrar un evento de auditoría sin dejar constancia de secretos.

Ningún paso necesita una sesión de protocolo oculta. El estado de la aplicación puede seguir existiendo en bases de datos, handles explícitos, Tasks o estado MRTR protegido por integridad.

### La política en tiempo de ejecución es la decisión principal de la pasarela

La admisión decide qué versión de backend puede entrar en la pasarela. No autoriza una llamada en vivo. Para cada solicitud, la pasarela recalcula la política a partir del principal autenticado, el issuer y el recurso, el inquilino, el método y nombre coincidentes, los argumentos normalizados, el anclaje de descriptor admitido, el estado de salud actual del backend, la intersección de capacidades, la clasificación de datos, el estado de los límites de tasa y cualquier aprobación vinculada a la acción.

Este orden importa. Un registro del Registry puede seguir activo mientras se revoca el rol de un usuario. Un descriptor puede seguir anclado mientras un argumento de destino cruza un límite de inquilino. Un backend puede seguir aprobado mientras la política de incidentes pone en cuarentena las llamadas que modifican estado. La política en tiempo de ejecución es, por lo tanto, la decisión primaria de permitir o denegar, con la evidencia del Registry y del descriptor como entradas.

No almacene en caché una decisión de permiso bajo una conexión o un identificador de sesión eliminado. Si la política no está disponible, siga una política de fallo declarada por clase de operación. Un valor predeterminado seguro es fallar cerrado (fail closed) ante cambios de estado y lecturas sensibles, mientras que las rutas de lectura públicas explícitamente aprobadas pueden usar una política de último conocimiento (last-known policy) de vida corta solo cuando su modelo de riesgo lo permita. Registre qué versión de política y qué ruta de fallo tomaron la decisión y, después, valide el resultado del backend antes de devolverlo.

### Un endpoint POST

El Streamable HTTP moderno envía cada mensaje JSON-RPC mediante POST:

```text
POST /mcp
Authorization: Bearer <gateway-token>
MCP-Protocol-Version: 2026-07-28
Mcp-Method: tools/call
Mcp-Name: notes.search
Accept: application/json, text/event-stream
```

La pasarela puede devolver JSON o SSE con ámbito de solicitud para ese POST. GET y DELETE devuelven 405 para solicitudes modernas. `Mcp-Session-Id` y `Last-Event-ID` no crean autoridad, afinidad ni comportamiento de replay.

Los valores de la cabecera y del cuerpo deben coincidir. Rechace la discrepancia con `-32020` antes de buscar un backend. Esto permite a los balanceadores de carga, pasarelas y limitadores de tasa enrutar sin analizar el cuerpo completo, preservando la integridad de extremo a extremo.

Valide en un único orden exacto: tipos JSON-RPC y de metadatos, igualdad entre cabecera y cuerpo, y luego soporte de la versión coincidente. Una discrepancia devuelve HTTP 400 con `-32020`. Si la cabecera y el cuerpo coinciden en una versión no soportada, devuelva HTTP 400 con `-32022` y `data` exactamente `{"supported":["2026-07-28"],"requested":"<actual>"}`. Un método desconocido devuelve HTTP 404 con `-32601`.

`ProtocolError` transporta opcionalmente `data`, y la pasarela lo serializa en el objeto de error JSON-RPC. Una notificación no tiene `id`, por lo que nunca recibe un éxito o error JSON-RPC. Una notificación HTTP aceptada devuelve 202 con un cuerpo vacío.

### Implemente el descubrimiento en cada capa

La pasarela implementa `server/discover` para los clientes. También descubre cada backend para conocer versiones de protocolo, capacidades y extensiones.

Ejemplo de resultado de pasarela:

```json
{
  "resultType": "complete",
  "supportedVersions": ["2026-07-28"],
  "capabilities": {
    "tools": {"listChanged": true}
  },
  "ttlMs": 30000,
  "cacheScope": "private",
  "_meta": {
    "io.modelcontextprotocol/serverInfo": {
      "name": "enterprise-gateway",
      "version": "2.0.0"
    }
  }
}
```

Anuncie solo la intersección de capacidades que la pasarela puede cumplir de extremo a extremo. Una funcionalidad del backend no es automáticamente segura de exponer. Una funcionalidad de pasarela sin ruta de backend no es útil de anunciar.

`serverInfo` son datos de visualización y diagnóstico autodeclarados. No los use como prueba de registro ni de publicador.

### Capacidades de cliente por solicitud

Cada solicitud reenviada necesita una envoltura `_meta` actual:

```json
{
  "io.modelcontextprotocol/protocolVersion": "2026-07-28",
  "io.modelcontextprotocol/clientCapabilities": {},
  "io.modelcontextprotocol/clientInfo": {
    "name": "enterprise-gateway",
    "version": "1.0.0"
  }
}
```

No copie a ciegas las capacidades del cliente externo a un backend. La pasarela es el cliente del backend. Anuncie solo las funcionalidades que la pasarela mediará correctamente.

### Espacios de nombres deterministas

Fusione las herramientas de los backends bajo nombres públicos estables:

```text
notes.search
notes.create
issues.list
issues.open
```

Mantenga un mapeo del nombre público al backend y al nombre original de la herramienta. Nunca elija la primera ni la última colisión. Un nombre público es parte del contrato de aprobación y de auditoría, por lo que cambiarlo es una migración.

`tools/list` debe ser determinista. Cuando la visibilidad difiera según el principal, devuelva `cacheScope: private`. Una `ttlMs` acotada reduce la carga de descubrimiento del backend sin permitir que una lista específica de usuario se filtre entre contextos de autorización.

Cada descriptor de herramienta expuesto incluye un nombre estable, una descripción y un `inputSchema` con raíz de objeto. La creación de espacios de nombres no puede eliminar los campos obligatorios del descriptor. El resultado completo de la lista también incluye `resultType`, metadatos de identidad del servidor y sugerencias de caché.

### Anclar descriptores aprobados

En el momento de la admisión, canonice el descriptor completo y almacene su digest bajo el nombre público cualificado. Al listar y al llamar, compare el descriptor en vivo con el digest aprobado.

Si cambia:

- Elimínelo de `tools/list`.
- Rechace las llamadas directas.
- Emita un evento de auditoría.
- Exija una reaprobación de política o humana antes de actualizar el anclaje.

Una pasarela es un punto de aplicación central de la política útil, pero no convierte un descriptor visto por primera vez en uno seguro. La revisión inicial sigue siendo necesaria.

### Los Registry ayudan a descubrir, no a decidir

Un `server.json` del Registry proporciona metadatos de publicación. Un registro respaldado por un paquete puede verse así:

```json
{
  "$schema": "https://static.modelcontextprotocol.io/schemas/2025-12-11/server.schema.json",
  "name": "com.example/notes",
  "description": "Example notes MCP server.",
  "version": "1.0.0",
  "packages": [
    {
      "registryType": "npm",
      "identifier": "@example/notes-mcp",
      "version": "1.0.0",
      "transport": {"type": "stdio"}
    }
  ]
}
```

Los metadatos de publicación no contienen la decisión de seguridad de la pasarela. Mantenga la evidencia de publicador verificado y de procedencia en un estado de admisión separado:

```json
{
  "registryName": "com.example/notes",
  "registryVersion": "1.0.0",
  "publisher": {"namespace": "com.example", "status": "verified"},
  "provenance": {
    "source": "registry.modelcontextprotocol.io",
    "recordId": "com.example/notes@1.0.0"
  },
  "admission": {"status": "approved", "reviewedBy": "gateway-policy"}
}
```

La pasarela comprueba la forma de `server.json` y lo vincula a ese estado externo. La pasarela sigue necesitando una política de admisión.

Para cada backend admitido, registre:

- Identificador exacto del Registry y del registro.
- Evidencia del espacio de nombres o dominio del publicador verificado.
- Transporte y endpoint permitidos.
- Versión anclada o política de actualización aprobada.
- Digest del artefacto o del descriptor.
- Issuer y recurso de autorización.
- Revisor, hora de aprobación y caducidad.

No acepte un servidor porque su nombre visible se parezca al de un producto conocido. No trate la presencia en el Registry como una revisión de seguridad operativa. Los servidores privados pueden admitirse mediante el mismo esquema de evidencia incluso cuando nunca aparecen en un registro público.

Esta lección implementa el punto de integración de la pasarela: une la evidencia de publicación a la admisión local antes de que un backend sea enrutable. [Lección 30: Cadena de suministro del MCP Registry, admisión, deriva y reversión](../../30-mcp-registry-supply-chain-and-drift/docs/en.md) construye el plano de control completo para la prueba exacta del espacio de nombres, la procedencia de artefactos, los anclajes inmutables, la deriva del descriptor en vivo, la reconciliación del estado del Registry, un registro de admisión a prueba de manipulaciones y una reversión respaldada por evidencia. Mantenga ese estado de la cadena de suministro separado de la decisión en tiempo de ejecución por solicitud descrita arriba.

### Mediación de credenciales

La pasarela autentica a quienes la llaman y, de forma separada, se autentica ante los backends. Las credenciales del backend nunca llegan al cliente.

Mantenga explícitas estas vinculaciones:

```text
principal externo -> rol y política del gateway
issuer del backend + resource -> registro del backend y su token
```

Nunca pase el token externo de la pasarela a un backend. Nunca reutilice un token de backend en un issuer o recurso diferente. Si una herramienta actúa en nombre de un usuario final, preserve esa delegación con un modelo de intercambio (exchange) o de claims diseñado, en lugar de suplantar al usuario con una credencial de servicio compartida.

### Límites de tasa sin sesiones

Establezca los límites con clave por principal autenticado, issuer, recurso, herramienta pública, clase de coste y ventana de tiempo. Un id de sesión está ausente y sería fácil de rotar incluso si existiera.

Aplique una validación barata antes de consumir trabajo costoso. Decida si las llamadas rechazadas cuentan para los límites de abuso, las cuotas de negocio o ambos.

### Audite la cadena de decisiones

Registre lo suficiente para reconstruir una llamada:

- Identificadores de solicitud y de traza.
- Principal autenticado e issuer.
- Herramienta pública y ruta de backend.
- Versión del anclaje de descriptor.
- Decisión de política y razón.
- Latencia y clase de resultado.
- Ronda MRTR o identificador de tarea cuando corresponda.

Redacte los bearer tokens, los códigos de autorización, los refresh tokens, los secretos en bruto y los argumentos sensibles innecesarios.

### SSE con ámbito de solicitud

Un POST normal puede devolver SSE con ámbito de solicitud cuando el trabajo se transmite por streaming durante esa única solicitud. Cerrar el flujo de respuesta cancela esa solicitud HTTP moderna en curso.

No cree un flujo GET separado y no prometa el replay de Last-Event-ID. Esas son suposiciones de transportes más antiguos.

### Notificaciones de cambios de larga duración

Para las notificaciones de cambios de listas y recursos, un cliente actual envía `subscriptions/listen` mediante POST y recibe una respuesta SSE. Los filtros de notificación usan los campos planos exactos `toolsListChanged`, `promptsListChanged`, `resourcesListChanged` y `resourceSubscriptions`:

```json
{
  "jsonrpc": "2.0",
  "id": "listen-tools",
  "method": "subscriptions/listen",
  "params": {
    "notifications": {
      "toolsListChanged": true
    },
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientCapabilities": {}
    }
  }
}
```

El primer evento confirma el subconjunto soportado. Su identificador de suscripción es el id JSON-RPC de la solicitud que abrió el flujo:

```json
{
  "jsonrpc": "2.0",
  "method": "notifications/subscriptions/acknowledged",
  "params": {
    "_meta": {
      "io.modelcontextprotocol/subscriptionId": "listen-tools"
    },
    "notifications": {
      "toolsListChanged": true
    }
  }
}
```

La pasarela reenvía entonces solo los tipos de cambio confirmados. Cada notificación en ese flujo lleva el mismo `io.modelcontextprotocol/subscriptionId` en `params._meta`. No hay replay automático ni re-escucha automática. Al reconectar, el cliente vuelve a abrir la suscripción y refresca las listas de las que depende. Un cierre elegante iniciado por el servidor devuelve un resultado completo final etiquetado con el mismo id de suscripción.

La ruta moderna reemplaza `resources/subscribe`, `resources/unsubscribe` y el streaming GET independiente no solicitado. Manténgalos solo en una ruta antigua controlada por versión.

### MRTR a través de una pasarela

Cuando un backend devuelve `resultType: input_required`, la pasarela puede reenviar ese resultado solo si el cliente externo soporta la solicitud de entrada necesaria. Preserve `requestState` byte a byte, salvo que la pasarela termine deliberadamente y reemita la interacción.

El cliente reintenta la herramienta pública original con un id JSON-RPC nuevo y `inputResponses`. La pasarela reautoriza el reintento, verifica la misma ruta pública y luego reenvía una solicitud de backend nueva. No debe asumir que una ronda anterior otorgó una aprobación ilimitada.

### Enrutamiento de la extensión Tasks

Tasks es una extensión oficial identificada por `io.modelcontextprotocol/tasks`. No es un reemplazo de la sesión del núcleo.

El cliente declara la extensión dentro de las capacidades de cliente por solicitud, y la pasarela la anuncia en el descubrimiento solo cuando puede preservar el ciclo de vida de extremo a extremo. Para un `tools/call` soportado, solo el backend decide si devolver el resultado ordinario o `resultType: task`. El resultado de una tarea lleva `taskId`, `status`, marcas de tiempo, `ttlMs` y un `pollIntervalMs` opcional directamente en el resultado. La tarea ya debe ser legible de forma duradera antes de que se envíe ese resultado.

La pasarela registra el principal autenticado y la ruta del backend para el identificador opaco de tarea. Las llamadas posteriores a `tasks/get`, `tasks/update` y `tasks/cancel` usan `params.taskId` como `Mcp-Name`, lo que da a los intermediarios una clave de enrutamiento. `tasks/get` devuelve `resultType: complete` con el estado actual de la tarea e inserta en línea el resultado final o el error de protocolo en un estado terminal. `tasks/update` envía `inputResponses` con clave para la entrada de tarea pendiente y devuelve un acuse de recibo de finalización vacío. `tasks/cancel` es una intención cooperativa con un acuse de recibo de finalización vacío, no una garantía de que el trabajo se detenga.

No implemente métodos nuevos `tasks/list` ni `tasks/result`. Pertenecen al modelo experimental antiguo. Una tarea que necesita entrada expone solicitudes incrustadas completas a través de `tasks/get`; el cliente las responde a través de `tasks/update`, no reintentando la llamada original a la herramienta. El cliente sigue realizando polling en el intervalo sugerido; la creación de tareas sigue dirigida por el servidor.

El estado duradero de la ruta de tarea son datos de aplicación con clave en el handle de tarea, no una sesión de protocolo.

### Frontera de compatibilidad

Si la pasarela debe atender a un cliente o backend antiguo:

- Detecte la era de forma explícita.
- Mantenga la inicialización, las sesiones de transporte, los flujos GET, las suscripciones de recursos y el vocabulario de tareas antiguo dentro de un adaptador heredado.
- Nunca filtre un id de sesión heredado en el enrutamiento o la autorización modernos.
- Prefiera una sonda de descubrimiento acotada y una política de fallback explícita antes que una degradación silenciosa.

```figure
t3-gateway-funnel
```

## Constrúyelo

`code/main.py` implementa una pasarela de protocolo en proceso (in-process) y dos servidores de backend. Cada backend recibe una solicitud nueva del protocolo actual. La pasarela proporciona descubrimiento, `tools/list` determinista filtrado por usuario, enrutamiento con espacios de nombres, `server.json` del Registry más estado de admisión externo, anclajes de descriptor, RBAC, límites de tasa con clave por principal, decisiones de auditoría y un acuse de recibo SSE `subscriptions/listen` modelado.

El modelo recibe cuerpos de solicitud analizados, cabeceras de enrutamiento y una identidad bearer autenticada. No es un adaptador HTTP completo y no analiza `Content-Type` ni el contrato completo `Accept`. Conéctelo al adaptador Streamable HTTP de la Lección 09, que requiere `Content-Type: application/json` y un valor `Accept` que contenga tanto `application/json` como `text/event-stream`.

Ejecútelo:

```bash
cd phases/13-tools-and-protocols/17-mcp-gateways-and-registries
python3 code/main.py
npx tsx code/main.ts
python3 -m unittest discover code/tests -v
```

La demo imprime el id de la solicitud externa y el id nuevo de la solicitud de backend para que el salto sin estado sea visible.

## Úsalo

Sustituya los objetos de backend en proceso por clientes reales del protocolo actual. Mantenga los mismos puntos de integración:

- Registro de admisión antes de la conexión.
- Descubrimiento del backend antes de la exposición de capacidades.
- Nombre público cualificado antes de la autorización.
- Anclaje de descriptor antes del listado o la llamada.
- Metadatos por solicitud nuevos antes del reenvío.
- Validación del resultado antes de devolverlo.

## Ponlo en producción

Esta lección incluye `outputs/skill-gateway-bootstrap.md`. Produce un diseño de pasarela moderno que cubre ingress, descubrimiento, admisión, espacios de nombres, autorización, caché, streaming, suscripciones, MRTR, Tasks, observabilidad y aislamiento de lo heredado.

## Ejercicios

1. Añada contexto de traza a los metadatos de la solicitud externa y de la reenviada, y registre la correlación en el evento de auditoría.
2. Añada un backend con soporte de Tasks y enrute `tasks/get` por id de tarea en `Mcp-Name`.
3. Cambie el descriptor de un backend y demuestre que tanto el descubrimiento como la llamada directa quedan bloqueados.
4. Añada una capacidad de servidor específica por principal y explique por qué el descubrimiento debe permanecer en caché privada.
5. Escriba una interfaz de adaptador heredado sin añadir ningún estado heredado a la clase moderna `Gateway`.

## Términos clave

| Término | Significado |
|------|---------|
| Pasarela MCP | Servidor de políticas y enrutamiento entre clientes y servidores MCP de backend |
| Registro de admisión | Evidencia y decisión de política que permite que un backend entre en la pasarela |
| Nombre de herramienta cualificado | Ruta pública estable como `notes.search` |
| Anclaje de descriptor | Digest aprobado que se verifica durante el descubrimiento y el despacho |
| Ámbito de caché privada | Resultado en caché restringido a un contexto de autorización |
| SSE con ámbito de solicitud | Respuesta en streaming adjunta a una solicitud POST |
| `subscriptions/listen` | Flujo SSE abierto por el cliente para notificaciones de cambios seleccionadas de larga duración |
| Ruta de tarea | Mapeo de aplicación de un id de tarea opaco a su backend |
| Adaptador heredado | Frontera explícita controlada por versión para el comportamiento antiguo de handshake y sesión |

## Lecturas adicionales

- [Transporte de Streamable HTTP](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http)
- [Descubrimiento de servidores](https://modelcontextprotocol.io/specification/2026-07-28/server/discover)
- [Requisitos oficiales de server.json del Registry](https://github.com/modelcontextprotocol/registry/blob/main/docs/reference/server-json/official-registry-requirements.md)
- [Extensión Tasks de MCP](https://tasks.extensions.modelcontextprotocol.io/specification/draft/tasks)