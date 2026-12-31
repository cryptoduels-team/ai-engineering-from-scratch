---
id: deny-wins-and-the-two-scopes
title: Why the deny for example.com was refused
card: sandboxes
kind: concept
level: 2
roles: [agentic-ai-engineer, forward-deployed-ai-engineer]
rounds: [screen, system-design]
tags: [sandbox, network-policy, allow, deny, scope]
minutes: 8
lessons: []
manuals: [docker-sandboxes-101#s-sbx-policy-init-allow-deny-and-check-network, docker-sandboxes-101#s-org-policies-profiles-and-the-audit-log]
practice: []
cheatsheet: [sandbox-policy]
related: [sandboxes/blocked-host-reads-as-timeout]
updated: 2026-11-03
---

`sbx policy init balanced` dio una política global con 194 entradas de allow. Un desarrollador agrega `example.com` con `--sandbox m101-policy`, luego intenta un deny para el mismo host al mismo nivel, y recibe un rechazo. Explica la gramática de reglas, los dos scopes, y el orden en que el autorizador decide una conexión.

## Respuesta corta

Una regla de allow es una lista separada por comas de nombres de host, dominios, direcciones IP o prefijos CIDR, con globs como `*.example.com`, `**.example.com`, `api?.example.com`, `example.com:443` y `**` para todo host; un allow cubre TCP salvo que `--protocol` diga lo contrario, y un deny cubre TCP y UDP. Las reglas viven en dos scopes, global por defecto y local con `--sandbox`. Para el mismo nombre de host o CIDR un deny gana sobre un allow, así que la CLI rechaza un deny que entre en conflicto con un allow en el mismo scope y tú quitas primero el allow. El autorizador se detiene en un deny coincidente, admite en un allow de cualquier scope activo, y si no niega como `implicit`.

## Respuesta completa

### Qué fija `init`

`policy init` fija la primera política global, no un valor predeterminado por sandbox. Corre una vez con `allow-all`, `balanced` o `deny-all`, y `sbx policy reset` o `sbx daemon start --policy` empiezan de nuevo. El preset balanced en el host grabado tenía seis grupos de red y dos reglas de filesystem, todos con `created_via: default`. La lista cambia entre versiones sin changelog, así que lee `sbx policy ls --wide --json` antes de confiar en ella.

### Scope, procedencia y quién puede editar

Una regla agregada con `--sandbox` imprime `scope: sandbox:<name>`, `layer: local`, `origin: scoped`, `created_via: added` y `editable: true`. El grant de un kit llega como `created_via: provisioned` con `editable: false`, y `--source kit` lo lista. `--deny-network HOST` en `create` o `run` agrega un deny por sandbox en la creación, y la ayuda dice por qué eso es seguro bajo governance: un deny local solo puede hacer el egress más estrecho, nunca más ancho.

### El orden de decisión

1. Un deny coincidente termina el recorrido al instante, y el deny también cubre UDP y la búsqueda de nombre.
2. Un allow de cualquier scope activo admite el host.
3. Nada coincidió: negación `implicit`, con la razón `No matching allow rule (default deny)`, que bajo balanced o deny-all se vuelve una solicitud de aprobación.

Un host sin puerto se evalúa en el puerto 443, y `check network` comprueba solo acceso de red, nunca un método o ruta HTTP. Un nombre de host permitido no se comprueba contra reglas CIDR por la dirección a la que resuelve.

### Bajo governance de organización

Cuando una política de organización está activa, solo las reglas de allow de organización otorgan acceso. Las reglas de allow locales y de kit quedan inactivas, y las reglas de deny locales y de kit siguen aplicando. Un deny local incluso gana a un requisito de aprobación de organización: la solicitud se bloquea y no aparece ningún prompt.

| Regla | Evaluada bajo governance |
|---|---|
| allow de organización | sí |
| deny de organización | sí |
| allow local | no |
| deny local | sí |
| allow de kit | no |
| deny de kit | sí |

## Seguimientos

- **Nivel 2:** Haces allow de `*.example.com` y niegas un CIDR que cubre su dirección. ¿Qué pasa con una conexión a `api.example.com`? Esperado: se permite; un nombre de host permitido no se comprueba contra reglas CIDR por la dirección resuelta.
- **Nivel 3:** Un kit otorgó `example.com` a un sandbox y quieres que esté bloqueado ahí. ¿Qué haces, dado que la regla del kit no es editable? Esperado: agrega un deny local con `--deny-network` o `sbx policy deny network --sandbox`, porque un deny gana y un deny local solo estrecha.
- **Nivel 3:** ¿Por qué se puede confiar en un deny local bajo governance central? Esperado: solo puede reducir el egress; se evalúa mientras los allows locales no, e incluso suprime un prompt de aprobación de organización.
- **Nivel 4:** ¿Cómo mantienes honesta una lista de políticas grabada entre versiones? Esperado: captura `sbx policy ls --wide --json` con la versión y la fecha, porque el preset cambia sin changelog.

## Respuestas equivocadas

- "La regla posterior gana, así que agrega el deny después del allow." Un deny gana sin importar el orden, y la CLI rechaza el par en conflicto en un mismo scope.
- "Un deny de nombre de host también bloquea la dirección a la que resuelve." Las reglas de host y las reglas CIDR se evalúan aparte; un nombre de host permitido se salta el chequeo CIDR.
- "`policy init` fija el default de cada sandbox nuevo." Fija una política global; las reglas por sandbox vienen de `--sandbox`, `--deny-network` o un kit.

## Enseñado en

La [sección de política](../../../manuals/docker-sandboxes-101/sections/3-3-sbx-policy-init-allow-deny-and-check-network.md) da la gramática, los scopes y el conflicto grabado, y la [sección de governance](../../../manuals/docker-sandboxes-101/sections/7-2-org-policies-profiles-and-the-audit-log.md) imprime la tabla de precedencia.