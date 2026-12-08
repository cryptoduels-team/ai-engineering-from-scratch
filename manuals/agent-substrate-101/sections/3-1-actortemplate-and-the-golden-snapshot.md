# ActorTemplate y el golden snapshot

> Substrate hace snapshot de cada ActorTemplate una vez, y un actor creado después de eso arranca suspendido desde el snapshot, así que su primera llamada paga una restauración.

La imagen de tu agente tarda varios segundos en importar sus librerías y cargar sus herramientas. Con un Deployment, cada pod nuevo paga esos segundos de nuevo. Substrate mueve ese costo al template. Inicia la imagen una vez, toma un snapshot, y crea cada actor nuevo desde ese snapshot. El costo no desaparece: la primera petición a un actor nuevo restaura el snapshot, y la restauración crece con la memoria que hay en él.

Al terminar esta sección puedes escribir un ActorTemplate, comprobar que su golden snapshot existe, y predecir el tiempo de la primera llamada de un actor nuevo.

## El template que usamos

**ActorTemplate:** la descripción de un actor: sus contenedores, sus límites de recursos, sus volúmenes, los pools de workers en los que puede correr, y sus ajustes de snapshot. Un template pertenece a un atespace, y `ate-api-server` lo guarda en Postgres. No es un objeto de Kubernetes, así que `kubectl get` no lo lista.

Este es uno de los cinco templates de nuestras pruebas de resume. El actor es un servidor Go pequeño que sostiene 200 MiB de bytes aleatorios y cuenta sus peticiones.

```listing
title: un ActorTemplate que sostiene 200 MiB
source: capture/lab/C-resume-vs-size/tmpl-200.yaml
lang: yaml
note: El archivo completo. Lo creamos con kubectl ate create actor-template -f.
---
metadata:
  atespace: lab-c
  name: ballast-200
workerSelector:
  matchLabels:
    workload: ballast
containers:
- name: ballast
  image: localhost:5001/ballast@sha256:93dba82ad560e7fc4ccb2a33a63d64713b519a7895ba3fd98130ce789eab7fd3
  command:
  - /ballast
  - --mb=200
  wakeupProbe:
    httpGet:
      path: /readyz
      port: 80
resources:
  limits:
    cpuMillicores: 1000
    memoryBytes: 478150656
snapshotConfig:
  preferredFidelity: SNAPSHOT_FIDELITY_MEMORY
```

Cinco campos deciden cómo se comporta el actor.

- `image` debe nombrar un digest, y un tag solo se rechaza {{code}}. El nuestro es una imagen `scratch` de un `docker build` normal, sin ningún cambio para Substrate.
- `resources.limits` necesita ambos valores {{code}}. El scheduler los reserva contra la capacidad de un worker, lo que [la sección 4.1](#s-workerpool) explica.
- `workerSelector` coincide con las etiquetas de un objeto WorkerPool. [La sección 3.6](#s-atespaces) muestra por qué el namespace del pool no cuenta.
- `wakeupProbe` es una comprobación de readiness que corre en cada resume. El actor pasa a `ACTOR_STATE_RUNNING` solo después de que la probe pasa {{docs}}.
- `preferredFidelity` dice cuánto estado conserva un snapshot. [La sección 3.4](#s-snapshot-fidelity-and-where-a-snapshot-lives) compara los tres niveles.

Un template es inmutable, y la API no tiene ninguna llamada que lo actualice {{code}}. Para código nuevo creas un template nuevo, y luego mueves cada actor suspendido con `kubectl ate update actor --template` {{docs}}.

Ejecutamos ese movimiento con dos templates que difieren en la imagen. En un actor en ejecución la actualización se rechaza.

```listing
title: un cambio de template en un actor en ejecución
source: capture/lab/V-validation/06-template-move/10-move.tsv
lang: text
note: Una línea de la traza. El tiempo y el nombre del evento al inicio de la línea están recortados.
---
…Error: failed to update actor: rpc error: code = FailedPrecondition desc = actor must be ACTOR_STATE_SUSPENDED to change its actor template (got: ACTOR_STATE_RUNNING) 
```

En el actor suspendido la actualización fue aceptada, y la siguiente llamada ejecutó la imagen nueva. El conteo en memoria volvió a empezar en 1, y también el conteo en el sistema de archivos raíz. El conteo en el volumen `durableDir` continuó en 4. Así que este movimiento conservó el volumen `durableDir` y descartó el viejo snapshot de memoria. Un movimiento con un volumen externo es un run para la próxima edición. Suspende primero, y espera un arranque en frío de la imagen nueva en la siguiente llamada.

## El golden snapshot se construye una vez

**Golden snapshot:** el snapshot de un actor temporal que Substrate inicia desde un template nuevo. Substrate lo guarda bajo un tag, el golden tag, y cada actor nuevo de ese template arranca desde ese tag.

`ate-api-server` construye el golden snapshot en cuatro pasos {{docs}}.

1. Crea un actor golden temporal en el atespace del template, y restaura ese actor.
2. Espera hasta que el actor esté listo. Si un contenedor no tiene `wakeupProbe`, espera 20 segundos más {{code}}.
3. Suspende el actor con la `preferredFidelity` del template, y copia el snapshot a un tag publicado.
4. Elimina el actor golden, y escribe el tag en el status del template.

El log de `ate-api-server` en nuestro cluster de kagent muestra los cuatro pasos para un template.

```listing
title: el actor golden de un template, de create a delete
source: capture/lab/K-kagent/logs/actor-state-changes.tsv
lang: text
note: Las primeras siete líneas del archivo. Las columnas son el tiempo, el uid del actor, la operación, y el estado nuevo.
---
2026-11-12T10:16:44.165402326Z	dd7b8625-0d96-4d7d-89da-4ec9cc3b914a	create	suspended
2026-11-12T10:16:44.178659651Z	dd7b8625-0d96-4d7d-89da-4ec9cc3b914a	resume	resuming
2026-11-12T10:16:54.017864285Z	dd7b8625-0d96-4d7d-89da-4ec9cc3b914a	resume	running
2026-11-12T10:16:54.03004179Z	dd7b8625-0d96-4d7d-89da-4ec9cc3b914a	suspend	suspending
2026-11-12T10:16:54.180722259Z	dd7b8625-0d96-4d7d-89da-4ec9cc3b914a	suspend	suspended
2026-11-12T10:16:54.238242923Z	dd7b8625-0d96-4d7d-89da-4ec9cc3b914a	delete	deleting
2026-11-12T10:16:54.328177186Z	dd7b8625-0d96-4d7d-89da-4ec9cc3b914a	delete	deleted
```

Los timestamps muestran un resume de 9.84 segundos, porque el actor golden es el único actor que arranca la imagen desde cero. El suspend tomó 0.15 segundos. Ese template tenía fidelidad files-only, así que el snapshot no sostenía memoria.

La compilación paga el arranque completo de tu aplicación, una vez.

**Medimos** un template para un servidor Python en el guest de servidor x86 (24 vCPU, 47 GB, KVM anidado), con n=1. El servidor construye un dict de un millón de valores al iniciar. El golden tag estuvo listo 39.3 segundos después de `create actor-template`. El proceso tenía 32.9 segundos de edad en su primera petición, así que la mayor parte de ese tiempo fue el arranque de la aplicación bajo gVisor. Un actor nuevo de ese template luego respondió su primera llamada en una mediana de 0.63 segundos, con cinco actores nuevos. [La sección 3.3](#s-suspendactor-and-resumeactor) muestra el servidor.

El golden tag no existe en el momento en que existe el template. En nuestras pruebas de resume listamos los cinco templates 21 segundos después de crearlos.

```listing
title: cinco templates, 21 segundos después de create
source: capture/lab/C-resume-vs-size/02-templates.txt
lang: text
note: El archivo completo. El template de 1,000 MiB aún no tiene golden tag.
---
ATESPACE   NAME           GOLDEN TAG                             ERROR   AGE
lab-c      ballast-0      e32029d7-3d9b-4212-8953-e88d7cede5b4           21s
lab-c      ballast-1000                                                  20s
lab-c      ballast-200    b9f97b82-b187-419d-8789-6c8c7b8a6c8c           20s
lab-c      ballast-50     0382e2fc-99db-461a-8845-a90d93484443           21s
lab-c      ballast-500    2fa7aaf9-1fe8-4076-9350-af27ba338a6b           20s
```

Los cinco tenían un tag cuando miramos de nuevo a los 118 segundos. Espera la columna `GOLDEN TAG` antes de crear actores. Un actor que crees antes no registra ningún snapshot. Arranca desde la imagen en su primera llamada, y conserva ese arranque en frío hasta su propio primer suspend {{docs}}.

Ejecutamos esa carrera. Creamos un actor directamente después de su template, y `create actor` tuvo éxito.

```listing
title: un actor creado antes de que exista el golden snapshot
source: capture/lab/V-validation/05-golden-race/10-race.tsv
lang: text
note: Cuatro líneas de la traza. El actor rc1 es temprano, y el actor rc2 fue creado después del golden tag. Las líneas entre ellos están recortadas.
---
2026-11-12T12:49:47.365Z	rc1-state	ACTOR_STATE_SUSPENDED	-	
2026-11-12T12:49:48.542Z	rc1-first-call	200	0.983729	tag=v3 count=1 mb=200 fill=random sum=26936 rootfs=-1 data=-1 pid=1 process_age_s=0.8 child[none]
…
2026-11-12T12:50:00.900Z	golden-ready	waited 11.137 s more
2026-11-12T12:50:01.888Z	rc2-state-new	ACTOR_STATE_SUSPENDED	-	SNAPSHOT_OWNER_TAG:SNAPSHOT_FIDELITY_MEMORY:SNAPSHOT_STORAGE_STATE_COMPLETED:gen1
```

**Medimos** esto una vez en el guest de servidor x86 (24 vCPU, 47 GB, KVM anidado), con un actor de 200 MiB. El actor temprano estaba `ACTOR_STATE_SUSPENDED` con una lista de snapshots vacía. Su primera llamada fue un arranque en frío y tomó 0.98 segundos. El golden tag estuvo listo 11 segundos después, y la primera llamada de un actor creado después de eso tomó 0.93 segundos. Cinco actores temprano más de otro template aún no tenían snapshot 25 segundos después.

Así que un actor temprano nunca adopta el golden snapshot. Recibe su propio snapshot en su primer suspend. Nuestro actor arranca en menos de un segundo, así que las dos primeras llamadas cuestan lo mismo. Con una aplicación que necesita 30 segundos para arrancar, el actor temprano paga 30 segundos en su primera llamada.

Puedes apagar el golden snapshot con `snapshotConfig.goldenSnapshotConfig.mode: GOLDEN_SNAPSHOT_MODE_DISABLED` {{code}}. Cada actor nuevo entonces arranca desde la imagen.

## Un actor nuevo arranca suspendido

`kubectl ate create actor` escribe una fila en Postgres y no toca ningún worker, así que su tiempo no depende del template. El actor nuevo queda suspendido. Ya tiene un snapshot cuando el template tenía su golden tag en ese momento.

```listing
title: el actor my-counter-1 directamente después de create
source: capture/lab/B-lifecycle/00-actor-before.json
lang: json
note: El bloque sandboxRuntime y el final del archivo están recortados.
---
{
  "actorTemplate": {
    "atespace": "ate-demo-counter",
    "name": "counter"
  },
  "metadata": {
    "atespace": "ate-demo-counter",
    "createTime": "2026-11-12T10:13:40.987568669Z",
    "name": "my-counter-1",
    "uid": "6f80f612-7547-4f5b-b3ab-831595621806",
    "updateTime": "2026-11-12T10:13:40.987568669Z",
    "version": "1"
  },
  "status": {
    "lastAssignedGeneration": 1,
    "snapshots": [
      {
        "actorTemplateUid": "71a3a39c-5f37-4d6e-937f-9c314fea7668",
        "durableSnapshot": {
          "object": {
            "snapshotUri": "gs://ate-snapshots/atespaces/ate-demo-counter/tags/ad19ee28-1519-432a-bcc5-40cf99cce3ca"
          },
          "state": "SNAPSHOT_STORAGE_STATE_COMPLETED"
        },
        "fidelity": "SNAPSHOT_FIDELITY_MEMORY",
        "generation": 1,
        "owner": "SNAPSHOT_OWNER_TAG",
        …
    "state": "ACTOR_STATE_SUSPENDED"
  }
}
```

Lee tres campos. `state` es `ACTOR_STATE_SUSPENDED`, así que aún no existe ningún sandbox. `owner` es `SNAPSHOT_OWNER_TAG`, así que el actor toma prestado el snapshot del golden tag y no posee ninguno. La URI tiene un segmento `tags`, y no lleva el uid del actor. El actor escribe su propio snapshot en su primer suspend.

```figure
id: fig-3-1
kind: flow
title: de ActorTemplate a la primera llamada
claim: Substrate construye un golden snapshot para cada template, y un actor creado después de eso arranca suspendido desde él.
caption: Lee la fila de arriba una vez por template y la fila de abajo una vez por actor. Los números coinciden con la clave. Los nombres y los segundos son de nuestras pruebas de resume en el guest de servidor x86. De capture/lab/C-resume-vs-size/10-local.tsv y capture/lab/C-resume-vs-size/02-templates.txt.
```

## La primera llamada paga la restauración

La primera petición a un actor nuevo restaura el golden snapshot. Para un actor pequeño no lo notas. Para uno grande, es la petición más lenta que el actor servirá jamás.

| Memoria en el template | Primera llamada de un actor nuevo, mediana | La más rápida y la más lenta de 5 | Resume posterior del mismo actor, mediana |
|---|---|---|---|
| 0 MiB | 0.23 s | 0.22 a 0.24 s | 0.22 s |
| 50 MiB | 0.25 s | 0.24 a 0.40 s | 0.24 s |
| 200 MiB | 0.62 s | 0.56 a 0.86 s | 0.47 s |
| 500 MiB | 5.76 s | 1.86 a 6.76 s | 1.07 s |
| 1,000 MiB | 6.60 s | 3.46 a 12.75 s | 2.16 s |

**Medimos** estos tiempos en el guest de servidor x86 (24 vCPU, 47 GB, KVM anidado), con gVisor y cinco actores nuevos para cada tamaño. Cada tiempo es una petición a través de `kubectl ate proxy`, medida en el cliente. Una petición a un actor que ya corre tomó 0.06 segundos en el mismo camino. El resume posterior es la mediana de 10 resumes desde el snapshot en el nodo. `kubectl ate create actor` devolvió en 0.20 a 0.26 segundos para los 25 actores.

```figure
id: fig-3-1b
kind: chart
title: la primera llamada de un actor nuevo contra su memoria
claim: A 1,000 MiB la primera llamada de un actor nuevo tomó 3.5 a 12.7 segundos, y un resume posterior tomó 2.2 segundos.
caption: Cada punto turquesa es la primera llamada de un actor nuevo, cinco por cada tamaño, y la línea turquesa une las medianas. La línea violeta es la mediana de diez resumes posteriores de un actor desde el nodo. Medido en el guest de servidor x86. De capture/lab/summary/resume-x86.json.
```

Hasta 200 MiB la primera llamada cuesta casi lo mismo que un resume posterior. A 500 MiB y más arriba cuesta tres a cinco veces más, y la dispersión es amplia. No encontramos la causa de esa dispersión. Podemos decir dónde sostenía datos el nodo. Su directorio `snapshot-cache` tenía 1,765 MiB, y los cinco tamaños de snapshot de nuestros templates suman 1,760 MiB.

Nuestra posición: el golden snapshot es un buen lugar para código de arranque lento y un mal lugar para memoria grande. Si tu template sostiene más de unos 200 MiB, envía una petición a cada actor nuevo antes de que lo haga un usuario. Usa una petición que no cambie estado: nuestro contador suma uno en cada llamada. Luego suspéndelo. Un resume posterior desde la copia del nodo sigue la línea baja.

```takeaways
- Fija la imagen de un template por digest, y fija ambos límites de recursos.
- Dale a cada contenedor un wakeupProbe, para que el golden snapshot no necesite 20 segundos extra.
- Espera la columna GOLDEN TAG antes de crear el primer actor.
- Crea un template nuevo para código nuevo, suspende cada actor, y luego muévelo.
- Envía una petición que no cambie estado a un actor nuevo grande antes de que lo haga un usuario.
```

Sources: capture/lab/summary/resume-x86.json, capture/lab/C-resume-vs-size/tmpl-200.yaml, capture/lab/C-resume-vs-size/02-templates.txt, capture/lab/C-resume-vs-size/09-templates-at-start.txt, capture/lab/C-resume-vs-size/10-local.tsv, capture/lab/C-resume-vs-size/20-storage-footprint.txt, capture/lab/C-resume-vs-size/00-image.txt, capture/lab/B-lifecycle/00-actor-before.json, capture/lab/K-kagent/logs/actor-state-changes.tsv, capture/lab/summary/kagent-turns-x86.json, capture/lab/summary/footprint-x86.json, capture/lab/summary/validation-memory-x86.json, capture/lab/V-validation/02-python-runtime/10-python.tsv, capture/lab/V-validation/05-golden-race/10-race.tsv, capture/lab/V-validation/06-template-move/10-move.tsv. Agent Substrate v1.0.0: api/ateapi/v1/ateapi.proto (ActorTemplate, GoldenSnapshotMode, Snapshot, SnapshotOwner), cmd/ateapi/internal/controlapi/template_reconciler.go (goldenSnapshotWarmup), docs/reference/api-guide.md (The Golden Snapshot, Container Wakeup Probe, UpdateActor).