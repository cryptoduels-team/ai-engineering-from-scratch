---
id: exfil-through-an-allowed-host
title: The allowlist that still lets the repository leave
card: sandboxes
kind: design
level: 4
roles: [agentic-ai-engineer, forward-deployed-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [design-review, system-design]
tags: [sandbox, network-policy, exfiltration, http-rules, proxy]
minutes: 12
lessons: []
manuals: [docker-sandboxes-101#s-sbx-policy-log-and-the-proxy, docker-sandboxes-101#s-com-docker-sandbox-capabilities, docker-sandboxes-101#s-org-policies-profiles-and-the-audit-log]
practice: []
cheatsheet: [sandbox-policy, ai-security-incidents]
related: [sandboxes/blocked-host-reads-as-timeout, sandboxes/kit-grants-union-and-widen, sandboxes/governance-narrows-never-widens]
updated: 2026-11-03
---

El preset balanced permite `github.com:443` y `**.github.com:443`. Un revisor argumenta que un agente que lee un repositorio privado puede publicar su contenido en un issue o un gist en ese mismo host permitido, así que la lista de allow es teatro. Evalúa la afirmación, di qué puede y no puede ver el producto en esa conexión, y diseña la reducción.

## Respuesta corta

La afirmación se sostiene para reglas de host: un allow de host permite toda petición a ese host con cualquier método, ruta y cuerpo; el propio staff del proveedor dijo en 2026 que un cuerpo de issue o un gist en un host permitido no se bloquea, y el manual registra la afirmación como discutida sin ninguna captura que la pruebe. En una conexión permitida el proxy corre `forward-bypass`, un túnel sin inspección y sin inyección de credenciales; termina TLS solo para hablar en un host bloqueado o para inyectar en un host con una credencial ligada. La reducción es una regla HTTP, una entrada `network-policy@2` de un kit con `methods` y `paths` o una regla HTTP de organización, menos lectura para empezar: modo clon con secrets fuera del repositorio, y deny-all con aprobaciones para que un host inesperado espere a una persona.

## Respuesta completa

### Qué ve el proxy, y cuándo

Los agentes envían HTTP y HTTPS por un proxy forward, y el otro TCP se reenvía de forma transparente; ambas rutas hacen cumplir la política. El invitado confía en la autoridad certificadora del proxy, que es por lo que un host bloqueado recibe un `403` dentro de TLS con un cuerpo de aprobación. Después de un allow, la petición grabada recibió `HTTP/1.0 200 Connection established` y luego el `HTTP/2 200` propio del origen, y el log la clasificó como `forward-bypass`. Así que en la ruta que preocupa al revisor, el proxy es una tubería. `policy log` guarda una fila por host con un conteo de peticiones, no un cuerpo.

### Qué no puede decir una regla de host

Un deny cubre TCP, UDP y la búsqueda de nombre, y ICMP no se puede permitir. Un allow no dice nada sobre método ni ruta. La respuesta del producto es la regla HTTP: una entrada `network-policy@2` con `hosts`, `methods` y `paths` otorga esas peticiones y nada más, una entrada de deny puede rechazar un método en un host, y el proxy responde a una petición rechazada con `403`. Un allow de red es un techo que las reglas HTTP tallan. Se siguen dos límites. Ni `check network` ni `policy log` evalúan un método o una ruta, así que la única prueba es una petición real. Y los flags locales `--method` y `--path` están ausentes de la ayuda de v0.47.0, así que las reglas HTTP vienen de kits o de una política de organización.

### Qué agrega governance

Una regla de red de organización puede ser HTTP, un destino con métodos y patrones de ruta, y puede exigir aprobación. Bajo governance solo los allows de organización otorgan, así que un desarrollador no puede ensanchar de nuevo el host. El registro de auditoría para `http_request` lleva método, host, puerto y ruta, que es el primer lugar donde la forma de la petición se vuelve visible a posteriori, y nunca el cuerpo.

### El diseño

1. Reduce el conjunto legible: modo clon, sin secrets en el repositorio, mountless donde la tarea lo permita.
2. Reemplaza el allow de host para el host de código con entradas acotadas: rutas de lectura con `GET`, la única ruta de escritura que el flujo necesita con `POST`, un deny para el resto.
3. Mantén deny-all o balanced con aprobaciones, para que un destino nuevo sea una decisión humana que deja una regla `created_via: approval`.
4. Pon las reglas acotadas en un kit o una política de organización, fija el kit, y trata todo allow nuevo como una ampliación que se detiene.
5. Prueba con un `DELETE` real y un post real a una ruta fuera del grant, esperando `403`, y conserva las filas del `policy log` como registro de los host alcanzados.

Lo que queda abierto se dice claro: un `POST` acotado a la única ruta de escritura sigue siendo un canal. El diseño encoge el canal a la petición que el flujo necesita y hace que todo otro destino sea una decisión.

## Seguimientos

- **Nivel 3:** ¿Por qué el proxy no lee el cuerpo de una petición permitida aun reteniendo una CA en la que confía el invitado? Esperado: termina TLS solo cuando tiene que hablar o inyectar; un host permitido sin credencial ligada es un túnel `forward-bypass`.
- **Nivel 4:** ¿Dónde se hace cumplir una regla de método, y dónde puedes ver que disparó? Esperado: hecha cumplir por el proxy desde una regla de kit u organización, visible como un `403` en la petición y en un registro de auditoría de organización, no en `check network` ni `policy log`.
- **Nivel 4:** El flujo debe abrir pull requests. Escribe el grant mínimo. Esperado: entradas `GET` acotadas para las rutas de lectura, un `POST` acotado para la ruta de pull-request, un deny para `DELETE`, y modo clon para que el conjunto legible sea el repositorio solo.

## Respuestas equivocadas

- "Niega el host principal y permite solo el host de la API." Sigue siendo un allow de host; cualquier cuerpo a ese host pasa.
- "El proxy tiene una CA, así que inspecciona todo." Intercepta solo para bloquear o inyectar; la ruta permitida es un túnel.
- "`policy log` mostrará la filtración." Muestra el host y un conteo; el cuerpo nunca aparece en ninguna parte.

## Enseñado en

La [sección del proxy](../../../manuals/docker-sandboxes-101/sections/3-4-sbx-policy-log-and-the-proxy.md) registra el túnel y los límites de un allow a nivel de host, la [sección de capacidades](../../../manuals/docker-sandboxes-101/sections/4-2-com-docker-sandbox-capabilities.md) define las entradas acotadas, y la [sección de governance](../../../manuals/docker-sandboxes-101/sections/7-2-org-policies-profiles-and-the-audit-log.md) muestra el payload de auditoría `http_request`.