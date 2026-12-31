# Kit de captura de A2A 101

Cada petición, respuesta y trama de flujo en A2A 101 proviene de este kit. Ejecuta tres agentes remotos y un cliente que graba en tu máquina, solo con la biblioteca estándar de Python. No necesita red ni claves.

```bash
python3 run.py          # writes out/
python3 run.py --check  # captures again into a temporary folder and compares
```

La salida es determinista. Los identificadores provienen de generadores con semilla, las marcas de tiempo de un reloj que empieza en 2026-10-06T09:00:00Z y avanza 250 ms cada vez que sella una tarea o un estado nuevos, y cada escenario ejecuta sus pasos en un orden fijo. Dos ejecuciones escriben archivos idénticos byte a byte, así que `--check` es una comparación directa sin nada enmascarado.

## Los agentes

| Agente | Puerto | Qué hace | Qué demuestra |
|---|---|---|---|
| `test-runner` | 41241 | ejecuta una suite de pruebas y transmite el registro en flujo | flujo, artefactos en fragmentos, sondeo, cancelación, notificaciones push, ambos bindings JSON |
| `code-reviewer` | 41242 | revisa un diff contra una rama base | respuestas de mensaje directo, `TASK_STATE_INPUT_REQUIRED`, tipos de contenido rechazados, sin soporte de push |
| `deployer` | 41243 | despliega una compilación a staging tras la aprobación de un operador | autenticación con bearer, `TASK_STATE_AUTH_REQUIRED` con aprobación fuera de A2A, rechazo, tarjetas extendidas y firmadas |

`planner.py` es el agente cliente de la sección 7.1. Lee las tres tarjetas, elige un agente para cada habilidad y maneja cada estado al que llega una tarea.

## Los escenarios

| Archivo | Muestra |
|---|---|
| `01-agent-cards.http` | las tres tarjetas de `/.well-known/agent-card.json` |
| `02-message-reply.http` | una pregunta respondida con un mensaje y sin tarea |
| `03-blocking-task.http` | un `SendMessage` que espera hasta que la tarea termina |
| `04-polling.http` | `returnImmediately`, luego `GetTask` mientras trabaja y después de terminar |
| `05-streaming.http` | cada trama de `SendStreamingMessage`, con el registro en fragmentos |
| `06-input-required.http` | el revisor pide una rama base y el cliente responde en la misma tarea |
| `07-auth-required.http` | un despliegue espera a un operador mientras su flujo sigue abierto |
| `08-rejected.http` | un despliegue a producción que el agente rechaza |
| `09-failed.http` | un commit que no existe |
| `10-cancel.http` | cancelar una tarea en ejecución, cancelarla otra vez y enviarle un mensaje cuando ya terminó |
| `11-errors.http` | tarea no encontrada, cabecera de versión ausente, nombre de método de v0.3, parámetros inválidos, tipo de medio no soportado, push no soportado, cuerpo mal formado |
| `12-list-tasks.http` | páginas de `ListTasks` y un filtro de estado |
| `13-history.http` | `GetTask` con y sin `historyLength` |
| `14-resubscribe.http` | un flujo cortado tras cuatro tramas y retomado con `SubscribeToTask` |
| `15-push.http` | un webhook registrado en `SendMessage`, las notificaciones que recibe y las operaciones de configuración |
| `16-rest-binding.http` | las mismas operaciones sobre HTTP+JSON, incluida la forma de sus errores |
| `17-signed-card.txt` | canonicalizar, firmar y verificar la tarjeta del deployer |
| `18-extended-card.http` | `GetExtendedAgentCard` sin token y con token |
| `19-planner.http` y `19-planner.log` | la ejecución del planificador y sus decisiones |

Los archivos llamados `*.events.json` contienen las tramas de un flujo, con formato indentado.

## En qué se diferencia este kit del SDK de referencia

Los registros se compararon con el tráfico de `a2a-sdk` 1.2.2, la implementación de referencia en Python. Las estructuras, los nombres de campo, el orden de los campos dentro de los objetos, los valores de enum, los códigos de error y la contabilidad del historial coinciden. Estas decisiones difieren o llenan un hueco que la especificación deja abierto:

- El kit escribe los sobres JSON-RPC como `jsonrpc`, `id`, `result`. El SDK escribe `result`, `id`, `jsonrpc`. Los objetos JSON no tienen orden, así que ambos son el mismo mensaje.
- El kit sella el primer estado `TASK_STATE_SUBMITTED` con una hora. El SDK lo deja fuera. El campo es opcional.
- Los flujos se cierran cuando una tarea llega a un estado terminal o a `TASK_STATE_INPUT_REQUIRED`, y siguen abiertos durante `TASK_STATE_AUTH_REQUIRED`, como pide la sección de autorización dentro de la tarea. La especificación se contradice sobre los estados interrumpidos. El manejador de peticiones por defecto del SDK cierra un flujo cuando regresa la llamada `execute()` del agente, así que decide el código del agente (`src/a2a/server/agent_execution/active_task.py`).
- Los errores de HTTP+JSON y las notificaciones push se envían como `application/a2a+json`, como dice la especificación. El SDK envía ambos como `application/json`.
- El `token` de push viaja en una cabecera `X-A2A-Notification-Token`. La especificación no da transporte al token. La cabecera es la del SDK (`src/a2a/server/tasks/base_push_notification_sender.py`).
- Una configuración de push creada sin `id` recibe un UUID nuevo. El SDK usa el id de la tarea. La especificación solo dice que el servidor asigna uno.
- `DeleteTaskPushNotificationConfig` por JSON-RPC devuelve `{}`, la forma JSON de un mensaje protobuf vacío. El SDK devuelve `null`.
- Los detalles de error llevan metadatos como el id de la tarea, como hacen los ejemplos de la especificación. El SDK envía un objeto `metadata` vacío.
- Los flujos inactivos no reciben comentarios de keep-alive. El servidor del SDK envía uno cada 15 segundos.
- La comprobación de entrada lee solo el `defaultInputModes` de la tarjeta. Trata una parte `text` sin `mediaType` como `text/plain` y una parte `data` como `application/json`. La comprobación del SDK está desactivada por defecto. Cuando está activada, el SDK también acepta el `inputModes` de cada habilidad y omite las partes sin `mediaType`.
- Un `artifactUpdate` con `append` para un `artifactId` desconocido empieza un artefacto nuevo. El SDK lo rechaza con `InvalidAgentResponseError`.
- Cuando un cliente responde a una tarea interrumpida, el servidor del kit pone `TASK_STATE_WORKING` por sí mismo, sin mensaje, antes de que el código del agente continúe.
- Los webhooks reciben actualizaciones de estado y de artefactos, nunca la primera instantánea de la tarea. El SDK también envía esa tarea.
- La comprobación de versión acepta exactamente `1.0`, desde la cabecera `A2A-Version` o desde un parámetro de consulta `A2A-Version`, como permite §3.6.1. El SDK compara solo la versión mayor y lee solo la cabecera.
- La autenticación corre delante del protocolo. Un token bearer ausente o incorrecto recibe HTTP 401 con un desafío `WWW-Authenticate` antes de que se ejecute cualquier método A2A, en ambos bindings.
- El deployer firma su tarjeta con HS256, porque la biblioteca estándar no tiene ECDSA. Los despliegues reales firman con ES256 o RS256 y publican la clave en un JWKS.
- La forma canónica ordena las claves y quita los espacios. Eso coincide con RFC 8785 para el texto ASCII simple de estas tarjetas, y para la tarjeta del deployer equivale a los bytes canónicos del SDK.
- La respuesta de la tarjeta no lleva cabeceras `Cache-Control` ni `ETag`. El SDK envía un `ETag` débil y responde con `304` a una petición que coincide.
- Un mensaje de cliente con un rol distinto de `ROLE_USER` recibe `-32602`. La especificación no nombra ningún error para ese caso.
- `POST /approve/<task id>` en el deployer representa a un operador que aprueba un despliegue fuera de A2A. No forma parte de A2A.
