# Atespaces y nombres

> Un atespace agrupa actores, templates, y tags en la API de Substrate, y no es un namespace de Kubernetes, aunque los dos a menudo comparten nombre.

Ejecutaste `kubectl get ns` para encontrar dónde viven tus actores. Encontraste un namespace con el nombre de tu demo, con pods worker adentro y ningún actor. Luego creaste un segundo atespace para un equipo nuevo, y su template aún corría en el pool del primer equipo. Ambos resultados se siguen de un hecho: Substrate mantiene dos listas de nombres, y las conecta solo con etiquetas.

Al terminar esta sección puedes crear un atespace y nombrar en él un actor y un template. También puedes seleccionar un pool de workers desde un template, y encontrar un snapshot en el object store desde su URI.

## Un atespace no es un namespace

**Atespace:** el grupo al que pertenecen un actor, un ActorTemplate, y un tag en la API de Substrate. Un atespace es una fila en Postgres. Debe existir antes de crear algo en él, y solo puedes eliminarlo cuando está vacío {{docs}}.

| Objeto | Dónde vive | Cómo lo listas |
|---|---|---|
| Atespace | API de Substrate, global | `kubectl ate get atespaces` |
| Actor | API de Substrate, en un atespace | `kubectl ate get actors -a <atespace>` |
| ActorTemplate | API de Substrate, en un atespace | `kubectl ate get actor-templates -a <atespace>` |
| Tag | API de Substrate, en un atespace | `kubectl ate get tags -a <atespace>` |
| Política de acceso | API de Substrate, una por cada atespace | [sección 5.2](#s-access-policies) |
| WorkerPool, pods worker | Kubernetes, en un namespace | `kubectl get workerpools -n <namespace>` |
| Registro de worker | API de Substrate, global | `kubectl ate get workers` |

Nuestra configuración de prueba hizo ambos tipos de objeto con un mismo nombre. Esa es nuestra elección, y Substrate no la pidió.

```listing
title: un namespace, un WorkerPool, y un atespace, todos nombrados por nosotros
source: capture/lab/_scripts/c1-ballast-setup.sh
lang: bash
note: Líneas del script que preparó las pruebas de resume. El spec del pool y las líneas entre las tres partes están recortadas.
---
kind: Namespace
metadata:
  name: lab-c
…
kind: WorkerPool
metadata:
  name: ballast
  namespace: lab-c
  labels:
    workload: ballast
…
kubectl apply -f pool.yaml
kubectl ate create atespace lab-c 2>&1 | tail -1
```

`kubectl apply` escribió el namespace y el pool a Kubernetes. `kubectl ate create atespace` escribió una fila a través de `ate-api-server`. El demo del quickstart hace lo mismo con el nombre `ate-demo-counter`, así que un usuario nuevo ve un nombre y asume un objeto.

```figure
id: fig-3-6
kind: tree
title: un atespace contra un namespace de Kubernetes
claim: Un atespace sostiene templates, actores, y tags, un namespace sostiene pools de workers, y solo un selector de etiquetas los une.
caption: Lee cada árbol de arriba abajo. El árbol izquierdo está en Postgres y el derecho en Kubernetes. La flecha punteada es el workerSelector del template. Los nombres son de nuestras pruebas de resume. De capture/lab/_scripts/c1-ballast-setup.sh y capture/lab/C-resume-vs-size/tmpl-200.yaml.
```

El atespace es la frontera del acceso. Un rol en un atespace cubre cada actor y cada template en él, y no existe ningún grant para un solo actor {{docs}}. No reuses el nombre de un atespace eliminado. La documentación advierte que una petición autorizada para el atespace viejo puede alcanzar el nuevo {{docs}}.

## La selección de pool cruza namespaces

Un template selecciona sus workers con `workerSelector.matchLabels`. El scheduler compara esas etiquetas con las etiquetas del objeto WorkerPool. No lee las etiquetas de los pods, y no lee el namespace del pool {{code}}. Cada worker lleva una copia de las etiquetas de su objeto WorkerPool, y el scheduler coincide contra esa copia.

Tres reglas se siguen del código y la documentación.

- Solo coinciden etiquetas iguales. No existen expresiones de conjunto {{code}}.
- Un actor puede agregar su propio selector. El scheduler aplica ambos selectores juntos, así que el selector del actor solo estrecha la elección. Un cambio toma efecto en el siguiente resume {{code}}.
- Un template sin selector puede correr en todos los pools {{docs}}.

Así que el namespace de un pool no es una cerca. Un template en cualquier atespace puede nombrar las etiquetas de cualquier pool, y el RBAC de Kubernetes sobre ese namespace no lo detiene {{code}}. Ningún documento en v1.0.0 declara esta regla. Se sigue del código, y nuestra ejecución de abajo lo confirma.

Lo ejecutamos. Creamos un atespace `xa` y ningún namespace de Kubernetes con ese nombre. Un template en `xa` seleccionó `workload: vpool`, la etiqueta de un pool en el namespace `lab-v`.

```listing
title: un actor del atespace xa en un pod worker del namespace lab-v
source: capture/lab/V-validation/07-cross-namespace-pool/13-actors.txt
lang: text
note: Ambas líneas del archivo. Las últimas tres columnas están recortadas.
---
ATESPACE   NAME   TEMPLATE     STATE                 WORKER POD                     …
xa         x1     xa/cross-0   ACTOR_STATE_RUNNING   lab-v/vpool-69595c64bf-p4slt   …
```

El template construyó su golden snapshot en ese pool, y el actor corrió en un pod worker de `lab-v`.

Un selector que no coincide con ningún pool es el error opuesto, y Substrate no lo rechaza. Creamos un segundo template en `xa` con la etiqueta `workload: no-such-pool`. La llamada de create tuvo éxito. El template nunca recibió un golden tag, y su columna `ERROR` se quedó vacía. Una petición a un actor de ese template falló.

```listing
title: una petición a un actor cuyo template no coincide con ningún pool
source: capture/lab/V-validation/07-cross-namespace-pool/10-cross.tsv
lang: text
note: Una línea de la traza.
---
2026-11-12T12:51:40.304Z	call-unmatched-selector	503	5.060180	actor xa/x2 unavailable: no worker has room for the actor
```

**Medimos** ambos templates una vez en el guest de servidor x86 (24 vCPU, 47 GB, KVM anidado). La primera petición al actor en el pool de `lab-v` devolvió 200 en 0.26 segundos. La petición con el selector equivocado esperó 5.06 segundos por su 503.

Ese es el texto de un pool lleno, palabra por palabra. `ate-api-server` registró la misma razón para el template 8 veces en 40 segundos de su log, y el template no mostró ningún error. Cuando veas `no worker has room for the actor`, compara el selector con las etiquetas del pool antes de agregar workers. [La sección 8.3](#s-symptom-cause-fix) tiene la fila.

kagent muestra la convención que llena este hueco. Escribe el nombre y el namespace del pool en dos etiquetas, y sus templates seleccionan ambas.

```listing
title: el selector que kagent escribe en su template
source: capture/lab/K-kagent/session1/actor-template.yaml
lang: yaml
note: Las últimas cuatro líneas del archivo.
---
workerSelector:
  matchLabels:
    kagent.dev/worker-pool-name: kagent-default
    kagent.dev/worker-pool-namespace: kagent
```

La segunda etiqueta parece una comprobación de namespace, y es una etiqueta como cualquier otra. Un pool en otro namespace con las mismas dos etiquetas coincidiría.

La lista de workers tiene un filtro por cada lista de nombres.

```listing
title: los filtros de kubectl ate get workers
source: capture/lab/A-quickstart/60-state.log
lang: text
note: Cuatro líneas del texto de ayuda que imprimió el comando.
---
-a, --atespace string        filter worker pods hosting actors in a specific atespace
…
-n, --namespace string       scope output to a specific Kubernetes namespace
--sandbox-class string   filter by sandbox class (e.g. gvisor, microvm)
-l, --selector string        filter by worker pool labels
```

## Nombres

Cada nombre en la API de Substrate es una etiqueta DNS: letras minúsculas, dígitos, y guiones, máximo 63 caracteres {{code}}. Un nombre se fija en el momento de la creación.

| Qué | Forma | Ejemplo de nuestras ejecuciones |
|---|---|---|
| Dirección del actor | `<atespace>/<name>` | `ate-demo-counter/my-counter-1` |
| Referencia de template | `<atespace>/<name>` | `lab-c/ballast-200` |
| uid del actor | asignado por el servidor | `6f80f612-7547-4f5b-b3ab-831595621806` |
| Nombre del worker | el uid del pod worker | `c572e96d-dd9b-4500-b0e3-880a98d9f61d` |
| Nombre del golden tag | el uid del template | `b9f97b82-b187-419d-8789-6c8c7b8a6c8c` |
| actor de kagent | `session-<session id>` | `session-01a1cf43-d760-747a-b907-5e0640126e4e` |

La dirección del actor es la forma que más leerás. Los textos de error la usan. `kubectl ate` toma sus dos mitades como `-a` y el nombre, y el router la lee de un header de petición. [La sección 6.1](#s-the-router-and-ingress) cubre ese header.

El uid importa cuando eliminas un actor y lo creas de nuevo con el mismo nombre. El actor nuevo recibe un uid nuevo. Las rutas de snapshot usan el uid, así que el actor nuevo no puede restaurarse desde el estado del viejo {{docs}}.

## El layout de URI de snapshot que vimos

Cada snapshot en un objeto actor tiene un `snapshotUri`. El atespace y el owner son parte del path.

```listing
title: las dos URIs de snapshot de my-counter-1 después de su primer suspend
source: capture/lab/B-lifecycle/22-actor-after-async-suspend.yaml
lang: yaml
note: Dos líneas del archivo. La primera es el golden snapshot, y la segunda es el snapshot del actor.
---
snapshotUri: gs://ate-snapshots/atespaces/ate-demo-counter/tags/ad19ee28-1519-432a-bcc5-40cf99cce3ca
…
snapshotUri: gs://ate-snapshots/atespaces/ate-demo-counter/actors/6f80f612-7547-4f5b-b3ab-831595621806/snapshots/8faccdff-15cc-493d-8474-5ebcb1c18d56
```

| Owner | Layout |
|---|---|
| Un tag | `<location>/atespaces/<atespace>/tags/<tag uid>` |
| Un actor | `<location>/atespaces/<atespace>/actors/<actor uid>/snapshots/<snapshot uuid>` |
| Un actor, en el nodo | `/var/lib/ate/snapshots/<actor uid>/local-checkpoint/<snapshot uuid>` |

Vimos tres detalles que el layout no te dice.

- En una instalación kind la ubicación es `gs://ate-snapshots/`, aunque el store es el pod rustfs en el cluster.
- kagent fija una ubicación para cada template, y sus URIs empiezan con `s3://ate-snapshots/kagent/`. Ese campo es una feature de preview en el proyecto upstream {{docs}}.
- La última parte de una URI golden es el uid del tag. No es el nombre del tag, que es el uid del template.

El atespace está en el path por una razón. Un object store puede otorgar acceso por prefijo de path, así que puedes dar a un equipo lectura de los snapshots de un atespace {{docs}}. No probamos un grant así.

Nuestra posición: usa un nombre para el atespace y el namespace cuando un equipo posee ambos, como hacen los demos. Luego trata las etiquetas de tus pools como colocación, y no como una cerca. Cualquier atespace puede nombrarlas, y no encontramos ningún ajuste en v1.0.0 que limite un pool a un atespace. Elige las etiquetas con propósito, y comprueba qué templates las nombran.

```takeaways
- Crea el atespace antes del primer template, con kubectl ate create atespace.
- Lista actores con kubectl ate, porque kubectl get muestra solo pools y pods.
- Etiqueta cada WorkerPool con propósito, porque cualquier template puede seleccionarlo por etiqueta.
- Dale a cada template un workerSelector, para que no pueda correr en todos los pools.
- Comprueba el selector contra las etiquetas del pool cuando un template nuevo no recibe golden tag.
- Lee el atespace, el owner, y el uid de un snapshot desde su URI.
- No reuses el nombre de un atespace eliminado.
```

Sources: capture/lab/_scripts/c1-ballast-setup.sh, capture/lab/C-resume-vs-size/tmpl-200.yaml, capture/lab/C-resume-vs-size/pool.yaml, capture/lab/C-resume-vs-size/02-templates.txt, capture/lab/C-resume-vs-size/actor-b200-1-suspended.json, capture/lab/C-resume-vs-size/snapdir-b200-1.txt, capture/lab/A-quickstart/60-state.log, capture/lab/A-quickstart/50-create-actor.log, capture/lab/B-lifecycle/22-actor-after-async-suspend.yaml, capture/lab/B-lifecycle/26-actor-after-revert.yaml, capture/lab/K-kagent/session1/actor-template.yaml, capture/lab/K-kagent/session1/actors-after-turn1.json, capture/lab/D-durability/46-after-reboot-followup.txt, capture/lab/V-validation/07-cross-namespace-pool/10-cross.tsv, capture/lab/V-validation/07-cross-namespace-pool/12-kubernetes-namespace-xa.txt, capture/lab/V-validation/07-cross-namespace-pool/13-actors.txt, capture/lab/V-validation/07-cross-namespace-pool/15-templates-with-unmatched-selector.txt, capture/lab/V-validation/07-cross-namespace-pool/tmpl-cross-none.yaml, capture/lab/V-validation/10-preview-feature/13-ateapi-lines.log. Agent Substrate v1.0.0: api/ateapi/v1/ateapi.proto (ResourceMetadata, Selector, Actor.worker_selector, Worker), docs/reference/glossary.md (Atespace), docs/reference/resource-model.md, docs/reference/api-guide.md (Snapshot Storage Layout, Best Practices), docs/guides/authorization.md (roles and limits), cmd/atecontroller/internal/workersync/syncer.go (worker labels are the labels of the WorkerPool object).