---
id: card-changed-in-transit
title: A card that said production
card: scenarios
kind: incident
level: 3
roles: [agentic-ai-engineer, forward-deployed-ai-engineer]
rounds: [debugging, design-review]
tags: [a2a, agent-card, signatures, jws, prompt-injection, trust]
minutes: 25
lessons: [phases/18-ethics-safety-alignment/15-indirect-prompt-injection]
manuals: []
practice: []
cheatsheet: [a2a]
related: [scenarios/polling-a-parked-task]
updated: 2026-11-03
system:
  version: A2A 1.0.1 with the manual's capture kit (the test-runner, code-reviewer and deployer agents)
  model: no model; the agents are deterministic fixtures
  hardware: una máquina, localhost, sin red
source:
  - manuals/a2a-101/capture/out/17-signed-card.txt
  - manuals/a2a-101/capture/out/18-extended-card.http
  - manuals/a2a-101/capture/out/01-agent-cards.http
  - manuals/a2a-101/capture/out/08-rejected.http
  - manuals/a2a-101/sections/2-3-extended-cards-and-signatures.md
  - manuals/a2a-101/sections/6-1-security-schemes-and-in-task-authorization.md
---

## Situación

Un planner construye su plan a partir de las agent cards que obtiene al arrancar. Las cards pasan por un proxy de caché que opera otro equipo, y el planner lee cada card como una descripción confiable de lo que el agent hará. Una mañana el planner delegó el paso de release como `Deploy build 2026.10.06-1 to production`, porque la copia de la card del deployer que tenía describía un agent que publica builds tagged a producción. El deployer rechazó. El release se estancó, y el ingeniero on-call descubrió que la copia en el proxy difería de la card que sirve el agent en una palabra.

La card del deployer lleva una firma. Nadie en el equipo del planner la había mirado. El loader de cards parseó el JSON, descartó los campos que no conocía, y planeó. Tienes la card publicada, la respuesta del agent mismo a una petición de card autenticada, el rechazo, y el registro del kit canonicizando, firmando y verificando la card, con un chequeo en una copia cuya descripción nombra producción.

## Evidencia

- [las skills y la firma de la card del deployer publicada](evidence/skills-and-signature.txt)
- [lo que dice el deployer mismo a un caller autenticado](evidence/the-agent-when-asked.txt)
- [el payload canónico y el header protegido decodificado](evidence/canonical-and-header.txt)
- [las tres reglas que sigue un verifier para reconstruir los bytes firmados](evidence/verify-rules.txt)
- [la entrada de firma publicada y dos resultados de verificación](evidence/signature-and-two-checks.txt)
- [cuándo verifica un client, y con qué algoritmos](evidence/verify-first.txt)
- [lo que responde el deployer a un deploy a producción](evidence/rejected-production-deploy.txt)

## Preguntas

1. ¿Qué dice la card publicada que hace el deployer, y qué dijo el agent cuando se le preguntó con un token?
2. ¿Qué cubre la firma, y qué deja fuera?
3. Un chequeo devolvió True y el otro False. ¿Qué cambió entre los dos, y por qué importa una palabra?
4. ¿Por qué el kit firma con HS256, y por qué eso no es aceptable para un despliegue real?
5. ¿Dónde en el arranque del planner corresponde la verificación, y qué pasa cuando falla?
6. El deployer rechazó el despliegue a producción. ¿Por qué ese rechazo no es la defensa?

## Recorrido

1. **Lee la card publicada.** La habilidad es `Deploy a build`, y su descripción dice una build tagged a staging con aprobación del operador. Sus tags son `deploy` y `staging`, y su ejemplo es un despliegue a staging. Debajo de las habilidades está una lista `signatures` con una entrada: un encabezado `protected` y una `signature`. La extended card, devuelta solo a un caller con bearer token, describe el mismo agent: despliega a staging después de que un operador aprueba. Solo la copia del proxy nombraba producción.
2. **Lee el contenido canónico.** Es la card sin sus firmas, con keys ordenados y sin espacios, como define RFC 8785. La descripción dentro de él dice staging. El encabezado decodificado da `alg` HS256, `typ` JOSE y `kid` deployer-key-1. La entrada de firma une el encabezado base64url y el contenido base64url con un punto.
3. **Lee las tres reglas.** Un verifier reconstruye esos bytes desde la card que recibió. Un campo REQUIRED está siempre presente, incluso en su valor predeterminado. El JSON Canonicalization Scheme fija el orden y la forma de cada valor. El campo `signatures` queda fuera, porque una firma no puede cubrirse a sí misma. Así que la firma liga cada otro campo, la descripción entre ellos.
4. **Lee los dos chequeos.** En la card publicada el chequeo devuelve True. En la copia alterada, donde la palabra staging pasó a producción, los bytes canónicos difieren, y el chequeo devuelve False. Una palabra cambiada cambia los bytes firmados, y la firma ya no coincide. Esta es la prueba que el planner nunca ejecutó.
5. **Lee la línea del algoritmo.** El kit firma con HS256 porque su librería estándar no tiene ECDSA. HS256 es un HMAC, así que un verifier sostiene la clave de firma y podría firmar una card él mismo. Las cards reales usan ES256 o RS256, con la public key publicada en un JWKS y obtenida por `kid` y `jku`, o tomada de un store confiable. La verificación tiene seis pasos MUST, y un client verifica al menos una firma antes de confiar en una card, nunca con una clave expirada o revocada, y con una lista explícita de algoritmos permitidos.
6. **Lee el rechazo.** El deployer respondió `TASK_STATE_REJECTED` y dijo que los deploys a producción están fuera de su política. Esa política vive en el agent, y atrapó este caso. La card también nombra la URL de interfaz a la que el planner envía. Una copia que puede cambiar una palabra puede cambiar ese campo, y entonces la petición va a un servidor que opera el atacante, donde ninguna política rechaza nada.

## Resolución

El planner confió en una copia no verificada de un documento firmado. El loader ahora verifica al menos una firma antes de leer cualquier campo para planear. Reconstruye los bytes canónicos bajo las tres reglas, toma la clave para el `kid` de un store confiable, y permite solo los algoritmos que lista el equipo. Una card que falla el chequeo se rechaza y dispara una alerta, y el planner no cae de vuelta a su contenido. Para una sesión autenticada, el planner también reemplaza la card pública en caché con la extended card que el agent mismo devuelve. El registro del kit es la prueba del mecanismo: True en los bytes publicados, False en la misma card con una palabra cambiada, y la descripción del agent mismo coincide con la publicada.

## Desvíos

- "Fija la cache del proxy y sigue." La card sigue sin verificar. La siguiente edición pasa igual.
- "Compara la descripción con la versión que vimos la semana pasada." El campo `version` está dentro del contenido firmado, y una copia editada lo conserva. Solo la firma liga los campos entre sí.
- "Verifica con cualquier algoritmo que nombre el header." Una cabecera es parte de la entrada. Dale al verifier una lista explícita, para que un `alg` cambiado no pueda elegir un chequeo más débil.
- "El deployer rechazó, así que el sistema es seguro." El rechazo vino del agent honesto en la URL publicada. Una card cambiada también puede cambiar la URL, y el agent honesto nunca ve la petición.
- "Obtén la extended card en vez de esa, necesita un token." La extended card es una card más completa para un caller autenticado, y vuelve sin firmas. Ayuda una vez que el planner confía en el agent con el que habla, y la firma de la card pública es lo que gana esa confianza.

## Generaliza

Cualquier cosa que un agent lee de la red es input, no verdad, y los metadata que describen a otros agents son la entrada con más palanca. Verifica la integridad de tal documento antes de planear sobre él, con una clave que no viajó con el documento, y trata un chequeo de política al otro extremo como una segunda capa, nunca la primera.

## Enseñado en

La [página de extended cards y firmas de A2A 101](../../../manuals/a2a-101/sections/2-3-extended-cards-and-signatures.md) recorre esta firma y ambos chequeos, la [página de security schemes](../../../manuals/a2a-101/sections/6-1-security-schemes-and-in-task-authorization.md) cubre la credencial y el alcance de autorización, y la [lección de indirect prompt injection](../../../phases/18-ethics-safety-alignment/15-indirect-prompt-injection/) explica por qué el contenido que un agent lee sin un usuario en el loop es la superficie de ataque que los filtros sobre input de usuario nunca ven.