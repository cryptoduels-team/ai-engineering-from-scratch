# El flujo de interacción con el modelo

> Una llamada de herramienta no es un solo mensaje en la red. Es un bucle que el host ejecuta entre un usuario, un modelo y un servidor, y cada vuelta de ese bucle decide qué verá el modelo a continuación.

**Tipo:** Referencia
**Idiomas:** Python
**Prerequisitos:** Lección 09
**Tiempo:** ~45 minutos

## Objetivos de aprendizaje

- Trazar el camino completo desde una petición del usuario hasta un host que construye el contexto del modelo, una selección de herramienta, una puerta de confirmación, un `tools/call`, la ejecución del servidor, y el resultado volviendo al modelo
- Enunciar exactamente qué ve el modelo en cada vuelta: nombres de herramientas, descripciones y schemas antes de una llamada, y contenido o un flag `isError` después de ella
- Aplicar una puerta de confirmación que muestre al usuario los datos de entrada redactados de una herramienta antes de transmitir una llamada destructiva, usando los valores predeterminados de anotaciones de la lección de lectura de manifiestos
- Explicar por qué el orden determinista de herramientas protege tanto la caché propia de un cliente como la caché de prompt del proveedor del modelo
- Distinguir una interrupción `input_required`, un error de ejecución de herramienta y un error de protocolo por cómo cada uno cambia lo que hace el bucle después

## El problema

Las últimas lecciones cubrieron los documentos que un servidor entrega a un cliente: un resultado de descubrimiento, una lista de herramientas, un manifiesto que vale la pena leer con sospecha. Nada de eso explica lo que realmente pasa en el momento en que una persona escribe una petición. Una definición de herramienta sentada en `tools/list` es inerte hasta que algo la convierte en una decisión, una llamada al servidor y una respuesta, y ese algo es un bucle que ejecuta el host, no una sola petición. Salta el estudio del bucle y aún podrás responder preguntas sobre formas de mensaje, pero perderás las de comportamiento: ¿el cliente reintenta una llamada malformada?, ¿muestra una acción destructiva a una persona antes de enviarla?, ¿reordenar el array de herramientas entre vueltas rompe en silencio una caché de la que dependía el proveedor del modelo?

Dos tipos distintos de error viven en este bucle, y el examen sondea ambos. El primero son errores de protocolo: enviar un error JSON-RPC crudo directamente de vuelta al modelo y esperar que se arregle solo, u olvidar que un reintento tras un resultado `input_required` necesita un id nuevo y un eco exacto de `requestState`. El segundo son errores de diseño del host que no requieren enviar mensajes: saltarse el aviso de confirmación, esconder los argumentos redactados de una herramienta al usuario antes de una llamada sensible, o rebarajar la lista de herramientas cada vuelta. Un cliente puede ser perfectamente conforme a la especificación en los mensajes y aun así hacer mal este bucle, porque la mitad es política del host que la especificación solo recomienda.

## El concepto

Recuerda la separación de la lección de hosts, clientes y servidores: un host ejecuta un cliente por servidor y posee la conversación con el modelo, mientras que el cliente es solo la capa fina que convierte una decisión en una petición. El bucle que traza esta lección tiene cinco etapas, y cada una le pasa el turno a la siguiente.

Primero, el host construye el contexto del modelo. Ya posee un resultado `tools/list` cacheado (de la lección de descubrimiento) y convierte cada entrada en exactamente lo que el modelo verá: `name`, `description`, `inputSchema` y `annotations` cuando un servidor se molestó en enviarlas. Nada sobre cómo está implementada la herramienta cruza esta frontera. El modelo nunca ve código de servidor, credenciales, ni los metadatos de registro del manifiesto, solo los mismos campos que un revisor lee en la lección del manifiesto.

Segundo, el modelo, en este lab una pequeña función determinista que hace de sustituto de un LLM, lee el contexto más la petición del usuario y redacta un nombre de herramienta y argumentos. Nada aquí es aún un mensaje del protocolo. Es una decisión dentro del host.

Tercero, antes de que el cliente envíe nada, el host ejecuta una puerta de confirmación. La especificación dice que una persona debería poder denegar una invocación y que un cliente debería mostrar los datos de entrada de una herramienta antes de llamar, y los valores predeterminados de anotaciones de la lección del manifiesto deciden cuándo se dispara esa puerta: `readOnlyHint` por defecto false y `destructiveHint` por defecto true, así que una herramienta sin ningún bloque `annotations` es destructiva por defecto y necesita un sí antes de ir a ninguna parte. Si la puerta deniega, el bucle termina ahí mismo. El cliente nunca construye un `tools/call`, así que una acción denegada no deja ningún rastro en los mensajes, solo una nota que el host añade a su propio estado.

Cuarto, una llamada aprobada se convierte en un `tools/call` ordinario, llevando `params._meta` con la versión de protocolo y capacidades como cualquier otra petición en esta currícula. El servidor ahora puede responder de tres maneras distintas, y cada una enruta el bucle a otro lugar.

```json
{"jsonrpc": "2.0", "id": 5, "result": {"resultType": "input_required", "inputRequests": {"priority": {"method": "elicitation/create", "params": {"mode": "form", "message": "What priority should this ticket have?", "requestedSchema": {"type": "object", "properties": {"priority": {"type": "string"}}, "required": ["priority"]}}}}, "requestState": "eyJ0aXRsZSI6IlZQTiBkcm9wcyJ9"}}
```

Un `resultType` de `complete` con `isError` false es el camino fácil: el modelo lee `content` y, cuando la herramienta define un `outputSchema`, `structuredContent`, y el host pliega eso directamente en una respuesta. Un resultado `complete` con `isError` true es un error de ejecución de herramienta, la separación de dos canales de error de la lección del problema de integración aplicada dentro del bucle: el modelo lee la explicación y puede reintentar con argumentos corregidos usando un id fresco, sin `inputResponses` involucrados, porque esto es solo otra llamada ordinaria, no el patrón de múltiples viajes de ida y vuelta. Un resultado `input_required` es ese patrón (informe, sección 7): el servidor necesita algo que no tiene, entregado vía `elicitation/create`, `sampling/createMessage` o `roots/list`, y el host debe reunir la respuesta y reintentar la misma llamada con un id JSON-RPC nuevo, `inputResponses` indexadas como el servidor las nombró, y `requestState` devuelto exactamente, byte por byte. El cliente nunca abre esa cadena para leerla. Por último, un error JSON-RPC como una herramienta desconocida en `-32602` es un error de protocolo, y el bucle no debería reintentarlo idénticamente: nada de la petición cambió, así que nada del resultado tampoco cambiará.

Quinto, una vez que el host tiene un resultado `complete` o ha decidido que una rama no está soportada, alimenta el contenido de vuelta al contexto vivo del modelo y el modelo produce una respuesta que debería referenciar lo que la herramienta realmente devolvió, no una suposición hecha independientemente de ella.

Una propiedad más abarca cada vuelta de este bucle: `tools/list` debería devolver el mismo orden cada vez que el conjunto subyacente no haya cambiado. Eso no es cosmético. El host típicamente construye el array de contexto del modelo una vez y lo reutiliza entre vueltas, y la mayoría de proveedores de modelo cachean el prefijo de prompt dentro del que ese array se sienta. Reordenar el array, incluso insertando una herramienta recién descubierta en el medio en vez de anexarla al final, invalida esa caché y puede costar más tokens que las definiciones mismas. El orden determinista es lo que permite a un cliente confiar en su propia caché y lo que mantiene la caché del proveedor del modelo caliente vuelta tras vuelta.

```figure
mcpa-10-interaction-flow
```

## Laboratorio interactivo

La figura traza una petición a través de las cinco etapas. Sigue la fila superior desde la petición de un usuario hasta el host construyendo contexto, el modelo seleccionando una herramienta y la puerta de confirmación. Dos caminos salen de la puerta: una llamada aprobada continúa directa al servidor, una denegada cae directo a la caja punteada de abajo, retenida y nunca enviada. Debajo del servidor, tres resultados se abren en abanico: un resultado completo fluye hacia abajo hasta la respuesta, mientras que un error de ejecución de herramienta y un resultado `input_required` vuelven ambos hacia arriba al modelo, punteados para marcarlos como reintentos en vez de progreso hacia adelante. Nota que los dos caminos de reintento se parecen en la imagen pero no son el mismo mecanismo: solo uno de ellos lleva un id nuevo y un `requestState` ecoado.

## Laboratorio de práctica

Abre `code/main.py` y ejecútalo desde el directorio de la lección:

```bash
python3 code/main.py
```

La transcripción imprime nueve pares de petición y respuesta. Lee las dos primeras llamadas `get_forecast`: el modelo redacta un conjunto de argumentos vacío, el servidor responde con `isError: true` nombrando el campo faltante, y solo entonces el modelo rellena la ciudad que ya tenía en la propia frase del usuario y llama de nuevo con un id nuevo. Lee a continuación las dos llamadas `open_ticket`: la primera tiene un `title` válido y aun así vuelve `input_required`, porque este servidor siempre pide a una persona confirmar la prioridad en vez de dejar que el modelo la adivine, y el reintento lleva `inputResponses` más la cadena `requestState` exacta que el servidor devolvió, sin leer ni modificar. Luego mira la sección de la puerta de confirmación de la salida: `close_ticket` se entrega sin ningún bloque `annotations` en absoluto, así que el host la trata como destructiva por los propios valores predeterminados de la especificación y muestra ambas llamadas propuestas a una persona antes de enviar nada. Un ticket es aprobado y se transmite; el otro es denegado porque un ticket de baja prioridad necesita un segundo revisor, y nunca llega a ser un `tools/call` en absoluto. Por último, el modelo intenta una herramienta llamada `archive_ticket` que este servidor no expone, recibe `-32602`, y no intenta la llamada idéntica otra vez. La línea de respuesta final abajo cita contenido real de las llamadas exitosas en vez de inventar un resumen. Prueba a cambiar `choose_priority` o `approve_close` y vuelve a ejecutar para ver un camino distinto por el mismo bucle.

## Artefacto entregado

`outputs/interaction-flow-trace.md` es una traza y tabla de decisión de una página: qué ve el modelo antes y después de una llamada, las tres maneras en que un resultado de `tools/call` enruta el bucle, y una lista de comprobación para construir un bucle de host que muestre los datos de entrada antes de llamar y nunca reintente un error de protocolo idénticamente.

## Verifícalo

Ejecuta los tests desde el directorio de la lección:

```bash
python3 -m unittest discover code/tests
```

Comprueban las afirmaciones de esta lección: que `tools/list` devuelve definiciones de herramientas en el mismo orden determinista cada vez, que cada petición de la sesión lleva la versión de protocolo y capacidades en `_meta`, que una petición a la que le falta `_meta` es rechazada con `-32602`, que una herramienta sin bloque `annotations` queda destructiva por defecto y necesita confirmación mientras que una herramienta explícitamente de solo lectura o no destructiva no, que la puerta de confirmación impide que se envíe una llamada `close_ticket` denegada mientras una aprobada sí llega, que el error de ejecución de herramienta de `get_forecast` se alimenta de vuelta y la llamada corregida triunfa con un id nuevo, que el resultado `input_required` de `open_ticket` realmente interrumpe el bucle hasta que se responde, que el reintento ecoa `requestState` exactamente sobre un id nuevo, que el error de protocolo de `archive_ticket` nunca se reintenta idénticamente, y que la respuesta final cita contenido real del resultado. El verificador de mensajes del protocolo del repositorio también valida la transcripción de la lección contra las reglas de 2026-07-28:

```bash
python3 scripts/check_mcpa_wire.py certifications/mcpa/lessons/10-model-interaction-flow
```

## Conexión con el proyecto final

El intercambio de punta a punta del proyecto final es este bucle ejecutado de verdad: construir contexto, dejar que el modelo elija, confirmar antes de que salga nada sensible, leer cualquiera de los tres resultados que vuelva, y responder desde lo que la herramienta realmente dijo. Cuando el proyecto final pregunte por qué una llamada nunca se envió, o por qué un reintento usó un id nuevo, la respuesta viene de esta lección, no de las reglas del protocolo solas.

## Términos clave

| Término | Significado |
|---------|-------------|
| Contexto del modelo | El nombre, descripción, inputSchema y anotaciones de cada herramienta, exactamente lo que se le muestra al modelo antes de poder seleccionar una |
| Puerta de confirmación | Una comprobación del lado del host, nunca en los mensajes, que muestra los datos de entrada redactados a una persona antes de enviar una llamada sensible |
| Error de ejecución de herramienta | Un resultado complete con isError true; el modelo lo lee y puede reintentar con argumentos corregidos y un id nuevo |
| input_required | Una interrupción MRTR; el host reúne la entrada faltante y reintenta con un id nuevo y un requestState ecoado |
| Error de protocolo | Un error JSON-RPC como -32602; el bucle no debería reintentar la petición idéntica |
| Orden determinista | tools/list devolviendo el mismo orden cada llamada, protegiendo tanto la caché del cliente como la caché de prompt del proveedor del modelo |
| requestState | Una cadena opaca que el cliente ecoa de vuelta exactamente en un reintento MRTR sin leerla ni modificarla |
| Valores predeterminados de anotaciones | readOnlyHint false y destructiveHint true cuando una herramienta no trae anotaciones, la regla que aplica la puerta de confirmación |

## Lecturas adicionales

- [Especificación MCP 2026-07-28: Tools, Message Flow y User Interaction Model](https://modelcontextprotocol.io/specification/2026-07-28/server/tools)
- [Especificación MCP 2026-07-28: Multi Round-Trip Requests](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr)
- [Visión general de la arquitectura MCP](https://modelcontextprotocol.io/docs/2026-07-28/learn/architecture)
- [Mejores prácticas para clientes MCP: interacción con la caché de prompt](https://modelcontextprotocol.io/docs/2026-07-28/develop/clients/client-best-practices)
- `certifications/mcpa/research/mcp-2026-07-28-brief.md`, secciones 5, 7 y 10
- `phases/13-tools-and-protocols/02-function-calling-deep-dive`, para el lado del modelo de un bucle de llamadas de herramienta con más profundidad