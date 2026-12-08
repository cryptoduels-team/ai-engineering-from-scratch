# Fuentes

> El manual se apoya en una versión fijada, un SDK de referencia, cinco SDK más, un kit de pruebas, y un kit de capturas, y nombra cada lugar donde esas fuentes discrepan.

[Cómo leer este manual](#s-front) clasifica las fuentes y describe el kit. Esta página fija sus versiones, lista los conflictos entre ellas, y registra lo que el proyecto cambió después del tag.

## El pin {#s-ref-sources-the-pin}

| Elemento | Valor |
|---|---|
| Versión | A2A 1.0.1, tag `v1.0.1` de [github.com/a2aproject/A2A](https://github.com/a2aproject/A2A), commit `3303592588e388e62e0f69f701af531d2f4e3991`, con tag el 2026-05-28 |
| Versión de protocolo | `1.0` en cada petición y card. Hechos verificados el 2026-10-06. |
| Rama main | Commit `679ab3a` del 2026-10-05, leído por cambios después del tag, y citado solo para reglas que el tag no tiene |
| SDK de referencia | `a2a-sdk` 1.2.2, tag `v1.2.2` de [github.com/a2aproject/a2a-python](https://github.com/a2aproject/a2a-python), commit `2f9e44af243df5c7c7a3da361c8d095324bcd5e3`, Apache License 2.0 |
| Kit de capturas | [la carpeta del kit](manuals/a2a-101/capture), solo biblioteca estándar, descrita en [el README del kit](manuals/a2a-101/capture/README.md) |

El changelog data la versión el 2026-05-26, y el banner de la especificación todavía nombra 1.0.0 como la última versión ([conflicto D16](#s-ref-sources-the-conflict-register)). El manual cita al SDK de referencia como `sdk` con una ruta bajo `src/a2a/`, y nunca lo transcribe.

## Archivos vendorizados {#s-ref-sources-vendored-files}

[Los archivos vendorizados](manuals/a2a-101/research/sources) están copiados del tag bajo la Apache License 2.0 en [LICENSE](manuals/a2a-101/research/sources/LICENSE). La auditoría revisa que cada marcador de fuente use una clave de fuente que el manual declara.

| Archivo | Upstream | Clave de fuente |
|---|---|---|
| a2a.proto | `specification/a2a.proto`, 811 líneas, normativo | `proto` y un nombre de mensaje o enum |
| specification.md | `docs/specification.md`, 3610 líneas | `spec` y un número de sección |
| specification-main.md | `docs/specification.md` en main en `679ab3a`, 3618 líneas, sin publicar | `spec-main` y un número de sección, solo para reglas añadidas después del tag |
| docs.md | Catorce páginas del proyecto en 3019 líneas, no normativo. Esta edición añade `multi-tenancy`, `custom-protocol-bindings`, y `extension-and-binding-governance`. | `docs` y un nombre de página |

La sección 1.4 de la spec da la ruta del proto como `spec/a2a.proto`, lo cual está mal ([conflicto D15](#s-ref-sources-the-conflict-register)). Dos briefs indexan estos archivos por línea: [el brief de la spec](manuals/a2a-101/research/brief-spec.md), con 40 hallazgos y el registro abajo, y [el brief de la documentación](manuals/a2a-101/research/brief-docs.md), que señala páginas desactualizadas.

## Los SDK y el kit de pruebas

Las secciones del cuerpo comparan seis SDK oficiales y el kit de pruebas oficial, cada uno leído en un tag. El manual cita al SDK de referencia como `sdk`, y a los otros como `sdk-go`, `sdk-java`, `sdk-js`, `sdk-dotnet`, y `sdk-rust`, con una ruta de archivo y el tag. Los parafrasea y nunca los transcribe.

| Repositorio | Clave de fuente | Tag | Commit | Fecha |
|---|---|---|---|---|
| [a2a-python](https://github.com/a2aproject/a2a-python) | `sdk` | `v1.2.2` | `2f9e44a` | 2026-10-05 |
| [a2a-go](https://github.com/a2aproject/a2a-go) | `sdk-go` | `v2.6.0` | `ebf17c5` | 2026-09-25 |
| [a2a-java](https://github.com/a2aproject/a2a-java) | `sdk-java` | `v1.4.0.Final` | `6408194` | 2026-09-28 |
| [a2a-js](https://github.com/a2aproject/a2a-js) | `sdk-js` | `v1.3.0` | `29417a5` | 2026-09-29 |
| [a2a-dotnet](https://github.com/a2aproject/a2a-dotnet) | `sdk-dotnet` | `v1.0.0-preview2` | `87fd448` | 2026-04-09 |
| [a2a-rs](https://github.com/a2aproject/a2a-rs) | `sdk-rust` | `a2a-server-lf-v0.5.1` | `32c31f6` | 2026-09-30 |
| [a2a-tck](https://github.com/a2aproject/a2a-tck) | `a2a-tck` y una ruta de archivo | `1.0.0.alpha2` | `29063fe` | 2026-05-27 |

## El registro de conflictos {#s-ref-sources-the-conflict-register}

Esta tabla condensa la sección 12.2 de [el brief de la spec](manuals/a2a-101/research/brief-spec.md), y D36 a D40 se encontraron mientras se escribía el manual. La última columna dice qué hizo el repositorio A2A sobre cada uno después del tag, revisado el 2026-10-06. Arreglado en main significa fusionado y sin publicar. Arreglado parcialmente significa que queda un residual en main.

| ID | Lo que dicen las fuentes | Lo que sigue el manual | Discutido en | Upstream |
|---|---|---|---|---|
| D1 | **Verbo de Subscribe.** El proto dice `GET`. §5.3 y §11.3.2 dicen `POST`. | El proto. Acepta ambos. | [front](#s-front), [4.5](#s-streaming-and-subscribe-to-task), [5.2](#s-http-json), [R.1](#s-ref-operations-by-binding) | abierta [PR #2068](https://github.com/a2aproject/A2A/pull/2068) |
| D2 | **Bloqueante.** §3.1.1 devuelve al instante. §3.2.2 y el proto esperan. | §3.2.2 y el proto | [front](#s-front), [4.1](#s-send-message), [7.1](#s-a-client) | abierta [issue #2135](https://github.com/a2aproject/A2A/issues/2135) |
| D3 | **Streams en estados interrumpidos.** §3.1.2 y §3.1.6 cierran en estados terminales. §11.7 y la guía de streaming también cierran en los interrumpidos. §7.6.1 mantiene abiertos los streams de auth. | Cerrar en estados terminales, y esperar cualquiera en los interrumpidos | [front](#s-front), [1.2](#s-one-task-request-by-request), [4.2](#s-input-required-and-auth-required), [4.5](#s-streaming-and-subscribe-to-task), [R.3](#s-ref-task-states) | abierta [PR #2270](https://github.com/a2aproject/A2A/pull/2270) |
| D4 | **Nombre de la configuración de push.** La prosa `PushNotificationConfig`. El proto `TaskPushNotificationConfig`. | El nombre del proto | [4.6](#s-push-notification-configs), [R.2](#s-ref-objects-and-fields) | arreglado parcialmente en main ([PR #1981](https://github.com/a2aproject/A2A/pull/1981)) |
| D5 | **Petición de create.** La prosa y el Apéndice A `CreateTaskPushNotificationConfigRequest`. El proto `TaskPushNotificationConfig`. | El proto | [4.6](#s-push-notification-configs), [R.1](#s-ref-operations-by-binding) | arreglado parcialmente en main ([PR #1981](https://github.com/a2aproject/A2A/pull/1981)) |
| D6 | **Campo de seguridad de la card.** §3.1.11, §13.3, y la muestra de §8.5 `security`. El proto `securityRequirements`. | El proto | [front](#s-front), [2.1](#s-agentcard-fields), [2.3](#s-extended-cards-and-signatures), [6.1](#s-security-schemes-and-in-task-authorization), [R.2](#s-ref-objects-and-fields) | arreglado parcialmente en main ([PR #2046](https://github.com/a2aproject/A2A/pull/2046)) |
| D7 | **Número del flag de card extendida.** Apéndice A.2.2 campo 5. El proto campo 4. | El proto | [2.3](#s-extended-cards-and-signatures) | sin actividad |
| D8 | **Versión de protocolo.** Apéndice A.2.1 `protocolVersions` en la card. El proto `protocolVersion` por interface. | Una por interface | [2.1](#s-agentcard-fields) | arreglado en main, sin publicar ([PR #2165](https://github.com/a2aproject/A2A/pull/2165)) |
| D9 | **Nombres de eventos de stream.** La guía de migración `taskStatusUpdate`, `taskArtifactUpdate`. El proto `statusUpdate`, `artifactUpdate`. | El proto | [4.5](#s-streaming-and-subscribe-to-task), [7.4](#s-from-0-3-to-1-0) | arreglado en main, sin publicar ([PR #2056](https://github.com/a2aproject/A2A/pull/2056)) |
| D10 | **Campos que el proto no tiene.** La guía de migración `Task.createdAt`, `Task.lastModified`, `configId`, `TaskArtifactUpdateEvent.index`. | No enviarlos | [R.2](#s-ref-objects-and-fields), [7.4](#s-from-0-3-to-1-0) | arreglado parcialmente en main ([PR #2056](https://github.com/a2aproject/A2A/pull/2056)) |
| D11 | **Flujos OAuth deprecados.** La guía de migración: implícito y password eliminados. El proto: conservados, deprecados. | Presentes, nunca usados | [6.1](#s-security-schemes-and-in-task-authorization) | sin actividad |
| D12 | **Nombres de paginación.** La guía de migración `cursor`, `limit`, `nextCursor`. El proto `pageToken`, `pageSize`, `nextPageToken`. | El proto | [4.3](#s-get-task-and-list-tasks) | arreglado en main, sin publicar ([PR #2165](https://github.com/a2aproject/A2A/pull/2165)) |
| D13 | **Cuerpo de error.** Las muestras de §6.4 y §6.5 `application/problem+json`. La guía de migración `application/json`. §11.6 `google.rpc.Status`. | §11.6 | [5.5](#s-errors) | abiertas [PR #1641](https://github.com/a2aproject/A2A/pull/1641) y [PR #1689](https://github.com/a2aproject/A2A/pull/1689) |
| D14 | **Plantilla de método JSON-RPC.** §9.3 `category/action`. §9.1 y §9.4 PascalCase. | PascalCase | [5.1](#s-json-rpc) | sin actividad |
| D15 | **Ruta del proto.** §1.4 `spec/a2a.proto`. §5.7, §10.1, y el repositorio `specification/a2a.proto`. | El repositorio | [1.1](#s-what-a2a-standardizes), [Archivos vendorizados](#s-ref-sources-vendored-files) | sin actividad |
| D16 | **Versión y fecha.** El banner: 1.0.0 es la última. Changelog 2026-05-26. Mensaje del tag 2026-04-23. Commit del tag 2026-05-28. | 1.0.1, con tag el 2026-05-28 | [El pin](#s-ref-sources-the-pin) | abierta [PR #2072](https://github.com/a2aproject/A2A/pull/2072) |
| D17 | **Registros de headers.** §14.2.1 y §14.2.2 citan la Sección 3.2.5. Los parámetros de servicio son §3.2.6. | §3.2.6 | [5.4](#s-version-and-extension-headers) | abierta [issue #2305](https://github.com/a2aproject/A2A/issues/2305) |
| D18 | **Versión de TLS.** La spec 1.3 o posterior. La guía enterprise 1.2 o posterior. | La spec | [6.1](#s-security-schemes-and-in-task-authorization) | sin actividad |
| D19 | **Arrays requeridos vacíos.** §5.7 quiere al menos un elemento. El ejemplo de §8.4.1 tiene `skills` vacío, y `tasks` vacío es legítimo. | `tasks` vacío para sin resultados, una skill en toda card real | [2.1](#s-agentcard-fields), [R.2](#s-ref-objects-and-fields) | abierta [issue #2122](https://github.com/a2aproject/A2A/issues/2122) |
| D20 | **El header typ.** §8.4.2 lista `typ` entre los campos MUST y lo redacta como SHOULD. | Envía `alg`, `kid`, y `typ` fijado a `JOSE` | [2.3](#s-extended-cards-and-signatures) | sin actividad |
| D21 | **Pasos de firma.** §8.4.2 y §8.4.3 eliminan valores por defecto. §8.4.1 conserva REQUIRED y campos opcionales fijados. | §8.4.1 | [2.3](#s-extended-cards-and-signatures) | abierta [issue #2249](https://github.com/a2aproject/A2A/issues/2249) |
| D22 | **Ejemplo de nombre JSON.** §5.5 `push_notification_config`. El proto `task_push_notification_config`. | El proto | [R.2](#s-ref-objects-and-fields) | sin actividad |
| D23 | **Muestras que rompen REQUIRED.** Algunas omiten `messageId`, `artifactId`, o el `contextId` de un evento. | Nunca copies una muestra tal cual | [3.1](#s-message), [6.2](#s-extensions) | arreglado parcialmente en main ([PR #2083](https://github.com/a2aproject/A2A/pull/2083)) |
| D24 | **JSON inválido.** Las muestras de §4.6.1, §6.7, y §9.4.1. | Nunca copies una muestra tal cual | [3.2](#s-part), [6.2](#s-extensions) | abierta [PR #1657](https://github.com/a2aproject/A2A/pull/1657) |
| D25 | **Diagrama de la Capa 2.** §1.3 muestra Get Agent Card. §3.1 solo define Get Extended Agent Card. | El diagrama es informal | [1.1](#s-what-a2a-standardizes) | sin actividad |
| D26 | **Operaciones obligatorias.** §3.1 las exige todas. §3.3.4 deja que los flags declinen streaming, push, y la card extendida. | Los flags de capacidad | [2.2](#s-discovery-and-supported-interfaces) | sin actividad |
| D27 | **Transporte en una guía.** Core Concepts: JSON-RPC 2.0 para todo. La spec: tres bindings. | La spec | [5.1](#s-json-rpc) | sin actividad |
| D28 | **Quién crea el context id.** Core Concepts: el servidor. La spec: un cliente puede proponer uno. | La spec | [3.5](#s-context-id) | abierta [issue #1317](https://github.com/a2aproject/A2A/issues/1317) |
| D29 | **Estados de extensiones.** La guía de extensiones lista extensiones que añaden estados, y prohíbe valores nuevos de enum. | Ninguna es normativa. No añadas estados. | [3.4](#s-task-and-task-state), [6.2](#s-extensions) | sin actividad |
| D30 | **Activación de extensión.** §4.6.1 parámetros JSON-RPC. §9.2 headers HTTP. | El header | [5.4](#s-version-and-extension-headers) | sin actividad |
| D31 | **Versión como parámetro.** §3.6.1 permite un parámetro de petición. §9.2 y §11.2 exigen headers. | El header | [5.4](#s-version-and-extension-headers) | abierta [issue #2184](https://github.com/a2aproject/A2A/issues/2184) |
| D32 | **Nombres de endpoint viejos.** El diagrama what-is-a2a: `POST /sendMessage`, `/.well-known/agent-card`. | `message:send`, `agent-card.json` | [2.2](#s-discovery-and-supported-interfaces) | arreglado en main, sin publicar ([PR #2261](https://github.com/a2aproject/A2A/pull/2261)) |
| D33 | **Tipo de stream en una guía.** La guía de streaming `SendStreamingMessageResponse`. La spec `StreamResponse`. | La spec | [4.5](#s-streaming-and-subscribe-to-task) | sin actividad |
| D34 | **URL de interface gRPC.** El proto: una URL HTTPS absoluta. gRPC marca un host y un puerto. | Sin regla en el tag | [2.1](#s-agentcard-fields), [5.3](#s-grpc) | arreglado en main, sin publicar ([PR #1997](https://github.com/a2aproject/A2A/pull/1997)) |
| D35 | **Ortografía del role.** §2.2 user y agent. El proto y §5.5 `ROLE_USER`, `ROLE_AGENT`. | Los nombres del enum | [3.1](#s-message) | sin actividad |
| D36 | **La tarea de otro cliente.** §3.3.2 la llama error de autorización y prohíbe revelar que existe. | `TaskNotFoundError` | [6.1](#s-security-schemes-and-in-task-authorization) | sin actividad |
| D37 | **Un nombre de estado 0.3.** §3.4.3 `input-required`. El proto `TASK_STATE_INPUT_REQUIRED`. | El nombre del proto | [3.4](#s-task-and-task-state) | abierta [PR #2155](https://github.com/a2aproject/A2A/pull/2155) |
| D38 | **Transiciones de cancel.** La guía de migración: aclarado en 1.0. La spec: sin tabla de transiciones. | Las transiciones son comportamiento de la implementación | [3.4](#s-task-and-task-state) | abierta [issue #1992](https://github.com/a2aproject/A2A/issues/1992) |
| D39 | **Versión en muestras.** §9.2, §11.2, y §14.2.1 envían `A2A-Version: 0.3`. | Envía `1.0` | [5.4](#s-version-and-extension-headers) | sin actividad |
| D40 | **Flag viejo de card extendida.** Apéndice A.2.2 `supportsExtendedAgentCard`. La guía de migración y el SDK `supportsAuthenticatedExtendedCard`. | `extendedAgentCard` en `capabilities` | [2.3](#s-extended-cards-and-signatures), [7.4](#s-from-0-3-to-1-0) | sin actividad |

## Discrepancias encontradas después del registro {#s-ref-sources-discrepancies-found-after-the-register}

La investigación de esta edición encontró veinte lugares más donde una página de documentación, un apéndice, o una muestra discrepan del proto o de la spec. Ninguno cambia lo que sigue el manual. La última columna dice si main todavía tiene el texto, revisado el 2026-10-06.

| ID | Lo que dicen las fuentes | Lo que sigue el manual | Discutido en | En main |
|---|---|---|---|---|
| N1 | **Tipo de evento de stream en la guía.** La guía de migración, para 0.3: valores de `kind` `taskStatusUpdate` y `taskArtifactUpdate`. El Apéndice A.2.1 y el schema 0.3: `status-update` y `artifact-update`. | El Apéndice A.2.1 | Solo R.6 | arreglado |
| N2 | **Ruta de extensiones.** La guía de migración `agentCard.extensions`. El proto `capabilities.extensions`. | El proto | [6.2](#s-extensions), [R.2](#s-ref-objects-and-fields) | sin cambios |
| N3 | **Alcance del tenant.** La guía de migración: tenant scoping en peticiones gRPC. El proto: `tenant` en cada mensaje de petición, y una ruta `/{tenant}` por rpc. | El proto | [5.2](#s-http-json) | sin cambios |
| N4 | **ListTasks en 0.3.** La guía de migración: no disponible en 0.3. La prosa 0.3 lista `tasks/list`, y el proto y schema 0.3 no. | La guía, leído como que no está en el schema 0.3 | Solo R.6 | no necesita cambio |
| N5 | **Encabezados de upgrade.** El Apéndice A.2.1 dice `pre-0.3.x` bajo el encabezado sobre el cambio de 1.0. | Leído como pre-1.0 | Solo R.6 | sin cambios |
| N6 | **Timeline de eliminación.** El Apéndice A fija la eliminación en 0.5.0 o posterior para los nombres que 1.0 renombró, y llama a la timeline un ejemplo. | §1.4: la siguiente versión mayor | Solo R.6 | sin cambios |
| N7 | **Nombre del campo de card eliminado.** Apéndice A.2.2 `supports_extended_agent_card`, campo 13. El proto 0.3 `supports_authenticated_extended_card`, campo 13. | El proto 0.3 | Solo R.6 | sin cambios |
| N8 | **Versión en la muestra de §10.2.** La muestra gRPC envía `a2a-version` `0.3`, que D39 no lista. | Envía `1.0` | [5.3](#s-grpc) | sin cambios |
| N9 | **Nombre del id de configuración.** La guía de migración `config_id`. El proto `id`. | El proto | [R.2](#s-ref-objects-and-fields) | arreglado |
| N10 | **Listas de extensiones como campos nuevos.** La guía de migración añade `Message.extensions` y `Artifact.extensions` en 1.0. Ambos existen en el proto 0.3. | No nuevos | Solo R.6 | sin cambios |
| N11 | **TLS mutuo como nuevo.** La guía de migración añade TLS mutuo en 1.0. El proto 0.3 tiene `mtls_security_scheme`. | No nuevo | Solo R.6 | sin cambios |
| N12 | **Rutas del tenant.** §5.3, §11.3, y §11.5 no listan ninguna ruta `/{tenant}`. El proto añade una a cada rpc. | El proto | [5.2](#s-http-json), [R.1](#s-ref-operations-by-binding) | sin cambios |
| N13 | **Número del campo tenant.** `ListTaskPushNotificationConfigsRequest.tenant` es el campo 4. Todos los demás request tienen el campo 1. | Sin conflicto. Visible solo en gRPC. | Solo R.6 | sin cambios |
| N14 | **filename en cualquier part.** La guía de migración: `filename` en cada part. El comentario del proto: para el archivo. | El proto lo permite en cualquier part. Úsalo para archivos. | [3.2](#s-part) | sin cambios |
| N15 | **Petición de create en el Apéndice A.** La tabla nombra `CreateTaskPushNotificationConfigRequest` como actual. Es el tipo 0.3. | El proto, como D5 | [4.6](#s-push-notification-configs) | sin cambios |
| N16 | **Aliases de operación.** La guía de migración: aliases durante la transición. El proto y el conjunto de métodos no definen ninguno. Las capas de compatibilidad de los SDK sí. | La spec. Nombra la capa del SDK. | Solo R.6 | sin cambios |
| N17 | **El default invertido.** La guía de migración muestra `returnImmediately` como nuevo. El `blocking` 0.3 era false por defecto, sin espera. El `returnImmediately` 1.0 es false por defecto, con espera. | §3.2.2 y el proto | [4.1](#s-send-message) | sin cambios |
| N18 | **Muestra de card en la guía de extensiones.** Una `url` de nivel superior, la forma 0.3. | `supportedInterfaces` | Solo R.6 | arreglado |
| N19 | **Un wrapper específico de gRPC.** §10.5.1 llama a `TaskPushNotificationConfig` un tipo de recurso gRPC. El proto lo usa en todo binding. | El proto | Solo R.6 | sin cambios |
| N20 | **Seguridad en la guía de tenancy.** La página de multi-tenancy `securitySchemes` y `security`. El proto `securityRequirements`. | El proto, como D6 | Solo R.6 | sin cambios |

## Después de v1.0.1

El manual revisó `main` del repositorio A2A en el commit `679ab3a`, fechado 2026-10-05, y encontró 73 commits después del tag. Uno cambia el proto: [PR #1997](https://github.com/a2aproject/A2A/pull/1997) permite que una `url` de interface gRPC sea una dirección `hostname:port`, lo que zanja D34. Es la única entrada en la versión 1.0.2 pendiente, [PR #2072](https://github.com/a2aproject/A2A/pull/2072), aún abierta.

[PR #2081](https://github.com/a2aproject/A2A/pull/2081) añadió §7.6.4, In-Task Authorization Scope, que el manual cita con la clave `spec-main`. La rama `dev-1.1`, en el commit `db39eb5` del 2026-09-22, guarda el trabajo de 1.1: un campo `generation` y una timeline de tareas. Los arreglos aprobados para D1 y D3 apuntan a esa rama y siguen abiertos. Ningún tag más nuevo que `v1.0.1` existía el 2026-10-06.

Sources: manual.json pin, sources and quoteSources; research/sources/README.md and LICENSE; spec §1.4, §3.6, §5.7, §10.1 (research/sources/specification.md); research/sources/specification-main.md §7.6.4 (main at 679ab3a); research/brief-spec.md sections 1.1, 12.2 and 14; research/brief-docs.md; research/conflicts-upstream.md, research/migration.md section D.6, research/sdk-splits.md section 1, research/conformance-tools.md (research of 2026-10-06); a2aproject/A2A main at 679ab3a, branch dev-1.1 at db39eb5, and the PRs and issues in the Upstream column, checked 2026-10-06; the a2a-python checkout at tag v1.2.2 (pyproject.toml, LICENSE); the SDK and a2a-tck repositories at the tags in the SDK table; manuals/a2a-101/capture/README.md, capture/run.py