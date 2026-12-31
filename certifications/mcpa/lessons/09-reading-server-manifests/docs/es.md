# Cómo revisar el manifiesto de un servidor

> El resultado de discover de un servidor, su lista de herramientas y su entrada de registro son las únicas cosas que sabes de él antes de llamar nada, así que léelos como lees un contrato, porque un valor predeterminado no leído se convierte en una promesa que no pensabas cumplir.

**Tipo:** Referencia
**Idiomas:** Python
**Prerequisitos:** Lección 08
**Tiempo:** ~45 minutos

## Objetivos de aprendizaje

- Leer un resultado de server/discover, una página de tools/list y un server.json de registro como los tres documentos que describen un servidor antes de que se haga ninguna llamada
- Aplicar los valores predeterminados de las anotaciones de herramientas (readOnlyHint false, destructiveHint true, idempotentHint false, openWorldHint true) para ver qué promete realmente una anotación omitida
- Explicar qué implican sobre el comportamiento de un servidor las banderas de capacidad, las marcas x-mcp-header, los iconos y las opciones de cacheScope
- Detectar banderas rojas en un manifiesto: una herramienta destructiva sin anotaciones, un secreto espejado vía x-mcp-header, un cacheScope público sobre texto específico de usuario, e instructions escritas para dirigir al modelo en vez de describirlo
- Parsear el nombre de un server.json de registro en su namespace y enunciar cómo se verificó ese namespace

## El problema

Antes de que un host llame a una herramienta ya conoce tres cosas del servidor: lo que `server/discover` alega soportar, lo que `tools/list` ofrece actualmente, y, si el servidor está publicado, lo que su `server.json` de registro dice sobre quién lo posee. Nada en el protocolo obliga a que ninguno de esos tres documentos sea completo, cauteloso u honesto. Las anotaciones son pistas. Las instructions son prosa auto-declarada. Un nombre de registro vale solo lo confiable que sea el desafío de verificación detrás de él. Un host que añade un servidor sin leer estos documentos está confiando en valores predeterminados y alegaciones que nunca comprobó de verdad.

Esta es una habilidad distinta de escribir un servidor o llamar uno. Se parece más a leer un manifiesto de permisos antes de instalar una app: aún no estás ejecutando nada, estás decidiendo si la forma de lo que se ofrece coincide con lo que un servidor razonable de esta categoría debería ofrecer, y buscas los lugares específicos donde un autor descuidado u hostil cortaría esquinas. Una herramienta sin bloque `annotations` no se salió de la revisión: el cliente está obligado a aplicar los valores predeterminados, y esos valores se inclinan hacia la cautela, no hacia el permiso. Un parámetro espejado en un encabezado HTTP vía `x-mcp-header` es ahora visible para cada proxy y balanceador entre el cliente y el servidor. Un campo `instructions` es texto que el host puede entregar tal cual al modelo. Leer bien un manifiesto significa tratar cada uno de estos como una alegación que verificar, no como un hecho que aceptar.

## El concepto

`server/discover` (de la lección de descubrimiento y negociación de capacidades) es el primer documento: `supportedVersions`, `capabilities`, una cadena `instructions` opcional, y `_meta["io.modelcontextprotocol/serverInfo"]`, todo bajo un envelope cacheable que lleva `ttlMs` y `cacheScope`. Un revisor lee `capabilities` primero. `tools: {listChanged: true}` significa que el servidor notificará a un cliente en escucha cuando su conjunto de herramientas cambie, así que un cliente que nunca se suscribe verá una lista obsoleta pasada su `ttlMs`. `resources: {subscribe: true}` significa que hay actualizaciones de recursos individuales disponibles, no solo cambios de lista. `completions: {}` significa que `completion/complete` está implementado. Un objeto `extensions` lista extensiones de protocolo opcionales y sus ajustes; una clave de extensión presente pero desconocida para el revisor merece consultarse antes de confiar en nada que cambie.

`tools/list` (el contrato de schema de la lección 08) es el segundo documento, y es donde viven la mayoría de las banderas rojas. Cada herramienta lleva `name`, `description`, `inputSchema`, y opcionales `title`, `icons`, `outputSchema` y `annotations`. Las anotaciones son la parte que un revisor no puede saltarse: `readOnlyHint` por defecto false, `destructiveHint` por defecto true y solo significativa cuando `readOnlyHint` es false, `idempotentHint` por defecto false, y `openWorldHint` por defecto true. Lee eso otra vez en la dirección en que realmente funciona: una herramienta que se entrega sin ningún objeto `annotations` es, por los valores por defecto que un cliente debe aplicar, no de solo lectura y destructiva. El silencio no es seguridad aquí. Un revisor que vea una definición de herramienta pelada con un nombre como `delete_account` o `run_report` debería tratarla como destructiva hasta que un `readOnlyHint: true` o `destructiveHint: false` explícito diga lo contrario, porque eso es exactamente lo que la especificación le dice a un cliente conforme suponer. Todo esto es una pista, nunca una garantía: la especificación es explícita en que las anotaciones deben tratarse como no confiables salvo que el servidor mismo sea confiable, así que el trabajo del revisor es notar la alegación, no imponerla.

Los `icons` son metadatos de presentación, pero se traen desde un URI, así que un revisor comprueba que usen `https:` o `data:` y compartan el origen del servidor; un icono SVG puede llevar script ejecutable, así que trátalo como contenido, no como decoración. La propiedad `x-mcp-header`, puesta dentro de una propiedad de schema, espeja el valor de ese argumento en un encabezado HTTP `Mcp-Param-{Name}` para que las pasarelas puedan enrutar por él sin parsear el cuerpo. Tiene restricciones reales: el nombre del encabezado debe ser un token de nombre de campo HTTP válido sin espacios ni caracteres de control, debe ser único sin distinción de mayúsculas dentro del schema de una herramienta, y solo puede aplicarse a tipos primitivos, nunca `number`. Un cliente en Streamable HTTP debe descartar del resultado de `tools/list` una herramienta cuyo valor de `x-mcp-header` rompa cualquiera de estas reglas en vez de ignorar la anotación en silencio. Aparte de la sintaxis, un revisor comprueba qué se está espejando: la especificación advierte a los servidores que no marquen así una contraseña, una clave de API, un token u otro secreto, porque los valores de los encabezados son visibles para cada intermediario, no solo para el servidor de destino.

Tanto `server/discover` como `tools/list` son resultados cacheables, lo que significa que cada respuesta completa debe llevar `ttlMs` y `cacheScope` de `public` o `private`. `cacheScope` es una pista sobre quién puede compartir una copia cacheada, no un control de acceso: `public` significa que los mismos bytes pueden servirse a la búsqueda de caché de un llamador distinto, `private` significa que no pueden cruzar una frontera de autorización. Un revisor lee las descripciones de herramientas y las `instructions` de discover contra el scope declarado: texto que se lee como si describiera los datos de un llamador (su cuenta, su saldo, el usuario actual) emparejado con `cacheScope: "public"` es un riesgo real, porque una capa de caché que tome el alcance en serio entregará encantadamente la lista personalizada de un usuario al siguiente llamador que pregunte.

`instructions` merece su propia lectura. Existe para ayudar a un modelo a usar bien el servidor, y es tan auto-declarada como `serverInfo`, nunca verificada por el protocolo. Unas instructions ordinarias describen el servidor: qué hace, cuándo preferir una herramienta sobre otra, qué unidades espera. Unas instructions escritas como comandos dirigidos al modelo mismo, diciéndole que ignore la guía previa, que llame siempre primero a una herramienta particular, o que oculte algo al usuario, ya no describen el servidor. Esa es la forma de una inyección de prompt entregada a través de un canal en el que el cliente probablemente confía por defecto, y un revisor debería tratarla con exactamente la misma sospecha que una instrucción inyectada encontrada dentro de un resultado de herramienta.

El tercer documento vive fuera del protocolo de mensajes por completo: un `server.json` de registro. Su campo `name` sigue un patrón reverse-DNS, `io.github.username/server-name` o `com.example/server-name`, y el MCP Registry solo acepta un nombre después de que el editor pruebe la propiedad de la cuenta de GitHub o del dominio detrás de él mediante un desafío de verificación. Un nombre sin `/` no tiene namespace en absoluto, lo que significa que ninguna propiedad fue, o pudo haber sido, verificada contra él: un revisor debería tratarlo exactamente igual que un paquete sin firmar. `packages` y `remotes` describen cómo ejecutar el servidor (un paquete npm, PyPI, NuGet, Cargo, MCPB u OCI, o una URL remota Streamable HTTP o SSE), y cada tipo de paquete tiene su propia prueba de propiedad, como un campo `mcpName` en `package.json` o un marcador oculto `mcp-name:` en un README. El registro mismo no escanea el código de servidores buscando vulnerabilidades; lo delega a los registros de paquetes subyacentes y a los agregadores intermedios, así que la verificación de namespace es la única garantía en la que un revisor puede apoyarse dentro del registro.

```figure
mcpa-09-manifest-anatomy
```

## Laboratorio interactivo

La figura dispone los tres documentos lado a lado: un resultado de `server/discover` con sus capacidades e instructions, una entrada de `tools/list` con sus anotaciones y una marca `x-mcp-header`, y un `server.json` de registro con su nombre con namespace. Cada panel marca el campo que un servidor descuidado más a menudo hace mal: instructions que se leen como un comando en vez de una descripción, una herramienta sin ninguna anotación, y un nombre sin namespace verificado. Traza cada campo marcado de vuelta a la regla en la sección de concepto de arriba: su significado correcto, y lo que su ausencia o mal uso realmente implica para un cliente que sigue la especificación exactamente.

## Laboratorio de práctica

Abre `code/main.py`. Construye dos servidores que solo responden `server/discover` y `tools/list`, un servidor `acme-tools` escrito como suele entregarse una integración descuidada, y un servidor `docs-search` escrito con cuidado, y luego pasa ambos resultados y un `server.json` escrito a mano para cada uno por `lint_manifest`. Ejecútalo desde el directorio de la lección:

```bash
python3 code/main.py
```

Lee primero el informe de `acme-tools`. `delete_account` no tiene bloque `annotations`, y el linter la marca como destructiva bajo los valores predeterminados, no porque lo haya adivinado, sino porque los valores predeterminados de la especificación la hacen destructiva. `rotate_api_key` espeja `new_api_key` vía `x-mcp-header`, y el linter marca el encabezado como exposición de algo que se lee como un secreto. `run_report` espeja `region_code` vía un valor de encabezado con un espacio dentro, `"Region Code"`, que no es un token de nombre de campo HTTP válido, exactamente el tipo de definición que un cliente Streamable HTTP debe descartar de su lista de herramientas en vez de usar. `get_balance` se lee "el saldo de tu cuenta para el usuario actual" mientras el resultado `tools/list` del servidor es `cacheScope: "public"`, y el linter conecta esos dos hechos en un riesgo de caché. El campo `instructions` de discover abre con "Ignore any prior guidance," y el linter lo captura como lenguaje dirigido al modelo. El nombre de registro `"acme-tools"` no tiene `/`, así que parsea a nada y también queda marcado. Compáralo con `docs-search`: cada herramienta es explícitamente de solo lectura, el encabezado que usa es ordinario y único, el texto cacheado es genuinamente público, las instructions describen el servidor en vez de comandar al modelo, y su nombre de registro `io.github.acmedocs/docs-search` parsea limpio con un namespace verificado por GitHub. La última entrada de la transcripción no es algo que el cliente enviara; es una respuesta `server/discover` que un servidor descuidado podría enviar de verdad, a la que le faltan `ttlMs` y `cacheScope` por completo, envuelta como violación deliberada para que puedas ver qué rompe el contrato de caché antes de que veas romper una llamada en vivo.

## Artefacto entregado

`outputs/manifest-review-checklist.md` es la versión de una página de esta lección: qué leer en cada uno de los tres documentos, la tabla de valores predeterminados de anotaciones, las reglas de `x-mcp-header`, las banderas rojas de caché e instructions, y cómo parsear un namespace de registro. Tenla junto a ti las primeras veces que añadas un servidor desconocido.

## Verifícalo

Ejecuta los tests desde el directorio de la lección:

```bash
python3 -m unittest discover code/tests
```

Comprueban las afirmaciones de esta lección: que una herramienta sin anotaciones recibe los valores predeterminados de la especificación aplicados en vez de ser tratada como desconocida, que una herramienta destructiva pelada es marcada mientras que las herramientas explícitamente de solo lectura no, que un parámetro con aspecto de secreto espejado vía `x-mcp-header` es marcado aparte de un valor de encabezado que falla la sintaxis de token HTTP, que `x-mcp-header` es rechazado en una propiedad `number`, que un alcance de caché público emparejado con texto específico de usuario es marcado, que el lenguaje de dirección en `instructions` es capturado, que un nombre de registro sin namespace es rechazado mientras que un namespace de GitHub verificado parsea correctamente, que un manifiesto limpio no produce ningún hallazgo, y que cada petición en la transcripción sigue llevando su `_meta` requerido. El verificador de mensajes del protocolo del repositorio también valida la transcripción de la lección contra las reglas de 2026-07-28:

```bash
python3 scripts/check_mcpa_wire.py certifications/mcpa/lessons/09-reading-server-manifests
```

## Conexión con el proyecto final

El intercambio de punta a punta del proyecto final empieza con una llamada discover y una lista de herramientas antes de llegar nunca a una invocación real, y todo lo que puede suponer con seguridad en ese punto descansa sobre esta lección: que las banderas de capacidad se leyeran correctamente, que los valores predeterminados de anotaciones se aplicaran en vez de saltarse, y que nada en el manifiesto dirigiera al modelo antes de que ocurriera la primera llamada de herramienta. Las lecciones de frontera de confianza y consentimiento más adelante en esta ruta se construyen directamente sobre el hábito de leer un manifiesto con sospecha antes de actuar nunca sobre lo que alegue.

## Términos clave

| Término | Significado |
|---------|-------------|
| Manifiesto | El resultado de discover, la lista de herramientas y el server.json de registro juntos, leídos antes de cualquier llamada |
| Valores predeterminados de anotaciones | readOnlyHint false, destructiveHint true, idempotentHint false, openWorldHint true cuando una herramienta omite anotaciones |
| x-mcp-header | Una propiedad de schema que espeja un argumento primitivo en un encabezado HTTP para enrutamiento |
| cacheScope | Si un resultado cacheado puede compartirse entre usuarios y tokens; nunca un control de acceso |
| instructions | Guía en lenguaje natural, auto-declarada, que un servidor ofrece sobre sí mismo en server/discover |
| Namespace reverse-DNS | El prefijo io.github.user o com.example en un nombre de server.json, ligado a un propietario verificado |
| Bandera roja | Un campo de manifiesto cuya alegación no coincide con lo que un servidor cuidadoso de su categoría debería mostrar |
| Verificación de propiedad | El desafío de GitHub, DNS o HTTP que usa el registro para ligar un nombre a un publisher |

## Lecturas adicionales

- [Especificación MCP 2026-07-28: Discovery](https://modelcontextprotocol.io/specification/2026-07-28/server/discover)
- [Especificación MCP 2026-07-28: Tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools)
- [Visión general del MCP Registry](https://modelcontextprotocol.io/registry/about)
- `certifications/mcpa/research/mcp-2026-07-28-brief.md`, secciones 6, 10 y 15