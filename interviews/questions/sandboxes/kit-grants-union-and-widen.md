---
id: kit-grants-union-and-widen
title: Two mixins, one host, and the update that must stop
card: sandboxes
kind: design
level: 3
roles: [agentic-ai-engineer, forward-deployed-ai-engineer]
rounds: [system-design, design-review]
tags: [sandbox, kit, capabilities, network-policy, supply-chain]
minutes: 10
lessons: []
manuals: [docker-sandboxes-101#s-com-docker-sandbox-capabilities, docker-sandboxes-101#s-syntax-docker-sandbox-kit-3-and-kit-yaml, docker-sandboxes-101#s-sbx-kit-pack-push-sign-and-verify]
practice: []
cheatsheet: [docker-sandboxes, sandbox-policy]
related: [sandboxes/deny-wins-and-the-two-scopes, protocols/descriptor-pin-rug-pull]
updated: 2026-11-03
---

Tu composición es un workload y dos mixins. El mixin A permite `api.example.com` sin restricciones. El mixin B permite `api.example.com` solo con `methods: [GET]` y niega `DELETE` sobre él. La próxima semana el mixin A lanza una versión que quita una de sus entradas de deny y agrega un `credential@1`. Predice el conjunto de grants fusionados, di qué actualizaciones aplican en silencio, y diseña el paso de revisión.

## Respuesta corta

Las entradas de allow se unen por fase, las entradas de deny se unen por fase, y el deny gana sobre el resultado. El allow de host sin restricciones de A se traga la entrada `GET` acotada de B, porque la unión de un grant sin restricciones y uno acotado es el grant sin restricciones, mientras el deny de `DELETE` de B sobrevive y gana. Cada grant se mapea a un conjunto normalizado que el consumidor guarda en su lock file, y una versión candidata cuyo conjunto se queda dentro del conjunto guardado aplica en silencio; toda ampliación se detiene para aprobación, y un deny removido y una credencial nueva están ambos en esa lista, así que la versión nueva de A se detiene dos veces.

## Respuesta completa

### Qué es una capability

Un kit no se otorga nada a sí mismo. Cada entrada en `capabilities` es una petición tipada y versionada, `<namespace>/<name>@<version>`, que el host responde con granted, refused o prompted. El `config` se decodifica estrictamente para los tipos que define la especificación, así que una clave desconocida es un error, y la razón es política: una clave mal escrita que el analizador ignorara sería una política que falta sin advertencia. Los tipos desconocidos están permitidos por diseño; un tipo desconocido requerido falla la resolución y uno opcional se salta y se registra.

### network-policy@2 y credential@1

Una entrada `network-policy@2` es una cadena de host simple, que otorga la conexión para cualquier protocolo, o un objeto con `hosts`, `methods` y `paths`, que otorga esas peticiones HTTP y nada más en ese host. Las entradas de deny listan qué rechazar, y el runtime responde a una petición rechazada con status HTTP `403`. Una entrada `credential@1` nombra un `service` y una `phase` y nunca el lugar donde se guarda el secret, y todo dominio `inject` debe aparecer en la lista de allow de la misma fase.

### Resolución

Una composición tiene exactamente un `workload`, y dos kits que proveen el mismo nombre normalizado fallan la resolución. Dentro de `sbx`, el grant llega como una regla de política con `created_via: provisioned` y `editable: false`, que `--source kit` lista, y `check network` responde `allowed: true` para él.

### Actualizaciones y el lock

La lista de ampliación es explícita: una entrada de allow nueva, una entrada de deny removida, una credencial nueva, ruta o puerto, y acceso de escritura sobre una ruta de skills de solo lectura. Un deny removido cuenta porque el deny era parte de lo que hacía aceptable el grant. `optional` no cambia el conjunto. Seis tipos no contribuyen a él: `resources@1`, `lifecycle@1`, `agent-context@1`, `agent-sessions@1`, `sbx@1` y `long-running@1`.

### El paso de revisión

1. Construye con un builder `docker-container`, porque el driver por defecto descarta la anotación del descriptor y una imagen sin ella no es un kit para ningún consumidor.
2. Fija cada kit por digest y guarda su conjunto normalizado; diffa el conjunto en cada candidata.
3. Exige firmas: fija `kit.trustedSigners` antes de `kit.requireSignature`, o solo pasan las identidades propias del vendor.
4. Deja que el diff decida: un subconjunto aplica, una ampliación abre un ticket que nombra la entrada, y un deny removido es una ampliación.

## Seguimientos

- **Nivel 3:** ¿Por qué el decodificador estricto trata una clave desconocida como error en vez de advertencia? Esperado: una clave ignorada en silencio es una política que está ausente sin que nadie lo sepa.
- **Nivel 3:** Quieres que se sostenga el grant solo-`GET` de B. ¿Qué cambias? Esperado: quita el allow sin restricciones de A, o agrega entradas de deny para los otros métodos en B, ya que un deny gana mientras un allow acotado se traga uno sin restricciones.
- **Nivel 4:** ¿Qué tipos de capability nunca disparan aprobación al actualizarse, y por qué eso es seguro? Esperado: los seis tipos de restricción y lanzamiento, porque no piden nada del host.
- **Nivel 4:** Un kit publicado no muestra anotación de descriptor en su índice. ¿Qué pasó y qué hace un consumidor? Esperado: el builder por defecto la descartó; un consumidor que no encuentra anotación en el índice lee el manifest de plataforma, y una imagen sin ninguna en ninguna parte no es un kit.

## Respuestas equivocadas

- "El grant más estrecho gana cuando los kits se solapan." Los allows se unen; la entrada sin restricciones se traga la acotada, y solo un deny estrecha.
- "`optional: true` hace que una capability sea segura de agregar." Cambia si la resolución falla, no el conjunto de grants.
- "Todo bump de versión necesita aprobación." Una candidata cuyo conjunto se queda dentro del conjunto guardado aplica en silencio; el lock es lo que hace eso barato y seguro.

## Enseñado en

La [sección de capacidades](../../../manuals/docker-sandboxes-101/sections/4-2-com-docker-sandbox-capabilities.md) da la unión, el deny y la lista de ampliación, la [sección del descriptor](../../../manuals/docker-sandboxes-101/sections/4-1-syntax-docker-sandbox-kit-3-and-kit-yaml.md) muestra el decode estricto y la anotación descartada, y la [sección de firma](../../../manuals/docker-sandboxes-101/sections/4-3-sbx-kit-pack-push-sign-and-verify.md) nombra los ajustes del firmante.