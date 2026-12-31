# Cuándo una dependencia está caída

> Una petición a un actor en ejecución necesita Postgres y `ate-api-server`, nunca el API server de Kubernetes, y cada pérdida tiene su texto de error.

Todos los agentes empiezan a fallar al mismo minuto. Los pods worker están sanos, y los actores estaban en ejecución hace un momento. Tienes tres sospechosos: la base de datos, el API server de Substrate, y el API server de Kubernetes. El body de la respuesta te dice cuál, si conoces los tres patrones.

Al terminar esta sección puedes nombrar la dependencia que está caída por el código de status, el retraso, y el body. También puedes decir cuánto toma la recuperación, y qué le hace un reinicio de nodo a los actores.

## Por qué un actor en ejecución necesita la base de datos

El router no recuerda dónde corre un actor. Por cada petición llama a `ResumeActor` en `ate-api-server`, y `ate-api-server` lee la fila del actor de Postgres. Para un actor en ejecución la respuesta es la dirección del worker, y la llamada cuesta una lectura. [La sección 1.2](#s-one-request-from-client-to-actor) sigue esa ruta. El API server de Kubernetes no está en ella. Kubernetes inició los pods, y después de eso la ruta de petición no le pregunta nada.

Probamos la afirmación removiendo cada dependencia a su turno, con tres flujos de petición corriendo.

- **running:** una petición por segundo a un actor RUNNING, `e-run`, desde un pod con certificado de cliente.
- **suspended:** un actor SUSPENDED nuevo cada 5 s, así que cada petición necesita un resume completo.
- **proxy:** una petición por segundo a `e-run` a través de `kubectl ate proxy`, desde fuera del cluster.

**Medimos** en un segundo guest de servidor x86 (16 vCPU, 23 GB) con el dataplane Envoy. Antes de las caídas, el flujo running tuvo una mediana de 27 ms (n=30). Un resume fresco tuvo una mediana de 411 ms (n=6). El timeout de cliente era 9 s. [La Figura 8.2](#fig-8-2) muestra cada segundo de las tres caídas.

```figure
id: fig-8-2
kind: timeline
title: tres caídas, segundo a segundo
claim: Las peticiones fallaron sin Postgres y sin ate-api-server, y cada petición desde dentro del cluster tuvo éxito sin el API server de Kubernetes.
caption: Lee cada panel de izquierda a derecha. Cero es el segundo en que la dependencia se fue, y la banda gris es la caída. Una barra está en verde mientras las peticiones tuvieron éxito y en rosa mientras fallaron. El número al final de cada fila cuenta las peticiones fallidas. De capture/lab/summary/dependency-loss-x86.json.
```

## Postgres caído: las peticiones se cuelgan, luego 500

Escalamos el StatefulSet de Postgres a cero por 61 s. El flujo running falló desde el segundo siguiente. Cada petición esperó hasta que el cliente se rindió a los 9 s. Las peticiones que aún estaban abiertas cuando Postgres regresó devolvieron un 500.

```listing
title: qué devolvió cada flujo durante las tres caídas
source: capture/lab/E-dependency-loss/12-probe-incluster.tsv
lang: text
note: Una línea por cada tipo de fallo. Las columnas son la hora de inicio, el flujo, el actor, el código de status, los segundos, y el body. El código 000 es el timeout de cliente.
---
1794481295	running	e-run	000	9.002294
…
1794481358	running	e-run	500	2.311091	error resuming actor lab-e/e-run
…
1794481304	suspended	e-s-009	503	5.013150	actor lab-e/e-s-009 unavailable
…
1794481454	running	e-run	503	4.539254	actor lab-e/e-run unavailable
```

**Medimos** 66 fallos en 158 peticiones en el flujo running, en una caída. El primer fallo llegó 1 s después de bajar la escala. El último llegó a los 66 s, que son 3 s después de que Postgres reportó listo. Los resumes tardaron más en recuperarse. Actores suspendidos nuevos fallaron hasta los 90 s, que son 27 s después de que Postgres estuvo listo. Sus fallos fueron un 503 después de 5 s con `actor lab-e/e-s-009 unavailable`, o un 500 con `error resuming actor`.

Los 27 s importan. Un dashboard que vigila un actor en ejecución reporta recuperación medio minuto antes de que una sesión nueva pueda iniciar.

Al principio ese retraso vino de una ejecución en una máquina, y las ejecuciones abajo lo repiten. Un drill posterior corrió en otra máquina, un segundo guest de servidor x86 (16 vCPU, 31 GB), con Postgres fuera por unos 30 s. Ahí un actor suspendido respondió 0.4 s después de que Postgres estuvo listo. Las dos ejecuciones difieren en la máquina y en la duración de la caída, así que no encontramos diferencia entre ellos. Planea el retraso más largo. [Un drill de fallos](#s-a-failure-drill) muestra el caso corto.

**Medimos** el retraso en una tercera ejecución con una sola interrupción. Usamos una máquina virtual x86 (24 vCPU, 47 GB, KVM anidado). El clúster usaba una instancia externa de Postgres que dejó de estar disponible durante 60.6 s. El actor activo volvió a responder 0.7 s después de recuperarse Postgres.

Los intentos de reanudar actores suspendidos siguieron fallando. El último intento fallido se envió 28.7 s después de la recuperación. El registro de `ate-api-server` muestra `worker cache not ready` para una reanudación fallida. El mensaje `worker cache synced` apareció 29.5 s después de la recuperación.

Así que el API server sirve a un actor en ejecución al instante. No puede colocar un actor hasta que su lista de workers esté completa de nuevo. El retraso fue casi el mismo con la base de datos incluida y con la externa, 27 s y 29 s. [La sección 8.1](#s-postgres-and-the-object-store) tiene la instalación de esa base de datos.

**Medimos** dos caídas más de unos 63 s en un segundo guest de servidor x86 (16 vCPU, 23 GB). La base de datos corría en otro guest del mismo servidor. En la segunda caída un actor en ejecución falló 69 de 219 peticiones. Respondió de nuevo 5.2 s después de que Postgres estuvo listo. Los resumes fallaron en 18 de 44 peticiones, y el último fallido se envió 23.2 s después de listo.

El log de esa caída muestra por qué el retraso es de unos medio minuto. El worker cache de `ate-api-server` intentó leer la lista de workers de nuevo después de 1, 2, 4, 8, y 16 s. Su siguiente intento llegó 30 s después y tuvo éxito, 26.9 s después de que Postgres estuvo listo. Así que el retraso es un timer de reintento que creció durante la caída. No es trabajo que el API server deba hacer.

**Medimos** tres caídas más de la base de datos incluida en el guest de servidor x86 (24 vCPU, 47 GB, KVM anidado). Cada una duró unos 63 s. Corrieron una después de otra en un cluster nuevo, con tres actores en ejecución y los mismos flujos. El worker cache estuvo en sync de nuevo 28.1, 25.8, y 29.3 s después de que Postgres estuvo listo.

| Run | Actor en ejecución, servido durante la caída | Fallos en la ejecución, y su tipo | Último resume fallido, enviado después de listo |
|---|---|---|---|
| 1 | 0 de 63 | 70 de 215: 61 en el límite de cliente de 9 s, y 9 con 500 | 24.4 s |
| 2 | 0 de 63 | 67 de 215: 58 en el límite de cliente, y 9 con 500 | 24.8 s |
| 3 | 4 de 63 | 60 de 214: 55 con 503 `unavailable` después de una mediana de 3.01 s, y 5 con 500 | 25.9 s |

El texto de fallo cambió de ejecución a run en el mismo cluster. Así que no distingas una caída de base de datos de una caída de API solo por el código. El tiempo hasta el último resume fallido no cambió. Tenemos siete caídas de la base de datos ahora, en dos guests y con tres ubicaciones de ella. En cada una, el último resume fallido se envió 23 a 29 s después de que Postgres estuvo listo.

Dos señales más apuntan a la base de datos. Ambos pods `ate-api-server` se quedaron en `Running` y cayeron a 1 de 2 contenedores listos. El CLI entonces imprimió `Error: failed to connect to ate-api-server: no ready api pods in ate-system`. Ese texto nombra al API server, y la causa era Postgres. Revisa la base de datos primero cuando lo veas.

### Un actor en ejecución se quedó en 504 hasta que reinició el router

La primera de esas dos caídas terminó de otra forma. **Medimos** una vez. Después de que Postgres regresó, un actor en ejecución no sirvió ninguna petición en los 121 s que observamos. En esa ejecución falló 185 de 232 peticiones, cada una en el timeout de cliente de 9 s. Con un timeout más largo, las siguientes 8 peticiones devolvieron cada una 504 después de 10.01 s. Dos otros actores en ejecución respondieron en 0.04 s, y la API reportó al actor como `ACTOR_STATE_RUNNING`.

El router registró `ResumeActor` para ese actor y ningún resultado. Un `kubectl ate resume actor` regresó en 0.17 s y no cambió nada. Un suspend síncrono funcionó en 0.67 s, y las siguientes dos peticiones aún devolvieron 504. Reiniciamos el Deployment `atenet-router` 357 s después de que Postgres estuvo listo, y el reinicio tomó 7 s. La siguiente petición devolvió 200 en 0.33 s con count 49, así que el actor había conservado su estado.

Aún no encontramos la causa, y encontrarla está en la lista para la próxima edición. Ocurrió en 1 de estas 2 caídas. No ocurrió en la caída de la base de datos en la misma máquina, ni en cuatro caídas de la incluida. Después de cada una de las últimas tres, enviamos tres peticiones a cada uno de seis actores en ejecución. 18 de 18 devolvieron 200 cada vez. Así que lo vimos en 1 de 7 caídas de base de datos.

**Nuestra posición:** tras una caída de base de datos, envía una petición a cada actor en ejecución que importe. Si uno devuelve 504 después de 10 s mientras los otros responden, reinicia `atenet-router`. No hagas revert a ese actor, porque su estado está intacto.

## ate-api-server caído: 503 en 3 a 5 segundos

Escalamos el Deployment `ate-api-server` a cero por 60 s. Cada flujo devolvió el mismo body, `actor lab-e/e-run unavailable`, con status 503.

**Medimos** 60 fallos en 166 peticiones en el flujo running, en una caída. Una petición fallida tomó una mediana de 3.01 s y a lo más 5.02 s. Los 5 s son el presupuesto de parking del router, que explica [la sección 4.4](#s-request-parking). El router sostiene la petición y reintenta hasta que ese presupuesto termina.

El primer fallo llegó 6 s después de bajar la escala, y el último 5 s después de subirla. La recuperación no necesita acción. El router encuentra los pods nuevos por sí solo.

**Medimos** una segunda ejecución en el guest de servidor x86 (24 vCPU, 47 GB, KVM anidado), una vez. Los pods de API estuvieron fuera por 70.1 s. El flujo running falló 75 de 235 peticiones, todas 503 `unavailable`, con una mediana de 3.01 s y un máximo de 5.02 s. El primer fallo llegó 5 s después de bajar la escala, y el último 5 s después de subirla. Ese es la primera ejecución otra vez, al segundo.

Compara los dos patrones para el actor en ejecución de esta ejecución. Sin Postgres el cliente esperó más allá de su timeout. Sin `ate-api-server` el cliente recibió un 503 dentro de 5 s.

No leas más al body de lo que dice. Un 503 con la palabra `unavailable` y nada después significa que el router no recibió respuesta de `ate-api-server`. No dice por qué. El mismo body apareció en la caída de Postgres: diez resumes de actores suspendidos lo recibieron en esta ejecución. En el drill de [la sección 9.4](#s-a-failure-drill), un actor en ejecución y un actor suspendido ambos lo recibieron mientras Postgres estaba fuera. Así que cuando veas este body, comprueba ambos: que los pods `ate-api-server` estén listos, y que Postgres esté arriba.

[La Figura 8.2c](#fig-8-2c) traza el retraso de cada petición en el flujo running.

```figure
id: fig-8-2c
kind: chart
title: el retraso de cada petición durante las tres caídas
claim: Sin Postgres una petición fallida tomó los 9 s completos del timeout de cliente, y sin ate-api-server tomó 5 s a lo más.
caption: Cada punto rosa es una petición fallida al actor en ejecución, en el segundo en que se envió. La altura es el tiempo hasta la respuesta. La línea verde son las peticiones que devolvieron 200. De capture/lab/summary/dependency-loss-x86.json.
```

## API server de Kubernetes caído: nada, excepto el proxy

Movimos el manifest de kube-apiserver fuera del nodo por 86 s. `kubectl` imprimió `Unable to connect to the server: EOF`.

**Medimos** 86 de 86 solicitudes atendidas en el flujo activo durante los 86 s de interrupción. También tuvieron éxito 17 de 17 reanudaciones de actores suspendidos. En total, se atendieron 103 de 103 solicitudes internas del clúster.

En un intervalo más amplio se atendieron 223 de 223. Ese intervalo empezó 10 s antes de la caída y terminó al finalizar la ejecución, 95 s después de restaurar el manifiesto. La reanudación requiere un proceso de trabajo, una instantánea, Postgres y `ate-api-server`. No requiere Kubernetes.

**Medimos** los actores en ejecución de nuevo en el guest de servidor x86 (24 vCPU, 47 GB, KVM anidado), una vez. El API server estuvo fuera por 90.7 s. Un actor en ejecución sirvió 91 de 91 peticiones durante la caída, y dos más sirvieron 182 de 182. Los resumes de esa ejecución no son válidos, porque los actores en ejecución de las ejecuciones anteriores habían llenado el pool. Así que los 17 de 17 resumes de arriba se quedan en una ejecución.

El flujo proxy es la excepción. `kubectl ate proxy` llega al router a través de un port-forward, y un port-forward pasa por el API server de Kubernetes. Sirvió 0 de 81 peticiones durante la caída, y siguió fallando por 21 s después de que el API server estuvo sano. Falló 105 peticiones en total. Cada comando `kubectl ate` falló de la misma forma.

**Nuestra posición:** nunca juzgues la salud de tus actores a través de `kubectl ate proxy`. Sondea desde un pod dentro del cluster con un certificado de cliente, como describe [la sección 5.1](#s-client-authentication). Una sonda a través del proxy reporta una caída de Kubernetes que tus usuarios no vieron.

## Las mismas tres caídas en agentgateway

Repetimos las tres caídas en el dataplane agentgateway, con los mismos tres flujos. La afirmación se sostiene en ambos dataplanes. Postgres y `ate-api-server` están en cada ruta de petición, y el API server de Kubernetes no está en ninguna. Dos cosas difieren: el body de un fallo, y el tiempo hasta que un actor en ejecución responde de nuevo.

**Medimos** cada caída una vez en otra máquina virtual x86 (16 vCPU, 23 GB). Usamos un nodo kind y agentgateway v1.7.0. Antes de las caídas, la mediana del flujo activo era de 21 ms (n=29). Para una nueva reanudación era de 470 ms (n=6).

Postgres estuvo inactivo durante 61 s. El flujo activo empezó a fallar a los 6 s. Fallaron 81 de 160 solicitudes. La duración mediana de las solicitudes fallidas fue de 3.0 s y la máxima, de 5.0 s.

El último fallo llegó 21 s después de que Postgres estuvo listo, contra 3 s en Envoy.

**Medimos** los otros flujos en la misma ejecución en ese guest, n=1 para cada caída. Los resumes nuevos fallaron desde el 1 s sin Postgres, en 19 de 32 peticiones, hasta los 26 s después de que estuvo listo. Sin `ate-api-server` por 61 s, el flujo running falló desde los 17 s, en 70 de 166 peticiones. Su último fallo llegó 15 s después de que los pods de API estuvieron listos. El API server de Kubernetes estuvo fuera por 87 s. En toda la ventana de esa caída, 188 de 188 peticiones al actor en ejecución y 38 de 38 resumes nuevos fueron servidos.

```listing
title: cada fallo en agentgateway tiene el mismo body
source: capture/lab/Q-network/g-dependency-loss-agw/12-probe-incluster.tsv
lang: text
note: Una línea por cada código de status de la caída de Postgres. Las columnas son la hora de inicio, el flujo, el actor, el código de status, los segundos, y el body.
---
1794488149	running	e-run	500	0.043341	ingress failed
…
1794488157	running	e-run	504	3.010174	ingress failed
…
1794488178	running	e-run	503	2.009588	ingress failed
…
1794488174	suspended	e-s-013	503	5.018422	ingress failed
```

En Envoy el body nombraba al actor y daba una pista: `actor lab-e/e-run unavailable`, o `error resuming actor`. En agentgateway cada body de fallo era `ingress failed`, con status 500, 504, o 503. Un cliente no puede distinguir la causa por el body. Lee el código de status y el retraso, y comprueba Postgres y los pods `ate-api-server` cada vez.

[La Figura 8.2e](#fig-8-2e) pone el flujo running de ambos dataplanes en un eje de tiempo.

```figure
id: fig-8-2e
kind: timeline
title: el actor en ejecución en tres caídas, en cada dataplane
claim: Un actor en ejecución respondió 3 s después de que Postgres estuvo listo en Envoy, y 21 s después en agentgateway.
caption: Lee cada par de filas de izquierda a derecha. Cero es el segundo en que la dependencia se fue y la banda gris es la caída. La línea punteada es el segundo en que estuvo lista. Una barra está en verde mientras las peticiones tuvieron éxito y en rosa mientras fallaron. De capture/lab/summary/dependency-loss-x86.json y capture/lab/summary/dependency-loss-agw-x86.json.
```

Planea la recuperación más larga, y no la leas como una ley del dataplane. Cada dataplane tuvo una ejecución. En la ejecución con agentgateway, un segundo cluster ejecutó pruebas de nodo en el mismo guest al mismo tiempo. Tampoco encontramos por qué el primer fallo tras bajar la escala de `ate-api-server` llegó a los 17 s aquí. En Envoy llegó a los 6 s.

El flujo proxy falló aquí de la misma forma que en Envoy. A través de `kubectl ate proxy`, 103 de 173 peticiones fallaron durante la caída del API server de Kubernetes. Y por 19 s después.

## Un actor se quedó en RESUMING

Una petición inició un resume en el segundo en que Postgres se fue. Ese actor, `e-s-007`, nunca salió del estado en que estaba.

```listing
title: el actor que no se recuperó
source: capture/lab/E-dependency-loss/21-nonsteady-actors-after.txt
lang: text
note: El archivo completo. Lista cada actor que no estaba en RUNNING ni SUSPENDED después de la última caída.
---
ATESPACE   NAME      TEMPLATE          STATE                   WORKER POD                     WORKER IPS    VERSION   AGE
lab-e      e-s-007   lab-e/e-counter   ACTOR_STATE_RESUMING    lab-e/e-pool-77cc8bf9f-p888v   10.244.0.37   2         9m54s
```

Cinco minutos después seguía siendo el único actor de 131 en `ACTOR_STATE_RESUMING`. Sostuvo un worker todo ese tiempo. Lo borramos. No probamos `RevertActor` ni un segundo resume en él, así que aún no podemos decirte cuál lo repara. Después de cualquier caída de base de datos, lista los actores y busca este estado.

**Medimos** lo mismo en las tres caídas de la base incluida, en el guest de servidor x86 (24 vCPU, 47 GB, KVM anidado). Después de cada una, un actor más estaba en `ACTOR_STATE_RESUMING`: 1, luego 2, luego 3. Las caídas de `ate-api-server` y del API server de Kubernetes que siguieron no agregaron ninguno. Nuestros archivos tienen el conteo de actores en cada estado y no sus nombres, así que no podemos decir qué petición dejó cada uno.

**Medimos** dos más en la ejecución de ráfaga de [la sección 4.5](#s-sizing-a-pool). Cuatro réplicas de `ate-api-server` y el Postgres incluido sin conexiones. Dos actores recibieron un 500 con `error resuming actor`. Ambos seguían en `ACTOR_STATE_RESUMING` 4 s después y 4 min 12 s después. La siguiente petición a cada uno, unos 6 minutos después del 500, devolvió 200.

La misma ejecución tuvo una segunda clase de estancamiento, sin caída. 4 de 2,800 peticiones de ráfaga no recibieron respuesta antes del límite de cliente de 90 s. Cada uno de esos actores respondió 200 en una ráfaga posterior. Aún no encontramos la causa de ninguno de los dos estancamientos. Ambas búsquedas están en la lista de [Lo que viene en la próxima edición](#s-next-edition).

## Un reinicio de nodo: la API regresa en 8 s, los actores no

Un reinicio de nodo remueve cada dependencia a la vez, y las sandboxes y los registros de worker con ellas. Reiniciamos el único nodo del primer cluster de prueba con `docker restart kind-control-plane`. Un actor, `r1`, estaba suspendido con un snapshot que no había llegado al bucket. [La Figura 8.2b](#fig-8-2b) muestra el orden de los eventos.

```figure
id: fig-8-2b
kind: timeline
title: un reinicio de nodo, y qué devolvió el actor r1
claim: La API de Kubernetes regresó a los 8 s y todos los pods a los 147 s, y el actor necesitó un revert y 78 s más.
caption: Lee de izquierda a derecha. La pista de arriba es el nodo, y la pista de abajo es cada petición al actor r1 con su código de status. De capture/lab/D-durability/40-node-reboot.tsv y capture/lab/D-durability/46-after-reboot-followup.txt.
```

```listing
title: las peticiones después de que el nodo regresó
source: capture/lab/D-durability/40-node-reboot.tsv
lang: text
note: Seis de las líneas después del reinicio. Las muestras de estado entre ellas están recortadas.
---
2026-11-12T11:41:39.118Z	kube-api-back	8 s
2026-11-12T11:43:58.809Z	pods-ready	147 s, not-running=0
2026-11-12T11:44:00.610Z	call-after-reboot	500	0.408692	error resuming actor lab-c/r1
…
2026-11-12T11:44:05.915Z	call-again	503	0.070858	actor lab-c/r1 unavailable: AssignWorker prerequisite not met for Actor: lab-c/r1 (got: ACTOR_STATE_CRASHED, want ACTOR_STATE_SUSPENDED)
…
2026-11-12T11:44:11.607Z	call-after-revert	503	5.060362	actor lab-c/r1 unavailable: no worker has room for the actor
```

**Medimos** esto una vez, en un guest de servidor x86 (24 vCPU, 47 GB, KVM anidado). Ocurrieron tres cosas para las que un reinicio de pod no te prepara.

1. La primera petición llegó menos de 2 s después de que todos los pods corrieron, y crashed a un actor suspendido. La petición devolvió 500, y `r1` se movió a `ACTOR_STATE_CRASHED`. El registro de crash abajo no nombra un snapshot perdido. Dice que el worker no se había registrado todavía.
2. `RevertActor` lo trajo de vuelta a su último snapshot durable. Las dos llamadas después de ese snapshot se perdieron, como explica [la sección 3.5](#s-crashed-and-revertactor).
3. La petición después del revert esperó 5.06 s y devolvió `no worker has room for the actor`. Todos los pods habían estado corriendo por 13 s. La misma petición devolvió 200 unos 78 s después.

```listing
title: por qué la primera petición crashed al actor
source: capture/lab/D-durability/44-r1-after-reboot.yaml
lang: yaml
note: El campo crash del actor r1 después de la primera petición.
---
  crash:
    crashTime: "2026-11-12T11:44:00.591165797Z"
    message: 'resume failed: atelet Restore: worker restore failed with a retryable
      error 3 times in a row, giving up: while calling worker RestoreWorkload: rpc
      error: code = Unavailable desc = worker has not registered yet: not accepting
      workloads'
```

Un pod en ejecución no es un worker registrado. El proceso worker debe registrarse de nuevo con `ate-api-server` antes de aceptar un actor. Una petición que llega demasiado temprano después de un reinicio de nodo puede crashed a un actor suspendido. Un revert luego lo devuelve a su último snapshot durable.

Un segundo reinicio, con un intento de resume cada 2 a 3 s, dio la causa del tercer resultado.

**Medimos** esto en el mismo guest de servidor x86 (24 vCPU, 47 GB, KVM anidado), una ejecución. `ate-api-server` respondió primero 160 s después del comando de reinicio, y listó los 11 workers como activos. De 163 a 171 s marcó cada uno de esos workers `WORKER_STATE_UNAVAILABLE`. El primer resume funcionó a los 174 s, y los 11 workers estuvieron activos de nuevo a los 191 s.

El control plane regresa con la lista de workers de antes del reinicio. Luego marca cada uno de esos workers como no disponible, hasta que el worker se registra de nuevo. En esa ventana el pool no tiene worker activo, así que un resume falla por falta de espacio o con el texto `is unavailable`. La ventana fue de 10 a 30 s.

Nuestro reintento en la primera ejecución llegó 78 s después, así que la ventana pareció más larga de lo que era. Planea el retraso, y no leas este 503 como un pool lleno. [La sección 4.3](#s-placement) tiene la línea de tiempo completa.

Un actor que estaba en RUNNING durante el reinicio, `my-counter-1`, estuvo en `ACTOR_STATE_CRASHED` después. Devolvió el 503 `AssignWorker prerequisite` hasta un revert.

## Un nodo que se detiene y no regresa

Un reinicio termina. Un nodo que se detiene y se queda caído es un fallo diferente, y Substrate v1.0.0 no lo repara. En un cluster con dos nodos worker, detuvimos uno de ellos en 13 casos. Ningún actor salió del nodo detenido por sí solo en ninguno. Esta subsección es el runbook, y [la sección 4.3](#s-placement) explica la regla de placement detrás de él.

**Medimos** cada caso una vez, en un segundo guest de servidor x86 (16 vCPU, 23 GB), con el dataplane Envoy y gVisor. Los timers eran los por defecto. El pool tenía dos pods worker en cada nodo worker, y el otro nodo tuvo workers libres en cada caso. El actor de prueba sostenía un contador y 50 MB en memoria, así que el conteo en una respuesta muestra de qué snapshot vino. Los workers del nodo detenido mostraron `WORKER_STATE_UNAVAILABLE` 45 a 52 s después del comando de paro, en cinco casos. Kubernetes echó los pods del pool después de 342 a 350 s, en dos casos.

Un actor que estaba en `ACTOR_STATE_RESUMING` en el nodo se convirtió en `ACTOR_STATE_CRASHED` a los 342 a 350 s, en cuatro casos.

| El actor cuando el nodo se detuvo | Qué ve el cliente | La secuencia que funcionó | Tiempo para recuperarse | Qué se pierde |
|---|---|---|---|---|
| Suspendido con `--mode sync`, y ninguna petición durante la caída | Nada, porque no se envía petición | Espera hasta que `kubectl ate get worker` muestre los workers del nodo como `UNAVAILABLE`. Luego `revert actor`, luego envía la petición | Revert 7.1 s. Primera petición 200 en 0.56 s, en el otro nodo | Nada. El conteo continuó desde el snapshot |
| Lo mismo, con un `revert` antes de que los workers muestren `UNAVAILABLE` | El `revert` espera 20.2 s y falla en `atelet Terminate`. El actor está en `REVERTING`, y una petición recibe 503 al instante | Ninguno durante la caída: 4 de 4 reverts fallaron. Después de que el nodo y su `atelet` regresaron, un `revert` (0.2 s) y luego la petición | La caída, más 17 s. La petición devolvió 200 en 0.47 s | Nada desde el snapshot |
| Suspendido, y llega una petición durante la caída | Un timeout de cliente a los 10 s, luego 503 `actor ... unavailable` después de unos 5 s cada una. El actor está en `RESUMING` en el nodo detenido, luego `CRASHED` a unos 345 s | Rápido: `create actor <new> --template <t> --tag <tag>` con un tag de antes del paro, luego envía peticiones al nombre nuevo. Lento: no envíes revert, espera al nodo, luego `revert` y petición | Con tag: primera petición 200 en 0.58 s, 1.2 s después del comando create. Sin: la caída, luego revert 0.3 s y petición 200 en 0.90 s | Con tag: todo el trabajo después del snapshot con tag, y el actor tiene un nombre nuevo. Sin: nada |
| Lo mismo, y un `revert` durante la caída | El `revert` es rechazado mientras está en `RESUMING`, 19 de 19 veces: `not in a revertable state`. En `CRASHED` un revert falla en `atelet Terminate`, y el actor está en `REVERTING`. 0 de 144 peticiones fueron servidas | Ninguno durante la caída. En dos ejecuciones, 13 y 15 reverts más fallaron | No se recuperó en los 579 y 602 s que observamos | El actor no es usable hasta que el nodo regresa |
| Suspendido en el modo por defecto, con su snapshot más nuevo aún en `PENDING` en el nodo | Un `revert` después de `UNAVAILABLE` falla en 0.8 s en `atelet Terminate`. El actor está en `REVERTING`, y una petición recibe 503 | No envíes comando durante la caída. Después de que el nodo regresa, envía la petición sin revert | Los workers estuvieron activos 25 s después del inicio del nodo. La petición devolvió 200 en 0.36 s | Nada: el conteo era 6 después de 5. Con un `revert` primero, las dos llamadas después del último snapshot durable se pierden |
| `RUNNING` | 503 `upstream connect error or disconnect/reset before headers`. El estado se queda en `RUNNING` | Rápido: un actor nuevo desde un tag que hiciste antes. Funciona mientras el original sigue en `RUNNING`. Lento: espera al nodo. El actor estuvo en `CRASHED` 18 s después del inicio del nodo. Luego `revert` y petición | Con tag: 200 en 0.48 y 0.51 s, 1.2 s después de cada comando create. Sin: la caída, luego revert 0.3 s y petición 200 en 0.48 s | Todo el trabajo después del snapshot o el tag que uses |
| `RUNNING`, y un `revert` durante la caída | El revert falla en `atelet Terminate`, y el actor está en `REVERTING`. 27 reverts más fallaron | Ninguno durante la caída | No se recuperó en los 718 s de la caída | El actor no es usable hasta que el nodo regresa |
| Cualquier actor en el nodo, y envías `suspend`, `resume`, o `delete` | `suspend`: `MarkSuspending prerequisite not met`. `resume`: `worker ... assigned to actor ... is unavailable`. `delete`: falla en `atelet Terminate`, y el actor está en `DELETING` | Ninguno | No durante la caída. Un actor nuevo con el mismo nombre recibe `AlreadyExists` | El nombre, hasta que el nodo regresa |

El patrón detrás de la tabla es una llamada. Cada comando que cambia un actor en el nodo detenido llama a `atelet` en ese nodo: `revert`, `suspend`, `resume`, y `delete`. Mientras el nodo está caído, esa llamada falla. Un `revert` o `delete` fallido también deja al actor en `ACTOR_STATE_REVERTING` o `ACTOR_STATE_DELETING`, y ese estado se queda hasta que el nodo regresa. Siguen tres reglas.

**Espera `UNAVAILABLE` antes de un `revert` en un actor tranquilo.** Un actor tranquilo está suspendido con `--mode sync` y no ha tenido petición desde el paro. Un `revert`, enviado 45 s después del comando de paro, liberó a un actor así. Su siguiente petición corrió en el otro nodo. En otra ejecución enviamos el revert 10 s después del comando de paro. Falló después de 20.2 s, y el actor estuvo en `ACTOR_STATE_REVERTING` hasta que el nodo regresó.

**Nunca hagas `revert` ni `delete` a un actor que recibe peticiones durante la caída.** La primera petición liga al actor a un worker del nodo detenido, y de ahí en adelante ningún comando ayuda. La misma regla cubre a un actor que fue suspendido en el modo por defecto. Su estado más nuevo está en el nodo y regresa con el nodo, así que un `revert` solo tira ese estado a la basura.

**Haz un tag antes de necesitarlo.** `kubectl ate create tag <name> --actor <a>` funciona en un actor suspendido y devolvió `Ready` en menos de 1 s. También funcionó mientras el snapshot más nuevo del actor aún estaba en `PENDING`. `create actor --tag` fue el único rescate que funcionó en cada caso, 3 de 3. El actor nuevo sirvió su primera petición 1.2 s después del comando create, en el otro nodo. El precio es un nombre de actor nuevo, así que tu cliente debe poder cambiar el nombre que llama.

```listing
title: un rescate desde un tag, mientras el actor original no puede resumir
source: capture/lab/P-node-loss/80-tag-rescue.tsv
lang: text
note: Tres líneas de la traza, 60 s después del comando de paro. Las columnas son la hora, los segundos desde el comando de paro, el evento, y su detalle.
---
2026-11-12T14:16:17.202Z	t=60.4	tag-attempt-on-stuck-actor	state=ACTOR_STATE_RESUMING | Error: failed to create tag: rpc error: code = FailedPrecondition desc = Actor lab-n/t1 must be ACTOR_STATE_SUSPENDED to be tagged (got: ACTOR_STATE_RESUMING) 
…
2026-11-12T14:16:19.269Z	t=62.5	rescue-first-request	1.2 s after create | 200	0.581895	count=4 mb=50 sum=6613 process_age_s=4.9	|	ACTOR_STATE_RUNNING	multi-worker	SNAPSHOT_OWNER_TAG:SNAPSHOT_STORAGE_STATE_COMPLETED:gen1:-
2026-11-12T14:16:19.765Z	t=63.0	rescue-second-request	200	0.064394	count=5 mb=50 sum=6613 process_age_s=5.2	|	ACTOR_STATE_RUNNING	multi-worker	SNAPSHOT_OWNER_TAG:SNAPSHOT_STORAGE_STATE_COMPLETED:gen1:- pod lab-n/ballast-5d6cf97747-zzzdn
```

La primera línea es la razón de la tercera regla. Un tag no se puede hacer después del hecho. En el actor original, `create tag` falló con `another operation is in progress for this actor`, y luego con el texto en el listing. [La Figura 8.2d](#fig-8-2d) pone el runbook en una página.

```figure
id: fig-8-2d
kind: decision
title: un nodo detenido, qué hacer con un actor
claim: Un tag hecho antes del paro dio un actor funcional en 1.2 s, y cada otra ruta espera a los workers o al nodo.
caption: Lee cada fila de izquierda a derecha: el actor cuando el nodo se detuvo, qué hacer, y lo que medimos. En las dos filas rosas, un comando durante la caída no ayuda. La fila punteada es el estado que deja ese comando. De capture/lab/summary/node-loss-x86.json.
```

### Cuando el nodo regresa

**Medimos** el regreso del nodo en los mismos casos, en el mismo guest (16 vCPU, 23 GB), un regreso para cada caso. Kubernetes reportó el nodo `Ready` 2.6 a 4.7 s después del inicio. Tras una caída más corta que el tiempo de eviction, el nodo aún tenía sus dos pods del pool. Duró 51 a 263 s. Sus workers estuvieron activos de nuevo después de 24 a 31 s, en cuatro regresos. El primer actor nuevo fue al nodo 23 a 45 s después del inicio, en cinco regresos.

**Medimos** siete regresos después de una caída más larga que el tiempo de eviction, 372 a 718 s, en el mismo guest. El nodo regresó sin pod del pool. Los pods de reemplazo corrieron en el otro nodo y se quedaron ahí. Ningún actor nuevo fue al nodo que regresó en los 216 a 223 s que observamos. Borramos pods nosotros mismos, así que cada nodo tuvo dos de nuevo.

Así que Substrate no reequilibra un pool. Después de una caída larga el nodo que regresa se queda vacío hasta que alguien mueva pods. Un actor que un comando dejó en `ACTOR_STATE_REVERTING` necesita un `revert` más tras el regreso. [La sección 3.5](#s-crashed-and-revertactor) tiene ese resultado y su advertencia.

## Un nodo que drenas

Un drain es la forma planeada de un paro de nodo, y termina diferente. `kubectl drain` echa los pods worker y deja los pods del DaemonSet, así que `atelet` se queda en el nodo. El control plane puede aún llegar a los archivos de snapshot ahí. [La Figura 8.2f](#fig-8-2f) muestra los cinco casos que ejecutamos.

```figure
id: fig-8-2f
kind: timeline
title: cinco drains de un nodo worker, petición por petición
claim: Un drain crashed a cada actor en ejecución y no perturbó a ninguno suspendido.
caption: Lee cada fila de izquierda a derecha. Cero es el comando de drain. Una marca verde es una petición que devolvió 200, y una marca rosa es una petición que falló. La línea punteada es el revert que enviamos. De capture/lab/summary/node-drain-x86.json.
```

**Medimos** cada caso una vez, en el segundo guest de servidor x86 (16 vCPU, 23 GB), con Envoy y gVisor. El cluster tenía dos nodos worker. El comando fue `kubectl drain` con `--ignore-daemonsets --delete-emptydir-data --force`. Regresó en 1.2 a 2.2 s, en cinco de cinco casos.

El pool no tenía PodDisruptionBudget. En los dos casos sin petición durante el drain, los pods nuevos corrieron en el otro nodo 2.5 s después del comando.

| El actor cuando inició el drain | Qué vio el cliente | ¿Se movió por sí solo? | Qué funcionó | Qué se perdió |
|---|---|---|---|---|
| `RUNNING`, una petición sobre cada segundo | 503 desde los 0.4 s. 46 de 62 peticiones fallaron, la mayoría con `AssignWorker prerequisite not met` | No. Estuvo en `ACTOR_STATE_CRASHED` | Un `revert`, 0.2 s. La siguiente petición devolvió 200 0.8 s después, en el otro nodo | Las 6 llamadas después del último snapshot durable |
| Suspendido con `--mode sync`, ninguna petición durante el drain | Nada | Sí, en su primera petición | Envía la petición. Devolvió 200 en 0.58 s | Nada |
| Suspendido con `--mode sync`, una petición sobre cada segundo desde los 2 s después del drain | 30 de 30 peticiones devolvieron 200. La primera tomó 0.49 s | Sí | Ningún comando | Nada |
| Suspendido en el modo por defecto, snapshot más nuevo aún en `PENDING` en el nodo | Nada | Sí, en su primera petición | Envía la petición. Devolvió 200 en 1.19 s | Nada. El conteo era 6 después de 5 |
| `RUNNING`, con una petición de 120 s abierta | La petición abierta recibió 503 `connection termination` 0.4 s después del comando de drain. Luego 16 de 16 peticiones recibieron 503 | No. Estuvo en `ACTOR_STATE_CRASHED` | Un `revert`, 0.2 s. La siguiente petición devolvió 200 0.7 s después | La petición abierta, y las 2 llamadas después del último snapshot durable |

El script envió el revert 64.8 s después del drain en el primer caso y 24.8 s después en el último. Un revert anterior es una ejecución para la próxima edición.

Dos resultados destacan. Un drain no suspende a un actor en ejecución. Termina el pod worker, y el actor estuvo en `ACTOR_STATE_CRASHED` dentro de 7 s, en dos de dos casos. Los pods worker tenían un termination grace period de 3,600 s, y el drain aún regresó en unos 2 s.

Un drain no daña a un actor suspendido, en tres de tres casos. Esto es lo opuesto a un paro de nodo. Después de un paro, la primera petición liga al actor a un worker del nodo muerto. Después de un drain, el nodo no tiene worker, y su `atelet` aún responde. Así que el resume mueve el snapshot fuera del nodo y coloca al actor en el otro nodo. En el caso tranquilo el nodo drenado sostenía 52 MiB de snapshots antes de la petición y 1 MiB después.

**Nuestra posición:** antes de un drain, suspende cada actor en ejecución con `--mode sync`, y luego drena. Un actor suspendido se mueve con su estado en la siguiente petición. Un actor en ejecución crashed, y un `revert` lo devuelve a su último snapshot durable. [La sección 8.4](#s-upgrade-and-stale-advice) da el mismo orden para un upgrade de worker.

Después de `kubectl uncordon` el nodo se quedó vacío, en cinco de cinco regresos. Sus pods del pool corrieron en el otro nodo, y Kubernetes no los movió de vuelta. Creamos 15 actores nuevos después de cada regreso, en 86 s. Ninguno de los 75 fue al nodo que regresó. Movimos pods a mano de nuevo.

## Un nodo detenido, y ningún worker libre en el otro nodo

El runbook para un nodo detenido se apoya en un worker libre en el otro nodo. Llenamos el otro nodo y lo ejecutamos de nuevo. Cada worker de ese pool sostiene 1,984 Mi, y un actor con un límite de 1,900 Mi lo llena.

**Medimos** dos ejecuciones de paro de nodo con el otro nodo lleno, en el mismo guest (16 vCPU, 23 GB), cada uno una vez. El `revert` después de `UNAVAILABLE` fue aceptado en 2.8 y 3.1 s, y el actor estuvo en `ACTOR_STATE_SUSPENDED`. Cada petición esperó entonces 5.05 a 5.07 s y recibió 503 con `no worker has room for the actor`, en 8 de 8 peticiones. `kubectl ate resume actor` falló con `ResourceExhausted`. `create actor --tag` fue aceptado, y una petición al actor nuevo recibió el mismo 503.

La capacidad terminó la espera en ambas ejecuciones. En la primera ejecución suspendimos un actor en el nodo lleno, lo que tomó 0.6 s. La petición devolvió entonces 200 en 0.80 s, 1.6 s después de ese comando. En la segunda ejecución escalamos el pool de 4 workers a 6. La petición devolvió 200 en 1.55 s, 1.7 s después del comando de escala.

Los actores nuevos desde el tag respondieron en 0.64 y 0.63 s. Nada se perdió en ninguna ejecución.

Así que un nodo lleno no rompe el runbook. El revert y el rescate desde un tag aún tienen éxito, y ambos esperan entonces por un worker. Lee `no worker has room for the actor` después de una pérdida de nodo como un problema de capacidad, y libera un worker o agrega uno. [La sección 4.3](#s-placement) tiene el mismo caso con ambos nodos arriba.

## El object store fuera

Un resume desde la copia de nodo no necesita el bucket. Un suspend síncrono sí lo necesita, y también un resume de un actor cuya única copia está en el bucket. Quitamos el bucket de dos formas. En la primera, cada conexión fue rechazada. En la segunda, se descartaron paquetes, así que cada llamada esperó.

**Medimos** cada caso una vez, en el mismo guest (16 vCPU, 23 GB), con actores que no sostienen datos en memoria. El bucket para estas ejecuciones estaba fuera del cluster, como describe [la sección 8.1](#s-postgres-and-the-object-store).

| Operación mientras el bucket fuera | Conexión rechazada | Paquetes descartados |
|---|---|---|
| Una petición a un actor en ejecución | 200 en 0.06 s | no registrado |
| Una petición a un actor suspendido cuya única copia está en el bucket | 500 `error resuming actor` después de 4.11 s. El actor está en `ACTOR_STATE_CRASHED` | 504 después de 10.05 s. El actor se queda en `ACTOR_STATE_RESUMING` |
| El mismo actor después de que el bucket regresó | 503 en 22 de 22 peticiones. Después de un `revert`, 0.2 s, la petición devolvió 200 en 0.33 s con su estado | 200 en 0.63 s sin comando, con su estado. El bucket había estado fuera por 137 s |
| `suspend --mode sync` de un actor en ejecución | La llamada falla después de 4.28 s en el paso `CallAteletSuspend`. El actor está en `ACTOR_STATE_CRASHED` | La llamada falla después de 126.3 s. El actor está en `ACTOR_STATE_CRASHED` |
| Ese actor después | 503 hasta un `revert`. Luego 200 desde el último snapshot durable, y las 2 llamadas después de él se perdieron | Lo mismo, y las 2 llamadas después del último snapshot durable se perdieron |
| `suspend` en el modo por defecto | 0.31 s. El snapshot se queda en `PENDING` en el nodo, y la siguiente petición devolvió 200 en 0.22 s | no registrado |
| `create actor` desde un template, luego una petición | 200 en 0.27 s | 200 en 0.24 s |

La fila que hay que recordar es el suspend síncrono. Con el bucket fuera, la llamada que envías para proteger a un actor lo crashed. El actor estaba sano y en `RUNNING` antes de la llamada, y necesitó un `revert` después. El suspend por defecto fue seguro en el mismo minuto, porque no espera por la subida.

Las dos primeras filas muestran una segunda diferencia. Una conexión rechazada crashed al actor suspendido, y se quedó crashed después de que el bucket regresó. Una conexión descartada lo dejó en `ACTOR_STATE_RESUMING`, y respondió por sí solo cuando el bucket regresó.

**Medimos** los mismos casos de nuevo con actores que sostienen 200 MiB, una vez cada uno, con el bucket en otro guest. El bucket fue detenido por 57 s. En una segunda pasada se descartaron sus paquetes por 176 s.

| Operación | Bucket detenido | Paquetes descartados |
|---|---|---|
| Una petición a un actor en ejecución | 200, 2 de 2 | 200, 2 de 2 |
| Una petición a un actor suspendido cuya única copia está en el bucket | 500 `error resuming actor` después de 3.87 s, luego 503 | 504 después de 10.05 s, dos veces |
| El mismo actor después de que el bucket regresó | 503 sin comando. Después de un `revert`, 0.2 s, 200 en 2.52 s con su conteo | 503 sin comando. Después de un `revert`, 0.3 s, 200 en 2.74 s con su conteo |
| `suspend --mode sync` de un actor en ejecución | La llamada falla después de 1.62 s en el paso `CallAteletSuspend`. El actor está en `ACTOR_STATE_CRASHED` | La llamada falla después de 103.05 s. El actor está en `ACTOR_STATE_CRASHED` |
| Ese actor después de un `revert` | 200 en 2.50 s. Su conteo era 5 antes del suspend y 4 después, así que 2 llamadas se perdieron | 200 en 2.60 s, y 2 llamadas se perdieron |
| `suspend` en el modo por defecto | 0.83 s. El snapshot se queda en `PENDING` en el nodo, y la siguiente petición devolvió 200 en 0.39 s | 0.70 s, y la siguiente petición devolvió 200 en 0.49 s |
| Ese actor después de que el bucket regresó | 200 en 0.40 s desde la copia de nodo, con su conteo | 200 en 2.41 s desde el bucket, con su conteo |
| `create actor` desde un template, luego una petición | 200 en 0.60 s | 200 en 0.47 s |

Dos resultados se sostienen con datos en memoria. El suspend síncrono crashed de nuevo a un actor sano. Las 2 llamadas tras su último snapshot durable se perdieron, en 2 de 2 casos. El suspend por defecto no perdió nada, en 2 de 2 casos.

Un resultado cambió. Con paquetes descartados, el actor cuya única copia estaba en el bucket terminó crashed, y necesitó un `revert`. En la primera ejecución, el mismo caso sin datos en memoria se recuperó sin comando. Así que no cuentes con esa recuperación.

**Nuestra posición:** comprueba que el bucket responda antes de un lote de suspend síncronos. Ese lote precede a un drain o un upgrade. Si no responde, deja los actores en ejecución, o suspende en el modo por defecto y acepta la copia de nodo.

## Lo que viene

Cada caso de paro de nodo, cada caso de drain, y cada caso de bucket corrió una vez. En Envoy la caída de Postgres corrió siete veces en cuatro configuraciones, y las otras dos caídas dos veces cada una. En agentgateway cada caída corrió una vez. Cada caída corrió en un nodo kind. El egress de un actor durante una caída y una conexión abierta son runs para la próxima edición.

Los casos de paro de nodo tienen cuatro brechas. Un paro aquí fue `docker stop`, que termina el kubelet y `atelet` limpiamente, así que una pérdida de energía o de red puede diferir. La próxima edición cambia los timers de nodo de Kubernetes, agrega un tercer nodo worker, y repite los casos en agentgateway. Llenamos el otro nodo por memoria. Un nodo lleno por CPU o por un conteo de actores está planeado después.

Los casos de drain tienen tres siguientes pasos. El pool no tenía PodDisruptionBudget, y el próximo run agrega uno. También drena el nodo que ejecuta `ate-system`, y envía un `revert` en los primeros 20 s después de un drain.

Los casos de bucket con datos en memoria corrieron una vez cada uno, con 200 MiB. La próxima edición registra cuándo se sube un snapshot pendiente después de que regresa un bucket detenido. También prueba una caída de base de datos con paquetes descartados. Aún no encontramos por qué un actor en ejecución se quedó en 504 después de una caída de base de datos. Esa búsqueda está en la misma lista, en [Lo que viene en la próxima edición](#s-next-edition).

```takeaways
- Lee un timeout de cliente seguido de `error resuming actor` como una caída de base de datos.
- Lee un 503 que termina en `unavailable` como `ate-api-server` inalcanzable, y comprueba Postgres también.
- Sondea la salud del actor desde un pod dentro del cluster, nunca a través de `kubectl ate proxy`.
- Espera 30 s después de que Postgres esté listo antes de confiar en que las sesiones nuevas pueden iniciar.
- Lista actores después de una caída de base de datos y busca `ACTOR_STATE_RESUMING`.
- Tras un reinicio de nodo, sostén las peticiones de cliente hasta que un resume de prueba funcione. La primera lista de workers está desactualizada.
- Ejecuta `kubectl ate revert actor` en cada actor que el reinicio crashed.
- En agentgateway, lee el código de status y el retraso, porque cada body de fallo es `ingress failed`.
- Haz un tag de cada actor suspendido que no puedes perder, antes de que un nodo se detenga.
- Cuando un nodo se detiene, espera `WORKER_STATE_UNAVAILABLE` antes de revertir a un actor tranquilo.
- No envíes `revert` ni `delete` a un actor que recibió una petición durante la caída.
- Tras una caída de nodo larga, mueve a mano los pods del pool al nodo que regresó.
- Suspende actores en ejecución con `--mode sync` antes de un drain. Un drain crashed a un actor en ejecución.
- Después de una pérdida de nodo, lee `no worker has room for the actor` como capacidad faltante, y libera o agrega un worker.
- Comprueba que el bucket responda antes de un suspend síncrono, porque uno fallido crashed al actor.
- Tras una caída de base de datos, envía una petición a cada actor en ejecución. Reinicia `atenet-router` si uno devuelve 504.
```

Sources: capture/lab/summary/dependency-reruns-x86.json, capture/lab/summary/bursts-one-node-x86.json, capture/lab/Z-bursts/10-run/40-errors/00-actors-065903.txt, capture/lab/Z-bursts/10-run/40-errors/01-actors-before-unstick.txt, capture/lab/Z-bursts/10-run/41-non-200-rows.tsv, capture/lab/summary/node-drain-x86.json, capture/lab/summary/full-node-x86.json, capture/lab/summary/object-store-x86.json, capture/lab/summary/external-postgres-x86.json, capture/lab/T-drain-store/20-b-suspended-sync-quiet.tsv, capture/lab/T-drain-store/04-pdb-and-grace.txt, capture/lab/T-drain-store/95-store-unreachable.tsv, capture/lab/T-drain-store/97-store-unreachable-recovery.tsv, capture/lab/U-pg-upgrade-scale/20-extpg-tests/34-api-server-log.excerpt.txt, capture/lab/N-demos/failure-drill/drill-run.log, capture/lab/summary/demos-x86.json, capture/lab/E-dependency-loss/10-timeline.tsv, capture/lab/E-dependency-loss/12-probe-incluster.tsv, capture/lab/E-dependency-loss/12-probe-proxy.tsv, capture/lab/E-dependency-loss/20-analysis.txt, capture/lab/E-dependency-loss/14-T1-pods-during.txt, capture/lab/E-dependency-loss/14-T1-cli-during.txt, capture/lab/E-dependency-loss/16-T3-kubectl-during.txt, capture/lab/E-dependency-loss/21-nonsteady-actors-after.txt, capture/lab/E-dependency-loss/22-actors-5min-later.txt, capture/lab/summary/dependency-loss-x86.json, capture/lab/D-durability/40-node-reboot.tsv, capture/lab/D-durability/46-after-reboot-followup.txt, capture/lab/D-durability/44-r1-after-reboot.yaml, capture/lab/summary/failures-x86.json, capture/lab/L-gaps/restart/10-poll.tsv, capture/lab/L-gaps/restart/11-workers-each-poll.txt, capture/lab/L-gaps/restart/23-ateapi.log, capture/lab/L-gaps/multinode/70-stop-after-upload.tsv, capture/lab/L-gaps/multinode/75-stop-after-upload-revert.tsv, capture/lab/L-gaps/multinode/80-stop-before-upload.tsv, capture/lab/L-gaps/multinode/90-stop-while-running.tsv, capture/lab/L-gaps/multinode/96-controller-events.log, capture/lab/Q-network/g-dependency-loss-agw/12-probe-incluster.tsv, capture/lab/Q-network/g-dependency-loss-agw/12-probe-proxy.tsv, capture/lab/Q-network/g-dependency-loss-agw/20-analysis.txt, capture/lab/summary/dependency-loss-agw-x86.json, capture/lab/summary/node-loss-x86.json, capture/lab/P-node-loss/10-a-quiet-revert.tsv, capture/lab/P-node-loss/74-second-revert.tsv, capture/lab/P-node-loss/80-tag-rescue.tsv, capture/lab/P-node-loss/20-b60-requests-revert-loop.tsv, capture/lab/P-node-loss/30-bevict-requests-revert-after-eviction.tsv, capture/lab/P-node-loss/40-balt-suspend-resume-delete.tsv, capture/lab/P-node-loss/50-c-pending-snapshot.tsv, capture/lab/P-node-loss/55-c-pending-snapshot-with-requests.tsv, capture/lab/P-node-loss/88-pending-snapshot-node-returns.tsv, capture/lab/P-node-loss/60-d-running.tsv, capture/lab/P-node-loss/85-tag-rescue-running-and-pending.tsv, capture/lab/P-node-loss/return-tag.tsv, capture/lab/P-node-loss/return-tag2.tsv, capture/lab/P-node-loss/return-b60.tsv, capture/lab/P-node-loss/return-balt.tsv; cmd/atenet/internal/router/ingress/parking.go (the 5 s parking budget) and cmd/ateapi/internal/controlapi/workflow_resume.go at v1.0.0., capture/lab/summary/remote-store-x86.json, capture/lab/summary/remote-postgres-x86.json, capture/lab/X-remote-store-pg/30-outage-stopped.tsv, capture/lab/X-remote-store-pg/30-outage-dropped.tsv, capture/lab/X-remote-store-pg/50-pg-tests/30-timeline.tsv, capture/lab/X-remote-store-pg/50-pg-tests/30-timeline-run2.tsv, capture/lab/X-remote-store-pg/50-pg-tests/33-probe.tsv, capture/lab/X-remote-store-pg/50-pg-tests/33-probe-run2.tsv, capture/lab/X-remote-store-pg/50-pg-tests/37-follow-up.txt, capture/lab/X-remote-store-pg/50-pg-tests/41-x-run-recovery.txt, capture/lab/X-remote-store-pg/50-pg-tests/42-x-run-router-restart.txt, capture/lab/X-remote-store-pg/50-pg-tests/47-worker-cache-lines.txt