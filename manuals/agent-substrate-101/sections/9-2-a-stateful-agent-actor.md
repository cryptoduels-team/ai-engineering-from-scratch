# Un actor agente con estado

> Un agente que escribe cada turno en un directorio durable conserva su conversación bajo ambas fidelidades de snapshot, y la fidelidad decide qué más conserva y qué tan rápido regresa.

Tienes un agente que habla con un modelo y conserva una conversación. Quieres ejecutar una copia para cada usuario, y no quieres pagar por un pod mientras el usuario lee la respuesta. La pregunta que decide tu diseño es simple. ¿Qué sigue sabiendo el agente después de un suspend?

Al terminar esta sección puedes construir un actor agente que conserva su conversación a través de un suspend. También puedes elegir una fidelidad de snapshot desde un costo medido, y darle al agente una clave de modelo que nunca sostiene.

## El agente

El agente de la demo es un archivo Python de 100 líneas sin dependencias. Sirve tres rutas, y maneja un turno de chat a la vez.

- `POST /chat` agrega tu mensaje a la conversación, llama al modelo, y guarda ambos mensajes.
- `POST /note` guarda un texto en una variable Python y en un archivo bajo `/tmp`. Nada durable lo sostiene.
- `GET /history` devuelve la conversación y cinco hechos sobre el estado del proceso.

El agente conserva la conversación en dos lugares. Uno es una lista en la memoria del proceso. El otro es un archivo SQLite en `/data`, que el template monta como un directorio durable. Cuando el proceso inicia, carga la lista desde el archivo.

```python
def stored_turns():
    with database() as connection:
        return [{"role": role, "content": content}
                for role, content in connection.execute("select role, content from turns order by n")]


memory = stored_turns()
rehydrated = len(memory)
```

Esa única carga al inicio es todo el diseño. Un proceso que se reinicia con la memoria vacía lee su pasado desde el directorio durable. El archivo completo está en [la carpeta del agente con estado](manuals/agent-substrate-101/capture/demos/stateful-agent).

```figure
id: fig-9-2
kind: comparison
title: qué sostiene el agente después de un suspend, bajo cada fidelidad
claim: La conversación regresó bajo ambas fidelidades, y la nota, el archivo bajo /tmp, y el proceso mismo regresaron solo bajo fidelidad de memoria.
caption: Lee las dos columnas como el mismo agente después de su primer suspend. Las filas verdes regresaron y las filas rosas no. Los valores son de las dos sesiones grabadas. De capture/lab/N-demos/stateful-agent/session-memory.tsv y session-volumes.tsv.
```

## La clave del modelo

El agente envía el texto `Bearer placeholder` en su header `Authorization`. No tiene otra clave. La clave real es un Secret de Kubernetes en un namespace que el actor no puede leer. El egress gateway reemplaza el header en la salida.

```listing
title: la política de egress del actor agente, como la API la guarda
source: capture/lab/N-demos/stateful-agent/egress-policy-memory-live.yaml
lang: yaml
note: Las reglas. Las líneas de metadata arriba de ellas están recortadas.
---
…
rules:
- http:
    effects:
      replaceHeaders:
      - credentialUri: ate-secret://k8s.io/default/demo-agent-secrets/model-key/token
        header: Authorization
        prefix: 'Bearer '
    hostnames:
    - mock-llm.demo-agent.svc.cluster.local
    ports:
      numbers:
      - 80
```

El modelo en esta demo es un servidor mock en el cluster, no un modelo real. Responde desde los mensajes que recibe, y reporta qué clave llegó. En cada una de las 16 llamadas de modelo de nuestras dos sesiones reportó la clave real. [Inyección de credenciales](#s-credential-injection) explica el mecanismo y sus límites.

## Dos sesiones, una para cada fidelidad

Hicimos el mismo template dos veces. Una copia pide `SNAPSHOT_FIDELITY_MEMORY` y la otra `SNAPSHOT_FIDELITY_VOLUMES`. Cada sesión tiene dos turnos y una nota, luego tres rondas de suspend, un turno, y un turno más.

```listing
title: la sesión bajo fidelidad de memoria
source: capture/lab/N-demos/stateful-agent/session-memory.tsv
lang: text
note: El encabezado, los primeros tres pasos, y los dos turnos después del primer suspend. El texto de respuesta está cortado en la marca.
---
step	http	seconds	reply
turn 1, new actor	200	0.584397	{"reply": "turn 1: you said 'my name is Ada'. Your first message was 'my name is Ada'. Gateway sent the real key.", "memory_turns": 2, "db_turns": 2, "rehydrated_from_db": 0, "note": null, "scratch_file": false, "proces …
note, memory only	200	0.072225	{"memory_turns": 2, "db_turns": 2, "rehydrated_from_db": 0, "note": "remember the number 42", "scratch_file": true, "process_age_s": 10.8}
turn 2, warm	200	0.112794	{"reply": "turn 2: you said 'what is my name'. Your first message was 'my name is Ada'. Gateway sent the real key.", "memory_turns": 4, "db_turns": 4, "rehydrated_from_db": 0, "note": "remember the number 42", "scratch_file" …
turn 3, after suspend 1	200	0.297402	{"reply": "turn 3: you said 'message after suspend 1'. Your first message was 'my name is Ada'. Gateway sent the real key.", "memory_turns": 6, "db_turns": 6, "rehydrated_from_db": 0, "note": "remember the number …
turn 3b, warm	200	0.101483	{"reply": "turn 4: you said 'warm message 1'. Your first message was 'my name is Ada'. Gateway sent the real key.", "memory_turns": 8, "db_turns": 8, "rehydrated_from_db": 0, "note": "remember the number 42", "scratch_file" …
```

Bajo fidelidad de memoria el agente es el mismo proceso después del suspend. La nota está, el archivo bajo `/tmp` está, y `process_age_s` sigue creciendo. El agente no cargó nada desde SQLite, porque nunca volvió a iniciar.

```listing
title: la sesión bajo fidelidad de volumes
source: capture/lab/N-demos/stateful-agent/session-volumes.tsv
lang: text
note: El encabezado, los primeros tres pasos, y los dos turnos después del primer suspend. El texto de respuesta está cortado en la marca.
---
step	http	seconds	reply
turn 1, new actor	200	5.083124	{"reply": "turn 1: you said 'my name is Ada'. Your first message was 'my name is Ada'. Gateway sent the real key.", "memory_turns": 2, "db_turns": 2, "rehydrated_from_db": 0, "note": null, "scratch_file": false, "proces …
note, memory only	200	0.068069	{"memory_turns": 2, "db_turns": 2, "rehydrated_from_db": 0, "note": "remember the number 42", "scratch_file": true, "process_age_s": 0.4}
turn 2, warm	200	0.096986	{"reply": "turn 2: you said 'what is my name'. Your first message was 'my name is Ada'. Gateway sent the real key.", "memory_turns": 4, "db_turns": 4, "rehydrated_from_db": 0, "note": "remember the number 42", "scratch_file" …
turn 3, after suspend 1	200	5.059144	{"reply": "turn 3: you said 'message after suspend 1'. Your first message was 'my name is Ada'. Gateway sent the real key.", "memory_turns": 6, "db_turns": 6, "rehydrated_from_db": 4, "note": null, "scratch_file": …
turn 3b, warm	200	0.093130	{"reply": "turn 4: you said 'warm message 1'. Your first message was 'my name is Ada'. Gateway sent the real key.", "memory_turns": 8, "db_turns": 8, "rehydrated_from_db": 4, "note": null, "scratch_file": false, "process_ag …
```

Bajo fidelidad de volumes el agente es un proceso nuevo después de cada suspend. Su edad es 0.3 segundos cuando responde. La nota y el archivo desaparecieron. La conversación está completa, porque el proceso nuevo cargó cuatro turnos desde SQLite. El modelo aún recibió el primer mensaje de la sesión en cada llamada.

## Qué cuesta cada fidelidad

**Medimos** el tiempo de cada turno en el cliente, en un segundo guest de servidor x86 (16 vCPU, 31 GB), a través de `kubectl ate proxy`. Cada sesión tiene tres turnos que siguen a un suspend y cuatro turnos en un actor en ejecución. El modelo mock responde al instante, así que estos tiempos no tienen tiempo de modelo.

```figure
id: fig-9-2b
kind: chart
title: el tiempo de un turno, por fidelidad y por el estado del actor
claim: Un turno que restauró al actor tomó 0.30 segundos bajo fidelidad de memoria y 4.5 a 5.1 segundos bajo fidelidad de volumes.
caption: Cada punto es un turno. El grupo de izquierda es un turno en un actor en ejecución, y el grupo de derecha es un turno que tuvo que restaurar al actor primero. De capture/lab/summary/demos-x86.json.
```

| Turno | Fidelidad de memoria | Fidelidad de volumes |
|---|---|---|
| en un actor en ejecución | 0.09 a 0.11 s | 0.09 a 0.10 s |
| después de un suspend | 0.30 a 0.32 s | 4.49 a 5.06 s |
| primer turno de un actor nuevo | 0.58 s | 5.08 s |

El log de lifecycle del actor muestra adónde va el tiempo. Bajo fidelidad de memoria la restauración tomó 0.15 a 0.17 segundos. Bajo fidelidad de volumes tomó 4.3 a 4.8 segundos, porque la sandbox inicia la imagen y arranca Python cada vez. No medimos qué parte de ese arranque es la más grande.

Este resultado difiere del run con kagent en [kagent 1.0 en Substrate](#s-kagent-on-substrate), donde un resume bajo fidelidad de volumes tomó 0.38 segundos. El harness de kagent es un programa compilado en otra imagen. Tu propia imagen decide este número, así que mídelo antes de elegir.

## Límites de la demo

- El modelo es un mock. Un modelo real agrega su propio tiempo a cada turno.
- Un actor corrió en cada sesión. No medimos muchos agentes que restauran al mismo tiempo. [Dimensionar un pool](#s-sizing-a-pool) tiene ráfagas de hasta 300 actores contador.
- SQLite sostiene cada turno después de que el modelo responde. Un crash entre la respuesta y la escritura pierde ese turno.
- El agente no tiene autenticación. Cada llamador que puede llegar al router puede leer la conversación.

## Qué cambiar para producción

Conserva la escritura al directorio durable incluso cuando elijas fidelidad de memoria. Un actor crashed regresa a su último snapshot durable, y un revert puede soltar la memoria más nueva. El directorio durable es parte de ese snapshot, así que el archivo regresa con él. Un turno es seguro solo después del siguiente suspend síncrono, o en un store fuera del actor.

Elige fidelidad de memoria cuando un usuario espera la primera respuesta después de una pausa, y tu agente sostiene poca memoria. Elige fidelidad de volumes cuando el agente sostiene mucha memoria o cuando quieres un proceso limpio después de cada suspend. Para un proceso limpio en cada turno, el harness debe suspender al actor entre turnos. Luego haz que la imagen inicie rápido.

```takeaways
- Escribe cada turno en un directorio durable, y cárgalo cuando el proceso inicia.
- Dale al agente una clave placeholder, y deja que la política de egress inserte la real.
- Mide un resume con tu propia imagen bajo ambas fidelidades antes de elegir una.
- Trata la memoria del proceso y los archivos bajo /tmp como perdidos cuando uses fidelidad de volumes.
```

Sources: capture/lab/N-demos/stateful-agent/session-memory.tsv, capture/lab/N-demos/stateful-agent/session-volumes.tsv, capture/lab/N-demos/stateful-agent/egress-policy-memory-live.yaml, capture/lab/N-demos/stateful-agent/lifecycle-memory.log, capture/lab/N-demos/stateful-agent/lifecycle-volumes.log, capture/lab/N-demos/stateful-agent/mock-llm.log, capture/lab/summary/demos-x86.json, capture/demos/stateful-agent/agent.py, capture/demos/stateful-agent/template.yaml