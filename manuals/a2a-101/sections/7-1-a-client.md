# Un cliente

> Un cliente que funciona es un loop que lee cards, escoge un agente por skill, y tiene una rama para cada estado que una tarea puede alcanzar.

El planner tiene un trabajo: entregar un cambio a `payments-api`. Debe correr las pruebas en el commit `a41d7c3`, hacer revisar el diff, y desplegar el build `2026.10.06-1` a staging. Empieza con tres números de puerto, un token para el deployer, y el nombre de la rama base. [El planner](manuals/a2a-101/capture/planner.py) hace todo el trabajo en 86 líneas, y [su log](manuals/a2a-101/capture/out/19-planner.log) registra cada decisión.

Al terminar esta sección puedes escribir un cliente que delegue por skill y maneje cada estado que alcanza una tarea.

## Discover: lee todas las cards primero

Antes de enviar nada, el planner lee la card en cada puerto. Toma la interface cuyo `protocolBinding` es `JSONRPC` con `protocolVersion` `1.0`, y archiva cada id de skill bajo el agente que la ofrece. También anota el flag `streaming` de cada card y sus `securityRequirements`.

La regla de la especificación es posicional: el cliente selecciona el primer transporte que soporta {{spec §8.3.2}}. Ambas reglas concuerdan aquí, porque JSON-RPC va primero en las tres cards. [Descubrimiento y supportedInterfaces](#s-discovery-and-supported-interfaces) da la regla de selección completa.

## Delegate: envía una vez, luego bifurca según la respuesta

Cada delegación es un `SendMessage` sin `returnImmediately`. Bloquea hasta que la tarea alcanza un estado terminal o interrumpido, como explica [SendMessage](#s-send-message). El bearer token va solo a los agentes cuya card lo pidió, como describe [esquemas de seguridad](#s-security-schemes-and-in-task-authorization). Un loop luego bifurca según la respuesta.

```listing
title: delegate, el loop que bifurca según cada respuesta
source: capture/planner.py
lang: python
note: El loop del método delegate, completo. Las líneas de arriba, que escogen el agente y envían el mensaje, están recortadas.
---
        while True:
            if "error" in reply:
                self.note(f"  error {reply['error']['code']}: {reply['error']['message']}")
                return None
            result = reply["result"]
            if "message" in result:
                self.note("  direct reply, no task to follow")
                return result["message"]
            task = result["task"] if "task" in result else result
            state = task["status"]["state"]
            self.note(f"  task {task['id'][:8]} is {state}")
            if state in TERMINAL:
                return task
            question = task["status"]["message"]["parts"][0]["text"]
            if state == "TASK_STATE_INPUT_REQUIRED":
                answer = self.answer(question)
                self.note(f"  it asks: {question} The planner answers from its own context: {answer}")
                _, reply = self.client.rpc(f"SendMessage: answer {agent['name']}", agent["port"], "SendMessage", {"message": self.client.message(answer, task_id=task["id"], context_id=task["contextId"])}, headers=headers)
                continue
            if state == "TASK_STATE_AUTH_REQUIRED":
                self.note(f"  it needs approval: {question} The planner cannot approve, so it asks the operator and subscribes.")
                return self.follow(agent, task, headers)
```

La respuesta tiene tres formas, revisadas en orden: un error, un `message` directo, o un `task` {{proto SendMessageResponse}}. La tupla `TERMINAL` guarda los cuatro estados terminales, incluido `TASK_STATE_REJECTED`, el que los clientes olvidan con más frecuencia.

En `TASK_STATE_INPUT_REQUIRED`, el planner responde sobre la misma tarea, con su `taskId` y su `contextId`, como explica [estados interrumpidos](#s-input-required-and-auth-required). En `TASK_STATE_AUTH_REQUIRED`, el planner no tiene nada que enviar, así que pasa la tarea a `follow`.

## Follow: suscríbete, luego llama al operador

El primer frame de una suscripción es un snapshot de la tarea, como muestra [streaming](#s-streaming-and-subscribe-to-task). El planner se suscribe primero y llama al operador solo cuando llega ese snapshot.

```listing
title: follow, hasta que termina el stream
source: capture/planner.py
lang: python
note: El método entero. La llamada al operador hace de persona que aprueba fuera de A2A.
---
    def follow(self, agent, task, headers):
        def on_frame(index, event):
            if index == 1:
                self.operator(task)

        _, events = self.client.rpc(f"SubscribeToTask on {agent['name']}", agent["port"], "SubscribeToTask", {"id": task["id"]}, headers=headers, on_frame=on_frame)
        final = events[-1]["result"]["statusUpdate"]["status"]["state"]
        self.note(f"  the stream ends at {final}")
        return {"id": task["id"], "status": {"state": final}}
```

La llamada al operador es un `POST /approve/<task id>`, fuera de A2A. El stream está abierto antes de que el operador actúe, así que ninguna actualización posterior a la aprobación puede pasarle al planner sin verse {{spec §7.6.2}}. Tres frames más siguen al snapshot, y el último lleva `TASK_STATE_COMPLETED`.

## La ejecución, decisión por decisión

Entre delegaciones, el método `ship` decide si continuar. Para si la tarea de pruebas no se completó, si falló alguna prueba, o si algún hallazgo tiene severidad alta. [La figura](#fig-planner-run) dibuja la ejecución de `19-planner.log` como tres carriles, con las decisiones debajo.

```figure
id: fig-planner-run
kind: flow
title: la ejecución del planner, decisión por decisión
claim: El planner lee tres cards, delega tres skills por turnos, responde una pregunta, escala una aprobación, y decide desde parts de datos antes de cada siguiente paso.
caption: Lee los tres carriles de izquierda a derecha, luego la fila de decisiones. Cada carril es una delegación, de arriba abajo, con los estados que llevaban las respuestas. Los ids de tarea se acortan a 8 caracteres. From capture/out/19-planner.log and 19-planner.http.
```

Cada decisión lee un part de datos, nunca texto libre: `passed` y `failed` de `summary.json`, y `severity` de cada hallazgo en `review.json`. En el commit `9f3c2e1`, una prueba falla, y el planner se detendría antes de la revisión.

## Qué añade un planner de producción

Contra agentes que no controla, un planner necesita más que el loop del kit.

- **Reintentos seguros.** Reenvía un mensaje fallido con el mismo `messageId` {{spec §3.3.1}}. Conserva la primera respuesta, porque un reenvío sin `taskId` crea una segunda tarea en el SDK de referencia {{sdk src/a2a/server/agent_execution/active_task.py}}.
- **Timeouts.** El cliente del kit da 15 segundos a cada petición, en [su código de red](manuals/a2a-101/capture/wire.py), y la especificación no fija ninguno. Para trabajo largo, fija `returnImmediately` y sigue la tarea.
- **Revisiones de la card.** Cachea cards con el caché HTTP estándar {{spec §8.6}}, y verifica los `signatures` del deployer como muestra [cards extendidas y firmadas](#s-extended-cards-and-signatures).
- **Revisiones de capacidad.** El planner registra `streaming` y nunca lo lee. Contra un agente sin streaming, su `SubscribeToTask` recibe `UnsupportedOperationError` {{spec §3.3.4}}.
- **Una rama para cada estado.** El loop no tiene rama para `TASK_STATE_SUBMITTED` ni `TASK_STATE_WORKING`. Un servidor que responda al instante un envío bloqueante ([conflicto D2](#s-ref-sources)) lo dejaría en loop con la misma respuesta.
- **Revisiones en cada resultado.** El método `ship` lee el artifact de revisión sin comprobar que la tarea de revisión se completó, y `follow` necesita una llamada `GetTask` cuando se cae un stream.
- **Un canal real de operador.** Enruta cada aprobación a una persona por un canal autenticado, y registra quién aprobó.

```rule
label: lee la card antes de la llamada
source: spec §3.3.4
---
Un cliente debería leer la Agent Card para confirmar que una capacidad está soportada antes de llamar una operación que necesita una capacidad opcional.
```

```takeaways
- Mapea skills a agentes desde las cards antes de la primera delegación.
- Dale al loop de respuestas una rama para cada forma de resultado y cada estado de tarea.
- Suscríbete a una tarea en `TASK_STATE_AUTH_REQUIRED` antes de que el operador la apruebe.
```

Sources: spec §3.3.1, §3.3.4, §7.6.2, §8.3.2, §8.6 (research/sources/specification.md); proto SendMessageResponse (research/sources/a2a.proto); sdk src/a2a/server/agent_execution/active_task.py at a2a-python 1.2.2; capture/planner.py, capture/wire.py, capture/run.py, capture/agents.py; capture/out/19-planner.http, 19-planner.log