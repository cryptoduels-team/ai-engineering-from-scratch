# MCP Apps sobre el protocolo sin estado

> Un resultado interactivo sigue siendo un intercambio de herramientas y recursos de MCP. El core 2026-07-28 hace que ese intercambio sea autocontenido, mientras que la extensión Apps añade la superficie de navegador con sandbox.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 13 · 07 (servidor MCP), Fase 13 · 10 (recursos)
**Tiempo:** ~75 minutos

## Objetivos de aprendizaje

- Anunciar MCP Apps mediante `server/discover` y capacidades de extensión por solicitud.
- Declarar un recurso `ui://` en una herramienta antes de llamar a la herramienta.
- Devolver resultados completos de herramientas y de recursos sobre el transporte sin estado de 2026-07-28.
- Separar el mensaje de puente `ui/initialize` de Apps del handshake del core de MCP que fue eliminado.
- Aplicar validación de origen, aislamiento por sandbox, CSP y permisos de mínimo privilegio.

## El problema

Un resultado de texto puede describir una línea de tiempo. No puede darle al usuario una línea de tiempo que pueda filtrar, inspeccionar o sobre la que actuar.

MCP Apps resuelve el problema de presentación mediante una extensión opcional. La definición de una herramienta apunta a un recurso `ui://`. El host puede obtener y revisar ese recurso antes de que la herramienta se ejecute, renderizarlo en un iframe con sandbox y mediar todas las acciones de la app a través de un puente JSON-RPC.

El protocolo core cambió en 2026-07-28. No envuelva una App en el antiguo ciclo de vida de conexión:

- No hay ninguna solicitud core `initialize` ni notificación `notifications/initialized`.
- No hay cabecera `Mcp-Session-Id`.
- Cada solicitud lleva la versión del protocolo y las capacidades del cliente en `params._meta`.
- Un servidor implementa `server/discover` para que los clientes puedan inspeccionar versiones, capacidades core y extensiones.
- Todo resultado exitoso tiene un discriminador `resultType`.
- Streamable HTTP usa un POST por solicitud. Los puntos de entrada GET y DELETE modernos devuelven 405.

El puente de Apps todavía tiene un método llamado `ui/initialize`. Pertenece al dialecto postMessage del iframe. No recrea una sesión core de MCP.

## El concepto

### Dos protocolos, una funcionalidad

Mantenga las capas explícitas:

1. El core de MCP transporta `server/discover`, `tools/list`, `tools/call`, `resources/list` y `resources/read`.
2. La extensión MCP Apps declara la UI y define el puente de iframe a host.
3. Las reglas de sandbox del navegador limitan lo que la UI puede alcanzar.

El identificador de la extensión es `io.modelcontextprotocol/ui`. Ambos pares la activan voluntariamente. Un cliente envía el soporte de la extensión dentro del objeto de capacidades en cada solicitud:

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "server/discover",
  "params": {
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientCapabilities": {
        "extensions": {
          "io.modelcontextprotocol/ui": {}
        }
      },
      "io.modelcontextprotocol/clientInfo": {
        "name": "timeline-host",
        "version": "1.0.0"
      }
    }
  }
}
```

Se recomienda `clientInfo` para diagnósticos. Es un dato autorreportado, no una identidad de autorización.

### Descubrir antes de renderizar

El resultado de descubrimiento del servidor anuncia la extensión:

```json
{
  "resultType": "complete",
  "supportedVersions": ["2026-07-28"],
  "capabilities": {
    "tools": {},
    "resources": {},
    "extensions": {
      "io.modelcontextprotocol/ui": {}
    }
  },
  "ttlMs": 300000,
  "cacheScope": "public",
  "_meta": {
    "io.modelcontextprotocol/serverInfo": {
      "name": "timeline-app-server",
      "version": "2.0.0"
    }
  }
}
```

El servidor debe admitir el descubrimiento. No se obliga a un cliente a llamar al descubrimiento antes de cada acción porque cada acción lleva sus propias capacidades.

### Declarar la UI en la definición de la herramienta

El contrato moderno de Apps vincula una UI a la herramienta en `tools/list`:

```json
{
  "name": "notes_timeline",
  "description": "Render a timeline of notes.",
  "inputSchema": {
    "type": "object",
    "properties": {}
  },
  "_meta": {
    "ui": {
      "resourceUri": "ui://notes/timeline.html"
    }
  }
}
```

Esto es deliberadamente un metadato previo a la llamada. El host puede precargar, almacenar en caché y revisar por seguridad el HTML antes de que un resultado solicite mostrarlo. El código de compatibilidad puede aceptar claves de metadatos planas antiguas, pero los servidores nuevos deberían emitir la forma anidada `_meta.ui.resourceUri`.

`tools/list` se puede almacenar en caché en el core actual. Incluya un orden determinista, `ttlMs` y `cacheScope`. Use `private` cuando las herramientas visibles varíen según el usuario o el token.

### Devolver los datos y dejar que el host vincule la vista

La llamada a la herramienta devuelve contenido ordinario más datos estructurados:

```json
{
  "resultType": "complete",
  "content": [
    {"type": "text", "text": "Timeline ready."}
  ],
  "structuredContent": {
    "notes": [
      {"id": "note-1", "title": "Discover", "created": "2026-07-28"}
    ]
  },
  "isError": false
}
```

El host ya sabe qué vista corresponde a la herramienta. Evite inventar un nuevo bloque de contenido solo para repetir el URI.

### Servir la app como recurso

El servidor anuncia `resources` en el descubrimiento, por lo que también implementa la operación obligatoria `resources/list`. Su entrada en la lista determinista incluye el URI canónico, un nombre estable, una descripción y un tipo MIME. El resultado de la lista incluye `resultType`, metadatos de identidad del servidor, `ttlMs` y `cacheScope`, igual que la lista determinista de herramientas.

El host envía `resources/read`. Con Streamable HTTP, la solicitud tiene:

```text
POST /mcp
MCP-Protocol-Version: 2026-07-28
Mcp-Method: resources/read
Mcp-Name: ui://notes/timeline.html
```

Los valores de las cabeceras y el cuerpo JSON-RPC deben coincidir. Una discrepancia es el error de protocolo `-32020`.

El resultado contiene el recurso HTML y las sugerencias de caché:

```json
{
  "resultType": "complete",
  "contents": [
    {
      "uri": "ui://notes/timeline.html",
      "mimeType": "text/html;profile=mcp-app",
      "text": "<!doctype html>...",
      "_meta": {
        "ui": {
          "csp": {
            "connectDomains": [],
            "resourceDomains": [],
            "frameDomains": [],
            "baseUriDomains": []
          },
          "permissions": {}
        }
      }
    }
  ],
  "ttlMs": 60000,
  "cacheScope": "public"
}
```

### Almacenar recursos de UI en caché como contenido ejecutable

Un recurso de App no es intercambiable con prosa ordinaria. Su entrada de caché puede ejecutar código del puente, renderizar datos de la herramienta y solicitar acciones mediadas por el host. Construya su clave a partir del URI canónico `ui://`, la identidad y versión admitidas del servidor, el digest del contenido del recurso y el contexto de autorización cuando `cacheScope` sea privado. Nunca reutilice un recurso privado de App entre distintos principals porque el HTML o sus metadatos de política pueden diferir incluso cuando el URI es idéntico.

Invalide la entrada cuando su `ttlMs` expire, cuando cambie el enlace `_meta.ui.resourceUri` de la herramienta, cuando cambie la versión del servidor o el pin del descriptor admitido, o cuando una suscripción a cambios de recursos reconocida mencione el URI. Vuelva a obtener el recurso y reaplique la revisión de CSP y permisos antes de volver a montar. Un iframe desactualizado no debe conservar permisos más amplios solo porque una nueva versión del recurso todavía no se haya cargado.

### Rechazar la ambigüedad de la comunicación antes de la política de funcionalidades

La validación tiene un orden deliberado. Primero valide la forma del mensaje JSON-RPC y exija metadatos de protocolo en forma de cadena más un mapa de capacidades del cliente en forma de objeto. Después compare las cabeceras de enrutamiento con el cuerpo. Solo entonces decida si la versión del protocolo que coincidió es compatible. Este orden evita que un proxy y un servidor interpreten solicitudes distintas.

| Condición | HTTP | Error JSON-RPC |
|-----------|------|----------------|
| La cabecera y el cuerpo discrepan en versión, método o nombre | 400 | `-32020` |
| La cabecera y el cuerpo coinciden en una versión no compatible | 400 | `-32022`, con `data` exactamente `{"supported":["2026-07-28"],"requested":"<actual>"}` |
| `resources/read` carece de la capacidad de la extensión Apps | 400 | `-32021`, con `data.requiredCapabilities.extensions.io.modelcontextprotocol/ui` |
| El método es desconocido | 404 | `-32601` |

Una notificación JSON-RPC no tiene `id`, por lo que el servidor nunca emite una respuesta JSON-RPC para ella. Una notificación HTTP aceptada devuelve 202 con un cuerpo vacío. Un error puede cambiar el estado HTTP, pero aun así no puede crear un cuerpo de error JSON-RPC para una notificación.

### El sandbox es un límite, no un veredicto de confianza

Un host controla el iframe. La App no puede leer directamente las cookies del host, el almacenamiento local ni el DOM de la página. Todo el trabajo privilegiado debe cruzar el puente.

Use estos valores predeterminados:

- Deje vacías todas las listas de dominios de CSP y después añada solo los orígenes que la App necesite. Use `connectDomains` para fetch, XHR y WebSocket; use `resourceDomains` para scripts, estilos, imágenes y fuentes.
- Empaquete el código y los datos cuando sea práctico.
- No solicite ningún permiso de cámara, micrófono o ubicación a menos que una funcionalidad visible lo necesite.
- Fije `postMessage` al origen exacto del par y rechace los eventos procedentes de cualquier otro origen.
- Trate los argumentos de la herramienta, los resultados de la herramienta, el texto del recurso y los mensajes del puente como entrada no confiable.
- Mantenga el consentimiento del usuario en el host. El iframe no puede aprobar por sí mismo una acción con consecuencias.

No copie un atributo `sandbox` fijo de un tutorial en todos los hosts. El host debe elegir los flags en función del modelo de orígenes de la App y de su propio diseño de aislamiento.

Un dominio permitido sigue siendo una vía de exfiltración. `connectDomains: ["https://api.example.com"]` significa que cualquier script que se ejecute dentro de la App puede enviar allí datos permitidos. La coincidencia exacta de origen evita la confusión de destino, pero no decide si la carga útil es apropiada. Mantenga vacío por defecto el acceso de conexión (connect), evite colocar tokens bearer en el iframe, pase por proxy operaciones acotadas a través del host cuando sea práctico, limite los tamaños de las respuestas y las solicitudes, y audite qué acción del usuario provocó cada solicitud saliente. Trate `resourceDomains` por separado de `connectDomains`; el permiso para cargar una fuente o un script no debería conceder la subida de datos arbitrarios.

### El puente de Apps tiene su propio ciclo de vida

El puente de Apps es un dialecto JSON-RPC sobre `postMessage`. Puede intercambiar las notificaciones `ui/initialize` y `ui/*` y puede actuar como proxy de métodos con aspecto de core como `tools/call`.

La View envía `ui/initialize` con `appInfo` y un objeto `appCapabilities`. El host devuelve sus capacidades y el contexto de host. Solo después de esa respuesta envía la View `ui/notifications/initialized`. El host debe esperar esta notificación de Apps antes de enviar mensajes a la View.

Ese handshake local crea un puente entre un iframe y un frame de host. No negocia la versión del protocolo MCP, no crea estado en el servidor ni emite una sesión de transporte. Observe el prefijo exacto: el core `notifications/initialized` fue eliminado, mientras que el Apps `ui/notifications/initialized` permanece. Una solicitud core generada por una llamada de herramienta puenteada es una nueva solicitud autocontenida con un nuevo id JSON-RPC y metadatos de solicitud completos.

### Contexto del host, acciones y revocación

El host sigue siendo la autoridad tras la inicialización del puente. Una View puede solicitar una acción de herramienta, una navegación, el uso del portapapeles u otro efecto privilegiado solo a través de una capacidad que el host haya anunciado. El host valida la solicitud tipada, el usuario actual, el objetivo y los argumentos, aplica la política de aprobación y puede rechazarla. Un clic de botón y un mensaje de puente válido expresan una intención; ninguno otorga autoridad.

Trate el tema, el tamaño y la accesibilidad como un contexto de host que cambia, y no como entradas de renderizado de una sola vez:

- Aplique los tokens de color y tipografía proporcionados por el host y reaccione cuando cambie el tema o la preferencia de contraste.
- Permita que la View informe las dimensiones deseadas, pero deje que el host limite y aplique el tamaño del iframe para que el contenido no pueda escaparse de su diseño ni crear superposiciones engañosas.
- Preserve el orden de teclado, el foco visible, los nombres accesibles, el estado para lectores de pantalla, el contraste suficiente, el zoom y el comportamiento de movimiento reducido dentro del iframe.
- Vuelva a probar la transferencia de foco entre los controles del host y los de la View después de cambiar el tamaño y volver a renderizar.

Las capacidades pueden revocarse mientras la App está abierta porque el usuario cambia de cuenta, cambia la política, un servidor se pone en cuarentena o el host reduce el consentimiento. Compruebe la capacidad y la autorización en el momento de la acción, no solo durante `ui/initialize`. Ante una revocación, rechace las llamadas privilegiadas pendientes, detenga la actividad de red que ya no se ajuste a la política, borre el estado sensible ya renderizado y vuelva a montar o recurra al texto cuando el propio recurso de UI ya no esté admitido. Una View debe tratar el rechazo como un resultado normal, no reintentar hasta que el host ceda.

### El fallback es parte del contrato

Un servidor con soporte de Apps todavía puede servir a hosts que no anuncian la extensión de UI:

- Devuelva la misma herramienta sin `_meta.ui` en `tools/list`.
- Mantenga un resultado de texto útil para `tools/call`.
- Rechace `resources/read` para la UI con un error de capacidad ausente.
- Nunca asuma que existe un iframe al decidir si la herramienta terminó.

```figure
t3-ui-sandbox
```

## Constrúyalo

`code/main.py` construye un pequeño modelo de protocolo en proceso sin un SDK. Valida el sobre de solicitud actual y los valores de enrutamiento de Streamable HTTP, anuncia Apps a través de `server/discover`, lista herramientas y recursos, ejecuta la herramienta y sirve un recurso HTML autocontenido.

El modelo recibe cuerpos y cabeceras de enrutamiento ya analizados. No es un adaptador HTTP completo y no analiza `Content-Type` ni `Accept`. Use la Lección 09 para el adaptador completo de Streamable HTTP que requiere `Content-Type: application/json` y un valor `Accept` que contenga tanto `application/json` como `text/event-stream`.

Ejecútelo:

```bash
cd phases/13-tools-and-protocols/14-mcp-apps
python3 code/main.py
npx tsx code/main.ts
python3 -m unittest discover code/tests -v
```

Inspeccione cinco aspectos de la salida:

1. Cada llamada es independiente.
2. Cada solicitud tiene capacidades `_meta`.
3. `resources/list` devuelve un descriptor estable antes de cualquier lectura de recurso.
4. Todo resultado tiene `resultType` y metadatos de identidad del servidor.
5. No aparece ningún identificador de sesión core.

## Úselo

Comience con `server/discover`. Confirme que `io.modelcontextprotocol/ui` aparece en el mapa de extensiones del servidor. Después llame a `tools/list` dos veces, una con la capacidad de Apps y otra sin ella. La primera respuesta declara el recurso. La segunda sigue siendo una herramienta utilizable solo con texto.

Lea `ui://notes/timeline.html`. Busque en el HTML `hostOrigin` y el guard `event.origin`. Esas dos líneas son la prueba mínima visible de que el puente no usa un destino comodín.

## Póngalo en producción

Esta lección incluye `outputs/skill-mcp-apps-spec.md`. Úselo para revisar el contrato de una App antes de escribir código de framework. Obliga al autor a declarar el sobre core actual, la negociación de extensiones, el fallback, el recurso de UI, la política de caché, la CSP, los permisos, los métodos del puente y el límite del consentimiento.

## Ejercicios

1. Cambie la capacidad del cliente a un mapa de extensiones vacío. Confirme que `tools/list` mantiene la herramienta pero elimina el enlace de la UI.
2. Envíe `Mcp-Name: ui://notes/other.html` con un cuerpo que lea la línea de tiempo. Confirme el error `-32020`.
3. Cambie el recurso a `cacheScope: private`. Describa la condición específica del usuario que lo justifica.
4. Mueva el script a `https://static.example.com/app.js`. Añada ese origen a `resourceDomains` y explique el nuevo riesgo de cadena de suministro.
5. Añada una herramienta `notes_open` y enrute el clic del botón a través del host. Mantenga la aprobación del usuario en el host.

## Términos clave

| Término | Significado |
|------|---------|
| MCP Apps | Extensión opcional para HTML interactivo renderizado por un host MCP |
| `io.modelcontextprotocol/ui` | Identificador de extensión anunciado por ambos pares |
| `ui://` | Esquema de recurso para la plantilla de UI de una App |
| `text/html;profile=mcp-app` | Tipo MIME para el HTML de una App de MCP |
| `server/discover` | RPC actual para el descubrimiento de protocolo y capacidades |
| `resources/list` | Método obligatorio de listado de recursos cuando el servidor anuncia recursos |
| `resultType` | Discriminador obligatorio para los resultados exitosos modernos |
| `ui/initialize` | Primera solicitud del puente de Apps, separada de la inicialización core eliminada |
| `ui/notifications/initialized` | Notificación de preparación de la View de Apps enviada después de que el host responde |
| CSP | Política del navegador que restringe scripts, estilos, imágenes y orígenes de red |
| Fallback de texto | Comportamiento de la herramienta conservado para un host sin soporte de Apps |

## Lecturas adicionales

- [Protocolo base MCP 2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28/basic)
- [Descripción general de MCP Apps](https://modelcontextprotocol.io/extensions/apps/overview)
- [Guía de construcción de MCP Apps](https://modelcontextprotocol.io/extensions/apps/build)
- [Matriz oficial de soporte de extensiones](https://modelcontextprotocol.io/extensions/client-matrix)