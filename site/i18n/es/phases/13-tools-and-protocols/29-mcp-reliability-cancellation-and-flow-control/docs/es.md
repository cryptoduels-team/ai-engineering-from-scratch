# Fiabilidad, cancelación y control de flujo en MCP

> Un ID de solicitud correlaciona un mensaje. No hace que un efecto secundario sea seguro, no detiene un worker ni protege un stream de un consumidor lento.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 13, Lecciones 09 y 13
**Tiempo:** ~120 minutos

## Objetivos de aprendizaje

- Implementar la señal de cancelación correcta para stdio y Streamable HTTP.
- Resolver las condiciones de carrera entre finalización y cancelación sin enviar mensajes después de la cancelación.
- Separar la cancelación de solicitudes de la semántica duradera de `tasks/cancel`.
- Basar las decisiones de reintento en los efectos secundarios y en claves de idempotencia explícitas.
- Acotar las colas de progreso preservando las respuestas finales.
- Recuperar streams mediante reconexión, refetch y backoff con jitter.

## El problema

El camino feliz esconde los errores más costosos de los sistemas distribuidos.

Un cliente llama a una herramienta. El servidor inicia el trabajo. Llega progreso. Un proxy almacena el stream en un búfer. El cliente alcanza su timeout y se desconecta. El servidor termina un milisegundo después. El cliente reintenta con un nuevo id JSON-RPC. La mutación se ejecuta dos veces.

Cada componente se comportó localmente. El sistema falló globalmente.

MCP define el comportamiento de los mensajes y del transporte, pero tu aplicación sigue siendo responsable de:

- los presupuestos de tiempo;
- la idempotencia de negocio;
- las colas acotadas;
- la clasificación de los reintentos;
- el estado duradero de las tareas;
- la política de reconexión y refetch.

Esta lección incorpora esas decisiones en un simulador determinista. No hay sleeps, sockets ni fallos aleatorios. Controlas directamente el orden de los eventos de cancelación. Una prueba con hilos sincronizados obliga a dos clientes del ledger a competir por la misma clave de idempotencia.

## La cancelación de solicitudes es específica del transporte

La intención es la misma en todos los transportes: el cliente ya no necesita un resultado en curso. La señal en el cable es diferente.

### stdio

stdio usa un único canal bidireccional compartido. Un cliente envía una notificación:

```json
{
  "jsonrpc": "2.0",
  "method": "notifications/cancelled",
  "params": {
    "requestId": 41,
    "reason": "User closed the operation"
  }
}
```

La notificación es fire-and-forget. El servidor no emite ninguna respuesta JSON-RPC para ella.

El servidor debe detener el trabajo, liberar recursos y evitar enviar una respuesta para la solicitud cancelada. Puede ignorar la cancelación cuando la solicitud es desconocida, ya terminó o no puede detenerse de forma segura.

Las notificaciones de cancelación malformadas, desconocidas y ya completadas se ignoran. Convertir esas condiciones de carrera en nuevos errores crearía más condiciones de carrera.

### Streamable HTTP

El Streamable HTTP moderno da a cada solicitud su propia respuesta HTTP o su propio stream de respuesta SSE. El cliente cancela cerrando el stream de respuesta de esa solicitud.

No hagas POST de `notifications/cancelled` para una solicitud HTTP ordinaria. El cierre del stream es la señal de cancelación.

Una vez que el servidor observa la desconexión, debe detener el trabajo y no debe enviar más mensajes para esa solicitud.

### La cancelación enviada por el servidor es de alcance limitado

Un servidor no usa `notifications/cancelled` para cancelar llamadas arbitrarias del cliente. En stdio, la cancelación enviada por el servidor está reservada para terminar una solicitud `subscriptions/listen`. Mantén ese camino separado de la cancelación ordinaria de solicitudes del cliente.

## La cancelación es una condición de carrera

Dos secuencias de eventos son igualmente válidas.

### Gana la cancelación

```text
la solicitud comienza
el cliente envía la señal de cancelación
el servidor marca la solicitud como cancelada
el worker alcanza la finalización
el servidor suprime la respuesta
```

### Gana la finalización

```text
la solicitud comienza
el worker confirma el resultado
el servidor envía la respuesta
la cancelación llega tarde
el servidor ignora la notificación tardía
```

El cliente también debe ignorar una respuesta tardía de una solicitud que ya abandonó. La latencia de la red implica que ninguna de las partes puede demostrar qué evento observó primero la otra.

```figure
mcp-reliability-race
```

El `RequestCoordinator` de la lección almacena un único estado terminal. `complete()` no devuelve ninguna respuesta tras la cancelación. Una cancelación tardía no puede cambiar un registro completado.

## Los timeouts necesitan dos relojes

Un único temporizador de inactividad no basta.

Usa dos límites:

1. **Timeout de inactividad.** Cuánto tiempo puede la solicitud pasar sin producir actividad útil.
2. **Timeout máximo.** El presupuesto absoluto de tiempo de reloj desde el inicio de la solicitud.

El progreso puede reiniciar el reloj de inactividad. Nunca debe eliminar el plazo máximo.

```text
inicio: 0 ms
progreso: 400 ms
progreso: 800 ms
progreso: 1200 ms
tiempo de inactividad: 500 ms
tiempo máximo: 2000 ms
```

A los 1500 ms, la solicitud sigue activa porque el último progreso solo tiene 300 ms de antigüedad. A los 2000 ms, el plazo máximo la cancela incluso si otro evento de progreso llegó en el ms 1999.

El progreso es opcional. Un servidor puede aceptar un token de progreso y no emitir ninguna actualización. Nunca conviertas la presencia de un token en un timeout infinito.

Los valores de progreso de MCP deben aumentar. Las notificaciones se detienen tras la finalización o la cancelación. Limita la frecuencia del progreso para que un worker rápido no pueda inundar el transporte.

## La cancelación de solicitudes no es `tasks/cancel`

Estos mecanismos resuelven ciclos de vida distintos.

| Mecanismo | Objetivo | Señal | Qué significa el éxito |
|-----------|--------|--------------------|--------------------|
| Cancelación de solicitudes en stdio | Una RPC en curso | `notifications/cancelled` | El cliente abandonó la solicitud; el servidor debería detenerse si resulta práctico |
| Cancelación de solicitudes en HTTP | Un stream de respuesta en curso | Cerrar el stream | El cliente abandonó la solicitud; el servidor debería detenerse si resulta práctico |
| `tasks/cancel` | Una Task duradera | Solicitud MCP ordinaria | El servidor reconoció la intención de cancelación |

Un resultado exitoso de `tasks/cancel` no prueba que el worker se haya detenido. La tarea puede permanecer `working` hasta que un checkpoint del worker observe el flag. El trabajo puede completarse antes de ese checkpoint.

No borres el estado duradero de la tarea cuando se cierra la conexión HTTP. La razón para crear una Task es que su ciclo de vida sobrevive a una solicitud y a una conexión.

## Un nuevo ID JSON-RPC no es idempotencia

Los ids JSON-RPC correlacionan solicitudes y respuestas. No identifican una operación de negocio.

Supón que un cliente envía un cobro con el id `41`, pierde la respuesta y reintenta con el id `42`. El servidor ve dos mensajes diferentes. Sin una clave de aplicación, no puede saber que representan un mismo checkout.

Una clave de idempotencia identifica la intención de negocio:

```json
{
  "name": "charge_account",
  "arguments": {
    "account": "acct-7",
    "cents": 1200,
    "idempotencyKey": "checkout-7"
  }
}
```

El servidor almacena:

- la clave;
- una huella de los argumentos de la operación;
- el resultado confirmado.

La misma clave y los mismos argumentos devuelven el resultado almacenado. La misma clave con argumentos diferentes se rechaza. Esto evita que la reutilización accidental de una clave mute una operación de negocio distinta.

### La frontera del ledger debe ser atómica y duradera

Esta secuencia es insegura:

```text
verificar la clave
ejecutar la mutación
guardar el resultado
```

Dos workers pueden observar ambos una clave ausente y ejecutar ambos la mutación. Un
fallo después del efecto pero antes de la escritura crea la misma ambigüedad al
reintentar.

La lección usa un ledger SQLite respaldado en archivo. `BEGIN IMMEDIATE` serializa la
verificación de la clave, el efecto de negocio simulado, el contador de ejecuciones y
el resultado almacenado en una sola transacción. Por lo tanto, dos conexiones
independientes del ledger que compitan con la misma clave observan un único resultado
confirmado y una única ejecución. Cerrar y reabrir el ledger conserva ese registro.

Cada valor devuelto se reconstruye a partir del JSON almacenado. El llamador nunca
recibe el objeto mutable que conserva el ledger, de modo que modificar un diccionario
devuelto no puede corromper los resultados de repeticiones posteriores.

El efecto de negocio del simulador es el recibo y el contador de ejecuciones dentro de
la misma transacción SQLite. Un pago, despliegue o llamada a una API externa real no
se vuelve atómico con solo escribir una tabla local. La producción necesita una
transacción duradera en una base de datos compartida, un outbox transaccional o un
proveedor upstream que imponga la misma clave de idempotencia. Un bloqueo de proceso,
por sí solo, no protege varias réplicas ni sobrevive a un reinicio.

### Matriz de reintentos

Clasifica los reintentos antes de implementarlos.

| Clase | Ejemplo | Regla de reintento |
|------|---------|------------|
| Segura | Lectura determinista sin efecto secundario | Reintentar con un nuevo id JSON-RPC después de entender la frontera del fallo |
| Condicional | Mutación con una clave de idempotencia duradera | Reintentar con la misma clave y argumentos idénticos |
| No segura | Mutación sin deduplicación de negocio | No reintentar automáticamente; reconciliar primero |

Las anotaciones de herramientas como `readOnlyHint` y `idempotentHint` siguen siendo sugerencias no confiables. El contrato de la aplicación y la implementación del servidor deciden si es seguro reintentar.

## El backpressure forma parte de la corrección

Un productor SSE puede generar progreso más rápido de lo que un cliente, proxy o red pueden consumirlo. Una cola sin límites convierte la lentitud en agotamiento de memoria.

Usa una cola acotada y define qué se puede perder.

El progreso es reemplazable. Un valor de progreso posterior sustituye a un valor anterior para el mismo token. Una respuesta JSON-RPC final no es reemplazable.

El búfer de la lección aplica esta política:

1. Compacta el progreso adyacente del mismo token.
2. Descarta el progreso más antiguo cuando se alcanza la capacidad.
3. Marca el stream como pendiente de un refetch autoritativo.
4. Preserva la respuesta final.
5. Rechaza un estado en el que preservar la respuesta final exija descartar otra respuesta final.

Esto es pérdida acotada con recuperación explícita. La pérdida silenciosa no es una estrategia.

### Buffering del proxy

Un servidor puede hacer streaming correctamente mientras un proxy inverso retiene los eventos en un búfer.

Para una respuesta SSE, envía:

```http
Content-Type: text/event-stream
Cache-Control: no-cache
X-Accel-Buffering: no
```

La especificación Streamable HTTP de 2026 recomienda `X-Accel-Buffering: no` para que los proxies compatibles entreguen los eventos de inmediato.

Para streams silenciosos de larga duración, emite periódicamente un comentario SSE:

```text
:
```

El cliente ignora las líneas de comentario. Los intermediarios ven tráfico y es menos probable que cierren una conexión inactiva.

Un keepalive no es progreso. No reinicies el timeout de inactividad semántico de una operación solo porque llegó un comentario del transporte.

## La reconexión significa refetch

El Streamable HTTP moderno no admite SSE reanudable mediante `Last-Event-ID`.

Tras la caída de un stream `subscriptions/listen`:

1. Abre una nueva solicitud de escucha con un nuevo id JSON-RPC.
2. Restaura el filtro de suscripción deseado.
3. Haz refetch de las herramientas, recursos, prompts o Tasks afectados desde los métodos autoritativos.
4. Deduplica el estado de la aplicación mediante identificadores estables.
5. No repitas una mutación insegura solo porque se perdió su respuesta.

El plan de recuperación de ejemplo establece explícitamente `sendLastEventId` en false y enumera los recursos de los que hacer refetch.

### Evitar una estampida de reconexiones

Si 10.000 clientes se reconectan exactamente en el segundo 1, el servidor en recuperación vuelve a fallar.

Usa backoff exponencial con jitter y un tope. La lección calcula jitter determinista a partir del id del cliente y del número de intento para que las pruebas sigan siendo reproducibles:

```text
intento 0: hasta 250 ms
intento 1: hasta 500 ms
intento 2: hasta 1000 ms
...
tope: 8000 ms
```

En producción se puede usar aleatoriedad criptográficamente segura o del runtime. La invariante es la distribución, no una fórmula específica.

## Constrúyelo

`code/main.py` construye cinco componentes pequeños de fiabilidad.

### `RequestCoordinator`

- inicia una solicitud en curso con plazos de inactividad y máximos;
- emite notificaciones de progreso monótonas;
- produce la señal de cancelación correcta de stdio o HTTP;
- ignora las notificaciones de cancelación inválidas;
- hace explícitas las condiciones de carrera terminales entre cancelación y finalización;
- reserva la cancelación enviada por el servidor para las suscripciones de stdio.

### `MutationLedger`

- demuestra que dos ids JSON-RPC se ejecutan dos veces sin una clave de negocio;
- usa una transacción SQLite respaldada en archivo para la verificación de la clave, el efecto simulado,
  el contador de ejecuciones y la confirmación del resultado;
- deduplica argumentos coincidentes bajo una clave de idempotencia entre conexiones
  independientes del ledger;
- rechaza una clave reutilizada con argumentos diferentes;
- devuelve copias defensivas y preserva los registros confirmados tras reabrir.

### `DurableTaskService`

- reconoce una solicitud de cancelación;
- mantiene la tarea `working` hasta un checkpoint del worker;
- demuestra por qué el reconocimiento no es el estado final.

### `BoundedSseBuffer`

- compacta o descarta progreso bajo presión;
- registra que se requiere un refetch autoritativo;
- nunca descarta la respuesta final.

### Funciones auxiliares de recuperación

- devuelven encabezados SSE seguros para el proxy y comentarios de keepalive;
- crean un plan de reconexión y refetch;
- distribuyen los reintentos con backoff exponencial y jitter deterministas.

## Úsalo

Desde la raíz del repositorio:

```bash
cd phases/13-tools-and-protocols/29-mcp-reliability-cancellation-and-flow-control/code
python3 main.py
npx tsx main.ts
python3 -m unittest discover tests -v
```

La demo reproduce ambos lados de la condición de carrera central, ejecuta una mutación
con deduplicación transaccional en un ledger temporal respaldado en archivo, sobrecarga
un búfer de progreso acotado y muestra una Task duradera pasando de una cancelación
reconocida a una cancelación observada por el worker.

## Laboratorio interactivo

Ejecuta cuatro secuencias de eventos sin añadir sleeps.

1. Inicia la solicitud `A`, cancélala y luego llama a `complete()`.
2. Inicia la solicitud `B`, complétala y luego entrega la cancelación.
3. Inicia la solicitud `C`, emite progreso antes de cada plazo de inactividad y luego cruza el plazo máximo.
4. Inicia la solicitud `D` sobre Streamable HTTP y cierra su stream de respuesta.

Registra para cada escenario:

- el estado terminal de la solicitud;
- si existe una respuesta final;
- la señal de cancelación colocada en el cable;
- qué evento debe ignorar el cliente.

Luego cambia `D` a stdio. La operación es idéntica, pero la señal de cancelación debe cambiar.

## Laboratorio de práctica

Añade una mutación `reserve_inventory` a `MutationLedger`.

Requisitos:

1. La clave vincula SKU, cantidad, tenant y nombre de la operación.
2. Un reintento con la misma clave y los mismos argumentos devuelve la primera reserva.
3. Un reintento con cantidad modificada falla sin hacer otra reserva.
4. Una ejecución que se confirmó pero perdió su respuesta puede reconciliarse por clave.
5. El resultado no registra secretos ni datos de pago.
6. El reintento automático está deshabilitado cuando el cliente no proporcionó una clave.
7. Añade una caída de suscripción simulada y haz refetch del registro de inventario antes de decidir qué hacer a continuación.
8. Inicia dos conexiones del ledger en una barrera y envía la misma clave
   de forma concurrente. Verifica que se confirmó exactamente una reserva.
9. Modifica el primer objeto de reserva devuelto. Repite la clave y demuestra que el
   resultado almacenado no cambió.
10. Cierra y reabre el archivo del ledger, y luego reconcilia la reserva por clave.

Mantén el laboratorio honesto: si el inventario vive en otro servicio, explica si
ese servicio acepta la misma clave de idempotencia o si un outbox transaccional
conecta la confirmación local con el efecto remoto.

## Artefacto entregado

`outputs/skill-mcp-reliability-reviewer.md` es una skill plana de revisión de fiabilidad. Dale una operación MCP, un transporte, una política de timeouts, un comportamiento de reintentos, una política de cola y un plan de recuperación. Devuelve una tabla de condiciones de carrera, una clasificación de reintentos, una frontera de idempotencia, comprobaciones de control de flujo y fixtures de fallos.

## Verifícalo

La lección está completa cuando estas afirmaciones son verdaderas:

- la cancelación por stdio envía `notifications/cancelled` y no recibe ninguna respuesta.
- la cancelación por Streamable HTTP cierra el stream de la solicitud y no envía ningún POST de cancelación.
- cancelar antes de completar suprime la respuesta final.
- completar antes de cancelar preserva la respuesta e ignora la cancelación tardía.
- el progreso puede reiniciar el timeout de inactividad pero nunca el timeout máximo.
- un nuevo id JSON-RPC, por sí solo, ejecuta la mutación de nuevo.
- una clave de idempotencia y argumentos idénticos se ejecutan una sola vez bajo una
  condición de carrera concurrente de dos conexiones.
- un registro confirmado sobrevive a la reapertura y la repetición devuelve una copia defensiva.
- mutar un resultado devuelto no puede alterar el resultado almacenado.
- el búfer acotado permanece dentro de la capacidad y preserva la respuesta final.
- la reconexión usa una nueva solicitud, no envía `Last-Event-ID` y hace refetch del estado afectado.
- el reconocimiento de `tasks/cancel` deja la tarea no terminal hasta que el worker la observa.

## Modos de fallo en producción

| Fallo | Síntoma observable | Respuesta correcta |
|---------|--------------------|------------------|
| El cliente HTTP hace POST de una notificación de cancelación | Servidor y cliente discrepan sobre el ciclo de vida de la solicitud | Cierra el stream de respuesta SSE de la solicitud |
| El servidor responde tras una cancelación aceptada | El cliente recibe un resultado tardío inutilizable | Detén el trabajo y suprime los mensajes siguientes cuando gana la cancelación |
| El progreso reinicia todos los plazos | El trabajo colgado sobrevive para siempre | Conserva un timeout máximo absoluto separado |
| Un nuevo id de RPC tratado como deduplicación | Un cobro, despliegue o borrado se ejecuta dos veces | Añade una clave de idempotencia de aplicación duradera |
| La verificación de la clave y el efecto están separados | Workers concurrentes observan ambos una clave ausente | Confirma la reclamación de la clave, el registro del efecto y el resultado de forma atómica |
| Un ledger en memoria usado entre réplicas | Un reinicio u otro worker olvida las confirmaciones anteriores | Usa almacenamiento duradero compartido o idempotencia upstream |
| El resultado mutable almacenado se devuelve directamente | La mutación del llamador corrompe repeticiones posteriores | Serializa los resultados confirmados y devuelve copias defensivas |
| La clave se reutiliza con argumentos modificados | Una clave actúa como alias de dos intenciones de negocio | Almacena y compara una huella de los argumentos |
| Cola de progreso sin límites | La memoria aumenta con un consumidor lento | Compacta y descarta el progreso reemplazable dentro de un límite |
| La respuesta final se descarta bajo presión | El cliente no puede conocer el resultado de la solicitud | Reserva capacidad o expulsa progreso, nunca la respuesta final |
| El proxy almacena SSE en búfer | El progreso llega en ráfagas o después del timeout | Deshabilita el buffering y configura timeouts de proxy compatibles |
| Se asume `Last-Event-ID` | El cliente se reanuda desde un estado que el servidor no admite | Reconecta con una nueva solicitud y haz refetch |
| Todos los clientes se reconectan de inmediato | La recuperación crea otra caída | Usa backoff exponencial con tope y jitter |
| El ack de la Task se trata como cancelación final | El worker sigue en ejecución después de que la UI indica que se detuvo | Sondea la Task hasta un estado terminal |

## Conexión con el proyecto final

El proyecto final del ecosistema de herramientas debe tratar la fiabilidad como evidencia ejecutable, no como un párrafo en un diagrama de arquitectura.

Exige estos artefactos:

- una transcripción de la condición de carrera de cancelación para cada transporte;
- una tabla de reintentos para cada mutación expuesta;
- un registro de clave de idempotencia y un fixture de discrepancia;
- una transcripción concurrente con la misma clave, una comprobación de reapertura y una comprobación de alias de mutación;
- un resultado de sobrecarga del búfer acotado;
- encabezados SSE de proxy inverso y política de inactividad;
- un plan de reconexión que nombre los métodos autoritativos de refetch;
- una traza de cancelación de una Task duradera cuando el proyecto final usa Tasks.

Una solicitud verde en un proceso local solo demuestra el camino feliz. El proyecto final está listo para producción cuando las respuestas perdidas, la cancelación tardía, los consumidores lentos y las estampidas de reconexión tienen resultados deterministas.

## Términos clave

| Término | Significado |
|------|---------|
| Cancelación de solicitudes | Abandono de una solicitud MCP en curso |
| Condición de carrera de cancelación | Competencia entre los eventos terminales de finalización y de cancelación |
| Timeout de inactividad | Límite desde la última actividad útil de la solicitud |
| Timeout máximo | Límite absoluto desde el inicio de la solicitud, no afectado por el progreso |
| Clave de idempotencia | Identificador de aplicación que deduplica una intención de negocio |
| Ledger atómico | Frontera duradera que confirma la reclamación de la clave, el registro del efecto y el resultado como una unidad |
| Backpressure | Control aplicado cuando los productores superan a los consumidores |
| Compactación del progreso | Reemplazar progreso antiguo por un valor más nuevo y autoritativo |
| Refetch | Volver a leer el estado actual tras un hueco en el stream |
| Jitter | Variación deliberada que distribuye los reintentos en el tiempo |

## Lecturas adicionales

- [Cancelación en MCP](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/cancellation)
- [Progreso en MCP](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/progress)
- [Streamable HTTP de MCP](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http)
- [Extensión Tasks de MCP](https://tasks.extensions.modelcontextprotocol.io/specification/draft/tasks)