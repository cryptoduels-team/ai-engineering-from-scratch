# Interfaces interactivas dentro de la conversación

> Un resultado de herramienta no tiene que detenerse en texto: un servidor puede apuntar a una pequeña interfaz HTML y dejar que el host la renderice, aislada, justo donde la conversación ya está ocurriendo.

**Tipo:** Referencia
**Idiomas:** Python
**Prerequisitos:** Lección 30
**Tiempo:** ~45 minutos

## Objetivos de aprendizaje

- Explicar qué añade una interfaz interactiva más allá del texto ordinario y el contenido estructurado de una herramienta, y reconocer los casos de uso donde recurrir a una rinde frutos
- Negociar la extensión `io.modelcontextprotocol/ui` por petición y trazar un recurso `ui://` desde el `_meta.ui.resourceUri` de una herramienta a través de una llamada `resources/read` ordinaria
- Leer las listas de dominios de `_meta.ui.csp` y las banderas de `_meta.ui.permissions` de un recurso UI, y construir la política de seguridad de contenido que un host debe imponer, incluido su valor restrictivo por defecto
- Imponer la `visibility` de una herramienta para que la lista de herramientas del agente y las peticiones `tools/call` propias de una app solo vean lo que cada lado está permitido ver
- Describir el modelo de seguridad del iframe aislado, el puente entre la app y el host, y por qué una llamada a herramienta iniciada por la app aún cruza un límite de consentimiento
- Diseñar un mecanismo alternativo para que una herramienta con soporte UI siga funcionando para un host que nunca declara la extensión

## El problema

Una herramienta de tablero que responde "muéstrame las ventas por región" puede devolver un párrafo de números, o puede devolver una pequeña tabla envuelta en `structuredContent`. Ninguna de las dos deja a un usuario hacer clic en una región para profundizar, pasar el cursor sobre una barra para la cifra exacta, o alternar entre métricas sin pedirle al modelo que ejecute la herramienta de nuevo por cada clic. Una herramienta de configuración enfrenta el mismo techo desde la otra dirección: convertir "qué región, qué tamaño de instancia, escalado automático o no" en una conversación de ida y vuelta es más lenta y más propensa a errores que un formulario que el usuario rellena una sola vez, con valores predeterminados y validación visibles de antemano.

El texto y el contenido estructurado siguen siendo la elección correcta para la mayoría de las herramientas. La brecha que dejan es estrecha pero real: resultados que un usuario quiere explorar, no solo leer, y elecciones que un usuario quiere hacer con todo visible a la vez, no una pregunta a la vez. MCP Apps cierra esa brecha con una extensión opcional, no un transporte nuevo ni un segundo protocolo parado junto a MCP. Reutiliza dos primitivas que esta ruta ya cubre, una herramienta y un recurso, y añade una regla sobre cómo dibuja un host lo que obtiene.

## El concepto

El identificador de extensión es `io.modelcontextprotocol/ui`. Negocia exactamente de la manera en que negocia toda extensión, la misma declaración por petición que la lección 30 recorrió para extensiones en general: un cliente declara soporte en `io.modelcontextprotocol/clientCapabilities.extensions` en las peticiones que envía, y un servidor declara su propio soporte en `capabilities.extensions` desde `server/discover`. Declarar la extensión no depende de ninguna petición anterior. Es por petición, igual que la versión de protocolo y toda otra capacidad.

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "server/discover",
  "params": {
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientCapabilities": {
        "extensions": {"io.modelcontextprotocol/ui": {}}
      }
    }
  }
}
```

Un servidor que soporta la extensión responde con `capabilities.extensions` nombrando el mismo identificador, junto con las capacidades `tools` y `resources` que ya publicite. Esa respuesta tampoco depende de lo que quien llama declaró: `server/discover` reporta lo que el servidor puede hacer, y un cliente calcula qué es realmente utilizable intersecando eso con lo que él mismo soporta. Un host que nunca declara la extensión consigue el resultado de descubrimiento idéntico; simplemente nunca actúa sobre la parte de él que nombra una extensión que no implementa.

Una herramienta con soporte UI lleva un campo extra en su definición, `_meta.ui.resourceUri`, apuntando a un recurso `ui://`. Esta es metadata estática por herramienta, parte de la misma entrada `tools/list` que todo cliente recibe, así que no varía según quién pregunta más de lo que varía el resto de la definición de una herramienta. Como la ligazón es visible antes de que la herramienta llegue a ser llamada, un host puede precargar y revisar el recurso de antemano en vez de descubrirlo solo después de que el modelo decida invocar la herramienta.

El `_meta.ui` de una herramienta también puede llevar `visibility`, un array que toma por defecto `["model", "app"]` cuando el campo está ausente. Una herramienta visible para `"model"` es la que el agente puede ver y decidir llamar, el caso ordinario que esta ruta ha cubierto desde la lección 11. Una herramienta visible para `"app"` es una que la app dibujada misma puede llamar directamente, a través del puente, sin pedirle al modelo que tome un turno. Los dos son puertas independientes que un host impone sobre dos listas diferentes: una herramienta cuya visibilidad descarta `"model"` nunca aparece en la lista de herramientas del agente en absoluto, y una herramienta cuya visibilidad descarta `"app"` aún aparece ante el modelo con normalidad, pero el host rechaza un `tools/call` que una app intente colocar contra ella. Una llamada entre servidores a una herramienta solo-de-app, una cuyo servidor no coincide con el de la app misma, está bloqueada de inmediato, sin importar la visibilidad.

Obtener ese recurso no usa ningún método especial. El host lo lee de la misma manera en que lee cualquier otro recurso, a través de `resources/read`, y el resultado debe llevar `mimeType` establecido exactamente a `text/html;profile=mcp-app`. Ese parámetro de perfil es lo que marca el documento como una app que se puede dibujar en vez de una página HTML arbitraria que un navegador casualmente pueda abrir; un recurso que responde con `text/html` pelado no lo es, sin importar qué tan bien formado esté su marcado, y un host cuidadoso comprueba el tipo MIME en cada obtención en vez de confiar solo en el esquema `ui://`.

```json
{
  "jsonrpc": "2.0",
  "id": 5,
  "result": {
    "resultType": "complete",
    "contents": [
      {
        "uri": "ui://dashboard/sales-by-region.html",
        "mimeType": "text/html;profile=mcp-app",
        "text": "<!doctype html>...",
        "_meta": {
          "ui": {
            "csp": {
              "connectDomains": ["https://api.sales-metrics.example"],
              "resourceDomains": ["https://cdn.trusted-charts.example"]
            },
            "permissions": {"camera": {}, "geolocation": {}},
            "prefersBorder": true
          }
        }
      }
    ],
    "ttlMs": 60000,
    "cacheScope": "public"
  }
}
```

El mismo recurso lleva los campos que gobiernan cómo puede dibujarlo el host, todos dentro de `_meta.ui`. `csp` es un objeto, no una lista plana: `connectDomains` cubre obtenciones, XHR y WebSocket; `resourceDomains` cubre scripts, estilos, imágenes y fuentes; `frameDomains` cubre iframes anidados; `baseUriDomains` cubre la URI base propia del documento. Cada clave es opcional. Un host MUST construir su política de seguridad de contenido exactamente desde los dominios que un recurso declara y MUST NOT permitir un dominio que el recurso nunca nombró; declarar un dominio no es lo mismo que conseguirlo, porque el host MAY aún restringir más lo que realmente honra, como asunto de su propia política, no porque haya fallado la comunicación. Si `csp` se omite por completo, un host MUST caer a un valor restrictivo por defecto que bloquea todo salvo contenido del mismo origen y estilos y scripts en línea, sin conexiones salientes en absoluto. Un `frameDomains` faltante siempre significa `frame-src 'none'`, y un `baseUriDomains` faltante siempre significa `base-uri 'self'`, esté o no presente el resto de `csp`. Un host SHOULD registrar la CSP que termina construyendo para una revisión de seguridad posterior.

`permissions` es un segundo objeto, una bandera de objeto vacío opcional por capacidad: `camera`, `microphone`, `geolocation`, `clipboardWrite`. Un host MAY honrar cualquiera de ellas estableciendo el atributo `allow` del iframe en consecuencia, y una app SHOULD NO asumir que un permiso solicitado fue realmente otorgado; degrada de la misma manera que cualquier página web cuando se deniega un aviso de permiso. El dibujado no espera permisos de la manera en que espera el tipo MIME: un recurso que pide un permiso que el host no va a otorgar aún se dibuja, solo que sin esa capacidad.

Una vez dibujada, la app y el host hablan a través de su propio dialecto JSON-RPC, llevado sobre `postMessage`, no sobre la conexión cliente-servidor que este currículo cubre de otro modo. Algunos de sus mensajes comparten nombre con el protocolo central, como `tools/call`; la mayoría son nuevos, con prefijo `ui/`, como `ui/initialize`, que establece el canal entre un iframe y el marco del host que lo embebe. Ese saludo local no está relacionado con la petición `initialize` central, que no existe en 2026-07-28: nunca negocia una versión de protocolo, nunca crea una sesión, y no interviene en la comunicación entre cliente y servidor sin estado que esta ruta ha cubierto desde la lección 04. Cuando el host es una página web, tampoco debe hablar con la vista directamente (MUST NOT): envuelve la vista en un proxy intermedio aislado en un origen diferente al propio del host, y ese proxy es lo que realmente reenvía mensajes del puente en ambas direcciones.

A través de ese puente, la app puede pedirle al host que coloque una llamada a herramienta en su nombre, pero solo contra una herramienta cuya visibilidad incluya `"app"` en primer lugar. El host sigue siendo quien decide: reenvía la petición al servidor como un `tools/call` ordinario, con un id fresco y `_meta` completo, solo después del mismo consentimiento que un usuario aplicaría a cualquier invocación de herramienta, y puede negarse de plano. El iframe no puede aprobar su propia acción consecuente; solo puede pedir, y el host responde.

Esta también es la forma del argumento de seguridad para elegir una app en vez de una página web simple enlazada. El iframe no puede leer las cookies, el almacenamiento local ni el DOM de la página del host, y no puede navegar la página padre ni correr script en su contexto; toda acción privilegiada debe cruzar el puente mediado. Ese aislamiento es lo que le permite a un host dibujar con seguridad una app de un servidor que no ha auditado línea por línea, de la misma manera en que ya dibuja resultados de herramienta y texto de recursos no confiables sin dejarlos dictar lo que el modelo o el usuario hacen eventualmente, la disciplina de límites de confianza que la lección 22 ya estableció.

Nada de esto es obligatorio para que una herramienta siga funcionando. Una herramienta con soporte UI aún devuelve una respuesta `content` útil de cada `tools/call`, y un host que nunca declaró la extensión simplemente nunca lee el recurso `ui://`: usa ese texto de la manera en que lo usaría para cualquier otra herramienta, y aplica la regla propia de la extensión, el lado sin soporte cae al comportamiento central en vez de que la petición falle.

```figure
mcpa-31-app-sandbox
```

## Laboratorio interactivo

La figura sigue una llamada a herramienta por ambas ramas a la vez. A la izquierda, un host que declaró la extensión lee el `_meta.ui.resourceUri` de la herramienta a través de un `resources/read` ordinario, comprueba el mime type, y construye una Content Security Policy desde los dominios declarados, estrechada aún más por su propia política, antes de dibujar dentro del iframe aislado; una línea punteada marca la puerta de consentimiento que una llamada a herramienta iniciada por la app aún debe cruzar, encima de la propia visibilidad de la herramienta, antes de llegar al servidor. A la derecha, un host que nunca declaró la extensión se detiene después del `tools/call` simple y dibuja el contenido de texto de la misma herramienta, sin tocar el recurso en absoluto.

## Laboratorio de práctica

Abre `code/main.py`. Un solo servidor expone tres herramientas ligadas a una vista de tablero: `sales_by_region` (visibilidad por defecto, tanto model como app), `refresh_sales_view` (`visibility: ["app"]`, oculta del agente), y `export_sales_report` (`visibility: ["model"]`, inalcanzable desde dentro de la app). También expone cuatro recursos: la vista `ui://` real de la herramienta, un recurso `legacy-widget` que responde con `text/html` pelado en vez del perfil de app, un recurso `scripts-widget` cuya CSP nombra un dominio fuera de la política propia del host, y un recurso `minimal-widget` que omite `csp` por completo.

```bash
python3 code/main.py
```

`HostAppLoader.load` ejecuta la decisión completa dos veces sobre la misma herramienta y argumentos, una con la extensión declarada y otra sin ella, para que los dos planes en la salida impresa sean directamente comparables: uno es `{"mode": "app", ...}` construido desde un `resources/read` real, llevando una cadena `csp` construida y una lista `grantedPermissions` que es un subconjunto estricto de lo que el recurso pidió; el otro es `{"mode": "text", ...}` que nunca emite esa llamada en absoluto. `review_app_resource` y `build_csp` corren por separado contra los recursos defectuoso y mínimo y explican, en texto plano, qué comprobación falla cada uno o qué valor por defecto aplica. Cerca del final, `request_tool_call_from_app` muestra dos puertas independientes: una llamada contra `export_sales_report` es rechazada por faltar `"app"` en su visibilidad antes de que el consentimiento se considere siquiera, mientras que una llamada contra `refresh_sales_view` es rechazada cuando se deniega y reenviada con un id fresco cuando se aprueba. Compara las dos entradas `tools/call` para la misma herramienta y confirma que cada petición aún lleva su propio `_meta`, declaración de extensión incluida, sin nada recordado entre ellas.

## Artefacto entregado

`outputs/mcp-apps-review-checklist.md` es una lista de comprobación de revisión de una página: qué confirmar antes de confiar en un recurso `ui://` lo suficiente como para dibujarlo, el mecanismo alternativo que una herramienta con soporte UI debe mantener, y una breve tabla de decisión que asigna el resultado de cada comprobación a dibujar, caer al mecanismo alternativo, o rechazar. Mantenlo junto a las descripciones de herramientas de un servidor cuando una herramienta declare `_meta.ui`.

## Verifícalo

Ejecuta los tests desde el directorio de la lección:

```bash
python3 -m unittest discover code/tests
```

Comprueban las afirmaciones de esta lección: la extensión se negocia solo cuando ambos lados la declaran, la ligazón UI de una herramienta aparece en `tools/list` sin importar quién pregunte, una `visibility` omitida toma por defecto tanto `"model"` como `"app"`, la lista de herramientas propia del agente excluye una herramienta solo-de-app, un host consciente de apps resuelve el recurso a través de exactamente un `resources/read`, un host sin la extensión cae a texto y se salta esa llamada por completo, un recurso con el tipo MIME equivocado es rechazado aunque la lectura misma tenga éxito, un recurso cuya CSP nombra un dominio fuera de la política del host es rechazado y dice qué dominio, `build_csp` construye las directivas correctas desde los dominios declarados y cae al valor restrictivo por defecto cuando `csp` se omite, los permisos otorgados nunca exceden la política propia del host, una llamada a herramienta iniciada por la app y denegada nunca se transmite, una aprobada se reenvía con un id fresco, una llamada contra una herramienta cuya visibilidad excluye `"app"` es rechazada antes de que se pida consentimiento siquiera, un recurso desconocido es un error de protocolo, y cada resultado cacheable lleva `ttlMs` y `cacheScope`. El verificador de mensajes del protocolo del repositorio también valida la transcripción de la lección contra las reglas 2026-07-28:

```bash
python3 scripts/check_mcpa_wire.py certifications/mcpa/lessons/31-mcp-apps
```

## Conexión con el proyecto final

El intercambio de extremo a extremo del proyecto final puede incluir una herramienta con soporte UI entre sus llamadas, y toda pregunta que esta lección plantea aún aplica ahí: ¿se negoció realmente la extensión en esta petición, lleva el recurso obtenido el mime type exacto antes de que nada se renderice, y una llamada iniciada por la app aún cruza la misma puerta de consentimiento que el proyecto final ya impone para cada otra invocación de herramienta?

## Términos clave

| Término | Significado |
|------|---------|
| MCP Apps | La extensión opcional que deja que una herramienta apunte a una interfaz HTML interactiva que el host renderiza |
| `io.modelcontextprotocol/ui` | El identificador de extensión que cliente y servidor declaran para negociar MCP Apps |
| `ui://` | El esquema URI reservado para el recurso UI de una app |
| `_meta.ui.resourceUri` | El campo en la definición de una herramienta que apunta a su recurso `ui://` |
| `text/html;profile=mcp-app` | El tipo MIME exacto que marca un recurso obtenido como una app que se puede dibujar |
| `_meta.ui.csp` | Un objeto de listas de dominios opcionales (`connectDomains`, `resourceDomains`, `frameDomains`, `baseUriDomains`) desde el que un host construye su Content Security Policy |
| `_meta.ui.permissions` | Un objeto de banderas de objeto vacío opcionales (`camera`, `microphone`, `geolocation`, `clipboardWrite`) que un host puede honrar |
| `visibility` | El array `_meta.ui` de una herramienta, `["model", "app"]` por defecto, que empareja por separado la lista de herramientas del agente y las peticiones `tools/call` propias de una app |
| Iframe aislado | El frame aislado dentro del cual un host renderiza una app, sin acceso directo a la página del host |
| Proxy aislado | El intermediario de origen diferente que un host web MUST usar entre él y una vista dibujada |
| Bridge app-a-host | El dialecto JSON-RPC sobre `postMessage` que usan una app y su host, separado de la comunicación entre cliente y servidor |
| Recurso de reserva a texto | El resultado `content` simple que una herramienta con soporte UI aún devuelve para un host sin la extensión |

## Lecturas adicionales

- [MCP Apps overview](https://modelcontextprotocol.io/extensions/apps/overview)
- [Build an MCP App](https://modelcontextprotocol.io/extensions/apps/build)
- [SEP-1865: MCP Apps, Interactive User Interfaces for MCP](https://modelcontextprotocol.io/seps/1865-mcp-apps-interactive-user-interfaces-for-mcp)
- [MCP Apps specification, 2026-01-26](https://github.com/modelcontextprotocol/ext-apps/blob/main/specification/2026-01-26/apps.mdx)
- `certifications/mcpa/research/mcp-2026-07-28-brief.md`, sección 14
- `phases/13-tools-and-protocols/14-mcp-apps`, que construye un servidor completo de petición-y-recurso y un adaptador Streamable HTTP más estricto alrededor de la misma extensión