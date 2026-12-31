# Request parking

> Cuando ningún worker tiene espacio, el router sostiene una petición hasta 5 segundos y reintenta el resume antes de responder 503.

Veinte usuarios abren una sesión en el mismo segundo, y tu pool tiene espacio para dieciséis actores. Cuatro peticiones no tienen worker. Necesitas saber si esos cuatro usuarios ven un error al instante, una demora, o un error después de una demora. La respuesta son las tres, y el router decide cuál.

Al terminar esta sección puedes predecir qué ve un cliente cuando un pool está lleno. También puedes distinguir los dos textos de 503 de capacidad y elegir un timeout de cliente.

## Qué hace el router cuando un pool está lleno

Cada petición a un actor pasa por `atenet-router`, y el router llama a `ResumeActor` por ella. Si el actor está suspendido, `ate-api-server` debe encontrar un worker con espacio. Cuando ningún worker tiene espacio, la llamada falla con el código gRPC `ResourceExhausted` y el texto `no worker has room for the actor`.

**Petición en parking:** una petición que el router mantiene abierta mientras reintenta el resume del actor.

El router no devuelve esa falla al instante. Pone la petición en parking y vuelve a intentar. Cinco reglas deciden qué pasa después {{code}}:

- **Retry.** El primer retry viene después de 100 ms. Cada demora posterior es 1.1 veces más larga, con una pequeña parte aleatoria.
- **Presupuesto.** El router deja de reintentar después de 5 segundos, el valor de `--parked-request-budget`. Luego el cliente recibe el 503.
- **Un presupuesto por actor.** Las peticiones para el mismo actor comparten una llamada de resume y un reloj de presupuesto. Una petición que se une tarde puede fallar después de menos de 5 segundos.
- **Límite.** Máximo 1,024 peticiones pueden estar en parking al mismo tiempo, el valor de `--parked-request-max`. Una petición toma un lugar solo cuando su primer intento de resume ha fallado y comienza a esperar. Cuando ningún lugar está libre, el router descarta la petición después de ese intento, con un 503. El cuerpo es `actor "<atespace/name>" unavailable: router at capacity`.
- **Sin cancelación.** Un resume que ya empezó cuando termina el presupuesto no se cancela. El router espera su resultado, así que una petición puede ser servida después de más de 5 segundos.

Fija `--parked-request-max=0` para apagar el parking. Entonces un pool lleno devuelve el 503 al instante.

La instalación no fija ninguna de estas flags, así que aplican los defaults. Los argumentos de nuestro router lo muestran.

```listing
title: los argumentos del router en nuestra instalación
source: capture/lab/I-capacity/17-router-args.txt
lang: text
note: Los argumentos entre el modo y la demora de drain están recortados. Ninguna flag que empiece con --parked-request está presente.
---
atenet-router router --mode=ingress --namespace=ate-system … --drain-delay=13s --ingress-allowed-spiffe-ids=spiffe://cluster.local/ns/ate-system/sa/atenet-client --preview=
```

## Qué pone el router en parking, y qué no

El parking es para condiciones que pueden terminar sin ayuda. El router devuelve todo otro error al instante {{docs}}.

| Resultado del resume | Qué hace el router | Qué ve el cliente |
|---|---|---|
| el actor está en ejecución | enruta la petición | la respuesta del actor |
| ningún worker tiene espacio | hace parking y reintenta | la respuesta, o 503 después del presupuesto |
| `ate-api-server` está unavailable | hace parking y reintenta | la respuesta, o 503 después del presupuesto |
| hay otro resume del mismo actor activo | reintenta | la respuesta |
| el actor está `ACTOR_STATE_CRASHED` | devuelve el error | 503 al instante |
| el actor no existe | devuelve el error | 404 al instante |

La tercera fila importa durante un rollout de `ate-api-server`. Un reinicio corto del control plane se convierte en una demora para el cliente y no en un error. [Cuando una dependencia está caída](#s-when-a-dependency-is-down) muestra el límite de esa protección.

La quinta fila es por qué un 503 después de 5 segundos y un 503 después de 60 ms son problemas distintos. Un 503 lento con el texto `no worker has room` significa que el pool es demasiado pequeño. Un 503 lento con solo la palabra `unavailable` significa que el router no recibió respuesta de `ate-api-server`. Un 503 rápido con el texto `AssignWorker prerequisite not met` significa que el actor está crashed, y [CRASHED y RevertActor](#s-crashed-and-revertactor) tiene la reparación.

## Una petición, tres resultados

El demo de parking de Substrate crea un pool de dos workers, con espacio para un actor cada uno. Cuatro actores llamados `p1` a `p4`. Enviamos una petición a `p1` y a `p2`, así que ambos workers estaban ocupados. Luego enviamos una petición a `p3` dos veces.

```figure
id: fig-4-4
kind: timeline
title: peticiones a un pool lleno contra el presupuesto de parking de 5 segundos
claim: Una petición en parking se sirve cuando un worker queda libre dentro del presupuesto de 5 segundos, y recibe un 503 cuando ninguno lo queda.
caption: Cada barra corre desde el inicio de una petición hasta su respuesta, y cada punto es una petición. El verde es un 200 y el rosa es un 503. La marca violeta es el momento en que el suspend de p1 liberó un worker. La barra punteada es el run de carga, con su promedio y su petición servida más lenta. De capture/lab/summary/parking-x86.json y capture/lab/I-capacity/01-unplanned-full-pool-503.tsv.
```

```listing
title: p3 falla, luego p3 es servido después de una espera
source: capture/lab/I-capacity/13-parking-trace.tsv
lang: text
note: El encabezado y las primeras dos filas están recortados. Las columnas son tiempo, evento, código HTTP, segundos, y cuerpo. La última fila tiene el tiempo de inicio de su petición, así que ordena antes del suspend.
---
2026-11-12T11:32:40.522Z	p3-no-free-worker	503	5.059628	actor ate-demo-parking/p3 unavailable: no worker has room for the actor
2026-11-12T11:32:45.600Z	p3-request-start	parked while pool is full
2026-11-12T11:32:47.970Z	suspend-p1-done	freed a worker 2 s after p3 request started
2026-11-12T11:32:45.603Z	p3-served-after-park	200	2.647469	preserved memory count: 1 | preserved file counter: -1 | preserved rootfs counter: 1
```

La primera petición a `p3` no encontró worker durante todo el presupuesto. La segunda empezó igual. Dos segundos dentro de su espera suspendimos `p1`, y eso liberó un worker. El siguiente retry del router encontró el worker, `p3` se restauró ahí, y el cliente recibió su respuesta.

**Medimos** la espera en un pool lleno en el guest de servidor x86 (24 vCPU, 47 GB, KVM anidado, dataplane Envoy). Nueve peticiones que no encontraron worker devolvieron cada una 503 después de 5.05 a 5.06 segundos. La petición para la que liberamos un worker devolvió 200 después de 2.65 segundos. El suspend de `p1` terminó 2.37 segundos dentro de esa espera. El router luego necesitó unos 0.3 segundos para reintentar, restaurar al actor, y enrutar la petición. Ese último número viene de una sola ejecución.

El cuerpo del 503 lento es siempre el mismo texto, con el atespace y el nombre del actor en él:

```listing
title: el 503 de un pool lleno
source: capture/lab/I-capacity/01-unplanned-full-pool-503.tsv
lang: text
note: Una celda de la primera fila fallida.
---
actor lab-c/b0-5 unavailable: no worker has room for the actor
```

## Treinta segundos con cuatro actores en dos workers

El demo tiene un script de carga. Envía peticiones a los cuatro actores durante 30 segundos y suspende cada actor después de su respuesta. Dos workers sirven cuatro actores, así que la mitad de las peticiones debe esperar un suspend.

```listing
title: el resultado del script de carga
source: capture/lab/I-capacity/16-load-30s.log
lang: text
note: Las líneas antes de los resultados están recortadas.
---
==> results
    total requests : 92
    200 OK         : 90
    503 unavailable: 2
    other          : 0
    200 latency    : avg 0.847s, slowest 4.269406s  <- parked requests sit here
```

**Medimos** esta ejecución de carga en el mismo guest de servidor x86, una ejecución de 30 segundos, 92 peticiones. El router sirvió 90 peticiones y devolvió 503 para 2. Las peticiones servidas tomaron 0.85 segundos en promedio, y la más lenta tomó 4.27 segundos. Una petición a un worker libre en el mismo pool tomó unos 0.35 segundos.

Lee esos números juntos. El parking convirtió un pool que era dos veces demasiado pequeño en un servicio que respondió el 98% de las peticiones. Lo hizo con latencia. La petición promedio tomó más del doble de tiempo que una petición a un worker libre. La más lenta tomó doce veces más. Dos peticiones aún fallaron, en un demo que estaba armado para mostrar el parking en su mejor momento.

## Una ráfaga de resumes

El demo envía sus peticiones una tras otra. Una ráfaga real llega en un instante, así que probamos eso. El pool tenía dos workers con espacio para 16 actores de 1 CPU. Suspendimos n actores de 50 MiB cada uno y enviamos una petición a cada uno en el mismo instante, cinco rondas por cada n.

```figure
id: fig-4-4b
kind: chart
title: tiempo de resume contra el número de resumes en el mismo instante
claim: Dieciséis resumes en el mismo instante tomaron 0.37 segundos cada uno en la mediana, contra 0.23 segundos para un resume solo.
caption: Cada punto es una petición a un actor suspendido, y la línea une las medianas de cada nivel. El eje horizontal se duplica en cada paso. Los números grises son las peticiones que devolvieron 200. La línea punteada marca 0.5 segundos. Medido en el guest de servidor x86. De capture/lab/summary/validation-parallel-x86.json.
```

| Resumes en el mismo instante | Peticiones | Devolvieron 200 | Mediana | La más lenta |
|---|---|---|---|---|
| 1 | 5 | 5 | 0.23 s | 0.24 s |
| 2 | 10 | 10 | 0.23 s | 0.24 s |
| 4 | 20 | 20 | 0.26 s | 0.31 s |
| 8 | 40 | 40 | 0.29 s | 0.33 s |
| 16 | 80 | 80 | 0.37 s | 0.45 s |

**Medimos** estas 155 peticiones en el guest de servidor x86 (24 vCPU, 47 GB, KVM anidado), con gVisor y el dataplane Envoy. Cada petición pasó por su propio `kubectl ate proxy`, y el tiempo es en el cliente. Las 155 devolvieron 200. Dieciséis resumes a la vez costaron 64 por ciento más por petición que un resume solo. `ate-api-server` no registró ninguna línea de error durante las ráfagas.

Así que el control plane no hizo cola a 16 resumes a la vez. Una ráfaga que cabe en el pool cuesta décimas de segundo, y ninguna petición espera el presupuesto.

Una ráfaga que no cabe se parte por el pool, sin ninguna petición en medio. Enviamos 32 peticiones en el mismo instante a 32 actores suspendidos, cuando el pool tenía 14 lugares libres.

**Medimos** esa ráfaga una vez, en el mismo guest. Catorce peticiones devolvieron 200, en una mediana de 0.37 segundos. Las otras 18 devolvieron 503 después de 5.11 a 5.15 segundos, con el texto `no worker has room for the actor`. En una segunda ráfaga de 32 suspendimos 16 actores 1.5 segundos dentro de la espera. Luego 21 de 32 peticiones devolvieron 200, la más lenta después de 2.69 segundos, y 11 devolvieron 503.

El pool tenía 14 lugares libres y no 16 por una razón que [la sección 3.5](#s-crashed-and-revertactor) explica. Dos actores cuyo proceso había salido aún estaban `ACTOR_STATE_RUNNING`, y cada uno sostenía una CPU.

## Un resume que toma más de 10 segundos

El presupuesto de parking no es el único reloj. Envoy espera un tiempo fijo a que el router decida a dónde va una petición. **El código** fija ese tiempo en el presupuesto de parking más 5 segundos {{code}}. Con el presupuesto por defecto eso es 10 segundos. Un resume que toma más recibe un 504 de Envoy, y el resume no se cancela.

**Medimos** esto en un segundo guest de servidor x86 (16 vCPU, 23 GB), en las ejecuciones de bucket de [la sección 8.1](#s-postgres-and-the-object-store). En 32 de 61 ciclos el resume tuvo que leer un snapshot grande desde un bucket lejano o lento. En cada uno de los 32, la primera petición devolvió 504 después de 10.05 s con el cuerpo vacío. El cliente envió la petición de nuevo cada segundo y no envió ningún otro comando. Cada uno de los 32 luego devolvió 200 con el conteo correcto. En el ciclo más lento el primer 200 vino después de 213 s y 19 peticiones.

El límite está en la decisión del router, y no en la petición completa. En una ejecución anterior, tres peticiones devolvieron 200 después de 10.09 a 10.87 s.

Un 504 después de 10 s tiene una segunda causa, y el estado del actor separa las dos. Durante un resume lento el actor lee `ACTOR_STATE_RESUMING`. Después de una caída de base de datos, un actor que leía `ACTOR_STATE_RUNNING` devolvió el mismo 504 en cada petición. [La sección 8.2](#s-when-a-dependency-is-down) tiene ese caso.

## Nuestra posición

El parking oculta una escasez corta. No agrega capacidad. Un pool que hace parking de peticiones todo el día es demasiado pequeño. Tus usuarios lo pagan con segundos en cada petición.

Tres cosas se siguen para tu cliente y tus alertas:

- **Timeout de cliente.** Permite al menos 10 segundos para una petición a un actor que puede estar suspendido. El presupuesto es de 5 segundos, y un resume que empezó tarde aún se completa. El dataplane Envoy termina la espera 5 segundos después del presupuesto {{docs}}.
- **Reintenta un 504 también.** Un 504 después de 10 segundos en una petición a un actor suspendido significa que el resume aún está trabajando. Envía la petición de nuevo después de una pausa, y no envíes un `revert`. Un revert de un actor en `ACTOR_STATE_RESUMING` se rechaza, como [la sección 8.2](#s-when-a-dependency-is-down) muestra.
- **Retry.** Reintenta un 503 con el texto `no worker has room` después de una pausa. No lo reintentes en un bucle cerrado, porque cada retry toma un lugar entre las peticiones en parking.
- **Alerta.** El router cuenta las peticiones en parking en la métrica `atenet.router.parking.active` y las peticiones sobre el límite en `atenet.router.parking.rejected` {{docs}}. Alerta cuando la primera se queda arriba de cero.

Toda esta sección es el dataplane Envoy, donde el proceso router de Substrate maneja cada petición. No vimos un 503 de un pool lleno en el dataplane agentgateway. La ejecución con kagent usa agentgateway, y sí llenó su único worker: 16 actores corrieron. Ocho de 24 turnos en paralelo esperaron y luego completaron. [Dimensionar un pool](#s-sizing-a-pool) tiene esa ejecución.

No probamos más de 1,024 peticiones en parking. Nuestras ráfagas a un pool lleno pararon en 32 peticiones, y cada petición tenía su propio `kubectl ate proxy`. Ráfagas posteriores de hasta 300 fueron a través del router ingress para liberar workers. Ninguna petición recibió el 503 de un pool lleno. [Dimensionar un pool](#s-sizing-a-pool) tiene esas.

El sitio del proyecto declara `500+/s` activaciones de suspend y resume. Un nodo nuestro completó 32 a 39 resumes por segundo con hasta 300 a la vez. Sirvió 600 de 600 a 300. [Dimensionar un pool](#s-sizing-a-pool) tiene las ejecuciones.

```takeaways
- Lee un 503 a los 5 segundos con el texto no worker has room. Es un pool demasiado pequeño.
- Lee el texto de un 503 rápido antes de actuar: nombra un estado crashed o un router lleno.
- Fija el timeout de cliente en 10 segundos o más para actores que pueden estar suspendidos.
- Alerta sobre atenet.router.parking.active, y agrega workers cuando se queda arriba de cero.
- Reintenta un 503 de capacidad con una pausa, nunca en un bucle cerrado.
- Tras un 504 a los 10 segundos en un resume, envía la petición de nuevo. El resume aún está trabajando.
```

Sources: capture/lab/summary/bursts-one-node-x86.json, capture/lab/summary/scale-x86.json, capture/lab/I-capacity/13-parking-trace.tsv, capture/lab/I-capacity/16-load-30s.log, capture/lab/I-capacity/17-router-args.txt, capture/lab/I-capacity/01-unplanned-full-pool-503.tsv, capture/lab/I-capacity/12-pool-spec.yaml, capture/lab/I-capacity/14-workers-full.txt, capture/lab/I-capacity/15-actors-after.txt, capture/lab/summary/parking-x86.json, capture/lab/summary/validation-parallel-x86.json, capture/lab/V-validation/03-parallel-resume/20-parallel.tsv, capture/lab/V-validation/03-parallel-resume/24-summary.tsv, capture/lab/V-validation/03-parallel-resume/10-parallel-first-run-n16-n32.tsv, capture/lab/V-validation/03-parallel-resume/11-workers-before-32.txt, capture/lab/V-validation/03-parallel-resume/12-ateapi-error-lines-during-bursts.txt, capture/lab/B-lifecycle/20-trace-ops.tsv, capture/lab/summary/kagent-turns-x86.json; cmd/atenet/internal/router/ingress/parking.go, cmd/atenet/internal/router/ingress/resumer.go, cmd/atenet/internal/router/cmd.go at v1.0.0; docs/concepts/request-parking.md and site/layouts/_shortcodes/home.html at v1.0.0., capture/lab/summary/remote-store-x86.json, capture/lab/X-remote-store-pg/22-store-cycles.tsv, capture/lab/summary/object-store-x86.json