# Traza del flujo de interacción con el modelo

Una referencia de una página para el dominio "Architecture and Components" de MCPA, alineada a MCP 2026-07-28.
Consúltala junto a una implementación del host mientras decides qué debe hacer una llamada a herramienta en cada turno.

## Las cinco etapas, en orden

| Etapa | Quién actúa | Qué ocurre | ¿Pasa por la red? |
|-------|-------------|------------|-------------------|
| 1. Construir contexto | Host | Las entradas de tools/list en caché pasan a ser la vista del modelo: name, description, inputSchema, annotations | No, es una lectura del host sobre un resultado en caché |
| 2. Seleccionar y redactar | Modelo | El modelo elige una herramienta y redacta los argumentos a partir de la conversación en curso | No, es una decisión dentro del host |
| 3. Confirmar | Host | Una persona ve las entradas redactadas; una herramienta destructiva necesita un sí antes de que se envíe nada | No, salvo que se apruebe |
| 4. Llamar | Cliente | Una decisión aprobada se convierte en tools/call, con la versión de protocolo y las capacidades en params._meta | Sí |
| 5. Responder | Host, luego modelo | El contenido del resultado vuelve al contexto; el modelo responde a partir de lo que la herramienta dijo realmente | El resultado pasa por la red, la respuesta no |

## Lo que ve el modelo, antes y después

Antes de una llamada, el modelo ve solo `name`, `description`, `inputSchema` y `annotations` cuando un servidor los envió. No ve el código del servidor, las credenciales ni los metadatos del registro. Después de una llamada, el modelo ve `content`, `structuredContent` cuando la herramienta define un `outputSchema`, y la bandera `isError`. Nunca ve un detalle crudo del transporte, como un estado HTTP o una cabecera.

## Tres formas en que un resultado de tools/call encamina el bucle

| Resultado | resultType | isError | Qué hace el bucle a continuación |
|-----------|------------|---------|----------------------------------|
| Éxito | complete | false | Entrega el contenido (y structuredContent) al modelo; responde |
| Error de ejecución de herramienta | complete | true | Entrega el contenido al modelo; este reintenta con argumentos corregidos y un id nuevo, sin inputResponses |
| Necesita más entrada | input_required | no presente | El host reúne la respuesta (elicitation/create, sampling/createMessage o roots/list) y reintenta con un id nuevo, inputResponses y requestState copiado exactamente |

Un error JSON-RPC, como una herramienta desconocida en `-32602`, es un cuarto desenlace y no es un resultado de `tools/call` en absoluto. No lleva nada sobre lo que el modelo pueda actuar, así que un bucle bien construido no reenvía la petición idéntica.

## La puerta de confirmación

```text
lee annotations de la definición de herramienta en caché
read_only  = annotations.readOnlyHint     (por defecto false)
destructive = annotations.destructiveHint (por defecto true, significativo solo si no es de solo lectura)
la puerta se activa cuando: (not read_only) and destructive
```

Una herramienta que se entrega sin bloque `annotations` alguno es destructiva según estos valores por defecto. Muestra las entradas redactadas a una persona antes de que el cliente envíe nada. Si se deniega, el cliente nunca construye la petición, así que la denegación no deja nada en la red, solo una nota en el estado propio del host.

## Ejemplo trabajado (de code/main.py)

- `get_forecast({})` devuelve un error de ejecución de herramienta que nombra la `city` faltante; el reintento,
  `get_forecast({"city": "Pune"})`, usa un id nuevo y tiene éxito.
- `open_ticket({"title": "..."})` devuelve `input_required` pidiendo a una persona que confirme la prioridad; el
  reintento lleva `inputResponses` y la cadena `requestState` exacta que emitió el servidor, sin que el cliente la
  lea, y solo entonces existe el ticket.
- `close_ticket` se entrega sin `annotations`, así que es destructiva por defecto. Una llamada propuesta se
  aprueba y llega a la red; una segunda se deniega y nunca se convierte en petición.
- `archive_ticket` no existe en el servidor. La llamada se envía una vez, vuelve `-32602` y no se reintenta con
  el mismo nombre y los mismos argumentos.

## Lista de comprobación para un bucle de host

- Construye el contexto del modelo a partir de un resultado de tools/list en caché y con orden determinista; nunca
  reordenes el array entre turnos, ya que la mayoría de proveedores de modelos almacenan en caché el prefijo del
  prompt en el que va inserto.
- Aplica los valores por defecto de las anotaciones, no solo las anotaciones que el servidor se molestó en enviar,
  antes de decidir si una llamada necesita el sí de una persona.
- Muestra las entradas redactadas, no solo el nombre de la herramienta, antes de confirmar una llamada sensible.
- Trata isError true como una señal para reintentar con correcciones, nunca como un motivo para detener el bucle.
- Trata input_required como un mecanismo distinto de isError: siempre reintenta con un id nuevo y un eco exacto de
  requestState, usando inputResponses con las claves que el servidor nombró.
- Trata un error JSON-RPC como una señal para dejar de reintentar esa petición exacta, no como un motivo para ocultar
  el fallo al modelo por completo.
- Responde a partir del contenido que una herramienta devolvió realmente, no de un resumen inventado al margen.

Fuente: `certifications/mcpa/research/mcp-2026-07-28-brief.md`, secciones 5, 7 y 10.
