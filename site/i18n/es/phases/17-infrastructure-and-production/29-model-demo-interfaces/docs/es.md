# Interfaces de demostración de modelos — De una función a una aplicación compartible

> Una demostración de modelo tiene un contrato: una entrada, una llamada al modelo y una salida. Pon un límite en cada parte antes de compartir el enlace.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 11 · 13 (Construcción de una aplicación LLM de producción), Fase 17 · 08 (Métricas de inferencia), Fase 17 · 19 (Pasarelas de IA)
**Tiempo:** ~90 minutos

## Objetivos de aprendizaje

- Escribir el contrato de entrada, llamada al modelo y salida de una demostración, con un límite en cada parte.
- Construir una aplicación HTTP basada en la biblioteca estándar, con una página HTML, un endpoint JSON y un endpoint de Server-Sent Events.
- Validar la entrada en orden de coste y devolver errores JSON que indiquen al usuario la siguiente acción.
- Proteger una demostración pública con un cubo de tokens por cliente, un límite de uso diario y un token de acceso opcional.
- Escribir logs de peticiones que no conserven texto de entrada ni dirección del cliente.
- Comparar la demostración de biblioteca estándar con dos versiones con frameworks y nombrar las señales de que una demostración tiene que convertirse en un producto.

## El problema

Tu modelo funciona en un notebook. Ahora un revisor quiere probar diez entradas, y un cliente quiere ver un resultado en un teléfono. Ninguno de los dos abrirá tu notebook.

Una celda de notebook no tiene límites de entrada ni indicador de progreso. Sus errores son trazas de pila que solo tú puedes leer. También se ejecuta con tus credenciales y tu presupuesto. Si pones la celda detrás de una URL pública sin cambios, puedes esperar fallos como estos:

- Un usuario pega un documento de 40.000 caracteres. La llamada al modelo se ejecuta durante un minuto y luego falla con una traza de pila.
- Un script envía 500 peticiones en un minuto. Cada petición es una llamada al modelo de pago.
- La página no muestra nada durante ocho segundos, así que el usuario hace clic en el botón cuatro veces más.
- El log del servidor guarda cada entrada, incluida la entrada con un número de cuenta de cliente.

Una interfaz de demostración evita estos fallos con una pequeña cantidad de código. Esta lección construye una con la biblioteca estándar de Python, para que puedas ver cada parte. Después construye la misma demostración con dos frameworks populares y compara lo que cada uno hace por defecto.

## El concepto

### Una demostración es un contrato

Toda demostración tiene tres partes. La entrada es lo que el usuario puede enviar. La llamada al modelo convierte la entrada en una salida. La salida es lo que el usuario ve, y eso incluye los errores.

Escribe el contrato antes de escribir la página:

| Parte | Pregunta que hay que responder | Respuesta en esta lección |
|------|--------------------|-----------------------|
| Entrada | ¿Qué tipo, qué tamaño, qué caracteres? | Una cadena de 1 a 500 caracteres, sin caracteres de control |
| Llamada al modelo | ¿Cuánto tarda una llamada y qué cuesta? | Un modelo de palabras clave de juguete que se ejecuta en menos de un milisegundo sin coste |
| Salida | ¿Qué ve el usuario en caso de éxito y de fallo? | Una etiqueta, una puntuación y una respuesta, o un error JSON con una sugerencia |

Un notebook no tiene límite en ninguna de las tres partes. Una demostración pone un límite en cada parte, y el servidor aplica los límites a cada cliente.

```mermaid
flowchart LR
  Page[Formulario HTML] --> Size[Comprobar el tamaño del cuerpo]
  Size --> Token[Validar el token de acceso]
  Token --> Bucket[Depósito de tokens por cliente]
  Bucket --> Valid[Validar la entrada]
  Valid --> Cap[Límite diario de uso]
  Cap --> Model[Llamada al modelo]
  Model --> Reply[Respuesta JSON o eventos de tokens]
  Size -.->|413| Err[Error en JSON con una sugerencia]
  Token -.->|401| Err
  Bucket -.->|429| Err
  Valid -.->|422| Err
  Cap -.->|503| Err
```

Las comprobaciones se ejecutan en orden de coste. Una petición incorrecta se detiene en la primera comprobación que falla, así que casi no cuesta nada al servidor. La llamada al modelo va al final, porque es el único paso que cuesta dinero.

### Validar antes de que se ejecute el modelo

El navegador puede comprobar la entrada antes de enviar nada. Los atributos `maxlength` y `required` de un área de texto dan retroalimentación al usuario sin ninguna llamada de red. Estas comprobaciones solo ayudan a los usuarios honestos. Cualquier cliente puede enviar una petición sin usar la página, así que el servidor repite cada comprobación.

Pon las comprobaciones del servidor en orden de coste:

1. Lee la cabecera `Content-Length`. Rechaza un cuerpo que supere el límite antes de leerlo.
2. Analiza el cuerpo JSON. Rechaza un cuerpo que no sea un objeto JSON.
3. Comprueba los campos. Rechaza texto vacío, texto que supere el límite y caracteres de control.
4. Gasta una llamada al modelo solo en una petición que haya pasado todas las comprobaciones.

| Comprobación fallida | Estado HTTP | Código de error |
|--------------|-------------|------------|
| Sin cabecera `Content-Length` | 411 Length Required | `length_required` |
| `Content-Length` no es un número | 400 Bad Request | `bad_length` |
| Cuerpo de más de 4.096 bytes | 413 Content Too Large | `body_too_large` |
| El cuerpo se detiene antes de que lleguen `Content-Length` bytes | 408 Request Timeout | `request_timeout` |
| El tipo de contenido no es JSON | 415 Unsupported Media Type | `unsupported_media_type` |
| El cuerpo no es un objeto JSON | 400 Bad Request | `bad_json` |
| El texto falta, está vacío, es demasiado largo o tiene caracteres de control | 422 Unprocessable Content | `missing_text`, `empty_text`, `text_too_long`, `control_characters` |

RFC 9110 define estos códigos de estado y sus nombres.

Los ejemplos son parte del diseño de la entrada. Un ejemplo le muestra al usuario cómo es una buena entrada. También le ofrece a un revisor una prueba con un clic. Elige un ejemplo para cada clase de salida. Esta demostración tiene un ejemplo positivo, uno negativo y uno neutral.

### Mostrar que el modelo está funcionando

Una llamada al modelo puede tardar varios segundos. Sin retroalimentación, el usuario no puede distinguir un modelo lento de una página rota. Un usuario que no ve ningún cambio puede hacer clic de nuevo, y entonces el servidor recibe una segunda petición de pago.

La página de esta lección da cuatro tipos de retroalimentación:

- Deshabilita el botón de envío mientras se ejecuta una petición.
- Muestra el tiempo transcurrido y lo actualiza cada 100 milisegundos.
- Muestra el tiempo hasta el primer token cuando llega el primer token.
- Muestra el tiempo total cuando la petición termina.

Cuando estudiaste las [métricas de inferencia](../../08-inference-metrics-goodput/), el tiempo hasta el primer token (TTFT) era una métrica del servidor. La página de la demostración muestra el mismo número al usuario, medido en el navegador.

### Enviar la salida como un flujo

Un modelo de lenguaje produce su respuesta un token a la vez. Si el servidor espera al último token, el usuario espera toda la generación. Si el servidor envía cada token cuando está listo, el usuario empieza a leer tras el primer token.

Server-Sent Events (SSE) es el formato estándar para esto. La respuesta tiene el tipo de contenido `text/event-stream`. Cada evento es un grupo de líneas `event:` y `data:`, y una línea en blanco termina el evento. El estándar HTML de WHATWG define el formato.

```text
event: token
data: {"index":0,"text":"Label:"}

event: token
data: {"index":1,"text":" positive."}

event: done
data: {"label":"positive","score":1.0,"tokens":11}
```

El navegador tiene una interfaz `EventSource` para SSE, pero solo envía peticiones GET. Una petición GET pone la entrada en la URL, y los servidores web y los proxies escriben las URL en sus logs de acceso. Esta demostración envía en su lugar una petición POST con un cuerpo JSON. La página lee la respuesta con `fetch()` y `response.body.getReader()`, y analiza el formato de eventos por sí misma.

Un flujo tiene un problema que una única respuesta JSON no tiene. El servidor envía el estado 200 antes del primer token. Si el modelo falla después de eso, el servidor no puede cambiar el estado. Así que el servidor envía un evento `error` en el flujo, y la página muestra ese evento como un error.

Cuando construiste la [aplicación LLM de producción](../../../11-llm-engineering/13-production-app/), un framework enviaba los tokens por SSE por ti. Esta lección escribe el mismo protocolo a mano, para que puedas ver cada línea que el servidor envía.

### Escribir errores en los que el usuario pueda actuar

Un mensaje de error tiene dos funciones. Le dice al usuario qué ocurrió y le dice qué hacer a continuación. Una traza de pila no cumple ninguna de las dos para un desconocido.

Cada error de esta demostración tiene la misma forma JSON:

```json
{
  "error": {
    "code": "text_too_long",
    "message": "The text has 812 characters. The limit is 500.",
    "hint": "Shorten the text to 500 characters or fewer.",
    "request_id": "a8f3c2b435e3"
  }
}
```

- `code` es un nombre estable. El código cliente y las pruebas comparan contra él.
- `message` expone el hecho, con los números que el usuario necesita.
- `hint` le da al usuario una acción.
- `request_id` conecta un reporte de un usuario con una entrada del log.

RFC 9457 define un formato de error estándar para APIs HTTP, llamado problem details. Esta demostración usa una forma más pequeña para el mismo propósito. Usa RFC 9457 cuando otros equipos llamen a tu API.

### Compartir una demostración pública de forma segura

Un enlace público cambia quién puede enviar peticiones. Planifica un control para cada riesgo:

| Riesgo | Control en esta demostración | Control para una audiencia más amplia |
|------|----------------------|-------------------------------|
| Un cliente envía demasiadas peticiones | Un cubo de tokens por cliente, con 429 y `Retry-After` | Límites por usuario tras iniciar sesión |
| Personas desconocidas encuentran el enlace | Un token de acceso opcional en la cabecera `Authorization` | Inicio de sesión único con un proveedor de identidades |
| El coste total crece sin límite | Un límite de uso diario, con 503 y `Retry-After` | Límites de gasto y alertas en el proveedor del modelo |
| Entrada muy grande o inusual | Límite de tamaño de cuerpo, límite de longitud de texto, comprobación de caracteres de control | Moderación de contenido en la entrada y la salida |
| Los logs guardan entradas privadas | Registros con la longitud de la entrada y un hash con clave del cliente | Un periodo de retención y control de acceso sobre los logs |

Un cubo de tokens usa dos números. La capacidad es la ráfaga más grande que un cliente puede enviar. La tasa de recarga es la tasa de peticiones a largo plazo. Cada petición toma un token, y el cubo se recarga de forma continua hasta su capacidad:

```text
tokens = min(capacity, tokens + refill_rate * seconds_since_last_request)
acepta la petición si tokens >= 1, luego resta 1
```

Cuando el cubo está vacío, el servidor responde `429 Too Many Requests`. RFC 6585 define el estado 429 y permite al servidor añadir una cabecera `Retry-After`. Esta demostración siempre añade la cabecera, con el número de segundos hasta el próximo token. La página lee la cabecera y deshabilita el botón durante ese tiempo.

La demostración usa la dirección IP del cliente como clave del cubo. Detrás de un proxy inverso, cada petición proviene de la dirección del proxy, así que todos los usuarios comparten un cubo. En ese caso, lee la dirección del cliente de una cabecera que tu propio proxy establece. No confíes en esa cabecera de ninguna otra fuente, porque un cliente puede poner cualquier valor en ella.

Cuando estudiaste las [pasarelas de IA](../../19-ai-gateways/), la pasarela aplicaba límites de tasa por tenant. Una demostración necesita el mismo control a menor escala. Un límite de tasa controla a cada cliente, pero no controla el total. Cien clientes que se mantengan por debajo del límite pueden aun así usar todo el presupuesto. Un límite de uso cuenta todas las llamadas al modelo en un día y rechaza las llamadas tras un número fijo.

Los logs necesitan el mismo cuidado que la entrada. El handler por defecto de `http.server` escribe la dirección IP del cliente y la línea de petición en el error estándar. Si la entrada está en la URL, la entrada acaba en el log. Esta demostración reemplaza esa línea de log. Cada petición escribe un registro de log con la ruta, el estado, el código de error, la latencia y la longitud de la entrada. La dirección del cliente se convierte en un hash con clave, así que puedes contar las peticiones por cliente sin almacenar la dirección.

Diles a los usuarios qué conservas. La página de la demostración dice que el servidor conserva la longitud del texto y nunca el texto en sí.

### Cuando una demostración se convierte en un producto

Una demostración sirve a personas conocidas en sesiones cortas desde un único proceso. Estas señales te indican que la demostración es ya un producto:

- Personas fuera de tu equipo la usan cada semana.
- Alguien pide un objetivo de disponibilidad, o reporta una caída.
- Los usuarios piden iniciar sesión, guardar resultados o ver su historial.
- El coste semanal del modelo es una línea en un presupuesto.
- La entrada incluye datos que cubre un contrato o una ley.

| Propiedad | Demostración | Producto |
|----------|------|---------|
| Usuarios | Personas conocidas, sesiones cortas | Personas desconocidas, uso diario |
| Estado | Ninguno | Cuentas, historial, resultados guardados |
| Disponibilidad | Mejor esfuerzo, un proceso | Un objetivo escrito, réplicas, un responsable de guardia |
| Control de costes | Un límite de uso diario | Cuotas por usuario y facturación |
| Observabilidad | Un registro de log por petición | Trazas, métricas y alertas |

Cuando veas estas señales, mueve la demostración al stack de producción de la lección sobre la aplicación LLM de producción. Ese stack añade autenticación real, modelos de respaldo, tracing y seguimiento de costes por usuario.

```figure
demo-token-bucket
```

## Constrúyelo

El código es un único archivo, `code/main.py`, sin dependencias fuera de la biblioteca estándar. Ejecuta primero la autoprueba:

```bash
python3 code/main.py
npx tsx code/main.ts
```

La autoprueba comprueba el validador, el cubo de tokens, el formato del flujo y una ida y vuelta HTTP real. Inicia el servidor en un puerto libre, envía tres peticiones, detiene el servidor y termina. Inicia el servidor para un navegador solo cuando lo necesites:

```bash
python3 code/main.py --serve
npx tsx code/main.ts --serve
```

Abre `http://127.0.0.1:8000` en un navegador. Pulsa Ctrl+C para detener el servidor.

### Paso 1: La llamada al modelo

El modelo es un contador de palabras clave de juguete. Etiqueta el texto como positivo, negativo o neutral. También produce una respuesta breve, un token a la vez.

```python
def classify(text):
    words = WORD_RE.findall(text.lower())
    positive = sum(1 for word in words if word in POSITIVE)
    negative = sum(1 for word in words if word in NEGATIVE)
    score = (positive - negative) / max(1, positive + negative)
    if score > 0:
        label = "positive"
    elif score < 0:
        label = "negative"
    else:
        label = "neutral"
    return {"label": label, "score": round(score, 3), "positive_cues": positive,
            "negative_cues": negative, "words": len(words)}


def generate(text):
    result = classify(text)
    reply = (
        f"Label: {result['label']}. Positive cues: {result['positive_cues']}. "
        f"Negative cues: {result['negative_cues']}. Words read: {result['words']}."
    )
    parts = reply.split(" ")
    yield parts[0]
    for part in parts[1:]:
        yield " " + part
```

Un modelo real reemplaza `generate` y nada más. Pon una llamada a una API o un modelo local dentro de él. Mantén la firma: entra una cadena y salen tokens. El validador, los límites y la página quedan igual.

### Paso 2: Validación y respuestas de error

Una sola clase de excepción lleva todos los errores. Contiene el estado HTTP, un código estable, un mensaje, una sugerencia y cabeceras de respuesta opcionales.

```python
class DemoError(Exception):
    def __init__(self, status, code, message, hint, headers=None):
        super().__init__(message)
        self.status = status
        self.code = code
        self.message = message
        self.hint = hint
        self.headers = dict(headers or {})


def validate_text(payload, max_chars=MAX_CHARS):
    if "text" not in payload:
        raise DemoError(422, "missing_text", 'The field "text" is missing.', 'Add a "text" field with your input.')
    text = payload["text"]
    if not isinstance(text, str):
        raise DemoError(422, "text_not_string", 'The field "text" is not a string.', "Send the input as a string.")
    text = text.strip()
    if not text:
        raise DemoError(422, "empty_text", "The text is empty.", "Type a sentence or pick an example.")
    if len(text) > max_chars:
        raise DemoError(422, "text_too_long", f"The text has {len(text)} characters. The limit is {max_chars}.",
                        f"Shorten the text to {max_chars} characters or fewer.")
    if CONTROL_RE.search(text):
        raise DemoError(422, "control_characters", "The text contains control characters.",
                        "Remove the hidden characters, then send the text again.")
    return text
```

El validador elimina primero los espacios en blanco al principio y al final. Un texto de solo espacios falla entonces como vacío, y la sugerencia le dice al usuario qué escribir. `check_body_size` y `parse_json_body` usan el mismo patrón para los casos 411, 413, 415 y 400. `error_body` convierte cualquier `DemoError` en la forma JSON de la sección de conceptos.

### Paso 3: El cubo de tokens

```python
class TokenBucket:
    def __init__(self, capacity, refill_per_second, now):
        if capacity < 1:
            raise ValueError("capacity must be at least 1")
        if refill_per_second <= 0:
            raise ValueError("refill_per_second must be positive")
        self.capacity = float(capacity)
        self.refill_per_second = float(refill_per_second)
        self.tokens = float(capacity)
        self.updated = now

    def take(self, now, cost=1.0):
        elapsed = max(0.0, now - self.updated)
        self.tokens = min(self.capacity, self.tokens + elapsed * self.refill_per_second)
        self.updated = now
        if self.tokens >= cost:
            self.tokens -= cost
            return 0.0
        return (cost - self.tokens) / self.refill_per_second
```

`take` devuelve 0.0 cuando acepta la petición. Si no, devuelve los segundos hasta que el cubo tenga suficientes tokens. El servidor redondea ese valor hacia arriba y lo envía en `Retry-After`.

`RateLimiter` mantiene un cubo por cliente en un `OrderedDict`. Un lock protege el diccionario, porque `ThreadingHTTPServer` atiende cada petición en su propio hilo. Cuando el diccionario tiene más de `max_clients` entradas, el limitador elimina al cliente con la petición más antigua. Un cliente eliminado recibe un cubo lleno en su siguiente petición. Pon `max_clients` por encima del número de clientes activos que esperas.

El limitador toma un argumento `clock`. Las pruebas pasan un `FakeClock`, así que una prueba puede avanzar el tiempo diez segundos sin espera. `UsageCap` usa el mismo patrón de reloj para el total diario. Cuenta las llamadas en ventanas fijas de 86.400 segundos y devuelve los segundos hasta la siguiente ventana cuando la cuenta está llena.

### Paso 4: El flujo

```python
def sse_event(event, data):
    payload = json.dumps(data, separators=(",", ":"), ensure_ascii=False)
    return f"event: {event}\ndata: {payload}\n\n".encode("utf-8")


def stream_events(text, generate_fn=generate, delay=0.0, sleep=time.sleep):
    count = 0
    try:
        for token in generate_fn(text):
            yield sse_event("token", {"index": count, "text": token})
            count += 1
            if delay:
                sleep(delay)
    except Exception:
        yield sse_event("error", MODEL_ERROR)
        return
    result = classify(text)
    yield sse_event("done", {"label": result["label"], "score": result["score"], "tokens": count})
```

`json.dumps` escribe un salto de línea dentro de una cadena como los dos caracteres `\n`. Cada evento tiene por tanto una única línea de datos sin ningún salto de línea en crudo. Un salto de línea en crudo en los datos rompería el formato del evento.

El generador captura un fallo del modelo y envía un evento `error`, porque el servidor ya envió la línea de estado. Los argumentos `delay` y `sleep` ralentizan el flujo para un navegador, y mantienen las pruebas rápidas.

### Paso 5: El handler de peticiones

`DemoHandler` extiende a `BaseHTTPRequestHandler`. El handler POST ejecuta las comprobaciones en el orden de la sección de conceptos:

```python
def do_POST(self):
    app = self.server.app
    request_id = uuid.uuid4().hex[:12]
    client_id = self.client_address[0]
    started = time.perf_counter()
    route = self.path if self.path in self.routes else "other"
    status, code, chars = 200, None, 0
    try:
        declared = self.headers.get("Content-Length")
        try:
            if route == "other":
                raise DemoError(404, "not_found", "This endpoint does not exist.",
                                "Send requests to /api/predict or /api/stream.")
            size = check_body_size(declared, app.config.max_body_bytes)
        except DemoError:
            self.drain(int(declared) if declared and declared.isdigit() else 0)
            raise
        try:
            body = self.rfile.read(size)
        except TimeoutError:
            self.close_connection = True
            raise DemoError(408, "request_timeout", "The request body did not arrive in time.",
                            "Send the request again with the full body.") from None
        app.admit(client_id, self.headers.get("Authorization"))
        text = app.read_text(self.headers.get("Content-Type"), body)
        chars = len(text)
        app.charge()
        if route == "/api/predict":
            self.send_json(200, predict(text), request_id)
        else:
            code = self.send_stream(text, request_id)
    except DemoError as err:
        status, code = err.status, err.code
        self.send_error_json(err, request_id)
    except TimeoutError:
        status, code = 408, "request_timeout"
        self.close_connection = True
    except Exception:
        status, code = 500, "internal_error"
        self.send_error_json(DemoError(500, "internal_error", "The server failed on this request.",
                                       "Try again. Quote the request id if you report the problem."), request_id)
    finally:
        latency_ms = (time.perf_counter() - started) * 1000
        app.log.record(request_id, route, client_id, status, chars, latency_ms, code)
```

`admit` comprueba el token de acceso y el cubo de tokens. `charge` comprueba el límite diario. Se ejecuta al final, así que solo las peticiones válidas cuentan para el límite. Cada petición escribe un registro de log en el bloque `finally`, y eso incluye las peticiones rechazadas. El registro conserva `route`, nunca la ruta en crudo, porque una ruta puede llevar una query string con texto de usuario.

Cuatro detalles previenen fallos fáciles de pasar por alto:

- `timeout = 10` en la clase del handler cierra una conexión cuando el cliente deja de enviar. Sin él, un cliente que declara 100 bytes y envía 10 retiene un hilo del servidor indefinidamente. El handler envía un error JSON 408 con el id de la petición y cierra la conexión. Un timeout después de que el flujo empieza solo cierra la conexión, porque la línea de estado ya se ha enviado.
- `log_message` retorna sin salida. Esto elimina la línea de log por defecto con la dirección del cliente y la línea de petición.
- `drain` lee y descarta hasta 64 KiB de un cuerpo rechazado. RFC 1122 dice que TCP envía un reset cuando un host cierra una conexión con datos sin leer. El cliente puede entonces perder la respuesta 413.
- `send_stream` captura `BrokenPipeError` y cierra el generador. Cuando el usuario cierra la pestaña, el modelo se detiene y la petición no cuesta nada más.

`BaseHTTPRequestHandler` usa HTTP/1.0 por defecto. El final de un cuerpo transmitido como flujo es entonces el momento en que el servidor cierra la conexión. Un servidor que usa HTTP/1.1 envía el cuerpo con chunked transfer coding para el mismo propósito.

### Paso 6: La página

`render_page` devuelve un único documento HTML con un estilo en línea y un script en línea. La página no carga ningún script, fuente ni imagen externos. El script lee el flujo así:

```javascript
const reader = response.body.getReader();
const decoder = new TextDecoder();
let buffer = "";
while (true) {
  const chunk = await reader.read();
  if (chunk.done) { break; }
  buffer += decoder.decode(chunk.value, { stream: true });
  let cut = buffer.indexOf("\n\n");
  while (cut >= 0) {
    const frame = parseFrame(buffer.slice(0, cut));
    buffer = buffer.slice(cut + 2);
    cut = buffer.indexOf("\n\n");
    if (frame.event === "token") { output.textContent += frame.data.text; }
  }
}
```

Un fragmento de red puede terminar en medio de un evento. El lector conserva la parte incompleta en `buffer` hasta que llega la línea en blanco.

La página escribe la salida del modelo con `textContent` y nunca con `innerHTML`. La salida del modelo es texto no confiable. Supón que la página inserta una respuesta como HTML, y la respuesta contiene un elemento con un atributo `onerror`. Ese atributo puede entonces ejecutar código en el navegador del usuario.

El servidor también envía una cabecera `Content-Security-Policy` con `default-src 'none'`. La política permite un script en línea y un estilo en línea, identificados por sus hashes SHA-256. El navegador rechaza cualquier otro script, incluido uno que un atacante inyecte en la página.

```python
def csp_hash(source):
    digest = hashlib.sha256(source.encode("utf-8")).digest()
    return "'sha256-" + base64.b64encode(digest).decode("ascii") + "'"
```

### Paso 7: Ejecútalo e intenta romperlo

Inicia el servidor y luego usa `curl` desde una segunda terminal. Envía siete peticiones seguidas a un servidor recién iniciado. El cubo contiene cinco tokens y recibe un token nuevo cada dos segundos:

```bash
for i in 1 2 3 4 5 6 7; do
  curl -s -o /dev/null -w '%{http_code} ' -X POST http://127.0.0.1:8000/api/predict \
    -H 'Content-Type: application/json' -d '{"text": "ok"}'
done
```

```text
200 200 200 200 200 429 429
```

Espera diez segundos y luego envía un texto vacío:

```bash
curl -s -X POST http://127.0.0.1:8000/api/predict \
  -H 'Content-Type: application/json' -d '{"text": ""}'
```

```json
{"error": {"code": "empty_text", "message": "The text is empty.", "hint": "Type a sentence or pick an example.", "request_id": "e3e3599feaea"}}
```

Observa el flujo de eventos con `curl -N`, que desactiva el buffering de salida:

```bash
curl -N -X POST http://127.0.0.1:8000/api/stream \
  -H 'Content-Type: application/json' -d '{"text": "The screen is bright."}'
```

Para exigir un token de acceso, establece `DEMO_ACCESS_TOKEN` antes de iniciar el servidor. La página muestra entonces un campo para el token.

```bash
export DEMO_ACCESS_TOKEN="$(python3 -c 'import secrets; print(secrets.token_urlsafe(24))')"
echo "$DEMO_ACCESS_TOKEN"
python3 code/main.py --serve
npx tsx code/main.ts --serve
```

Ejecuta las pruebas:

```bash
python3 -m unittest discover -s code/tests -v
```

Las pruebas HTTP inician el servidor en el puerto 0, así que el sistema operativo elige un puerto libre. `tearDown` detiene el servidor y comprueba que su hilo ha terminado.

## Úsalo

Dos frameworks de Python construyen el mismo tipo de demostración con menos código: Gradio y Streamlit. Los dos ejemplos siguientes importan el contrato desde `main.py`, así que el validador y el modelo quedan igual. No necesitas ninguno de los dos frameworks para ejecutar `main.py` ni las pruebas.

### Componentes alrededor de una función

Gradio coloca una interfaz web alrededor de una función de Python. Los componentes de entrada y salida describen el contrato, y una función generadora envía salida parcial.

```python
import os

import gradio as gr

from main import EXAMPLES, MAX_CHARS, DemoError, classify, generate, validate_text


def label_text(text):
    try:
        clean = validate_text({"text": text})
    except DemoError as err:
        raise gr.Error(f"{err.message} {err.hint}")
    label = classify(clean)["label"]
    reply = ""
    for token in generate(clean):
        reply += token
        yield reply, label


demo = gr.Interface(
    fn=label_text,
    inputs=gr.Textbox(label="Text to label", lines=5, max_length=MAX_CHARS),
    outputs=[gr.Textbox(label="Reply"), gr.Textbox(label="Label")],
    examples=list(EXAMPLES),
    flagging_mode="never",
)

if __name__ == "__main__":
    demo.queue(max_size=20).launch(auth=("demo", os.environ["DEMO_PASSWORD"]))
```

Cada `yield` reemplaza el valor completo de la salida. La función produce por tanto la respuesta completa hasta ese momento en cada paso.

Establece `flagging_mode` a propósito antes de compartir un enlace. El modo por defecto muestra un botón de flag. Cuando un usuario lo pulsa, Gradio escribe la entrada y la salida en un archivo CSV del servidor. El valor `"never"` elimina el botón.

`queue(max_size=20)` limita el número de peticiones en espera. El límite de concurrencia por defecto es una llamada en ejecución por evento. Un modelo lento atiende entonces a un usuario a la vez hasta que subas el límite. Gradio también crea endpoints de API cuando se lanza la aplicación, así que los scripts pueden llamar a la demostración sin la página. Tu límite de tasa debe aplicarse también a esos endpoints.

### Un script que se reejecuta con cada entrada

Streamlit ejecuta todo tu script de arriba abajo cada vez que el usuario cambia un widget. Un formulario recoge los valores de sus widgets y los envía en un solo lote cuando el usuario pulsa el botón de envío.

```python
import streamlit as st

from main import EXAMPLES, MAX_CHARS, DemoError, classify, generate, validate_text

st.title("Toy sentiment demo")
st.caption("Do not paste private data.")

example = st.selectbox("Start from an example", ["", *EXAMPLES])
with st.form("demo"):
    text = st.text_area("Text to label", value=example, max_chars=MAX_CHARS)
    submitted = st.form_submit_button("Run model")

if submitted:
    try:
        clean = validate_text({"text": text})
    except DemoError as err:
        st.error(f"{err.message} {err.hint}")
    else:
        st.write_stream(generate(clean))
        st.write(f"Label: {classify(clean)['label']}")
```

`st.write_stream` toma el generador directamente y escribe cada fragmento cuando llega. Carga un modelo real con `@st.cache_resource`, porque el script se ejecuta de nuevo en cada envío. El decorador mantiene una copia del modelo para todas las sesiones.

### Qué hace cada opción por defecto

| Necesidad | Biblioteca estándar (esta lección) | Gradio | Streamlit |
|------|--------------------------------|--------|-----------|
| Formulario, ejemplos, área de resultados | Escribes el HTML | `Interface` los construye a partir de componentes y `examples` | Widgets como `st.text_area` y `st.selectbox` |
| Límite de longitud de la entrada | `maxlength` en la página y una comprobación en el servidor | `max_length` en `Textbox` | `max_chars` en `st.text_area` |
| Salida parcial | Escribes SSE y el lector del flujo | Una función generadora, donde cada `yield` reemplaza la salida | `st.write_stream` con un generador de fragmentos |
| Indicador de progreso | Escribes el temporizador | Un indicador de progreso en el área de salida, establecido por `show_progress` | `st.write_stream` muestra cada fragmento cuando llega |
| Errores para el usuario | JSON con `code`, `message`, `hint`, `request_id` | `raise gr.Error(...)` muestra el mensaje | `st.error(...)` muestra el mensaje |
| Concurrencia | Un hilo por petición, sin límite | Una cola, con una llamada en ejecución por evento por defecto | Cada interacción ejecuta el script de nuevo para esa sesión |
| Enlace público | Tú ejecutas el servidor y el dominio | `launch(share=True)` da un enlace que caduca tras una semana | Despliegas la aplicación en un servidor |
| Inicio de sesión | Una comprobación de token bearer | `launch(auth=...)` con nombres de usuario y contraseñas | `st.login()` con un proveedor de OpenID Connect |
| Límite de tasa y tope de coste | Cubo de tokens y límite diario | Tu código, con la dirección del cliente de la petición | Tu código |
| Entrada que la herramienta escribe en disco | Solo la longitud de la entrada, en el log | Muestras marcadas con flag en un archivo CSV, salvo que `flagging_mode="never"` | Tu código decide |

Los frameworks ahorran la mayor parte del trabajo en la página: el formulario, los ejemplos, el indicador de progreso y la salida parcial. Ahorran menos trabajo en los riesgos de un enlace público. En las tres versiones, el límite de tasa, el tope de coste y la privacidad del log son tu trabajo. La versión de biblioteca estándar muestra cada una de estas partes, así que sabes qué comprobar en un framework.

## Publícalo

Esta lección produce `outputs/skill-demo-interface-checklist.md`. Dale una descripción de una demostración de modelo o de su código. Devuelve una revisión de aprobado o rechazado del contrato, la retroalimentación, los errores y los controles para un enlace público. Cada fallo viene con una corrección.

## Ejercicios

1. Establece `BUCKET_CAPACITY` en 2 y `REFILL_PER_SECOND` en 1. Predice la salida del bucle de siete peticiones. Después ejecútalo y compara.
2. Añade un campo `language` al cuerpo de la petición. Acepta solo `"en"`. Devuelve un error 422 con una sugerencia para cualquier otro valor, y añade dos pruebas.
3. Encuentra una frase que el modelo de juguete etiquete mal, como "The screen is not good." Añádela como un cuarto ejemplo, con una nota en la página que explique la limitación.
4. Pon la demostración detrás de un proxy inverso en tu máquina. Añade una opción `trust_proxy` que lea `X-Forwarded-For` solo de la dirección del proxy. Escribe una prueba que demuestre que un cliente no puede elegir su propia clave de cubo.
5. Reemplaza `generate` por una llamada a una API de modelo que devuelva tokens como un flujo. Mantén el validador, los límites y el formato de eventos. Compara el tiempo hasta el primer token en la página con la latencia en el log del servidor.

## Términos clave

| Término | Lo que la gente dice | Lo que significa en realidad |
|------|-----------------|------------------------|
| Contrato de demostración | "La UI" | Los límites de la entrada, la llamada al modelo y la forma de la salida, incluidos los errores |
| Cubo de tokens | "Un limitador de tasa" | Un contador por cliente que se recarga a una tasa fija hasta una capacidad. Cada petición usa un token |
| Retry-After | "Inténtalo más tarde" | Una cabecera de respuesta con el número de segundos, o una fecha, tras los cuales el cliente puede volver a intentarlo |
| Server-Sent Events | "Streaming" | Una respuesta `text/event-stream` de líneas `event:` y `data:`, con una línea en blanco tras cada evento |
| Tiempo hasta el primer token | "Latencia" | El tiempo desde la petición hasta el primer token en la pantalla del usuario |
| Límite de uso | "El presupuesto" | Un límite sobre el número total de llamadas al modelo en una ventana de tiempo, para todos los clientes en conjunto |
| Hash con clave | "Un ID anónimo" | Un HMAC de la dirección del cliente con una sal secreta. Es un seudónimo: cualquiera con la sal puede comprobar una dirección conocida |
| Content Security Policy | "CSP" | Una cabecera de respuesta que le dice al navegador qué scripts, estilos y conexiones puede usar la página |

## Lecturas adicionales

- [Documentación de `http.server` de Python](https://docs.python.org/3/library/http.server.html): las clases de servidor, el comportamiento por defecto HTTP/1.0, la línea de log por defecto y la advertencia de que el módulo no es para producción.
- [Estándar HTML de WHATWG, server-sent events](https://html.spec.whatwg.org/multipage/server-sent-events.html): el formato de flujos de eventos y la interfaz `EventSource`.
- [MDN, Uso de Server-Sent Events](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events): ejemplos del formato de eventos y de la API del navegador.
- [MDN, Uso de streams legibles](https://developer.mozilla.org/en-US/docs/Web/API/Streams_API/Using_readable_streams): cómo leer un cuerpo de respuesta `fetch()` fragmento a fragmento.
- [MDN, Uso de la Fetch API](https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API/Using_Fetch): peticiones con un cuerpo JSON y manejo de la respuesta.
- [MDN, 429 Too Many Requests](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status/429) y [MDN, Retry-After](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Retry-After): el estado de límite de tasa y su cabecera.
- [MDN, Content Security Policy](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CSP): hashes para scripts en línea y la directiva `default-src`.
- [RFC 6585](https://www.rfc-editor.org/rfc/rfc6585.html): códigos de estado HTTP adicionales, incluido el 429.
- [RFC 9110](https://www.rfc-editor.org/rfc/rfc9110.html): semántica HTTP, incluidos 413, 415 y 422.
- [RFC 9457](https://www.rfc-editor.org/rfc/rfc9457.html): problem details, un formato de error JSON estándar para APIs HTTP.
- [RFC 1122](https://www.rfc-editor.org/rfc/rfc1122.html): requisitos de host, incluido el reset de TCP al cerrar con datos sin leer (sección 4.2.2.13).
- [Gradio, Cómo compartir tu aplicación](https://gradio.app/guides/sharing-your-app): enlaces para compartir, autenticación, la página de la API y límites de tasa.
- [Gradio, Salidas en streaming](https://gradio.app/guides/streaming-outputs): funciones generadoras como salida parcial.
- [Gradio, Interface](https://gradio.app/docs/gradio/interface): `examples`, `flagging_mode` y `concurrency_limit`.
- [Gradio, Uso del flagging](https://gradio.app/guides/using-flagging): dónde se guardan en disco las muestras marcadas con flag.
- [Streamlit, Conceptos básicos](https://docs.streamlit.io/get-started/fundamentals/main-concepts): el flujo de datos de reejecución.
- [Streamlit, st.write_stream](https://docs.streamlit.io/develop/api-reference/write-magic/st.write_stream) y [Streamlit, Caching](https://docs.streamlit.io/develop/concepts/architecture/caching): salida parcial y un modelo que se carga una vez.
- [Streamlit, st.login](https://docs.streamlit.io/develop/api-reference/user/st.login): inicio de sesión con un proveedor de OpenID Connect.