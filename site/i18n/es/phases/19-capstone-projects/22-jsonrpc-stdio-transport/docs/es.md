# JSON-RPC 2.0 sobre stdio delimitado por saltos de línea

> El transporte entre un cliente de modelo y un servidor de herramientas es JSON-RPC sobre stdio. Implementarlo a mano una vez te enseña qué aporta cada capa de enmarcado.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 13, lecciones 01-07; Fase 14, lección 01
**Tiempo:** ~90 minutos

## Objetivos de aprendizaje
- Hablar JSON-RPC 2.0 enmarcado como JSON delimitado por saltos de línea sobre stdin y stdout.
- Mapear los cinco códigos de error estándar (-32700, -32600, -32601, -32602, -32603) y exponerlos con la semántica correcta.
- Distinguir peticiones, respuestas, notificaciones y lotes sin inventar nuevas claves en el sobre.
- Gestionar un error de análisis por línea sin envenenar el resto del flujo.
- Construir una demo que se termina sola usando io.BytesIO para que la lección se ejecute sin lanzar un proceso hijo.

```figure
cf-jsonrpc-frames
```

## Por qué JSON-RPC sigue siendo la lingua franca

Un agente de programación en 2026 habla con quizá doce servidores de herramientas en una sola sesión. Cada servidor es un proceso separado o un endpoint remoto. El formato en el cable ha sido el mismo desde 2013. JSON-RPC 2.0 es una especificación de dos páginas. Sobrevive porque las alternativas (gRPC, HTTP por llamada, binario personalizado) imponen todas una contrapartida que JSON-RPC no impone: eligen o streaming, o lotes, o acoplamiento al transporte. JSON-RPC es simétrico a través de stdio, sockets, websockets y HTTP, y un cliente puede dirigir un servidor que nunca ha visto si ambos respetan la especificación.

Esta lección construye la variante stdio. JSON delimitado por saltos de línea. Cada petición es una línea. Cada respuesta es una línea. El límite de transporte es `\n`.

## La forma en el cable

Existen cuatro formas de sobre. Dos las habla el cliente. Dos las habla el servidor.

```mermaid
sequenceDiagram
    participant Client
    participant Server
    Client->>Server: request {jsonrpc:"2.0", id:7, method:"foo", params:{...}}
    Server-->>Client: success {jsonrpc:"2.0", id:7, result:{...}}
    Client->>Server: notificación {jsonrpc:"2.0", method:"bar", params:{...}} (sin id)
    Note over Server: sin respuesta para notificaciones
    Client->>Server: solicitud que falla
    Server-->>Client: error {jsonrpc:"2.0", id:7 or null, error:{code, message, data?}}
```

Una notificación no tiene `id`. El servidor no debe responder a ella. Si un servidor devuelve una respuesta a una notificación, el cliente no tiene forma de asociarla a un punto de llamada. Esa única regla mantiene simple la aritmética del enmarcado.

Un lote es un array JSON de peticiones o notificaciones. El servidor responde con un array de respuestas, en cualquier orden, una por cada entrada que no sea notificación. Si todas las entradas del lote son notificaciones, el servidor no devuelve nada.

## Los cinco códigos de error

```text
-32700  Parse error      El JSON no se pudo analizar
-32600  Invalid Request  La forma del sobre es incorrecta
-32601  Method not found
-32602  Invalid params
-32603  Internal error
```

Los códigos entre -32000 y -32099 están reservados para errores definidos por el servidor. Todo lo demás queda definido por la aplicación. La lección se ciñe a los cinco. Si tu handler lanza una excepción, el transporte la envuelve como -32603 con el nombre de la clase de la excepción en `data.exception`.

Un error de análisis tiene una regla especial. El `id` en la respuesta es `null`, porque la petición nunca se analizó lo suficiente como para extraer un id.

## Enmarcado por saltos de línea y la demo con BytesIO

El transporte lee una línea a la vez. Una línea son los bytes hasta `\n`, incluido. Si una línea no se puede analizar, el transporte escribe una respuesta -32700 con `id: null` y continúa. El flujo no se envenena. La línea siguiente se analiza desde cero.

Para la lección envolvemos un par `io.BytesIO` como stdin y stdout. El servidor lee peticiones hasta EOF, escribe una respuesta por cada una y retorna. El cliente lee las respuestas de vuelta. No se lanza ningún proceso. No hay timeouts. El comportamiento del transporte es idéntico al de una tubería de subprocess real porque la interfaz `io` de Python presenta el mismo contrato `.readline()` y `.write()`.

## Despacho de métodos

El transporte no sabe qué métodos existen. Lo delega a un callable `handler(method, params)` que proporciona el harness. El handler devuelve un resultado o lanza una excepción. Tres clases de excepción exponen códigos específicos.

```text
MethodNotFound -> -32601
InvalidParams  -> -32602
Cualquier otra  -> -32603 con el nombre de la excepción en data
```

El transporte nunca ve un registro de herramientas. El registro queda detrás del handler. Esta es la separación en capas que queremos. El transporte habla JSON-RPC. El registro habla formas de herramientas. El dispatcher (lección veintitrés) los cose juntos.

## Comportamiento del flujo ante errores

```text
cliente escribe            servidor lee             servidor escribe
---------------            -----------              -------------
{...solicitud válida...}   analiza ok               {...respuesta, id coincide...}
{...json roto...           falla el parseo          {id:null, error: -32700}
{...solicitud válida...}   analiza ok               {...respuesta, id coincide...}
{...sin method...}         sobre no válido          {id:X, error: -32600}
```

Una línea con JSON mal formado no detiene el bucle. Un campo `method` ausente no detiene el bucle. Una excepción del handler no detiene el bucle. El transporte sigue leyendo hasta EOF.

## Notificaciones y flujos asimétricos

Una notificación es fire-and-forget. El harness usa notificaciones para eventos de progreso, señales de cancelación y líneas de log. Las notificaciones son la forma en que una herramienta de larga ejecución puede enviar actualizaciones de estado en streaming sin un round-trip por cada una.

La lección implementa un helper de notificación saliente, `write_notification`. El servidor lo usa para emitir progreso mientras hay una petición en curso. La demo muestra el patrón: llega una petición, el handler emite dos notificaciones de progreso y luego escribe la respuesta final.

## Cómo leer el código

`code/main.py` define `StdioTransport`, el helper de análisis (`parse_request`), los tres helpers de escritura (`write_response`, `write_error`, `write_notification`) y el bucle de despacho `serve`. Las constantes de los códigos de error viven a nivel de módulo.

`code/tests/test_transport.py` cubre los cinco códigos de error, las notificaciones (sin respuesta escrita), los lotes (array de entrada, array de salida, notificaciones omitidas), el JSON mal formado (error de análisis y continuar) y el flujo asimétrico en el que un handler escribe una notificación a mitad de llamada.

## Para profundizar

Este transporte es suficiente para las lecciones que siguen. Los transportes de producción añaden tres cosas. Un campo de id de correlación que sobrevive al reenvío (tu `id` ya es eso, pero en una malla necesitas también un trace id externo). Un canal de cancelación (una notificación como `$/cancelRequest` con el id de la llamada en curso). Y un handshake de negociación de content-type para que el mismo socket pueda hablar JSON-RPC y Streamable HTTP. Ninguno de ellos cambia el cable. Añaden metadatos.