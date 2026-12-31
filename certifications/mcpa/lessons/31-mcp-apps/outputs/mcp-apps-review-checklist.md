---
description: Una referencia de una página para revisar una herramienta con UI antes de que un host la muestre en su interfaz, alineada a MCP 2026-07-28 y a la especificación MCP Apps (2026-01-26).
---

# Lista de comprobación de revisión de MCP Apps

Una referencia de una página para revisar una herramienta con UI antes de que un host la muestre en su interfaz, alineada a MCP 2026-07-28 y a la especificación MCP Apps (2026-01-26).

## Antes de confiar en un recurso `ui://`

- La extensión se negoció en esta petición: el cliente declaró `io.modelcontextprotocol/ui` en `io.modelcontextprotocol/clientCapabilities.extensions`, y el servidor nombró el mismo identificador en `capabilities.extensions` de `server/discover`.
- La definición de la herramienta lleva `_meta.ui.resourceUri`, y ese campo, como el resto de la definición de la herramienta, no cambia según quién pregunte.
- El `_meta.ui.visibility` de la herramienta (por defecto `["model", "app"]` si se omite) decide quién puede alcanzarla: quita `"model"` y la lista de herramientas del agente nunca debe mostrarla; quita `"app"` y el host debe rechazar un `tools/call` que la propia app intente dirigirle. Una llamada entre servidores a una herramienta solo de app siempre se bloquea.
- El recurso se descargó mediante un `resources/read` ordinario, no mediante un método especial; nada en la red base descarga un recurso `ui://` de otra forma.
- El `mimeType` del resultado es exactamente `text/html;profile=mcp-app`. `text/html` a secas, con o sin parámetro `charset`, no es una app renderizable, por muy bien formado que esté el marcado. Este es un MUST duro, no una elección de política.
- El `_meta.ui.csp` del resultado es un objeto, no una lista: `connectDomains`, `resourceDomains`, `frameDomains` y `baseUriDomains`, cada uno un array opcional de orígenes. El host MUST construir su Content Security Policy a partir de exactamente esos dominios y MUST NOT permitir uno que el recurso nunca declaró; MAY restringir además lo que de verdad concede como política propia. Omite `csp` por completo y el host MUST recurrir a un valor por defecto restrictivo (sin conexiones salientes, solo scripts y estilos del mismo origen); omite `frameDomains` y `frame-src` es `'none'`; omite `baseUriDomains` y `base-uri` es `'self'`.
- Las `_meta.ui.permissions` del resultado son un objeto de banderas de objeto vacío: `camera`, `microphone`, `geolocation`, `clipboardWrite`. El host MAY conceder cualquiera de ellas mediante el atributo `allow` del iframe; nunca está obligado, y una concesión ausente no es motivo para rechazar el recurso. Una app bien construida SHOULD NOT suponer que un permiso solicitado se concedió.
- El resultado lleva `ttlMs` y `cacheScope`, y una lectura con alcance privado nunca se reutiliza en un contexto de autorización distinto.

## Renderizado y el puente

- La app se renderiza dentro de un iframe en sandbox que el host controla. No puede leer las cookies, el almacenamiento local ni el DOM de la página del host, y no puede navegar la página padre.
- Si el host es una página web, MUST NOT hablar con la vista directamente: envuelve la vista en un proxy en sandbox en un origen distinto del propio del host, y ese proxy es el que reenvía los mensajes del puente en ambas direcciones.
- Toda la comunicación de app a host cruza un dialecto JSON-RPC por `postMessage`, separado de la conexión cliente-servidor: algunos nombres de método se comparten (`tools/call`), la mayoría son nuevos con prefijo `ui/` (`ui/initialize`).
- Ese handshake del puente no es la petición `initialize` eliminada del protocolo del núcleo. Configura el canal de un iframe hacia su marco host; no negocia una versión de protocolo ni crea una sesión.
- Una llamada a herramienta iniciada por la app debe superar dos puertas independientes antes de llegar al servidor: la `visibility` de la herramienta objetivo debe incluir `"app"`, y debe darse el consentimiento propio del host. Cualquiera de las dos puertas sola puede detenerla. Una llamada reenviada es un `tools/call` ordinario con un id nuevo y el `_meta` completo.

## Respaldo

- Una herramienta con UI sigue devolviendo una respuesta `content` de texto útil en cada `tools/call`, independientemente de si la extensión se declaró alguna vez.
- Un host que no admite la extensión nunca lee el recurso `ui://`; usa el contenido de texto de la herramienta como lo haría con cualquier otra herramienta.
- La regla general de extensiones se aplica aquí como en todo lo demás: el lado sin soporte retrocede al comportamiento del núcleo en lugar de que la petición falle de plano.

## Tabla de decisión

| Comprobación | Pasa | Falla |
|-------|--------|-------|
| Extensión negociada en esta petición | Continuar a la descarga del recurso | Usar el contenido de texto de la herramienta; nunca descargar el recurso |
| La `visibility` de la herramienta incluye al llamador (`model` o `app`) | Continuar (el agente la ve, o la app puede llamarla) | La lista de herramientas del agente la omite, o la llamada de la app se rechaza |
| `mimeType` es `text/html;profile=mcp-app` | Continuar a la construcción de la CSP | Tratar como recurso ordinario, no como app; recurrir al texto |
| Todo dominio de CSP declarado está dentro de la política del host | Renderizar con una CSP construida a partir de los dominios declarados | Recurrir al texto, como cuestión de política del host, no como fallo de protocolo |
| `permissions` solicitados | Conceder el subconjunto que permite la política del host; renderizar de todos modos | Nunca como motivo para rechazar el recurso |
| La llamada a herramienta iniciada por la app tiene visibility y consentimiento | Reenviar como un `tools/call` ordinario | No reenviar; nada llega al servidor |

## Recuerda para el examen

- El identificador de la extensión es `io.modelcontextprotocol/ui`, negociado por petición como toda otra extensión, nunca una vez por conexión.
- `_meta.ui.csp` es un objeto de claves de lista de dominios, no un array plano; `_meta.ui.permissions` es un objeto de banderas de objeto vacío, no una lista de cadenas.
- Un tipo mime incorrecto es un incumplimiento duro de MUST; un dominio de CSP fuera de política es el host ejerciendo su propia facultad de restringir más, no un rechazo mandado por la especificación; una concesión de permiso ausente nunca bloquea el renderizado en absoluto.
- `visibility` vale `["model", "app"]` por defecto; quitar cualquiera de los dos nombres condiciona a un llamador distinto, y las llamadas entre servidores a herramientas solo de app siempre se bloquean.
- `ui/initialize` forma parte del puente de app a host, no de la petición `initialize` eliminada del núcleo, y un host web solo llega a la vista a través de un proxy en sandbox intermedio y de otro origen.

Fuente: `certifications/mcpa/research/mcp-2026-07-28-brief.md`, sección 14, y la especificación MCP Apps (2026-01-26).
