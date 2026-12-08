# Postgres y el object store

> Cada actor, template, y worker es una fila en Postgres, cada snapshot durable es un objeto en un bucket, y debes proteger ambos para conservar un actor.

Ejecutas `kubectl get crd` en una instalación nueva y buscas los actores. Encuentras tres kinds, y ninguno es un actor. El actor que creaste hace un minuto responde peticiones, así que existe en algún lugar. Existe en una base de datos que la instalación inició para ti, y su memoria es un conjunto de archivos en un bucket.

Al terminar esta sección puedes decir qué store guarda cada parte de un actor. Puedes leer una dirección de snapshot, y puedes estimar el disco que usan los actores suspendidos en un nodo y en el bucket.

## Los actores son filas en Postgres

La instalación crea tres CustomResourceDefinitions. Describen capacidad de worker, y nada más.

```listing
title: los tres kinds que Kubernetes conoce
source: capture/lab/A-quickstart/60-state.log
lang: text
note: Cuatro líneas consecutivas del volcado de estado después de la instalación.
---
NAME                       SCOPE        VERSIONS      CREATED AT
csidriverconfigs.ate.dev   Cluster      v1(storage)   2026-11-12T10:05:33Z
sandboxconfigs.ate.dev     Cluster      v1(storage)   2026-11-12T10:05:33Z
workerpools.ate.dev        Namespaced   v1(storage)   2026-11-12T10:05:33Z
```

Todo lo demás es una fila. **El código** crea un schema, con nombre `substrate` por defecto, con estas tablas.

| Tabla | Qué es una fila | Quién la escribe |
|---|---|---|
| `atespaces` | un atespace | `ate-api-server`, en `CreateAtespace` |
| `actors` | un actor, con su estado y su lista de snapshots | cada llamada de lifecycle |
| `actor_egress_policies` | la política de egress de un actor | las llamadas de política de egress |
| `actor_templates` | un ActorTemplate | `CreateActorTemplate` |
| `tags` | una copia con nombre de un snapshot | `CreateTag`, y el golden snapshot de cada template |
| `workers` | un pod worker que se registró | `ate-controller` y `atelet` |
| `worker_assignments` | qué actor sostiene qué worker | resume, suspend, y reportes de crash |
| `worker_outbox` | un feed de cambios de filas de worker | la misma transacción que cada cambio de worker |
| `worker_outbox_trim` | la marca hasta donde se removieron las filas viejas del feed | el mantenimiento del feed |
| `leases` | un lock sobre un actor, tag, template, o worker | cada workflow, renovado mientras corre |
| `global_access_policy`, `atespace_access_policies` | role bindings | las llamadas de política de acceso |

El mismo schema guarda cinco tablas del authorizer OpenFGA que corre dentro de `ate-api-server`. Los grants y los actores están en una base de datos, así que un backup sostiene ambos.

**Lease:** una fila en `leases` que le da a un workflow el derecho de cambiar un recurso. El workflow lo renueva, y el lease expira 30 segundos después de su última renovación. Un workflow que pierde su lease se detiene.

Este diseño tiene tres resultados que encontrarás.

- `kubectl get`, `kubectl describe`, y un watch de Kubernetes no pueden ver un actor. Usa `kubectl ate get actor`, como muestra [la sección 2.2](#s-kubectl-ate).
- Un backup de etcd no contiene un actor. Un backup del cluster que salta Postgres restaura worker pools y ningún workload.
- Cada fila tiene un `uid` y una `version`. Una escritura que nombra una versión vieja falla. Por eso una actualización de política de egress necesita ambos valores de un `get` fresco, como muestra [la sección 6.2](#s-egresspolicy-and-default-deny).

## El Postgres incluido tiene una réplica

En kind, `ate-setup` instala Postgres por ti. **El código** lo despliega como un StatefulSet con `replicas: 1`, la imagen `postgres:18-alpine`, y un volume claim de 500 GiB que el overlay de kind hace más pequeño. Nuestra instalación lo muestra como un pod, `postgres-0`, con dos contenedores.

`ate-api-server` se conecta con dos logins. El login owner corre migraciones de schema. El login read-write sirve peticiones. Ambos usan certificados de cliente, así que la base de datos incluida no guarda password.

La distribución de kagent difiere aquí. Nuestro cluster de kagent no tenía Postgres en `ate-system`. Ejecutó un Deployment PostgreSQL 18.4, `kagent-postgresql`, en el namespace `kagent`. El manifest de instalación de kagent le fija `POSTGRES_HOST_AUTH_METHOD=trust`, lo que acepta un login sin password desde un cliente que le llegue. [La sección 7.1](#s-kagent-on-substrate) cubre esa instalación.

Los manifests le dan a la base de datos incluida ninguna réplica y ningún failover. `ate-api-server` ejecuta dos réplicas, y ambas dependen de ese único pod. [La sección 8.2](#s-when-a-dependency-is-down) muestra lo que ve un cliente durante los 61 segundos que la quitamos.

**Nuestra posición:** trata el Postgres incluido como un fixture de prueba. Para cualquier cluster de que la gente dependa, apunta `ate-api-server` a una base de datos que tenga un standby y un backup.

## Usa un Postgres externo

Ejecutamos una instalación contra un Postgres fuera del cluster. Los bullets después del run vienen del código y la documentación en el tag.

**Medimos** esto una vez en el guest de servidor x86 (24 vCPU, 47 GB, KVM anidado), en un cluster kind nuevo de las imágenes de release. Postgres 18 corrió en un contenedor en el guest, fuera de la red de kind, con logins TLS y password. La instalación tomó tres intentos. El primero fue nuestro error con una variable del instalador. El segundo falló en el paso de la base de datos, y `ate-setup deploy ate-system` falló después tras 198 s. El tercer deploy tomó 29 s.

```listing
title: el script de la base de datos, ejecutado sin transacción
source: capture/lab/U-pg-upgrade-scale/10-extpg-install/20-pg-setup-attempt2-no-transaction.log
lang: text
note: Cinco líneas de la salida de psql. El script construyó un nombre de role desde un ajuste que ya había desaparecido.
---
ERROR:  zero-length delimited identifier at or near """"
LINE 1: CREATE ROLE "" NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE N...
                    ^
QUERY:  CREATE ROLE "" NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION
CONTEXT:  PL/pgSQL function inline_code_block line 28 at EXECUTE
```

La guía de la base de datos te dice ejecutar `setup.sql` con una conexión de administrador {{docs}}. El script guarda sus entradas con `set_config` en una forma que dura una transacción {{code}}. Ejecutado desde una tubería, cada statement es su propia transacción, así que el nombre de role estaba vacío cuando el script lo usó. Con `psql --single-transaction` el mismo archivo corrió sin error. El instalador envuelve el script en `BEGIN` y `COMMIT` para la base de datos incluida {{code}}. La guía no dice que debes hacer lo mismo.

Mientras los roles faltaban, `ate-api-server` registró `password authentication failed` cada 2 s. Lee esa línea como una base de datos que nunca se preparó, y no solo como un password incorrecto.

Cuatro cosas diferían de la instalación incluida:

- Dos variables de environment llevan las connection strings: `ATE_API_POSTGRES_READ_WRITE_CONNECTION_STRING` y `ATE_API_POSTGRES_OWNER_CONNECTION_STRING`. El flag `--ateapi-postgres-server-ca-file` da la CA del servidor.
- `sslmode=verify-full` funcionó con una dirección IP en el certificado del servidor. Las 14 conexiones de `ate-api-server` usaron TLS 1.3.
- La instalación no desplegó ningún StatefulSet `postgres`. Sí desplegó la NetworkPolicy `postgres`, que entonces no selecciona ningún pod.
- El registro de instalación en disco no tenía connection string, y el instalador pide ambas strings de nuevo en un reintento.

**Medimos** el lifecycle en ese cluster. `create actor` tomó 0.24 s y la primera petición 0.48 s, una vez cada uno. Un suspend síncrono tomó una mediana de 0.86 s (0.59 a 1.16), y el resume después de él 0.31 s (0.25 a 0.74), en 10 ciclos. Otra instalación corrió en el guest en esos minutos, así que lee estos tiempos como valores superiores. El conteo continuó a través de cada suspend.

**Medimos** una caída de esa base de datos, de 60.6 s. Un actor en ejecución falló 62 de 211 peticiones: 54 timeouts de cliente a los 9 s y 8 respuestas de 500. Respuesta de nuevo 0.7 s después de que la base de datos estuvo lista. Nuevos resumes fallaron en 19 de 43 peticiones, y el último fallido se envió 28.7 s después de lista. La base de datos incluida dio el mismo patrón, 66 de 158 peticiones y 27 s, como muestra [la sección 8.2](#s-when-a-dependency-is-down). Así que un Postgres externo remueve el pod único, y no acorta una caída por sí solo.

### La misma instalación con Postgres en otra máquina

**Medimos** una segunda instalación con la base de datos en otra máquina, una vez. El cluster era un cluster kind nuevo en el segundo guest de servidor x86 (16 vCPU, 23 GB). Postgres 18 corrió en un contenedor en otro guest del mismo servidor, sobre TLS 1.3 con `sslmode=verify-full`. `setup.sql` corrió sobre esa red con `psql --single-transaction` y devolvió 0. El deploy tomó 173 s, mientras los ciclos de bucket corrían en el mismo guest. Los mismos tres ajustes fueron suficientes, y la instalación de nuevo no desplegó ningún StatefulSet `postgres`.

Los dos guests se llegan a través de la red en modo usuario del hypervisor. Una query tomó una mediana de 0.56 ms en esa ruta. Luego agregamos 20 ms hacia la base de datos con `tc netem`, y una query tomó 26.5 ms.

| Retraso agregado hacia Postgres | Una query, mediana, n=20 | Suspend síncrono, mediana (rango), n=10 | Resume, mediana (rango), n=10 | Petición a un actor en ejecución, mediana, n=10 |
|---|---|---|---|---|
| ninguno | 0.56 ms | 0.64 s (0.61 a 0.70) | 0.32 s (0.30 a 0.36) | 0.03 s |
| 20 ms | 26.5 ms | 1.13 s (1.01 a 1.81) | 0.82 s (0.71 a 1.20) | 0.08 s |

Así que 20 ms de viaje de ida y vuelta a la base de datos agregaron unos 0.5 s a un suspend y a un resume. Una petición a un actor en ejecución pagó 0.05 s. Un suspend y un resume hacen cada uno varias llamadas de base de datos seguidas, y cada llamada paga el viaje de ida y vuelta. [La sección 8.2](#s-when-a-dependency-is-down) tiene dos caídas de esta base de datos.

El resto de esta parte viene del código y la documentación en el tag.

- `ate-api-server` toma dos connection strings: `--postgres-owner-connection-string` y `--postgres-read-write-connection-string`. El role owner corre migraciones, y el role read-write sirve peticiones. Los nombres de role por defecto son `substrate_owner` y `substrate_readwrite`.
- El repositorio incluye un overlay para Cloud SQL a través de su proxy. Cualquier otro servicio PostgreSQL es tuyo para conectar.
- La guía de escalado de Cloud SQL del proyecto dice que un connection pooler en modo transaction no funciona. Su razón es una sesión que escucha cambios de worker {{docs}}. El código en el tag no concuerda con esa razón. El watch de worker lee la tabla `worker_outbox` cada 50 ms, y los advisory locks duran una transacción {{code}}. Un run con un pooler está planeado para la próxima edición. Hasta entonces, usa modo session, o prueba el modo transaction tú mismo.
- La primera réplica de un release nuevo migra el schema, y ninguna migración se revierte. Toma un backup antes de un upgrade, como describe [la sección 8.4](#s-upgrade-and-stale-advice).
- El reporte de carga público más grande nombra a Postgres como el límite. Con 9,000 sandboxes en uso, la base de datos corrió a 53 a 60 de 64 cores mientras los API servers estaban en reposo. Ese número es de un issue contra un release candidate, y no es nuestro resultado.

## Una dirección de snapshot tiene el atespace y el actor uid en ella

Un snapshot durable es un directorio de objetos bajo un prefijo. La fila del actor guarda la dirección.

```listing
title: dónde vive el snapshot de my-counter-1
source: capture/lab/B-lifecycle/23-actor-after-sync-suspend.yaml
lang: yaml
note: La entrada de snapshot después de un suspend síncrono. Los atributos del runtime de sandbox están recortados.
---
  snapshots:
  - actorTemplateUid: 71a3a39c-5f37-4d6e-937f-9c314fea7668
    durableSnapshot:
      object:
        snapshotUri: gs://ate-snapshots/atespaces/ate-demo-counter/actors/6f80f612-7547-4f5b-b3ab-831595621806/snapshots/13e256c4-7067-424f-a106-2cfe9ea38578
      state: SNAPSHOT_STORAGE_STATE_COMPLETED
    fidelity: SNAPSHOT_FIDELITY_MEMORY
    generation: 3
    locality: kind-control-plane
    owner: SNAPSHOT_OWNER_ACTOR
…
  state: ACTOR_STATE_SUSPENDED
```

Lee la dirección de izquierda a derecha: la ubicación de snapshots, `atespaces`, el atespace, `actors`, el actor uid, `snapshots`, y el uuid del snapshot. Un tag tiene su propio prefijo, con `tags` y el tag uid en lugar de la parte del actor. La ruta usa el uid, así que un actor nuevo con un nombre viejo nunca lee el snapshot del borrado.

En kind el bucket es rustfs, un servidor compatible con S3 que corre como un pod en `ate-system`. La dirección aún empieza con `gs://`. El scheme nombra la ubicación que fijó el instalador, y el plugin de object store decide qué servicio recibe los bytes. No leas el scheme como prueba de que los datos fueron a Google Cloud.

Dos hechos más vienen del código y la documentación en el tag. Un actor es dueño de un snapshot durable a la vez, y el siguiente suspend exitoso libera el anterior. `ate-api-server` borra los objetos antes de soltar la fila. Un fallo entre los dos pasos deja la fila en `ACTOR_STATE_DELETING` con sus objetos ya borrados, y un delete repetido termina el trabajo. No deja objetos sin fila.

[La Figura 8.1](#fig-8-1) pone juntos los tres lugares.

```figure
id: fig-8-1
kind: structure
title: los tres lugares que sostienen un actor
claim: Postgres sostiene el registro de cada actor, el bucket sostiene su snapshot durable, y el disco del nodo sostiene una segunda copia por 30 minutos.
caption: El cilindro es Postgres, el bucket es el object store, y la bandeja en el nodo es el disco del nodo. Las etiquetas de cada store dan sus nombres y el tamaño que medimos con 25 actores suspendidos. De capture/lab/C-resume-vs-size/20-storage-footprint.txt, capture/lab/C-resume-vs-size/23-storage-after-delete.txt, y la migración de schema en v1.0.0.
```

## Cuánto cuestan 25 actores suspendidos en disco

Un snapshot con fidelidad de memoria es tan grande como la memoria que sostiene datos en el actor. Nuestro actor ballast sostiene bytes aleatorios, así que cada MiB sostiene datos y muestra el peor caso. El mismo actor con 500 MiB de bytes en cero tuvo un snapshot de 4.6 MiB en el nodo, como muestra [la sección 3.4](#s-snapshot-fidelity-and-where-a-snapshot-lives).

**Medimos** el uso de disco en un guest de servidor x86 (24 vCPU, 47 GB, KVM anidado), con un run y 25 actores suspendidos. Cinco actores sostuvieron cada uno 0, 50, 200, 500, y 1,000 MiB, que son 8,750 MiB en total.

| Lugar | Con 25 actores suspendidos | Después de borrar los 25 actores |
|---|---|---|
| Nodo, `/var/lib/ate/snapshots` | 8,801 MiB | 1 MiB |
| Nodo, `/var/lib/ate/snapshot-cache` | 1,765 MiB | 1,765 MiB |
| Bucket, `ate-snapshots` | 10,824 MiB | 2,064 MiB |

[La gráfica de footprint en la sección 3.4](#fig-3-4c) muestra los mismos números como barras.

El nodo sostuvo una copia de cada snapshot, 8,801 MiB para 8,750 MiB de memoria de actor. El bucket sostuvo los mismos datos más 2,064 MiB de golden snapshots, que se quedan mientras existan sus templates. El cache de snapshots no se encogió cuando los actores se fueron. `atelet` lo recorta en su propio horario.

La copia de nodo es la parte que la gente olvida. Después de un suspend asíncrono, `atelet` conserva los archivos en el nodo por 30 minutos, como muestra [la sección 3.4](#s-snapshot-fidelity-and-where-a-snapshot-lives). Esos archivos están en un directorio del host que Kubernetes le cobra a ningún pod. Un issue público reporta un nodo que cruzó su umbral de presión de disco de esta forma, después del cual el kubelet echó a los pods worker.

**Nuestra posición:** dimensiona el disco del nodo para la memoria de cada actor que pueda suspenderse en ese nodo dentro de 30 minutos, más el cache de snapshots. Dimensiona el bucket para la memoria de cada actor suspendido, más un golden snapshot por cada template. Para fidelidad de memoria, cuenta la memoria que sostiene datos y agrega cerca de 1 por ciento: nuestro nodo sostuvo 8,801 MiB para 8,750 MiB. Mantén espacio libre por encima de ambos números. Un snapshot files-only es mucho más pequeño. Para un actor con un archivo pequeño en su volumen, eran 44 KiB en el nodo y 48 KiB en el bucket.

## Un bucket fuera del cluster, y lo que cuesta la distancia

Cada otro run en este manual usó un bucket en el cluster. Para esta parte movimos el bucket afuera y agregamos retraso de red. [La Figura 8.1b](#fig-8-1b) muestra cada ciclo.

```figure
id: fig-8-1b
kind: chart
title: un bucket fuera del cluster, con 20 y 100 ms de viaje de ida y vuelta agregado
claim: Con 20 ms de viaje de ida y vuelta agregado, un resume de 1,000 MiB desde el bucket tomó 10.2 s y no 4.8 s.
caption: Lee cada panel de izquierda a derecha, del bucket en el cluster al bucket fuera de él con más retraso. Cada punto es un ciclo, y una línea une las medianas de un tamaño. Los pasos en el eje horizontal no están a escala. De capture/lab/summary/object-store-x86.json.
```

**Medimos** esto en el segundo guest de servidor x86 (16 vCPU, 23 GB), con cinco ciclos para cada celda a menos que la tabla diga menos. Un ciclo es un suspend con `--mode sync`, una espera hasta que la copia de nodo desaparezca, y una petición. `atelet` corrió con un retraso de subida de 3 s y un retraso de detach de 10 s, solo para estos runs. El bucket externo era rustfs en un contenedor en el mismo guest, fuera de la red de kind. Agregamos el retraso con `tc netem`, y una conexión desde un nodo tomó entonces 20.3 y 100.4 ms. Las 49 peticiones devolvieron 200.

| Bucket | Viaje de ida y vuelta agregado | Datos en memoria | Suspend síncrono, mediana (rango) | Resume desde el bucket, mediana (rango) |
|---|---|---|---|---|
| En el cluster | ninguno | 0 MiB | 0.52 s (0.44 a 0.55) | 0.25 s (0.22 a 0.28) |
| En el cluster | ninguno | 200 MiB | 2.07 s (1.83 a 2.21) | 1.04 s (0.91 a 1.09) |
| En el cluster | ninguno | 1,000 MiB | 6.44 s (5.32 a 7.11) | 4.50 s (4.49 a 4.84) |
| Afuera | ninguno | 0 MiB | 0.47 s (0.45 a 0.55) | 0.25 s (0.22 a 0.34) |
| Afuera | ninguno | 200 MiB | 2.14 s (1.84 a 2.31) | 1.08 s (1.03 a 1.10) |
| Afuera | ninguno | 1,000 MiB | 7.09 s (5.80 a 7.23) | 4.79 s (4.54 a 4.95) |
| Afuera | 20 ms | 0 MiB | 0.66 s (0.61 a 0.76) | 0.37 s (0.35 a 0.45) |
| Afuera | 20 ms | 200 MiB | 2.70 s (2.44 a 2.81) | 2.50 s (2.49 a 2.71) |
| Afuera | 20 ms | 1,000 MiB, 4 ciclos | 8.39 s (7.17 a 8.90) | 10.24 s (9.62 a 10.87) |
| Afuera | 100 ms | 0 MiB | 1.53 s (1.41 a 1.59) | 0.94 s (0.86 a 1.06) |

Tres resultados salen de la tabla. Mover el bucket fuera del cluster, sin retraso, cambió poco. Un viaje de ida y vuelta de 20 ms más que duplicó el resume a 200 y a 1,000 MiB, y el suspend creció menos. A 100 ms hasta un actor sin datos pagó: su resume pasó de 0.25 s a 0.94 s.

Lee los límites antes de usar estos números. El bucket corrió en el mismo guest, así que el retraso fue emulado, y el bucket compartió un disco y una CPU con el nodo. El ancho de banda no estaba limitado. Dos celdas a 100 ms faltaron en ese run, y la siguiente parte las tiene. El quinto ciclo de 1,000 MiB a 20 ms aún falta. La siguiente parte también mueve el bucket a otra máquina.

**Nuestra posición:** mide el viaje de ida y vuelta desde tus nodos a tu bucket antes de prometer un tiempo de resume. Mantén el bucket en la región del cluster. Un actor que debe despertar rápido necesita su copia de nodo. Fija el retraso de detach al tiempo inactivo más largo de ese actor, como describe [la sección 3.4](#s-snapshot-fidelity-and-where-a-snapshot-lives).

## Un bucket en otra máquina

Luego pusimos el bucket en otra máquina. [La Figura 8.1c](#fig-8-1c) muestra cada ciclo.

```figure
id: fig-8-1c
kind: chart
title: un bucket en otro guest, con TLS, un rate limit, y retraso agregado
claim: Con el bucket en otro guest, una petición a un actor de 1,000 MiB recibió 504 a los 10 s y su primer 200 a los 12 s.
caption: Lee cada panel de izquierda a derecha, de la ruta simple a las rutas con un límite. Cada punto es un ciclo, una línea corta es la mediana de un grupo, y el número arriba de un grupo son los MiB de datos. La escala vertical crece por diez en cada paso. De capture/lab/summary/remote-store-x86.json.
```

**Medimos** esto en el segundo guest de servidor x86 (16 vCPU, 23 GB), con cinco ciclos para cada celda a menos que la tabla diga menos. El bucket era rustfs en un contenedor en otro guest del mismo servidor.

El método fue el de arriba, con un cambio. Cuando una petición devolvió 504, el cliente la envió de nuevo cada segundo hasta el primer 200, y no envió ningún `revert`. Así que la última columna es un valor superior, con una coarsez de unos 1 s. Los 51 ciclos terminaron con 200 y el conteo correcto.

La ruta decide cada número aquí. Los dos guests se llegan a través de la red en modo usuario del hypervisor. Una conexión desde un nodo tomó 0.7 a 1.8 ms en cinco intentos. Una copia de 300 MiB tomó 3.9 s subida y 4.5 s bajada, lo que incluye unos 1 s para iniciar el cliente. Eso son unos 100 MiB por segundo.

| Ruta al bucket | Datos en memoria | Suspend síncrono, mediana (rango) | Primera respuesta | Petición al primer 200, mediana (rango) |
|---|---|---|---|---|
| HTTP simple | 0 MiB | 0.49 s (0.47 a 0.56) | 200 | 0.28 s (0.26 a 0.30) |
| HTTP simple | 200 MiB | 3.07 s (3.00 a 3.15) | 200 | 2.64 s (2.63 a 2.68) |
| HTTP simple | 1,000 MiB | 13.10 s (11.73 a 14.06) | 504 después de 10.05 s, 5 de 5 | 12.15 s (11.44 a 12.45) |
| TLS | 0 MiB | 0.48 s (0.46 a 0.52) | 200 | 0.26 s (0.25 a 0.32) |
| TLS | 200 MiB | 4.96 s (4.64 a 5.01) | 200 | 2.54 s (2.48 a 2.61) |
| TLS | 1,000 MiB | 20.78 s (20.12 a 22.35) | 504, 5 de 5 | 12.45 s (12.24 a 12.72) |
| HTTP simple, limitado a 100 Mbit/s | 200 MiB | 18.63 s (18.42 a 18.90) | 504, 5 de 5 | 18.06 s (17.90 a 18.20) |
| HTTP simple, limitado a 20 Mbit/s | 200 MiB | 88.50 s (88.32 a 88.55) | 504, 5 de 5 | 87.80 s (87.79 a 87.86) |
| HTTP simple, 100 ms agregados | 0 MiB | 1.54 s (1.35 a 1.79) | 200 | 1.98 s (1.46 a 2.15) |
| HTTP simple, 100 ms agregados | 200 MiB | 107.4 s (106.8 a 107.6) | 504, 5 de 5 | 55.1 s (54.7 a 55.2) |
| HTTP simple, 100 ms agregados | 1,000 MiB, 1 ciclo | 424.2 s | 504 | 213.4 s |

Cuatro resultados salen de la tabla.

- **Otra máquina cuesta más que otro contenedor.** Sin shaping, 200 MiB resumió en 2.64 s, contra 1.08 s con el bucket en el mismo guest. 1,000 MiB tomó 12.15 s contra 4.79 s.
- **Un resume que pasa 10 s devuelve 504 primero.** En 26 de estos 51 ciclos la primera respuesta fue un 504 después de 10.05 s. El resume siguió, y una petición posterior devolvió 200 con el estado. [La sección 4.4](#s-request-parking) explica el límite.
- **El ancho de banda fija el tiempo cuando el snapshot es grande.** A 20 Mbit/s, 200 MiB tomó 88 s en cada dirección. Eso está cerca del tamaño dividido por la tasa.
- **Un suspend síncrono no tiene límite fijo mientras los datos se mueven.** Un suspend corrió 424 s y tuvo éxito.

No leas las filas con 100 ms como las filas de un enlace real. En esta ruta, la misma copia de 300 MiB tomó 55 s en cada dirección con el retraso, lo que son unos 5.5 MiB por segundo. La red en modo usuario pasa cada conexión a través de un proceso en el host, y el retraso cortó su tasa por un factor de unos 18. No medimos un enlace real con 100 ms, así que no podemos dar sus números.

**Medimos** las dos celdas que el run anterior perdió, con el método de ese run y cinco ciclos cada una. El bucket estaba en un contenedor en el mismo guest, con 100 ms agregados. A 200 MiB el suspend síncrono tomó una mediana de 7.17 s (5.26 a 8.43). La petición tomó 8.74 s (6.98 a 12.83) a su primer 200. A 1,000 MiB el suspend tomó 14.17 s (12.89 a 14.66), y la petición tomó 16.16 s (16.05 a 16.47). Seis de estas diez peticiones recibieron un 504 primero.

Así que los mismos 200 MiB con el mismo retraso tomaron 8.74 s en una ruta y 55.1 s en la otra.

### TLS al bucket

Substrate v1.0.0 no tiene ajuste de instalación para la CA de un bucket. **El código** construye el cliente del plugin de object store desde la configuración por defecto del SDK de AWS {{code}}. Ese SDK lee la variable `AWS_CA_BUNDLE`. Así que le dimos al plugin una CA con un parche.

```listing
title: el parche que le da una CA al plugin de object store
source: capture/lab/X-remote-store-pg/_scripts/x1-store.sh
lang: bash
note: Cuatro líneas del script del run. Una línea está fuera, y la línea del parche está cortada en su medio. El parche agrega un volumen, un mount, y una variable al contenedor del plugin.
---
  kc -n ate-system create configmap x-store-ca --from-file=ca.crt=$HOME/x/tls/ca.crt --dry-run=client -o yaml | kc apply -f - >> 11-patches.log 2>&1
  for w in ds/atelet deploy/ate-api-server; do
    i=$(idx $w objectstore-plugin initContainers)
…
    kc -n ate-system patch $w --type=json -p "[{\"op\":\"add\",\"path\":\"/spec/template/spec/volumes/-\",\"value\":{\"name\":\"x-store-ca\",\"configMap\":{\"name\":\"x-store-ca\"}}},…{\"op\":\"add\",\"path\":\"/spec/template/spec/initContainers/$i/env/-\",\"value\":{\"name\":\"AWS_CA_BUNDLE\",\"value\":\"/x-store-ca/ca.crt\"}}]" >> 11-patches.log 2>&1
```

En el script, `kc` es `kubectl` con el kubeconfig del cluster. El plugin corre en `atelet` y en `ate-api-server`, así que el parche va a ambos.

**Medimos** el resultado en el mismo guest. Un cliente con la CA completó un handshake con TLS 1.3, y `curl` sin la CA paró con código de salida 60. En la tabla, TLS costó tiempo solo en el suspend. Un suspend de 200 MiB tomó 4.96 s contra 3.07 s, y uno de 1,000 MiB tomó 20.78 s contra 13.10 s. Los tiempos de resume se mantuvieron dentro del rango de la ruta simple.

**Nuestra posición:** trata este parche como tu propio cambio, y revisarlo después de cada `ate-setup deploy` y cada upgrade. El instalador no conoce la variable, así que un deploy nuevo puede escribir el contenedor sin ella.

## Lo que viene

Nuestro object store fue rustfs en cada run. Corrió en el cluster, en un contenedor en el mismo guest, y en otro guest del mismo servidor. Nuestro Postgres externo corrió en el mismo guest y en otro guest. La próxima edición agrega Google Cloud Storage, Amazon S3, y un enlace real con 100 ms de retraso. También agrega una base de datos gestionada, un restore de Postgres, y un restore de bucket. [Lo que viene en la próxima edición](#s-next-edition) tiene la lista completa.

Hasta esos runs, no damos ningún procedimiento de backup probado. Dos backups a la misma hora del reloj no son un backup consistente. Un suspend o un delete entre ellos deja filas y objetos fuera de sincronía.

```takeaways
- Lista actores con `kubectl ate get actor`, porque Kubernetes no guarda ningún objeto actor.
- Haz backup de Postgres y del bucket juntos, y restaurarlos juntos.
- Reemplaza el Postgres incluido de una réplica antes de que la gente dependa del cluster.
- Lee el atespace y el actor uid desde `snapshotUri` cuando busques un snapshot en el bucket.
- Dimensiona el disco del nodo para la memoria de todos los actores que suspendan ahí en 30 minutos.
- Ejecuta `setup.sql` en una transacción cuando prepares un Postgres externo.
- Mide el viaje de ida y vuelta desde tus nodos al bucket antes de prometer un tiempo de resume.
- Reenvía una petición después de un 504 en un resume desde un bucket lejano, y no envíes revert.
- Dale al plugin de object store una CA con `AWS_CA_BUNDLE`, porque la instalación no tiene ajuste para ello.
```

Sources: capture/lab/summary/external-postgres-x86.json, capture/lab/summary/object-store-x86.json, capture/lab/U-pg-upgrade-scale/10-extpg-install/steps.tsv, capture/lab/U-pg-upgrade-scale/10-extpg-install/20-pg-setup-attempt2-no-transaction.log, capture/lab/U-pg-upgrade-scale/10-extpg-install/20-pg-setup.log, capture/lab/U-pg-upgrade-scale/10-extpg-install/29-deploy-diff.txt, capture/lab/U-pg-upgrade-scale/10-extpg-install/31-api-server-log-db-not-provisioned.txt, capture/lab/U-pg-upgrade-scale/10-extpg-install/30-deploy-attempt2-db-not-provisioned.log, capture/lab/U-pg-upgrade-scale/10-extpg-install/41-ate-system-objects.txt, capture/lab/U-pg-upgrade-scale/10-extpg-install/43-pg-connections-and-tables.txt, capture/lab/T-drain-store/90-store-cycles.tsv, capture/lab/T-drain-store/83-netem-rtt.txt, capture/lab/T-drain-store/82-atelet-args-patched.txt, capture/lab/summary/validation-memory-x86.json, capture/lab/summary/validation-fidelity-x86.json, capture/lab/A-quickstart/60-state.log, capture/lab/B-lifecycle/23-actor-after-sync-suspend.yaml, capture/lab/C-resume-vs-size/20-storage-footprint.txt, capture/lab/C-resume-vs-size/23-storage-after-delete.txt, capture/lab/summary/footprint-x86.json, capture/lab/K-kagent/inventory/workloads.txt (the PostgreSQL Deployment); go/core/pkg/install/bundled_postgres.yaml at kagent v1.0.0 (the trust setting); cmd/ateapi/main.go (the Postgres flags), docs/dev/cloud-sql-scaling-guide.md and issue #3702 (the load report); cmd/ateapi/internal/store/atepg/migrations/000001_initial.sql (the tables), cmd/ateapi/internal/store/atepg/lease.go (the lease), manifests/ate-install/postgres/postgres.yaml (replicas, image, volume claim), manifests/ate-install/ate-api-server.yaml (replicas) and manifests/ate-install/kind/ at v1.0.0; docs/guides/postgres.md, docs/guides/node-storage.md and docs/reference/api-guide.md (snapshot layout, delete order) at v1.0.0; issue #3101 (disk pressure from node-local snapshots)., capture/lab/summary/remote-store-x86.json, capture/lab/summary/remote-postgres-x86.json, capture/lab/X-remote-store-pg/22-store-cycles.tsv, capture/lab/X-remote-store-pg/13-path.txt, capture/lab/X-remote-store-pg/19-tls-store-check.txt, capture/lab/X-remote-store-pg/_scripts/x1-store.sh, capture/lab/X-remote-store-pg/40-pg-install/steps.tsv, capture/lab/X-remote-store-pg/40-pg-install/30-pg-setup.log, capture/lab/X-remote-store-pg/40-pg-install/10-pg-reach.txt, capture/lab/X-remote-store-pg/40-pg-install/51-ate-system-objects.txt, capture/lab/X-remote-store-pg/50-pg-tests/05-pg-round-trip.txt, capture/lab/X-remote-store-pg/50-pg-tests/11-cycles-delay0.tsv, capture/lab/X-remote-store-pg/50-pg-tests/11-cycles-delay20.tsv, capture/lab/X-remote-store-pg/50-pg-tests/12-running-requests-delay0.tsv, capture/lab/X-remote-store-pg/50-pg-tests/12-running-requests-delay20.tsv