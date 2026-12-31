# Vigencia de la caché y paginación por cursor

> Un resultado cacheable le dice a un cliente exactamente cuánto tiempo confiar en él y quién más puede reutilizar la copia; uno paginado devuelve un marcador opaco, nunca un número de página.

**Tipo:** Referencia
**Idiomas:** Python
**Prerequisitos:** Lección 19
**Tiempo:** ~45 minutos

## Objetivos de aprendizaje

- Nombrar las seis operaciones que devuelven un `CacheableResult` y decir qué significan `ttlMs` y `cacheScope` en cada una
- Aplicar la regla de frescura que todo cliente 2026-07-28 debe seguir: un `ttlMs` de `0` está inmediatamente rancio, un valor negativo se trata como `0`, y un campo ausente toma por defecto `0`
- Explicar por qué `cacheScope` de `public` versus `private` decide quién puede reutilizar una respuesta en caché, y por qué esa elección nunca es una decisión de control de acceso
- Recorrer un cursor opaco a través de `resources/list`: un cursor ausente empieza al inicio, una cadena vacía es una posición válida a mitad de lista, y un cursor no reconocido devuelve `-32602`
- Explicar por qué una notificación `list_changed` invalida una caché inmediatamente sin importar el TTL restante, y por qué un resultado producido reintentando una petición MRTR nunca debe cachearse

## El problema

El núcleo sin estado de la lección 04 significa que un servidor nunca recuerda a un cliente entre peticiones, así que no hay un estado de conexión caliente sobre el que un cliente pueda apoyarse para evitar preguntar dos veces. Al mismo tiempo, la mayor parte de lo que pide un cliente apenas cambia. Un catálogo de herramientas puede editarse una vez por semana. El contenido en bytes de un recurso puede ser el mismo durante la próxima hora. Llamar a `tools/list` o leer el mismo recurso antes de cada decisión que toma el modelo multiplicaría los round trips por datos que no se han movido, y en un servidor alcanzado por internet cada uno de esos round trips cuesta latencia real.

Un segundo costo, no relacionado, aparece en servidores con conjuntos de resultados grandes. Un catálogo de recursos con diez mil entradas no puede volver como un solo array JSON sin hacer que cada cliente pague por la lista entera incluso cuando solo necesita los primeros unos nombres. Devolver todo a la vez también le quita al servidor la capacidad de cambiar su almacenamiento subyacente, añadir entradas, o particionar un catálogo sin romper a cada cliente que asumiera una forma de respuesta fija.

MCP responde al primer costo con un conjunto de metadatos de caché adjunto a los resultados que vale la pena recordar: un tiempo de vida y un alcance que dice quién puede compartir los bytes en caché. Responde al segundo con paginación basada en cursor: un valor opaco que le permite al servidor devolver una porción manejable más un marcador para el resto, sin prometer nunca un número de página estable ni un tamaño de página fijo. Ambos mecanismos encajan en la misma disciplina que todo lo demás en esta era del protocolo: cada hecho que un cliente necesita, ya sea cuánto permanece fresca una respuesta o dónde reanudar una lista, viaja explícitamente en los propios mensajes, nunca implícito en una conexión que casualmente sigue abierta.

## El concepto

Seis operaciones devuelven un `CacheableResult`: `server/discover`, `tools/list`, `prompts/list`, `resources/list`, `resources/templates/list` y `resources/read`. Cada vez que una de ellas devuelve `resultType: "complete"`, el resultado lleva dos campos. `ttlMs` es un entero, `0` o mayor, que le dice al cliente cuántos milisegundos puede considerar fresca la respuesta, la misma idea que un `Cache-Control: max-age` de HTTP. `cacheScope` es `"public"` o `"private"` y dice quién puede quedarse con una copia.

Un cliente que obtiene un recurso registra la hora local en que recibió la respuesta, llámala `t_received`. La respuesta permanece fresco mientras `now < t_received + ttlMs`. Tres casos límite importan para el examen. Si `ttlMs` es `0`, la respuesta está inmediatamente rancia y el cliente puede volver a obtenerla la próxima vez que la necesite. Si un servidor envía un `ttlMs` negativo, un cliente conforme ignora el signo y lo trata como `0`. Si `ttlMs` falta por completo, lo que solo debería ocurrir contra un servidor más antiguo anterior a este mecanismo, el cliente de nuevo asume `0` y recurre a sus propias heurísticas o a las notificaciones de cambio. Nada de esto convierte el TTL en un intervalo de polling: un cliente comprueba la frescura de forma perezosa, cuando la necesita de nuevo, en vez de despertar por un temporizador para volver a obtenerla en segundo plano. Si una implementación hace polling de todos modos, debe añadir jitter y backoff para que muchos clientes no vuelvan a obtener en pasarela cerrada.

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "result": {
    "resultType": "complete",
    "resources": [
      {"uri": "note://private/journal", "name": "journal"},
      {"uri": "note://private/vault", "name": "vault"}
    ],
    "nextCursor": "",
    "ttlMs": 120000,
    "cacheScope": "public"
  }
}
```

`cacheScope` responde una pregunta diferente: no cuánto, sino para quién. `"public"` significa que la respuesta no contiene nada específico de quien llama, así que cualquier cliente, pasarela o proxy puede almacenarla una vez y servírsela a un llamador completamente distinto. Un catálogo de herramientas idéntico para cada usuario es un caso `public` normal. `"private"` significa que el contenido depende de quién preguntó, así que una copia en caché solo puede reproducirse para el mismo contexto de autorización, nunca entregarse a un token diferente. Leer un readme compartido es `public`; leer la nota privada del propio llamador es `private`, porque los bytes difieren por llamador aunque la petición se vea igual en los mensajes. Trata `cacheScope` como una instrucción de caché, no como un límite de seguridad: un alcance `public` le dice a una caché que puede compartir bytes que no contienen datos específicos de usuario; no le otorga a nadie acceso para llamar al método en primer lugar, y un servidor aún aplica su propio control de acceso por primitiva en cada petición sin importar lo que haya declarado la última respuesta en caché.

Una entrada en caché se identifica por el método de la petición junto con los parámetros que afectan el resultado: el `uri` para `resources/read`, el `cursor` para una lista paginada. Un cliente nunca debe servir una respuesta en caché para una petición cuyo método o parámetros relevantes difieran de los que la produjeron, y un resultado producido reintentando una petición a través de un intercambio de múltiples viajes de ida y vuelta, el patrón de la lección 14, nunca debe cachearse en absoluto, porque ese resultado dependió de `inputResponses` que no son parte de la clave de caché. Un resultado `input_required` interino tampoco es cacheable y no lleva campos `ttlMs` ni `cacheScope` desde el principio; no hay nada que recordar sobre una pregunta que aún no ha sido respondida.

El TTL y las notificaciones push son complementarios, no competidores. Un servidor puede enviar `ttlMs` sin publicitar nunca `listChanged: true`, en cuyo caso el TTL es la única señal de frescura del cliente. Un servidor puede publicitar ambas, en cuyo caso el TTL evita recapturas innecesarias entre notificaciones mientras la notificación, cubierta a fondo en la lección 16, sigue actuando como una invalidación inmediata en el momento en que algo realmente cambia. Cuando un cliente recibe una `notifications/resources/list_changed`, `notifications/tools/list_changed` o `notifications/prompts/list_changed` en un flujo de suscripción mientras una respuesta en caché sigue dentro de su ventana TTL, gana la notificación: la copia en caché queda rancia inmediatamente, sin importar cuánto tiempo quedara en el reloj.

```json
{
  "jsonrpc": "2.0",
  "method": "notifications/resources/list_changed",
  "params": {"_meta": {"io.modelcontextprotocol/subscriptionId": 7}}
}
```

La paginación usa un cursor opaco en vez de un número de página. `resources/list`, `resources/templates/list`, `prompts/list` y `tools/list` la soportan todas de la misma manera: una respuesta puede incluir `nextCursor`, y si lo hace, el cliente puede continuar enviando esa cadena exacta de vuelta como `cursor` en la siguiente llamada. El servidor elige el tamaño de página; un cliente no debe asumir que es fijo, y no debe intentar parsear, decodificar ni razonar sobre el contenido del cursor, ya que la cadena solo tiene significado para el servidor que la emitió. Un `nextCursor` faltante es el fin de la lista. La trampa que al examen le gusta aquí es la cadena vacía: un cursor puede ser legítimamente `""`, y eso es una posición real, no una señal de que la lista terminó ni una petición de empezar de nuevo desde el principio. Un cliente que comprueba `if cursor:` en vez de `if cursor is not None:` se detendrá silenciosamente a paginar antes de tiempo la única vez que un servidor resulte acuñar un valor vacío. Un cursor no reconocido, uno que el servidor no emitió o ya no puede resolver, vuelve como `-32602 Invalid params`.

```json
{
  "jsonrpc": "2.0",
  "id": 4,
  "error": {"code": -32602, "message": "Invalid cursor: 'not-a-real-cursor'"}
}
```

La paginación y la caché interactúan de maneras específicas que merecen memorizarse. Cada página es su propia respuesta cacheable de forma independiente con su propio `ttlMs`, y el reloj de frescura de una página dada empieza cuando esa página fue recibida, no cuando se recibió la primera página de la lista. Un servidor puede incluso elegir un TTL más largo para las páginas tempranas y estables y uno más corto para una última página volátil. No hay garantía de consistencia entre páginas: si la lista subyacente cambia entre dos obtenciones de página, un cliente puede ver un elemento dos veces o perderlo por completo, el mismo intercambio que siempre ha cargado la paginación HTTP, y un cliente que necesita una instantánea verdadera tiene que volver a obtener desde el principio sin cursor. Lo que un servidor no debe hacer es hacer variar `cacheScope` entre las páginas de un mismo listado; si la primera página de una llamada `resources/list` es `private`, cada página posterior de esa misma llamada también es `private`.

Por último, el orden. `tools/list` y las demás operaciones de lista deberían devolver resultados en un orden estable y determinista entre llamadas idénticas. Esto importa dos veces: le permite a la caché del propio cliente y a su contabilidad de paginación comportarse de forma predecible, y le permite a la caché de prompts del proveedor de modelo de lenguaje aguas arriba reconocer un prefijo byte a byte idéntico la próxima vez que el mismo catálogo de herramientas se serialice en un prompt de sistema, lo cual es un ahorro real de latencia y costo que no tiene nada que ver con la caché de MCP y todo que ver con mantener estable el contenido de los mensajes de salida.

```figure
mcpa-20-cache-freshness
```

## Laboratorio interactivo

La figura coloca una única respuesta en caché sobre una línea de tiempo. La respuesta aterriza en `t_received`, y una banda sombreada se extiende hacia adelante por `ttlMs`: dentro de esa banda el cliente responde desde su caché sin tráfico de red en absoluto. Observa lo que pasa con la segunda copia de la misma línea de tiempo: una notificación `list_changed` llega mucho antes de que la banda TTL habría terminado, y la línea de frescura se corta justo ahí. El pie de figura de la imagen señala la regla que esto está probando: una notificación invalida al llegar, y el TTL restante en el reloj deja de importar en el instante en que lo hace.

## Laboratorio de práctica

Abre `code/main.py`. Construye un pequeño servidor de recursos `notes` con tres notas compartidas y públicas y dos privadas, delante del cual un `ClientCache` que dos identidades de cliente, `alice-token` y `bob-token`, comparten de la manera en que lo haría la caché de un gateway.

```bash
python3 code/main.py
```

Lee la transcripción impresa contra la sección del concepto. Los primeros cinco intercambios paginean `resources/list`: la segunda llamada es silenciosa porque toca la caché, la tercera envía `cursor: ""` y recibe la página del medio en vez de la primera, la cuarta sigue `nextCursor` hasta la última página, y la quinta envía un cursor que el servidor nunca emitió y recibe `-32602` de vuelta. El siguiente bloque lee notas: alice y bob comparten una copia en caché del readme público, ya que `cacheScope` ahí es `"public"`, pero cada uno obtiene su propia obtención del diario privado, ya que una entrada `"private"` nunca cruza tokens ni siquiera dentro de una caché compartida. Luego alice abre un flujo `subscriptions/listen`, la lista del servidor cambia, y la llamada `resources/list` inmediatamente siguiente vuelve a enviarse al servidor aunque su TTL no hubiera expirado. Leer la nota del vault privado dispara un resultado `input_required` que lleva una petición `elicitation/create`; el cliente la responde, reintenta con un id nuevo y el `requestState` devuelto en eco, y la lectura completada se almacena deliberadamente nunca en la caché, así que leer el vault dos veces significa preguntar dos veces. La última entrada de la transcripción no es algo que el cliente enviara: va envuelta como una violación deliberada, una respuesta `resources/list` de un servidor hipotético anterior a SEP-2549 que omite `ttlMs` y `cacheScope` por completo, que es exactamente la forma que obliga a un cliente conforme a volver a su defecto de `ttlMs: 0`.

## Artefacto entregado

`outputs/caching-decision-guide.md` es una guía de decisión de una página para elegir valores de `ttlMs` y `cacheScope` y para implementar correctamente una caché del lado del cliente, citando el brief. Mantenla junto a cualquier código que llame a `resources/list`, `resources/read`, `tools/list`, `prompts/list`, `resources/templates/list` o `server/discover`.

## Verifícalo

Ejecuta los tests desde el directorio de la lección:

```bash
python3 -m unittest discover code/tests
```

Comprueban las afirmaciones de esta lección: una entrada vigente se sirve sin una petición nueva, una entrada caducada más allá de su TTL dispara una recaptura, una entrada privada nunca cruza tokens mientras que una pública se comparte entre ellos, una notificación `list_changed` invalida antes de que el TTL lo habría hecho, un resultado `input_required` y la finalización que sigue a un reintento MRTR nunca se cachean, un cursor de cadena vacía continúa la paginación en vez de terminarla, un cursor no reconocido devuelve `-32602`, los listados vuelven en un orden determinista, y un `ttlMs` faltante o negativo se recorta a cero. El verificador de mensajes del protocolo del repositorio también valida la transcripción de la lección contra las reglas 2026-07-28:

```bash
python3 scripts/check_mcpa_wire.py certifications/mcpa/lessons/20-caching-and-pagination
```

## Conexión con el proyecto final

El intercambio completo del proyecto final tiene que decidir, por cada llamada cacheable que hace, cuánto tiempo confiar en la respuesta y si es seguro compartirla entre llamadores, y tiene que paginar al menos un listado grande sin asumir un número de páginas. Ambas decisiones se apoyan en esta lección: lee `ttlMs` y `cacheScope` del resultado en vez de inventarte una política de caché, indexa la caché por el método y los parámetros que de verdad afectan el resultado, trata un cursor vacío como dato y no como un final, y nunca dejes que un resultado reintentado o interino se siente en la caché fingiendo ser reutilizable.

## Términos clave

| Término | Significado |
|------|---------|
| `CacheableResult` | El conjunto de campos de `ttlMs` y `cacheScope` que llevan seis resultados `complete` |
| `ttlMs` | Milisegundos que un cliente puede considerar fresca una respuesta; `0` o ausente significa inmediatamente rancio, negativo se recorta a `0` |
| `cacheScope` | `public` (cualquier caché puede compartirlo) o `private` (solo el mismo contexto de autorización puede reutilizarlo); nunca un control de acceso |
| Clave de caché | El método de la petición más los parámetros que afectan el resultado, como `uri` o `cursor` |
| Cursor | Un valor opaco elegido por el servidor que marca una posición en una lista; los clientes no deben parsearlo ni asumir un tamaño de página fijo |
| `nextCursor` | El valor que continúa la paginación; su ausencia, no una cadena vacía, significa que la lista terminó |
| Notificación `list_changed` | Una señal push que invalida inmediatamente una lista en caché, sin importar el TTL restante |
| Resultado de reintento MRTR | La finalización que sigue a un viaje de ida y vuelta de `input_required`; nunca elegible para caché |

## Lecturas adicionales

- [MCP caching](https://modelcontextprotocol.io/specification/2026-07-28/server/utilities/caching)
- [MCP pagination](https://modelcontextprotocol.io/specification/2026-07-28/server/utilities/pagination)
- [SEP-2549: TTL for List Results](https://modelcontextprotocol.io/seps/2549-ttl-for-list-results)
- `certifications/mcpa/research/mcp-2026-07-28-brief.md`, sección 10
- `phases/13-tools-and-protocols/10-mcp-resources-and-prompts`, que cubre las primitivas de recursos y prompts a las que pertenecen estos resultados cacheables y paginados