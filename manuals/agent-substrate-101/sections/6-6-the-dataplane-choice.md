# La elección de dataplane: Envoy o agentgateway

> agentgateway hace el trabajo del dataplane Envoy en 38 MB y dos contenedores, pero guarda la llave de la CA de interceptación en el proceso que habla con actores.

El instalador tiene un flag, `--atenet-dataplane`, con dos valores y ningún consejo. Si instalas kagent, la elección ya está hecha por ti: ejecuta agentgateway. De cualquier forma ahora operas uno de dos proxies. No se comportan igual cuando una petición se rechaza o una regla se remueve.

Al terminar esta sección puedes elegir un dataplane para un cluster y dar la razón. También puedes decir qué pasa con una conexión abierta después de remover su regla.

## Un flag cambia ambos gateways

**Dataplane:** el software proxy dentro de los pods `atenet-router` y `atenet-egress`. El flag `--atenet-dataplane` toma `envoy`, el por defecto, o `agentgateway`. Un valor aplica a ambos pods.

La API de Substrate no cambia con el flag. Actors, políticas, y `kubectl ate` funcionan igual. Lo que cambia es el código que aplica una política.

En el dataplane Envoy, dos piezas de código de Substrate deciden. Un proceso de Substrate junto a Envoy autentica al actor, decide cada petición HTTP, y provee las reglas. Un módulo de Substrate que Envoy carga en su propio proceso decide las conexiones TLS por nombre de servidor. En el dataplane agentgateway, código de política dentro de agentgateway v1.7.0 lo hace {{code}}. Dos implementaciones de una política explican cada diferencia de esta sección.

Puedes cambiar un cluster en ejecución. Corre `deploy ate-system` de nuevo con los mismos flags y el nuevo valor.

**Medimos** el cambio de Envoy a agentgateway una vez, en un segundo guest de servidor x86 (16 vCPU, 23 GB). El comando tomó 32 s y salió con 0. Dos actores en ejecución se quedaron en `ACTOR_STATE_RUNNING` en sus workers a través del cambio. No enviamos peticiones durante esos 32 segundos, así que no podemos decir cuántas fallarían.

## La comparación completa

Capturamos el mismo inventario y ejecutamos las mismas sondas en cada dataplane, en un cluster.

| | dataplane Envoy | dataplane agentgateway |
|---|---|---|
| Contenedores en `atenet-router` | `atenet-router`, `envoy` | `agentgateway` |
| Contenedores en `atenet-egress` | `envoy`, `ext-proc`, `sdsmint` | `agentgateway` |
| Listeners del router | 8443, 8444 | 8443, 8444 |
| Puertos del Service del router | 443, 8444 | 443, 8444, 80, 8081, 15020 |
| Llamador sin certificado de cliente | conexión cortada | TLS alert `certificate required` |
| Llamador con una identidad que no está en la lista | TLS alert `certificate unknown` | conexión reseteada |
| Llamador con la identidad permitida | `200` en 443 y a través de 8444 | `200` en 443 y a través de 8444 |
| Actor desconocido, o sin header de routing | `404`, con la razón en el body | `404`, `ingress failed` |
| HTTP desde un actor sin política | conexión reseteada | `403`, `actor egress policy denied` |
| HTTP a un host fuera de la política | `403`, `egress denied` | `403`, `actor egress policy denied` |
| Certificado emitido | 20 minutos, sujeto vacío | año 1975 a 4096, la cadena tiene la CA |
| Llave privada de la CA de interceptación | solo en `sdsmint` | en el contenedor `agentgateway` |
| `securityContext` del contenedor | suelta todas las capabilities | sin fijar |
| Nivel de log de egress | por defecto | `RUST_LOG=debug` |
| Líneas de log de egress después del mismo script de prueba | 1,369 | 6,477 |
| Memoria inactiva, router y egress | unos 91 MB en 5 contenedores | unos 38 MB en 2 contenedores |
| Petición nueva después de remover una regla | rechazada después de 3 a 6 s | rechazada dentro de 1 a 2 s |

```figure
id: fig-6-6
kind: chart
title: memoria inactiva de cada dataplane, contenedor por contenedor
claim: El dataplane Envoy reparte su trabajo en cinco contenedores y 91 MB, y agentgateway usa dos contenedores y 38 MB, con la llave de la CA dentro.
caption: Cada barra es un dataplane, cada caja es un contenedor, y cada corchete es un pod. El ancho de una caja es la memoria inactiva de ese contenedor en MB, de una muestra poco después del inicio. El contorno pesado marca el contenedor que guarda la llave de la CA. De capture/lab/G-dataplane/envoy/13-crictl-stats-atenet.txt y capture/lab/G-dataplane/agentgateway/13-crictl-stats-atenet.txt.
```

**Medimos** memoria inactiva con una muestra por contenedor, poco después del inicio, en un segundo guest de servidor x86 (16 vCPU, 23 GB). Los cinco contenedores del dataplane Envoy tenían 25.6, 21.6, 22.8, 12.0, y 8.9 MB. Los dos contenedores de agentgateway tenían 19.9 y 17.8 MB. En ráfagas de hasta 300 resumes, el proceso Envoy del router usó 0.12 a 0.19 cores en promedio. No fijó la tasa, como muestra [la sección 4.5](#s-sizing-a-pool). No cargamos agentgateway, y no comparamos los dos dataplanes bajo carga.

Tres filas necesitan un comentario.

La fila de logs es un tema de volumen y de contenido. En nivel debug, agentgateway imprime los headers de cada petición. En nuestra ejecución enmascaró `authorization` y nunca imprimió un secret inyectado. Sí imprimió, en claro, un valor de header personalizado que envió el actor. Guarda esos logs con el mismo cuidado que los headers de petición.

La fila de `securityContext` está como la escribió el instalador. No intentamos agregar uno a los contenedores de agentgateway.

La última fila favorece a agentgateway, y la siguiente subsección la pone en contexto.

## Una conexión abierta vive más que su regla

Remueves un host de una política porque quieres que el actor deje de hablar con él. El gateway aplica la nueva política solo al trabajo nuevo. Este es un comportamiento conocido de v1.0.0 {{issue #3285}}, y ambos dataplanes lo tienen.

Dos mecanismos están detrás. El gateway guarda la política de un actor en una caché, 10 segundos por defecto en Envoy. Así que un cambio surte efecto tarde {{code}}. Y una decisión no se revisita: una decisión `http` o `https` vale para la petición. Una decisión `tlsPassthrough` vale para la conexión {{docs}}.

**Medimos** cada caso una vez para cada dataplane, en el segundo guest de servidor x86 (16 vCPU, 23 GB). El sondeo era cada 2 segundos aproximadamente. Cero es el momento en que regresó la actualización.

| Después de remover la regla | dataplane Envoy | dataplane agentgateway |
|---|---|---|
| Búsqueda DNS nueva del host | `NXDOMAIN` en la primera muestra, bajo 2 s | `NXDOMAIN` dentro de 3 s |
| Petición HTTP nueva a la IP conocida | `200` a 1 s y 3 s, `403` desde 6 s | `403` en la primera muestra, bajo 2 s |
| Conexión pass-through nueva | rechazada en la primera muestra, bajo 2 s | rechazada en la primera muestra, bajo 2 s |
| Respuesta HTTP que ya había comenzado | corrió hasta su fin, 39 s después de la remoción | corrió hasta su fin, 18 s después de la remoción |
| Segunda petición en una conexión pass-through abierta, 20 s después | `200` | `200` |
| Siguiente petición en una conexión HTTP/1.1 reusada de una regla `http` | `200` a 6.5 s, `403` desde 8.5 s | `403` desde la primera petición, a 0.8 s |
| Siguiente petición en una conexión HTTP/2 reusada de una regla `https` | `200` a 4.6 s, `403` desde 6.6 s | `403` desde la primera petición, a 0.7 s |

**Medimos** las dos últimas filas en una prueba posterior en la misma máquina virtual (16 vCPU, 23 GB). Probamos una vez cada combinación de plano de datos y protocolo. Un proceso curl del actor envió 20 solicitudes por la misma conexión, una cada 2 s. Retiramos la regla unos 13 s después del inicio. La hora de inicio de cada ejecución tiene una resolución de 1 s. Cada hora indicada en esas filas puede retrasarse hasta 1 s.

```figure
id: fig-6-6b
kind: timeline
title: después de remover una regla
claim: Ambos dataplanes rechazaron peticiones nuevas y peticiones en una conexión reusada dentro de 9 segundos, y ninguno cerró una respuesta abierta ni una conexión pass-through.
caption: Lee cada pista de izquierda a derecha, con la remoción en cero. Cada punto es una muestra, verde para servida y rosa para rechazada. Una barra es una conexión que estaba abierta antes de la remoción y aún llevaba datos. Los finales de 39 s y 18 s son los finales de nuestras respuestas de prueba, no un límite del gateway. De capture/lab/F-egress/envoy/20-results.txt, capture/lab/F-egress/envoy/40-supplement.txt, capture/lab/F-egress/agentgateway/40-supplement.txt, y capture/lab/summary/network-x86.json.
```

```listing
title: una conexión pass-through abierta a través de la remoción, dataplane Envoy
source: capture/lab/F-egress/envoy/40-supplement.txt
lang: text
note: La regla para example.org se removió a las 10:57:53. Ambas respuestas vinieron en una conexión TLS.
---
HTTP/1.1 200 OK
Date: Thu, 12 Nov 2026 10:57:50 GMT
HTTP/1.1 200 OK
Date: Thu, 12 Nov 2026 10:58:13 GMT
end=10:58:17
```

Los 39 s y los 18 s marcan los finales de nuestras respuestas de prueba. En ninguna ejecución el gateway terminó una conexión abierta, así que no tenemos un límite superior para darte. Un actor que mantiene una conexión pass-through abierta mantiene su acceso.

Una conexión reusada es un caso diferente, y no mantiene viva una regla removida. Bajo una regla `http` o `https`, ambos dataplanes comprueban la política por cada petición. La siguiente petición en la conexión abierta recibió `403`, por HTTP/1.1 y por HTTP/2. El retraso fue el mismo que para una petición nueva: unos 1 s en agentgateway, y 5 a 9 s en Envoy. Una conexión nueva después de la remoción falló antes, porque el nombre no resolvía.

```listing
title: una conexión HTTP/1.1 a través de la remoción, dataplane agentgateway
source: capture/lab/Q-network/h-keepalive/agentgateway/results.txt
lang: text
note: Las peticiones 6 a 9 de 20 en una conexión. El campo new_conns=0 y el mismo puerto local muestran que curl reusó la conexión. Las otras peticiones están recortadas.
---
200 http=1.1 new_conns=0 lport=50509 t=0.012208
200 http=1.1 new_conns=0 lport=50509 t=0.008836
403 http=1.1 new_conns=0 lport=50509 t=0.007677
403 http=1.1 new_conns=0 lport=50509 t=0.009808
…
```

Así que la regla es: una remoción detiene peticiones, y no detiene una respuesta que está en streaming ni una conexión pass-through. Remover una regla no es por tanto una forma de cortarle el paso a un actor de inmediato. Para una regla `http`, remueve la regla y después suspende al actor.

**Medimos** ese corte una vez en cada dataplane, en el mismo guest (16 vCPU, 23 GB). El actor tenía una respuesta HTTP abierta de un host que escribe un chunk por segundo. Un `suspend actor` asíncrono regresó en 0.64 s en agentgateway y en 0.54 s en Envoy. El upstream vio la conexión fuera 2.2 s y 1.3 s después de que comenzó la llamada de suspend. Escribe una vez por segundo, así que el cierre real puede ser hasta 1 s antes.

La conexión no vuelve. Después de un resume, ningún chunk nuevo llegó al actor. Los procesos curl seguían en la lista de procesos del actor, restaurados desde memoria con sockets que ya no funcionan. Una aplicación que suspendas debe poder reconectarse. Usamos una regla `http` en esta prueba. Una repetición con una conexión `tlsPassthrough` está planeada para la próxima edición.

## Nuestro veredicto

Elige Envoy, el por defecto, para un cluster donde los actores ejecutan código en que no confías y las políticas usan `https`. La razón es la llave de la CA. Envoy la mantiene lejos del proceso que analiza el tráfico de los actores. [La sección 6.4](#s-tls-interception) explica lo que esa llave puede hacer. Envoy también da mejores bodies de error en el router. Es el único dataplane que acepta el hook experimental para un filtro de egress extra {{code}}.

Elige agentgateway en tres casos. Ejecutas kagent, que lo instala. Ejecutas clusters pequeños donde importan 53 MB por cluster. O ya operas agentgateway y quieres conocer un proxy. [La sección 7.2](#s-agentgateway) cubre ese último caso.

Si eliges agentgateway, haz tres cosas. Limita quién puede leer Secrets en `ate-system` y quién puede abrir un shell en `atenet-egress`. Envía los logs de egress a un store con reglas de acceso. Y fija `RUST_LOG=info` en el Deployment de egress.

**Medimos** ese ajuste con 100 peticiones en cada nivel, en el mismo guest (16 vCPU, 23 GB), en una ejecución. En `debug`, el valor por defecto del instalador, el gateway escribió 4,380 líneas y 1,590,006 bytes. En 200 de esas líneas imprimió el valor de un header personalizado que envió el actor. En `info` escribió 100 líneas y 46,300 bytes, una línea por cada petición, y ningún valor de header. En `warn` no escribió ninguna línea. Todas las peticiones devolvieron 200 en cada nivel.

```bash
kubectl -n ate-system set env deploy/atenet-egress RUST_LOG=info
```

El comando reinicia el pod de egress. El instalador escribe `debug` de nuevo en su siguiente ejecución, así que el ajuste te toca conservarlo. El nivel de `atenet-router`, y si `info` registra lo suficiente para depurar una petición denegada, son comprobaciones para la próxima edición.

No elijas por velocidad. Una petición permitida tomó 0.037 s en Envoy y 0.035 s en agentgateway en nuestras sondas. Una petición cada una no prueba nada sobre carga.

```takeaways
- Elige Envoy cuando los actores ejecutan código no confiable y las políticas interceptan TLS.
- Elige agentgateway con kagent, o donde importen 53 MB menos de memoria por cluster.
- Trata los logs de egress de agentgateway como sensibles, porque guardan headers de petición.
- Busca ambos textos de error cuando una herramienta reporta una petición rechazada.
- No confíes en una regla removida para detener una respuesta en streaming o una conexión pass-through.
- Suspende al actor cuando deba dejar de hablar con un host ya, y espera sockets muertos tras un resume.
- Fija `RUST_LOG=info` en `atenet-egress` con agentgateway, y fíjalo de nuevo tras cada corrida del instalador.
```

Sources: capture/lab/summary/restore-limit-x86.json, capture/lab/G-dataplane/envoy/01-pods.txt, capture/lab/G-dataplane/envoy/03-containers-atenet-router.tsv, capture/lab/G-dataplane/envoy/03-containers-atenet-egress.tsv, capture/lab/G-dataplane/envoy/05-sec-res-atenet-router.json, capture/lab/G-dataplane/envoy/05-sec-res-atenet-egress.json, capture/lab/G-dataplane/envoy/06-services.txt, capture/lab/G-dataplane/envoy/13-crictl-stats-atenet.txt, capture/lab/G-dataplane/envoy/ingress-auth/10-results.txt, capture/lab/G-dataplane/envoy/ingress-auth/51-rightid-results.txt, capture/lab/G-dataplane/agentgateway/01-pods.txt, capture/lab/G-dataplane/agentgateway/03-containers-atenet-router.tsv, capture/lab/G-dataplane/agentgateway/03-containers-atenet-egress.tsv, capture/lab/G-dataplane/agentgateway/05-sec-res-atenet-router.json, capture/lab/G-dataplane/agentgateway/05-sec-res-atenet-egress.json, capture/lab/G-dataplane/agentgateway/06-services.txt, capture/lab/G-dataplane/agentgateway/13-crictl-stats-atenet.txt, capture/lab/G-dataplane/agentgateway/ingress-auth/10-results.txt, capture/lab/G-dataplane/agentgateway/ingress-auth/51-rightid-results.txt, capture/lab/G-dataplane/01-switch-in-place/11-timing.txt, capture/lab/G-dataplane/01-switch-in-place/10-deploy-agentgateway-in-place.log, capture/lab/F-egress/agentgateway/00-actors-after-switch.txt, capture/lab/F-egress/envoy/20-results.txt, capture/lab/F-egress/envoy/40-supplement.txt, capture/lab/F-egress/envoy/32-marker-in-logs.txt, capture/lab/F-egress/agentgateway/20-results.txt, capture/lab/F-egress/agentgateway/40-supplement.txt, capture/lab/F-egress/agentgateway/32-marker-in-logs.txt, capture/lab/F-egress/agentgateway/50-custom-header.txt, capture/lab/Q-network/h-keepalive/agentgateway/results.txt, capture/lab/Q-network/h-keepalive/envoy/results.txt, capture/lab/Q-network/k-suspend-cutoff/agentgateway/10-events.tsv, capture/lab/Q-network/k-suspend-cutoff/envoy/10-events.tsv, capture/lab/Q-network/k-suspend-cutoff/agentgateway/results.txt, capture/lab/Q-network/k-suspend-cutoff/envoy/results.txt, capture/lab/Q-network/k-suspend-cutoff/agentgateway/12-drip-server-after-suspend.log, capture/lab/Q-network/j-log-level/10-volume.tsv, capture/lab/Q-network/j-log-level/set-info.log, capture/lab/Q-network/00-dataplane-switch-to-agentgateway/17-after-rerun-rust-log-and-roots.json, capture/lab/summary/network-x86.json, cmd/atenet/internal/router/cmd.go, cmd/atenet/internal/router/egress/policycache.go, cmd/ate-setup/internal/config/load.go, manifests/ate-install/components/agentgateway/kustomization.yaml, docs/guides/network-egress.md at v1.0.0, issue #3285.