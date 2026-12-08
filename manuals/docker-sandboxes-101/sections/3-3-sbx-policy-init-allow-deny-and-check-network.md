# sbx policy init, allow network, deny network y check network

> Un preset global más reglas de allow y deny en dos scopes deciden cada conexión, el deny siempre gana, y `check network` consulta al mismo autorizador sin enviar nada.

Tu agente reporta que `npm install` falló con un error de conexión, y la sandbox no guarda historial de shell que explique por qué. La pregunta es qué regla decidió. `sbx policy` responde en dos mitades: `ls` muestra las reglas que existen, y `check network` da la decisión que tendría un host.

Al terminar esta sección puedes inicializar una política, agregar una regla en el scope correcto y predecir la decisión para cualquier host.

## El preset y la política global

**policy init:** fija la primera política global, no un default para cada sandbox {{help-sbx sbx policy init}}. Se corre una sola vez, antes de la primera sandbox, con `allow-all`, `balanced` o `deny-all`, y `sbx policy reset` o `sbx daemon start --policy` empiezan de nuevo {{help-sbx sbx daemon start}}. El host de la captura eligió `balanced` en v0.47.0, y `sbx policy ls` mostró entonces una política, `local-policy`, con `network: 194 allow` ([la captura](manuals/docker-sandboxes-101/capture/out/03-policy-ls.txt)). El JSON wide lista ocho reglas con `created_via: default`: seis grupos de red y dos reglas de filesystem que permiten cualquier ruta. La lista cambia entre releases sin changelog ([conflicto C23](#s-ref-sources-and-the-conflicts-register)), así que esta es la lista tal como quedó grabada el 2026-10-08:

```listing
title: dos de los seis grupos de red de balanced
source: capture/out/03-policy-balanced.json
lang: json
note: Cada grupo se corta después de sus primeros recursos. Los otros grupos son default-code-and-containers, default-os-packages, default-cloud-infrastructure y default-cert-validation.
---
      "id": "default-ai-services",
      "name": "default-ai-services",
      "policy_id": "local-policy",
      "scope": "global",
      "applies_to": "all",
      "resource_type": "network",
      "decision": "allow",
      "resources": [
        "api.anthropic.com:443",
        "statsig.anthropic.com:443",
        "platform.claude.com:443",
…
        "**.openai.com:443",
…
      "id": "default-package-managers",
…
        "registry.npmjs.org:443",
…
        "pypi.org:443",
…
      "provenance": {
        "created_via": "default"
      },
      "actions": [
        "net:connect:tcp"
      ]
```

## Gramática de las reglas y scope

**Regla de allow:** una lista separada por comas de nombres de host, dominios, direcciones IP o prefijos CIDR {{help-sbx sbx policy allow network}}. Las formas son `example.com`, `*.example.com`, `**.example.com`, `api?.example.com`, `api[12].example.com`, `example.com:443`, `[2001:db8::1]:443`, un CIDR y `**` para cualquier host. Un `*` suelto y un glob escapado se rechazan {{help-sbx sbx policy allow network}}. Una regla de allow cubre TCP salvo que `--protocol` diga lo contrario, y una regla de deny cubre TCP y UDP {{help-sbx sbx policy deny network}}. La captura muestra ambas: el allow regresó como `(example.com [tcp])` y el deny como `(example.com [tcp,udp])` ([las capturas](manuals/docker-sandboxes-101/capture/out)). El deny también avisó que el egress UDP sigue bloqueado hasta que `feature.udp-egress` se active.

Dos scopes existen desde v0.29.0 ([conflicto C41](#s-ref-sources-and-the-conflicts-register)): global, el default, y `local`, que `--sandbox` acota a una sola sandbox {{help-sbx sbx policy allow network}}. Una regla agregada con `--sandbox m101-policy` imprimió `Rule added to policy local (scope: sandbox:m101-policy): <uuid>`, y `sbx policy inspect` muestra su scope, capa, origen y procedencia:

```listing
title: la regla de allow acotada a la sandbox
source: capture/out/09-inspect-rule.json
lang: json
note: El objeto de política exterior y el campo remove_command se cortan.
---
      "id": "<uuid>",
      "name": "<uuid>",
      "policy_id": "<uuid>",
      "scope": "sandbox:m101-policy",
      "applies_to": "sandbox:m101-policy",
      "resource_type": "network",
      "decision": "allow",
      "resources": [
        "example.com"
      ],
      "origin": "scoped",
      "layer": "local",
      "status": "active",
      "editable": true,
      "sandbox_id": "m101-policy",
      "provenance": {
        "created_via": "added"
      },
      "actions": [
        "net:connect:tcp"
      ]
```

`--deny-network HOST` en `create` o `run` agrega el mismo tipo de deny por sandbox en la creación. La ayuda explica por qué eso es seguro bajo governance: un deny local solo puede estrechar el egress, nunca ensancharlo {{help-sbx sbx create}}. Un kit agrega reglas con `created_via: provisioned`, y `sbx policy ls --source org` en el host de la captura imprimió `No policies match the selected filters.` ([la captura](manuals/docker-sandboxes-101/capture/out/03-policy-org.txt)).

**El deny gana:** para el mismo nombre de host o CIDR, una regla de deny gana sobre una regla de allow. Un nombre de host permitido no se comprueba contra las reglas CIDR por la dirección IP a la que resuelve {{help-sbx sbx policy deny network}}.

La CLI rechaza un deny que entre en conflicto con un allow en el mismo scope: `deny: "example.com" conflicts with existing allow rule "<uuid>"` ([la captura](manuals/docker-sandboxes-101/capture/out/09-deny-conflict.txt)). La captura eliminó el allow con `sbx policy rm network --sandbox m101-policy --id <uuid> --force` antes de que el deny fuera aceptado. Bajo governance de organización, solo las reglas de allow de organización otorgan acceso, mientras que las reglas de deny locales y de kit siguen aplicando {{docs-sbx Precedence}}, y [org policies](#s-org-policies-profiles-and-the-audit-log) imprime esa tabla.

`policy ls` filtra con `--source local|org|kit`, `--decision`, `--type`, `--created-via default|added|provisioned|approval`, `--protocol`, `--wide` para obtener `RULE_ID`, y `--json` {{help-sbx sbx policy ls}}. Una fila wide trae columnas `METHOD` y `PATH`. Las docs las llenan con las flags `--method` y `--path`. La ayuda de `sbx policy allow network` en v0.47.0 no lista ninguna de las dos flags, así que este manual marca las reglas HTTP locales como sin verificar. [El proxy](#s-sbx-policy-log-and-the-proxy) vuelve sobre ellas.

## check network

**policy check network:** una llamada de solo lectura que ejecuta en el daemon el mismo autorizador de políticas que aplica la red de la sandbox {{help-sbx sbx policy check}}. Un host sin puerto se evalúa con el puerto 443, y el comando comprueba solo el acceso de red, no el método ni la ruta HTTP {{help-sbx sbx policy check network}}. Sale con 1 ante una denegación. La captura lo corrió sobre `example.com` en el contexto `m101-policy` antes de cualquier regla, después del allow y después del deny:

```listing
title: la denegación explícita después de la regla de deny
source: capture/out/09-check-deny.json
lang: json
note: La denegación implícita en 09-check-verbose.json tiene deny_kind implicit, sin origen, sin regla, y la razón No matching allow rule (default deny).
---
{
  "action": "net:connect:tcp",
  "allowed": false,
  "context": "sandbox:m101-policy",
  "deny_kind": "explicit",
  "governance": {
    "active": false
  },
  "origin": "local",
  "reason": "Denied by local rule",
  "resource_type": "net:domain",
  "resource_value": "example.com:443",
  "rule": "local:<uuid>",
  "target": "example.com:443",
  "type": "network"
}
```

Después del allow, la misma llamada regresó `"allowed": true` sin el campo `rule` ([la captura](manuals/docker-sandboxes-101/capture/out/09-check-allowed.json)). El chequeo global de `api.anthropic.com` hizo lo mismo bajo `"context": "global"` ([la captura](manuals/docker-sandboxes-101/capture/out/03-policy-check-anthropic.json)). Las dos denegaciones difieren en `deny_kind`: `implicit` no nombra ninguna regla, y `explicit` nombra `local:<uuid>`. Una denegación implícita también es lo que la sandbox convierte en un pedido de aprobación, como muestra la sección siguiente. [La figura](#fig-3-3) recorre la solicitud por el mismo orden.

```figure
id: fig-3-3
kind: decision
title: cómo se decide una petición a example.com:443
claim: Un deny que hace match termina el recorrido de inmediato, un allow de cualquier scope activo admite el host, y una petición que no hace match con nada se deniega como implícita.
caption: Lee de arriba a abajo. Cada caja de la izquierda es una pregunta que hace el autorizador, y la caja de la derecha es la respuesta que grabó la captura. Las flechas discontinuas en rosa son denegaciones. De capture/out/09-check-deny.json, 09-check-allowed.json, 03-policy-check-anthropic.json, 09-check-verbose.json y 09-blocked.txt.
```

```takeaways
- Corre `sbx policy init balanced` una sola vez, y lee `sbx policy ls --wide --json` antes de confiar en la lista.
- Agrega reglas estrechas con `--sandbox`, y guarda las reglas globales para los hosts que todo agente necesita.
- Elimina el allow antes de agregar un deny para el mismo host en el mismo scope.
- Comprueba con `sbx policy check network --sandbox NAME host:port --json` y lee `deny_kind` y `rule`.
```

Sources: help-sbx sbx policy init, sbx daemon start, sbx policy allow network, sbx policy deny network, sbx policy ls, sbx policy inspect, sbx policy rm network, sbx policy check, sbx policy check network, sbx create (research/sources/help-sbx.md); docs-sbx Policy concepts, Local policy, Monitoring policies (research/sources/docs-sandboxes.md); research/conflicts-register.md rows C23, C41; capture/out/03-policy-init.txt, 03-policy-ls.txt, 03-policy-org.txt, 03-policy-balanced.json, 03-policy-check-anthropic.json, 09-allow.txt, 09-deny.txt, 09-deny-conflict.txt, 09-inspect-rule.json, 09-rm-allow.txt, 09-check-verbose.json, 09-check-allowed.json, 09-check-deny.json, 12-policy-kit.txt