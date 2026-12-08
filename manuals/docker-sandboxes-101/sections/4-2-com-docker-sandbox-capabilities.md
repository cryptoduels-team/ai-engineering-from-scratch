# Las capabilities `com.docker.sandbox/*`

> Un kit no se concede nada a sí mismo: cada capability está tipada y versionada, el resolver une un workload con sus mixins, y cualquier ampliación en una actualización se detiene para aprobación.

El mixin `gh` que publicó un colega alcanza `api.github.com` con tu token. Quieres saber exactamente qué peticiones puede hacer con ese token, y qué cambia cuando llega la versión 2. Ambas respuestas están en su lista `capabilities`.

Al terminar esta sección puedes leer esa lista, predecir el conjunto de concesiones fusionado y decir qué actualización detendrá y pedirá aprobación.

## Peticiones tipadas y versionadas

**Capability:** una petición tipada en la lista `capabilities` de un kit, para algo que el kit necesita y no puede suministrar por sí mismo {{kitspec §7}}. El host responde cada una: concedida, rechazada o con prompt.

Cada entrada tiene un `type` de la forma `<namespace>/<name>@<version>`, un `name` de display opcional y una flag `optional` {{kitspec §7}}. Su `config` se decodifica estrictamente para los tipos que define la especificación, así que una clave desconocida es un error {{kitspec §7}}. La versión nombra el esquema de config, así que `network-policy@1` y `@2` existen ambos y un descriptor declara una de ellos {{kitspec §7.1}}. Un tipo que describe una política aparece una sola vez {{kitspec §7.1}}, mientras que los tipos con forma de instancia se repiten una vez por cosa pedida, como `credential@1` por servicio y fase.

Los tipos desconocidos se permiten por diseño, porque los tipos nuevos son como crece el formato {{kitspec §7.3}}. Un tipo desconocido requerido falla la resolución, y uno opcional se salta y se registra.

## Los diecinueve tipos en el pin

| Tipo | Forma | Qué pide |
|---|---|---|
| `network-policy@1` | singleton | hosts que la sandbox puede alcanzar, por fase |
| `network-policy@2` | singleton, exclusivo con `@1` | hosts más métodos HTTP y paths |
| `credential@1` | por servicio y fase | un servicio al que se autentica el workload |
| `ssh-agent@1` | por fase | lo que firma el agente SSH reenviado |
| `volume@1` | por path | almacenamiento persistente o tmpfs |
| `host-mount@1` | por path | un directorio del host, que comparte la clave de almacenamiento con `volume@1` |
| `port@1` | por puerto de contenedor y transporte | un puerto publicado |
| `usb-device@1` | instancia | una coincidencia de dispositivo USB |
| `resources@1` | singleton | límites de CPU, memoria y GPU, una restricción más que una concesión |
| `privileged@1` | singleton, sin config | un contenedor privilegiado |
| `long-running@1` | singleton, sin config | seguir corriendo sin ninguna sesión adjunta |
| `lifecycle@1` | singleton | hooks de instalación, hooks de arranque, archivos, el argv interactivo |
| `agent-context@1` | singleton | el archivo de instrucciones del agente |
| `agent-sessions@1` | singleton | los verbos headless prompt y resume |
| `agent-skills@1` | por path | dónde lee el agente las skills |
| `agent-skill@1` | por nombre efectivo | una skill incluida |
| `git-identity@1` | singleton, sin config | el nombre y el email de git del runtime |
| `kit-registry@1` | singleton, sin config | alcanzar el registry de kits propio del runtime, donde los builds hacen push y pull |
| `sbx@1` | singleton, sin config | lanzar el workload de una manera particular, con la identidad que declara la imagen |

La tabla es `kitspec §7.2` en el tag `v3.0.0-m.8`. La rama principal agrega un vigésimo, `com.docker.sandbox/agent-interactive-sessions@1`, como singleton {{kitspec-main §7.2}}, sin lanzar en el pin. El tipo más nuevo en sbx mismo llegó con la versión fijada. Un kit puede declarar `com.docker.sandbox/long-running@1` para mantener una sandbox local corriendo después de que todas sus sesiones se desconectan {{rel-sbx v0.47.0}}.

## network-policy@2 y credential@1

Una entrada `network-policy@2` es una cadena de host simple o un objeto con `hosts`, `methods` y `paths` {{kitcap network-policy@2}}. Una cadena de host concede la conexión para cualquier protocolo, como hacía `@1`. Una entrada con `methods` o `paths` está acotada: concede esas peticiones HTTP y nada más en ese host. Las entradas deny listan qué rechazar, y un deny gana {{kitcap network-policy@2}}. Una petición rechazada recibe un status, porque un runtime debe responderla con el status HTTP `403` {{kitcap network-policy@2}}. El proxy que aplica esto es el de [la sección del log de política](#s-sbx-policy-log-and-the-proxy).

Una entrada `credential@1` nombra un `service` y un `phase`, y nunca el lugar donde se guarda el secreto {{kitcap credential@1}}. Con `apiKey.proxyManaged`, el valor real se queda en el host {{kitcap credential@1}}. Cada dominio `inject` debe aparecer en la lista de allow de la misma fase {{kitcap credential@1}}. El binding que lo responde es el que guarda [la sección de secretos](#s-sbx-secret-set-import-and-set-custom).

## Resolución y el conjunto fusionado

Un runtime debe incluir exactamente un kit `workload` en cada composición {{kitspec §5.3}}. Debe fallar cuando dos kits proveen el mismo nombre normalizado {{kitspec §5.3}}, así que `claude` más `claude-mixin` se rechaza. A lo largo del conjunto, las entradas allow se unen por fase, las entradas deny se unen por fase, y el deny gana en el resultado {{kitcap network-policy@2}}. Cuando un kit permite un host sin reservas, la entrada acotada de otro kit para ese host se descarta, porque la unión es la concesión sin reservas {{kitspec §9.5}}. [La figura](#fig-4-2) ejecuta esa aritmética sobre tres kits.

```figure
id: fig-4-2
kind: tree
title: tres kits se resuelven en un conjunto de concesiones
claim: Un workload y dos mixins se fusionan en un conjunto de concesiones donde los allows se unen, el deny gana, y un deny eliminado en la siguiente versión se detiene para aprobación.
caption: Lee de arriba hacia abajo. Los tres kits son el hello-kit capturado, el ejemplo gh de kitspec §2 y el ejemplo de config network-policy@2 de su página de capability. El bloque teal es el lock. De capture/fixtures/kits/hello-kit/kit.yaml, kitspec §5.3, §7.4, §9.5 y las páginas de kitcap.
```

## Cómo se ve una concesión dentro de sbx

El host de la grabación corrió un mixin v2, así que las filas capturadas vienen de `permissions.network.allow` en lugar de una entrada v3. El daemon guarda la concesión como una regla de política que el dueño de la sandbox no puede editar:

```listing
title: la regla allow del kit en la sandbox m101-kit
source: capture/out/12-policy-kit.json
lang: json
note: El array rules tiene un elemento, cortado a los campos nombrados en el texto.
---
      "name": "kit:m101-kit",
…
      "scope": "sandbox:m101-kit",
…
      "resource_type": "network",
      "decision": "allow",
      "resources": [
        "example.com"
      ],
…
      "editable": false,
…
        "created_via": "provisioned",
```

`sbx policy check network example.com --sandbox m101-kit --json` responde entonces `"allowed": true` ([la captura](manuals/docker-sandboxes-101/capture/out/12-check-kit.json)). La regla lleva `created_via: provisioned` y responde a `--source kit`, que es como [la sección de política](#s-sbx-policy-init-allow-deny-and-check-network) distingue una regla del kit de una que agregaste tú.

## Actualizaciones y el lock

Cada concesión se mapea a un conjunto normalizado. Un consumidor que controla actualizaciones guarda ese conjunto en su archivo de lock y compara cada candidato contra él {{kitspec §7.4}}. Una versión nueva cuyo conjunto se queda dentro del guardado puede aplicarse en silencio. Cualquier ampliación debe detenerse para aprobación.

La lista es explícita. Guarda una entrada allow nueva, una entrada deny eliminada, y una credential, path o port nueva. El acceso de escritura sobre un path de skills de solo lectura también está en ella. Un deny eliminado cuenta, porque el deny era parte de lo que hacía aceptable la concesión {{kitspec §7.4}}. `optional` no cambia el conjunto {{kitspec §7.4}}. Seis tipos no aportan nada a él: `resources@1`, `lifecycle@1`, `agent-context@1`, `agent-sessions@1`, `sbx@1` y `long-running@1` {{kitspec §7.4}}.

```takeaways
- Lee la lista `capabilities` de un kit antes de ejecutarlo, y trata cada entrada como una petición que respondes tú.
- Espera que los allows se unan entre kits, y escribe un `deny` cuando otro kit no debe ampliar un host.
- Revisa cada actualización que agregue un allow, una credential, un path o un port, o elimine un deny.
```

Sources: kitspec §5.3, §7, §7.1, §7.2, §7.3, §7.4, §9.5 (research/sources/SPEC-v3-at-v3.0.0-m.8.md); kitspec-main §7.2 (research/sources/SPEC-v3.md, unreleased); kitcap network-policy@2, credential@1 (research/sources/kit-capabilities.md); rel-sbx v0.47.0 (research/sources/sbx-releases.md); capture/fixtures/kits/hello-kit/kit.yaml; capture/out/12-policy-kit.json, 12-policy-kit.txt, 12-check-kit.json