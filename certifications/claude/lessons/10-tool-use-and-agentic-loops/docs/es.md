# Cómo controlar la delegación en un bucle de herramientas

> Claude puede proponer una acción. Tu aplicación valida la petición, otorga la capacidad, observa el resultado y decide si el bucle continúa.

**Tipo:** Build
**Idiomas:** Python
**Prerrequisitos:** [La API Messages funciona como una máquina de estados](../../08-messages-api-and-application-lifecycle/), [Por qué debes validar las salidas estructuradas](../../09-structured-output-and-defensive-parsing/)
**Tiempo:** ~130 minutos

## Objetivos de aprendizaje

- Implementar el bucle completo del protocolo `tool_use` y `tool_result`
- Diseñar contratos de herramienta enfocados y elegir su frontera de ejecución
- Separar la selección de una herramienta por el modelo de la autorización determinista
- Comparar un bucle escrito a mano, el SDK Tool Runner y los managed agents
- Devolver fallos como resultados tipados y consumir eventos de runtime accionables
- Acotar la autonomía y elegir un flujo fijo cuando el camino es conocido

## El agente que repite un pago

Un asistente de facturación recibe "Refund the duplicate charge." Claude solicita `issue_refund`. La aplicación lo ejecuta. La conexión de respuesta se cae antes de que llegue el texto final. La aplicación reintenta todo el turno, Claude solicita la herramienta de nuevo, y el cliente recibe dos reembolsos.

El problema no es que el modelo usara una herramienta. La aplicación confundió la generación de lenguaje con el control de transacciones.

Un bucle de herramientas confiable tiene dos contratos:

1. El modelo puede proponer una capacidad nombrada con argumentos estructurados.
2. El código determinista de la aplicación decide si, cómo y como máximo cuántas veces se ejecuta esa capacidad.

El uso de herramientas le da a Claude alcance. No le da autoridad.

## El contrato de cable antes que el framework

Las herramientas de cliente se declaran en la petición. Cada declaración le da al modelo un nombre, una descripción y un contrato de entrada JSON Schema.

```json
{
  "name": "lookup_order",
  "description": "Look up one order by its exact public order ID. Returns status and last update. This tool never changes an order.",
  "input_schema": {
    "type": "object",
    "required": ["order_id"],
    "additionalProperties": false,
    "properties": {
      "order_id": {
        "type": "string",
        "description": "Order ID in the form A-12345"
      }
    }
  }
}
```

Claude puede devolver:

```json
{
  "stop_reason": "tool_use",
  "content": [
    {
      "type": "tool_use",
      "id": "toolu_7f3",
      "name": "lookup_order",
      "input": {"order_id": "A-12345"}
    }
  ]
}
```

Tu cliente preserva todo ese contenido del asistente, valida y ejecuta la herramienta, luego añade:

```json
{
  "role": "user",
  "content": [
    {
      "type": "tool_result",
      "tool_use_id": "toolu_7f3",
      "content": "{\"found\":true,\"status\":\"in_transit\"}"
    }
  ]
}
```

El ID coincidente no es decoración. Correlaciona un resultado con una petición. El mensaje del asistente debe permanecer inmediatamente antes de la secuencia de resultados en el historial de conversación que espera el protocolo.

Consulta [Implementar herramientas de cliente](https://platform.claude.com/docs/en/agents-and-tools/tool-use/implement-tool-use) para las formas actuales de SDK y API.

## El bucle tiene estados explícitos

```mermaid
stateDiagram-v2
    state "Consultar al modelo" as AskModel
    state "Comprobar el motivo de parada" as InspectStopReason
    state "Validar la respuesta final" as ValidateFinal
    state "Validar llamadas" as ValidateCalls
    state "Recuperarse o detenerse" as RecoverOrStop
    state "Autorizar llamadas" as AuthorizeCalls
    state "Ejecutar llamadas" as ExecuteCalls
    state "Devolver denegación" as ReturnDenial
    state "Devolver resultados" as ReturnResults
    state "Añadir resultados" as AppendResults
    state "Verificar presupuestos" as CheckBudgets
    state "Derivar el caso" as Escalate
    [*] --> AskModel
    AskModel --> InspectStopReason
    InspectStopReason --> ValidateFinal: end_turn
    InspectStopReason --> ValidateCalls: tool_use
    InspectStopReason --> RecoverOrStop: otro motivo
    ValidateCalls --> AuthorizeCalls
    AuthorizeCalls --> ExecuteCalls: permitido
    AuthorizeCalls --> ReturnDenial: denegado
    ExecuteCalls --> ReturnResults
    ReturnDenial --> AppendResults
    ReturnResults --> AppendResults
    AppendResults --> CheckBudgets
    CheckBudgets --> AskModel: queda presupuesto
    CheckBudgets --> Escalate: presupuesto agotado
    ValidateFinal --> [*]
    Escalate --> [*]
```

Cada transición puede fallar. La respuesta puede omitir un ID de herramienta. El nombre de la herramienta puede ser desconocido. Los argumentos pueden violar el schema. La autorización puede negar la llamada. El handler puede hacer timeout. Un resultado puede ser demasiado grande. Claude puede solicitar otra herramienta. La respuesta final puede aún así fallar su contrato de salida.

No escondas estos estados detrás de un amplio `try/except` y un reintento genérico. Clasifícalos y elige la recuperación por clase de fallo.

## El diseño de herramientas es diseño de interfaz

Claude elige herramientas desde sus interfaces. Una persona debería poder inferir cuándo usar cada herramienta sin leer su handler.

### Dale a cada herramienta un solo trabajo

`manage_customer` es vago. Podría buscar, editar, reembolsar, suspender o eliminar. Un catálogo estrecho es más fácil de seleccionar y más fácil de asegurar:

- `get_customer_profile`
- `list_customer_invoices`
- `propose_refund`
- `issue_approved_refund`

Importa la separación entre propuesta y ejecución. Una herramienta de bajo riesgo puede calcular un monto propuesto. Una herramienta de alto riesgo requiere un token de aprobación autenticado generado fuera del modelo.

### Escribe descripciones de selección, no documentación interna

Una descripción útil dice qué hace la herramienta, cuándo usarla, cuándo no usarla y qué significa el resultado. No pega un manual de API entero.

Mala:

```text
Llama a GET /v3/orders/{id} en el servicio de comercio.
```

Mejor:

```text
Consulta el estado actual de un pedido existente en el sistema de comercio.
Usa esta herramienta de solo lectura únicamente si el usuario proporciona el identificador exacto del pedido.
No la uses para buscar por correo electrónico ni para modificar los datos del envío.
```

Los ejemplos dentro de las descripciones pueden aclarar formatos complicados, pero cada token se repite con el catálogo de herramientas. Mide si un ejemplo mejora la selección lo suficiente como para ganarse su coste de contexto.

### Haz difícil de expresar las llamadas inválidas

Usa enums, campos requeridos, límites y `additionalProperties: false`. Divide los modos mutuamente excluyentes. Evita comandos shell, SQL, URLs y rutas de filesystem de forma libre cuando un valor de dominio estrecho funcione.

El schema guía la generación. El handler aún lo valida. Nunca asumas que la entrada producida por el modelo es segura porque se generó desde un schema.

## Mantén el catálogo de herramientas pequeño y distinto

Más herramientas no siempre crean más capacidad. Los nombres superpuestos y los catálogos largos crean ambigüedad de selección y consumen contexto.

Empieza con las menos herramientas que requieran tareas realistas. Añade una herramienta cuando un eval muestre una brecha de capacidad. Elimina o consolida una herramienta cuando las trayectorias muestren confusión.

Usa estas preguntas:

- ¿Parecen dos herramientas intercambiables por sus nombres y descripciones?
- ¿Puede una herramienta general de código o CLI ya realizar esta tarea bajo un sandbox?
- ¿Necesita el agente esta capacidad en cada turno?
- ¿Puede la capacidad vivir en una Skill y cargarse solo cuando sea relevante?
- ¿Debería un subagente separado recibir esta herramienta en vez del agente principal?
- ¿Permitiría un servidor MCP estandarizado que varios hosts lo compartan con seguridad?

El número de herramientas no es una puntuación de arquitectura. La selección correcta y la ejecución controlada sí lo son.

## La autorización ocurre después de la validación

Una frontera de ejecución segura sigue este orden:

1. Resuelve el nombre de la herramienta contra una lista de permitidos.
2. Valida tipos y límites de entrada.
3. Vincula la identidad autenticada y el contexto de tenant desde la aplicación, no desde los argumentos.
4. Comprueba el alcance de la capacidad y la propiedad del recurso.
5. Exige aprobación para acciones con consecuencias.
6. Aplica idempotencia, timeout, límites de peticiones y de tamaño.
7. Ejecuta en el sandbox más estrecho disponible.
8. Redacta el resultado antes de devolvérselo a Claude o a los logs.

Si un argumento de herramienta contiene `user_id`, no lo confíes como identidad. Compáralo con la sesión autenticada o elimínalo del control del modelo por completo.

Para mutación, un registro de aprobación debería vincular al usuario, la acción, los argumentos normalizados, la expiración y el ID de operación. "The user said yes earlier" dentro del texto de conversación no es un token de aprobación seguro.

## Devuelve los fallos como resultados

Un fallo del manejador de la herramienta no es automáticamente una caída de la aplicación. Claude puede recuperarse si recibe un resultado de herramienta conciso y veraz.

```json
{
  "type": "tool_result",
  "tool_use_id": "toolu_7f3",
  "is_error": true,
  "content": "Order service timed out. No order state was changed. Retry is allowed once."
}
```

Un buen contenido de error le dice al modelo:

- Qué falló.
- Si ocurrió algún efecto secundario.
- Si el reintento es seguro.
- Qué corrección es posible.

No expongas stack traces, valores de entorno, consultas de base de datos, access tokens ni hostnames internos. Presérvalos en telemetría protegida con redacción y control de acceso.

Los fallos de validación pueden incluir rutas de campo. Las negaciones de política no deberían invitar al modelo a buscar una evasión. Una negación como "This agent cannot issue refunds" es más segura que enumerar cada regla de seguridad.

Las herramientas desconocidas deberían convertirse en un resultado de error correlacionado o en un error de protocolo terminal según tu diseño. Nunca importes y ejecutes dinámicamente un handler nombrado por el modelo.

## Múltiples llamadas y llamadas paralelas

Claude puede solicitar más de una herramienta en una respuesta. Ejecútalas en paralelo solo cuando sean independientes, de solo lectura y seguras de reordenar.

Dos búsquedas a menudo pueden correr en concurrencia. "Create invoice" seguido de "send invoice" tiene una dependencia y debe permanecer secuencial. Dos escrituras sobre el mismo registro pueden entrar en conflicto. Un pago y un email pueden requerir una transacción o un flujo compensatorio.

Devuelve un `tool_result` por cada ID `tool_use` solicitado. Preserva suficiente orden para reconstruir la trayectoria. Si una llamada paralela falla, reporta cada resultado en vez de pretender que el lote tuvo éxito de forma uniforme.

Nota de producto, verificada 2026-08-08: las API helper para ejecución automática de herramientas y llamadas paralelas varían por SDK. No eliminan las responsabilidades de autorización de la aplicación. Consulta la [descripción general del uso de herramientas](https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview) actual.

## Acota el agente

Un bucle de agente necesita condiciones terminales más allá de `end_turn`:

- Máximo de turnos de modelo.
- Máximo de llamadas a herramientas, global y por herramienta.
- Deadline de reloj de pared.
- Presupuesto de tokens y monetario.
- Máximo de errores consecutivos.
- Máxima llamada idéntica repetida.
- Cancelación del usuario.
- Aprobación humana requerida.
- Predicado de estado final verificado.

El predicado de estado final es más fuerte que preguntar si la respuesta suena completa. Un agente de despliegue tiene éxito cuando la versión esperada está sana, no cuando dice "deployed". Un agente de investigación tiene éxito cuando las afirmaciones requeridas tienen fuentes resolvibles, no cuando produce un reporte largo.

Registra la trayectoria: versión de prompt, modelo, stop reason, nombre de herramienta, huella de argumento normalizado, decisión, latencia, clase de resultado y cambio de estado. Redacta los valores sensibles.

## Flujo o agente

Usa un flujo fijo cuando los pasos y las ramas son conocidos. Usa un agente cuando el camino dependa de observaciones y el modelo deba elegir entre herramientas.

| Tarea | Mejor valor por defecto | Razón |
|---|---|---|
| Extraer campos, validar, almacenar | Flujo | Secuencia conocida y contrato claro |
| Clasificar y luego enrutar a una cola | Flujo | Conjunto finito de ramas |
| Investigar un defecto desconocido en un repositorio | Agente | La ruta de búsqueda depende de los hallazgos |
| Reembolsar tras un cargo duplicado verificado | Flujo con aprobación | Acción con consecuencias y controles conocidos |
| Reunir evidencia a través de sistemas internos cambiantes | Agente acotado | La elección de herramienta depende de la evidencia faltante |

La autonomía se justifica cuando la tarea es valiosa, el entorno es accesible por herramientas, los errores son detectables y la recuperación es posible. Si los errores no pueden detectarse, añadir más turnos de agente solo esconde riesgo.

## Elige cuánto bucle poseer

Después de la puerta de flujo, elige el entorno de ejecución más pequeño que cumpla el requisito operativo.

| Runtime | Qué maneja | Qué maneja aún tu aplicación | Prefiérelo cuando |
|---|---|---|---|
| Bucle Messages escrito a mano | Solo el trabajo de protocolo que implementes | Historial completo, stop reasons, schema y política, ejecución, reintentos, presupuestos, trazas y recuperación | Necesitas control a nivel de cable, un runtime restringido, una máquina de estados personalizada, o educación y testing de protocolo |
| SDK Tool Runner | Auxiliares de declaración de herramientas, secuencia de `tool_use` y `tool_result`, actualizaciones del estado de mensajes y streaming opcional por turno | Autorización, sandbox, idempotencia, divulgación de errores, límite de iteración, observabilidad y prueba de estado final | Un SDK soportado encaja y las herramientas de cliente aún corren bajo el control de tu aplicación |
| Claude Managed Agents | Un entorno de ejecución remoto de agente, sesión y entorno, con sandbox configurado, herramientas integradas y ejecución dirigida por eventos | Configuración del agente, aprobación de frontera de datos, ejecución de herramientas personalizadas, decisiones de confirmación, persistencia de eventos, autorización de negocio y verificación de resultados | Necesitas la sesión gestionada y la frontera de sandbox gestionados y aceptas sus contratos actuales de beta, plataforma y eventos |

El código en esta lección es deliberadamente la primera opción. Expone cada transición. Moverlo al [Tool Runner](https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-runner) elimina la plomería repetitiva del bucle, pero no hace seguro un reembolso. Fija un límite de iteración, intercepta o envuelve la ejecución de herramientas, preserva la aprobación de la aplicación y valida el estado final.

Nota de producto, verificada 2026-08-09: [Claude Managed Agents](https://platform.claude.com/docs/en/managed-agents/overview) está actualmente en beta pública y usa un contrato beta versionado. Proporciona agentes, entornos, sesiones gestionados, herramientas integradas y streaming de server-sent events. Trata el header, los recursos, los tipos de evento, el toolset, los límites y la disponibilidad del proveedor como volátiles. No lo selecciones solo porque la tarea se llame agente.

Una integración con managed-agent es un consumidor de eventos, no una llamada de texto final. La aplicación envía eventos de usuario, consume eventos de sesión y de agente persistidos, y rastrea el estado. Una llamada de herramienta custom o una herramienta con puerta de permiso puede pausar la sesión con `requires_action`; la aplicación resuelve los IDs de evento referenciados con resultados o decisiones de confirmación. Una conexión SSE cerrada no es éxito. Concilia los eventos persistidos y el estado terminal. La lección 12 implementa esta frontera contra un fixture de eventos offline; la fuente actual es [Flujo de eventos de sesión](https://platform.claude.com/docs/en/managed-agents/events-and-streaming).

## First-party no significa una sola frontera de ejecución

Clasifica una capacidad por dónde ejecutan el código y los datos, quién la autoriza y cómo se descubre.

| Superficie | Ejecución y frontera de datos | Úsala para | No asumas |
|---|---|---|---|
| Herramienta de servidor de Messages | Anthropic ejecuta herramientas soportadas como búsqueda web, fetch web, ejecución de código y búsqueda de herramientas | Una capacidad first-party soportada cuya ejecución del lado proveedor y política de datos encajen | Tu aplicación recibe un `tool_use` de cliente para ejecutar en el caso ordinario |
| Herramienta de cliente con schema de Anthropic | Anthropic define un schema entrenado; tu aplicación ejecuta herramientas como bash, editor de texto, memoria o uso de computador | Operaciones comunes donde el schema estándar mejora la familiaridad del modelo pero el cliente debe poseer la ejecución | El schema first-party significa ejecución por el proveedor o autorización automática |
| Integrado de managed-agent | El entorno de agente gestionado o auto-alojado configurado ejecuta su toolset | Trabajo de repositorio y web que encaje en el sandbox y la política de permisos de ese runtime | Activar el toolset otorga autoridad de negocio o elimina el trabajo de confirmación |
| Herramienta de cliente custom | Tu aplicación valida y ejecuta tu contrato JSON Schema | Operaciones de negocio privadas, APIs de dominio estrechas y política exacta de aplicación | La entrada válida según el schema es evidencia de identidad, autorización o idempotencia |
| Skill | Un runtime soportado carga instrucciones, referencias, scripts o assets reutilizables | Un procedimiento que debería divulgarse solo cuando sea relevante | Una Skill es por sí misma una frontera de ejecución o autorización |
| MCP | Un cliente MCP o connector llama a un servidor externo estandarizado | Capacidades o contexto compartidos entre hosts compatibles con una frontera explícita de servidor, identidad y transporte | El descubrimiento del servidor hace que toda herramienta devuelta sea segura o relevante |

Una Skill y una herramienta a menudo son complementarias, no alternativas. Una Skill de revisión de reembolsos puede enseñar el procedimiento mientras una herramienta de cliente custom expone la operación aprobada. MCP puede llevar esa operación cuando varios hosts necesiten la misma interfaz estándar. Elige una herramienta de servidor ejecutada por el proveedor solo cuando su red, retención y semántica de resultados encajen con los datos. Elige una herramienta de cliente con schema de Anthropic solo cuando tu sandbox y tu validador de acciones estén listos para ejecutarla.

Las categorías de ejecución actuales están documentadas en [Cómo funciona el uso de herramientas](https://platform.claude.com/docs/en/agents-and-tools/tool-use/how-tool-use-works), y el entorno de ejecución gestionado tiene una [configuración de herramientas](https://platform.claude.com/docs/en/managed-agents/tools) separada. Las versiones y la compatibilidad de modelos cambian, así que persiste el tipo y la versión de herramienta seleccionados en el trace.

## Construye el bucle

`code/main.py` implementa un registro de herramientas y un bucle crudo. Soporta múltiples llamadas, comprobaciones de schema, aprobación de herramientas mutantes, errores de handler, herramientas desconocidas, IDs de correlación y un presupuesto de turnos. Su laboratorio offline de decisiones selecciona por separado flujo, bucle escrito a mano, SDK Tool Runner o managed agents desde requisitos explícitos. También compone una superficie de ejecución con una Skill opcional en vez de pretender que las Skills son herramientas.

```bash
cd certifications/claude/lessons/10-tool-use-and-agentic-loops/code
python3 main.py
python3 -m unittest discover tests -v
```

Lee la transcripción impresa por la demo. Encuentra el bloque `tool_use` del asistente y su `tool_result` de usuario siguiente. Luego inspecciona el fixture de decisión impreso después de él. Cambia el caso de managed-agent para que la beta no sea aceptada y haz que la decisión falle antes de iniciar cualquier runtime. La corrección de protocolo y arquitectura debería ser visible, no supuesta.

## Laboratorio interactivo

Usa la figura del bucle de herramientas para asignar presupuestos de turno, llamadas a herramientas, tiempo y aprobación. Dispara llamadas repetidas o una mutación negada y observa qué condición terminal determinista detiene el bucle.

```figure
10-tool-loop-budget
```

## Laboratorio de práctica

Ejecuta el bucle de herramientas, luego prueba una herramienta desconocida, argumentos inválidos, una mutación negada, múltiples llamadas, un error de handler y un presupuesto de turnos agotado. Confirma que cada resultado preserva su ID de uso de herramienta. Después, clasifica una herramienta de servidor de proveedor, una herramienta de cliente con schema de Anthropic, una herramienta custom privada, un procedimiento respaldado por Skill y un servicio MCP por frontera de ejecución y dueño de autorización.

## Artefacto entregado

`outputs/tool-loop-transcript.json` es una transcripción de ejecución correlacionada y rellenada desde `demo()`. `outputs/runtime-and-tool-surface-decisions.json` es una comparación fechada sin proveedor a través de cuatro runtimes y cuatro composiciones de capacidades. Ejecuta `python3 main.py` para inspeccionar ambos y ejecuta la suite unitaria para verificar artefactos, límites de schema, negación de aprobación, puertas de runtime, fronteras de ejecución, fallo de handler y prevención de bucles descontrolados.

## Verifícalo

```bash
cd certifications/claude/lessons/10-tool-use-and-agentic-loops/code
python3 main.py
python3 -m unittest discover tests -v
```

## Conexión con el capstone

El cuestionario prueba propuesta versus autorización, descripciones de herramientas, idempotencia, paralelismo, comprobaciones de estado final y selección de flujo. Lleva el transcript verificado al capstone Developer 30 y a los capstones Architect 31 y 32 como evidencia de frontera de herramientas.

## Reglas de decisión en el examen

- La selección de herramientas por Claude es una propuesta, nunca una autorización.
- Valida schema antes que política, y política antes que ejecución.
- Usa nombres y descripciones estrechos que distingan cuándo aplican las herramientas.
- Devuelve errores concisos y correlacionados cuando la recuperación sea segura.
- Exige idempotencia o conciliación para efectos secundarios reintentables.
- Paraleliza solo llamadas independientes cuyo orden no importe.
- Detente por presupuestos, llamadas repetidas, cancelación o estados de control no reconocidos.
- Prefiere un flujo determinista cuando el camino ya es conocido.
- Prefiere el SDK Tool Runner cuando la ejecución de cliente encaja y el control custom de cable no añade valor.
- Selecciona managed agents solo para un requisito concreto de runtime gestionado y una frontera de beta y datos aceptada.
- Trata una sesión gestionada como una máquina de estados de eventos; resuelve `requires_action` por ID de evento y nunca infieras éxito de un stream desconectado.
- Distingue herramientas ejecutadas por servidor, herramientas de cliente con schema de Anthropic, integrados gestionados y herramientas de cliente custom por ubicación de ejecución.
- Trata las Skills como procedimiento y MCP como frontera de conexión; ninguno otorga autorización.
- Evalúa la trayectoria de herramientas y el estado final, no solo la prosa final.

## Ejercicios

1. Añade `issue_refund` con un token de aprobación requerido. Prueba que el texto de conversación no puede sustituir el token.
2. Añade dos llamadas de solo lectura en una respuesta y ejecútalas en concurrencia. Preserva la correlación determinista de resultados.
3. Haz que una herramienta haga timeout tras un efecto secundario. Añade una clave de idempotencia y una comprobación de conciliación antes del reintento.
4. Añade un detector de llamadas repetidas que se detenga tras aparecer dos veces la misma petición de herramienta normalizada.
5. Retrabaja una herramienta custom privada como una capacidad MCP compartida por dos hosts. Identifica qué responsabilidades de autenticación, consentimiento, filtrado de resultados y disponibilidad se mueven a la frontera del servidor y cuáles permanecen en cada host.

## Lecturas adicionales

- [Descripción general del uso de herramientas](https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview)
- [Implementar herramientas de cliente](https://platform.claude.com/docs/en/agents-and-tools/tool-use/implement-tool-use)
- [Manejar errores de herramientas](https://platform.claude.com/docs/en/agents-and-tools/tool-use/implement-tool-use#handling-tool-use-and-tool-result-content-blocks)
- [Tool Runner](https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-runner)
- [Cómo funciona el uso de herramientas](https://platform.claude.com/docs/en/agents-and-tools/tool-use/how-tool-use-works)
- [Claude Managed Agents](https://platform.claude.com/docs/en/managed-agents/overview)
- [Flujo de eventos de sesión](https://platform.claude.com/docs/en/managed-agents/events-and-streaming)
- [Herramientas de agentes gestionados](https://platform.claude.com/docs/en/managed-agents/tools)
- [Construir agentes eficaces](https://www.anthropic.com/research/building-effective-agents)
- [Manejo de stop reasons](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons)