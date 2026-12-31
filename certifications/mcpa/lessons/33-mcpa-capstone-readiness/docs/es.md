# Cómo interpretar un intercambio MCP de principio a fin

> Un incidente en producción no anuncia a cuál dominio MCPA pertenece. Te entrega una transcripción, y leer esa transcripción correctamente, etapa por etapa, es toda la habilidad que esta certificación prueba.

**Tipo:** Proyecto final
**Idiomas:** Python
**Prerequisitos:** Lecciones 00 a 32
**Tiempo:** ~60 minutos

## Objetivos de aprendizaje

- Ensamblar un intercambio 2026-07-28 que lleve descubrimiento con pistas de caché, una comprobación de schema, un viaje de ida y vuelta de consentimiento MRTR, una tarea, notificaciones de progreso, una comprobación de audiencia OAuth, y un registro de auditoría con cadena de hashes, y decir contra qué defiende cada etapa
- Distinguir a primera vista un error de protocolo, un error de ejecución de herramienta y un error de capacidad faltante, y nombrar el código JSON-RPC correcto para cada uno
- Trazar un id de traza W3C a través de cada salto de un intercambio de múltiples pasos, incluida la sola llamada que cruza a HTTP y detrás de OAuth
- Verificar un registro de auditoría con cadena de hashes y explicar precisamente qué le hace la manipulación de una entrada a cada entrada registrada después de ella
- Usar la lista de comprobación de preparación en outputs/ para confirmar, objetivo por objetivo, que cada dominio que pondera este examen se corresponde con algo concreto que hiciste en la transcripción de esta lección

## El problema

Un ingeniero de guardia abre una consola y lee dos líneas que no concuerdan: un ticket afirma que `checkout-api` fue reiniciado en producción, y el canal del incidente dice que no. Nada de esa discrepancia se anuncia a sí misma como "una pregunta MRTR" o "una pregunta de Security and Governance". Desenredarla significa leer una transcripción de punta a punta: ¿estaba bien formada la petición de reinicio, pidió el servidor confirmación, la confirmación volvió de verdad firmada y sin alterar, tenía quien llama una capacidad que le permitiera ver la pregunta en primer lugar, y concuerda el registro de auditoría con todo eso? Cada una de esas comprobaciones pertenece a un dominio diferente del temario MCPA, MCP Fundamentals, Architecture and Components, Interactions and Execution, Security and Governance y Use Cases and Ecosystem, y las preguntas más duras del examen están construidas exactamente así como esa discrepancia: un síntoma, no una definición, con la respuesta sentada en un punto específico de la línea de tiempo de un intercambio.

Esta lección no introduce ninguna superficie de protocolo nueva. Recompone lo que las lecciones 00 a 32 cubrieron un tema a la vez en el único artefacto que un sistema real realmente produce: un flujo de respuesta a incidentes contra un servidor MCP, correcto donde debe ser correcto y rechazado donde debe ser rechazado, con una razón adjunta a cada rechazo y un registro durable de lo que pasó. Trátala como un ensayo para ese tipo de pregunta de examen, y como un ensayo para el trabajo que la credencial realmente está certificando: operar un sistema donde una llamada a herramienta nunca es confiable por defecto y nada sobre un par se supone hasta que el par lo ha dicho en los mensajes.

## El concepto

`code/main.py` desarrolla un incidente contra un servidor `incident-console`, y cada etapa se corresponde con un hecho que esta ruta ya enseñó, ahora visto trabajando junto en vez de en aislamiento.

La transcripción abre con versionado de protocolo, el territorio de las lecciones 04 y 05. Un cliente configurado por accidente con `2025-11-25` llama `server/discover` y recibe de vuelta `UnsupportedProtocolVersionError`, código `-32022`, con `data.supported` nombrando cada versión que el servidor realmente habla. No hay handshake a quien culpar ni sesión que pudiera haber recordado la versión de una llamada anterior: cada petición nombra su propia versión de protocolo en `params._meta`, así que la solución es simplemente volver a preguntar con la correcta. El `server/discover` corregido devuelve un `DiscoverResult` cacheable: `supportedVersions`, `capabilities` (incluyendo `extensions: {"io.modelcontextprotocol/tasks": {}}`, declarado de antemano para que un cliente sepa que las tareas son siquiera posibles antes de intentar una), `ttlMs`, y `cacheScope: "public"`, el mismo contrato de frescura que la lección 20 construyó a fondo.

```json
{
  "jsonrpc": "2.0", "id": 2,
  "result": {
    "resultType": "complete",
    "supportedVersions": ["2026-07-28"],
    "capabilities": {"tools": {"listChanged": false}, "extensions": {"io.modelcontextprotocol/tasks": {}}},
    "ttlMs": 600000, "cacheScope": "public"
  }
}
```

`tools/list` y la primera llamada real, un escaneo de flota read only, ejercitan arquitectura y flujo de interacción juntos: el schema que cada herramienta publicita es el único contrato que el cliente tiene, y una petición por una herramienta que el servidor nunca registró vuelve `-32602`, no `-32601`, la distinción más probada por el examen de toda la taxonomía de errores. `-32601` está reservado para un método JSON-RPC que el servidor genuinamente nunca ha oído, lo cual esta lección también dispara una vez, a propósito, deletreando `tools/call` como `tools/execute`. Como el conjunto de peticiones del escaneo estableció `_meta.progressToken`, el servidor responde con una corta serie de `notifications/progress` antes del resultado final, no relacionada con ninguna suscripción y desaparecida en el momento en que la petición completa, exactamente el canal acotado a la petición que la lección 16 separa de `subscriptions/listen`.

La secuencia `restart_service` es donde tres dominios se encuentran en una herramienta. Una llamada a la que le falta `environment` recibe un resultado normal con `isError: true`, un error de ejecución de herramienta que el modelo puede leer y corregir, nunca un error de protocolo, porque la petición misma era JSON-RPC legal aunque sus argumentos no (lección 08, lección 18). Una llamada corregida desde una consola read only que nunca declaró la capacidad `elicitation` es rechazada con `-32021`, `MissingRequiredClientCapability`, nombrando exactamente lo que faltó, porque un servidor nunca puede asumir una capacidad que una petición específica no declaró (lección 07). Solo cuando ambas comprobaciones pasan abre el servidor un viaje de ida y vuelta MRTR: `resultType: "input_required"`, un mapa `inputRequests` nombrando una llamada `elicitation/create`, y un `requestState` que no es una cadena de conveniencia sino un token firmado con HMAC, ligado al principal, de un solo uso (lección 14, lección 22). El reintento debe usar un id JSON-RPC completamente nuevo y devolver ese `requestState` en eco byte por byte:

```json
{
  "jsonrpc": "2.0", "id": 10, "method": "tools/call",
  "params": {
    "name": "restart_service",
    "arguments": {"service": "checkout-api", "environment": "production"},
    "inputResponses": {"confirm": {"action": "accept", "content": {"confirmed": true}}},
    "requestState": "eyJwcmluY2lwYWwiOiJhbGljZS1vbmNhbGwi...9f1c2a"
  }
}
```

Esta lección también envía una versión deliberadamente rota de ese mismo reintento, con un carácter de la firma volteado después de que el servidor lo emitió, envuelta en la transcripción como una `violation` para que el verificador de mensajes del protocolo sepa que es un contraejemplo trabajado en vez de tráfico real. La verificación HMAC propia del servidor la rechaza con un error de ejecución de herramienta nombrando exactamente qué falló, que es lo que "protegido" tiene que significar en la práctica: no meramente presente, sino con manipulación evidente.

`run_full_diagnostics` es donde la extensión de tareas, el sujeto de la lección 21, se gana su lugar. La misma llamada a herramienta se comporta diferente dependiendo de una sola cosa, si esa petición específica declaró `io.modelcontextprotocol/tasks` en `clientCapabilities.extensions`. Sin declarar, corre hasta completarse de forma síncrona y devuelve `resultType: "complete"` como cualquier otra herramienta. Declarado, y solo porque el servidor también publicitó la extensión en `server/discover`, devuelve `resultType: "task"` de inmediato, con un `taskId` que el cliente sondea a través de `tasks/get`. Un sondeo por un id desconocido es `-32602`; un sondeo que él mismo olvida declarar la extensión es `-32021`, exactamente la misma regla de capacidad aplicada a un método diferente. `tasks/cancel` sobre una segunda tarea es cooperativa, un acuse de recibo ahora y un estado `cancelled` en el siguiente sondeo, nunca un `notifications/cancelled`, que esta revisión reserva para desmontar un flujo `subscriptions/listen` o, en stdio, para cancelar una petición aún abierta.

Una llamada en esta transcripción, `acknowledge_incident`, es diferente a propósito: viaja sobre Streamable HTTP, llevando encabezados `MCP-Protocol-Version`, `Mcp-Method` y `Mcp-Name` que deben concordar con el cuerpo JSON-RPC debajo de ellos, y se sienta detrás de OAuth 2.1 en vez de las credenciales del entorno de las que dependen los ejemplos stdio de la lección 12 (lección 19, lección 23). Un token de portador acuñado para un servidor de recursos diferente es rechazado con `401` antes de que la petición llegue nunca al manejo JSON-RPC, porque la validación de audiencia no es opcional y un servidor nunca debe aceptar un token que no fue emitido para él. La llamada idéntica con un token correctamente acotado tiene éxito. Este también es el único lugar donde la lección deliberadamente no fuerza OAuth sobre cada petición: stdio SHOULD NO correr un flujo de OAuth en absoluto, así que mezclar ese modelo en el resto del intercambio enseñaría la lección equivocada sobre dónde vive realmente la autorización.

Debajo de cada una de esas etapas corre el mismo `traceparent` W3C, ensartado a través de `_meta` en cada petición como un id de traza ininterrumpido con un tramo nuevo en cada salto, y el mismo registro de auditoría con cadena de hashes, una entrada por decisión, el hash de cada entrada cubriendo la entrada anterior (lección 27). Edita una entrada después del hecho, en la versión, en el resultado, en lo que sea, y `verify()` falla empezando en ese índice exacto, porque las entradas después de ella fueron encadenadas contra un hash que ya no coincide. Eso es lo que convierte al registro en un registro en vez de en un print formateado.

```figure
mcpa-33-capstone-flow
```

## Laboratorio interactivo

La figura traza esta misma forma: descubrimiento alimentando una comprobación de schema, una comprobación de schema alimentando el consentimiento MRTR, consentimiento alimentando una tarea sondeada, y un resultado, con la línea punteada debajo representando el único trace id que sobrevive a cada salto, y las cajas pequeñas encadenadas representando el log de auditoría que verifica al final. Ejecuta el laboratorio y lee las líneas impresas contra ella en orden.

```bash
python3 code/main.py
```

Observa los cuatro momentos que deciden el resultado de una llamada antes de que corra ninguna lógica de negocio: el `-32022` en la parte más alta antes de que se corrija la versión, el `isError: true` por el argumento `environment` faltante, el `-32021` por la consola que nunca declaró `elicitation`, y el resultado `input_required` que solo aparece una vez que esas dos comprobaciones ya pasaron. Luego observa el log de auditoría imprimirse al final, seguido de `verify()` devolviendo `True`, seguido de una entrada editada en el sitio y `verify()` fallando en ese mismo índice. Cambia qué capacidades declara la llamada `run_full_diagnostics` de `alice` y predice, antes de volver a ejecutar, si verás `resultType: "task"` o un resultado síncrono ordinario.

## Laboratorio de práctica

Abre un shell de Python desde `code/` e `import main`. Construye un servidor nuevo con `server = main.build_server()` y un cliente con `client = main.Client("alice-oncall", server)`. Llama `restart_service` con `capabilities={}` y confirma que consigues `-32021` de vuelta, luego añade `capabilities=main.ELICIT_CAPS` y confirma que la misma llamada ahora devuelve `input_required`. Saca el `requestState` de ese resultado, voltea su último carácter de la manera en que lo hace la transcripción, y reinténtalo a mano: deberías ver un resultado `isError` cuyo texto nombra un fallo de firma, no un éxito silencioso. Por último, crea una tarea, sondéala una vez, luego métete en `server.audit.entries` y cambia un campo en una entrada que ya registraste. Llama `server.audit.verify()` antes y después. El índice que reporta debe ser exactamente la entrada que tocaste, nunca la anterior a ella ni el final de la lista, porque cada entrada después de la editada fue hasheada contra un valor que ya no existe.

## Artefacto entregado

`outputs/mcpa-readiness-checklist.md` es el documento de víspera del examen para esta ruta: los 18 objetivos de `certifications/mcpa/tracks/mcpa-f.json`, agrupados por los cinco dominios ponderados, cada uno convertido en una cosa concreta que puedes señalar, ya sea en la transcripción de esta lección o en la lección anterior que lo enseñó primero. Trabájalo una vez justo después de esta lección mientras el intercambio está fresco, y otra vez la noche antes de presentarte al examen, cuando quieres recuerdo rápido en vez de aprendizaje nuevo.

## Verifícalo

Ejecuta los tests desde el directorio de la lección:

```bash
python3 -m unittest discover code/tests
```

Comprueban directamente las afirmaciones hechas arriba: cada petición en la transcripción lleva `_meta` con una versión de protocolo y capacidades, una herramienta desconocida es siempre `-32602` y un método desconocido es siempre `-32601`, la llamada `restart_service` inválida según el schema es un error de ejecución de herramienta cuyo reintento corregido llega a `input_required`, un llamador sin `elicitation` consigue `-32021`, el reintento MRTR aceptado usa un id nuevo y devuelve `requestState` exactamente, un `requestState` manipulado es rechazado, `run_full_diagnostics` solo se convierte en tarea cuando esa petición específica declara la extensión, una tarea completa a través de sondeos y se cancela de forma cooperativa, `tasks/get` mismo impone la regla de capacidad, un token de audiencia externa es rechazado mientras que uno correctamente acotado tiene éxito, un id de traza sobrevive a cada salto que lleva un `traceparent`, el registro de auditoría verifica y la manipulación se detecta en el índice manipulado, y la transcripción nunca usa un método antiguo ni un código de error retirado. El verificador de mensajes del protocolo del repositorio valida la misma transcripción contra las reglas 2026-07-28 directamente:

```bash
python3 scripts/check_mcpa_wire.py certifications/mcpa/lessons/33-mcpa-capstone-readiness
```

## Conexión con el proyecto final

Cada dominio del temario publicado aparece como una etapa en este único intercambio, no como un ejercicio separado. MCP Fundamentals es la negociación de versión en la parte más alta y la suposición sin estado debajo de todo lo demás, que ninguna petición puede apoyarse en lo que una anterior estableció. Architecture and Components es el schema de herramienta contra el que se comprueba `restart_service` y la respuesta `tools/list` a través de la cual se descubrió `scan_fleet_health`. Interactions and Execution es toda la taxonomía de errores que esta transcripción ejercita a propósito, `-32602` para una herramienta desconocida, `-32601` para un método desconocido, `-32021` para una capacidad faltante, `isError: true` para argumentos malos, `input_required` para consentimiento, `task` para trabajo que puede sobrevivir a una petición, y notificaciones de progreso acotadas a la petición que las pidió. Security and Governance es el `requestState` firmado con HMAC, la comprobación de audiencia OAuth que rechaza un token externo antes de que llegue nunca a JSON-RPC, y el log de auditoría con cadena de hashes que convierte "registramos todo" en algo que puedes verificar de verdad. Use Cases and Ecosystem es la razón por la que todo esto importa fuera de un libro de texto: una consola de guardia, una herramienta de reinicio con un radio de impacto, un trabajo de diagnóstico lo bastante largo como para necesitar un handle de tarea, y un acuse de incidente detrás de una autorización real, que es lo que los equipos realmente construyen detrás de servidores MCP una vez que pasan un demo.

Lo que viene después de esta lección no es otra lección. Es la lista de comprobación de preparación, luego el examen mismo, luego un sistema donde este intercambio no es un diagrama que se estudia sino una dependencia de la que eres responsable de operar correctamente.

## Términos clave

| Término | Significado |
|------|---------|
| Error de protocolo | Un error JSON-RPC para una petición mal formada o no resoluble, como una herramienta desconocida (`-32602`) o un método desconocido (`-32601`) |
| Error de ejecución de herramienta | Un resultado normal con `isError: true` que reporta un problema que el modelo puede leer y corregir, como un argumento faltante |
| MissingRequiredClientCapability | Código `-32021`, devuelto cuando una petición necesita una capacidad, como `elicitation`, que esa petición no declaró |
| MRTR | Multi Round-Trip Request: un resultado `input_required` seguido de un reintento con un id nuevo, `inputResponses`, y el `requestState` devuelto en eco |
| requestState | Entrada alcanzable por un atacante devuelta dentro de un resultado `input_required`; cuando impulsa autorización debe estar firmada, ligada al principal, y de un solo uso |
| Extensión de tareas | `io.modelcontextprotocol/tasks`; convierte un `tools/call` en un `taskId` durable y sondeable solo cuando ambos lados la declaran en esa petición |
| URI de recurso canónica | La audiencia exacta contra la que un servidor comprueba un token de acceso OAuth antes de honrarlo; un token acuñado para una audiencia diferente siempre es rechazado |
| traceparent | El campo de contexto de traza W3C llevado en `_meta`, un id de traza por intercambio con un id de tramo nuevo en cada salto |
| Log de auditoría con cadena de hashes | Un registro de solo añadido donde el hash de cada entrada cubre la entrada anterior, para que editar, insertar o eliminar una entrada sea detectable recalculando la cadena |

## Lecturas adicionales

- [MCP specification 2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28), la especificación completa contra la que está construido este intercambio
- [MCP architecture overview](https://modelcontextprotocol.io/docs/2026-07-28/learn/architecture), para los roles que esta transcripción desarrolla
- [MCP changelog since 2025-11-25](https://modelcontextprotocol.io/specification/2026-07-28/changelog), para lo que el núcleo sin estado reemplazó
- `certifications/mcpa/research/mcp-2026-07-28-brief.md`, todas las secciones, la fuente de verdad del protocolo desde la que está construida toda esta ruta
- `phases/13-tools-and-protocols/23-capstone-tool-ecosystem`, para una segunda construcción, con alcance diferente, de un ecosistema de herramientas completo
- La página de certificación MCPA, en training.linuxfoundation.org/certification/model-context-protocol-associate-mcpa, para el formato oficial del examen, sus tiempos y los pesos de sus dominios