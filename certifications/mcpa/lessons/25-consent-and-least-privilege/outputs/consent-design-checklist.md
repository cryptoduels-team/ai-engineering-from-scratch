---
description: Una referencia de una página para el dominio MCPA Security and Governance, alineada a MCP 2026-07-28. Úsala para revisar un diseño, no solo para memorizar conceptos. Fuente: `certifications/mcpa/research/mcp-2026-07-28-brief.md`, secciones 7, 11 y 12.
---

# Lista de comprobación de diseño de consentimiento y mínimo privilegio

Una referencia de una página para el dominio MCPA Security and Governance, alineada a MCP 2026-07-28. Úsala para revisar un diseño, no solo para memorizar conceptos. Fuente: `certifications/mcpa/research/mcp-2026-07-28-brief.md`, secciones 7, 11 y 12.

## Cuándo preguntar a una persona

- [ ] Una llamada que solo lee o informa (solo lectura, mundo cerrado) puede proceder sin preguntar.
- [ ] Una llamada que escribe, borra, envía, compra o de otro modo cambia algo fuera de la conversación necesita aprobación explícita e informada antes de ejecutarse.
- [ ] Una llamada que sale al mundo abierto (internet pública, un sistema de terceros) se trata como necesitada de aprobación incluso si es de solo lectura, porque openWorldHint vale true por defecto.
- [ ] Una herramienta que no entrega anotación alguna se trata como destructiva y de mundo abierto por defecto, nunca como segura por defecto.

## Cómo se recoge el consentimiento

- [ ] El consentimiento viaja a través de un Multi Round-Trip Request: el servidor responde con `resultType: "input_required"`, una entrada de `inputRequests` cuyo método es `elicitation/create` y normalmente un `requestState`.
- [ ] El reintento del cliente usa un id JSON-RPC totalmente nuevo, lleva la respuesta en `inputResponses` con las claves que el servidor nombró y devuelve `requestState` exactamente.
- [ ] La respuesta del usuario es una de tres acciones: `accept` (con el `content` correspondiente en modo formulario), `decline` o `cancel`. Solo `accept` es consentimiento; las otras dos bloquean la llamada pero no son el mismo evento.
- [ ] `requestState` se trata como entrada controlada por un atacante. Cuando importa, va firmado, ligado a la llamada concreta para la que se emitió, y se acepta solo una vez.
- [ ] Un consentimiento retenido o denegado se informa como un resultado normal de herramienta con `isError: true`, nunca como un error JSON-RPC ni como un código de error inventado.

## Cómo se acota el consentimiento

- [ ] Una concesión se registra contra una herramienta nombrada, nunca contra un servidor, una categoría ni un patrón de nombres.
- [ ] Aprobar una herramienta destructiva nunca autoriza a otra herramienta destructiva distinta, ni siquiera en el mismo servidor, ni siquiera momentos después.
- [ ] El `readOnlyHint`, el `destructiveHint` y el `openWorldHint` de una herramienta informan cuándo preguntar, pero los declara el servidor y no son confiables salvo que el propio servidor sea confiable. Lo que impone la frontera es el registro propio del cliente sobre lo que una persona aprobó realmente, no lo que el servidor afirma sobre sus herramientas.

## Autorización escalonada (una puerta aparte, más baja)

- [ ] El permiso insuficiente se responde con HTTP `403` y una cabecera `WWW-Authenticate` que nombre todos los alcances requeridos en un solo desafío, no un alcance por ida y vuelta.
- [ ] La siguiente petición del cliente usa la unión de los alcances que ya tenía y los desafiados, nunca la sustitución de un conjunto por otro.
- [ ] Elegir un alcance inicial (cuando aún no hay concesión previa) es otra regla: usa el `scope` del primer desafío si se dio alguno; si no, recurre a `scopes_supported` como conjunto inicial mínimo.
- [ ] Los reintentos de escalada se limitan a un número pequeño de intentos; pasado el límite, trata la operación como un fallo de autorización permanente en lugar de repetir en bucle.

## Mínimo privilegio en lo que un servidor admite

- [ ] `tools/list` (y resultados de lista similares) puede variar según la autorización presentada en la petición, aunque nunca debe variar como efecto secundario de otra petición no relacionada.
- [ ] Un resultado de lista que difiere según la autorización del llamador se cachea con `cacheScope: "private"`, nunca `"public"`.
- [ ] Un llamador solo ve las herramientas que sus alcances actuales permiten de verdad, en lugar de verlo todo y ser rechazado solo al intentar llamar algo fuera de su alcance.

## Patrones de fallo que rechazar en una revisión de diseño

- Un único aviso de "conéctate a este servidor" que cubre en silencio todas las herramientas que el servidor vaya a exponer.
- Un código de error personalizado (por ejemplo, algo en el rango heredado `-32000` a `-32019`, o un código sin definir en `-32020` a `-32099`) inventado para significar "se requiere consentimiento".
- Un reintento de escalada que pide solo el alcance recién desafiado y suelta alcances que el cliente ya tenía.
- Desafíos de alcance que van saliendo de uno en uno a lo largo de varias idas y vueltas en lugar de nombrar de una vez todo lo que la operación necesita.
- Un resultado de `tools/list` que muestra todas las herramientas a todo llamador sin importar el alcance concedido.
- Confiar en las anotaciones de la propia herramienta como mecanismo de cumplimiento en lugar de tratarlas como una indicación para preguntar.
- Un bucle de reintentos de escalada sin límite, sin techo y sin camino hacia un fallo permanente.

## Datos de examen para este dominio

- Security and Governance tiene la mayor cuota individual del temario de MCPA.
- El examen está alineado a la especificación MCP 2026-07-28, un protocolo sin estado, sin handshake `initialize` y sin sesión.
- Existen dos canales de error para las herramientas: un error JSON-RPC para una petición mal formada, y un resultado con `isError: true` para todo lo que el modelo pueda leer y atender, incluido un consentimiento retenido.
