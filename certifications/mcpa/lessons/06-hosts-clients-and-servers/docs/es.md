# Hosts, clientes y servidores: la topología de procesos de MCP

> Un host nunca habla directamente con un servidor, solo a través de un cliente por servidor. Ese único enlace es donde MCP dibuja sus fronteras de confianza, y donde un host que agrega muchos servidores tiene que empezar a resolver colisiones de nombres.

**Tipo:** Referencia
**Idiomas:** Python
**Prerequisitos:** Lección 05
**Tiempo:** ~45 minutos

## Objetivos de aprendizaje

- Nombrar los tres participantes de un sistema MCP, host, cliente y servidor, y enunciar de qué es responsable cada uno
- Explicar por qué un host incrusta exactamente un cliente por conexión de servidor en vez de un cliente que maneja varios a la vez
- Distinguir un servidor stdio local de un servidor Streamable HTTP remoto y explicar qué frontera sigue realmente la confianza de cada uno
- Emparejar cada primitiva de servidor, tools, resources, prompts y completion, y cada funcionalidad de cliente, con quién la controla o quién la provee
- Agregar las herramientas de varios servidores conectados en un único registro, resolver una colisión de nombres con un prefijo de server-id, y explicar por qué el serverInfo.name auto-declarado de un servidor nunca es la clave por la que enrutar

## El problema

Imagina un asistente cableado a tres sistemas a la vez: un servidor de archivos, un servidor de notas y un servicio de métricas. Cada una de esas conexiones lleva la misma forma de petición sin estado que ya conoces del núcleo sin estado y del trabajo de negociación de eras en las lecciones anteriores: cada petición sella su propia versión de protocolo y capacidades, y ninguna conexión recuerda nada entre llamadas. Lo que esas lecciones anteriores no respondieron es una pregunta distinta: cuando un host habla con tres servidores a la vez, quién le habla a quién, y qué pasa cuando dos de esos servidores se describen a sí mismos igual o exponen una herramienta con el mismo nombre.

Un diseño ingenuo aplana los tres servidores en un único objeto de conexión ocupado que lleva la cuenta de qué servidor envió qué. Ese diseño no tiene un lugar limpio para decir de qué servidor vino un resultado, ninguna manera de impedir que las capacidades declaradas de un servidor se filtren en una llamada destinada a otro, y ninguna manera de distinguir dos servidores en el momento en que notas que ambos resultan llamarse "primary" en su propia auto-descripción. Nada de eso es un caso de borde. Cualquier host que se conecte a más de un servidor MCP tiene que resolverlo, y la arquitectura de la especificación lo resuelve estructuralmente en vez de por disciplina: roles fijos, una conexión por pareo, y una regla de nomenclatura para lo que pasa cuando dos servidores escritos de forma independiente no se conocen entre sí.

## El concepto

Tres participantes forman un sistema MCP, y cada uno tiene un trabajo estrecho. El **host** es el único proceso de aplicación que el usuario ejecuta realmente: un asistente de chat, un IDE, un pipeline por lotes. El host crea clientes, controla qué conexiones tiene permitido existir, exige consentimiento antes de que una herramienta se ejecute, y agrega todo el contexto que sus servidores conectados le devuelven. El host es la única parte del sistema que ve alguna vez el panorama completo a través de todos los servidores conectados.

Un **cliente** es un objeto que el host crea, y cada cliente tiene alcance de exactamente un servidor durante la vida de esa conexión. Esto no es una sugerencia; es cómo la arquitectura impide que los servidores se derramen el uno en el otro. Si el host necesita un segundo servidor, no reutiliza la conexión del primer cliente, crea un segundo cliente. Un host con tres servidores activos es un host con tres objetos cliente, cada uno cableado a su propio servidor, cada uno sellando la misma versión de protocolo y capacidades por petición que viste en el núcleo sin estado, y cada uno mantenido para no ver nunca lo que están haciendo los otros dos clientes. El otro trabajo de un cliente es la contabilidad que nunca se transmite por la red: correlacionar ids de petición, rastrear las capacidades declaradas de un servidor, y saber a qué servidor tiene permitido pedir una llamada de herramienta.

Un **servidor** es un programa aparte, y puede ser **local** o **remoto**. Un servidor local típicamente se lanza como subproceso y se alcanza vía stdio, JSON-RPC delimitado por saltos de línea sin capa de encabezados, así que todo el mensaje vive en `_meta`. Un servidor remoto típicamente es un servicio de larga duración alcanzado vía Streamable HTTP, un POST por mensaje, con la versión de protocolo repetida en un encabezado requerido junto a la versión ya presente en `_meta`. La confianza sigue la frontera que un servidor dado cruza realmente. Un servidor stdio local cruza una frontera de proceso: usualmente corre bajo el mismo usuario, lee credenciales directamente del entorno, y la especificación dice que las implementaciones stdio no deberían ejecutar un flujo OAuth en absoluto. Un servidor Streamable HTTP remoto cruza una frontera de red: comúnmente es operado por un equipo distinto o una empresa distinta, y es el transporte para el que está construido el marco de autorización, tokens de portador, metadatos de recurso protegido y validación de audiencia. Ninguna frontera es más fuerte por defecto; solo son fronteras distintas, y un host debería razonar sobre cada servidor conectado contra la frontera que realmente cruza en vez de tratar "servidor" como una categoría indiferenciada.

La especificación también enuncia un principio de diseño que merece quedarse aquí: los servidores no deberían poder leer toda la conversación, ni deberían poder ver dentro de los otros. Cada petición que un cliente envía lleva solo lo que esa petición necesita, nunca el historial completo del host, y el aislamiento entre dos servidores conectados no es una cortesía, se impone por el hecho de que son procesos distintos hablando con objetos cliente distintos que nunca comparan notas.

Las primitivas de servidor se separan por quién está al control. Las **herramientas** son controladas por el modelo: el modelo decide cuándo llamar una, basándose en su nombre, descripción y schema de entrada. Los **recursos** son guiados por la aplicación: el host decide cuáles traer y colocar en el contexto, y el recurso en sí es solo un URI más contenido. Los **prompts** son controlados por el usuario: una persona elige explícitamente una plantilla en vez de dejar que el modelo alcance una por su cuenta. Una cuarta funcionalidad de servidor, **completion**, da autocompletado de argumentos para una plantilla de prompt o recurso y sigue a la aplicación, dado que es el host quien decide qué sugerir mientras el usuario escribe. Las funcionalidades de cliente corren en la otra dirección, un servidor pidiéndole algo al cliente. **Elicitation** permite a un servidor pedir información al usuario a mitad de llamada, entregada como un resultado `input_required` que el cliente responde reintentando con `inputResponses`, y está plenamente activa en esta revisión. **Sampling** y **roots** están deprecados desde 2026-07-28: sampling permitía a un servidor pedirle al cliente ejecutar una completion de modelo en su nombre, y los servidores nuevos deberían llamar directamente a la API de un proveedor de LLM; roots permitían a un cliente anunciar fronteras del sistema de archivos, y los servidores nuevos deberían tomar un directorio como argumento de herramienta, un URI de recurso, o configuración del servidor en su lugar. Deprecated no significa removed. Ambos siguen funcionando, y lo más temprano que cualquiera puede ser eliminado es una revisión publicada en o después de 2027-07-28.

Pon varios servidores detrás de un host y aparece un problema de diseño real: la agregación. Los nombres de herramientas solo tienen que ser únicos dentro de un servidor. Dos servidores que nunca han oído del otro pueden exponer ambos una herramienta llamada `search`, y ambos pueden auto-declarar el mismo `serverInfo.name` en su resultado `server/discover`, porque ese campo es lo que el operador del servidor eligió poner ahí. Un host que indexa su registro agregado por el nombre auto-declarado, o que deja que el segundo `search` sobrescriba en silencio al primero, ha construido algo que enruta una llamada de herramienta del modelo al servidor equivocado sin que nadie lo note. La solución tiene dos partes. Primero, indexa cada entrada del registro, y cada decisión de enrutamiento, por el identificador de conexión que el host mismo asignó al conectarse, una clave de configuración, un índice de ranura, cualquier cosa bajo el control propio del host, nunca por `serverInfo.name`. Segundo, cuando dos servidores declaran el mismo nombre de herramienta, mantén el nombre del primero como entrada plana y canónica, y expón la colisión posterior bajo un prefijo de server-id, para que ambas herramientas sigan siendo alcanzables bajo nombres distintos. El servidor que posee una herramienta sigue imponiendo sus propios errores independientemente de cómo el host la haya agregado: una herramienta desconocida sigue siendo `-32602`, y un argumento malo sigue volviendo como error de ejecución de herramienta, exactamente como viste antes de que la agregación entrara en escena.

```figure
mcpa-06-topology
```

## Laboratorio interactivo

La figura muestra un proceso host con tres cajas cliente dentro, cada una conectada a su propia caja de servidor a la derecha. Files y notes están dibujados como servidores stdio locales, y ambos auto-declaran a propósito el mismo `serverInfo.name`, "primary". Metrics está dibujado como un servidor remoto Streamable HTTP cuya única capacidad declarada es resources, no tools. Lee la parte de abajo de la figura: el registro mantiene `search` apuntando a files porque files lo declaró primero, y expone el `search` en colisión de notes como `notes/search`. Nota lo que nunca aparece en ese registro: el nombre auto-declarado "primary" que comparten files y notes. El host nunca les preguntó a los servidores cómo llamarse antes de decidir cómo enrutar.

## Laboratorio de práctica

Abre `code/main.py`. Construye tres servidores solo con biblioteca estándar, sin red y sin SDK, pero las formas de mensaje siguen exactamente el schema de 2026-07-28. `build_host()` conecta un `Host` a `files`, `notes` y `metrics` con tres objetos `Client` separados, uno por servidor, y luego llama a `build_registry()` para agregar sus herramientas.

```bash
python3 code/main.py
```

Lee la salida impresa contra la sección de concepto de arriba. El primer bloque muestra el id asignado por el host de cada conexión junto al nombre auto-declarado del servidor: files y notes reportan ambos "primary", demostrando el punto de que la identidad auto-declarada no es una clave segura. El segundo bloque muestra el registro agregado: `search` corresponde a files, `notes/search` corresponde a notes, y nada del registro apunta a metrics, porque metrics nunca declaró una capacidad `tools` y el host ni siquiera le envió una petición `tools/list`. Los intercambios por cliente que siguen muestran el bloque `_meta` de cada petición y el `resultType` de cada resultado, más las dos últimas entradas: una llamada enrutada con un argumento faltante volviendo como `isError: true`, y una llamada directa nombrando una herramienta que el servidor de notes no tiene, volviendo como error JSON-RPC `-32602`, ambos exactamente como predice la regla de los dos canales de error de lecciones anteriores.

Luego cambia algo y vuelve a ejecutar. Añade un cuarto servidor cuyo `serverInfo.name` también colisione con "primary" pero cuyo id asignado por el host sea nuevo, y confirma que el registro sigue enrutando correctamente por id. O añade un segundo nombre de herramienta en colisión entre files y notes y confirma que la regla del prefijo se aplica otra vez sin tocar `Host.route`.

## Artefacto entregado

`outputs/architecture-roles-map.md` es una referencia de una página: los tres roles y de qué es responsable cada uno, una tabla de comparación local-contra-remoto, una tabla de funcionalidades-de-servidor-contra-funcionalidades-de-cliente con quién controla cada una, y una lista de comprobación de agregación de seis pasos que termina en la regla de que un servidor receptor sigue imponiendo sus propios errores sin importar cómo el host haya agregado la llamada. Tenla junto a las referencias de núcleo sin estado y eras de protocolo; juntas cubren cómo se construye una petición y cómo un host encuentra el lugar correcto para enviarla.

## Verifícalo

Ejecuta los tests desde el directorio de la lección:

```bash
python3 -m unittest discover code/tests
```

Comprueban las afirmaciones de esta lección: que cada cliente queda ligado a exactamente un objeto servidor, que el descubrimiento corre de forma independiente por servidor de modo que files, notes y metrics reciben cada uno sus propias capacidades, que un nombre de herramienta en colisión se desambigua con un prefijo de server-id, que el enrutamiento por nombre canónico y con prefijo alcanza al servidor correcto, que el host nunca lista herramientas de un servidor que no declaró una capacidad de herramientas, que dos servidores que comparten un nombre auto-declarado siguen enrutando de forma independiente, que una herramienta desconocida en un servidor específico sigue siendo un error de protocolo, que una llamada enrutada con un argumento faltante sigue siendo un error de ejecución de herramienta, y que reconstruir el registro dos veces produce el mismo resultado. El verificador de mensajes del protocolo del repositorio también valida la transcripción de la lección contra las reglas de 2026-07-28:

```bash
python3 scripts/check_mcpa_wire.py certifications/mcpa/lessons/06-hosts-clients-and-servers
```

## Conexión con el proyecto final

El proyecto final te pide describir un despliegue MCP funcionando de punta a punta, y una de las primeras preguntas que hace un revisor es cuántos servidores alcanza realmente el host y cómo una llamada de herramienta seleccionada por el modelo termina en la correcta. Responde con el vocabulario de esta lección: nombra cada id de conexión asignado por el host, nombra el servidor al que está ligado, di si ese servidor es local o remoto y qué frontera sigue su confianza, y señala la entrada del registro que resuelve cualquier colisión de nombres. Una respuesta de proyecto final que recurra al nombre auto-declarado de un servidor para justificar una decisión de enrutamiento todavía no ha aprendido esta lección.

## Términos clave

| Término | Significado |
|---------|-------------|
| Host | El único proceso de aplicación que el usuario ejecuta; crea y gestiona clientes |
| Cliente | Un objeto que el host crea y que queda ligado a exactamente un servidor durante la vida de una conexión |
| Servidor | Un programa aparte, local (stdio) o remoto (Streamable HTTP), que expone herramientas, recursos y prompts |
| Servidor local | Un subproceso alcanzado vía stdio; la confianza sigue la frontera de proceso |
| Servidor remoto | Un servicio alcanzado vía Streamable HTTP; la confianza sigue la frontera de red |
| Modelo de control | Las herramientas son controladas por el modelo, los recursos guiados por la aplicación, los prompts controlados por el usuario |
| Elicitation | Una funcionalidad de cliente que permite a un servidor pedir entrada al usuario vía un viaje de ida y vuelta MRTR |
| serverInfo.name | La identidad auto-declarada de un servidor, solo para mostrarla y registrarla, nunca una clave de enrutamiento |
| Prefijo de server-id | La desambiguación que aplica un host a un nombre de herramienta en colisión, como `notes/search` |

## Lecturas adicionales

- [Especificación de arquitectura MCP](https://modelcontextprotocol.io/specification/2026-07-28/architecture), para los roles normativos de host, cliente y servidor y los principios de diseño detrás de ellos
- [Visión general de la arquitectura MCP](https://modelcontextprotocol.io/docs/2026-07-28/learn/architecture), para los participantes, transportes y un ejemplo de descubrimiento trabajado
- [Entendiendo los servidores MCP](https://modelcontextprotocol.io/docs/2026-07-28/learn/server-concepts), para el modelo de control de funcionalidades de servidor y ejemplos multi-servidor
- [Entendiendo los clientes MCP](https://modelcontextprotocol.io/docs/2026-07-28/learn/client-concepts), para elicitation y las funcionalidades deprecadas de sampling y roots
- `certifications/mcpa/research/mcp-2026-07-28-brief.md`, secciones 4, 6 y 10
- `phases/13-tools-and-protocols/08-building-an-mcp-client`, para un cliente desde cero que fusiona y enruta herramientas entre varios pares