# La API Messages funciona como una máquina de estados

> La API no recuerda tu conversación. Tu aplicación sí, y un content block mal colocado puede romper todo el bucle.

**Tipo:** Build
**Idiomas:** Python
**Prerrequisitos:** [Reserva los modelos más capaces para las tareas donde un error cuesta más](../../02-model-selection-and-token-economics/), [Convierte una petición en un contrato comprobable](../../03-prompting-and-task-decomposition/), [Decide dónde incluir cada dato en el contexto](../../04-context-knowledge-memory-and-caching/)
**Tiempo:** ~120 minutos

## Objetivos de aprendizaje

- Modelar una petición de Claude como una transición explícita de estado de la aplicación
- Elegir SDK o REST crudo por separado de la entrega síncrona, streaming o batch
- Construir content blocks de imagen y documento con fronteras de asset explícitas
- Preservar bloques de respuesta tipados y ramificar por `stop_reason`
- Imponer higiene de sesión, reintento, timeout, retención y presupuesto de contexto
- Probar un ciclo de vida completo sin depender de una API key en vivo

## El fallo que enseña el protocolo

Un ingeniero envía esta secuencia:

1. El usuario pregunta: "Where is order A-17?"
2. Claude devuelve un bloque `tool_use` con ID `toolu_01`.
3. La aplicación ejecuta `lookup_order`.
4. La aplicación envía solo el resultado de la herramienta en una petición nueva.

La segunda petición falla, o Claude responde como si nunca hubiera pedido la herramienta.

No pasó nada misterioso. La Messages API no guarda estado. El cliente no reenvió el mensaje del asistente que contiene el bloque `tool_use` original. Un `tool_result` no es un hecho independiente. Responde una petición de herramienta específica por ID, dentro de una secuencia de conversación propiedad de tu código.

Los frameworks hacen fácil perder esto porque mantienen el array por ti. La certificación espera que razones por debajo de esa capa de conveniencia. Construye la máquina de estados cruda una vez. Cada SDK, framework de agente y runtime gestionado se vuelve más fácil de debuggear después.

## Una petición, una transición

Una petición suministra el modelo, las instrucciones de sistema, los mensajes, los controles de tokens y las capacidades opcionales. Una respuesta suministra content blocks, metadatos de uso y una razón de por qué la generación se detuvo. Tu aplicación decide qué pasa después.

```json
{
  "model": "<current-model-id>",
  "max_tokens": 800,
  "system": "Answer from verified order data only.",
  "messages": [
    {
      "role": "user",
      "content": "Where is order A-17?"
    }
  ]
}
```

Los identificadores exactos del modelo y los campos de petición opcionales cambian. Trátalos como configuración, fija versiones deliberadas donde la plataforma lo permita y verifícalos en el [Descripción general de modelos](https://platform.claude.com/docs/en/about-claude/models/overview) actual. El contrato duradero es que tu cliente envía contexto y recibe una respuesta tipada.

```mermaid
stateDiagram-v2
    state "Preparar solicitud" as BuildRequest
    state "Llamar a la API Messages" as CallMessagesAPI
    state "Guardar bloques del asistente" as PersistAssistantBlocks
    state "Finalizar" as Finish
    state "Ejecutar herramientas" as ExecuteTools
    state "Recuperarse o notificar el fallo" as RecoverOrFail
    state "Guardar resultados de herramientas" as PersistToolResults
    [*] --> BuildRequest
    BuildRequest --> CallMessagesAPI
    CallMessagesAPI --> PersistAssistantBlocks
    PersistAssistantBlocks --> Finish: end_turn
    PersistAssistantBlocks --> ExecuteTools: tool_use
    PersistAssistantBlocks --> RecoverOrFail: max_tokens, refusal u otro motivo de parada
    ExecuteTools --> PersistToolResults
    PersistToolResults --> BuildRequest
    RecoverOrFail --> BuildRequest: es seguro reintentar dentro del límite
    RecoverOrFail --> [*]: notificar el fallo o derivar
    Finish --> [*]
```

Este diagrama es más útil que memorizar un método de SDK. Cada flecha es una responsabilidad de la aplicación. Puedes registrarla en el log, probarla, reintentarla o negarla.

## Elige dos patrones de acceso independientes

La biblioteca cliente y el patrón de completion responden preguntas distintas. Elijelos de forma independiente.

| Cliente | Prefiérelo cuando | Aún posees tú |
|---|---|---|
| SDK oficial | Tu lenguaje está soportado y quieres modelos de petición y respuesta tipados, errores tipados, gestión de headers, defaults de reintento, paginación y helpers de acumulación de stream | Estado de la aplicación, política de `stop_reason`, seguridad de reintento, autorización de herramientas, logging y validación final |
| REST crudo | El runtime no tiene SDK soportado, un entorno restringido prohíbe la dependencia, o necesitas un transporte HTTP personalizado o un fixture a nivel de protocolo | Autenticación y headers de versión, tipos JSON, framing SSE, timeouts, reintentos, mapeo de errores, compatibilidad hacia adelante y limpieza de conexiones |

El SDK es el valor por defecto más seguro para un lenguaje de producción soportado porque elimina la plomería de protocolo, no porque posea el ciclo de vida de la aplicación. El REST crudo es apropiado cuando su control extra gana su carga extra de tests. La [guía del SDK de Python](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python) documenta clientes sync y async, modelos tipados, helpers de streaming, defaults de reintento y acceso a respuesta cruda. El [API overview](https://platform.claude.com/docs/en/api/overview) es el contrato HTTP directo.

Luego elige cómo llegan uno o muchos resultados:

| Patrón de completion | Mejor encaje | Evidencia de completion | Mal encaje |
|---|---|---|---|
| Message síncrona | Una petición interactiva cuya respuesta completa se necesita antes de continuar | Un `Message` parseado con un `stop_reason` manejado | Renderizado progresivo o colas offline grandes |
| Message con streaming | Una respuesta interactiva o larga donde importa la exhibición parcial o el time-to-first-token | Contenido acumulado más `message_stop` terminal y metadatos finales del mensaje | Trabajo irreversible basado en deltas parciales |
| Message Batch | Muchas peticiones independientes que pueden completarse después | Resultado por ítem conciliado por `custom_id` estable tras procesamiento asíncrono | Un bucle de herramientas conversacional o feedback de usuario por token |

Un cliente de SDK async no es Message Batches. Permite que tu proceso espere trabajo HTTP ordinario en concurrencia. Un Message Batch es una carga de trabajo asíncrona del lado servidor con entradas y resultados almacenados, resultados por ítem y conciliación posterior. La [guía actual de batch processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing) también señala que los resultados no vienen ordenados por envío, así que la identidad viene de `custom_id`.

## El contenido es una secuencia de bloques tipados

No reduzcas una respuesta a `response.content[0].text`. Claude puede devolver varios bloques en un mensaje:

- `text` contiene lenguaje para el usuario o intermediario.
- `tool_use` nombra una herramienta, suministra entrada estructurada y lleva un ID de petición único.
- `thinking` puede llevar datos de razonamiento extendido cuando esa funcionalidad está activada.
- Las funcionalidades de proveedor pueden introducir tipos de bloque adicionales con el tiempo.

El código defensivo ramifica por `type`, maneja los bloques soportados explícitamente y registra bloques desconocidos sin tratarlos silenciosamente como texto. Esto importa durante cambios de versión. Un parser que asume que todo bloque tiene una propiedad `text` convierte una petición de herramienta válida en una respuesta vacía.

Un round trip de herramienta tiene un orden estricto:

```json
[
  {
    "role": "user",
    "content": "Where is order A-17?"
  },
  {
    "role": "assistant",
    "content": [
      {
        "type": "tool_use",
        "id": "toolu_01",
        "name": "lookup_order",
        "input": {"id": "A-17"}
      }
    ]
  },
  {
    "role": "user",
    "content": [
      {
        "type": "tool_result",
        "tool_use_id": "toolu_01",
        "content": "{\"status\":\"ready\"}"
      }
    ]
  }
]
```

El mensaje del asistente viene primero. El resultado con role user sigue. `tool_use_id` coincide exactamente con el ID original. Cuando varias llamadas a herramientas llegan juntas, devuelve un resultado por cada una y preserva sus correlaciones.

## Las stop reasons son señales de control

El texto puede decir "I will check that now" mientras la respuesta realmente se detuvo por una herramienta. El texto puede parecer completo mientras la generación se detuvo en el límite de tokens. Ramifica por la señal del protocolo.

| Señal | Interpretación de la aplicación | Respuesta segura |
|---|---|---|
| `end_turn` | Claude completó este turno | Valida y presenta la respuesta |
| `tool_use` | Se pidió una o más herramientas del cliente | Valida, autoriza, ejecuta, añade resultados, continúa |
| `max_tokens` | El presupuesto de salida configurado terminó la generación | Trata la salida como posiblemente incompleta; reintenta solo con un plan |
| `stop_sequence` | Una secuencia configurada terminó la generación | Confirma que el límite es válido para tu contrato |
| `pause_turn` | Una operación del lado servidor puede necesitar continuación | Sigue el contrato de continuación específico de la funcionalidad actual |
| `refusal` | El modelo rechazó la petición | Preserva la negativa y usa un fallback o escalación aprobados |
| `model_context_window_exceeded` | La generación llenó la ventana de contexto del modelo | Trata la respuesta como truncada y rediseña el presupuesto de contexto |

Nota de producto, verificada 2026-08-08: las stop reasons soportadas y los requisitos de continuación pueden cambiar. La fuente de verdad actual es [Manejo de stop reasons](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons). El código debería fallar cerrado ante un valor desconocido y capturar suficientes metadatos para diagnosticarlo.

Nunca escribas `while stop_reason != "end_turn"`. Eso convierte cada estado desconocido en otra petición y crea bucles descontrolados. Escribe una rama exhaustiva con un máximo de turnos, un deadline de reloj de pared y presupuestos por herramienta.

## El cliente posee el estado de la conversación

El servicio no retiene un objeto de chat oculto para la Messages API. Cada llamada recibe el contexto que decides enviar. Eso te da control, pero también hace que la higiene de sesión sea tu trabajo.

Mantén estas fronteras:

1. **User isolation.** Nunca reutilices el array de mensajes de un tenant para otro tenant.
2. **System separation.** Mantén las instrucciones confiables fuera del contenido de documentos no confiables.
3. **Canonical storage.** Persiste bloques tipados, no una transcripción aplanada que no pueda reconstruir IDs de herramienta.
4. **Context budgeting.** Mide el crecimiento de la entrada y compacta antes del límite, preservando hechos y obligaciones pendientes.
5. **Retention policy.** Almacena solo lo que el producto requiere. Redacta secretos y campos sensibles antes de los logs.
6. **Idempotency.** Un reintento de red no debe repetir un pago, un email o un deployment sin una clave de operación estable.

Si resumes una sesión larga, preserva las peticiones de herramienta activas, las restricciones del usuario, los hechos verificados, las preguntas sin resolver, el estado de aprobación y las referencias de fuente. Un resumen fluido que descarte "do not send" es operativamente equivocado.

## Las peticiones multimodales son transferencias de assets tipadas

Texto, imágenes y documentos pertenecen a un array de contenido ordenado. Declara la tarea antes de los assets, usa el tipo de bloque que coincide con el medio y mantén la fuente explícita.

```json
{
  "model": "<current-model-id>",
  "max_tokens": 400,
  "messages": [
    {
      "role": "user",
      "content": [
        {
          "type": "text",
          "text": "Compare the chart with the approved policy document."
        },
        {
          "type": "image",
          "source": {
            "type": "base64",
            "media_type": "image/png",
            "data": "<base64-image-bytes>"
          }
        },
        {
          "type": "document",
          "source": {
            "type": "file",
            "file_id": "<application-owned-file-id>"
          }
        }
      ]
    }
  ]
}
```

Las imágenes pueden usar fuentes `base64`, `url` o `file` de la Files API. Los PDFs pueden usar fuentes URL, base64 o Files API dentro de bloques `document`. El orden de los bloques es parte del prompt: pon la instrucción y el contexto de confianza cerca del asset que gobiernan. Verifica las restricciones actuales de medios y modelos en [Visión](https://platform.claude.com/docs/en/build-with-claude/vision) y [PDF support](https://platform.claude.com/docs/en/build-with-claude/pdf-support).

La Files API cambia la reutilización y la retención, no el significado del content block. Sube una vez, recibe un `file_id` opaco y referéncialo en peticiones Messages posteriores en vez de reenviar bytes. Es útil para un PDF de política o una imagen reutilizada en muchas peticiones.

Nota de producto, verificada 2026-08-09: la [Files API](https://platform.claude.com/docs/en/build-with-claude/files) está en beta y actualmente usa el header beta `files-api-2025-04-14` cuando un Message referencia un archivo. Los archivos están acotados al workspace, son inmutables tras la subida y persisten hasta que se eliminan. Cualquier API key de ese workspace puede referenciarlos. Trata los headers actuales, la disponibilidad de plataforma, los límites y las reglas de descarga como volátiles y consulta la guía antes de implementar.

| Fuente | Datos que cruzan la frontera | Responsabilidad de reutilización y retención |
|---|---|---|
| Base64 inline | Los bytes codificados viajan en cada petición | No registres la carga en el log; mantén explícitos la retención y los límites de tamaño de petición |
| URL | El proveedor recupera un asset de un origen remoto | Autoriza el origen, evita URLs con secretos y cuenta con los logs y la disponibilidad del origen |
| `file_id` de Files API | Un identificador referencia bytes almacenados en el workspace de la API | Lista de permitidos de IDs propiedad de la aplicación, registra dueño y propósito, impone aislamiento de workspace y elimina cuando termina la retención |

Un `file_id` no es prueba de que el tenant actual pueda usar el archivo. Vincúlalo a un registro de aplicación que contenga tenant, workspace, tipo de medio, sensibilidad, hash de contenido, hora de subida y deadline de eliminación. Nunca aceptes un ID arbitrario suministrado por el modelo o el usuario y lo reenvíes directamente. Mantén los bytes crudos de imagen, el texto de PDF, las URLs firmadas y los file IDs opacos fuera de las trazas ordinarias; registra un hash de contenido y la decisión de política en su lugar.

## El streaming cambia la entrega, no el significado

El streaming permite al usuario ver la salida antes de que llegue el mensaje completo. No elimina la necesidad de ensamblar y validar la respuesta final.

El manejo típico de eventos sigue esta forma:

```python
text_parts = []

for event in stream:
    if event.type == "content_block_delta" and event.delta.type == "text_delta":
        text_parts.append(event.delta.text)
    elif event.type == "message_delta":
        final_stop_reason = event.delta.stop_reason
    elif event.type == "message_stop":
        complete = True
```

Exhibe texto provisional si la experiencia se beneficia, pero no lances trabajo irreversible desde un stream parcial. La entrada de herramienta también puede llegar incrementalmente. Acumúlala hasta que el bloque esté completo, parseala una vez, valídala y luego autorízala.

Una conexión caída crea ambigüedad. Rastrea si llegó un evento terminal completo. Si no, marca el intento como incompleto. Reintenta peticiones de solo lectura cuando sea seguro. Para operaciones que mutan, comprueba un registro de idempotencia antes de hacer nada de nuevo.

Consulta [Streaming de Messages](https://platform.claude.com/docs/en/build-with-claude/streaming) para los tipos de evento y los helpers de SDK actuales.

## Batch, caché y thinking resuelven problemas distintos

Estas funcionalidades a menudo se mezclan porque cada una cambia el coste o la latencia. Sus propósitos difieren.

**Message Batches** procesan muchas peticiones independientes de forma asíncrona. Intercambian latencia de respuesta inmediata por throughput y economía de batch favorable. Úsalos para clasificación, extracción, evaluación o migración offline. No los uses para un bucle de herramientas interactivo que necesita la siguiente respuesta ahora. Rastrea cada petición por tu ID custom y maneja el fallo parcial del batch. Consulta [Procesamiento por lotes](https://platform.claude.com/docs/en/build-with-claude/batch-processing).

**Caché de prompts** reutiliza un prefijo de prompt estable. Coloca instrucciones de sistema duraderas, definiciones de herramientas y material de referencia compartido antes del contenido volátil del usuario. Cambiar un byte dentro del prefijo cacheado puede invalidar la reutilización aguas abajo. Los aciertos de caché mejoran el tiempo hasta el primer token y la economía de entrada, pero no expanden la ventana de contexto ni hacen correctos los hechos obsoletos. Consulta [Caché de prompts](https://platform.claude.com/docs/en/build-with-claude/prompt-caching).

**Extended thinking** asigna trabajo de razonamiento para tareas que se benefician de él. Consume presupuesto, cambia los bloques de respuesta y tiene reglas específicas de la funcionalidad para preservar bloques de thinking a través de turnos de herramienta. No edites ni fabriques contenido de thinking firmado. No lo actives por reflejo para extracción simple. Compara calidad, latencia y coste en un set de eval. Consulta [Thinking extendido](https://platform.claude.com/docs/en/build-with-claude/extended-thinking).

El razonamiento del examen es simple: elige el mecanismo desde la carga de trabajo. Jobs offline independientes sugieren batches. Prefijos estables repetidos sugieren caché. Razonamiento difícil con ganancias de calidad medidas sugiere thinking. Entrega rápida de tokens sugiere streaming.

## Construye el ciclo de vida y la frontera de assets offline

El simulador ejecutable en `code/main.py` toma respuestas de proveedor guionizadas. Hace visible el trabajo oculto del cliente:

- Almacena cada content block del asistente.
- Ejecuta las herramientas pedidas.
- Devuelve bloques `tool_result` coincidentes.
- Reenvía el estado completo.
- Rechaza stop reasons desconocidas.
- Detiene bucles descontrolados.
- Recolecta un stream simulado solo después de `message_stop`.
- Elige SDK o REST de forma independiente de sync, stream o batch.
- Construye y valida content blocks de imagen y archivo reutilizable.
- Rechaza file IDs fuera de la lista de permitidos propiedad de la aplicación.
- Produce un registro de fronteras con hash, sin bytes de asset ni file IDs.

Ejecútalo:

```bash
cd certifications/claude/lessons/08-messages-api-and-application-lifecycle/code
python3 main.py
python3 -m unittest discover tests -v
```

Ningún código de esta lección importa un SDK, lee una credencial, sube un archivo, obtiene una URL o llama a un modelo. `multimodal_lab_fixture()` usa una imagen sintética de un píxel y un file ID provisional offline. En un experimento privado, reemplaza `ScriptedTransport.create()` con una llamada real de SDK y reemplaza el marcador provisional solo tras una subida autenticada. Mantén la máquina de estados, la lista de permitidos y el registro sin cambios.

## Laboratorio interactivo

Usa la figura del ciclo de vida para recorrer la entrada del usuario, los content blocks del asistente, la ejecución de herramientas, los resultados correlacionados y las stop reasons terminales. Rompe el orden para ver qué transición se vuelve inválida.

```figure
08-messages-lifecycle
```

## Laboratorio de práctica

Ejecuta el ciclo de vida guionizado, luego elimina el mensaje `tool_use` del asistente, cambia el ID de correlación o termina un flujo sin `message_stop`. Después, cambia el file ID reutilizable por uno fuera de la lista de permitidos propia, corrompe el base64 de la imagen o pide al selector de acceso tanto batch processing como tokens progresivos. Cada fallo debería mapear a un error nombrado de protocolo o de frontera de datos en vez de un reintento de prompt.

## Artefacto entregado

`outputs/messages-lifecycle-transcript.json` sigue siendo el ciclo completo de ida y vuelta de una llamada a herramienta, sin proveedor. `outputs/multimodal-request-fixture.json` añade cuatro decisiones de acceso, una petición mixta de imagen y documento, una lista de permitidos de archivos propiedad de la aplicación y un registro de frontera de assets redactado. Ejecutar `python3 main.py` imprime ambos fixtures. La suite unitaria verifica cada artefacto comprobado sin acceso de red.

## Verifícalo

```bash
cd certifications/claude/lessons/08-messages-api-and-application-lifecycle/code
python3 main.py
python3 -m unittest discover tests -v
```

## Conexión con el capstone

El cuestionario comprueba las mismas decisiones de protocolo bajo escenarios desconocidos. Usa el transcript verificado como evidencia de ciclo de vida en el capstone Developer 30 y en los capstones Architect 31 y 32.

## Ciclo de vida de la aplicación más allá de un turno

Una aplicación Claude de producción tiene más estados que "request" y "response".

```mermaid
flowchart LR
    Intake[Validar la solicitud] --> Authorize[Autorizar capacidades]
    Authorize --> Invoke[Invocar al modelo]
    Invoke --> Parse[Analizar bloques por tipo]
    Parse --> Act[Ejecutar herramientas autorizadas]
    Act --> Verify[Verificar resultado y estado final]
    Verify --> Deliver[Entregar o derivar]
    Deliver --> Observe[Registrar la traza y las métricas]
    Observe --> Evaluate[Ejecutar pruebas de regresión]
    Evaluate --> Improve[Versionar el prompt, el modelo, las herramientas o el código]
    Improve --> Intake
```

Los errores de modelo son solo una clase de fallo. También tienes timeouts de transporte, límites de peticiones, estado de aplicación malformado, desajustes de schema, negaciones de autorización, fallos de herramientas, cachés obsoletas, cancelaciones de usuario y regresiones de deployment. Etiquétalos por separado. Un reintento que ayuda a un timeout puede empeorar un fallo de autorización.

Versiona la instrucción de sistema, la elección de modelo, el catálogo de herramientas, el schema de salida y el código de aplicación en cada trace. Sin esos identificadores, no puedes reproducir una regresión ni comparar una ejecución de eval con justicia.

## Reglas de decisión en el examen

- Si un escenario pierde mensajes anteriores, sospecha del estado propiedad del cliente antes que de la memoria del modelo.
- Si se rechaza un resultado de herramienta, inspecciona el orden de roles y el ID de tool-use coincidente.
- Si la salida parece cortada, inspecciona `stop_reason` y usage antes de cambiar el prompt.
- Si el usuario necesita exhibición progresiva inmediata, elige streaming, no batch.
- Si miles de jobs independientes pueden terminar después, elige Message Batches.
- Si un SDK soportado cubre la necesidad de transporte, prefiere sus modelos tipados y helpers; mantén la política de ciclo de vida en el código de aplicación.
- Si un runtime restringido necesita REST crudo, presupuesta tests explícitos para headers, errores, SSE, reintentos y campos desconocidos.
- Si un asset se repite, compara la transferencia inline con la reutilización de Files API y una política explícita de eliminación.
- Si un `file_id` no está vinculado al tenant y workspace autenticados, recházalo antes de la petición.
- Si se repite un prefijo compartido largo, evalúa la caché de prompts.
- Si un reintento podría repetir un efecto secundario, exige idempotencia o conciliación primero.
- Si aparece una nueva stop reason, falla cerrado y actualiza contra la documentación actual.

## Ejercicios

1. Añade una respuesta guionizada que contenga dos bloques `tool_use`. Asera que ambos resultados aparezcan en un solo mensaje de usuario siguiente con los IDs correctos.
2. Añade manejo explícito para `max_tokens`. Devuelve un resultado tipado incompleto en vez de exhibir texto parcial como final.
3. Simula un stream que se desconecta antes de `message_stop`. Registra un intento incompleto y prueba que no se ejecuta ninguna acción irreversible.
4. Añade metadatos de tenant y versión de prompt a un trace sin almacenar el mensaje crudo del usuario.
5. Extiende el fixture multimodal con una imagen respaldada por URL. Registra su origen, autorización, retención y fronteras de fallo sin hacer una llamada de red.

## Lecturas adicionales

- [Referencia de la Messages API](https://platform.claude.com/docs/en/api/messages)
- [Ejemplos de Messages](https://platform.claude.com/docs/en/api/messages-examples)
- [SDK de Python](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python)
- [Visión](https://platform.claude.com/docs/en/build-with-claude/vision)
- [Soporte de PDF](https://platform.claude.com/docs/en/build-with-claude/pdf-support)
- [Files API](https://platform.claude.com/docs/en/build-with-claude/files)
- [Manejo de stop reasons](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons)
- [Streaming de Messages](https://platform.claude.com/docs/en/build-with-claude/streaming)
- [Procesamiento por lotes](https://platform.claude.com/docs/en/build-with-claude/batch-processing)
- [Caché de prompts](https://platform.claude.com/docs/en/build-with-claude/prompt-caching)
- [Thinking extendido](https://platform.claude.com/docs/en/build-with-claude/extended-thinking)