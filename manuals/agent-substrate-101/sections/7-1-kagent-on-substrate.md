# kagent 1.0 en Substrate

> kagent hace de cada Session un actor, lo restaura para cada turno, y lo suspende después, así un turno paga medio segundo aparte del modelo y conserva solo archivos.

Instalas kagent 1.0 y envías un mensaje a tu agente. La respuesta vuelve en cerca de un segundo. Después ejecutas `kubectl get pods`, y ves un pod worker y ningún pod para tu agente. El agente es un actor, y kagent lo suspendió de nuevo antes de que miraras.

Al terminar esta sección puedes instalar kagent 1.0, escribir los tres objetos que hacen un agente, y predecir cuánto cuesta un turno. También puedes decir qué guarda un snapshot de kagent y a qué hosts puede llegar el agente.

Ejecutamos kagent v1.0.0. La versión v1.0.1 salió el día de la prueba, 2026-11-12, y no la probamos. Hicimos dos ejecuciones. En la primera, un servidor del clúster simuló el modelo. Los tiempos excluyen la inferencia y reflejan solo el costo de Substrate.

En la segunda, ejecutamos un modelo abierto pequeño en CPU. Sus mediciones aparecen en la subsección sobre un turno con un modelo real. Las demás cifras de esta sección proceden de la primera ejecución.

## La instalación, como la ejecutamos

La ruta CLI documentada funcionó sin arreglo. Usamos un cluster kind en Kubernetes 1.37 y un comando. No encontramos ningún documento de kagent v1.0.0 que requiera esa versión de Kubernetes, y no probamos ninguna otra.

| Paso | Segundos |
|---|---|
| `kind create cluster --name kagent --image kindest/node:v1.37.0` | 26.1 |
| descarga del CLI de kagent v1.0.0 | 5.5 |
| `kagent --config kagent-config.yaml install --namespace kagent` | 216.1 |

**Medimos** cada paso una vez, en un segundo guest de servidor x86 (16 vCPU, 31 GB). El comando de instalación tomó 216 s y terminó con código de salida 0.

El comando de instalación lee un archivo pequeño.

```listing
title: la configuración del instalador que usamos
source: capture/lab/K-kagent/install/kagent-config.yaml
lang: yaml
note: El archivo completo. El archivo de values que nombra lleva un ajuste, grpcReflection true bajo config.server.
---
install:
  kagent:
    valuesFiles: [kagent-values.yaml]
```

kagent no usa un Substrate que hayas instalado antes. Instala su propia distribución de Substrate, desde imágenes con nombre `ghcr.io/kagent-dev/substrate/*:v1.0.0`. La instalación hizo seis Helm releases: `kagent-crds`, `substrate-crds`, `substrate-podcert`, `substrate-atelet`, `substrate`, y `kagent`. En esta distribución, `atenet-router` y `atenet-egress` ejecutan cada uno un contenedor agentgateway v1.7.0. No tiene Envoy.

Los charts de Substrate no están en el repositorio de kagent. El instalador los baja del chart registry del proyecto kagent. El código de kagent compila contra la copia de kagent del repositorio de Substrate en v1.0.0 {{kagent}}. El instalador también fija cuatro valores de Substrate que cambian cómo se comporta la instalación {{kagent}}.

| Qué fija el instalador de kagent | Efecto |
|---|---|
| Las características preview `PerTemplateSnapshotLocation` y `GoldenEgressPolicy` | Ambas están activas. Una instalación `ate-setup` simple las tiene apagadas. |
| Dos bootstrap owners: la identidad del controller de kagent, y `ate-client` | El controller de kagent es dueño de toda la instalación, como lo hace `kubectl ate`. |
| La lista de ingress permitidos del router: el SPIFFE ID del controller de kagent | Solo el controller de kagent puede enviar peticiones a actores. La identidad `atenet-client` de una instalación `ate-setup` no está en la lista. |
| Una política de namespace del credential provider: atespace `kagent` al namespace `kagent` | Los actores del atespace `kagent` pueden obtener Secrets del namespace `kagent`. |

La instalación creó un WorkerPool, `kagent-default`, con un pod worker. No creó ningún Harness por defecto. Un consejo que te diga seleccionar un Harness con nombre `kagent-default` describe un build posterior. En v1.0.0 tú escribes el Harness.

## Los tres objetos que escribes

Un agente en v1.0.0 son tres objetos de Kubernetes en el grupo `api.kagent.dev/v1alpha3`. El YAML con el grupo `kagent.dev` es anterior a 1.0 y no aplica.

```listing
title: el Harness, el AgentTemplate, y el Agent de nuestro run
source: capture/lab/K-kagent/agent/lab-agent.yaml
lang: yaml
note: El ModelConfig arriba de estos tres objetos está recortado. Nombra al servidor mock del modelo.
---
…
apiVersion: api.kagent.dev/v1alpha3
kind: Harness
metadata:
  name: lab-harness
  namespace: kagent
spec:
  kagent: {}
  substrate:
    workerPoolRef:
      name: kagent-default
    snapshotPolicy:
      location: s3://ate-snapshots/kagent/
---
apiVersion: api.kagent.dev/v1alpha3
kind: AgentTemplate
metadata:
  name: lab-template
  namespace: kagent
spec:
  description: Lab agent that runs shell commands for the Substrate manual experiments
  modelConfig:
    name: mock-model
  systemPrompt: You are a lab agent. Use the bash tool when the user asks you to run a command.
---
apiVersion: api.kagent.dev/v1alpha3
kind: Agent
metadata:
  name: lab-agent
  namespace: kagent
spec:
  template:
    ref:
      name: lab-template
  harnessRef:
    name: lab-harness
```

**Harness:** el runtime que ejecuta al agente, con el WorkerPool y la ubicación de snapshots que usa. `kagent: {}` selecciona el engine de kagent. Los otros tipos son `codex`, `claude`, y `byo`. Los harnesses `codex` y `claude` están planeados para la próxima edición.

**AgentTemplate:** el modelo, el prompt, y las herramientas. No tiene campo de Substrate.

**Agent:** el par de un AgentTemplate y un Harness. kagent compila cada revisión de ese par en un ActorTemplate por la API {{kagent}}. El nuestro era `lab-agent-7f643ac37f02`.

El Agent estuvo `Ready` unos 24 s después de aplicarlo. La construcción del golden snapshot usó 9.84 s de ese tiempo. Substrate no tiene CRD de Actor ni CRD de ActorTemplate, así que `kubectl get` no muestra ningún objeto. Usa `kubectl ate`.

## Una Session es un Actor

**Session:** una conversación con un Agent. kagent crea un actor para ella, con nombre `session-<uuid>`, en el atespace `kagent`. El atespace lleva el nombre del namespace de Kubernetes del Agent.

El actor se crea en `ACTOR_STATE_SUSPENDED`, y kagent no lo restaura. El primer mensaje sí. Un create de Session tomó 0.39 s en la mediana sobre 20 creates.

```figure
id: fig-7-1
kind: sequence
title: un turno de kagent grabado, del mensaje a la respuesta
claim: Cada turno restaura al actor Session por el router, y kagent llama a SuspendActor en cuanto la tarea completa.
caption: Lee de arriba abajo. El dibujo arriba de cada línea de vida es su parte, con la marca de su proyecto. La columna izquierda es la hora de cada paso en un turno grabado, contada desde el mensaje. Las flechas ámbar son cambios de estado. El modelo era un servidor mock. De capture/lab/K-kagent/latency/timings.tsv, capture/lab/K-kagent/latency/server-times.tsv, capture/lab/K-kagent/logs/actor-state-changes.tsv, y capture/lab/summary/kagent-turns-x86.json.
```

El log de `ate-api-server` muestra el ciclo. Estas líneas son una Session: el create, luego dos turnos que estaban 4 s separados.

```listing
title: una Session en el log de estados, create y dos turnos
source: capture/lab/K-kagent/logs/actor-state-changes.tsv
lang: text
note: Las columnas son hora, actor, operación, y nuevo estado.
---
2026-11-12T10:20:35.633350007Z	session-01a1cf46-0786-748f-ad16-cc3bb0e1f2e1	create	suspended
2026-11-12T10:20:36.067645235Z	session-01a1cf46-0786-748f-ad16-cc3bb0e1f2e1	resume	resuming
2026-11-12T10:20:36.485975028Z	session-01a1cf46-0786-748f-ad16-cc3bb0e1f2e1	resume	running
2026-11-12T10:20:36.862693911Z	session-01a1cf46-0786-748f-ad16-cc3bb0e1f2e1	suspend	suspending
2026-11-12T10:20:36.995534634Z	session-01a1cf46-0786-748f-ad16-cc3bb0e1f2e1	suspend	suspended
2026-11-12T10:20:41.387075902Z	session-01a1cf46-0786-748f-ad16-cc3bb0e1f2e1	resume	resuming
2026-11-12T10:20:41.796382831Z	session-01a1cf46-0786-748f-ad16-cc3bb0e1f2e1	resume	running
2026-11-12T10:20:42.143125306Z	session-01a1cf46-0786-748f-ad16-cc3bb0e1f2e1	suspend	suspending
2026-11-12T10:20:42.270402046Z	session-01a1cf46-0786-748f-ad16-cc3bb0e1f2e1	suspend	suspended
```

Los 98 turnos de nuestra ejecución tuvieron esta forma: resume, run, suspend. Substrate no suspende un actor inactivo, como muestra [SuspendActor y ResumeActor](#s-suspendactor-and-resumeactor). kagent hace ese trabajo por ti, después de cada turno.

## Cuánto cuesta un turno

```figure
id: fig-7-1b
kind: chart
title: cada resume, suspend, y turno del run con kagent
claim: Un turno que sigue al último sin pausa cuesta lo mismo que un turno 4 s después, porque cada turno restaura al actor.
caption: Cada punto es un run, y cada columna está ordenada del run más rápido al más lento. La línea negra es la mediana. Las columnas ámbar son los dos cambios de estado dentro de un turno. Las columnas ciruela son el turno completo como lo reporta kagent. De capture/lab/summary/kagent-turns-x86.json.
```

**Medimos** 98 turnos en el mismo segundo guest de servidor x86 (16 vCPU, 31 GB), con un modelo mock. El resume tomó 0.380 s en la mediana, de 0.216 a 0.542 s. El suspend tomó 0.142 s en la mediana sobre 99 suspends, de 0.120 a 0.398 s. Un turno completo tomó 0.726 s en el cluster y 1.224 s en el cliente, sobre 20 turnos separados 4 s.

No existe un turno caliente. Veinte turnos sin pausa tomaron 0.738 s en la mediana, contra 0.726 s de los turnos separados. El uptime dentro del sandbox leyó 0.6 a 0.9 s en cada turno. Así que pagas unos 0.52 s de resume y suspend en cada turno, y un modelo real agrega su propio tiempo a eso. La siguiente subsección mide ambos.

Un resume solo de archivos es tan rápido solo porque el harness de kagent arranca rápido. Cada resume así es un nuevo arranque de la imagen. Ejecutamos un agente Python con la misma fidelidad en el mismo guest, en el cluster de los demos de la Parte 9. Necesitó 4.5 a 5.1 s por cada turno después de un suspend. [La fidelidad del snapshot](#s-snapshot-fidelity-and-where-a-snapshot-lives) compara los casos.

Uno de los 98 turnos, el turno 3 de la primera Session, tomó 6.56 s, con un hueco de 5.5 s antes del resume. No encontramos la causa.

## Un turno con un modelo real

El modelo mock responde al instante, así que esconde la mayor parte de un turno real. Ejecutamos el mismo cluster de nuevo con un modelo real. Era `qwen2.5`, un modelo abierto, en dos tamaños. El servidor del modelo era Ollama 0.40.16 en un contenedor en el guest, con 12 CPUs, una petición a la vez, y sin GPU.

| Modelo | Tamaño | Tokens por segundo, 5 peticiones | Llamada de herramienta correcta, 10 peticiones |
|---|---|---|---|
| `qwen2.5:3b` | 1.9 GB | mediana 7.1, de 6.9 a 7.3 | 10 de 10 |
| `qwen2.5:1.5b` | 986 MB | mediana 13.9, de 13.1 a 14.3 | 9 de 10 |

Este es un modelo pequeño en hardware lento, y lo elegimos porque ambas tarjetas gráficas del servidor estaban en uso por otro equipo. Un modelo en una GPU o un modelo hospedado da otros tiempos de modelo. Lee los segundos del modelo abajo como el tiempo de nuestra máquina. Los segundos de Substrate no dependen del modelo.

Cada turno le pedía al agente ejecutar un comando con su herramienta `bash` y reportar un número. Así que un turno son dos peticiones de modelo: una que devuelve la llamada de herramienta, y una que lee el resultado.

```figure
id: fig-7-1d
kind: chart
title: cada turno de kagent con un modelo real pequeño en CPU
claim: El modelo era unas nueve décimas partes de cada turno limpio, y un turno de 50 no terminó.
caption: Cada barra es un turno, en el orden del run. La parte ciruela es el tiempo de las peticiones de modelo del turno. La parte ámbar es el resto, que lleva el resume y el suspend. Una barra rosa es un turno que no terminó, o un turno que esperó detrás de él. Ambas están recortadas arriba de la gráfica. De capture/lab/summary/kagent-model-x86.json.
```

**Medimos** 50 turnos en el mismo segundo guest de servidor x86 (16 vCPU, 31 GB). Cada modelo ejecutó 20 turnos en una Session y el primer turno de 5 Sessions nuevas.

| Serie | Turnos | Completados | Turno en el cliente | Peticiones de modelo | Resume | Suspend | Parte del modelo |
|---|---|---|---|---|---|---|---|
| 3b, una Session | 20 | 20 | mediana 17.1 s, de 11.8 a 19.2 | 15.9 s | 0.46 s | 0.24 s | 0.93 |
| 3b, primer turno de una Session nueva | 5 | 5 | mediana 14.4 s, de 13.4 a 16.4 | 13.0 s | 0.45 s | 0.17 s | 0.92 |
| 1.5b, una Session | 20 | 20 | mediana 11.0 s, de 10.0 a 19.7 | 9.8 s | 0.47 s | 0.23 s | 0.89 |
| 1.5b, primer turno de una Session nueva | 5 | 4 | 12.2, 13.2, y 13.4 s para los tres turnos limpios | 7.2 a 12.3 s | 0.46 s | 0.16 s | ver abajo |

Cada uno de los 49 turnos completados tuvo de nuevo la forma resume, run, suspend. El resume y el suspend tomaron unos 0.7 s en total, como con el modelo mock. El turno creció de 1.2 s en el cliente a 11 a 17 s, y el modelo fue la diferencia. Las columnas de resume y suspend son del log de `ate-api-server`. Para el último turno de cada serie larga, el log guardado no tenía registro de resume, así que esas dos medianas tienen 19 valores.

Tres turnos de la serie 1.5b enviaron tres peticiones de modelo en lugar de dos. Dos turnos más de esa serie tenían unos 5 s que ni el modelo ni Substrate explican. No encontramos la causa.

### Un turno no terminó

En la tercera Session nueva de la serie 1.5b, el modelo no paró. Había producido 2,800 tokens cuando reiniciamos el servidor del modelo, 7 minutos y 40 s después de que comenzó la petición. El CLI de kagent se rindió después de 300.13 s con `context deadline exceeded` y código de salida 1.

Nada terminó el turno antes que el cliente. El actor Session estuvo en `ACTOR_STATE_RUNNING` 193 s dentro del turno, y sostuvo su CPU del worker todo ese tiempo. El siguiente turno esperó detrás de la misma petición de modelo, porque el servidor tomaba una petición a la vez. Ese turno completó después de 189.8 s.

Este es un evento con un modelo pequeño, y un modelo más grande tiene menos probabilidad de descontrolarse. El costo del evento no depende del modelo. Un actor que espera por un modelo está en `RUNNING`, y kagent lo suspende solo cuando el turno completa. Nada limita un turno por defecto. Dos ajustes del ModelConfig sí lo hacen, y probamos ambos en una ejecución posterior.

### Dos ajustes que limitan un turno

El ModelConfig de kagent v1.0.0 tiene tres campos para esto bajo `spec.openAI`: `maxTokens`, `maxCompletionTokens`, y `timeout` {{kagent}}. El `timeout` está en segundos, y es el timeout del cliente HTTP que llama al modelo. Los dos campos de tokens se excluyen entre sí. El Agent, el AgentTemplate, y el Harness no tienen campo para los segundos de un turno ni para el número de llamadas de modelo. El CLI de kagent tiene `--timeout`, con un valor por defecto de 5 minutos.

```listing
title: dos objetos ModelConfig, uno con cada límite
source: capture/lab/W-ax-kagent-2/10-kagent-bound/01-bounded.yaml
lang: yaml
note: Los objetos AgentTemplate y Agent que usan cada ModelConfig están recortados.
---
apiVersion: api.kagent.dev/v1alpha3
kind: ModelConfig
metadata: {name: w-tok, namespace: kagent}
spec:
  provider: OpenAI
  model: qwen2.5:1.5b
  apiKeySecret: kagent-openai
  apiKeySecretKey: OPENAI_API_KEY
  stream: true
  openAI:
    baseUrl: http://ollama.kagent.svc.cluster.local:11434/v1
    maxTokens: 128
…
apiVersion: api.kagent.dev/v1alpha3
kind: ModelConfig
metadata: {name: w-time, namespace: kagent}
spec:
  provider: OpenAI
  model: qwen2.5:1.5b
  apiKeySecret: kagent-openai
  apiKeySecretKey: OPENAI_API_KEY
  stream: true
  openAI:
    baseUrl: http://ollama.kagent.svc.cluster.local:11434/v1
    timeout: 20
```

Primero intentamos hacer volver al modelo descontrolado, y no volvió. Los primeros turnos de 10 Sessions nuevas en el agente 1.5b sin límite todos completaron, en 5.9 a 11.5 s. Así que forzamos una respuesta larga con un prompt que pide los números 1 a 3000, uno en cada línea. Enviado directo al servidor del modelo, ese prompt aún producía texto cuando nuestra petición terminó a los 75 s. Un prompt anterior pedía una palabra 5000 veces, y el modelo paró solo en 7 de 7 turnos.

**Medimos** cada fila abajo en el mismo segundo guest de servidor x86 (16 vCPU, 31 GB), después de un reinicio del guest. Cada turno era el primer turno de una Session nueva con el prompt de conteo y el modelo 1.5b.

| Ajuste | Turnos | Resultado | Turno en el cliente | El actor y el modelo después |
|---|---|---|---|---|
| `maxTokens: 128` | 3 | `TASK_STATE_COMPLETED`, con 128 tokens de salida y una respuesta que termina en 46 | 15.6, 19.0, y 19.4 s | `ACTOR_STATE_SUSPENDED` al final de cada turno |
| `timeout: 20` | 3 | `TASK_STATE_FAILED`, y el CLI terminó con código de salida 1 | 20.8, 20.9, y 21.2 s | `ACTOR_STATE_SUSPENDED` 5 s después, con el servidor del modelo a 0% de CPU |
| sin límite, y `--timeout 60s` en el CLI | 1 | el CLI terminó a los 60.12 s con `context deadline exceeded` | no terminó | `ACTOR_STATE_RUNNING` en las 8 muestras sobre 240 s, con el servidor del modelo a unos 1,200% de CPU |

Con `timeout: 20`, la tarea falló con este texto: `llm error response (code STREAM_ERROR): "context deadline exceeded (Client.Timeout or context cancellation while reading body)"`. El servidor del modelo registró cada una de esas tres peticiones a los 19.9 s. La Session seguía siendo usable. El siguiente turno en una de esas Sessions completó en 17.1 s, en un intento.

Ningún límite rompió un turno de herramienta normal. Con `maxTokens: 128`, 5 de 5 turnos de herramienta completaron, en 5.5 a 8.0 s. Con `timeout: 20`, 5 de 5 completaron, en 5.8 a 12.1 s. En nuestro servidor de modelo lento, un turno de herramienta de 12.1 s está cerca de un límite de 20 s. Elige los segundos desde la velocidad de tu modelo.

La fila sin límite muestra lo que un timeout del cliente no hace. Después de que el CLI se rindió, la petición de modelo siguió corriendo 10 minutos y 10 s. Hasta que reiniciamos el servidor del modelo. Un turno en una Session nueva esperó detrás de él y llegó al valor por defecto del CLI a los 300.13 s.

Un segundo turno en la primera Session devolvió `resource conflict` después de 0.13 s. El timeout del cliente detiene al cliente. No detiene la llamada de modelo, y no suspende al actor.

No vimos un descontrol ocurrir por sí solo mientras un límite estuviera fijado. Ese caso y `maxCompletionTokens` están planeados para la próxima edición.

**Nuestra posición:** fija `timeout` en cada ModelConfig, porque también termina una llamada de modelo que se estanca. Agrega `maxTokens` cuando una respuesta cortada es mejor para tus usuarios que un turno fallido. No cuentes el timeout del cliente como un límite. Luego cuenta cuántas Sessions pueden esperar por el modelo a la vez, porque cada una sostiene 1 CPU de un worker. La subsección de turnos paralelos abajo tiene esa aritmética.

## Qué guarda el snapshot

kagent le pide a Substrate la fidelidad files-only, `SNAPSHOT_FIDELITY_VOLUMES`, y suspende en el modo síncrono {{kagent}}. El snapshot está en el object store antes de que termine el turno. Guarda el directorio `/data` y nada más.

En el turno 1 nuestro agente escribió un archivo bajo `/data`, escribió un archivo bajo `/tmp`, e inició un proceso en segundo plano. El turno 2 buscó los tres.

```listing
title: qué encontró el turno 2 después de un suspend y un resume
source: capture/lab/K-kagent/session1/turn2.out
lang: text
note: El resto de la salida, el environment y los mounts, está recortado.
---
note=hello-from-turn1
scratch=cat: can't open '/tmp/scratch.txt': No such file or directory
bg=
uptime=0.74
PID   ELAPSED COMMAND
    1  0:01   /app
…
```

El archivo bajo `/data` sobrevivió. El archivo bajo `/tmp` y el proceso en segundo plano no, y PID 1 era un proceso nuevo. Escribe en `/data` todo lo que el siguiente turno necesite. [La fidelidad del snapshot](#s-snapshot-fidelity-and-where-a-snapshot-lives) compara este modo con un snapshot de memoria.

## Las tres reglas de egress que escribe kagent

kagent escribe una política de egress para cada actor a través de la API de Substrate. Nuestro cluster no tenía ningún objeto `EgressPolicy` de Kubernetes.

```listing
title: la política de egress de un actor Session
source: capture/lab/K-kagent/session1/egress-policy-actor.yaml
lang: yaml
note: La advertencia del CLI y los metadata arriba de las reglas están recortados.
---
…
rules:
- http:
    effects:
      replaceHeaders:
      - actorJwt:
          audiences:
          - kagent-runtime
          expirationSeconds: "300"
        header: authorization
        prefix: 'Bearer '
    hostnames:
    - kagent-controller.kagent.svc.cluster.local
    ports:
      numbers:
      - 8083
- http:
    effects:
      replaceHeaders:
      - credentialUri: ate-secret://k8s.io/default/kagent/kagent-openai/OPENAI_API_KEY
        header: authorization
        prefix: 'Bearer '
    hostnames:
    - mock-llm.kagent.svc.cluster.local
    ports:
      numbers:
      - 8080
- https:
    hostnames:
    - api.openai.com
    ports:
      numbers:
      - 443
```

1. El controller de kagent en el puerto 8083. El gateway reemplaza el header `authorization` con un [Actor JWT](#s-actor-jwts) para la audiencia `kagent-runtime`.
2. El host del modelo del ModelConfig. El gateway reemplaza el header `authorization` con el valor de un Kubernetes Secret. [Inyección de credenciales](#s-credential-injection) explica el mecanismo.
3. `api.openai.com` en el puerto 443. kagent agrega esta regla para cada ModelConfig de OpenAI, también cuando el modelo está en otro host {{kagent}}.

El actor nunca tuvo la key. Su environment tenía `OPENAI_API_KEY=kagent-credential-injected`, y el modelo mock recibió el valor real en las 10 llamadas.

Una key rotada es más lenta aquí que en Envoy. El gateway, agentgateway v1.7.0, guarda cada credencial obtenida por 300 segundos. Así que un nuevo valor del Secret puede tardar hasta 5 minutos en llegar a las llamadas de modelo {{agentgateway}}. Medimos ese retraso en el dataplane agentgateway de Substrate upstream, y no en el cluster de kagent. Tres cambios de un Secret llegaron al upstream después de 280.5, 200.9, y 100.6 s, y ninguna petición falló. [Inyección de credenciales](#s-credential-injection) tiene esa ejecución.

Todo lo demás fue denegado. Una petición a `example.com` falló en DNS. Una petición a la dirección IP `1.1.1.1` devolvió 403. El nombre corto `mock-llm.kagent` también devolvió 403, y solo el nombre completo `mock-llm.kagent.svc.cluster.local` devolvió 200. Dale a kagent nombres DNS completos para hosts de modelo y herramienta.

## Turnos paralelos en un worker

El pod worker de la instalación no tiene límites de recursos, así que reporta todo el nodo: 16,000 millicores. Cada actor reserva 1 CPU. El worker ejecutaba por tanto a lo más 16 actores a la vez.

**Medimos** esto en el mismo guest de servidor x86 con un worker. Ocho turnos que iniciaron juntos todos completaron, en 2.47 a 3.57 s. Veinticuatro turnos que iniciaron juntos todos completaron, en 4.25 a 7.85 s. El worker mostró 16 actores en ejecución, y los otros 8 turnos esperaron. [Dimensionar un pool](#s-sizing-a-pool) da la aritmética.

```figure
id: fig-7-1c
kind: chart
title: 8 y 24 turnos de kagent a la vez en un worker
claim: Dieciséis de 24 turnos paralelos terminaron dentro de 5.45 s, y los otros ocho esperaron una CPU libre y terminaron hasta 2.4 s después.
caption: Cada punto es un turno, ordenado por su tiempo en el cliente. La banda violeta lleva los turnos que esperaron mientras el worker ejecutaba 16 actores. La línea punteada es un turno solo. De capture/lab/summary/kagent-turns-x86.json y capture/lab/K-kagent/parallel/workers-during.txt.
```

## La colisión de port-forward del CLI

El CLI de kagent abre su propio port-forward al puerto 8083 por cada llamada. Cinco de ocho llamadas de CLI que iniciamos juntos fallaron.

```listing
title: una llamada de CLI de kagent que perdió el puerto
source: capture/lab/K-kagent/latency/D-par-2.err
lang: text
note: El segundo error de listener y dos líneas más están recortados.
---
Error: connect to kagent gateway: kubectl port-forward exited before the server became ready (kubectl: Unable to listen on port 8083: … bind: address already in use …
```

Inicia tú un `kubectl port-forward` al controller, y apunta cada llamada de CLI a él. Con un port-forward permanente, un create de Session tomó 0.17 s en la mediana en lugar de 0.39 s.

```takeaways
- Instala kagent en un cluster nuevo, porque instala su propia distribución de Substrate.
- Escribe tú el Harness en v1.0.0.
- Escribe bajo /data cada archivo que el siguiente turno necesite.
- Agrega unos 0.5 s de resume y suspend al tiempo de modelo de cada turno.
- Fija timeout y maxTokens en el ModelConfig, porque nada limita un turno por defecto.
- Usa nombres DNS completos para hosts de modelo y herramienta.
- Mantén un port-forward permanente para llamadas de CLI paralelas.
```

Sources: capture/lab/summary/demos-x86.json, capture/lab/K-kagent/install/steps.tsv, capture/lab/K-kagent/install/commands.log, capture/lab/K-kagent/install/40-kagent-install.log, capture/lab/K-kagent/inventory/images.tsv, capture/lab/K-kagent/inventory/helm-list.yaml, capture/lab/K-kagent/inventory/workerpools.yaml, capture/lab/K-kagent/agent/lab-agent.yaml, capture/lab/K-kagent/agent/objects.txt, capture/lab/K-kagent/agent/agent-conditions.trace, capture/lab/K-kagent/logs/actor-state-changes.tsv, capture/lab/summary/kagent-turns-x86.json, capture/lab/summary/install-steps.json, capture/lab/K-kagent/latency/timings.tsv, capture/lab/K-kagent/latency/server-times.tsv, capture/lab/K-kagent/latency/D-par-2.err, capture/lab/K-kagent/session1/turn2.out, capture/lab/K-kagent/session1/timings.tsv, capture/lab/K-kagent/session1/egress-policy-actor.yaml, capture/lab/K-kagent/session1/k8s-egresspolicies.yaml, capture/lab/K-kagent/session1/turn5-egress.out, capture/lab/K-kagent/session1/mock.log, capture/lab/K-kagent/parallel/timings.tsv, capture/lab/K-kagent/parallel/workers-during.txt; capture/lab/summary/kagent-model-x86.json; capture/lab/S-ax-model/10-model/10-bench.tsv, 06-list.txt, 02-image.txt, 12-ollama-ps.txt; capture/lab/S-ax-model/20-kagent/01-real-model.yaml, 04-ready.txt; capture/lab/S-ax-model/20-kagent/loop/per-turn.tsv, summary.txt, timings.tsv, events.log, prompt.txt, ollama.excerpt.log, ate-api.log, C-1p5b-first-3.err, stuck-turn-01-time.txt, stuck-turn-02-actor.yaml, stuck-turn-05-ollama-runaway.log, stuck-turn-06-restart-note.txt; capture/lab/S-ax-model/_scripts/s01-model.sh, s11-kagent-loop.sh, s12-kagent-analyze.py; capture/lab/summary/kagent-bound-x86.json; capture/lab/W-ax-kagent-2/10-kagent-bound/01-bounded.yaml, 00-explain-maxTokens.txt, 00-explain-maxCompletionTokens.txt, 00-explain-timeout.txt, 00-explain-agent-spec.txt, 00-explain-agenttemplate-spec.txt, events.log; capture/lab/W-ax-kagent-2/11-long-prompt/results.tsv; capture/lab/W-ax-kagent-2/12-kagent-bound-long/events.log, timings.tsv, ollama-gin.log, T-tok-count-1.json, U-time-count-1.json, U-time-count-1.after.log, F-free-count-1.after.log, prompt-count.txt; capture/lab/W-ax-kagent-2/_scripts/w10-kagent-bound.sh, w12-kagent-bound2.sh; kagent v1.0.0 source: go/api/v1alpha3 (Harness, AgentTemplate, Agent, and modelconfig_types.go for maxTokens, maxCompletionTokens, and timeout), go/core/internal/substrate (client.go, actor_template.go), go/core/internal/controller/translator, go/core/pkg/install/charts.go, go/core/pkg/install/plan.go (the Substrate values), go/core/pkg/config/defaults.go (the chart registry), go/go.mod; kagent docs/architecture/runtime-and-lifecycle.md at v1.0.0; agentgateway v1.7.0 crates/agentgateway/src/http/substrate/egress.rs (the credential cache).