# El marco de extensiones

> Una extensión es una capacidad que ninguno de los dos lados está obligado a soportar: nombrada con un prefijo de proveedor obligatorio, declarada fresca en los metadatos de cada petición, y segura de ignorar, para que el protocolo central nunca tenga que crecer para encajar la idea de un proveedor.

**Tipo:** Referencia
**Idiomas:** Python
**Prerequisitos:** Lección 29
**Tiempo:** ~45 minutos

## Objetivos de aprendizaje

- Identificar un identificador de extensión bien formado por su prefijo de proveedor obligatorio, y nombrar uno oficial real y uno real de terceros
- Explicar dónde declara un cliente soporte de extensiones y dónde declara un servidor las suyas, y por qué ambas viven en el `_meta` por petición en vez de en un intercambio inicial de una sola vez
- Calcular el conjunto de extensiones activas para una petición a partir de lo que el cliente pide y lo que el servidor realmente soporta
- Aplicar degradación elegante: caer al comportamiento central para una extensión opcional, y rechazar una petición que necesita una obligatoria que los dos lados nunca activaron a la vez
- Trazar el ciclo de vida de una extensión desde una SEP de Extensions Track a través de un repositorio experimental hasta un identificador oficial, y decir qué fuerza un identificador nuevo

## El problema

La especificación central de MCP tiene que seguir siendo algo que toda implementación pueda soportar completamente, la misma garantía que deja a cualquier cliente descubrir y manejar cualquier servidor que nunca ha visto. Los despliegues reales quieren cosas que el núcleo nunca iba a estandarizar para todos: una herramienta que dibuje un gráfico interactivo en vez de un muro de texto, una manera de entregar un trabajo lento y sondearlo después, autenticación máquina a máquina que nunca involucra un navegador, una manera de publicar guiones reutilizables en vez de herramientas de un solo uso. Si el núcleo absorbiera cada una de estas, la especificación nunca dejaría de crecer, y un servidor construido hace dos años se quedaría en silencio de ser una implementación completa de MCP el día en que la especificación añadiera una característica que nunca pidió y nunca necesitó.

Inventar estas capacidades sin una convención compartida es peor que no tenerlas. Dos proveedores resolviendo el mismo problema, digamos dejar que un servidor renderice una UI, elegirían nombres de campo `_meta` diferentes, un cliente no tendría manera confiable de preguntarle a un servidor si entiende un campo dado, y un revisor de seguridad no tendría un solo lugar donde buscar qué debería significar incluso ese campo.

El fallo concreto se ve así: un equipo de servidores quiere que una herramienta devuelva una respuesta más rica cuando quien llama puede usarla, pero nada en la spec base les dice cómo publicitar esa riqueza para que un cliente más antiguo no se ahogue en campos que nunca ha visto, y un equipo de clientes quiere saber, antes de moldear una petición alrededor de una característica que leyó en algún lugar, si este servidor particular, en esta llamada particular, realmente la implementa.

## El concepto

Una extensión MCP es una adición opcional a la especificación: una capacidad más allá del protocolo central que cualquiera de los dos lados puede o no implementar, nombrada de manera que proveedores no relacionados nunca colisionen. Su identificador tiene la forma `{vendor-prefix}/{extension-name}`, y el prefijo no es opcional: el formato sigue la misma regla que las claves `_meta`, excepto que aquí el prefijo es requerido. Las extensiones oficiales, las que MCP mismo mantiene, usan el prefijo `io.modelcontextprotocol`, por ejemplo `io.modelcontextprotocol/oauth-client-credentials`. Cualquiera más construyendo una extensión se espera que use un nombre de dominio invertido que realmente controle, la misma convención que usan los paquetes Java, así que una empresa dueña de example.com publicaría `com.example/my-extension`. Una palabra suelta sin barra en ella no es un identificador de extensión válido en absoluto; nada puede negociararlo, porque no hay prefijo que distinga dos proveedores.

Ambos lados publicitan soporte de extensiones de la manera en que publicitan todo lo demás en esta revisión: como dato adjunto al mensaje, nunca como un paso de configuración de una sola vez. Un cliente declara las extensiones que quiere para una llamada dada dentro de los metadatos propios de esa petición, bajo `_meta["io.modelcontextprotocol/clientCapabilities"].extensions`, un mapa de identificador a objeto de ajustes:

```json
{
  "jsonrpc": "2.0",
  "id": 7,
  "method": "tools/call",
  "params": {
    "name": "get_weather",
    "arguments": {"location": "New York"},
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientCapabilities": {
        "extensions": {
          "io.modelcontextprotocol/ui": {"mimeTypes": ["text/html;profile=mcp-app"]}
        }
      }
    }
  }
}
```

Un servidor declara qué extensiones implementa dentro de su resultado `server/discover`, bajo `capabilities.extensions`, la misma forma:

```json
{
  "jsonrpc": "2.0",
  "id": 7,
  "result": {
    "resultType": "complete",
    "supportedVersions": ["2026-07-28"],
    "capabilities": {
      "tools": {},
      "extensions": {"io.modelcontextprotocol/ui": {}}
    },
    "ttlMs": 3600000,
    "cacheScope": "public"
  }
}
```

Un objeto de ajustes vacío, `{}`, es una declaración completa y válida: significa que la extensión está soportada sin nada que configurar. Uno poblado lleva la configuración de grano fino que esa extensión específica define, como la lista `mimeTypes` de arriba. Como esto viaja en `_meta` y se reenvía en cada llamada, nada declarado en una petición se transfiere a la siguiente; ese es el mismo sin estado que gobierna la versión de protocolo y toda otra capacidad por petición, no un caso especial inventado para extensiones.

Una extensión está activa para una llamada dada solo cuando ambos lados la nombran: el cliente la pidió en esta petición, y las capacidades del propio servidor dicen que la implementa. Calcular ese conjunto es una intersección de dos mapas por identificador, y un identificador mal formado, uno al que le falta su prefijo obligatorio, nunca pertenece al resultado incluso si de algún modo aparece en ambos lados; validar la forma de un identificador es parte de calcular el conjunto activo, no un paso separado que puedas saltarte.

Lo que pasa después depende de si la extensión era opcional u obligatoria para esa llamada particular. Si es opcional, una mejora superpuesta a un comportamiento que ya funciona, el lado que la soporta cae al comportamiento central cuando el otro lado no lo hace: una herramienta que puede dibujar un tablero interactivo aún devuelve contenido de texto significativo para un cliente que nunca declaró la extensión UI. Si la extensión es obligatoria para esa llamada, una operación sin comportamiento central significativo, como entregar de vuelta un identificador de trabajo duradero que un cliente no puede sondear sin ella, la petición es rechazada en vez de respondida a medias. El rechazo reutiliza la misma puerta de capacidades que introdujo la lección 07 para cualquier capacidad de cliente faltante: `MissingRequiredClientCapabilityError`, `-32021`, su `data.requiredCapabilities` nombrando exactamente qué extensión necesitaba la llamada, con forma `{"extensions": {"<identifier>": {}}}`. Nada de este error es maquinaria específica de extensiones; es la puerta ordinaria de capacidades por petición, aplicada a un identificador de extensión en vez de a uno central. Las extensiones también son opt-in en ambos lados: nunca se le requiere a un SDK implementar ninguna extensión para reclamar conformidad plena con el protocolo, y donde sí implementa una, la envía deshabilitada hasta que el desarrollador la active explícitamente.

Una extensión no entra en la especificación de la manera en que lo hace una característica central. Empieza como un tipo de SEP distinto, una SEP de Extensions Track, en el repositorio principal de MCP, y a diferencia de una SEP de Standards Track debe tener ya una implementación de referencia funcional en un SDK oficial antes de que los Core Maintainers la revisen siquiera. Una vez aprobada, su especificación vive en un repositorio de extensión dentro de la organización GitHub modelcontextprotocol, nombrado con un prefijo `ext-`, como `ext-auth` para las extensiones de autorización o `ext-apps` para MCP Apps; los responsables del núcleo conservan la autoridad última sobre todo lo publicado ahí, pero los cambios del día a día están delegados a los responsables propios de ese repositorio y no necesitan revisión del núcleo adicional. Un grupo de trabajo o un grupo de interés también puede incubar una idea antes de que esté lista siquiera para una SEP, dentro de un repositorio nombrado con un prefijo `experimental-ext-` en cambio, claramente marcado como no oficial para que nadie confunda prototipado con un compromiso; los responsables del núcleo aún pueden archivar o retirar uno de estos a su propia discreción.

Las extensiones versionan de forma independiente del protocolo central y entre sí, y un lanzamiento nuevo de extensión no necesita revisión del núcleo en absoluto. La única regla dura gobierna un cambio disruptivo: remover o renombrar un campo, cambiar el tipo de un campo, cambiar lo que significa un comportamiento existente, o añadir un campo requerido nuevo. Ninguna de esas puede lanzarse bajo el identificador viejo. La extensión consigue uno nuevo en cambio, típicamente con sufijo, `io.modelcontextprotocol/my-extension-v2`, para que una implementación que aún declara el identificador viejo siga consiguiendo el comportamiento viejo, sin modificar, en vez de romperse en silencio. Un campo opcional nuevo, o un marcador de versión dentro del objeto de ajustes, no es un cambio disruptivo y no necesita un identificador nuevo.

Hoy existen cuatro familias de extensiones oficiales. Tasks (`io.modelcontextprotocol/tasks`, SEP-2663) es el identificador de trabajo duradero de la lección 21: un servidor responde una petición con una tarea en vez de bloquear, y el cliente la sondea. MCP Apps (`io.modelcontextprotocol/ui`, SEP-1865) deja que una herramienta apunte a una interfaz que se puede dibujar de forma aislada en vez de solo texto, cubierta a continuación. Skills over MCP (`io.modelcontextprotocol/skills`, SEP-2640) deja que un servidor publique instrucciones de flujo reutilizables que un cliente puede descubrir y leer a través de la primitiva de recursos que ya tiene. Leer el `SKILL.md` de una skill a través de `resources/read` solo recupera texto: la extensión trata el contenido de la skill como entrada no confiable, deja a política explícita del usuario si una skill se carga en el contexto del modelo o no, dice a los hosts que dejen inspeccionar a los usuarios una skill antes de cargarla, e ignora el frontmatter que ensancha permisos como `allowed-tools` en skills servidas por MCP a menos que el usuario haya aprobado esa concesión. Las extensiones de autorización, publicadas desde el repositorio `ext-auth`, añaden el flujo de client credentials de OAuth y un marco de autorización gestionada por la empresa encima del modelo de autorización central. Como el soporte de cada una de estas es opt-in e independiente por cliente, el sitio de extensiones mantiene una matriz viva de qué cliente implementa cuál; consúltala antes de que un diseño se apoye en que una extensión específica esté ahí. Una pasarela sentada entre un cliente real y un servidor de origen es ella misma un cliente hacia ese servidor de origen, y tiene que decidir de forma independiente qué declarar en vez de reenviar lo que sea que el llamador original declarara; publicitar una extensión que la pasarela no puede mediar correctamente de verdad es peor que no publicitarla en absoluto.

Antes de esta revisión, una extensión se declaraba una sola vez, dentro de `capabilities.extensions` de la petición `initialize` y se devolvía en eco una sola vez en la respuesta `initialize`, y se suponía que esa única declaración sostenía para el resto de la conexión; el texto histórico propio de SEP-2133, preservado como registro de lo que se lanzó en ese momento, aún muestra esa forma. 2026-07-28 no tiene intercambio inicial que dure toda la conexión ni lugar donde sostener una declaración a través de llamadas, así que esa suposición no se transfiere. La declaración ahora viaja en `_meta` en cada petición, y un servidor no debe asumir que el soporte de extensiones de un cliente en esta llamada coincide con lo que declaró, o con lo que cualquier otro cliente haya declarado jamás, en una anterior.

```figure
mcpa-30-extension-negotiation
```

## Laboratorio interactivo

La figura pone las extensiones declaradas por el cliente y las declaradas por el servidor lado a lado. Un identificador, `com.example/priority-routing`, aparece en ambas cajas y converge en la caja activa del medio: esta llamada consigue el comportamiento mejorado. `io.modelcontextprotocol/ui` aparece solo del lado del cliente y `io.modelcontextprotocol/tasks` solo del lado del servidor; ninguno converge, porque la negociación necesita que ambos lados nombren el mismo identificador. Debajo, los tres resultados se alinean con la sección del concepto: una extensión opcional que ambos lados declaran se activa y enriquece la respuesta, una extensión opcional que solo un lado declara cae al comportamiento central, y una extensión obligatoria que nunca se activa en ambos lados es rechazada con `-32021` nombrando exactamente lo que faltó.

## Laboratorio de práctica

Abre `code/main.py`. `negotiate_extensions` es todo el mecanismo en una función: recorre las extensiones declaradas por el cliente, conserva solo las que están bien formadas y que el servidor también lista en su propio mapa `extensions`, y devuelve esa intersección emparejada con el objeto de ajustes del cliente. Dos herramientas se sientan encima de ella. `summarize_incidents` trata `com.example/priority-routing` como opcional: llamada sin nada declarado devuelve un "3 open incidents" simple; llamada con la extensión declarada como objeto de ajustes vacío aún se activa, con el nivel "standard" por defecto, que es exactamente cómo se ve `{}` significando soportado sin ajustes en la práctica; llamada con `{"tier": "gold"}` la misma herramienta ordena para ese nivel en cambio. `export_dataset` trata `com.example/bulk-export` como obligatoria: llamada sin ella declarada, el servidor ni siquiera mira los argumentos, responde de inmediato con `-32021` y `data.requiredCapabilities` nombrando la extensión; llamada con ella declarada, la misma llamada completa normalmente.

```bash
python3 code/main.py
```

Ejecútalo y sigue los ocho intercambios en orden. El séptimo declara un identificador inventado, `no-slash-here`, junto con uno válido; obsérvalo ser descartado en silencio de la negociación mientras el válido aún se activa, que es exactamente lo que `is_well_formed_extension_id` está ahí para garantizar incluso cuando nada más de la petición se ve mal. Intenta añadir una tercera herramienta que requiera dos extensiones a la vez, y mira cuál de las faltantes reporta `_call` primero.

## Artefacto entregado

`outputs/extension-negotiation-guide.md` recoge el formato del identificador, dónde vive la declaración de cada lado en los mensajes, una tabla de decisión de tres filas para opcional-y-activa, opcional-y-cayendo-al-núcleo, y obligatoria-y-rechazada, la lista de comprobación del ciclo de vida desde una SEP hasta un repositorio `ext-`, y el roster de extensiones oficiales con el identificador real de cada una, citando todos el brief.

## Verifícalo

Ejecuta los tests desde el directorio de la lección:

```bash
python3 -m unittest discover code/tests
```

Comprueban las afirmaciones de esta lección: que un identificador oficial real y un identificador real de terceros ambos validan mientras que una palabra pelada sin prefijo no, que la negociación es la intersección de lo que el cliente pide y lo que el servidor realmente soporta, que una extensión opcional cae a un resultado simple cuando nunca se activa, que un objeto de ajustes vacío aún cuenta como soportado mientras que uno poblado configura el comportamiento, que una extensión obligatoria dejada sin declarar es rechazada con `-32021` nombrándola en `data.requiredCapabilities` mientras que declararla deja que la misma llamada complete, que un identificador mal formado presente en ambos lados aún nunca se activa, y que `server/discover` publicita las extensiones del servidor con pistas de caché reales. El verificador de mensajes del protocolo del repositorio también valida la transcripción de la lección contra las reglas 2026-07-28:

```bash
python3 scripts/check_mcpa_wire.py certifications/mcpa/lessons/30-the-extensions-framework
```

## Conexión con el proyecto final

El ecosistema de herramientas del proyecto final tiene que justificar cada elección de diseño contra la especificación base, y una extensión es una de las elecciones que tiene que justificar correctamente: si un comportamiento pertenece a la respuesta central de una herramienta o detrás de una extensión que quien llama podría no tener, y cómo se ve el mecanismo alternativo cuando no la tiene. Recurre al cálculo del conjunto activo de esta lección y a su rechazo `-32021` siempre que el servidor del proyecto final ofrezca algo más allá de las tres primitivas centrales, y recurre a las reglas del ciclo de vida siempre que tenga que explicar por qué un comportamiento que quiere no se añade simplemente a la especificación central directamente.

## Términos clave

| Término | Significado |
|------|---------|
| Extensión | Una adición opcional a MCP más allá del protocolo central, identificada por `{vendor-prefix}/{extension-name}` |
| Prefijo de proveedor | El namespace obligatorio en un identificador de extensión; `io.modelcontextprotocol` para extensiones oficiales, un dominio invertido para todos los demás |
| Objeto de ajustes | El valor de configuración por extensión en una declaración de capacidades; `{}` significa soportado sin nada que configurar |
| Conjunto de extensiones activas | Los identificadores que una petición dada negoció realmente: presentes tanto en las capacidades declaradas del cliente como en las del servidor |
| Degradación elegante | Caer al comportamiento central cuando una extensión opcional no está activa en ambos lados, en vez de fallar la petición |
| `MissingRequiredClientCapabilityError` | `-32021`, devuelto cuando una llamada necesita una extensión, o cualquier capacidad, que el `clientCapabilities` de esta petición no declaró |
| Repositorio de extensión | Un repositorio en la organización GitHub modelcontextprotocol con prefijo `ext-`, que sostiene una o más extensiones oficiales |
| Extensión experimental | Una extensión en incubación en un repositorio `experimental-ext-`, ligada a un grupo de trabajo o de interés, aún no una SEP oficial |

## Lecturas adicionales

- [MCP Extensions Overview](https://modelcontextprotocol.io/extensions/overview)
- [SEP-2133: Extensions](https://modelcontextprotocol.io/seps/2133-extensions)
- [Extension Negotiation, MCP versioning](https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning#extension-negotiation)
- `certifications/mcpa/research/mcp-2026-07-28-brief.md`, sección 14
- `phases/13-tools-and-protocols/17-mcp-gateways-and-registries`, que trabaja la negociación de capacidades por petición desde el punto de vista de una pasarela