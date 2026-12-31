# Políticas de acceso por atespace

> Una política de acceso otorga uno de tres roles sobre un atespace, y el atespace es la unidad más pequeña que Substrate puede proteger.

Dos equipos comparten un cluster. El equipo A no debe poder suspender, leer, ni copiar los actores del equipo B. Buscas una forma de otorgar acceso a un actor o un template, y la API no tiene ninguna. La unidad de acceso es el atespace, y ese hecho moldea cómo divides tu trabajo.

Al terminar esta sección puedes escribir una política de acceso y decir qué permite cada rol. También nombrar lo que una política no puede separar.

La mayoría de nuestras ejecuciones usaron el owner por defecto. Para esta sección usamos una ServiceAccount, `alice`, y el atespace `lab-v`. Le dimos ningún rol, luego el rol viewer, luego el rol editor, y registramos qué permitió la API. Los textos de denegación y los listados de políticas de abajo vienen de esa ejecución. Las reglas que no ejecutamos están marcadas como código o documentación.

## Cómo se comprueba una llamada

`ate-api-server` comprueba cada llamada en dos pasos {{docs}}. La autenticación convierte la credencial en un principal, como [autenticación de clientes](#s-client-authentication) describe. La autorización luego permite la llamada en uno de tres casos:

- el principal es un bootstrap owner
- una política de acceso le da al principal un rol que permite la llamada
- el llamador es un componente de Substrate con el rol de sistema que la llamada necesita

En cualquier otro caso la llamada falla con `PermissionDenied`. La autorización no se puede apagar. El modelo corre dentro de `ate-api-server` en un motor OpenFGA embebido, y guarda sus datos en la misma base de datos Postgres que los actores.

**Política de acceso:** la lista de role bindings para un alcance. Cada alcance tiene máximo una política, y su nombre es `default`.

```figure
id: fig-5-2
kind: tree
title: dos alcances de política de acceso, y los roles de cada uno
claim: Un rol en el alcance global se sostiene en cada atespace, y un rol en un atespace se sostiene solo ahí.
caption: Lee de arriba abajo. Las cajas azules son los alcances que una política puede cubrir. La caja punteada sostiene los roles de sistema, que vienen de certificados de pod. Los nombres de atespace son ejemplos. De docs/guides/authorization.md y cmd/ateapi/internal/authz/model.fga en v1.0.0.
```

## Dos alcances, cinco roles

Una política cubre el alcance global o un atespace. El alcance global tiene dos roles y un atespace tiene tres. Los roles heredan: un owner también es editor, y un editor también es viewer.

| Rol | Puede | No puede |
|---|---|---|
| global owner | todo lo de las filas de abajo, crear atespaces, manejar workers | emitir un actor JWT |
| global viewer | leer cada atespace, listar workers | cambiar nada |
| atespace owner | todo lo que puede un editor, escribir la política del atespace, eliminar el atespace | tocar otro atespace |
| atespace editor | crear, restaurar, suspender, revertir y eliminar actores, escribir templates, políticas de egress y tags | cambiar la política |
| atespace viewer | leer actores, templates, tags, políticas de egress y la política | cambiar nada |

Los workers no tienen atespace. Solo un rol global puede listarlos, así que un equipo con un rol de atespace no puede ejecutar `kubectl ate get workers`.

## Bootstrap owners

**Bootstrap owner:** un principal de la flag del servidor `--authz-bootstrap-owners` que siempre sostiene el rol global owner, diga lo que diga la política.

El servidor lee la lista al arranque y no empieza con una lista vacía {{docs}}. Con `ate-setup`, el default es la ServiceAccount compartida `ate-client`, y el instalador imprime una advertencia sobre ella. La distribución kagent de Substrate agrega su propio controller a la lista. Leímos este argumento del Deployment `ate-api-server` de nuestro cluster de kagent {{run}}:

```listing
title: los bootstrap owners en una instalación de kagent
source: capture/lab/K-kagent/inventory/deploy-ate-api-server.yaml
lang: yaml
note: Un argumento del contenedor ate-api-server.
---
        - --authz-bootstrap-owners=spiffe://cluster.local/ns/kagent/sa/kagent-controller,system:serviceaccount:ate-system:ate-client
```

Dos principales son owners de esa instalación. El primero es el certificado de pod del controller de kagent. El segundo aún es `ate-client`, así que la advertencia de [autenticación de clientes](#s-client-authentication) se aplica también a una instalación de kagent.

Para un cluster compartido, fija la lista a los principales de tus operadores y mantenla corta. Otorga el rol global owner a los administradores diarios en la política global. Puedes quitar un rol en una política a través de la API. Solo puedes quitar un bootstrap owner con un reinicio del servidor.

## Escribe una política

Una política es un manifest corto. Este es el archivo que le dio el rol viewer a la ServiceAccount `alice` sobre `lab-v`.

```listing
title: el archivo de política que creamos
source: capture/lab/V-validation/08-access-control/policy-viewer.yaml
lang: yaml
note: El archivo completo.
---
metadata:
  name: default
bindings:
- role: viewer
  members:
  - user:system:serviceaccount:ate-users:alice
```

Un miembro es el principal con el prefijo `user:`. Tres comandos crean, leen, y cambian una política. Siguen el patrón de los otros objetos `kubectl ate`:

```bash
kubectl ate create access-policy -a lab-v -f policy-viewer.yaml
kubectl ate get access-policy -a lab-v -o yaml > current.yaml
kubectl ate update access-policy -a lab-v -f current.yaml
```

El cuarto comando remueve todos los bindings del alcance. Ejecútalo solo cuando signifiques eso:

```bash
kubectl ate delete access-policy -a lab-v
```

Para el rol editor cambiamos una palabra en la salida de `get -o yaml` y enviamos ese archivo con `update`. Esta es la política guardada después del update.

```listing
title: la política guardada después del update a editor
source: capture/lab/V-validation/08-access-control/15-policy-lab-v-editor.yaml
lang: yaml
note: El archivo completo. El servidor agregó el uid, los tiempos, y la versión.
---
bindings:
- members:
  - user:system:serviceaccount:ate-users:alice
  role: editor
metadata:
  createTime: "2026-11-12T12:51:47.968679335Z"
  name: default
  uid: a06fc82d-e269-4ce3-8471-00c1b537adff
  updateTime: "2026-11-12T12:51:51.605795572Z"
  version: "2"
```

Usa `--global` en lugar de `-a` para la política global. Cuatro reglas te ahorran un comando fallido {{code}}:

- Una política global acepta `owner` y `viewer`. Una política de atespace también acepta `editor`.
- `update` reemplaza la política entera. Necesita el `metadata.uid` y `metadata.version` que imprime `get -o yaml`, y falla si la política cambió después de tu `get`.
- No puedes eliminar la política global. Actualízala sin bindings.
- Un cambio se aplica a la siguiente llamada.

Las políticas de egress siguen la misma regla de `update`. Nuestro primer `update egress-policy` falló hasta que el manifest llevó ambos campos {{run}}.

## Qué se le rechazó a cada rol

Ejecutamos la misma ServiceAccount a través de cuatro etapas. Cada denegación tiene el código gRPC `PermissionDenied` y la misma frase, con el permiso faltante y el alcance en ella.

```listing
title: un viewer intenta crear un actor
source: capture/lab/V-validation/08-access-control/10-access.tsv
lang: text
note: Una línea de la traza. El tiempo y el nombre del paso al inicio de la línea están recortados.
---
…Error: failed to create actor: rpc error: code = PermissionDenied desc = permission denied: principal "user:system%3Aserviceaccount%3Aate-users%3Aalice" lacks "can_create_actor" on "atespace:lab-v" 
```

| Rol de `alice` en `lab-v` | Llamada | Resultado |
|---|---|---|
| ninguno | listar actores en `lab-v` | denegado: lacks `"can_list_actors"` on `"atespace:lab-v"` |
| ninguno | listar atespaces | denegado: lacks `"can_list_atespaces"` on `"global:root"` |
| viewer | listar actores y templates en `lab-v` | permitido |
| viewer | crear un actor en `lab-v` | denegado: lacks `"can_create_actor"` on `"atespace:lab-v"` |
| viewer | listar actores en el atespace `lab-c` | denegado: lacks `"can_list_actors"` on `"atespace:lab-c"` |
| viewer | listar workers | denegado: lacks `"can_list_workers"` on `"global:root"` |
| editor | crear, suspender, y eliminar un actor en `lab-v` | permitido |
| editor | crear un actor en `lab-c` | denegado: lacks `"can_create_actor"` on `"atespace:lab-c"` |
| editor | crear una política de acceso en `lab-c` | denegado: lacks `"can_create_access_policy"` on `"atespace:lab-c"` |
| ninguno, después de que el owner borró la política | listar actores en `lab-v` | denegado: lacks `"can_list_actors"` on `"atespace:lab-v"` |

**Medimos** la demora de un cambio de rol en el guest de servidor x86 (24 vCPU, 47 GB, KVM anidado), una vez por cada cambio. La primera llamada 2 segundos después del create fue permitida, y también la primera llamada 2 segundos después del update. La llamada 0.2 segundos después del delete fue denegada. Así que un cambio tomó efecto dentro de 2 segundos, y el delete dentro de 0.2 segundos.

Dos detalles de la denegación te ayudan. El error nombra el principal con cada dos puntos escrito como `%3A`, así que decodifícalo antes de pegarlo en una política. Y el alcance `global:root` en una denegación significa que ningún rol de atespace puede permitir la llamada.

Después de la instalación, el alcance global no tenía ninguna política: `kubectl ate get access-policy --global` respondió `global has no access policy`. La identidad compartida `ate-client` aún era owner de todo, porque es un bootstrap owner.

## Qué no puede separar una política

El atespace es la única frontera. Cinco límites se siguen, y debes diseñar alrededor de cada uno {{docs}}.

- **Ningún grant para un actor o un template.** Un editor de un atespace puede cambiar cada actor en él.
- **Ningún grupo.** Un miembro es un principal. Un equipo de diez necesita diez miembros.
- **Un editor puede copiar un actor.** Un tag es una copia de la memoria y del disco de un actor, con cada secreto en él. Cualquier editor puede crear un tag e iniciar un actor nuevo desde él.
- **Los nombres cargan los grants.** Si eliminas un atespace y creas uno con el mismo nombre, una petición tardía para el viejo puede aplicar al nuevo. Nunca uses un nombre de atespace dos veces. [Atespaces y nombres](#s-atespaces) explica las reglas de nombres.
- **El router no lee políticas.** Un cliente en la lista del router alcanza actores en cada atespace.

Nuestra ejecución con kagent agrega un caso práctico {{run}}. kagent puso cada sesión de cada agente en un atespace llamado `kagent`. En esa instalación, las políticas de Substrate no pueden separar a dos usuarios de kagent. Ese trabajo le pertenece a kagent.

## Roles de sistema

Los componentes de Substrate sostienen roles que ninguna política puede otorgar. Cada rol está ligado al certificado de pod de un componente por una flag de `ate-api-server` {{docs}}.

| Rol | Sostenido por | Permite |
|---|---|---|
| `ingress_router` | `atenet-router` | restaurar cualquier actor, listar actores en todos los atespaces |
| `egress_gateway` | `atenet-egress`, y cualquier otra identidad que nomes con la flag repetible `--egress-gateway-spiffe-id` | leer actores y políticas de egress, emitir actor JWTs |
| `atelet` | `atelet` en cada nodo | leer la política de egress de cualquier actor |
| `controller` | `ate-controller` | crear, get, listar, actualizar, eliminar y drenar workers |
| `api_server_sidecar` | el pod `ate-api-server`, cuyos sidecars lo comparten | leer actores, para que el plugin del object store pueda limitar una credencial de almacenamiento a un actor {{code}} |

Dos filas merecen una segunda mirada. El router puede restaurar cada actor, y por eso la lista del router en [autenticación de clientes](#s-client-authentication) importa tanto. Y solo el egress gateway puede emitir un actor JWT. Un global owner no puede, porque el token permite a su portador actuar como el actor. [Actor JWTs](#s-actor-jwts) sigue ese token.

## Nuestra posición

Usa un atespace para cada grupo que no deba leer los actores de los otros. Acepta que esta es la única línea que consigues. Reemplaza el bootstrap owner por defecto antes de que una segunda persona use el cluster. No cuentes con Substrate para separar a los usuarios finales de tu producto. Tu propio servicio debe hacerlo, delante tanto de la API como del router.

```takeaways
- Divide los equipos por atespace, porque no existe ningún grant más pequeño.
- Reemplaza ate-client como bootstrap owner antes de compartir un cluster.
- Ejecuta get -o yaml antes de cada update, y conserva metadata.uid y metadata.version.
- Dale el rol editor solo a personas a quienes se les permita copiar cada actor del atespace.
- Nunca crees un atespace con un nombre que ya usaste.
```

Sources: capture/lab/V-validation/08-access-control/10-access.tsv, capture/lab/V-validation/08-access-control/policy-viewer.yaml, capture/lab/V-validation/08-access-control/14-policy-lab-v-viewer.yaml, capture/lab/V-validation/08-access-control/15-policy-lab-v-editor.yaml, capture/lab/V-validation/_scripts/v4-items-5-12.sh, capture/lab/K-kagent/inventory/deploy-ate-api-server.yaml, capture/lab/K-kagent/session1/actors-after-create.json, capture/lab/A-quickstart/22-deploy-ate-system-retry.log, capture/lab/F-egress/envoy/19-first-run-update-refused.txt; docs/guides/authorization.md, docs/guides/authentication.md at v1.0.0; cmd/kubectl-ate/internal/cmd/access_policy.go, cmd/ateapi/internal/authz/registry.go, cmd/ateapi/internal/authz/model.fga, api/ateapi/v1/ateapi.proto (AccessPolicy) at v1.0.0.