# Upgrade, y un consejo que ya no funciona

> Ningún release anterior a 1.0.0 actualiza en el lugar, y la mayoría de las instrucciones de esos releases fallan en v1.0.0.

Buscas un error y encuentras un tutorial de hace tres meses. Su primer comando ejecuta un script que tu checkout no tiene. Su segundo comando pasa un flag que el CLI rechaza. El tutorial era correcto para v0.1.0. Agent Substrate cambió su instalador, su paquete de API, sus estados y su ruta de petición antes de 1.0.0. No conservó compatibilidad con las formas viejas.

Al terminar esta sección puedes traducir una instrucción vieja a la forma de v1.0.0. También puedes decir qué upgrades soporta el proyecto, y en qué orden se mueven los componentes.

## Instrucciones viejas, y lo que hacen ahora

La tabla lista cada instrucción vieja que encontramos en el árbol de v0.1.0 o en posts de esa época. La columna del medio es lo que pasa en v1.0.0. **El código** en los dos tags es la fuente de cada fila, excepto donde el texto dice que lo ejecutamos.

| Instrucción vieja | Qué pasa en v1.0.0 | Qué hacer |
|---|---|---|
| `hack/install-ate-kind.sh --deploy-ate-system` | El script no está en el repositorio. | Ejecuta `ate-setup deploy ate-system`, como muestra [la sección 2.1](#s-install-with-ate-setup). |
| `go run ./tools/setup-gcp bootstrap` | La herramienta no está en el repositorio. Se mudó a un repositorio separado para GKE. | Sigue [la sección 7.3](#s-substrate-on-gke). |
| `kubectl ate create actor --template-ref counter` | El flag no existe. | Usa `--template counter`. |
| `kubectl port-forward svc/atenet-router 8000:80`, luego un header `Host` | Nada escucha en el puerto 80. El router lee el header `ate-target-actor` y requiere un certificado de cliente. | Usa `kubectl ate proxy actor`, como muestra [la sección 2.3](#s-your-first-actor-and-the-proxy). |
| `kubectl ate pause actor`, `PauseActor`, `ACTOR_STATE_PAUSED` | El comando, el método, y el estado no existen. | Usa `kubectl ate suspend actor`. |
| Un número de estado guardado, como 7 para crashed | Los números cambiaron. Crashed es 5, deleting es 6, y reverting es 7. | Guarda el nombre del estado, nunca el número. |
| `apiVersion: ate.dev/v1alpha1` en un WorkerPool | El CRD sirve `v1` únicamente, sin conversión. El apply falla. | Escribe `ate.dev/v1`. |
| Un import de Go de `pkg/proto/ateapipb` | El módulo es `go.ate.dev/substrate`, y el paquete es `api/ateapi/v1`. | Genera el cliente de nuevo desde el archivo proto de v1.0.0. |
| Una llamada gRPC a `/ateapi.Control/GetActor` | El servicio es `substrate.ateapi.v1.Control`. El nombre de método viejo no llega a nada. | Usa un cliente construido desde el archivo proto de v1.0.0. |
| Los campos de template `snapshotsConfig.onPause` y `sandboxConfig` | Los campos no existen. Un template tiene `snapshotConfig.preferredFidelity`, y la sandbox class viene del WorkerPool. | Escribe el template como muestra [la sección 3.1](#s-actortemplate-and-the-golden-snapshot). |
| Un template sin resource limits | La API requiere `cpuMillicores` y `memoryBytes` bajo `resources.limits`. | Fija ambos. |
| Un label de nodo `ate.dev/substrate-version` | Nada lee el label. | Remueve el paso. |
| El flag del instalador `--cordon-control-plane` | El flag es `--cordon-system-infra-components`, y el label del nodo cambió con él. | Usa el flag nuevo y el label `ate.dev/workloadType=ate-system-infra`. |

Dos filas merecen más que una celda.

**La ruta de petición cambió por seguridad.** En v0.1.0 cualquier pod que llegara al Service del router podía llamar a cualquier actor con un header `Host`. En v1.0.0 el router pide un certificado de cliente y comprueba su identidad contra una allowlist. Sondeamos los puertos viejos en ambos dataplanes. En agentgateway, los puertos 80 y 8081 rechazaron la conexión. En Envoy no están en el Service, y la conexión hizo timeout.

Los dos dataplanes difieren en lo que listan. Con Envoy, el Service del router tiene los puertos 443 y 8444 únicamente. El overlay de agentgateway agrega los puertos 80 y 8081 al Service y a la NetworkPolicy {{code}}. Nada escuchaba detrás de ellos en nuestra instalación. La configuración del gateway que instaló `ate-setup` declaraba los puertos 8443 y 8444 únicamente, y el proceso agentgateway escuchaba en esos dos {{run}}. Así que en agentgateway el Service lista dos puertos que rechazan cada conexión.

Su quinto puerto es diferente: el puerto de stats 15020 respondió `/metrics` a un pod en otro namespace, sin credenciales. [El router y ingress](#s-the-router-and-ingress) tiene la tabla de puertos y esa nota.

Un tutorial que termina con un `curl` simple al router no puede funcionar. No busques un ajuste que traiga la ruta vieja de vuelta.

**La API renumberó sus estados.** Un nombre de estado en una respuesta es seguro. Un número en una columna de base de datos, un label de métrica o una alerta de antes de 1.0 nombra otro estado. Una regla vieja que pagina por el estado 7 pagina por un revert.

## Un consejo que está desactualizado de forma más silenciosa

Algunas afirmaciones no fallan con un error. Están mal, y el sistema corre.

| Afirmación | Dónde la leíste | Lo que encontramos |
|---|---|---|
| Substrate suspende a un actor que no tiene peticiones. | el quickstart en el tag, y muchos posts | Nada lo suspende. El llamador debe llamar a `SuspendActor`. |
| Un suspend regresa cuando el snapshot está seguro. | tutoriales para v0.1.0, donde era cierto | El valor por defecto es asíncrono. El snapshot está en un nodo primero. |
| El dataplane agentgateway acepta cualquier cliente. | una lectura de los manifests | El instalador siempre agrega la comprobación del certificado de cliente. |
| Un credential provider requiere el dataplane Envoy. | el texto de ayuda del flag del instalador | El instalador aceptó el provider con agentgateway, y la inyección funcionó. |
| Actualiza con `NEW_RELEASE=v0.4.2`. | el ejemplo en la página de upgrade en el tag | No existe v0.4.2, y la misma página excluye cada upgrade 0.x. |

**Medimos** las dos primeras filas en un guest de servidor x86 (24 vCPU, 47 GB, KVM anidado). Un actor sin peticiones por 900 s leyó RUNNING en 60 de 60 muestras. Después de un suspend por defecto, los snapshots de cuatro actores se quedaron en el estado pending. La subida terminó 5 min 1 s a 5 min 11 s después del suspend. [La sección 3.3](#s-suspendactor-and-resumeactor) y [la sección 3.4](#s-snapshot-fidelity-and-where-a-snapshot-lives) dan ambas ejecuciones completas.

**Nuestra posición:** fecha cada instrucción de Substrate antes de seguirla. Si el texto fue escrito antes de 2026-11-05, comprueba cada comando contra la salida de ayuda de v1.0.0 primero. El proyecto hizo sus mayores rupturas en las tres semanas antes del release. Un post de octubre puede estar igual de mal que uno de julio.

## Qué upgrades soporta el proyecto

La página de upgrade en el tag da cinco casos. La versión skew policy en que se apoya empieza en 1.0.0.

| De y a | Soportado | Qué hacer |
|---|---|---|
| Un patch posterior del mismo minor, como 1.0.0 a 1.0.2 | sí, y puedes saltar patches | Sigue los cuatro pasos abajo. |
| El minor siguiente, como 1.0 a 1.1 | sí | Sigue los cuatro pasos abajo. |
| Dos minors a la vez, como 1.0 a 1.2 | no | Actualiza a 1.1 primero. |
| Un major nuevo | no | Instala de nuevo. |
| Cualquier release 0.x a 1.0.0 | no | Instala de nuevo, con una base de datos nueva. |

La última fila tiene una causa dura. El proyecto unió todas sus migraciones de schema en un archivo el 2026-10-23, y `ate-api-server` rechaza un schema que no tiene versión. Una base de datos de antes de esa fecha no se puede actualizar. Tus actores y sus snapshots de un cluster 0.x no se mueven a 1.0.0.

## El orden, y lo que ven los actores en ejecución

Los componentes se mueven en un orden fijo. Se permite que un componente esté un release más nuevo que los que le siguen. Nunca más nuevo que los que le preceden. [La Figura 8.4](#fig-8-4) muestra los cuatro pasos.

```figure
id: fig-8-4
kind: flow
title: los cuatro pasos de un upgrade soportado
claim: Solo el paso de worker termina actores en ejecución, y un actor tiene 30 minutos ahí solo si su proceso sobrevive SIGTERM.
caption: Lee de arriba abajo. Cada fila es un paso. La caja de izquierda sostiene los componentes que se mueven, y la caja de derecha dice qué ve un actor en ejecución. De la página de upgrade y la versión skew policy en v1.0.0.
```

1. `podcertificate-controller`, que firma los certificados que los componentes se muestran entre sí. Los actores en ejecución no ven nada.
2. `atelet`, un nodo a la vez. Los actores en ejecución siguen corriendo. En nuestras dos ejecuciones, los suspend y los resume en el nodo fallaron por 24 s y por 34 s.
3. Los workers. Cambias `spec.workerImage` de cada WorkerPool, y el pool reemplaza el 10 por ciento de sus workers en cada lote.
4. `ate-api-server` y `ate-idp-server`, luego los CRDs y `ate-controller`, luego el router y el egress gateway, luego el SandboxConfig, luego el resto del system bundle.

El paso 3 es el que te cuesta trabajo. Cada actor en un worker viejo recibe `SIGTERM`. La página de upgrade le da 30 minutos después de eso {{docs}}. Nuestra ejecución muestra que el tiempo existe solo si su proceso sobrevive la señal. Substrate no lo suspende en ese tiempo.

Si nada llama a `SuspendActor`, el actor se convierte en `ACTOR_STATE_CRASHED` y pierde su trabajo desde el último snapshot. Esta es la regla de suspend por inactividad otra vez: tu harness debe actuar sobre la señal. Una instancia spot da entre 15 segundos y dos minutos, nunca 30 minutos.

El paso 4 tiene una acción que no se puede deshacer. El primer pod nuevo de `ate-api-server` migra el schema de la base de datos, y un rollback deja el schema nuevo en su lugar. Toma un backup de la base de datos antes del paso 4. Puedes hacer rollback al release del que vienes y no más allá.

**Nuestra posición:** antes de cualquier upgrade de worker, detén peticiones nuevas y espera por las abiertas. Luego suspende cada actor con `--mode sync` tú mismo. Mantén las peticiones detenidas hasta que los workers sean reemplazados, porque una petición restaura un actor. Un suspend síncrono pone el snapshot en el bucket antes de regresar. Luego el paso 3 no encuentra actores en ejecución, y los 30 minutos no importan.

## Dos upgrades que ejecutamos: v1.0.0-rc.3 a v1.0.0

Aún no existe ningún release anterior soportado, porque la política empieza en 1.0.0. El registry tiene imágenes para tres release candidates y para v1.0.0, y para nada más viejo. Una instalación de v0.6.0 desde las imágenes de release falló con un 404 por su primera imagen. Así que instalamos v1.0.0-rc.3 y lo movimos a v1.0.0 por los pasos de arriba, dos veces, cada vez en un cluster nuevo. La política no cubre esta ruta, y los dos releases tienen la misma versión de schema. [La Figura 8.4b](#fig-8-4b) pone los pasos de ambas ejecuciones contra los flujos de petición.

```figure
id: fig-8-4b
kind: timeline
title: dos upgrades de v1.0.0-rc.3 a v1.0.0, contra los flujos de petición
claim: En ambos runs los suspend y los resume fallaron en el paso atelet, y un actor que sale con SIGTERM crashed al cambiar la imagen del worker.
caption: Lee cada panel de izquierda a derecha. La fila de arriba de un panel muestra cuándo corrió cada paso. Las filas abajo muestran cada petición de un flujo, verde para 200 y rosa para un fallo. El segundo run tenía un segundo actor en ejecución, que maneja SIGTERM. De capture/lab/summary/upgrade-x86.json y capture/lab/summary/upgrade-rerun-x86.json.
```

**Medimos** el primer upgrade en el guest de servidor x86 (24 vCPU, 47 GB, KVM anidado). Tenía un nodo kind y un pool de 8 workers. Tres flujos corrieron durante él. Uno suspendía y restauraba un actor sobre cada 3.5 s. Uno listaba los actores cada 2 s. Uno enviaba una petición por segundo a un actor `RUNNING`.

**Medimos** un segundo upgrade en el mismo guest, una vez, en un cluster nuevo con el Postgres incluido y un pool de 10 workers. Los flujos fueron los mismos, y el flujo de petición fue a dos actores `RUNNING`. El proceso de uno sale con `SIGTERM`, y el proceso del otro lo maneja.

| Paso | Segundos, primera ejecución | Segundos, segunda ejecución | Qué vio un cliente |
|---|---|---|---|
| 1, `podcertificate-controller` | 33.9 | 19.3 | nada |
| 2, `atelet` | 30.9 | 40.7 | 7 ciclos de suspend y resume seguidos fallaron sobre 24 s en la primera ejecución, y 10 sobre 34 s en el segundo. El suspend falló con `while getting atelet conn` o con `Unavailable` desde `atelet`, y la petición recibió 503 |
| 3, la imagen del worker del pool | 0.4 por el parche | 0.3 por el parche | el actor `RUNNING` que sale con `SIGTERM` crashed. En la primera ejecución respondió 503 desde los 1.2 s después del parche. En el segundo respondió 503 desde los 18 s, y estuvo en `ACTOR_STATE_CRASHED` en la muestra a los 22 s después del parche |
| 4a, `ate-api-server` y `ate-idp-server` | 28.4 | 45.3 | nada |
| 4b, los CRDs y `ate-controller` | 12.3 | 19.4 | nada |
| 4c, el router y el egress gateway | 21.8 | 40.7 | nada |
| 4d, el SandboxConfig | 18.7 | 3.6 | nada |
| 4e, el system bundle | 29.5 | 36.1 | nada |

En la primera ejecución, del paso 1 al final del paso 4e tomó 343 s. Eso incluye 160 s de vigilar el pool en el paso 3. El flujo de ciclos tuvo 103 ciclos buenos de 110, y los 7 fallos estaban todos en el paso 2. El flujo de lista recibió una respuesta 211 de 211 veces.

En la segunda ejecución ese tiempo fue 346 s, con 135 s del paso de worker dentro. El flujo de lista recibió una respuesta 199 de 199 veces. En ambas ejecuciones la versión de schema no cambió, y cada pod de Substrate corrió v1.0.0 al final.

Hicimos un actor de cada clase antes de cada upgrade y lo llamamos después de él.

| El actor antes del upgrade | Primera ejecución | Segunda ejecución |
|---|---|---|
| Suspendido con `--mode sync` en count 3 | 200, count 4 | 200, count 4 |
| Suspendido en el modo por defecto en count 3 | 200, count 4 | 200, count 4 |
| Suspendido en count 5, con un tag | 200, count 6 | 200, count 6 |
| Creado y nunca ejecutado | 200, count 1 | 200, count 1 |
| Un actor nuevo desde el golden snapshot que hizo el release candidate | 200, count 1 | 200, count 1 |
| Un actor nuevo desde el tag | 200, count 6 | 200, count 6 |
| `RUNNING` durante el paso 3, con un proceso que sale con `SIGTERM` | `ACTOR_STATE_CRASHED`. 368 de 469 peticiones recibieron 503. Un `revert` tomó 0.22 s, y el count volvió a 1 | `ACTOR_STATE_CRASHED`. 118 de 441 peticiones recibieron 503. Un `revert` tomó 0.22 s, y el count empezó de nuevo desde el golden snapshot |
| `RUNNING` durante el paso 3, con un proceso que maneja `SIGTERM` | no está en esta ejecución | 441 de 441 peticiones servidas. Un suspend de 0.62 s lo movió a un worker nuevo, y conservó su count |
| En el loop de suspend y resume durante el paso 3 | cada ciclo del paso 3 fue servido | `ACTOR_STATE_CRASHED` 15 s después del parche, cuando su suspend falló con `Unavailable` desde `atelet`. Se quedó crashed por 395 s, hasta nuestro `revert`. Una llamada se perdió |

Así que los snapshots, los tags, y el golden snapshot del release candidate funcionaron en v1.0.0 en ambas ejecuciones. Las pérdidas estaban en el paso 3. Un actor que sale con `SIGTERM` crashed cada vez. Un actor cuyo suspend estaba en progreso cuando su worker se fue crashed una vez, en la segunda ejecución. Nada lo reparó hasta que enviamos un `revert`.

### Los 30 minutos dependen del actor

La página de upgrade le da a cada actor en ejecución `SIGTERM` y luego 30 minutos {{docs}}. Nuestro actor en ejecución no consiguió 30 minutos. Su proceso sale con `SIGTERM`, así que el actor crashed en segundos.

**Medimos** esto en un segundo roll del mismo pool, ahora en v1.0.0, una vez. Corrieron dos actores. El proceso del primero sale con `SIGTERM`, y ese actor estuvo en `ACTOR_STATE_CRASHED` en la primera muestra, 5 s después del parche. El proceso del segundo maneja `SIGTERM` y sigue corriendo. Ese actor se quedó en `RUNNING` y respondió 36 de 36 peticiones en 175 s, mientras su pod worker estaba en `Terminating`.

Luego lo suspendimos con `--mode sync` en 0.64 s. Restauró en un worker nuevo, y su count continuó.

El segundo upgrade y el rollback abajo tuvieron cada uno los mismos dos actores, una vez. En ambos, el actor sin handler crashed, y el actor con handler sirvió cada petición y conservó su count después de un suspend. Así que el resultado se sostiene en todos nuestros rolls de un pool. Un actor sin handler crashed en 4 de 4, y un actor con handler sobrevivió en 3 de 3.

Así que la ventana existe solo para un actor cuyo proceso principal sobrevive `SIGTERM`. Un programa sale con esa señal a menos que tenga un handler.

Nuestras ejecuciones también mueven el suspend más temprano de lo que lo pone la página de upgrade. Los suspend y los resume fallaron por 24 s y por 34 s mientras `atelet` se reiniciaba en nuestro único nodo. Así que detén peticiones y suspende cada actor antes del paso 2, y restaura el tráfico después del paso 3. El actor que crashed en el loop muestra el costo de un suspend que aún está en progreso cuando el worker se va.

## Un rollback que ejecutamos: v1.0.0 a v1.0.0-rc.3

La página de upgrade da una frase para un rollback. Es la misma lista en reversa, desde el release viejo, y un actor que crashed vuelve a su último snapshot con `kubectl ate revert actor` {{docs}}.

**Medimos** un rollback, justo después del segundo upgrade, en el mismo cluster. Lo ejecutamos desde el checkout de v1.0.0-rc.3 con la configuración que guardamos antes del upgrade, en el orden inverso. Antes de que iniciara, hicimos revert al actor que había crashed en el loop. Los mismos tres flujos corrieron.

| Paso | Segundos | Qué vio un cliente |
|---|---|---|
| 4d, el SandboxConfig | 3.5 | nada |
| 4c, el router y el egress gateway | 23.3 | nada |
| 4b, los CRDs y `ate-controller` | 5.0 | nada |
| 4a, `ate-api-server` y `ate-idp-server` | 25.0 | nada |
| 3, la imagen del worker del pool, de vuelta a v1.0.0-rc.3 | 0.4 por el parche | el actor que sale con `SIGTERM` respondió 503 desde los 6.4 s después del parche, y 130 de 306 peticiones fallaron. Un `revert` tomó 0.21 s, y su count empezó de nuevo desde el golden snapshot. El actor con handler sirvió 306 de 306 |
| 2, `atelet` | 12.7 | un ciclo de suspend y resume falló |
| 1, `podcertificate-controller` | 3.7 | nada |

No ejecutamos el paso 4e en reversa. Después del rollback cada actor devolvió 200, y cada actor suspendido conservó su count. Cada imagen de Substrate era v1.0.0-rc.3, y la versión de schema no había cambiado. El flujo de lista recibió una respuesta 138 de 138 veces.

La reversión costó lo mismo que la actualización y el costo se concentró en el mismo paso. Como ambas versiones usan el mismo esquema, la prueba no muestra qué ocurre si cambia. Según la guía de actualización, la reversión conserva el esquema nuevo. En ese caso necesitas la copia de seguridad anterior al paso 4.

## Desde v0.6.0: ningún upgrade, y una reinstalación que necesita dos arreglos

El registry no tiene imágenes para v0.6.0, así que lo construimos desde su tag, en un cluster nuevo en el mismo guest, una vez. Su quickstart del README falló dos veces. El primer deploy paró al instante.

```listing
title: el comando de instalación del README de v0.6.0
source: capture/lab/Y-reruns-rollback-scale/40-v060/00-install/20-deploy-ate-system.log
lang: text
note: La última línea útil de la salida.
---
Error: at least one of ATE_INGRESS_ALLOWED_SPIFFE_IDS, config.ingressAllowedSPIFFEIDs or --ingress-allowed-spiffe-ids must be set, got none
```

Con una identidad de ingress agregada, el deploy tomó 278 s. El comando del README para la demo, `deploy demo-counter`, imprimió la ayuda y devolvió 0, y `deploy demo counter` funcionó. Luego el README envía una petición a través del puerto 80 del router, y el port-forward falló con `Service atenet-router does not have a service port 80`. Así que ninguna petición llegó a los cuatro actores que hicimos en v0.6.0 por la ruta del README.

Luego ejecutamos el instalador de v1.0.0 en ese cluster, como un upgrade directo. Paró en 3 s.

```listing
title: un upgrade directo de v0.6.0 a v1.0.0
source: capture/lab/Y-reruns-rollback-scale/40-v060/20-direct-upgrade/10-deploy.log
lang: text
note: La línea de error está cortada después de la primera frase.
---
[step]: deploy_crds
[step]: images: pre-built from ghcr.io/agent-substrate/substrate, tag v1.0.0
…
Error: while applying customresourcedefinition/csidriverconfigs.ate.dev: CustomResourceDefinition.apiextensions.k8s.io "csidriverconfigs.ate.dev" is invalid: status.storedVersions[0]: Invalid value: "v1alpha1": missing from spec.versions …
```

El sistema de v0.6.0 siguió corriendo. El CLI de v1.0.0 no podía hablar con él: `unknown service substrate.ateapi.v1.Control`. Las peticiones a través de `kubectl ate proxy` de v1.0.0 aún llegaban a tres de los cuatro actores, en el sistema viejo. La página de upgrade de v0.6.0 dice instalar de nuevo, así que hicimos eso en el mismo cluster.

| Paso | Resultado |
|---|---|
| `ate-setup delete all` de v1.0.0 | hecho en 346 s. Removió cada namespace y volumen de Substrate |
| deploy v1.0.0 | falló en 1 s, en la versión almacenada del CRD `sandboxconfigs.ate.dev`. Ese CRD se quedó en deletion, porque el SandboxConfig `gvisor-default` conservaba el finalizer `sandboxconfig.ate.dev/workerpool-protection` y su controller ya no estaba |
| remueve el finalizer, deploy de nuevo | falló después de 157 s. `atelet` paró con `image cache at "/var/lib/ate/image-cache" has layout version "2" and this atelet supports "3"` |
| borra esa carpeta en el nodo, deploy de nuevo | hecho en 30 s |

El sistema nuevo no tenía actor y no tenía atespace. Nada de lo que hicimos en v0.6.0 sobrevivió.

**Nuestra posición:** no muevas un cluster 0.x a 1.0. Instala 1.0 en un cluster nuevo, crea tus templates de nuevo, y mueve el tráfico. Si debes reusar el cluster, planea el finalizer y el image cache, y un sistema vacío al final.

## Lo que viene

Ejecutamos dos upgrades y un rollback, cada uno una vez, en un nodo, y ambos upgrades empezaron desde un release candidate. Desde v0.6.0 no encontramos ninguna ruta que conserve un actor. La próxima edición agrega un upgrade entre dos releases soportados y un rollback que cruza un cambio de schema. También agrega upgrades en más de un nodo, con la clase microVM, y con un Postgres fuera del cluster.

Un release nuevo de kagent, v1.0.1, apareció el día de nuestra ejecución con kagent. Todos nuestros resultados de kagent son de v1.0.0.

```takeaways
- Revisa la fecha de un tutorial de Substrate, y desconfía de cualquier cosa escrita antes de 2026-11-05.
- Instala 1.0 en un cluster nuevo para moverte desde cualquier release 0.x, porque ningún actor sobrevive.
- Guarda los nombres de estado del actor, nunca los números.
- Detén peticiones y suspende cada actor con `--mode sync` antes del paso `atelet` de un upgrade.
- Maneja `SIGTERM` en el proceso del actor, o cada roll de los workers crashed al actor.
- Toma un backup de la base de datos antes del paso de API server de un upgrade.
- Actualiza un minor release a la vez, en el orden de componentes documentado.
```

Sources: capture/lab/summary/upgrade-x86.json, capture/lab/summary/upgrade-rerun-x86.json, capture/lab/summary/v060-x86.json, capture/lab/U-pg-upgrade-scale/30-upgrade-v1.0.0-rc.3/20-upgrade/00-timeline-steps.tsv, capture/lab/U-pg-upgrade-scale/30-upgrade-v1.0.0-rc.3/20-upgrade/02-cycle-stream.tsv, capture/lab/U-pg-upgrade-scale/30-upgrade-v1.0.0-rc.3/30-after/10-actors-after.txt, capture/lab/U-pg-upgrade-scale/30-upgrade-v1.0.0-rc.3/40-worker-roll-on-v1.0.0/10-watch.tsv, capture/lab/U-pg-upgrade-scale/30-upgrade-v0.6.0/00-install-v0.6.0/51-ghcr-release-tags.txt, capture/lab/U-pg-upgrade-scale/30-upgrade-v0.6.0/00-install-v0.6.0/20-deploy-ate-system.log, capture/lab/Q-network/m-router-ports/agentgateway/10-port-probes.tsv, capture/lab/Q-network/m-router-ports/envoy/10-port-probes.tsv, capture/lab/Q-network/m-router-ports/agentgateway/11-port-probes-supplement.txt, README.md, the ActorState enum and the CLI at v0.1.0 and at v1.0.0 (the old and new commands); cmd/kubectl-ate/internal/cmd/actor.go, api/ateapi/v1/ateapi.proto, manifests/ate-install/generated/ate.dev_workerpools.yaml, cmd/ate-setup/commands.md and go.mod at v1.0.0; docs/guides/upgrade.md, docs/reference/version-skew-policy.md, docs/dev/postgresql-schema-evolution.md and docs/get-started/quickstart.md at v1.0.0; capture/lab/B-lifecycle/10-trace.tsv, capture/lab/D-durability/10-watch-part1.tsv, capture/lab/G-dataplane/envoy/ingress-auth/, capture/lab/G-dataplane/agentgateway/ingress-auth/, capture/lab/G-dataplane/02-agentgateway-without-ingress-allowlist/, capture/lab/F-egress/agentgateway/20-results.txt, capture/lab/summary/failures-x86.json, capture/lab/summary/timers-x86.json, capture/lab/G-dataplane/agentgateway/06-services.txt, capture/lab/G-dataplane/agentgateway/11-listening.txt, capture/lab/G-dataplane/agentgateway/10-atenet-router-agentgateway-config.yaml, capture/lab/G-dataplane/envoy/06-services.txt; manifests/ate-install/atenet-router.yaml and manifests/ate-install/components/agentgateway/kustomization.yaml at v1.0.0.