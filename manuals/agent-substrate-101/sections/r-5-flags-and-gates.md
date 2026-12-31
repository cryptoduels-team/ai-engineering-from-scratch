# Flags y características preview

> Pocos flags cambian lo que hace un actor: dos timers de snapshot en `atelet`, el presupuesto de parking del router, y la elección de dataplane e imagen del instalador.

Cada tabla da el flag literal y el valor por defecto que fija el código en v1.0.0. Donde una lista de argumentos grabada lo muestra, la tabla también da el valor de nuestra instalación. Un componente tiene más flags que estos. Las tablas conservan los que este manual usa o los que cambian un comportamiento que puedes observar.

## El instalador, ate-setup

`ate-setup` lee cada ajuste desde un flag, luego un archivo de configuración, luego una variable de entorno, luego el valor por defecto.

| Flag | Por defecto | Qué hace | Sección |
|---|---|---|---|
| `--image-repo`, `--image-tag` | ninguno | Instala imágenes publicadas. Sin ellos el instalador construye cada imagen desde el checkout. Cada flag requiere al otro. | [2.1](#s-install-with-ate-setup) |
| `--kind` | `false` (variable de entorno `ATE_INSTALL_KIND`) | Usa los overlays de kind: el Postgres incluido, rustfs, y el registry local. | [2.1](#s-install-with-ate-setup) |
| `--namespace` | `ate-system` | El namespace del control plane. | [2.4](#s-what-the-install-created) |
| `--credential-provider` | ninguno, obligatorio | Un objeto JSON. `{"name":"k8s.io"}` instala el provider que lee Secrets de Kubernetes. `{"enabled":false}` apaga la inyección. | [6.5](#s-credential-injection) |
| `--ingress-allowed-spiffe-ids` | ninguno | Las identidades de cliente que el router acepta. Sin valor, ningún cliente llega a un actor. | [5.1](#s-client-authentication) |
| `--atenet-dataplane` | `envoy` | `envoy` o `agentgateway`. Una segunda ejecución con el otro valor cambia un cluster en vivo. | [6.6](#s-the-dataplane-choice) |
| `--sandbox-classes` | `gvisor,microvm` | Las sandbox classes a preparar. El valor por defecto es el mismo en kind. | [4.2](#s-sandbox-classes) |
| `--preview` | vacío | Las características preview a encender en cada componente. | esta página |
| `--cluster-size` | `size0` | `size10` asume un nodo PostgreSQL que tú provees. Hace que el Postgres incluido pida 80 CPUs y 140 GiB de memoria, y cambia los ajustes de la base de datos para coincidir. No crea ni reserva el nodo. No lo uses en kind ni en un cluster pequeño. | [8.1](#s-postgres-and-the-object-store) |
| `--rollout-timeout` | `60s` | Cuánto espera el instalador por cada workload. | [2.1](#s-install-with-ate-setup) |
| `--cordon-system-infra-components` | apagado | Mantiene los componentes del sistema fuera de los nodos worker. Con `size10`, este flag es lo que pone Postgres solo en su nodo. | [8.4](#s-upgrade-and-stale-advice) |
| `--ateapi-log-level` | ninguno: conserva el nivel instalado, si no `info` | El nivel de log de `ate-api-server`. | - |
| `--snapshot-location` | ninguno. El perfil de kind fija `gs://ate-snapshots/`. | El `--snapshot-location` de `ate-api-server`. Obligatorio a menos que `PerTemplateSnapshotLocation` esté encendido. | [3.4](#s-snapshot-fidelity-and-where-a-snapshot-lives) |
| `--actor-jwt-issuer` | `https://idp.<namespace>.svc` | El issuer en cada JWT de actor. | [5.3](#s-actor-jwts) |
| `--actor-jwt-algorithm` | `ES256` | El algoritmo de firma de una clave JWT de actor nueva: `ES256` u `RS256`. | [5.3](#s-actor-jwts) |
| `--ateapi-authz-bootstrap-owners` | `system:serviceaccount:<namespace>:ate-client` | El `--authz-bootstrap-owners` de `ate-api-server`. | [5.2](#s-access-policies) |
| `--e2e-tuning` | `false` | Fija los timers de `atelet` en un retraso de subida de 2 s y un retraso de detach de 30 s. Es para runs de prueba. | [3.4](#s-snapshot-fidelity-and-where-a-snapshot-lives) |
| `--setup-csi` | `none` | También instala un driver CSI: `nfs`, `hostpath`, o `both`. | - |
| `--record-dir` | el directorio de cache de tu usuario | Dónde el instalador escribe el registro de cada instalación. | [2.4](#s-what-the-install-created) |

El texto de ayuda de `--credential-provider` dice que un provider requiere Envoy. En nuestra ejecución el instalador aceptó `{"name":"k8s.io"}` con agentgateway, y la inyección funcionó.

## atelet: cuándo un snapshot se vuelve durable

| Flag | Por defecto | Qué hace |
|---|---|---|
| `--snapshot-upload-delay` | `5m` | Después de un suspend asíncrono, cuánto espera el snapshot en el nodo antes de que inicie la subida. |
| `--snapshot-detach-delay` | `30m` | Cuánto tiempo un actor suspendido permanece asignado a su nodo, con la copia del nodo conservada. No debe ser más corto que el retraso de subida. |
| `--snapshot-upload-timeout` | `2m` | El límite para un intento de subida, antes de una tolerancia por tamaño. Cada fallo seguido duplica el límite del siguiente intento, hasta 8 veces el primero. |
| `--snapshot-upload-est-throughput-mib` | `100` | La tolerancia por tamaño. Cada intento recibe el tiempo que el snapshot necesita a esta tasa, en MiB por segundo, además del timeout. |
| `--snapshot-upload-workers` | `2` | Subidas que corren al mismo tiempo en un nodo. |
| `--snapshot-detach-workers` | `2` | Detaches que corren al mismo tiempo en un nodo. |
| `--snapshot-report-workers` | `1` | Reportes de estado de snapshot a `ate-api-server` que corren al mismo tiempo. |
| `--snapshot-report-give-up-after` | `10m` | Cuánto tiempo `atelet` reintenta un reporte de estado fallido. |
| `--snapshot-cache-min-age` | `10m` | Un archivo de snapshot en cache más joven que esto nunca se remueve. |
| `--snapshot-cache-fetch-timeout` | `10m` | El límite para la descarga de un archivo de snapshot en cache. Un restore que espera una descarga colgada espera este tiempo. |
| `--actor-stats-poll-interval` | `1m` | Con qué frecuencia `atelet` muestrea el uso de recursos de los actores. |
| `--drain-delay` | `0` | Cuánto tiempo `atelet` acepta llamadas nuevas después de `SIGTERM`. |
| `--drain-timeout` | `5m` | Cuánto tiempo `atelet` espera que termine su trabajo cuando se detiene. |
| `--log-level` | `info` | Nuestra instalación desde fuente corrió con `debug`. |

```listing
title: los argumentos de atelet de nuestra instalación, timers por defecto
source: capture/lab/D-durability/00-atelet-args.txt
lang: text
note: El archivo completo. Ningún flag de timer está presente, así que aplican los valores por defecto de 5 minutos y 30 minutos.
---
atelet --localhost-registry-replacement=kind-registry:5000 --grpc-server-cred-bundle=/run/podidentity.podcert.ate.dev/credential-bundle.pem --client-ca-certs=/run/podidentity.podcert.ate.dev/trust-bundle.pem --log-level=debug --preview=
```

Para un experimento acortamos ambos timers para que un resume desde el bucket tomara segundos en prepararse. [La sección 3.3](#s-suspendactor-and-resumeactor) usa esa ejecución.

```listing
title: los argumentos de atelet con timers cortos
source: capture/lab/C-resume-vs-size/31-atelet-args-patched.txt
lang: text
note: El final de la una línea en el archivo. Los primeros cuatro flags son los mismos que arriba.
---
… --log-level=debug --preview= --snapshot-upload-delay=3s --snapshot-detach-delay=10s
```

Timers cortos mueven snapshots al bucket antes. Un resume después del retraso de detach lee entonces desde el bucket, lo cual es más lento. Un resume antes de él aún usa la copia en el nodo. No copies el valor de 3 s a un cluster que sirve usuarios.

## El router: parking y puertos

| Flag | Por defecto | Qué hace |
|---|---|---|
| `--parked-request-budget` | `5s` | Cuánto tiempo el router sostiene una petición que aún no tiene worker. |
| `--parked-request-max` | `1024` | Cuántas peticiones sostiene el router a la vez. `0` apaga el parking. |
| `--parked-request-retry-interval` | `100ms` | La primera espera entre dos intentos para una petición en parking. |
| `--parked-request-retry-factor` | `1.1` | El crecimiento de esa espera. |
| `--parked-request-retry-jitter` | `0.1` | Una parte aleatoria de cada espera, como una fracción entre 0 y 1. |
| `--extproc-max-requests` | `0` | El límite de peticiones de la conexión Envoy al proceso router. `0` significa dos veces `--parked-request-max`, y al menos 1024. |
| `--drain-delay` | `13s` | Cuánto tiempo sirve el router después de `SIGTERM` antes de empezar a drenar. |
| `--drain-timeout` | `0` | El límite para el drain. `0` significa el presupuesto de parking más 10 s más un margen de 5 s, lo cual son 20 s con valores por defecto. Un valor explícito no debe ser menor que el presupuesto de parking. Las peticiones en parking terminan dentro de él. |
| `--route-timeout` | `5m` | El límite para una petición completa. |
| `--ingress-allowed-spiffe-ids` | ninguno | La allowlist que fija el flag del instalador. |
| `--port-https` | `8443` | El listener para peticiones con el header `ate-target-actor`. |
| `--port-connect-tls` | `8444` | El listener para túneles `CONNECT`, que usa `kubectl ate proxy`. |
| `--upstream-connect` | `true` | El router alcanza al worker con `CONNECT`. |
| `--egress-policy-cache-ttl` | `10s` | Cuánto tiempo el egress gateway conserva una política que leyó. |

```listing
title: los argumentos del router de nuestra instalación
source: capture/lab/I-capacity/17-router-args.txt
lang: text
note: Partes de la primera línea. Ningún flag de parking está presente, así que el presupuesto es el valor por defecto de 5 segundos.
---
atenet-router router --mode=ingress --namespace=ate-system … --port-https=8443 … --port-connect-tls=8444 … --drain-delay=13s --ingress-allowed-spiffe-ids=spiffe://cluster.local/ns/ate-system/sa/atenet-client --preview=
```

Los 5.05 a 5.16 s en cada respuesta `no worker has room` de nuestras ejecuciones son este presupuesto más el tiempo de la petición. [La sección 4.4](#s-request-parking) explica el mecanismo.

## ate-api-server y ate-controller

| Componente | Flag | Por defecto | Qué hace |
|---|---|---|---|
| `ate-api-server` | `--snapshot-location` | ninguno. Obligatorio a menos que `PerTemplateSnapshotLocation` esté encendido. | El prefijo de dirección para snapshots durables, como `gs://ate-snapshots/`. Sin él y sin esa característica, el servidor no inicia. |
| `ate-api-server` | `--postgres-schema` | `substrate` | El schema que sostiene cada tabla. |
| `ate-api-server` | `--postgres-pool-max-conns` | `0` | El tamaño del pool de conexiones read-write, que comparte el authorizer. `0` conserva el valor por defecto de la connection string o del driver. Los pools owner, watch, y readiness no lo siguen. |
| `ate-api-server` | `--template-resync-interval` | `20s` | Con qué frecuencia el reconciler revisa templates y sus golden snapshots. |
| `ate-api-server` | `--authz-bootstrap-owners` | ninguno. Obligatorio, al menos uno. `ate-setup` fija `ate-client`. | Identidades que son owners globales mientras el flag las liste, diga lo que diga la política de acceso global guardada. |
| `ate-api-server` | `--actor-jwt-issuer` | ninguno. Obligatorio. `ate-setup` fija `https://idp.ate-system.svc`. | El issuer en cada JWT de actor. Debe ser una dirección `https` sin query ni fragment. |
| `ate-api-server` | `--drain-delay`, `--drain-timeout` | `13s`, `15s` | La espera antes y durante el paro de una réplica. |
| `ate-controller` | `--dns-egress-policy` | vacío | El manifest de instalación fija `enforce-in-atunnel`, así que el relay DNS aplica la política de egress. |
| `ate-controller` | `--worker-sync-concurrency` | `2` | Pods worker que el controller registra como registros Worker al mismo tiempo. |

Dos límites están fijos en el código y no tienen flag. Un worker da 30 minutos a sus actores después de `SIGTERM`. `ate-api-server` termina cualquier llamada después de 10 minutos.

## Características preview

Una característica preview está apagada a menos que dos interruptores coincidan.

1. El interruptor del servidor. Cada componente toma `--preview` con una lista de nombres, o `ALL`. El flag del instalador pasa un valor a todos ellos.
2. El interruptor del cliente. Una petición debe traer el header `Ate-Preview-Allowed: true`. `kubectl ate --preview` lo envía.

| Nombre | Campo que permite | Por defecto |
|---|---|---|
| `ExternalVolumes` | `volumes[].external` en un template, con un CSIDriverConfig | apagada |
| `GoldenEgressPolicy` | `goldenEgressPolicy` en un template | apagada |
| `PerTemplateSnapshotLocation` | `snapshotConfig.storageLocation` en un template | apagada |

La documentación dice que un objeto creado con una característica encendida sigue usable cuando la característica se apaga {{docs}}. Eso es cierto solo para la validación: el servidor no comprueba de nuevo un valor sin cambios. El código tiene dos efectos en runtime que la documentación no declara {{code}}.

| Característica apagada | Qué le pasa a un objeto que ya la usa |
|---|---|
| `ExternalVolumes` | Un resume de un actor que tiene external volumes falla. El error es `external volumes are not supported unless the ExternalVolumes preview gate is enabled`. |
| `PerTemplateSnapshotLocation` | El servidor ignora `snapshotConfig.storageLocation` del template. Los snapshots nuevos van a `--snapshot-location`. |
| `GoldenEgressPolicy` | No encontramos ninguna comprobación en runtime. |

No ejecutamos estos dos casos. Apaga una característica solo después de haber removido los objetos que la usan.

Probamos las cuatro combinaciones de los dos interruptores una vez, en el guest de servidor x86. La petición fue `kubectl ate create actor-template` con un archivo que tiene un campo `goldenEgressPolicy`.

| `--preview` en `ate-api-server` | `--preview` en `kubectl ate` | Resultado |
|---|---|---|
| vacío | no pasado | `Error: failed to create actor template: rpc error: code = InvalidArgument desc = actor_template.golden_egress_policy: Forbidden` |
| vacío | pasado | el mismo error |
| `GoldenEgressPolicy` | no pasado | el mismo error |
| `GoldenEgressPolicy` | pasado | aceptado, con un golden tag dentro de 30 s |

El error nombra el campo y no la característica. Una lectura del template nuevo con `kubectl ate get` no necesitó flag del cliente. En esta prueba solo `ate-api-server` tuvo el interruptor del servidor, y restauramos sus argumentos después. Cada otra lista de argumentos que grabamos tiene `--preview=` sin valor, así que las tres características estaban apagadas en todas las demás ejecuciones.

## Características de Kubernetes que el cluster debe tener

Substrate emite sus certificados con certificados de pod de Kubernetes. El script de cluster para kind enciende tres características de Kubernetes y un grupo API para ellas.

| Nombre | Tipo |
|---|---|
| `ClusterTrustBundle` | característica de Kubernetes |
| `ClusterTrustBundleProjection` | característica de Kubernetes |
| `PodCertificateRequest` | característica de Kubernetes |
| `certificates.k8s.io/v1beta1` | grupo API y versión |

Un cluster sin ellos no puede iniciar los componentes de Substrate. Ejecutamos Kubernetes 1.37.0 en cada prueba.

Sources: cmd/ate-setup/commands.md and docs/guides/operator-install.md (installer settings), cmd/atelet/main.go, cmd/atelet/snapshotcache.go and cmd/atelet/internal/snapshottracker/background.go (atelet flags and timer defaults), cmd/atenet/internal/router/cmd.go, cmd/atenet/internal/router/ingress/parking.go, cmd/atenet/internal/router/xds.go and cmd/atenet/internal/router/egress/policycache.go (router flags and defaults), cmd/atenet/internal/router/config.go (the drain timeout), cmd/ateapi/main.go, cmd/ateapi/internal/controlapi/workflow_resume.go and snapshot_helpers.go (the runtime checks of preview features), cmd/ate-setup/internal/config/setting.go and load.go, cmd/ate-setup/internal/cmd/deploy.go, cmd/ate-setup/internal/steps/postgres.go and microvm.go, manifests/ate-install/components/e2e/kustomization.yaml, cmd/atelet/internal/snapshottracker/report.go, cmd/atecontroller/, internal/preview/preview.go, docs/dev/preview-gates.md and hack/create-kind-cluster.sh at v1.0.0; capture/lab/D-durability/00-atelet-args.txt, capture/lab/C-resume-vs-size/31-atelet-args-patched.txt, capture/lab/I-capacity/17-router-args.txt, capture/lab/G-dataplane/00-install/steps.tsv, capture/lab/F-egress/agentgateway/20-results.txt, capture/lab/V-validation/10-preview-feature/10-preview.tsv, capture/lab/V-validation/10-preview-feature/tmpl-gep.yaml, capture/lab/V-validation/10-preview-feature/11-patch-on.log.