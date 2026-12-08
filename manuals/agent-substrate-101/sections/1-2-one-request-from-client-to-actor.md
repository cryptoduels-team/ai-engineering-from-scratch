# Una petición, del cliente al actor y de vuelta

> Una petición a un actor suspendido pasa por el proxy, `atenet-router`, `ate-api-server`, y Postgres antes de que un worker restaure el actor, y una petición a un actor en ejecución igualmente consulta a los cuatro.

Envías `curl -X POST http://localhost:8000/` y vuelve un conteo. Seis programas atendieron esa petición, y uno de ellos escribió en una base de datos antes de que el actor corriera. Cuando una petición falla después, el texto de error nombra a uno de esos programas, así que necesitas conocer el orden.

Al terminar esta sección puedes nombrar cada salto de una petición y decir qué saltos omite un actor en ejecución. También puedes decir qué partes del cluster deben estar arriba para que una petición pase.

## La grabación

Creamos `my-counter-1` en el atespace `ate-demo-counter` e iniciamos `kubectl ate proxy`. Luego enviamos cinco peticiones, una tras otra. Este es el inicio de la grabación. Las columnas son el tiempo, el evento, el estado HTTP, los segundos en el cliente, y el cuerpo.

```listing
title: cinco peticiones a un actor nuevo
source: capture/lab/B-lifecycle/10-trace.tsv
lang: text
note: Las primeras ocho líneas de la traza. El estado del actor se leyó antes de la primera petición y después de la quinta.
---
ts	event	detail
2026-11-12T10:14:21.286Z	state	ACTOR_STATE_SUSPENDED	-
2026-11-12T10:14:21.837Z	call-1	200	0.358379	preserved memory count: 1 | preserved file counter: 1 | preserved rootfs counter: 1
2026-11-12T10:14:21.944Z	call-2	200	0.090770	preserved memory count: 2 | preserved file counter: 2 | preserved rootfs counter: 2
2026-11-12T10:14:22.030Z	call-3	200	0.066903	preserved memory count: 3 | preserved file counter: 3 | preserved rootfs counter: 3
2026-11-12T10:14:22.109Z	call-4	200	0.061842	preserved memory count: 4 | preserved file counter: 4 | preserved rootfs counter: 4
2026-11-12T10:14:22.196Z	call-5	200	0.068053	preserved memory count: 5 | preserved file counter: 5 | preserved rootfs counter: 5
2026-11-12T10:14:22.203Z	state	ACTOR_STATE_RUNNING	-
```

**Medimos** estas peticiones en un guest de servidor x86 con 24 vCPU y 47 GB, a través de `kubectl ate proxy`, en un solo run. La primera petición tomó 0.358 s. Las siguientes cuatro tomaron 0.091 s, 0.067 s, 0.062 s, y 0.068 s.

El actor estaba `ACTOR_STATE_SUSPENDED` antes de la primera petición y `ACTOR_STATE_RUNNING` después de la quinta. Ningún comando lo restauró. Lo hizo la primera petición.

## Salto por salto

[La Figura 1.2](#fig-1-2) dibuja la primera petición. Los números de esta lista coinciden con las filas de la figura.

```figure
id: fig-1-2
kind: sequence
title: la primera petición a my-counter-1
claim: La primera petición a un actor suspendido hace que el router llame a ResumeActor, y ate-api-server restaura el actor antes de que la petición lo alcance.
caption: Lee las filas de arriba abajo. El dibujo sobre cada línea de vida es su parte, con la marca de su proyecto. La fila 2 es la única que pasa por kube-apiserver. Las filas 5 y 6 tienen números ámbar porque una petición a un actor en ejecución las omite. La nota bajo la fila 6 es el tiempo de restauración de un resume posterior del mismo actor. De capture/lab/B-lifecycle/10-trace.tsv, capture/lab/B-lifecycle/12-actor-running.json, y capture/lab/B-lifecycle/27-lifecycle.log.
```

1. `curl` envía la petición a `127.0.0.1:8000`, donde escucha `kubectl ate proxy`.
2. El proxy abre un port-forward a través del Kubernetes API server hasta `atenet-router`. Dentro de ese port-forward abre un túnel CONNECT mTLS al puerto 8444 del router, con un certificado de cliente {{code}}.
3. El router lee el actor destino y llama a `ResumeActor` en `ate-api-server`. Lo hace por cada petición, porque no guarda registro de dónde corre un actor {{code}}. Las peticiones que llegan al mismo tiempo para un actor comparten una llamada.
4. `ate-api-server` lee la fila del actor desde Postgres. El estado es `ACTOR_STATE_SUSPENDED`.
5. `ate-api-server` toma un lease sobre el actor, elige un worker con espacio, y escribe la asignación en Postgres en una sola transacción {{code}}.
6. `ate-api-server` le dice a `atelet` en ese nodo que restaure el snapshot. El worker arranca el sandbox desde él, y el estado del actor pasa a `ACTOR_STATE_RUNNING`.
7. `ate-api-server` devuelve el actor al router, con la dirección IP del pod worker y la identidad del worker.
8. El router abre un túnel al puerto 8443 del pod worker y verifica esa identidad. El worker reenvía la petición al puerto 80 del actor {{code}}.
9. La respuesta vuelve por el mismo camino.

Un actor nuevo nunca ha corrido, así que el snapshot del paso 6 no es suyo. Es el golden snapshot de su template, y [la sección 3.1](#s-actortemplate-and-the-golden-snapshot) lo explica. Después del paso 7 el objeto actor lleva la asignación:

```listing
title: el actor después de la primera petición
source: capture/lab/B-lifecycle/12-actor-running.json
lang: json
note: Recortado del objeto actor. Los metadata, la lista de snapshots, y los atributos de versión del sandbox están recortados.
---
    "state": "ACTOR_STATE_RUNNING",
    "workerAssignment": {
      "nodeName": "kind-control-plane",
…
      "workerEpoch": "1",
      "workerNamespace": "ate-demo-counter",
      "workerPod": "counter-7cc7dcd596-ffxwt",
      "workerPodIps": [
        "10.244.0.23"
      ],
…
      "workerPool": "counter",
      "workerSpiffeId": "spiffe://cluster.local/ns/ate-demo-counter/sa/ateworker"
```

## Adónde van los 0.36 s

La primera petición pagó la restauración. Las cuatro siguientes no. La diferencia es de unos 0.29 s en este guest, para un actor que sostiene casi nada de memoria.

El worker escribe una línea de log cuando comienza una restauración y otra cuando termina. No guardamos ese log para la primera petición. Lo guardamos para un resume posterior del mismo actor:

```listing
title: una restauración en el log de lifecycle
source: capture/lab/B-lifecycle/27-lifecycle.log
lang: text
note: Los campos span y trace de cada línea están recortados.
---
{"time":"2026-11-12T10:30:17.846333794Z","message":"Actor restoring",…
{"time":"2026-11-12T10:30:18.098955499Z","message":"Actor restored",…
```

**Medimos** ese resume en el mismo guest, una vez. Las dos líneas de log están separadas por 0.253 s, y la petición que causó la restauración tomó 0.382 s en el cliente. Así que alrededor de dos tercios de una primera petición es la restauración misma.

Esa proporción crece con el actor. Una restauración lee la memoria que el actor sostenía, y [la sección 3.3](#s-suspendactor-and-resumeactor) muestra 2.16 s para un actor con 1000 MiB.

## Una petición a un actor en ejecución

Una petición a un actor en ejecución igualmente hace los pasos 1 a 4. `ate-api-server` lee la fila, encuentra `ACTOR_STATE_RUNNING`, y devuelve al instante {{code}}. Los pasos 5 y 6 no ocurren. Así que una petición cuesta una llamada a `ate-api-server` y una lectura desde Postgres, también cuando no se restaura nada. Las peticiones que llegan juntas para un actor comparten esa llamada.

La mayor parte de los 0.06 s en nuestra grabación es el proxy, no Substrate.

**Medimos** ambos caminos en el segundo guest x86, con 16 vCPU y 23 GB, en los 30 s previos a una prueba. Un pod que enviaba sus peticiones al router respondió en 0.027 s en la mediana, con 30 peticiones. El mismo actor a través de `kubectl ate proxy` respondió en 0.067 s en la mediana, con 28 peticiones.

Usa el número desde el pod cuando planifiques latencia. El proxy es una herramienta para tu propia máquina, y [la sección 2.3](#s-your-first-actor-and-the-proxy) muestra por qué no debe llevar tráfico real.

## Qué debe estar arriba

Tres cosas se siguen del camino.

- **Postgres y `ate-api-server` están en cada ruta de petición.** Un actor en ejecución que no necesita resume igualmente falla cuando cualquiera de los dos está caído. En nuestro segundo guest, las peticiones a un actor en ejecución fallaron en segundos de cada caída. [La sección 8.2](#s-when-a-dependency-is-down) tiene la línea de tiempo.
- **El Kubernetes API server no está en ninguna ruta de petición.** Solo la fila 2 de la figura pasa por él, y esa fila pertenece al proxy. En la misma prueba, kube-apiserver estuvo caído durante 86 s. En ese tiempo 103 de 103 peticiones desde un pod fueron servidas: 86 a un actor en ejecución y 17 resumes.
- **El object store está en el camino solo cuando un snapshot no está en el nodo.** [La sección 3.4](#s-snapshot-fidelity-and-where-a-snapshot-lives) dice cuándo es eso.

La instalación ejecuta un pod de `atenet-router` y un pod de Postgres. Cada petición a cada actor pasa por ambos. [La sección 8.1](#s-postgres-and-the-object-store) dice qué hacer respecto a Postgres.

## El actor se queda arriba

Después de la quinta petición no enviamos nada durante 900 s. [La Figura 1.2b](#fig-1-2b) muestra las seis peticiones de la grabación, y cada muestra de estado entre las dos últimas.

```figure
id: fig-1-2b
kind: chart
title: seis peticiones a my-counter-1, y su estado durante 900 segundos inactivos
claim: Solo la primera petición pagó un resume, y la petición después de 900 segundos inactivos fue tan rápida como las demás porque el actor nunca se detuvo.
caption: Cada barra es el tiempo de una petición en el cliente. La barra ámbar incluye el resume desde el golden snapshot, y la línea punteada es la mediana de las peticiones 2 a 5. Cada punto en la parte inferior es una muestra de estado de los 900 segundos sin petición. De capture/lab/B-lifecycle/10-trace.tsv.
```

La sexta petición tomó 0.080 s y devolvió count 6. Un resume habría costado unos 0.36 s. El actor nunca fue suspendido, y sostuvo su worker durante los 15 minutos completos. [La sección 1.1](#s-what-substrate-does-and-what-it-leaves-to-you) nombra esto como el primer trabajo que Substrate te deja.

```takeaways
- Lee un error del router como una respuesta de ate-api-server, porque el router se la pide por cada petición.
- Planifica la latencia desde un pod que llama al router, no desde kubectl ate proxy.
- Mantén Postgres y ate-api-server sanos antes que nada, porque cada petición necesita ambos.
- Espera que la primera petición a un actor suspendido cueste una restauración.
- Suspende un actor tú mismo cuando su trabajo termine.
```

Sources: capture/lab/B-lifecycle/10-trace.tsv, capture/lab/B-lifecycle/12-actor-running.json, capture/lab/B-lifecycle/27-lifecycle.log, capture/lab/B-lifecycle/20-trace-ops.tsv, capture/lab/B-lifecycle/01-proxy.log, capture/lab/summary/dependency-loss-x86.json, capture/lab/E-dependency-loss/20-analysis.txt, capture/lab/E-dependency-loss/12-probe-proxy.tsv, capture/lab/E-dependency-loss/12-probe-incluster.tsv, capture/lab/summary/resume-x86.json; cmd/atenet/internal/router/ingress, cmd/ateapi workflow_resume.go, internal/ateclient/router.go, cmd/kubectl-ate/internal/cmd/proxy.go, and docs/concepts/architecture.md at v1.0.0.