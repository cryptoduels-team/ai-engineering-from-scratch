# Un suspendedor por inactividad

> Un proxy pequeño que registra la última petición de cada actor y llama a SuspendActor después de 30 segundos de quietud ejecutó tres actores en espacio para dos.

Instalaste Substrate porque la mayoría de tus agentes esperan la mayor parte del tiempo. Luego miras el pool, y cada actor que alguna vez recibió una petición sigue en ejecución. Nada los suspendió, porque nada en Substrate v1.0.0 hace eso. La pieza que falta te toca escribirla, y es pequeña.

Al terminar esta sección puedes ejecutar un programa que suspende actores inactivos. También puedes decir qué señal usa, qué cuesta a cada cliente, y dónde se detiene el diseño.

## Qué señal dice que un actor está inactivo

**Idle suspender:** un programa fuera de Substrate que decide cuándo un actor ha tenido suficiente tiempo sin trabajo, y llama a `SuspendActor` por él.

La parte difícil es la señal. Buscamos una en el lado del servidor y no encontramos ninguna que encaje.

| Señal candidata | Dónde está | Por qué no encaja |
|---|---|---|
| las métricas de petición del router | `atenet.router.route.duration` | Los nombres de actor no se permiten como labels de métrica, así que no puede decir qué actor está en quietud {{docs}} |
| el evento de uso de cada actor | `ate.actor.usage_sampled` | Reporta tiempo de CPU y memoria una vez por minuto, y mide trabajo, no peticiones {{docs}} |
| el registro del actor | `kubectl ate get actor` | Tiene un estado y una hora de actualización, y ninguna hora de la última petición |

Así que el suspendedor tiene que ver las peticiones él mismo. Se sienta en la ruta del tráfico, y la hora de la última petición es un valor en su propia memoria.

```figure
id: fig-9-1
kind: flow
title: el suspendedor por inactividad en la ruta de petición
claim: El suspendedor reenvía cada petición, guarda la hora de la última para cada actor, y llama a SuspendActor cuando un actor está en quietud.
caption: Lee de izquierda a derecha para una petición, y de arriba abajo para el suspend. La tabla en el medio es el único estado del suspendedor. De capture/demos/idle-suspender/suspender.py.
```

## El programa

La demo es un archivo Python de 125 líneas sin dependencias. Inicia un `kubectl ate proxy actor` para cada actor que nombres. Escucha en un puerto y reenvía `/<actor>/<path>` al proxy de ese actor.

```bash
python3 suspender.py --atespace demo-idle --idle 30 --listen 8080 busy bursty rare
curl http://127.0.0.1:8080/busy/
```

Un loop toma la decisión una vez por segundo. Un actor está pendiente cuando está en ejecución, no tiene petición abierta, y terminó su última petición hace al menos `--idle` segundos.

```python
due = [name for name, actor in actors.items()
       if actor["running"] and actor["open"] == 0 and now - actor["last"] >= args.idle]
for name in due:
    done, seconds = cli("suspend", "actor", name)
```

Una petición que llega durante un suspend espera hasta que el suspend termina. El suspendedor nunca restaura un actor. La siguiente petición va al router como antes, y el router restaura al actor. El archivo completo está en [la carpeta del suspendedor por inactividad](manuals/agent-substrate-101/capture/demos/idle-suspender).

## Diez minutos con tres actores y espacio para dos

El pool en la grabación tiene un worker con dos CPUs, y cada actor pide una CPU. Así que dos actores pueden correr a la vez. Creamos tres, y enviamos a cada uno un patrón de tráfico diferente.

- `busy` recibe una petición cada 5 segundos.
- `bursty` recibe cinco peticiones en 5 segundos, y luego nada por 145 segundos.
- `rare` recibe una petición después de 60 segundos y una después de 400 segundos.

```listing
title: los primeros dos minutos del log del suspendedor
source: capture/lab/N-demos/idle-suspender/suspender.tsv
lang: text
note: El inicio, el primer suspend, la primera petición al tercer actor, y su suspend. Las líneas de peticiones cálidas entre ellas están recortadas.
---
2026-11-12T12:50:05	watch	busy	port=18080	running=False
2026-11-12T12:50:05	watch	bursty	port=18081	running=False
2026-11-12T12:50:06	watch	rare	port=18082	running=False
2026-11-12T12:50:09	listen	http://127.0.0.1:8080/<actor>/<path>	idle=30s
2026-11-12T12:50:13	request	bursty	200	0.443	resumed
2026-11-12T12:50:13	request	busy	200	0.487	resumed
2026-11-12T12:50:14	request	bursty	200	0.063	warm
…
2026-11-12T12:50:44	request	busy	200	0.069	warm
2026-11-12T12:50:49	suspend	bursty	idle=31s	0.386	ok
2026-11-12T12:50:49	request	busy	200	0.063	warm
…
2026-11-12T12:51:09	request	busy	200	0.065	warm
2026-11-12T12:51:13	request	rare	200	0.242	resumed
2026-11-12T12:51:15	request	busy	200	0.062	warm
…
2026-11-12T12:51:40	request	busy	200	0.058	warm
2026-11-12T12:51:44	suspend	rare	idle=31s	0.349	ok
2026-11-12T12:51:45	request	busy	200	0.065	warm
```

Lee el quinto campo de cada línea de petición. La palabra `resumed` marca una petición que encontró al actor suspendido. A las 12:50:49 el suspendedor suspendió `bursty` después de 31 segundos de quietud. Eso liberó uno de los dos lugares. A las 12:51:13 llegó la primera petición para `rare`, y el router lo restauró en el lugar libre en 0.24 segundos.

```figure
id: fig-9-1b
kind: timeline
title: tres actores comparten dos lugares por diez minutos
claim: Las 140 peticiones devolvieron 200, y el worker sostuvo un actor en 38 de 58 muestras en lugar de los tres que tenían tráfico.
caption: Cada fila es un actor. Una banda verde es el tiempo que el actor corrió, un punto es una petición, y una marca ámbar es un suspend por el suspendedor. La fila de arriba es la CPU que el worker tenía reservada. De capture/lab/summary/demos-x86.json.
```

**Medimos** este run en un segundo guest de servidor x86 (16 vCPU, 31 GB), con el suspendedor en el mismo guest que el cluster. En 10 minutos los tres actores recibieron 140 peticiones, y las 140 devolvieron 200.

| Resultado | Valor |
|---|---|
| peticiones que encontraron al actor suspendido | 7 de 140 |
| tiempo de esas peticiones, después de las dos primeras | 0.24 a 0.26 s |
| tiempo de una petición a un actor en ejecución, mediana | 0.06 s |
| suspends por el suspendedor | 7, cada uno 0.33 a 0.39 s en el CLI. Seis vinieron en los 10 minutos, y el séptimo vino 10 min 34 s después del inicio |
| CPU reservada en el worker, media de 58 muestras | 1,345 de 2,000 millicores |

Las dos primeras peticiones restauradas tomaron 0.44 y 0.49 segundos, porque dos actores iniciaron en el mismo segundo. Un cliente que se encuentra con un actor suspendido paga unos 0.2 segundos más que una petición cálida para este actor pequeño. [SuspendActor y ResumeActor](#s-suspendactor-and-resumeactor) muestra cómo crece ese costo con la memoria.

## El mismo tráfico sin el suspendedor

Ejecutamos los primeros dos minutos de nuevo con el suspendedor en modo `--dry-run`. Reenvía peticiones y registra cada decisión, y no suspende nada.

```listing
title: la petición al tercer actor sin el suspendedor
source: capture/lab/N-demos/idle-suspender/requests-without-suspender.tsv
lang: text
note: El encabezado y la una línea para el actor llamado rare.
---
ts	actor	http	seconds	body
…
2026-11-12T13:05:30.579Z	rare	503	5.054876	actor demo-idle/rare unavailable: no worker has room for the actor
```

Después de 60 segundos ambos lugares seguían ocupados por `busy` y `bursty`, y `bursty` llevaba 55 segundos en quietud. La petición para `rare` esperó el presupuesto de parking de 5 segundos y devolvió 503. [Request parking](#s-request-parking) explica esa espera.

## Límites del diseño

- **Solo ve su propio tráfico.** Una petición que llega al router de otra forma no reinicia el timer. Envía todo el tráfico a través del suspendedor, o el suspendedor detiene a un actor que está en uso.
- **Inactivo significa ninguna petición, no ningún trabajo.** Un actor que calcula después de responder parece inactivo. Los eventos de uso pueden cubrir ese caso, con un retraso de un minuto.
- **Un proceso sostiene el estado.** Un reinicio olvida las horas de las últimas peticiones. La demo luego lee el estado de cada actor y reinicia sus timers.
- **Una petición puede llegar durante un suspend.** La demo retiene una petición nueva hasta que termina su llamada de suspend, y luego la reenvía. Tu propio suspendedor necesita la misma regla para cada actor. Una petición que llega al router de otra forma aún recibe un 503.
- **La demo usa el CLI.** Cada suspend inicia un proceso y usa la identidad compartida del CLI.

## Qué cambiar para producción

Ejecuta el suspendedor dentro del cluster, junto al router. Dale un certificado de cliente con una identidad en la allow list de ingress, y deja que llame a `ate-api-server` con su propia identidad. Luego ya no necesita el API server de Kubernetes por cada petición.

Elige el tiempo de inactividad desde el costo de resume de tu actor. Con un resume de 0.25 segundos, 30 segundos de tiempo de inactividad es seguro. Con un resume de 5 segundos, un tiempo de inactividad corto hace esperar a muchos usuarios, y uno largo mantiene los workers llenos.

Suspende en el modo asíncrono por defecto, como hace la demo. Luego lee [Fidelidad del snapshot, y dónde vive un snapshot](#s-snapshot-fidelity-and-where-a-snapshot-lives) para saber qué cuesta una pérdida de nodo en los primeros 5 minutos.

```takeaways
- Pon un componente en la ruta de petición que registre la última petición de cada actor.
- Suspende un actor solo cuando no tenga petición abierta y lleve tu tiempo de inactividad en quietud.
- Envía todo el tráfico de actores a través de ese componente, o suspende actores que están en uso.
- Elige el tiempo de inactividad desde el tiempo de resume medido de tu propio actor.
```

Sources: capture/lab/N-demos/idle-suspender/suspender.tsv, capture/lab/N-demos/idle-suspender/requests-with-suspender.tsv, capture/lab/N-demos/idle-suspender/requests-without-suspender.tsv, capture/lab/N-demos/idle-suspender/capacity-requests-with-suspender.tsv, capture/lab/summary/demos-x86.json, capture/demos/idle-suspender/suspender.py, capture/demos/idle-suspender/run.sh, docs/metrics/registry/metrics.yaml at v1.0.0, docs/guides/observability.md at v1.0.0