# Fidelidad del snapshot, y dónde vive un snapshot

> Un snapshot conserva lo que su fidelidad nombra, es tan grande como la memoria que sostiene datos, y durante cinco minutos existe en un solo nodo.

Tu agente escribió un archivo en `/tmp`, inició un proceso en segundo plano, y terminó su turno. En el siguiente turno el archivo desapareció y el proceso no existe. Nada falló. El template pidió un snapshot de archivos solamente, y `/tmp` no es uno de esos archivos. Una segunda sorpresa espera en el nodo: el snapshot que tomaste hace un minuto aún no está en el object store.

Al terminar esta sección puedes elegir una fidelidad para un template y estimar el disco que necesitan los actores suspendidos. También puedes decir dónde está un snapshot en cada minuto después de un suspend.

## Tres fidelidades

**Fidelidad del snapshot:** el conjunto de capas de estado que sostiene un snapshot. Un template nombra el nivel más alto que quiere en `snapshotConfig.preferredFidelity`, y cada nivel incluye los niveles inferiores {{code}}.

| Fidelidad | El snapshot sostiene | Un resume |
|---|---|---|
| `SNAPSHOT_FIDELITY_VOLUMES` | Los volúmenes `durableDir` | Arranca los contenedores desde la imagen, con los volúmenes de vuelta |
| `SNAPSHOT_FIDELITY_ROOTFS` | Los volúmenes, y las escrituras al sistema de archivos raíz desde el arranque | Arranca los contenedores desde la imagen, con esas escrituras de vuelta |
| `SNAPSHOT_FIDELITY_MEMORY` | Los volúmenes, las escrituras al sistema de archivos raíz, y la memoria de los procesos | Continúa los mismos procesos |

kagent usa el primer nivel. Su template monta un volumen `durableDir` en `/data` y fija `SNAPSHOT_FIDELITY_VOLUMES`. En el primer turno de una sesión, le dijimos al agente que escribiera en tres lugares e iniciara un proceso.

```listing
title: lo que escribió el turno 1
source: capture/lab/K-kagent/session1/turn1.txt
lang: text
note: La primera línea del archivo. El final del comando, que solo imprime valores, está recortado.
---
RUN: mkdir -p /data/workspace && echo hello-from-turn1 > /data/workspace/note.txt; echo scratch-turn1 > /tmp/scratch.txt; echo rootfs-turn1 > /root-marker.txt 2>/dev/null; (nohup sleep 100000 >/dev/null 2>&1 &) ;…
```

kagent suspendió al actor después de ese turno. El segundo turno leyó los mismos lugares.

```listing
title: lo que encontró el turno 2
source: capture/lab/K-kagent/session1/turn2.out
lang: text
note: Las primeras cuatro líneas del archivo.
---
note=hello-from-turn1
scratch=cat: can't open '/tmp/scratch.txt': No such file or directory
bg=
uptime=0.74
```

La nota bajo `/data` está ahí. El archivo en `/tmp` desapareció, el proceso `sleep` desapareció, y el sandbox tiene 0.74 segundos de edad. La escritura a `/` falló en el turno 1, porque el harness no corre como root.

El otro extremo es `SNAPSHOT_FIDELITY_MEMORY`, que usaron nuestro contador y nuestra prueba de memoria. Para comparar los tres niveles, ejecutamos un actor bajo cada nivel. El actor sostiene 50 MiB de bytes aleatorios e inicia un proceso hijo. Mantiene un conteo en memoria, uno en un archivo en el sistema de archivos raíz, y uno en un archivo en un volumen `durableDir`.

| Fidelidad | Conteo de memoria | Conteo del sistema de archivos raíz | Conteo del volumen | Procesos después de un resume | Snapshot en el nodo | Resume, mediana de 10 |
|---|---|---|---|---|---|---|
| `SNAPSHOT_FIDELITY_VOLUMES` | volvió a 1 | volvió a 1 | continuó a 25 | nuevos, 0.2 a 0.4 s de edad | 44 KiB | 0.52 s |
| `SNAPSHOT_FIDELITY_ROOTFS` | volvió a 1 | continuó a 25 | continuó a 25 | nuevos, 0.2 a 0.3 s de edad | 72 KiB | 0.50 s |
| `SNAPSHOT_FIDELITY_MEMORY` | continuó a 25 | continuó a 25 | continuó a 25 | los mismos, con el mismo hijo | 56.9 MiB | 0.25 s |

**Medimos** estos tres actores en el guest de servidor x86 (24 vCPU, 47 GB, KVM anidado), con gVisor y un actor por nivel. Cada actor recibió 25 peticiones con 13 suspends entre ellas, y las 75 peticiones devolvieron 200. La columna de resume es una petición al actor suspendido, medida en el cliente, con el snapshot en el nodo. Un suspend asíncrono tomó una mediana de 0.32 segundos en los dos niveles inferiores y 0.54 segundos en el nivel de memoria, con 10 suspends cada uno.

Un resume en los dos niveles inferiores es un arranque en frío del contenedor. El snapshot son unos pocos KiB, así que el costo es el tiempo de arranque de tu aplicación. Nuestro actor Go arranca en 0.3 segundos, y su resume tomó 0.5 segundos, el doble del resume en el nivel de memoria. El run de kagent fue en un segundo guest de servidor x86 (16 vCPU, 31 GB). Ahí la imagen del harness se restauró en una mediana de 0.38 segundos bajo `SNAPSHOT_FIDELITY_VOLUMES`.

Un agente Python arranca más lento. Ejecutamos uno en el mismo guest, en el cluster de los demos de la Parte 9, con tres turnos en cada nivel. Un turno después de un suspend tomó 4.5 a 5.1 segundos bajo `SNAPSHOT_FIDELITY_VOLUMES`. Tomó 0.30 a 0.32 segundos bajo `SNAPSHOT_FIDELITY_MEMORY`. [Un actor agente con estado](#s-a-stateful-agent-actor) muestra ese run.

```figure
id: fig-3-4b
kind: comparison
title: lo que conserva cada fidelidad
claim: Solo SNAPSHOT_FIDELITY_MEMORY conserva los procesos, y los dos niveles inferiores inician procesos nuevos en cada resume.
caption: Lee cada columna de arriba abajo. Las capas turquesa están en el snapshot, y las capas grises se pierden en el suspend. Las últimas filas dan el resume mediano y los tres conteos de un actor por nivel, medidos en el guest de servidor x86. De capture/lab/summary/validation-fidelity-x86.json.
```

`preferredFidelity` es un límite superior, y un snapshot de memoria puede restaurar con menos. Un snapshot de memoria registra la arquitectura de CPU, las features de CPU, y el build del sandbox del worker que lo tomó. Solo se restaura en un worker que coincida. Si ningún worker con esas coincidencias tiene espacio, Substrate restaura los archivos en otro worker e inicia los procesos nuevos {{docs}}. No vimos esa degradación en ningún run. Escribe tu actor de modo que sobreviva a un arranque desde sus archivos, también en el nivel de memoria.

## Un snapshot es tan grande como la memoria con datos

Empieza con el peor caso, un actor cuya memoria son bytes aleatorios.

| Memoria que sostiene el actor | Snapshot en el nodo |
|---|---|
| 0 MiB | 1.3 MiB |
| 50 MiB | 51.7 MiB |
| 200 MiB | 201.9 MiB |
| 500 MiB | 502.2 MiB |
| 1,000 MiB | 1,002.7 MiB |

Un archivo sostiene casi todo.

```listing
title: el archivo más grande en el snapshot de un actor de 200 MiB
source: capture/lab/C-resume-vs-size/snapdir-b200-1.txt
lang: text
note: La última línea del archivo. El primer número es el tamaño en bytes, y el nombre de la carpeta del checkpoint está recortado.
---
211574784 /var/lib/ate/snapshots/a77c2723-c524-46d0-9a7e-caa97f36ab9c/local-checkpoint/…/pages.img
```

**Medimos** estos tamaños con `du` en el nodo kind del guest de servidor x86, un actor por cada tamaño. La memoria era bytes aleatorios. La carpeta del snapshot de un actor se nombra por el uid del actor.

Los bytes aleatorios son el snapshot más grande que puede tener un actor de ese tamaño. Ejecutamos el mismo actor de nuevo con bytes cero, y con mitad cero y mitad aleatorios.

```figure
id: fig-3-4d
kind: chart
title: tamaño del snapshot en el nodo para tres tipos de memoria
claim: Un actor que sostenía 500 MiB de bytes cero tenía un snapshot de 4.6 MiB, y el mismo actor con bytes aleatorios tenía 504.1 MiB.
caption: Cada punto es el snapshot de un actor en el nodo, y cada línea une los dos tamaños de un tipo de memoria. La línea punteada marca un snapshot tan grande como la memoria sostenida. El texto violeta es la mediana de diez resumes desde el nodo. Medido en el guest de servidor x86. De capture/lab/summary/validation-memory-x86.json.
```

| Memoria que sostiene el actor | Snapshot en el nodo | Copia en el object store | Resume desde el nodo, mediana | Suspend asíncrono, mediana |
|---|---|---|---|---|
| 200 MiB de bytes cero | 4.0 MiB | 1.1 MiB | 0.24 s | 0.35 s |
| 500 MiB de bytes cero | 4.6 MiB | 1.1 MiB | 0.23 s | 0.35 s |
| 200 MiB, mitad cero y mitad aleatorio | 103.8 MiB | 101.1 MiB | 0.28 s | 0.66 s |
| 500 MiB, mitad cero y mitad aleatorio | 254.4 MiB | 251.2 MiB | 0.57 s | 0.79 s |
| 200 MiB de bytes aleatorios | 203.8 MiB | 201.2 MiB | 0.42 s | 0.80 s |
| 500 MiB de bytes aleatorios | 504.1 MiB | 501.3 MiB | 1.07 s | 1.07 s |

**Medimos** seis actores en el guest de servidor x86 (24 vCPU, 47 GB, KVM anidado), uno por cada fila. Cada actor tenía 10 resumes y 10 suspends asíncronos. Los 60 resumes devolvieron 200, y cada conteo continuó. Cada tamaño es una lectura de `du`, en el nodo y en la carpeta de datos del object store.

Así que el tamaño sigue la memoria con datos, y el tiempo de resume sigue los mismos bytes. Un actor con 500 MiB de páginas cero se restauró en 0.23 segundos, tan rápido como un actor que no sostiene nada. No cuentes con eso para un heap real. Un proceso Python con un dict de un millón de valores aleatorios reportó un pico de 245 MiB. Su snapshot en el nodo era de 215.2 MiB. [La sección 3.3](#s-suspendactor-and-resumeactor) tiene su tiempo de resume.

El object store no hizo más pequeños los snapshots aleatorios. Substrate comprime cada objeto antes de la subida {{code}}, y los bytes aleatorios no se comprimen. La copia del actor Python era de 110.1 MiB en el object store, aproximadamente la mitad de su copia en el nodo. Aún no encontramos qué paso lo hizo más pequeño, y esa búsqueda está planeada para la próxima edición.

| Dónde | Con 25 actores suspendidos | Después de eliminarlos |
|---|---|---|
| Snapshots en el nodo | 8,801 MiB | 1 MiB |
| Caché de snapshots en el nodo | 1,765 MiB | 1,765 MiB |
| Object store | 10,824 MiB | 2,064 MiB |

**Medimos** esta huella en el guest de servidor x86 (24 vCPU, 47 GB, KVM anidado). El nodo tenía cinco actores para cada uno de los cinco tamaños, que juntos sostienen 8,750 MiB. Cada actor tenía 3 a 8 minutos de edad. Los 2,064 MiB que se quedaron en el object store pertenecen a golden snapshots. Un template conserva su golden snapshot hasta que elimines el template.

```figure
id: fig-3-4c
kind: chart
title: uso de disco de 25 actores suspendidos, y después de su delete
claim: 25 actores suspendidos que sostenían 8,750 MiB de memoria usaron 8,801 MiB en el nodo y 10,824 MiB en el object store.
caption: Cada par de barras es un lugar. La barra llena es el tamaño con los 25 actores suspendidos, y la barra contorno es el tamaño después de eliminarlos. La línea punteada marca la memoria que los actores sostienen juntos. Medido en el guest de servidor x86. De capture/lab/summary/footprint-x86.json.
```

Un actor posee un snapshot en el object store, o dos después de un suspend asíncrono. Un suspend síncrono elimina el snapshot anterior. Un suspend asíncrono lo conserva, porque el snapshot nuevo aún no es durable. El primer suspend después de que el snapshot nuevo es durable elimina el viejo, y un delete del actor remueve ambos {{docs}}.

Así que planifica el object store para hasta dos veces la memoria con datos en todos los actores suspendidos. Agrega un golden snapshot por cada template. Planifica el disco del nodo para los actores que fueron suspendidos en los últimos 30 minutos. Agrega la caché de snapshots, que aún sostenía 1,765 MiB aquí después de que eliminamos los 25 actores.

## Dos timers deciden dónde está el snapshot

**Snapshot local del nodo:** la copia que el worker escribe al disco de su nodo en un suspend. atelet la posee.

**Snapshot durable:** la copia en el object store. Su estado es `SNAPSHOT_STORAGE_STATE_PENDING` hasta que la subida se completa, y luego `SNAPSHOT_STORAGE_STATE_COMPLETED`.

Después de un suspend asíncrono, atelet ejecuta dos timers por cada snapshot {{code}}.

- `--snapshot-upload-delay`, 5 minutos por defecto: la espera antes de la subida al object store.
- `--snapshot-detach-delay`, 30 minutos por defecto: el tiempo hasta que atelet remueve la copia en el nodo y limpia la asignación de nodo del actor.

Suspendimos cinco actores y leímos su estado cada 10 segundos durante 42 minutos. El quinto actor, a 1,000 MiB, nunca recibió un worker, porque el pool no tenía espacio. No hizo ningún snapshot propio, así que los números de abajo son para cuatro actores.

```listing
title: la subida, cinco minutos después del suspend
source: capture/lab/D-durability/10-watch-part1.tsv
lang: text
note: Tres líneas para el actor d0. El primer snapshot en cada línea, el golden, está recortado.
---
2026-11-12T10:31:10.270Z	d0	suspended-async	ACTOR_STATE_SUSPENDED	kind-control-plane	…SNAPSHOT_OWNER_ACTOR:SNAPSHOT_STORAGE_STATE_PENDING:gen2:kind-control-plane
…
2026-11-12T10:36:01.379Z	d0	state	ACTOR_STATE_SUSPENDED	kind-control-plane	…SNAPSHOT_OWNER_ACTOR:SNAPSHOT_STORAGE_STATE_PENDING:gen2:kind-control-plane
2026-11-12T10:36:12.367Z	d0	state	ACTOR_STATE_SUSPENDED	kind-control-plane	…SNAPSHOT_OWNER_ACTOR:SNAPSHOT_STORAGE_STATE_COMPLETED:gen2:kind-control-plane
```

```listing
title: el detach, treinta minutos después del suspend
source: capture/lab/D-durability/10-watch-part2.tsv
lang: text
note: Dos líneas para el actor d0. El nombre del nodo se vuelve un guion en la quinta columna y al final del snapshot.
---
2026-11-12T11:01:02.649Z	d0	state	ACTOR_STATE_SUSPENDED	kind-control-plane	…SNAPSHOT_OWNER_ACTOR:SNAPSHOT_STORAGE_STATE_COMPLETED:gen2:kind-control-plane
2026-11-12T11:01:13.670Z	d0	state	ACTOR_STATE_SUSPENDED	-	…SNAPSHOT_OWNER_ACTOR:SNAPSHOT_STORAGE_STATE_COMPLETED:gen2:-
```

**Medimos** cuatro actores en el guest de servidor x86 (24 vCPU, 47 GB, KVM anidado), con los timers por defecto. Sostenían 0, 50, 200, y 500 MiB. La subida se completó 301 a 311 segundos después del suspend. La copia del nodo desapareció 1,801 a 1,803 segundos después del suspend. En ese momento los snapshots en el nodo se redujeron de 758 MiB a 1 MiB. Cada tiempo puede llegar hasta 10 segundos tarde, porque ese era nuestro intervalo de muestreo.

```figure
id: fig-3-4
kind: timeline
title: dónde vive un snapshot después de un suspend asíncrono
claim: Durante los primeros cinco minutos después de un suspend asíncrono, la única copia del snapshot nuevo está en un solo nodo.
caption: Cada fila es un actor, con su memoria en MiB. El rosa es el tiempo con una copia, el violeta es el tiempo con dos, y el turquesa es el tiempo con la copia del object store solamente. El punto ámbar es el resume que terminó nuestra vigilancia, con su tiempo en el cliente. Los puntos bajo las filas son el tamaño de los snapshots en el disco del nodo. De capture/lab/summary/timers-x86.json y capture/lab/summary/resume-x86.json.
```

Los tres períodos significan tres cosas distintas para ti.

1. En los primeros 5 minutos, el nodo sostiene la única copia. Si esa copia se pierde, el actor queda `ACTOR_STATE_CRASHED`, y el trabajo desde el último snapshot durable se fue. [La sección 3.5](#s-crashed-and-revertactor) muestra esa pérdida.
2. De 5 a 30 minutos, ambas copias existen. Un resume usa el nodo y toma la línea baja de [la sección 3.3](#s-suspendactor-and-resumeactor).
3. Después de 30 minutos, solo el object store tiene el snapshot. Un resume lo descarga primero y toma aproximadamente el doble de tiempo por cada MiB. Ese número es para un bucket dentro del cluster, y [la sección 8.1](#s-postgres-and-the-object-store) muestra un bucket que está a 20 ms.

La documentación promete ni el inicio ni el final de la subida {{docs}}. Trata los 5 minutos como la exposición más corta, no como un límite.

Nuestra posición: no aceptes el primer período para estado que importa. Un suspend síncrono lo cierra para un actor. Un `--snapshot-upload-delay` más corto en atelet lo hace más corto para el cluster, y no lo cierra. Ejecutamos atelet con 3 segundos y 10 segundos para una prueba, y las 55 peticiones de esa prueba tuvieron éxito. Un detach delay corto ahorra disco de nodo y convierte cada resume en una descarga.

## Un tag es una copia que no depende del nodo

**Tag:** una copia con nombre del snapshot durable de un actor suspendido. `kubectl ate create tag <name> --actor <actor>` hace una. Si el snapshot aún no está subido, la llamada lo sube primero {{code}}. `kubectl ate create actor <new> --tag <name>` crea un actor nuevo que arranca desde la copia.

Un tag tiene su propio objeto en el object store, bajo el atespace y fuera de la carpeta del actor. Así que no necesita el nodo del actor, y no cambia cuando el actor sigue corriendo. Eso convierte a un tag en la única forma de mover el estado de un actor fuera de un nodo que se detuvo.

```listing
title: los tags de un atespace
source: capture/lab/P-node-loss/86-tags.txt
lang: text
note: El archivo completo. Los dos primeros tags son los golden tags de dos templates, y los otros tres son tags que hicimos de dos actores.
---
ATESPACE   NAME                                   SCOPE                 STATE   SNAPSHOT                                                                       FIDELITY                   AGE
lab-n      09fee120-cd19-4121-8bae-5623fcbe70eb   TAG_SCOPE_PUBLISHED   Ready   gs://ate-snapshots/atespaces/lab-n/tags/1010ca2e-25b0-44d6-864f-a31a80da48c2   SNAPSHOT_FIDELITY_MEMORY   147m
lab-n      d8328610-2fdb-4974-a6ab-7c8671586d37   TAG_SCOPE_PUBLISHED   Ready   gs://ate-snapshots/atespaces/lab-n/tags/8d60620d-653e-469f-9dd1-9f11a89ce7e0   SNAPSHOT_FIDELITY_MEMORY   147m
lab-n      keep-t1                                TAG_SCOPE_ATESPACE    Ready   gs://ate-snapshots/atespaces/lab-n/tags/aca8c8e0-6dfd-4ee5-9e55-ced17f7c346e   SNAPSHOT_FIDELITY_MEMORY   12m
lab-n      keep-u1                                TAG_SCOPE_ATESPACE    Ready   gs://ate-snapshots/atespaces/lab-n/tags/13e4dabd-ad64-417f-95a5-ec1d5909c786   SNAPSHOT_FIDELITY_MEMORY   72s
lab-n      pend-u1                                TAG_SCOPE_ATESPACE    Ready   gs://ate-snapshots/atespaces/lab-n/tags/cfefcc57-5a75-418c-ae29-424958706266   SNAPSHOT_FIDELITY_MEMORY   69s
```

**Medimos** tres tags en los casos de parada de nodo, en un segundo guest de servidor x86 (16 vCPU, 23 GB), con un run por caso. Un tag de un actor suspendido con `--mode sync` estaba `Ready` en menos de 1 s. Igual un tag de un actor cuyo snapshot más nuevo aún estaba `PENDING` en el nodo, y sostenía ese estado más nuevo. Luego detuvimos el nodo. Un actor nuevo desde cada tag sirvió su primera petición 1.2 s después del comando de creación, en el otro nodo. Esa primera petición tomó 0.48 a 0.58 s.

Un tag tiene tres límites. Es tan viejo como el suspend que copió, así que el trabajo posterior no está en él. El actor que creas desde él tiene un nombre nuevo. Y no puedes hacerlo después del hecho: `create tag` sobre un actor que estaba sostenido en el nodo detenido falló con `must be ACTOR_STATE_SUSPENDED to be tagged`. [La sección 8.2](#s-when-a-dependency-is-down) usa tags en su runbook para un nodo detenido.

### No borres un golden tag

El golden tag de un template está en la misma lista. Su scope es `TAG_SCOPE_PUBLISHED`, y su nombre es un uid. `kubectl ate delete tag` lo acepta, y nuestra propia limpieza cometió ese error. Borró todos los tags del atespace, y los golden tags de dos templates se fueron con ellos.

```listing
title: un template después de que se borró su golden tag
source: capture/lab/P-node-loss/96-golden-tag-deleted.txt
lang: text
note: Ocho líneas del archivo. Las líneas que crean dos templates nuevos están recortadas.
---
## get actor-templates
ATESPACE   NAME         GOLDEN TAG                             ERROR   AGE
lab-n      ballast-0    d8328610-2fdb-4974-a6ab-7c8671586d37           170m
lab-n      ballast-50   09fee120-cd19-4121-8bae-5623fcbe70eb           170m
## get tags
ATESPACE   NAME   SCOPE   STATE   SNAPSHOT   FIDELITY   AGE
## create actor from template ballast-50
Error: failed to create actor: rpc error: code = FailedPrecondition desc = Tag not found
…
```

El template parece sano y está roto. `get actor-templates` aún lista el golden tag viejo, y la columna `ERROR` está vacía. Cada `create actor --template` falla con `Tag not found`. Vimos esto una vez, en el mismo guest. Hicimos templates nuevos para continuar. Si un golden tag se puede restaurar es una prueba para la próxima edición.

```takeaways
- Elige SNAPSHOT_FIDELITY_MEMORY solo cuando los procesos deban continuar.
- Mantén los archivos que deban sobrevivir en un volumen durableDir en los dos niveles inferiores.
- Escribe el actor de modo que pueda arrancar desde sus archivos, también en el nivel de memoria.
- Planifica el disco del nodo y el espacio del object store desde la memoria con datos en tus actores.
- Espera un arranque completo de la aplicación en cada resume bajo los dos niveles inferiores.
- Trata un snapshot PENDING como una copia en un solo nodo.
- Baja --snapshot-upload-delay, o suspende con --mode sync, para estado que no puedas perder.
- Etiqueta un actor suspendido cuyo estado debas poder mover fuera de su nodo.
- Borra tags por nombre, y nunca un tag con TAG_SCOPE_PUBLISHED que un template liste.
```

Sources: capture/lab/summary/timers-x86.json, capture/lab/summary/footprint-x86.json, capture/lab/summary/validation-memory-x86.json, capture/lab/summary/validation-fidelity-x86.json, capture/lab/summary/demos-x86.json, capture/lab/summary/kagent-turns-x86.json, capture/lab/V-validation/01-compressible/10-compressible.tsv, capture/lab/V-validation/02-python-runtime/10-python.tsv, capture/lab/V-validation/04-fidelity/10-fidelity.tsv, capture/lab/D-durability/10-watch-part1.tsv, capture/lab/D-durability/10-watch-part2.tsv, capture/lab/D-durability/00-atelet-args.txt, capture/lab/C-resume-vs-size/20-storage-footprint.txt, capture/lab/C-resume-vs-size/23-storage-after-delete.txt, capture/lab/C-resume-vs-size/snapdir-b200-1.txt, capture/lab/C-resume-vs-size/31-atelet-args-patched.txt, capture/lab/C-resume-vs-size/32-object-store.tsv, capture/lab/K-kagent/session1/turn1.txt, capture/lab/K-kagent/session1/turn2.out, capture/lab/K-kagent/session1/actor-template.yaml, capture/lab/B-lifecycle/20-trace-ops.tsv, capture/lab/B-lifecycle/22-actor-after-async-suspend.yaml, capture/lab/P-node-loss/86-tags.txt, capture/lab/P-node-loss/80-tag-rescue.tsv, capture/lab/P-node-loss/85-tag-rescue-running-and-pending.tsv, capture/lab/P-node-loss/96-golden-tag-deleted.txt, capture/lab/summary/node-loss-x86.json. Agent Substrate v1.0.0: cmd/ateapi/internal/controlapi (CreateTag, DeleteTag), api/ateapi/v1/ateapi.proto (SnapshotFidelity, Snapshot, SnapshotStorageState), cmd/atelet/internal/snapshottracker/background.go (the two delays), internal/objectstoreplugin/node.go (compressed objects), docs/reference/api-guide.md (Snapshot Storage Layout, Snapshot lifetime, Eviction).