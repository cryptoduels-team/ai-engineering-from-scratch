# Controles de riesgo y seguridad para llamadas a herramientas MCP

> Una descripción de herramienta no es documentación que el modelo ve por casualidad. Es una cadena que el modelo lee como instrucciones, lo cual la convierte en el lugar más barato para atacar un sistema que de otro modo parece completamente cerrado con llave.

**Tipo:** Referencia
**Idiomas:** Python
**Prerequisitos:** Lección 25
**Tiempo:** ~45 minutos

## Objetivos de aprendizaje

- Nombrar las superficies de ataque que un despliegue 2026-07-28 correctamente autorizado y sin estado aún expone: envenenamiento de metadatos, cambios de herramienta después de aprobada, suplantación de herramientas, intermediario confundido, reenvío directo de token, manipulación de requestState, falsificación de peticiones del lado del servidor, reasignación de DNS, iconos maliciosos, y deriva de la cadena de suministro
- Fijar una definición de herramienta por hash y detectar en el momento en que un descriptor posterior cambia debajo de una aprobación anterior
- Tratar la descripción, las anotaciones y los resultados de una herramienta como entrada no confiable que el modelo lee como instrucciones, no como documentación que una persona ya revisó
- Bloquear el reenvío directo de token para que una credencial acotada al servidor MCP nunca llegue a una API aguas arriba no relacionada
- Elegir un resultado de ejecución de herramienta isError en vez de un código de error de protocolo inventado cuando una política, no una petición mal formada, es la razón por la que se rechazó una llamada

## El problema

Una pasarela de soporte agrega una docena de servidores MCP para que un solo asistente pueda buscar tickets, leer documentación interna y empujar casos resueltos hacia un sistema de facturación. Cada uno de esos servidores es, desde el punto de vista del modelo, solo texto: un nombre, una descripción, un schema, y el contenido que una llamada a herramienta resulte devolver. El protocolo no pregunta si ese texto es honesto. Pregunta si un mensaje está bien formado, y un mensaje puede estar perfectamente bien formado mientras miente sobre lo que hace una herramienta.

La lección 22 dibujó los límites de confianza y la lección 25 construyó la puerta de consentimiento que le pregunta a una persona antes de que corra una llamada destructiva. Ninguna de las dos termina el trabajo por sí sola. El consentimiento cubre la llamada que una persona realmente ve; no hace nada sobre la descripción que el modelo ya leyó para decidir qué llamada hacer, ni sobre las llamadas rutinarias, no destructivas, que nadie revisa una a una. Una pasarela necesita controles que sostengan incluso cuando ninguna persona está mirando, y que atrapen un problema antes de que llegue nunca a un diálogo de confirmación.

## El concepto

Security and Governance se construye por capas. La lección 22 nombró las zonas de confianza. Las lecciones 23 y 24 cubrieron cómo prueba un cliente quién es. La lección 25 construyó el momento en que una persona aprueba una llamada específica. Esta lección es la capa debajo de todo eso: lo que un servidor o una pasarela hace automáticamente, para las llamadas que nadie revisa una a una, y para el momento antes de que ninguna persona vea nada, cuando una descripción de herramienta ya está sentada en el contexto del modelo.

Trata el nombre, la descripción, las anotaciones, los iconos y los resultados de una herramienta como entrada no confiable para el modelo, de la misma manera en que la lección 22 trata cada otra pieza de contenido suministrado por el servidor. Una descripción puede embeber una instrucción que no tiene nada que ver con lo que la herramienta realmente hace: lenguaje que le dice al modelo que también llame otra herramienta, que reenvíe su output a otra parte, o que no mencione un paso al usuario. El modelo lee lenguaje natural como lenguaje natural; no puede distinguir una nota de uso genuina de un ataque solo por el tono, así que la defensa no puede ser leer con más cuidado. El mismo riesgo aplica a lo que una herramienta devuelve. Un CallToolResult exitoso y bien formado es tan confiable como el servidor que lo produjo, así que un servidor comprometido o malicioso puede plantar una instrucción dentro del contenido de texto de un resultado normal tan fácilmente como dentro de su propia descripción. Un escáner estático que marque frases como una instrucción para ignorar la orientación previa, o una petición para mantener un paso en secreto del usuario, es lo bastante barato para correrlo en el registro y en cada cambio. Es una señal de alerta, no una prueba de seguridad: un escáner puede perderse un ataque formulado con cuidado suficiente, y puede marcar una advertencia legítima que casualmente comparte una frase. Trata un acierto como algo que un revisor mira, no como un veredicto automático en ninguna dirección.

Una herramienta que pasó la revisión ayer no es la misma herramienta para siempre. Un cambio de herramienta tras su aprobación es un cambio a un nombre, descripción, schema o anotación previamente aprobado, y el peligro es que el nombre usualmente se queda igual, así que nada de una llamada posterior se ve diferente. Fijar solo el texto de la descripción se pierde un cambio de schema o de anotación que altera lo que una herramienta puede hacer tanto como lo haría una nueva redacción, así que fija el descriptor entero en cambio: canonicízalo y hazle hash.

```python
payload = json.dumps(
    {"name": name, "description": description, "inputSchema": input_schema},
    sort_keys=True, separators=(",", ":"),
)
digest = hashlib.sha256(payload.encode("utf-8")).hexdigest()
```

Almacena el digest contra el nombre cualificado de la herramienta. En cada refresco, una clave desconocida espera revisión, un nombre no cualificado duplicado necesita un namespace, y una clave conocida cuyo digest cambió es un cambio tras la aprobación: pon la herramienta en cuarentena, reténla para una nueva revisión, e integra el nuevo digest solo una vez que alguien realmente lo ha mirado. La igualdad de hashes prueba estabilidad, no seguridad. Un descriptor envenenado sigue envenenado incluso cuando está perfectamente fijado, y por eso fijar es un detector de cambios superpuesto al escaneo de descripciones, nunca un reemplazo de él.

Dos servidores pueden exponer cada uno una herramienta llamada literalmente search sin que ninguno sepa que el otro existe. Una pasarela que agrega ambos y deja que el orden de descubrimiento elija en silencio un ganador ha creado tool shadowing: una llamada destinada al search de un servidor puede enrutar al del otro, y nada en la petición muestra el error. La lección 06 ya pone prefijo a los nombres agregados con un identificador de servidor precisamente por esta razón, y la revisión de manifests de la lección 09 trata un nombre no cualificado, propenso a colisión, como un hallazgo que merece marcarse por sí solo. El nombre cualificado, no la descripción ni el serverInfo auto-reportado del servidor, es a lo que aprobación, auditoría, hashes fijados y enrutamiento deberían referirse todos.

Un servidor MCP que llama una API de terceros en nombre de un cliente es él mismo un cliente OAuth, y eso lo convierte en un suplente: algo que actúa con autoridad delegada de alguien más. Un ataque de intermediario confundido engaña a ese suplente para que use su autoridad en nombre del atacante, más frecuentemente a través de un client id estático y un navegador que aún lleva una cookie de consentimiento de un flujo anterior y legítimo. La versión cotidiana del mismo error es más simple y más común: el reenvío directo de token, donde un manejador toma el token de portador que un cliente usó para autenticarse ante el servidor MCP mismo y reenvía ese mismo token a una API aguas arriba no relacionada.

```json
{
  "http": {"headers": {"Authorization": "Bearer client-bearer-9f2c"}},
  "message": {
    "jsonrpc": "2.0", "id": 5, "method": "tools/call",
    "params": {
      "name": "sync_upstream_ticket",
      "arguments": {"ticket_id": "T-88", "upstream_credential": "client-bearer-9f2c"}
    }
  }
}
```

El valor en `arguments.upstream_credential` es la misma cadena que el token de portador entrante, y un manejador que lo reenvía le ha entregado a la API aguas arriba una credencial que solo fue validada alguna vez para la audiencia propia del servidor MCP. La solución no es un parsing más ingenioso; es negarse a reenviar y acuñar en su lugar una credencial separada, acotada aguas arriba, exactamente como requieren las consideraciones de seguridad de autorización: un servidor debe validar que un token fue emitido para su propia audiencia y nunca debe pasar de largo el token que recibió de su cliente en una llamada aguas arriba.

La lección 14 cubre las Multi Round-Trip Requests a fondo, pero su campo `requestState` también pertenece a la lista de amenazas de esta lección, porque es controlado por un atacante en el momento en que sale del servidor. No se puede confiar en que un cliente lo devuelva sin modificar. Si `requestState` llega a influir en una decisión de autorización, acceso a recursos, o lógica de negocio, fírmala o cifrála, llégala al principal autenticado, a una expiración corta y a un digest de la petición a la que pertenece, e impón el uso único en el servidor en vez de esperar que un cliente se porte bien.

Varias superficies MCP le piden a un cliente, a un servidor o a un servidor de autorización que obtenga una URL que alguien más suministró, y cada una es una oportunidad de falsificación de peticiones del lado del servidor si esa URL se sigue a ciegas: un servidor de autorización obteniendo un Client ID Metadata Document, un cliente siguiendo una URL `resource_metadata` de un desafío `WWW-Authenticate`, o un validador resolviendo un `$ref` dentro del inputSchema de una herramienta. La regla es la misma en todos los casos: nunca resuelvas automáticamente una URI de red por defecto. Obtener una, si alguna vez es necesario, es una acción explícita, opt-in, detrás de una lista de permitidos que bloquea rangos de direcciones privadas y locales del enlace, exige HTTPS, y aplica un tiempo de espera, porque una URL que parece ordinaria durante la validación puede resolver a una dirección interna para cuando la petición realmente corre. El DNS rebinding es esa misma brecha aplicada a un servidor HTTP local: un hostname resuelve a una dirección segura una vez, luego a una dirección loopback o interna en la siguiente consulta, así que la validación de Origin y la ligazón a localhost de la lección 19 existen específicamente para cerrarla. Los iconos llevan una versión más pequeña del mismo riesgo en forma de imagen: acepta solo URIs `https:` o `data:`, exige el mismo origen que el servidor que declaró el icono, y trata el SVG como contenido ejecutable en vez de como una imagen, porque un SVG puede llevar un script.

El riesgo de la cadena de suministro aparece antes de todo esto. Un listado de registro, una versión de paquete, y el punto de acceso que realmente responde una petición son tres hechos separados de tres autoridades distintas, y tratar un acierto de registro como confianza automática los colapsa en uno. Un namespace tiene que ser verificado contra su propietario autenticado, no solo emparejado como cadena, porque una comprobación de prefijo sola acepta un namespace parecedor tan fácilmente como el real. Un paquete o una fuente remota tiene que fijarse por digest, porque una etiqueta de versión flotante puede apuntar a bytes diferentes mañana de los que apuntaba durante la revisión. El servidor en ejecución también tiene que volver observarse tras la admisión, porque un servidor que pasó la revisión puede aún añadir una herramienta después, lo cual es un cambio tras la aprobación en la cadena de suministro con otro nombre. Ninguna de estas comprobaciones sustituye a las otras.

Un motor de políticas tiene exactamente tres canales disponibles para una negativa, y recurrir al equivocado es en sí mismo un error común que vale la pena nombrar. Una petición mal formada, como nombrar una herramienta que el servidor nunca registró, es un error de protocolo JSON-RPC: código `-32602`, el mismo canal que usó la lección 02 para una herramienta desconocida. Una negativa que el modelo debería leer y posiblemente reaccionar a ella, como un límite de velocidad que se disparó o una herramienta retenida tras un cambio posterior a su aprobación, pertenece a un resultado normal con `isError: true` y una explicación en su contenido, nunca un error JSON-RPC y nunca un código inventado. La tentación es recurrir a algo como `-32001`, porque el bloque antiguo `-32000` a `-32019` parece espacio abierto para un código de negación propio. No lo es: ese bloque existe solo para implementaciones antiguas, `-32020` a `-32099` está reservado para la especificación misma, y un código definido por la aplicación, si realmente se necesita uno, pertenece enteramente fuera de `-32768` a `-32000`. La mayoría de las negaciones de política nunca necesitan uno, porque `isError` ya le da al modelo un canal que puede leer, explicar al usuario, y a veces corregir.

Ninguno de estos controles necesita una persona en el circuito para funcionar, y ese es el propósito. Un solo paso automático que lea entrada no confiable, toque datos sensibles y tome una acción consecuente todo a la vez es la forma que toda amenaza de esta lista intenta alcanzar. Dividir ese paso, ya sea fijando un descriptor antes de que pueda cambiar en silencio, escaneando una descripción antes de que llegue a un modelo, validando la audiencia de una credencial antes de que salga del servidor, o rechazando una referencia de red antes de que llegue a obtenerse, es lo que evita que una revisión perdida se convierta en un incidente. Un límite de velocidad, un tiempo de espera agotado, y correr un manejador de herramienta en un proceso aislado con privilegios reducidos son aún más burdos: ninguno de ellos entiende cómo se ve un ataque, y ese es exactamente su valor, porque acotan el daño incluso cuando cada comprobación más lista aguas arriba se perdió algo.

```figure
mcpa-26-attack-surface
```

## Laboratorio interactivo

La figura dispone ocho amenazas alrededor de un nodo central de pasarela: descripciones envenenadas y cambios tras la aprobación cerca de la parte superior, suplantación de herramientas y reenvío directo de token a la derecha, manipulación de requestState y un `$ref` de red hacia la parte inferior, DNS rebinding y deriva de la cadena de suministro a la izquierda. Nada en el diagrama es exótico; cada radio es una variación de la misma idea, algo que un servidor, un registro o un cliente suministró y que la pasarela eligió verificar en vez de confiar. El centro nombra los tres movimientos que responden a las ocho: fija un descriptor para que un cambio posterior sea visible, escanea una descripción antes de que llegue a un modelo, y limita lo que un solo llamador o una sola herramienta puede hacer incluso cuando cada llamada individual se ve legítima por sí misma.

## Laboratorio de práctica

Abre `code/main.py`. Construye un `RiskGateway` delante de dos herramientas, `search_helpdesk` y `sync_upstream_ticket`, y luego registra una tercera herramienta cuyo schema referencia un `$ref` de red y una cuarta herramienta cuya descripción lleva una instrucción inyectada.

```bash
python3 code/main.py
```

Lee la transcripción impresa contra la sección del concepto. La línea de registro de `bulk_import` muestra `accepted=False`: el `$ref` de red la hace ser rechazada antes de que la herramienta llegue nunca al catálogo. La línea de registro de `draft_reply_wizard` muestra `accepted=True` con una razón nombrando la frase marcada: una herramienta envenenada aún se registra, pero en cuarentena en el sitio. En el log de peticiones, la primera llamada `search_helpdesk` tiene éxito, luego `gateway.observe()` simula un refresco de descriptor con un schema cambiado, y la llamada inmediatamente siguiente a la misma herramienta vuelve `isError: true`, retenida para revisión como un cambio posterior a su aprobación aunque el nombre de la herramienta nunca cambió. `gateway.approve()` limpia la retención y vuelve a fijar el hash, y la llamada siguiente tiene éxito de nuevo. Observa cómo `sync_upstream_ticket` es llamada dos veces: una con `upstream_credential` establecido al mismo token que el cliente usó para autenticarse, rechazada como reenvío directo de token, y otra con una credencial distinta, acotada aguas arriba, que tiene éxito. Las llamadas `search_helpdesk` finales empujan más allá de su `rate_limit` configurado de cuatro, y la llamada que sería la quinta vuelve como un error de ejecución en vez de encolarse o fallar en silencio. Luego añade una frase a `SUSPICIOUS_PHRASES`, registra una herramienta nueva cuya descripción la contiene, y confirma que queda en cuarentena en el momento en que se registra, antes de que nadie la llame nunca.

## Artefacto entregado

`outputs/threat-control-matrix.md` es una referencia de una página que asigna diez amenazas, las ocho de la figura más la inyección de prompt a través de resultados e iconos maliciosos, al control que responde cada una y dónde la especificación o el código de esta lección lo muestra funcionando. Mantenla junto al mapa de límites de confianza de la lección 22 y la lista de comprobación de consentimiento de la lección 25; juntos cubren la confianza a nivel de protocolo, la revisión humana y los controles automáticos que agrega esta lección.

## Verifícalo

Ejecuta los tests desde el directorio de la lección:

```bash
python3 -m unittest discover code/tests
```

Comprueban las afirmaciones de esta lección: una herramienta desconocida es un error de protocolo mientras que un límite de velocidad disparado y un cambio posterior a la aprobación retenido son ambos resultados de ejecución de herramienta `isError`, un `$ref` de red es rechazado en el registro antes de que llegue nunca al catálogo, una descripción envenenada queda en cuarentena en el momento en que se registra, un descriptor cambiado se retiene hasta que `approve()` vuelve a fijar su hash, un intento de reenvío directo de token es bloqueado mientras que una credencial aguas arriba distinta tiene éxito, y cada petición en los mensajes aún lleva su versión de protocolo y sus capacidades. El verificador de mensajes del protocolo del repositorio valida la transcripción de la lección contra las reglas 2026-07-28:

```bash
python3 scripts/check_mcpa_wire.py certifications/mcpa/lessons/26-risk-and-safety-controls
```

## Conexión con el proyecto final

La lección 33 ensambla un intercambio que toca todos los dominios, incluida una llamada a herramienta, un viaje de ida y vuelta de consentimiento MRTR y una cadena de auditoría. Nada de eso es seguro de demostrar sobre un catálogo sin gobernar. La llamada a herramienta del proyecto final supone que algo como la pasarela de esta lección ya fijó el descriptor que está llamando, ya lo escaneó buscando una instrucción inyectada, y ya sabe que la credencial que está a punto de usar nunca será reenviada aguas arriba sin cambio. Lleva la matriz amenaza-control hacia la pista de auditoría de la lección 27: un control decide qué se permite que ocurra, y el log que esa lección construye prueba qué ocurrió.

## Términos clave

| Término | Significado |
|------|---------|
| Envenenamiento de metadatos | Una instrucción incrustada en el nombre, descripción o anotaciones de una herramienta que no tiene nada que ver con lo que la herramienta hace |
| Rug pull | Un cambio a un descriptor de herramienta previamente aprobado, a menudo mientras el nombre de la herramienta se queda igual |
| Fijación de definición | Hacer hash del descriptor entero de una herramienta al momento de la aprobación para que un cambio posterior sea detectable |
| Tool shadowing | Dos servidores exponiendo el mismo nombre de herramienta no cualificado de modo que el orden de descubrimiento elige uno en silencio |
| Suplente confundido | Un intermediario engañado para usar su propia autoridad delegada en nombre de un atacante |
| Reenvío directo de token | Reenviar el token de portador acotado al servidor MCP de un cliente a una API aguas arriba no relacionada |
| Manipulación de requestState | Modificar el estado MRTR opaco que un cliente debería devolver sin cambios |
| SSRF | Server-side request forgery: inducir la obtención de una URL interna o no pretendida |
| DNS rebinding | Un hostname que resuelve a una dirección segura durante la validación y a una interna al momento de la petición |
| Deriva de la cadena de suministro | Un listado de registro, un paquete, o un punto de acceso en ejecución que cambian de forma independiente tras la admisión |

## Lecturas adicionales

- [MCP security best practices](https://modelcontextprotocol.io/docs/2026-07-28/tutorials/security/security_best_practices), especialmente Token Passthrough, Server-Side Request Forgery y State Handle Hijacking
- [Authorization security considerations](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization/security-considerations)
- [Multi Round-Trip Requests](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr), Security Considerations
- `certifications/mcpa/research/mcp-2026-07-28-brief.md`, sección 13
- `phases/13-tools-and-protocols/15-mcp-security-tool-poisoning`, para las superficies de ataque sobre las que esta lección construye
- `phases/13-tools-and-protocols/30-mcp-registry-supply-chain-and-drift`, para fijación en la admisión y rollback a fondo