# Un drill de fallos

> Un script causa seis fallos en un cluster de prueba e imprime el síntoma, el estado, el arreglo, y el tiempo de recuperación para cada uno.

Tu primer actor crashed llegará en un mal momento. Un usuario reporta un 503, y lees textos de error que nunca has visto antes. Puedes ver cada uno de esos textos hoy, en un cluster de que nadie dependa, en unos un minuto.

Al terminar esta sección puedes ejecutar los seis fallos de este manual en tu propio cluster. También puedes comparar tus tiempos de recuperación con los nuestros y saber qué arreglo pertenece a qué síntoma.

## Qué hace el drill

**Failure drill:** un script que causa cada fallo conocido a propósito, en un cluster que puedes perder, y registra lo que ve un cliente.

El drill usa un actor pequeño. Cuenta peticiones, y tiene dos rutas extra. Una petición a `/exit` termina el proceso. Una petición a `/oom` asigna memoria hasta que la sandbox lo detiene. El pool tiene dos workers con espacio para un actor cada uno, así que el pool es fácil de llenar.

```figure
id: fig-9-4
kind: timeline
title: seis fallos, del síntoma a la primera buena respuesta
claim: Cada uno de los seis fallos dio una buena respuesta en menos de un segundo después de su arreglo, y solo uno de ellos necesitó dos comandos.
caption: Lee cada fila de izquierda a derecha. La marca rosa es la primera petición fallida y la etiqueta nombra el arreglo. La marca verde es la primera buena respuesta después de él. De capture/lab/summary/demos-x86.json.
```

Para cada caso el script imprime los mismos cinco hechos. El síntoma es el código de status, la hora, y el body de la primera petición fallida. El estado es lo que reporta `kubectl ate get actor`. El arreglo es el comando que ejecutamos. La línea de recuperación es la primera petición que devolvió 200 después del arreglo.

```bash
export REGISTRY=localhost:5001
export KIND_NODE=kind-control-plane
./drill.sh setup
./drill.sh run | tee my-drill.log
```

El script son unas 200 líneas de shell, y el actor son 45 líneas de Python. Ambos están en [la carpeta del drill de fallos](manuals/agent-substrate-101/capture/demos/failure-drill). El núcleo de cada caso es corto. Este es el primero.

```bash
actor d1 8701
call 8701 / > /dev/null
pod=$(K get actor d1 -a "$SPACE" | awk 'NR == 2 { print $5 }' | cut -d/ -f2)
kubectl -n "$SPACE" delete pod "$pod" --grace-period=0 --force
report detect "CRASHED after $(wait_state d1 ACTOR_STATE_CRASHED)"
report symptom "$(call 8701 /)"
K revert actor d1 -a "$SPACE"
report recover "$(call 8701 /)"
```

## La ejecución grabada

**Medimos** una ejecución completa en un segundo guest de servidor x86 (16 vCPU, 31 GB). Substrate vino de las imágenes de release, con el dataplane Envoy. La ejecución tomó 70 segundos para los seis casos.

Tres casos terminan en `ACTOR_STATE_CRASHED` sin ayuda, y un comando repara cada uno de ellos.

```listing
title: un pod worker borrado, un snapshot perdido, y un actor por encima de su límite de memoria
source: capture/lab/N-demos/failure-drill/drill-run.log
lang: text
note: Casos 1, 2 y 4. Las líneas largas están cortadas en la marca.
---
== 1 worker pod deleted under a running actor
  detect    CRASHED after 0.2 s
  symptom   503 in 0.073744 s: actor demo-drill/d1 unavailable: AssignWorker prerequisite not met for Actor: demo-dril …
  state     ACTOR_STATE_CRASHED
  fix       kubectl ate revert actor d1 -a demo-drill (0.2 s)
  recover   200 in 0.327434 s: count=1 process_age_s=27.9
== 2 node-local snapshot removed before the upload
  symptom   500 in 0.078639 s: error resuming actor demo-drill/d2
  state     ACTOR_STATE_CRASHED
  fix       kubectl ate revert actor d2 -a demo-drill (0.2 s)
  recover   200 in 0.413543 s: count=4 process_age_s=32.3 (durable snapshot held count=3)
…
== 4 the actor uses more memory than its limit
  detect    CRASHED after 2.9 s
  symptom   503 in 0.062056 s: actor demo-drill/d4 unavailable: AssignWorker prerequisite not met for Actor: demo-dril …
  state     ACTOR_STATE_CRASHED
  fix       kubectl ate revert actor d4 -a demo-drill (0.2 s)
  recover   200 in 0.364615 s: count=1 process_age_s=47.3 (new actor from the golden snapshot)
```

Lee las tres líneas de recuperación con cuidado, porque cada actor regresa en un punto diferente. El actor del caso 1 no tenía snapshot propio, así que reinicia desde el golden snapshot con un count de 1. El actor del caso 2 tenía un snapshot durable en un count de 3, y responde 4. Las llamadas 4 y 5 de antes del fallo desaparecieron. [CRASHED y RevertActor](#s-crashed-and-revertactor) explica esa regla.

El tercer caso es el que hay que practicar. El proceso dentro de la sandbox termina, y Substrate no lo ve.

```listing
title: un proceso que sale deja al actor en el estado en ejecución
source: capture/lab/N-demos/failure-drill/drill-run.log
lang: text
note: Caso 3. Las líneas largas están cortadas en la marca.
---
== 3 the actor process exits inside the sandbox
  symptom   503 in 0.055202 s: upstream connect error or disconnect/reset before headers. reset reason: connection ter …
  state     ACTOR_STATE_RUNNING (5 s after the exit)
  detect    suspend fails, state ACTOR_STATE_CRASHED
  fix       kubectl ate suspend actor d3, then kubectl ate revert actor d3 (0.7 s)
  recover   200 in 0.408503 s: count=2 process_age_s=41.6 (durable snapshot held count=1)
```

Cinco segundos después de la salida, el estado sigue siendo `ACTOR_STATE_RUNNING`, y cada petición devuelve un 503 desde el proxy. El drill llama a `SuspendActor` para que Substrate mire. Esa llamada falla, el estado cambia a crashed, y el revert entonces funciona. Los dos comandos tomaron 0.7 segundos juntos.

Los últimos dos casos no son crashes. Ningún actor necesita un revert.

```listing
title: un pool lleno y 30 segundos sin Postgres
source: capture/lab/N-demos/failure-drill/drill-run.log
lang: text
note: Casos 5 y 6. Las líneas largas están cortadas en la marca.
---
== 5 more running actors than the pool has room for
  symptom   503 in 5.050146 s: actor demo-drill/d5c unavailable: no worker has room for the actor
  state     d5a ACTOR_STATE_RUNNING, d5b ACTOR_STATE_RUNNING, d5c ACTOR_STATE_SUSPENDED
  fix       kubectl ate suspend actor d5a -a demo-drill (0.4 s)
  recover   200 in 0.321061 s: count=1 process_age_s=58.1
== 6 Postgres is away for 30 s
  symptom   running actor: 503 in 5.055445 s: actor demo-drill/d6 unavailable
  symptom   suspended actor: 503 in 5.053930 s: actor demo-drill/d6s unavailable
  state     kubectl ate get actor fails: Error: failed to connect to ate-api-server: no ready api pods in ate-system
  fix       kubectl -n ate-system scale statefulset postgres --replicas=1 (ready after 2.1 s)
  recover   running actor answers after 0.9 s
  recover   suspended actor answers after 0.4 s
  state     d6 ACTOR_STATE_RUNNING, d6s ACTOR_STATE_RUNNING
total 70 s
```

Un pool lleno da un 503 después del presupuesto de parking de 5 segundos, y un suspend de otro actor libera el espacio. Sin Postgres, un actor en ejecución y un actor suspendido ambos devuelven 503 después de 5 segundos. El CLI también falla, porque no encuentra ningún pod `ate-api-server` Ready para su port-forward.

## Lo que nuestra ejecución agrega a las secciones anteriores

El drill corrió en un guest diferente y una instalación diferente de las ejecuciones en la Parte 3 y la Parte 8. Los textos de síntoma y los estados concuerdan para cinco de los seis casos. El caso de Postgres no concuerda, y necesitas ambos sets de síntomas.

| | El drill, esta sección | La prueba de dependencia de [Cuándo una dependencia está caída](#s-when-a-dependency-is-down) |
|---|---|---|
| Máquina | un segundo guest de servidor x86 (16 vCPU, 31 GB) | un segundo guest de servidor x86 (16 vCPU, 23 GB) |
| Postgres fuera por | unos 30 s | 61 s |
| Actor en ejecución | 503 después de 5.06 s, `actor demo-drill/d6 unavailable` | sin respuesta hasta el timeout de cliente de 9 s, luego 500 `error resuming actor`, y ningún 503 |
| Actor suspendido | 503 después de 5.05 s, `actor demo-drill/d6s unavailable` | 503 después de 5 s con el mismo texto `unavailable`, o 500 `error resuming actor` |
| Primer resume que funcionó | 0.4 s después de que Postgres estuvo listo | 27 s después de que Postgres estuvo listo |

Así que una caída de Postgres puede parecerle a un actor en ejecución cualquiera de los dos patrones. Uno es una espera colgada y luego un 500. El otro es un 503 con `unavailable` después de 5 s, que también es el texto de una caída de `ate-api-server`. Revisa la base de datos y los pods `ate-api-server` cuando veas cualquiera de los dos.

Las dos ejecuciones difieren en la máquina, la instalación, y la duración de la caída. No comparamos sus segundos, y no encontramos qué condición cambia el síntoma. Planea la recuperación más larga.

## Límites del drill

- Necesita un cluster kind, porque el caso 2 remueve un directorio dentro del contenedor del nodo.
- No reinicia un nodo, y no detiene `ate-api-server` ni el API server de Kubernetes. La Parte 8 tiene esas ejecuciones.
- Usa un actor pequeño. Un actor con más memoria necesita más tiempo para cada resume.
- Detiene Postgres con una escala a cero. Una falla de red o un disco lento pueden verse diferente para un cliente.

## Qué cambiar para producción

No ejecutes el drill en un cluster con usuarios. Ejecútalo en un cluster de staging después de cada upgrade de Substrate, y conserva el log. Un texto de síntoma cambiado o un estado nuevo en ese log significa que tus alertas y tu runbook necesitan una actualización.

Agrega tu propio actor al drill. Reemplaza la imagen en el template con la tuya, y comprueba qué hace tu aplicación tras un revert a un snapshot más viejo.

```takeaways
- Ejecuta el drill en un cluster de prueba antes de tu primer incidente, y conserva el log.
- Empareja el texto de error con el arreglo: revert a un actor crashed. Suspende otro actor cuando el pool está lleno.
- Suspende, luego revert, a un actor que devuelve el upstream connect error mientras lee running y Postgres está arriba.
- Ejecuta el drill de nuevo después de cada upgrade, y compara los textos de síntoma.
```

Sources: capture/lab/N-demos/failure-drill/drill-run.log, capture/lab/summary/demos-x86.json, capture/lab/E-dependency-loss/20-analysis.txt, capture/lab/summary/dependency-loss-x86.json, capture/demos/failure-drill/drill.sh, capture/demos/failure-drill/drill_actor.py, capture/lab/N-demos/install/steps.tsv