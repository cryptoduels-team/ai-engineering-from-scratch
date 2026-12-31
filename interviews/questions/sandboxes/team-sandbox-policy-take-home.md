---
id: team-sandbox-policy-take-home
title: Six engineers, one repository, one reviewable sandbox setup
card: sandboxes
kind: take-home
level: 4
roles: [agentic-ai-engineer, forward-deployed-ai-engineer]
rounds: [take-home, system-design]
tags: [sandbox, network-policy, kit, environment-file, secrets, take-home]
minutes: 60
lessons: []
manuals: [docker-sandboxes-101#s-sbx-policy-init-allow-deny-and-check-network, docker-sandboxes-101#s-sbx-policy-log-and-the-proxy, docker-sandboxes-101#s-com-docker-sandbox-capabilities, docker-sandboxes-101#s-sbxenv-yaml-and-sbx-env-plan, docker-sandboxes-101#s-clone-and-run-sandbox-source, docker-sandboxes-101#s-sbx-secret-set-import-and-set-custom]
practice: []
cheatsheet: [docker-sandboxes, sandbox-policy]
related: [sandboxes/deny-wins-and-the-two-scopes, sandboxes/kit-grants-union-and-widen, sandboxes/clone-mode-and-the-hidden-hook]
updated: 2026-11-03
---

Take-home. Seis ingenieros corren agentes de código contra un repositorio. Requisitos: los agentes alcanzan el registro de paquetes y una API interna, y en esa API solo `GET` y `POST`, nunca `DELETE`; un agente nunca puede cambiar hooks ni scripts en el repositorio del host; existe una clave de provider compartida y nunca entra a una VM; un contribuyente nuevo recibe la misma configuración desde un archivo comprobado y ve un plan antes de que nada corra; y todo host que alcanzó un agente debe ser explicable después. Entrega la elección de política, el kit, el archivo de entorno, el manejo del secret, las pruebas que lanzas y la evidencia que un revisor debe esperar.

## Respuesta corta

Inicializa un preset global y registra `sbx policy ls --wide --json` antes de confiar en él. Pon los host compartidos en un `network-policy@2` del kit como entradas acotadas con `hosts` y `methods` más un deny de `DELETE`, para que el grant viaje con la referencia del kit y llegue como `created_via: provisioned`, no como allows locales de seis laptops. Usa modo clon a través del objeto de workspace del archivo de entorno para que el repositorio del host entre en solo lectura, guarda la clave con `sbx secret set` y deja que `credential@1` la ligue para que la VM vea `proxy-managed`, y comprueba `sbxenv.yaml` con `sbx env plan` como gate. Prueba con `check network --json` para un host permitido, uno negado y uno sin match, con una petición real desde adentro para la regla de método, y entrega el plan, el listado de política, los resultados del check y las filas del `policy log`.

## Respuesta completa

### Preset de política

`policy init` fija la primera política global una sola vez. `deny-all` convierte todo host sin match en una solicitud de aprobación; `balanced` lanza una lista de allow default larga que cambia entre versiones sin changelog. En cualquier caso, el listado grabado con la versión y la fecha es parte del entregable. Las reglas del equipo van en el kit, no en reglas globales, porque una regla de kit viaja con la referencia y no es editable por el dueño del sandbox. Bajo governance de organización, las reglas de allow locales y de kit quedan inactivas, así que los host del registro y la API entonces también necesitan reglas de allow de organización.

### Kit

Una capability `network-policy@2` con una cadena de host para el registro y un objeto acotado para la API: `hosts`, `methods: [GET, POST]`, y una entrada de deny para `DELETE`. Una entrada acotada otorga esas peticiones y nada más en ese host, un deny gana en la unión, y el runtime responde a una petición rechazada con `403`. Agrega `credential@1` para el proveedor con `apiKey.proxyManaged`, y recuerda que todo dominio inject debe aparecer en la lista de allow de la misma fase. Construye con un builder `docker-container` y fija el digest.

### Archivo de entorno

`sbxenv.yaml` declara `name`, `agent`, el kit como un `source` o referencia, el workspace en su forma de objeto para modo clon, `secrets` y `bindings`, y `ports` opcionales. El archivo se liga solo lectura dentro del sandbox, porque un agente que puede editarlo decide de qué pregunta el siguiente plan. Evita comandos `lifecycle` del host salvo que aceptes el costo: corren en el host con los privilegios del usuario, y un entorno que declare alguno de ellos pregunta en cada invocación.

### Secrets

La clave entra con `sbx secret set`, acotada global o por sandbox, y el agente ve un centinela. Nunca `-e`, nunca `env:` en el archivo. Un plan muestra un valor de secret literal como su digest SHA-256, que es la pista de que fue a parar al lugar equivocado.

### Pruebas a lanzar

1. `sbx policy check network --sandbox NAME <registry>:443 --json` devuelve `allowed: true`; el host de la API igual; un host sin relación devuelve `deny_kind: implicit`, y un host que negaste devuelve `explicit` con su id de regla.
2. Un `DELETE` real desde dentro del sandbox recibe `403` con el cuerpo del proxy, porque ni `check network` ni `policy log` evalúan un método o una ruta.
3. `sbx env plan` en un clon fresco imprime solo filas `+` y la advertencia de comando del host solo si conservaste un bloque `lifecycle`; un segundo plan tras un cambio de argumento imprime una fila `~`.
4. `git push` a `origin` desde dentro falla y `git fetch sandbox-<name>` en el host trae el commit.
5. `env | grep -c proxy-managed` adentro es distinto de cero y el receptor que controlas registra el valor real solo en el host ligado.

### Evidencia

La salida del plan, el listado de política con versión y fecha, el descriptor del kit y su digest, los tres resultados JSON de `check network`, la transcripción del `403`, y las filas de `policy log --json` con `proxy_type` y `rule` para cada host alcanzado.

## Seguimientos

- **Nivel 3:** ¿Por qué no dejar que cada ingeniero agregue los dos host con `sbx policy allow network`? Esperado: seis copias derivan y son editables; una regla de kit viaja con la referencia y es provisioned. Bajo governance ambos dejan de otorgar, y solo aplican las reglas de allow de organización.
- **Nivel 4:** ¿Cómo demuestras que la regla de método se sostiene cuando el comando de check no ve métodos? Esperado: envía una petición real desde adentro y espera el `403` del proxy; el log registra solo host y conteos.
- **Nivel 4:** El plan de un contribuyente muestra una fila `!`. ¿Qué significa? Esperado: un recurso que el entorno aplicó antes y ya no declara; revisa antes de aplicar.
- **Nivel 4:** El archivo conserva un bloque `lifecycle`. ¿Qué le dices al equipo? Esperado: corre en el host con sus privilegios, pide confirmación en cada invocación, aprobarlo confía en el script, y `--skip-host-commands` existe para un pase en seco.

## Respuestas equivocadas

- "Permite `**` y confía en el mount de clon." `**` otorga todo host; la lista de allow deja de significar algo.
- "Pon la key bajo `env:` para que todos la reciban." Es una variable simple dentro de la VM y en toda plantilla guardada desde ella; usa `secrets` y el proxy.
- "Monta el repositorio `:ro` para proteger los hooks." El agente tampoco puede hacer commit; el modo clon le da un clon escribible y mantiene el host en solo lectura.

## Enseñado en

La [sección de política](../../../manuals/docker-sandboxes-101/sections/3-3-sbx-policy-init-allow-deny-and-check-network.md) y la [sección del proxy](../../../manuals/docker-sandboxes-101/sections/3-4-sbx-policy-log-and-the-proxy.md) dan las reglas y el log, la [sección de capacidades](../../../manuals/docker-sandboxes-101/sections/4-2-com-docker-sandbox-capabilities.md) da las entradas acotadas, la [sección del archivo de entorno](../../../manuals/docker-sandboxes-101/sections/4-4-sbxenv-yaml-and-sbx-env-plan.md) da el plan, y las secciones de [clon](../../../manuals/docker-sandboxes-101/sections/3-2-clone-and-run-sandbox-source.md) y [secrets](../../../manuals/docker-sandboxes-101/sections/3-5-sbx-secret-set-import-and-set-custom.md) dan los otros dos requisitos.