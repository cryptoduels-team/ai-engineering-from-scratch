# Cómo localizar un servidor, dirigirle solicitudes y evaluar su fiabilidad

> Un nombre en el registro es una afirmación sobre quién publicó un servidor, no una garantía sobre lo que hace. Una pasarela decide si una petición puede llegar a ese servidor en absoluto. El nivel de un SDK dice cuánto del protocolo su implementación realmente habla. Tres preguntas separadas, tres respuestas separadas.

**Tipo:** Referencia
**Idiomas:** Python
**Prerequisitos:** Lección 31
**Tiempo:** ~45 minutos

## Objetivos de aprendizaje

- Explicar qué almacena el MCP Registry y qué almacena deliberadamente no, por qué solo acepta servidores de acceso público, y por qué es actualmente una superficie de vista previa
- Verificar el namespace de DNS inverso de un servidor de la manera en que lo hace el registro, a través de autenticación por GitHub o por dominio, y separar eso de la prueba de propiedad que comprueba un registro de paquetes
- Leer los packages y remotes de una entrada server.json, y explicar por qué su versión de schema es independiente de la versión de protocolo que el servidor realmente habla en tiempo de ejecución
- Explicar de qué es responsable una pasarela sin estado: validar Mcp-Method y Mcp-Name contra el cuerpo de la petición, enrutar por ese par de encabezados, y respetar cacheScope en vez de inventarse su propia autoridad de caché
- Usar el nivel de conformidad de un SDK como señal de portabilidad y confianza, y explicar cómo se gana un nivel y cómo se puede perder

## El problema

Un equipo decide añadir un servidor MCP de terceros a un asistente interno. Aparecen de inmediato tres preguntas separadas, y no comparten respuesta. ¿Dónde encuentra el equipo un servidor candidato, y cómo saben el nombre bajo el que publica realmente pertenece a la empresa que dice ser, en vez de a quien tecleara ese nombre en un formulario primero? Una vez aprobado el servidor, ¿cómo llega cada cliente interno a él por una sola puerta frontal, con un solo lugar para imponer quién puede llamar qué, sin que esa puerta frontal se convierta en un segundo parser que tiene que entender completamente cada cuerpo de petición solo para enrutarlo? Una vez que el equipo está listo para construir su propio servidor en vez de solo consumir uno, ¿sobre qué SDK es seguro construir, dado que el protocolo mismo se ha movido cuatro veces en dos años?

Esas tres preguntas se corresponden con tres piezas diferentes de infraestructura que se sientan alrededor del protocolo en vez de dentro de él: el MCP Registry, una pasarela, y el sistema de niveles de SDK. Es tentador tratarlos como una cadena de suministro continua, publicar en el registro, enrutar por la pasarela, confiar en el SDK, pero cada capa prueba algo estrecho y diferente, y el examen premia saber exactamente dónde termina la garantía de una capa y empieza la siguiente. El registro prueba quién publicó un nombre. No escanea el código detrás de ese nombre buscando vulnerabilidades, y no ejecuta el servidor para ver si se comporta. Una pasarela prueba que una petición está bien formada y tiene permiso para proceder. No sabe ni avala a quién publicó originalmente el servidor de origen al que está enrutando. El nivel de un SDK es una señal de mantenimiento y completitud sobre una implementación. No dice nada sobre ningún servidor particular construido con ese SDK, ni nada sobre un listado publicado específico. Confundir estas tres es exactamente el tipo de pregunta de escenario para el que está construido el dominio Use Cases and Ecosystem.

## El concepto

### El registro: metadatos, no código

El MCP Registry es el índice de metadatos oficial y centralmente hospedado para servidores MCP de acceso público, y es explícitamente una vista previa: sus responsables advierten que pueden ocurrir cambios disruptivos o reinos de datos antes de que alcance la disponibilidad general. Lo que almacena es un documento `server.json` por versión publicada: un nombre de DNS inverso, un título y una descripción, una cadena de versión, y o un array `packages`, un array `remotes`, o ambos. El registro nunca hospeda el servidor mismo. Una entrada `packages` nombra un `registryType` (`npm`, `pypi`, `nuget`, `cargo`, u `oci`, más `mcpb` para un lanzamiento de binario precompilado) y un `identifier` que un registro de paquetes como npm, PyPI o Docker Hub realmente sirve. Una entrada `remotes` nombra un transporte, `streamable-http` o el `sse` obsoleto, y una URL a la que el servidor responde directamente, opcionalmente con `variables` para plantillas URL multi-inquilino y `headers` para valores que el cliente debe enviar. El registro puede llevar ambos a la vez para que un host elija el camino de instalación que prefiera.

```json
{
  "$schema": "https://static.modelcontextprotocol.io/schemas/2025-12-11/server.schema.json",
  "name": "io.github.acme/weather-mcp",
  "title": "Weather",
  "version": "1.0.0",
  "packages": [
    {"registryType": "npm", "identifier": "@acme/weather-mcp", "version": "1.0.0", "transport": {"type": "stdio"}}
  ],
  "remotes": [
    {"type": "streamable-http", "url": "https://weather.acme.example/mcp"}
  ]
}
```

Nota el campo `$schema`: nombra una revisión de schema, `2025-12-11` en este ejemplo, que describe la forma de `server.json` mismo. Esa fecha no tiene nada que ver con la versión del protocolo MCP, `2026-07-28`, que el servidor en ejecución realmente negocia en el protocolo una vez que un cliente llama `server/discover`. Una entrada de registro puede validar contra una revisión de schema más nueva o más vieja mientras el servidor detrás de ella habla cualquier versión de protocolo que le guste; las dos fechas se rastrean y versionan completamente por separado, y leerlas como el mismo hecho es exactamente el tipo de trampa que monta una pregunta de escenario.

El nombre mismo es el mecanismo de confianza del registro. Los nombres siguen un formato de DNS inverso, `io.github.username/server` o `io.github.orgname/server` para publicadores autenticados por GitHub, o `com.example/server` para un publicador que probó que controla el dominio `example.com`, a través de un registro DNS TXT o un archivo HTTP en una ruta well known. Esta autenticación de namespace es lo que impide que una parte no relacionada publique un servidor nombrado con el nombre de una empresa que no representa: el registro solo acepta una publicación bajo una dada autoridad del publicador que probó que posee esa autoridad, en el momento de la publicación, cada vez. Esa comprobación es separada de la comprobación de propiedad que un registro de paquetes realiza sobre el artefacto subyacente: npm busca un campo `mcpName` en `package.json`, PyPI, NuGet y Cargo buscan una cadena `mcp-name: name` en el README renderizado (Cargo la necesita como texto visible, ya que crates.io elimina los comentarios HTML que PyPI y NuGet preservan), y las imágenes Docker u OCI buscan una etiqueta `io.modelcontextprotocol.server.name`. Dos pruebas separadas, una para el nombre en el registro y otra para el artefacto al que el nombre apunta, ambas tienen que concordar con `server.json` antes de que un listado sea confiable.

El versionado tiene sus propias reglas estrechas que vale la pena saber de memoria. Una cadena de versión debe ser única por publicación e inmutable una vez publicada; el versionado semántico es recomendado y le permite al registro marcar automáticamente un listado como "latest", pero cadenas que parecen un rango de versión en vez de una versión exacta única, `^1.2.3`, `~1.2.3`, `>=1.2.3`, o `1.x`, están prohibidas de plano, porque el registro no tiene manera de resolver un rango a un artefacto. El registro también es deliberadamente estrecho sobre lo que va a listar en absoluto: solo acepta servidores de acceso público, significando que el paquete está en un registro de paquetes público o la URL remota responde en el internet público. Un servidor alcanzable solo dentro de una red privada o de un feed de paquetes privado no puede publicarse aquí; un equipo que necesite eso ejecuta su propio registro implementando la misma interfaz OpenAPI publicada. El escaneo de seguridad se delega hacia afuera, a los registros de paquetes subyacentes y a los agregadores downstream, y la moderación propia del registro es deliberadamente permisiva: elimina contenido ilegal, malware, spam y servidores no funcionales, pero explícitamente no elimina un servidor simplemente por ser de baja calidad, con bugs, vulnerable, o duplicado de otra cosa. Una aplicación host no está destinada a consultar el registro oficial directamente en absoluto; está destinada a consumir un agregador o marketplace downstream, que sondea la API REST de solo lectura del registro en un esquema poco frecuente, mantiene su propia copia, y puede añadir curación, calificaciones, o un escaneo de seguridad propio encima.

### Gateways: enrutando a través del protocolo, no por la confianza

Una pasarela se sienta delante de uno o más servidores MCP de fondo y presenta un solo punto de acceso MCP a cada cliente detrás de ella. Como el núcleo sin estado eliminó las sesiones, una pasarela no necesita fijar un cliente a una réplica de fondo como lo hacía un diseño consciente de sesiones en su día; cualquier instancia sana puede responder cualquier petición autocontenida, la misma garantía que dejó a las réplicas de la lección 04 intercambiar peticiones libremente. Lo que la pasarela sí necesita es una manera rápida de decidir a dónde va una petición y si tiene permitido ir ahí en absoluto, y para eso es exactamente el espejo de encabezados Streamable HTTP de la lección 19. Todo POST lleva `MCP-Protocol-Version`, `Mcp-Method`, y, para `tools/call`, `resources/read` y `prompts/get`, `Mcp-Name`. Una pasarela lee esos encabezados para elegir una ruta y aplicar política sin deserializar y entender completamente primero el cuerpo JSON-RPC en su camino rápido.

Los encabezados son un atajo de enrutamiento, nunca una segunda fuente de verdad. Antes de que una pasarela (o el servidor de origen detrás de ella) trate una petición como válida, tiene que confirmar que los valores de los encabezados concuerdan con los campos correspondientes del cuerpo, `Mcp-Method` contra `method`, `Mcp-Name` contra `params.name` o `params.uri`, `MCP-Protocol-Version` contra `params._meta["io.modelcontextprotocol/protocolVersion"]`. Una discrepancia se rechaza como `HeaderMismatch`, código `-32020`, HTTP `400`, antes de que ocurra ninguna búsqueda de servidor de origen. Saltarse esa comprobación no es un atajo pequeño: una pasarela que enrutara solo por el encabezado y ejecutara por el cuerpo podría ser engañada para registrar y limitar la velocidad de una herramienta mientras una herramienta completamente diferente y más sensible corría de verdad.

```http
POST /mcp HTTP/1.1
MCP-Protocol-Version: 2026-07-28
Mcp-Method: prompts/get
Mcp-Name: lookup_account

{"jsonrpc": "2.0", "id": 7, "method": "tools/call", "params": {"name": "lookup_account", "arguments": {"accountId": "acct-1"}, "_meta": {"io.modelcontextprotocol/protocolVersion": "2026-07-28", "io.modelcontextprotocol/clientCapabilities": {}}}}
```

```json
{"jsonrpc": "2.0", "id": 7, "error": {"code": -32020, "message": "Header mismatch: Mcp-Method", "data": {"headers": ["Mcp-Method"]}}}
```

Las demás responsabilidades de una pasarela siguen todas la misma disciplina de añadir política sin añadir autoridad que el protocolo nunca le otorgó. Impone qué principal puede alcanzar qué servidor de origen y herramienta, y nunca vuelve a emitir un código antiguo de `-32000` a `-32019` ni se inventa uno nuevo dentro de la banda reservada de `-32020` a `-32099` encima de lo que la especificación ya define. Cuando reenvía un resultado cacheable, `server/discover`, `tools/list`, `prompts/list`, `resources/list`, `resources/templates/list` o `resources/read`, pasa `ttlMs` y `cacheScope` sin cambio en vez de quitarlos, porque el cliente que llama depende de esas pistas. El detalle favorito del examen está dentro de `cacheScope` mismo: un resultado `"private"` nunca debe servirse a través de dos llamadores diferentes aunque la petición de otro modo se vea idéntica, mientras que un resultado `"public"` puede compartirse libremente. La caché propia de una pasarela es una optimización superpuesta a la pista del servidor de origen, nunca una autoridad nueva que pueda promover un resultado privado a compartido solo porque eso sería conveniente, y particiona cada entrada privada de caché por el llamador autenticado, nunca solo por la forma de la petición. Por último, una pasarela no es el lugar para terminar el token de un llamador y acuñar o reutilizar uno diferente al llamar aguas arriba; el reenvío directo de token está prohibido por la misma razón por la que está prohibido en cualquier otro lugar del protocolo, cubierto a fondo en la lección 23, y una pasarela que registre o particione entradas de caché por la identidad del llamador aún no debe colocar esa identidad dentro del mensaje JSON-RPC que reenvía al servidor de origen.

### Niveles de SDK: una señal de portabilidad, no un escaneo

Cada servidor o cliente en este currículo está escrito contra algún SDK, y el Sistema de Niveles de SDK es como el ecosistema mide si una versión dada de un SDK es segura sobre la que construir infraestructura de larga vida. El nivel 1 requiere una tasa de aprobación del 100 por ciento en la suite automatizada de conformidad de pruebas, enviar nuevas características de protocolo antes o junto con el siguiente lanzamiento de la especificación, clasificar los issues (confirmarlos y etiquetarlos, no necesariamente arreglarlos) dentro de dos días hábiles, arreglar un fallo de severidad crítica dentro de siete días, al menos una versión estable, no preliminar, con una política de cambios disruptivos documentada, documentación exhaustiva, una política de actualización de dependencias publicada, y una hoja de ruta publicada. El nivel 2 pide 80 por ciento de conformidad, características nuevas dentro de seis meses, clasificación dentro de un mes, arreglos de fallos críticos dentro de dos semanas, un lanzamiento estable, documentación básica, y o un plan hacia el nivel 1 o una razón declarada para quedarse en el nivel 2. El nivel 3 no tiene mínimo sobre nada de esto: SDK experimentales, parcialmente implementados, o estrechamente especializados viven aquí sin ningún compromiso de línea de tiempo en absoluto. Las extensiones como Tasks o MCP Apps nunca son requeridas para ningún nivel; un SDK puede ser una implementación de nivel 1 plenamente conforme del protocolo central mientras simplemente no implementa una extensión dada, ya que las extensiones son opt-in por diseño.

Un nivel no es un certificado de una sola vez. La conformidad se mide continuamente contra el lanzamiento estable actual, y un SDK que falle cualquier prueba de conformidad de forma continua durante cuatro semanas baja del nivel 1 al nivel 2, mientras que uno que falle más del 20 por ciento de las pruebas durante cuatro semanas baja del nivel 2 al nivel 3; los issues sin resolver acumulados durante dos meses también pueden disparar la relegación. Avanzar de nivel corre en la dirección opuesta: los responsables se autoevalúan contra los requisitos publicados, abren un issue con evidencia de apoyo, pasan la suite automatizada de conformidad, y consiguen el visto bueno del grupo de trabajo de SDK. Este es el tejido conectivo de vuelta al argumento de portabilidad N más M de la lección 02. El formato de los mensajes que reclama conformidad no es lo mismo que un SDK realmente implemente correctamente cada comportamiento requerido; un SDK de nivel 2 o nivel 3 podría manejar `_meta` de forma incorrecta en silencio, saltarse un encabezado requerido, o comportarse mal en un reintento MRTR de la lección 14. La portabilidad entre clientes no es una tabla fija memorizada de antemano. Es la combinación de dos cosas comprobadas en tiempo de ejecución y en tiempo de compilación: la declaración de capacidades por petición que un cliente hace en `server/discover` de la lección 07, y el nivel del SDK que realmente está sentado detrás del cliente o servidor en el que te estás apoyando.

```figure
mcpa-32-registry-flow
```

## Laboratorio interactivo

La figura traza un servidor desde la publicación hasta una llamada viva. A la izquierda, un publicador que ha probado la propiedad de un namespace envía un `server.json`, y el registro lo admite solo después de que tanto la comprobación de namespace como la comprobación de solo-público pasen; un agregador sondea el registro en su propio horario y republica hacia aplicaciones host, nunca al revés. A la derecha, la petición de un cliente a una pasarela lleva `Mcp-Method` y `Mcp-Name` junto con el cuerpo; la comprobación encabezado-contra-cuerpo de la pasarela se ramifica de dos maneras, una coincidencia procede al servidor de origen correcto, y una discrepancia se convierte en `-32020` antes de que se toque ningún servidor de origen. Debajo, tres insignias de nivel muestran el mismo porcentaje de conformidad que el código de esta lección codifica como datos. Sigue un nombre desde el borde izquierdo hasta el derecho y nota que nada sobre estar correctamente registrado le da a una petición un tratamiento especial en la pasarela. Esas son dos puertas separadas.

## Laboratorio de práctica

Abre `code/main.py`. `admit_to_registry` modela la comprobación de admisión propia del registro como una pequeña función pura: divide un nombre reclamado en una autoridad y un slug con `split_namespace`, rechaza un namespace que el publicador que llama nunca verificó, rechaza una `visibility` de `"private"`, y rechaza una cadena de versión que `looks_like_version_range` marca. Ejecútalo una vez para un publicador contra su propio namespace verificado y otra para un publicador diferente contra el mismo nombre reclamado, y compara la cadena `reason` cada vez. `resolve_install_target` lee una entrada `packages` o `remotes` de la manera en que lo haría un host decidiendo cómo instalar un servidor. `schema_version_from_url` extrae la fecha de schema de una URL `$schema` para que puedas verla sentada junto a, e independiente de, `PROTOCOL_VERSION`.

La clase `Gateway` es la parte que habla MCP real. `call_tool` y `read_resource` construyen una petición normal, calculan los encabezados que enviaría un cliente Streamable HTTP con `_headers_for`, y enrutan usando `self.routes.get(headers["Mcp-Name"])`, el valor del encabezado mismo, no una segunda lectura del cuerpo, que es todo el propósito de reflejar el nombre en un encabezado en primer lugar. Lee `_validate_headers` y confirma que comprueba los tres campos antes de que nada llegue a un backend. Luego lee `call_tool_with_mismatched_method_header`: cambia solo el encabezado `Mcp-Method` después de construir un cuerpo de petición perfectamente válido, y registra esa entrada envuelta con `"violation"` para que puedas ver exactamente lo que vería un operador de gateway en los mensajes, seguido inmediatamente de la respuesta `-32020` real. Ejecuta el escenario y observa `accounts.read_count` después de que `token-alice` lea un recurso privado dos veces y `token-bob` lea la misma URI una vez: el conteo es dos, no tres, porque la segunda lectura de alice fue un acierto de caché y la de bob no lo fue, prueba de que la caché privada nunca cruzó entre ellos. Compara eso contra `status.read_count` después de que los mismos dos llamadores lean un recurso público: el conteo se queda en uno. Por último, busca la cadena literal `"secret-token-value"` en cada entrada de `gateway.log` después de llamar `call_tool` con ese token; nunca aparece, porque el token existe solo dentro de la lógica de particionado de caché propia del gateway, nunca dentro del mensaje que reenvía.

```bash
python3 code/main.py
```

## Artefacto entregado

`outputs/registry-and-gateway-guide.md` es una referencia de una página: la lista de comprobación de admisión del registro, la decisión entre paquetes y remotos, el orden de validación de encabezados que una pasarela debe imponer antes de enrutar, la regla de cacheScope enunciada como una sola frase que puedas citar en el examen, y la tabla de requisitos de niveles de SDK con sus umbrales de relegación.

## Verifícalo

Ejecuta los tests desde el directorio de la lección:

```bash
python3 -m unittest discover code/tests
```

Comprueban las afirmaciones de esta lección: un publicador es admitido solo bajo un namespace que verificó, una reclamación falsificada contra el namespace de alguien más es rechazada, un servidor con visibilidad privada es rechazado del registro público incluso con un namespace verificado, una cadena de versión que parece un rango está prohibida, la versión de schema de server.json y la versión de protocolo son hechos independientes, `resolve_install_target` prefiere un remoto y cae a un paquete, una llamada de pasarela alcanza el servidor de origen que nombra el encabezado `Mcp-Name`, una discrepancia encabezado-cuerpo vuelve como `-32020` y nunca alcanza el servidor de origen, la caché de un recurso privado nunca cruza dos llamadores diferentes mientras que la de un recurso público se comparte entre ellos, el token de un llamador nunca aparece dentro del mensaje JSON-RPC que la pasarela reenvía, la tabla de niveles de SDK responde exactamente lo que la especificación enuncia, y la regla de relegación solo se dispara tras cuatro semanas continuas de fallo. El verificador de mensajes del protocolo del repositorio también valida la transcripción de la lección contra las reglas 2026-07-28:

```bash
python3 scripts/check_mcpa_wire.py certifications/mcpa/lessons/32-registry-gateways-and-sdk-tiers
```

## Conexión con el proyecto final

El intercambio de extremo a extremo del proyecto final supone un servidor que el candidato podría haber encontrado y en el que confiar plausiblemente antes de que se envíe la primera petición, y esta lección es donde esa confianza se descompone en partes verificables en vez de una sola sensación vaga. Cuando el escenario del proyecto final te pide defender por qué una petición llegó al servidor de origen correcto, estás señalando la misma comprobación encabezado-contra-cuerpo que esta lección construye a mano. Cuando pregunta por qué un resultado en caché fue o no reutilizado, estás citando la misma regla de `cacheScope`. Y cuando pregunta si una implementación dada puede confiarse para hablar toda la superficie 2026-07-28, la respuesta honesta corre a través del nivel de SDK de lo que sea que esté detrás de ella, no a través de la esperanza.

## Términos clave

| Término | Significado |
|------|---------|
| MCP Registry | El índice de metadatos oficial, en etapa de vista previa, de listados server.json de acceso público |
| server.json | El documento de metadatos que almacena una entrada de registro: nombre, versión, y packages o remotes |
| Verificación de namespace | Prueba, vía GitHub o un desafío de dominio, de que un publicador controla la autoridad en un nombre reclamado |
| Agregador | Un consumidor intermedio que sondea la API REST del registro y republica hacia aplicaciones host |
| Subregistro | Un agregador que también implementa la interfaz OpenAPI propia del registro para aplicaciones host |
| Pasarela | Un único punto de acceso MCP delante de uno o más servidores de fondo que enruta e impone política por petición |
| HeaderMismatch | El error `-32020` que devuelve una pasarela o servidor cuando un encabezado reflejado discrepa del cuerpo de la petición |
| cacheScope | La pista `public` o `private` en un resultado cacheable; las entradas privadas nunca deben cruzar llamadores |
| Nivel de SDK | Una calificación de conformidad y mantenimiento (nivel 1, 2 o 3) medida continuamente contra resultados de pruebas |
| Relegación | La regla que baja el nivel de un SDK tras fallo sostenido de conformidad durante cuatro semanas continuas |

## Lecturas adicionales

- [The MCP Registry](https://modelcontextprotocol.io/registry/about)
- [Registry package types](https://modelcontextprotocol.io/registry/package-types)
- [Registry authentication](https://modelcontextprotocol.io/registry/authentication)
- [Registry aggregators](https://modelcontextprotocol.io/registry/registry-aggregators)
- [SDK tiering system](https://modelcontextprotocol.io/community/sdk-tiers)
- `certifications/mcpa/research/mcp-2026-07-28-brief.md`, secciones 9, 10 y 15
- `phases/13-tools-and-protocols/17-mcp-gateways-and-registries`, que construye un motor de política de pasarela completo con más profundidad