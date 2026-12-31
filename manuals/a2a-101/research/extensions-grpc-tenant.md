# Extensiones, el enlace gRPC y el campo `tenant` (A2A v1.0.1)

Notas de investigación para tres secciones nuevas del manual. Fijación: etiqueta de A2A `v1.0.1`, commit `3303592588e388e62e0f69f701af531d2f4e3991`, 2026-05-28. Escrito el 2026-10-06.

Convenciones:

- «spec §x.y» significa `manuals/a2a-101/research/sources/specification.md`; «proto» significa `.../sources/a2a.proto` (se da el nombre del mensaje); «docs <page>» significa la página dentro de `.../sources/docs.md`. Las citas se copian carácter por carácter. Un comentario de proto se cita sin su `//` inicial, con las líneas consecutivas unidas por un espacio (la convención que `research/brief-spec.md` ya usa). Una cita de la documentación que se parte entre líneas de origen se une con un espacio.
- «tag page» significa una página que existe en `v1.0.1` pero no está en `docs.md`; las copias están en `research/v2/data/tag/docs/topics/`. Base de permalink para ellas: `https://github.com/a2aproject/A2A/blob/v1.0.1/docs/topics/`.
- El origen vigente se usa solo para estado y evidencia de implementación. Cada afirmación vigente lleva un enlace con etiqueta o SHA. `main` de `a2aproject/A2A` se leyó en `679ab3afc6f95ef47bb969d511053d0f63bca2a2` (2026-10-05).
- Copias de SDK usadas: a2a-python `v1.2.2` (`2f9e44af243df5c7c7a3da361c8d095324bcd5e3`), a2a-js `v1.3.0` (`29417a5bb4038f804f310ce4fffd267a9375aa90`), a2a-go `v2.6.0` (`ebf17c56ef7e63c72883a45454a538bbc0df66b8`), a2a-java `v1.4.0.Final` (`6408194186cb708de9672b40a9e9e026563028f2`), a2a-dotnet `v1.0.0-preview2` (`87fd44843dd16339cdb59c2ff547fe374ac46736`) más main `6894043111ec20e8546d446ee2a2e5a2a190518f`, a2a-rs commit `32c31f69cf3b2b7697de56d1528005bb3f10768f` (etiquetas `a2a-server-lf-v0.5.1`, `a2a-grpc-v0.3.9`, `a2a-slimrpc-v0.2.11`). Las notas de comportamiento por SDK están en `research/v2/notes/*.md`.
- Donde las fuentes fijadas no dicen nada, el texto lo dice.

El registro de conflictos del manual (`sections/r-6-sources.md`, D1 a D40) se cita por ID donde un conflicto conocido toca estos temas. Los hallazgos nuevos se numeran N1 en adelante en `research/v2/migration.md`.

---

## A. Extensiones

### A.1 Reglas de las fuentes fijadas

#### A.1.1 Dónde hablan las fuentes fijadas de extensiones

| Lugar | Qué contiene |
|---|---|
| spec §3.2.5 Metadata | las extensiones tipan fuertemente los metadatos |
| spec §3.2.6 Service Parameters | el parámetro de servicio `A2A-Extensions` |
| spec §3.3.2 Error Handling | `ExtensionSupportRequiredError` |
| spec §3.3.4 Capability Validation | el MUST para las extensiones obligatorias |
| spec §4.4.3, §4.4.4 | `AgentCapabilities`, `AgentExtension` (las tablas se generan del proto; el markdown solo tiene macros `{{ proto_to_table(...) }}`) |
| spec §4.6, §4.6.1, §4.6.2, §4.6.3 | el capítulo de extensiones: declaración, puntos de extensión, versionado |
| spec §5.4 | fila del mapeo de códigos de error |
| spec §9.2, §10.2, §11.2 | transmisión por enlace de `A2A-Extensions` |
| spec §12.3 | los enlaces personalizados deben documentar los parámetros de servicio |
| spec §14.2.2 | plantilla IANA para la cabecera `A2A-Extensions` |
| proto `AgentExtension`, `AgentCapabilities.extensions`, `Message.extensions`, `Artifact.extensions` | el modelo de datos |
| docs extensions (`docs/topics/extensions.md`) | tipos, activación, obligatoriedad, dependencias, puntero de gobernanza, guía de implementación |
| docs whats-new-v1 | qué cambió para las extensiones en 1.0 |
| tag page `extension-and-binding-governance.md` | niveles, ciclo de vida, reglas de soporte de SDK (no está en `docs.md`) |

#### A.1.2 Qué es una extensión

spec §4.6: «The A2A protocol supports extensions to provide additional functionality or data beyond the core specification while maintaining backward compatibility and interoperability. Extensions allow agents to declare additional capabilities such as protocol enhancements or vendor-specific features, maintain compatibility with clients that don't support specific extensions, enable innovation through experimental or domain-specific features without modifying the core protocol, and facilitate standardization by providing a pathway for community-developed features to become part of the core specification.»

docs extensions: «Extensions allow for extending the A2A protocol with new data, requirements, RPC methods, and state machines. Agents declare their support for specific extensions in their Agent Card, and clients can then opt in to the behavior offered by an extension as part of requests they make to the agent. Extensions are identified by a URI and defined by their own specification. Anyone is able to define, publish, and implement an extension.»

spec §3.2.5: «[`Extensions`](#46-extensions) can be used to strongly type metadata values for specific use cases.»

#### A.1.3 `AgentExtension` y dónde se sitúa en la tarjeta

proto `AgentExtension` (comentario: «A declaration of a protocol extension supported by an Agent.»):

| Campo | Número | Tipo | Comentario del proto, literal |
|---|---|---|---|
| `uri` | 1 | `string` | «The unique URI identifying the extension.» |
| `description` | 2 | `string` | «A human-readable description of how this agent uses the extension.» |
| `required` | 3 | `bool` | «If true, the client must understand and comply with the extension's requirements.» |
| `params` | 4 | `google.protobuf.Struct` | «Optional. Extension-specific configuration parameters.» |

Ninguno de los cuatro campos lleva `(google.api.field_behavior) = REQUIRED`.

Dónde aparece: proto `AgentCapabilities`, campo `repeated AgentExtension extensions = 3;` con el comentario «A list of protocol extensions supported by the agent.» Así que la ruta JSON es `capabilities.extensions`, no un `extensions` de nivel superior en la tarjeta. La tarjeta de ejemplo de §4.6.1 confirma la ruta (`"capabilities": { ..., "extensions": [ ... ] }`), y docs extensions lo dice sin rodeos: «Agents declare their support for extensions in their Agent Card by including `AgentExtension` objects within their `AgentCapabilities` object.»

Dos pasajes fijados lo dicen de forma laxa:

- spec §4.6.1: «Agents declare their supported extensions in the [`AgentCard`](#441-agentcard) using the `extensions` field, which contains an array of [`AgentExtension`](#444-agentextension) objects.» (el campo está en `AgentCapabilities`; el ejemplo bajo esta frase muestra la ruta correcta)
- docs whats-new-v1, fragmento «#### 3. Extension Requirements»: `const requiredExtensions = agentCard.extensions` (no existe ese campo; ya señalado en `research/brief-docs.md` L1200, no en el registro; véase N2 en `migration.md`)

La tarjeta de ejemplo de docs extensions (Magic 8-ball) muestra `params` en uso y lleva un `"url"` de nivel superior con forma 0.3 (señalado en brief-docs; corregido en main, véase A.2.1).

#### A.1.4 Los campos `extensions` en `Message` y `Artifact`

- proto `Message`, `repeated string extensions = 7;`, comentario «The URIs of extensions that are present or contributed to this Message.»
- proto `Artifact`, `repeated string extensions = 6;`, comentario «The URIs of extensions that are present or contributed to this Artifact.»
- docs whats-new-v1, objeto Message: «- ✅ `extensions[]`: Array of extension URIs applicable to this message»; objeto Artifact: «- ✅ `extensions[]`: Array of extension URIs»; Get Task: «- **✅ NEW:** Task object now includes `extensions[]` array in messages and artifacts»

`Task`, `TaskStatus`, `TaskStatusUpdateEvent`, `TaskArtifactUpdateEvent` y `Part` no tienen campo `extensions` en el proto; solo llevan `metadata`.

spec §4.6.2 nombra dos puntos de extensión:

- «Extensions can be integrated into the A2A protocol at several well-defined extension points:»
- Extensiones de mensaje: «Messages can be extended to allow clients to provide additional strongly typed context or parameters relevant to the message being sent, or TaskStatus Messages to include extra information about the task's progress.»
- Extensiones de artefacto: «Artifacts can include extension data to provide strongly typed context or metadata about the generated content.»

El patrón en los dos ejemplos de §4.6.2: el URI va en `extensions` y la carga útil va en `metadata` con el mismo URI como clave (`"metadata": { "https://example.com/extensions/geolocation/v1": { ... } }`). La especificación nunca afirma esa clave como regla; solo se muestra con el ejemplo. docs extensions dice, sobre lo que las extensiones no pueden hacer: «Extensions should place custom attributes in the `metadata` map present on core data structures.»

#### A.1.5 Cómo activa un cliente una extensión

spec §3.2.6 define el parámetro de servicio. La fila de la tabla para `A2A-Extensions`: «Comma-separated list of extension URIs that the client wants to use for the request», valor de ejemplo `https://example.com/extensions/geolocation/v1,https://standards.org/extensions/citations/v1`. El párrafo anterior a la tabla: «A key-value map for passing horizontally applicable context or parameters with case-insensitive string keys and case-sensitive string values. The transmission mechanism for these service parameter key-value pairs is defined by the specific protocol binding (e.g., HTTP headers for HTTP-based bindings, gRPC metadata for gRPC bindings). Custom protocol bindings **MUST** specify how service parameters are transmitted in their binding specification.» Y después: «As service parameter names MAY need to co-exist with other parameters defined by the underlying transport protocol or infrastructure, all service parameters defined by this specification will be prefixed with `a2a-`.»

spec §4.6.1: «Clients indicate their desire to opt into the use of specific extensions through binding-specific mechanisms such as HTTP headers, gRPC metadata, or JSON-RPC request parameters that identify the extension identifiers they wish to utilize during the interaction.» (la opción «JSON-RPC request parameters» la contradice §9.2, que exige cabeceras: registro D30)

Por enlace:

- JSON-RPC, spec §9.2: «A2A service parameters defined in [Section 3.2.6](#326-service-parameters) **MUST** be transmitted using standard HTTP request headers, as JSON-RPC 2.0 operates over HTTP(S).» y «- Multiple values for the same service parameter (e.g., `A2A-Extensions`) **SHOULD** be comma-separated in a single header field»
- gRPC, spec §10.2: «A2A service parameters defined in [Section 3.2.6](#326-service-parameters) **MUST** be transmitted using gRPC metadata (headers).» y «- Multiple values for the same service parameter (e.g., `A2A-Extensions`) **SHOULD** be comma-separated in a single metadata entry». El ejemplo Go de §10.2 usa la clave en minúsculas `"a2a-extensions"`.
- HTTP+JSON, spec §11.2: «A2A service parameters defined in [Section 3.2.6](#326-service-parameters) **MUST** be transmitted using standard HTTP request headers.» y «- Service parameter keys are case-insensitive per HTTP specification (RFC 9110)»

El ejemplo HTTP de §4.6.1 envía `A2A-Extensions: https://example.com/extensions/geolocation/v1,https://standards.org/extensions/citations/v1` en `POST /message:send` y, en el cuerpo, enumera uno de ellos en `message.extensions` con su carga útil en `message.metadata` con el URI como clave. (Ese ejemplo está en la lista de JSON inválido, registro D24: coma final en la tarjeta de ejemplo superior; el mensaje de ejemplo en sí se analiza bien.)

spec §14.2.2 (plantilla IANA): «The A2A-Extensions header field contains a comma-separated list of extension URIs that the client wants to use for the request. Extensions allow agents to provide additional functionality beyond the core A2A specification while maintaining backward compatibility.» Su línea «Specification document» apunta a «Section 3.2.5», que es la sección de metadatos; los parámetros de servicio son §3.2.6 (registro D17).

docs extensions, pasos de activación (literal, saltos de línea unidos):

1. «**Client Request**: A client requests extension activation by including the `A2A-Extensions` header in the HTTP request to the agent. The value is a comma-separated list of extension URIs the client intends to activate.»
2. «**Agent Processing**: Agents are responsible for identifying supported extensions in the request and performing the activation. Any requested extensions not supported by the agent can be ignored.»
3. «**Response**: Once the agent has identified all activated extensions, the response SHOULD include the `A2A-Extensions` header, listing all extensions that were successfully activated for that request.»

También docs extensions: «Extensions default to being inactive, providing a baseline experience for extension-unaware clients. Clients and agents perform negotiation to determine which extensions are active for a specific request.»

Dependencias (docs extensions): «It is the client's responsibility to activate an extension and all its required dependencies as listed in the extension's specification.»

#### A.1.6 Cómo informa un servidor de las extensiones que activó

La especificación normativa no dice nada: ninguna sección de `specification.md` describe una cabecera `A2A-Extensions` de respuesta, y §14.2.2 registra la cabecera sin decir en qué dirección viaja. La única regla es el paso 3 no normativo de docs extensions citado arriba («the response SHOULD include the `A2A-Extensions` header, listing all extensions that were successfully activated for that request»), y su respuesta de ejemplo `A2A-Extensions: https://example.com/ext/konami-code/v1`. Para gRPC las fuentes fijadas no dicen nada sobre metadatos de respuesta; los SDK que hacen eco usan metadatos de respuesta (iniciales o finales) bajo `a2a-extensions` (A.2.3).

#### A.1.7 Cuándo no se admite una extensión obligatoria

- spec §3.3.4: «- **Extensions**: When a server requests use of an extension marked as `required: true` in the Agent Card but the client does not declare support for it, the agent **MUST** return [`ExtensionSupportRequiredError`](#332-error-handling).» Y la frase final de §3.3.4: «Clients **SHOULD** validate capability support by examining the Agent Card before attempting operations that require optional capabilities.»
- spec §3.3.2 tabla, `ExtensionSupportRequiredError`: «Server requested use of an extension marked as `required: true` in the Agent Card but the client did not declare support for it in the request.»
- spec §5.4 fila de la tabla: `ExtensionSupportRequiredError` | JSON-RPC `-32008` | gRPC `FAILED_PRECONDITION` | HTTP `400 Bad Request`.
- El `ErrorInfo.reason` para ella sigue la regla de §10.6 y §11.6 («The A2A error type in UPPER_SNAKE_CASE without the "Error" suffix»), así que `EXTENSION_SUPPORT_REQUIRED` con `domain` `"a2a-protocol.org"`. La especificación nunca escribe esa cadena de razón; está derivada.
- spec §4.6.3, el caso de versión que no coincide: «If a client requests a versions of an extension that the agent does not support, the agent **SHOULD** ignore the extension for that interaction and proceed without it, unless the extension is marked as `required` in the AgentCard, in which case the agent **MUST** return an error indicating unsupported extension. It **MUST NOT** fall back to a previous version of the extension automatically.»
- docs extensions, Required Extensions: «When an Agent Card declares an extension as `required: true`, it signals to clients that some aspect of the extension impacts how requests are structured or processed, and that the client must abide by it. Agents shouldn't mark data-only extensions as required. If a client does not request activation of a required extension, or fails to follow its protocol, the agent should reject the incoming request with an appropriate error.»
- docs extensions, Security: «- **Scope of Required Extensions**: Be mindful when marking an extension as `required: true` in an Agent Card. This creates a hard dependency for all clients and should only be used for extensions fundamental to the agent's core function and security (for example, a message signing extension).»

Las fuentes fijadas no dicen nada sobre a qué operaciones aplica la comprobación (todas las peticiones o solo `SendMessage`), ni si corre antes de la autenticación. La redacción de §3.3.4 «When a server requests use of» suena rara (es el cliente quien lo pide); el registro no lo enumera.

#### A.1.8 Los tipos de extensión que describe la documentación

docs extensions, «Scope of Extensions» (cabeceras de viñeta literales, cuerpos unidos):

- «**Data-only Extensions**: Exposing new, structured information in the Agent Card that doesn't impact the request-response flow. For example, an extension could add structured data about an agent's GDPR compliance.»
- «**Profile Extensions**: Overlaying additional structure and state change requirements on the core request-response messages. This type effectively acts as a profile on the core A2A protocol, narrowing the space of allowed values (for example, requiring all messages to use `DataParts` adhering to a specific schema). This can also include augmenting existing states in the task state machine by using metadata. For example, an extension could define a 'generating-image' substate when `TaskStatus.state` is 'working' and `TaskStatus.message.metadata["generating-image"]` is true.»
- «**Method Extensions (Extended Skills)**: Adding entirely new RPC methods beyond the core set defined by the protocol. An Extended Skill refers to a capability or function an agent gains or exposes specifically through the implementation of an extension that defines new RPC methods. For example, a `task-history` extension might add a `tasks/search` RPC method to retrieve a list of previous tasks, effectively providing the agent with a new, extended skill.»
- «**State Machine Extensions**: Adding new states or transitions to the task state machine.»

El vocabulario obsoleto dentro de estas viñetas (`DataParts`, `'working'` en minúsculas, `tasks/search` de estilo 0.3) está señalado en `research/brief-docs.md` L887 y L1219. La viñeta «State Machine Extensions» choca con la viñeta de limitaciones de la propia página «**Adding New Values to Enum Types**: Extensions should use existing enum values and annotate additional semantic meaning in the `metadata` field.» (registro D29). La otra limitación: «**Changing the Definition of Core Data Structures**: For example, adding new fields or removing required fields to protocol-defined data structures. Extensions should place custom attributes in the `metadata` map present on core data structures.»

Tabla de extensiones de ejemplo (docs extensions): Secure Passport, Hello World o Timestamp, Traceability, Agent Gateway Protocol (AGP), todas enlazando a `a2aproject/a2a-samples` (estado en A.2.2).

Qué debe contener la especificación de una extensión (docs extensions, «Extension Specification»): «- The specific URI(s) that identify the extension.» ; «- The schema and meaning of objects specified in the `params` field of the `AgentExtension` object.» ; «- Schemas of any additional data structures communicated between client and agent.» ; «- Details of new request-response flows, additional endpoints, or any other logic required to implement the extension.»

#### A.1.9 Reglas de versionado y de URI

- spec §4.6.3: «Extensions **SHOULD** include version information in their URI identifier. This allows clients and agents to negotiate compatible versions of extensions during interactions. A new URI **MUST** be created for breaking changes to an extension.»
- docs extensions, Implementation Considerations, Versioning: «**Recommendation**: Use the extension's URI as the primary version identifier, ideally including a version number (for example, `https://example.com/ext/my-extension/v1`).» ; «**Breaking Changes**: A new URI MUST be used when introducing a breaking change to an extension's logic, data structures, or required parameters.» ; «Handling Mismatches: If a client requests a version not supported by the agent, the agent SHOULD ignore the activation request for that extension; it MUST NOT fall back to a different version.»
- docs extensions, Discoverability: «**Specification Hosting**: The extension specification document **should** be hosted at the extension's URI.» ; «**Permanent Identifiers**: Authors are encouraged to use a permanent identifier service, such as `w3id.org`, for their extension URIs to prevent broken links.»
- docs extensions, Governance: «Official extensions use the `https://a2a-protocol.org/extensions/` URI prefix and are hosted under the `a2aproject` organization with the `ext-` repository prefix (experimental extensions use `experimental-ext-`).»
- tag page `extension-and-binding-governance.md` (no está en `docs.md`), tabla de niveles: prefijo de repositorio oficial `ext-{name}`, experimental `experimental-ext-{name}`, prefijo de URI oficial `https://a2a-protocol.org/extensions/`. Iteración oficial: «- Breaking changes require a new identifier» y «- Breaking changes require TSC review». Soporte de SDK: «**Extensions**: A2A SDKs MAY implement extensions.» y «- Extensions MUST be disabled by default and require explicit opt-in» y «- Extension support is not required for protocol conformance».

Las fuentes fijadas no dicen nada sobre el esquema del URI (https u otro), ni si el URI debe resolverse, ni sobre un registro. La rama main añadió esa respuesta tras la etiqueta: «These URIs are identifiers, HTTP access is not expected.» (A.2.1).

#### A.1.10 Todos los MUST, SHOULD y MAY sobre extensiones

Normativos (spec):

| Nivel | Regla | Dónde |
|---|---|---|
| MUST | los enlaces personalizados especifican cómo viajan los parámetros de servicio (y por tanto `A2A-Extensions`) | §3.2.6, §12.3 |
| MUST | devolver `ExtensionSupportRequiredError` cuando una extensión `required: true` no la declara el cliente | §3.3.4 |
| MUST | transmitir los parámetros de servicio como cabeceras HTTP (JSON-RPC, HTTP+JSON) / claves de metadatos gRPC (gRPC) | §9.2, §11.2, §10.2 |
| MUST | las implementaciones gRPC extraen los parámetros de servicio de los metadatos | §10.2 |
| MUST | crear un URI nuevo para un cambio incompatible de una extensión | §4.6.3 |
| MUST | devolver un error para una versión no admitida de una extensión `required` | §4.6.3 |
| MUST NOT | volver automáticamente a una versión anterior de una extensión | §4.6.3 |
| SHOULD | incluir información de versión en el URI de la extensión | §4.6.3 |
| SHOULD | ignorar una extensión no admitida y no obligatoria y continuar | §4.6.3 |
| SHOULD | separar con comas varios valores en un campo de cabecera / entrada de metadatos | §9.2, §10.2, §11.2 |
| SHOULD | los clientes comprueban la tarjeta antes de usar capacidades opcionales | §3.3.4 |
| MAY | los nombres de parámetros de servicio coexisten con parámetros del transporte, de ahí el prefijo `a2a-` | §3.2.6 |

No normativos (docs extensions, página de gobernanza):

| Nivel | Regla | Dónde |
|---|---|---|
| SHOULD | la respuesta incluye `A2A-Extensions` con las extensiones activadas | docs extensions, paso 3 de Activation |
| MUST | URI nuevo para un cambio incompatible | docs extensions, Versioning |
| SHOULD / MUST NOT | ignorar una versión no admitida / nunca volver atrás | docs extensions, Versioning |
| should | alojar la especificación en el URI | docs extensions, Discoverability |
| MUST | validar toda entrada de la extensión; tratarla como no confiable | docs extensions, Security |
| MUST | los métodos de la extensión reciben las mismas comprobaciones de autenticación y autorización | docs extensions, Security |
| MUST NOT | una extensión se salta los controles de seguridad principales del agente | docs extensions, Security |
| MAY | los SDK implementan extensiones | governance, SDK Support |
| MUST | extensiones de SDK desactivadas por omisión, activación explícita | governance, SDK Support |
| SHOULD | la documentación del SDK enumera las extensiones admitidas | governance, SDK Support |
| MUST | extensiones oficiales: lenguaje RFC 2119, Apache 2.0, una implementación de referencia | governance, Official |
| SHOULD | extensiones oficiales con documentación en el sitio de A2A | governance, Official |

#### A.1.11 Páginas de documentación que añadir a `docs.md`

`docs/topics/extension-and-binding-governance.md` existe en la etiqueta (añadida el 2026-04-07 en #1619, en la navegación de mkdocs de `v1.0.1`) y docs extensions la referencia. Se recomienda añadir la copia de la etiqueta. main difiere de la etiqueta por una subsección nueva «URI namespaces» (2026-07-09, #2015) y un cambio de enlace RFC (2026-09-29); véase A.2.1 para el diff.

### A.2 Estado en el origen y en los SDK

#### A.2.1 El repositorio de A2A después de la etiqueta

- Páginas de tema: `docs/topics/extensions.md` cambió en main (diff etiqueta..main, 22 líneas): un bloque `!!! note "URI Namespaces"` («The `https://a2a-protocol.org/extensions/` prefix is a canonical namespace for globally unique extension identifiers ... These URIs are identifiers, HTTP access is not expected.»), la tarjeta de ejemplo Magic 8-ball ahora usa `supportedInterfaces` en lugar de `url` de nivel superior, y la imagen del flujo recibió texto alternativo descriptivo. `extension-and-binding-governance.md` ganó una sección «### URI namespaces» con la misma afirmación y el patrón `{name}/v1` (`https://a2a-protocol.org/extensions/{name}/v1`, `https://a2a-protocol.org/bindings/{name}/v1`). La tabla de extensiones de ejemplo no cambia. Enlaces: etiqueta `https://github.com/a2aproject/A2A/blob/v1.0.1/docs/topics/extensions.md`, main `https://github.com/a2aproject/A2A/blob/679ab3afc6f95ef47bb969d511053d0f63bca2a2/docs/topics/extensions.md`.
- Especificación en main: §4.6 sin cambios. Nueva §7.6.4 «In-Task Authorization Scope» (relevante para la extensión OID4VP): «The meaning and scope of any resulting authorization decision or credential MUST be defined by the agent's implementation, by the credential issuer, or by an A2A extension.» Enlace: `https://github.com/a2aproject/A2A/blob/679ab3afc6f95ef47bb969d511053d0f63bca2a2/docs/specification.md`.

#### A.2.2 Extensiones oficiales y experimentales en la organización `a2aproject`

`gh repo list a2aproject` el 2026-10-06 devuelve 18 repositorios. Ninguno se llama `ext-*`: aún no hay ninguna extensión oficial. Existen una extensión experimental y un enlace experimental:

| Repo | Estado | Último commit | Identificador | Notas |
|---|---|---|---|---|
| [experimental-ext-oid4vp-auth](https://github.com/a2aproject/experimental-ext-oid4vp-auth/tree/e86356d4a330ede795eb5b458fd2a838ffea0064) | Experimental («v1 Draft»); README: «breaking changes are possible» | `e86356d` 2026-08-05 («Update wording for Authorization Request data structure»); repo creado el 2026-05-14, antes de la etiqueta | `https://github.com/a2aproject/experimental-ext-oid4vp-auth/tree/main/v1` (especificación `v1/spec.md` L3 y la tarjeta de ejemplo en L57) | «OID4VP In-Task Authorization Extension»: el agente pasa la tarea a `TASK_STATE_AUTH_REQUIRED` (spec §7.6) y coloca una petición de autorización OID4VP bajo `metadata[<extension URI>].authorizationRequest` con `client_id` y `request_uri` o `request` (`v1/spec.md` L66-L75); el cliente invoca una cartera OID4VP. Implementación de ejemplo en `sample/` (TypeScript, pnpm; actualizada a «A2A SDK 1.x» el 2026-08-04). No usa el prefijo oficial `https://a2a-protocol.org/extensions/`. |
| [experimental-cpb-slimrpc](https://github.com/a2aproject/experimental-cpb-slimrpc/tree/1328426d3226326f86dd21f1d9853083e91bc4bc) | Enlace experimental (véase B.2.2) | `1328426` 2026-09-29 | `https://a2a-protocol.org/bindings/experimental-slimrpc/v1` | enlace de protocolo personalizado, no una extensión; su último commit añade también «A2A collaborative task extension and SLIMRPC profile» (`spec/v1/slimrpc-broadcast-live.md`) |

Extensiones de ejemplo en `a2aproject/a2a-samples` (copia `6603ba3f2c31a7ef33e70b9d8b5b5f8be42ac9a3`, 2026-08-04), las cuatro que enumera la página de documentación:

| Ejemplo | Ruta | URI usado en el ejemplo |
|---|---|---|
| Timestamp | [extensions/timestamp](https://github.com/a2aproject/a2a-samples/tree/6603ba3f2c31a7ef33e70b9d8b5b5f8be42ac9a3/extensions/timestamp) | `https://github.com/a2aproject/a2a-samples/samples/extensions/timestamp/v1` |
| Traceability | [extensions/traceability](https://github.com/a2aproject/a2a-samples/tree/6603ba3f2c31a7ef33e70b9d8b5b5f8be42ac9a3/extensions/traceability) | `https://github.com/a2aproject/a2a-samples/extensions/traceability/v1` |
| Secure Passport | [extensions/secure-passport](https://github.com/a2aproject/a2a-samples/tree/6603ba3f2c31a7ef33e70b9d8b5b5f8be42ac9a3/extensions/secure-passport) | enlaza a `samples/python/extensions/secure-passport` (ninguna cadena de URI `.../v1` encontrada por grep) |
| AGP | [extensions/agp](https://github.com/a2aproject/a2a-samples/tree/6603ba3f2c31a7ef33e70b9d8b5b5f8be42ac9a3/extensions/agp) | solo enlaces al árbol del repositorio |

Son ejemplos, no artefactos gobernados; ninguno está en un repositorio `ext-` o `experimental-ext-`.

El TCK (`a2aproject/a2a-tck`, `1.0.0.alpha2`, `29063fe95e903cddac5d8ff811ab94df1ad6ef86`) referencia `A2A-Extensions` en `tests/compatibility/core_operations/test_transport_behavior.py` y en `tck/requirements/binding_grpc.py`, `binding_http_json.py`; no tiene una suite dedicada de activación de extensiones que yo haya encontrado.

#### A2.3 Cómo admite cada SDK las extensiones

| SDK (etiqueta) | Analiza `A2A-Extensions` en el servidor | Lo expone al agente | Hace eco de las extensiones activadas | Comprobación de extensión obligatoria | Ayudante de cliente | Mapeo de errores |
|---|---|---|---|---|---|---|
| a2a-python 1.2.2 | sí: `ServerCallContext.requested_extensions` de la cabecera (REST/JSON-RPC) y de los metadatos gRPC | `RequestContext.requested_extensions` | no (ningún escritor de la cabecera de respuesta en `src/a2a`; grep) | ninguno integrado (`ExtensionSupportRequiredError` aparece solo en las tablas de errores) | `with_a2a_extensions([...])` fusiona URIs en el parámetro de servicio `A2A-Extensions` | -32008, gRPC `FAILED_PRECONDITION` |
| a2a-js 1.3.0 | sí, los tres enlaces | `ServerCallContext.requestedExtensions` | sí: `A2A-Extensions` en las respuestas JSON-RPC y REST, metadatos gRPC `a2a-extensions`; la ruta 0.3 hace eco de `X-A2A-Extensions` | no localizada | `Extensions.parseServiceParameter` / `toServiceParameter` | sí |
| a2a-go 2.6.0 | sí (`a2a.SvcParamExtensions`) | `a2asrv.ExtensionsFrom(ctx)`: `Requested`, `Activate`, `ActivatedURIs` | gRPC: metadatos de respuesta `a2a-extensions` (v1) / `x-a2a-extensions` (v0); eco HTTP no localizado por grep | no localizada | el propagador `a2aext` reenvía `A2A-Extensions` y los metadatos coincidentes hacia abajo | sí |
| a2a-java 1.4.0.Final | sí (JSON-RPC, REST, gRPC) | `ServerCallContext` | gRPC mediante `A2AExtensionsInterceptor`; HTTP no localizado | sí: `A2AExtensions.validateRequiredExtensions` lanza `ExtensionSupportRequiredError` | el cliente gRPC envía metadatos `a2a-extensions` de las cabeceras de la llamada | sí |
| a2a-dotnet 1.0.0-preview2 (y main) | sin manejo de `A2A-Extensions` en `src` (grep, etiqueta y main) | solo clases del modelo (`AgentExtension`, `AgentCapabilities.Extensions`) | no | no | no | n/a |
| a2a-rs (servidor 0.5.1) | no: la constante existe, nada en `a2a-server/src` lee la cabecera | no | no | no | no | código `EXTENSION_SUPPORT_REQUIRED` mapeado a `FailedPrecondition` y REST 400 |

Evidencia:

a2a-python 1.2.2

- [src/a2a/extensions/common.py#L4-L18](https://github.com/a2aproject/a2a-python/blob/v1.2.2/src/a2a/extensions/common.py#L4-L18): `HTTP_EXTENSION_HEADER = 'A2A-Extensions'`; `get_requested_extensions` parte cada valor de cabecera por comas y lo recorta. [#L21-L26](https://github.com/a2aproject/a2a-python/blob/v1.2.2/src/a2a/extensions/common.py#L21-L26): `find_extension_by_uri` busca en `card.capabilities.extensions`.
- [src/a2a/server/context.py#L24-L25](https://github.com/a2aproject/a2a-python/blob/v1.2.2/src/a2a/server/context.py#L24-L25): `tenant: str = Field(default='')` y `requested_extensions: set[str] = Field(default_factory=set)`.
- [src/a2a/server/routes/common.py#L116-L122](https://github.com/a2aproject/a2a-python/blob/v1.2.2/src/a2a/server/routes/common.py#L116-L122): `DefaultServerCallContextBuilder.build` rellena `requested_extensions` de `request.headers.getlist(HTTP_EXTENSION_HEADER)` (Starlette, así que JSON-RPC y REST).
- [src/a2a/server/request_handlers/grpc_handler.py#L53-L62](https://github.com/a2aproject/a2a-python/blob/v1.2.2/src/a2a/server/request_handlers/grpc_handler.py#L53-L62) y [#L69-L81](https://github.com/a2aproject/a2a-python/blob/v1.2.2/src/a2a/server/request_handlers/grpc_handler.py#L69-L81): gRPC lee la misma clave de los metadatos de invocación, comparada sin distinguir mayúsculas.
- [src/a2a/server/agent_execution/context.py#L163-L166](https://github.com/a2aproject/a2a-python/blob/v1.2.2/src/a2a/server/agent_execution/context.py#L163-L166): propiedad `RequestContext.requested_extensions`.
- [src/a2a/client/service_parameters.py#L49-L64](https://github.com/a2aproject/a2a-python/blob/v1.2.2/src/a2a/client/service_parameters.py#L49-L64): `with_a2a_extensions` une, ordena y junta con `,`.
- [src/a2a/utils/errors.py#L145](https://github.com/a2aproject/a2a-python/blob/v1.2.2/src/a2a/utils/errors.py#L145): `ExtensionSupportRequiredError: -32008`; [grpc_handler.py#L96](https://github.com/a2aproject/a2a-python/blob/v1.2.2/src/a2a/server/request_handlers/grpc_handler.py#L96): `FAILED_PRECONDITION`.
- Sin eco: `grep -rn activated src/a2a` no devuelve nada fuera del módulo de compat 0.3; los únicos escritores de `HTTP_EXTENSION_HEADER` son el ayudante de cliente y el alias de compat. El módulo de compat 0.3 mapea la cabecera antigua: [src/a2a/compat/v0_3/extension_headers.py#L12](https://github.com/a2aproject/a2a-python/blob/v1.2.2/src/a2a/compat/v0_3/extension_headers.py#L12) `LEGACY_HTTP_EXTENSION_HEADER = f'X-{HTTP_EXTENSION_HEADER}'`.

a2a-js 1.3.0

- [src/constants.ts#L7](https://github.com/a2aproject/a2a-js/blob/v1.3.0/src/constants.ts#L7): `export const HTTP_EXTENSION_HEADER = 'A2A-Extensions';`
- [src/extensions.ts#L1-L44](https://github.com/a2aproject/a2a-js/blob/v1.3.0/src/extensions.ts#L1-L44): `Extensions.createFrom`, `parseServiceParameter` (corta por `,`, recorta, quita duplicados), `toServiceParameter` (junta con `,`), ambos citando spec §3.2.6.
- [src/server/context.ts#L89-L149](https://github.com/a2aproject/a2a-js/blob/v1.3.0/src/server/context.ts#L89-L149): `ServerCallContext` guarda `_requestedExtensions`, `_activatedExtensions`, `tenant`, `requestedVersion`; `activateExtension` añade un URI.
- Eco: [src/server/express/json_rpc_handler.ts#L100-L106](https://github.com/a2aproject/a2a-js/blob/v1.3.0/src/server/express/json_rpc_handler.ts#L100-L106) («Legacy path responds with the v0.3 `X-A2A-Extensions` spelling; v1.0 path responds with `A2A-Extensions`.»), [src/server/express/rest_handler.ts#L164-L165](https://github.com/a2aproject/a2a-js/blob/v1.3.0/src/server/express/rest_handler.ts#L164-L165), [src/server/grpc/grpc_service.ts#L271-L272](https://github.com/a2aproject/a2a-js/blob/v1.3.0/src/server/grpc/grpc_service.ts#L271-L272) (`metadata.set(HTTP_EXTENSION_HEADER, context.activatedExtensions.join(','))`), lado de petición [#L240](https://github.com/a2aproject/a2a-js/blob/v1.3.0/src/server/grpc/grpc_service.ts#L240).

a2a-go 2.6.0

- [a2a/svcparams.go#L23](https://github.com/a2aproject/a2a-go/blob/v2.6.0/a2a/svcparams.go#L23): `const SvcParamExtensions = "A2A-Extensions"`.
- [a2asrv/extensions.go#L24-L70](https://github.com/a2aproject/a2a-go/blob/v2.6.0/a2asrv/extensions.go#L24-L70): `Extensions.Active`, `Activate`, `ActivatedURIs`, `Requested`, `RequestedURIs` (leídos de `ServiceParams().Get(a2a.SvcParamExtensions)`); comentario en L44-L45: «A list of activated extensions might be attached as response metadata by a transport implementation.»
- [a2agrpc/v1/handler.go#L314-L318](https://github.com/a2aproject/a2a-go/blob/v2.6.0/a2agrpc/v1/handler.go#L314-L318): metadatos de respuesta gRPC `strings.ToLower(a2a.SvcParamExtensions)`; el manejador gRPC 0.3 usa `"X-" + a2a.SvcParamExtensions` ([a2agrpc/v0/handler.go#L315-L319](https://github.com/a2aproject/a2a-go/blob/v2.6.0/a2agrpc/v0/handler.go#L315-L319)).
- [a2aext/propagator.go#L35-L60](https://github.com/a2aproject/a2a-go/blob/v2.6.0/a2aext/propagator.go#L35-L60): propagadores de cliente y servidor que reenvían valores de la cabecera `A2A-Extensions` y claves de metadatos coincidentes a agentes posteriores.

a2a-java 1.4.0.Final

- [server-common/src/main/java/org/a2aproject/sdk/server/extensions/A2AExtensions.java#L13-L61](https://github.com/a2aproject/a2a-java/blob/v1.4.0.Final/server-common/src/main/java/org/a2aproject/sdk/server/extensions/A2AExtensions.java#L13-L61): `getRequestedExtensions` (corte por comas), `findExtensionByUri` (`card.capabilities().extensions()`), `validateRequiredExtensions` («@throws ExtensionSupportRequiredError if a required extension is not requested»).
- [transport/grpc/.../context/GrpcContextKeys.java#L57-L58](https://github.com/a2aproject/a2a-java/blob/v1.4.0.Final/transport/grpc/src/main/java/org/a2aproject/sdk/transport/grpc/context/GrpcContextKeys.java#L57-L58): `EXTENSIONS_HEADER_KEY` es `A2A-Extensions` en minúsculas.
- [reference/grpc/.../A2AExtensionsInterceptor.java#L64](https://github.com/a2aproject/a2a-java/blob/v1.4.0.Final/reference/grpc/src/main/java/org/a2aproject/sdk/server/grpc/quarkus/A2AExtensionsInterceptor.java#L64); lectores HTTP en [reference/jsonrpc/.../A2AServerRoutes.java#L650](https://github.com/a2aproject/a2a-java/blob/v1.4.0.Final/reference/jsonrpc/src/main/java/org/a2aproject/sdk/server/apps/quarkus/A2AServerRoutes.java#L650) y [reference/rest/.../A2AServerRoutes.java#L945](https://github.com/a2aproject/a2a-java/blob/v1.4.0.Final/reference/rest/src/main/java/org/a2aproject/sdk/server/rest/quarkus/A2AServerRoutes.java#L945).
- Cliente gRPC: [client/transport/grpc/.../GrpcTransport.java#L66](https://github.com/a2aproject/a2a-java/blob/v1.4.0.Final/client/transport/grpc/src/main/java/org/a2aproject/sdk/client/transport/grpc/GrpcTransport.java#L66) y [#L401](https://github.com/a2aproject/a2a-java/blob/v1.4.0.Final/client/transport/grpc/src/main/java/org/a2aproject/sdk/client/transport/grpc/GrpcTransport.java#L401).

a2a-dotnet 1.0.0-preview2

- [src/A2A/Models/AgentExtension.cs#L7](https://github.com/a2aproject/a2a-dotnet/blob/v1.0.0-preview2/src/A2A/Models/AgentExtension.cs#L7), [src/A2A/Models/AgentCapabilities.cs#L15](https://github.com/a2aproject/a2a-dotnet/blob/v1.0.0-preview2/src/A2A/Models/AgentCapabilities.cs#L15): solo el modelo de datos. `grep -rn 'A2A-Extensions' src --include='*.cs'` está vacío en la etiqueta y en main `6894043`.

a2a-rs

- [a2a/src/lib.rs#L27](https://github.com/a2aproject/a2a-rs/blob/a2a-server-lf-v0.5.1/a2a/src/lib.rs#L27): `pub const SVC_PARAM_EXTENSIONS: &str = "A2A-Extensions";` sin lector en `a2a-server/src` ni en `a2a-client/src` (grep de `SVC_PARAM_EXTENSIONS`, `requested_extensions`, `activated` solo encuentra la constante). Mapeo de errores: [a2a-grpc/src/errors.rs#L20](https://github.com/a2aproject/a2a-rs/blob/a2a-server-lf-v0.5.1/a2a-grpc/src/errors.rs#L20), [#L120-L121](https://github.com/a2aproject/a2a-rs/blob/a2a-server-lf-v0.5.1/a2a-grpc/src/errors.rs#L120-L121), [a2a-server/src/rest.rs#L517](https://github.com/a2aproject/a2a-rs/blob/a2a-server-lf-v0.5.1/a2a-server/src/rest.rs#L517).

Lectura cruzada para quien escribe: solo el SDK de JS implementa por completo la negociación en tres pasos de la página de documentación (analizar, activar, hacer eco) en todos los enlaces; la regla de gobernanza «desactivadas por omisión, activación explícita» se cumple trivialmente porque ningún SDK trae una extensión incluida.

---

## B. El enlace gRPC

### B.1 Reglas de las fuentes fijadas

#### B.1.1 La sección del enlace

spec §10 abre: «The gRPC Protocol Binding provides a high-performance, strongly-typed interface using Protocol Buffers over HTTP/2. The gRPC Protocol Binding leverages the [API guidelines](https://google.aip.dev/general) to simplify gRPC to HTTP mapping.»

spec §10.1 Protocol Requirements, las cuatro viñetas literales:

- «- **Protocol:** gRPC over HTTP/2 with TLS»
- «- **Definition:** Use the normative Protocol Buffers definition in `specification/a2a.proto`»
- «- **Serialization:** Protocol Buffers version 3»
- «- **Service:** Implement the `A2AService` gRPC service»

(§1.4 da la ruta del proto como `spec/a2a.proto`; §10.1 y el repositorio dicen `specification/a2a.proto`: registro D15.)

spec §10.3 es solo `{{ proto_service_to_table("A2AService") }}`; §10.4.1 a §10.4.11 tienen macros `{{ proto_to_table(...) }}` más descripciones de una línea. El servicio en sí está en el proto, `package lf.a2a.v1;`, `service A2AService` con el comentario «Provides operations for interacting with agents using the A2A protocol.»

#### B.1.2 El servicio y sus RPC, mapeados a las operaciones abstractas

Del proto `A2AService` (tipos de petición y respuesta, streaming, anotación HTTP) junto con spec §3.1 (operación abstracta) y §5.3 (tabla de mapeo de métodos):

| RPC gRPC (proto) | Petición | Respuesta | Flujo | `google.api.http` (proto) | Operación abstracta (spec §3.1) | Nota de §10.4 |
|---|---|---|---|---|---|---|
| `SendMessage` | `SendMessageRequest` | `SendMessageResponse` | unario | `post: "/message:send"`, `body: "*"` | §3.1.1 Send Message | «Sends a message to an agent.» |
| `SendStreamingMessage` | `SendMessageRequest` | `stream StreamResponse` | streaming de servidor | `post: "/message:stream"`, `body: "*"` | §3.1.2 Send Streaming Message | «Sends a message with streaming updates.» |
| `GetTask` | `GetTaskRequest` | `Task` | unario | `get: "/tasks/{id=*}"`; `method_signature = "id"` | §3.1.3 Get Task | «Retrieves task status.» |
| `ListTasks` | `ListTasksRequest` | `ListTasksResponse` | unario | `get: "/tasks"` | §3.1.4 List Tasks | «Lists tasks with filtering.» |
| `CancelTask` | `CancelTaskRequest` | `Task` | unario | `post: "/tasks/{id=*}:cancel"`, `body: "*"` | §3.1.5 Cancel Task | «Cancels a running task.» |
| `SubscribeToTask` | `SubscribeToTaskRequest` | `stream StreamResponse` | streaming de servidor | `get: "/tasks/{id=*}:subscribe"` | §3.1.6 Subscribe to Task | «Subscribe to task updates via streaming. Returns `UnsupportedOperationError` if the task is in a terminal state.» |
| `CreateTaskPushNotificationConfig` | `TaskPushNotificationConfig` | `TaskPushNotificationConfig` | unario | `post: "/tasks/{task_id=*}/pushNotificationConfigs"`, `body: "*"`; `method_signature = "task_id,config"` | §3.1.7 | «Creates a push notification configuration for a task.» |
| `GetTaskPushNotificationConfig` | `GetTaskPushNotificationConfigRequest` | `TaskPushNotificationConfig` | unario | `get: "/tasks/{task_id=*}/pushNotificationConfigs/{id=*}"`; `method_signature = "task_id,id"` | §3.1.8 | «Retrieves an existing push notification configuration for a task.» |
| `ListTaskPushNotificationConfigs` | `ListTaskPushNotificationConfigsRequest` | `ListTaskPushNotificationConfigsResponse` | unario | `get: "/tasks/{task_id=*}/pushNotificationConfigs"`; `method_signature = "task_id"` | §3.1.9 | «Lists all push notification configurations for a task.» |
| `DeleteTaskPushNotificationConfig` | `DeleteTaskPushNotificationConfigRequest` | `google.protobuf.Empty` | unario | `delete: "/tasks/{task_id=*}/pushNotificationConfigs/{id=*}"`; `method_signature = "task_id,id"` | §3.1.10 | «Removes a push notification configuration for a task.» ; «**Response:** `google.protobuf.Empty`» |
| `GetExtendedAgentCard` | `GetExtendedAgentCardRequest` | `AgentCard` | unario | `get: "/extendedAgentCard"` | §3.1.11 Get Extended Agent Card | «Retrieves the agent's extended capability card after authentication.» |

Cada RPC lleva también un bloque `additional_bindings` con la misma ruta bajo el prefijo `/{tenant}` (listado en C.1.3). El comentario del proto en `SubscribeToTask`: «Subscribes to task updates for tasks not in a terminal state. Returns `UnsupportedOperationError` if the task is already in a terminal state (completed, failed, canceled, rejected).»

Prosa que discrepa del proto en esta tabla:

- §10.4.7 dice que la petición es `{{ proto_to_table("CreateTaskPushNotificationConfigRequest") }}`; el proto no tiene ese mensaje, el RPC toma `TaskPushNotificationConfig` (registro D5). main reemplazó esa línea por «**Request:** See [`TaskPushNotificationConfig`](#431-taskpushnotificationconfig) object definition.»
- §10.4.7 y §10.4.8 dicen «**Response:** See [`PushNotificationConfig`](#431-pushnotificationconfig) object definition.»; el tipo del proto es `TaskPushNotificationConfig` (registro D4). main renombró §4.3.1 y estas referencias.
- §5.3 y §11.3.2 dan la ruta REST de suscripción como `POST /tasks/{id}:subscribe`; la anotación es `get:` (registro D1).

spec §10.5.1 sobre `TaskPushNotificationConfig`: «Resource wrapper for push notification configurations. This is a gRPC-specific type used in resource-oriented operations to provide the full resource name along with the configuration data.» (El tipo no es específico de gRPC en el proto: es la forma de cable para todos los enlaces; la prosa es un resto de 0.3. No está en el registro; enumerado como N19 en `migration.md`.)

#### B.1.3 Qué RPC transmiten en streaming

Exactamente dos: `SendStreamingMessage` y `SubscribeToTask`, ambos `returns (stream StreamResponse)`. spec §10.7: «gRPC streaming uses server streaming RPCs for real-time updates. The `StreamResponse` message provides a union of possible streaming events:» seguido de la macro de tabla de `StreamResponse`. El proto `StreamResponse` es `oneof payload { Task task = 1; Message message = 2; TaskStatusUpdateEvent status_update = 3; TaskArtifactUpdateEvent artifact_update = 4; }` (comentario: «A wrapper object used in streaming operations to encapsulate different types of response data.»). §10.4.2 y §10.4.6: «**Response:** Server streaming [`StreamResponse`](#stream-response) objects.» No hay RPC de streaming de cliente ni bidireccional.

#### B.1.4 Claves de metadatos para la versión y para las extensiones

spec §10.2, literal:

- «A2A service parameters defined in [Section 3.2.6](#326-service-parameters) **MUST** be transmitted using gRPC metadata (headers).»
- «- Service parameter names **MUST** be transmitted as gRPC metadata keys»
- «- Metadata keys are case-insensitive and automatically converted to lowercase by gRPC»
- «- Multiple values for the same service parameter (e.g., `A2A-Extensions`) **SHOULD** be comma-separated in a single metadata entry»
- «- Implementations **MUST** extract A2A service parameters from gRPC metadata for processing»
- «- Servers **SHOULD** validate required service parameters (e.g., `A2A-Version`) from metadata»
- «- Service parameter keys in metadata are normalized to lowercase per gRPC conventions»

El ejemplo Go de §10.2 envía `"a2a-version", "0.3"` y `"a2a-extensions", "https://example.com/extensions/geolocation/v1,https://standards.org/extensions/citations/v1"` (el valor `0.3` es el valor de ejemplo de §3.2.6; el manual envía `1.0`, el registro D39 cubre §9.2, §11.2, §14.2.1 y debería cubrir también §10.2: N8 en `migration.md`). Así que las claves son `a2a-version` y `a2a-extensions`; la especificación nunca escribe una regla de que las claves de metadatos deban ir en minúsculas al enviar, solo que gRPC las pasa a minúsculas.

Las fuentes fijadas no dicen nada sobre metadatos de respuesta (hacer eco de las extensiones activadas) para gRPC.

#### B.1.5 El modelo de errores

spec §10.6, literal:

- «gRPC error responses use the standard [gRPC status](https://grpc.io/docs/guides/error/) structure with [google.rpc.Status](https://github.com/googleapis/googleapis/blob/master/google/rpc/status.proto), which maps to the generic A2A error model defined in [Section 3.3.2](#332-error-handling) as follows:»
- «- **Error Code**: Mapped to `status.code` (gRPC status code enum)»
- «- **Error Message**: Mapped to `status.message` (human-readable string)»
- «- **Error Details**: Mapped to `status.details` (repeated google.protobuf.Any messages)»
- «For A2A-specific errors, implementations **MUST** include a `google.rpc.ErrorInfo` message in the `status.details` array with:»
- «- `reason`: The A2A error type in UPPER_SNAKE_CASE without the "Error" suffix (e.g., `TASK_NOT_FOUND`)»
- «- `domain`: Set to `"a2a-protocol.org"`»
- «- `metadata`: Optional map of additional error context»

Siguen dos ejemplos: un detalle `BadRequest` con `field_violations` para `INVALID_ARGUMENT`, y un `ErrorInfo` con `reason: "TASK_NOT_FOUND"`, `domain: "a2a-protocol.org"`, metadatos `task_id`, `timestamp` para `NOT_FOUND`.

spec §5.4 columna gRPC (todos los errores de A2A):

| Error de A2A | Estado gRPC | `reason` (derivado por la regla de §10.6) |
|---|---|---|
| `TaskNotFoundError` | `NOT_FOUND` | `TASK_NOT_FOUND` |
| `TaskNotCancelableError` | `FAILED_PRECONDITION` | `TASK_NOT_CANCELABLE` |
| `PushNotificationNotSupportedError` | `FAILED_PRECONDITION` | `PUSH_NOTIFICATION_NOT_SUPPORTED` |
| `UnsupportedOperationError` | `FAILED_PRECONDITION` | `UNSUPPORTED_OPERATION` |
| `ContentTypeNotSupportedError` | `INVALID_ARGUMENT` | `CONTENT_TYPE_NOT_SUPPORTED` |
| `InvalidAgentResponseError` | `INTERNAL` | `INVALID_AGENT_RESPONSE` |
| `ExtendedAgentCardNotConfiguredError` | `FAILED_PRECONDITION` | `EXTENDED_AGENT_CARD_NOT_CONFIGURED` |
| `ExtensionSupportRequiredError` | `FAILED_PRECONDITION` | `EXTENSION_SUPPORT_REQUIRED` |
| `VersionNotSupportedError` | `FAILED_PRECONDITION` | `VERSION_NOT_SUPPORTED` |

Categorías genéricas, spec §3.3.2: autenticación «gRPC `UNAUTHENTICATED`», autorización «gRPC `PERMISSION_DENIED`», validación «gRPC `INVALID_ARGUMENT`», recurso «gRPC `NOT_FOUND`», sistema «gRPC `INTERNAL` or `UNAVAILABLE`». Solo la cadena de razón `TASK_NOT_FOUND` está escrita en la especificación; el resto está derivado.

#### B.1.6 Las anotaciones `google.api.http` y las rutas HTTP+JSON

El proto importa `google/api/annotations.proto`, `google/api/client.proto`, `google/api/field_behavior.proto`. El `option (google.api.http)` de cada RPC es la fuente de la lista de rutas de §11.3 y de la columna REST de §5.3 (tabla B.1.2). spec §10 dice que el enlace «leverages the [API guidelines](https://google.aip.dev/general) to simplify gRPC to HTTP mapping», y §11.5 deriva los nombres de parámetros de consulta de GET/DELETE de los campos del proto («HTTP methods that do not support request bodies (GET, DELETE) **MUST** transmit operation request parameters as path parameters or query parameters.»). Puntos a notar:

- Las variables de ruta de la anotación usan nombres de campo del proto (`{task_id=*}`); §11.3 las escribe `{id}` y `{configId}`; misma ruta, distintos nombres de marcador.
- Las anotaciones definen las variantes `/{tenant}/...` que §11.3 y §5.3 nunca mencionan (C.1.3).
- `body: "*"` en las rutas POST significa que todo el mensaje de petición es el cuerpo JSON; §11.4 muestra esa forma.
- Existen tres opciones `method_signature` para la generación de bibliotecas de cliente; la de `CreateTaskPushNotificationConfig` es `"task_id,config"`, y el comentario del proto encima dice «method_signature preserved for backwards compatibility» (no hay campo `config` en `TaskPushNotificationConfig`; la firma es un resto de 0.3, solo informativo).

#### B.1.7 El valor de `protocolBinding` para gRPC

proto `AgentInterface.protocol_binding` (campo 2, REQUIRED), comentario: «The protocol binding supported at this URL. This is an open form string, to be easily extended for other protocol bindings. The core ones officially supported are `JSONRPC`, `GRPC` and `HTTP+JSON`.» Así que el valor en la tarjeta es `"GRPC"`. La prosa de la especificación nunca enumera las tres cadenas juntas; §5.8 dice que los enlaces personalizados «**SHOULD** be a URI».

La `url` de una interfaz gRPC: comentario del proto sobre `AgentInterface.url` en la etiqueta: «The URL where this interface is available. Must be a valid absolute HTTPS URL in production. Example: "https://api.example.com/a2a/v1", "https://grpc.example.com/a2a"». gRPC marca host y puerto, así que esto es el registro D34 («No rule at the tag»). Estado: main cambió el comentario a «The URL or address where this interface is available. For HTTP-based transports, must be a valid absolute HTTPS URL in production. For gRPC, the address should be in the format "hostname:port". Example: "https://api.example.com/a2a/v1", "grpc.example.com:443"» ([proto en main](https://github.com/a2aproject/A2A/blob/679ab3afc6f95ef47bb969d511053d0f63bca2a2/specification/a2a.proto)). Ese es el único cambio de proto entre la etiqueta y main (5 líneas, solo comentario).

#### B.1.8 Todo lo demás que dice la especificación sobre gRPC

- §3.2.6: los parámetros de servicio viajan como «gRPC metadata for gRPC bindings».
- §5.1: todos los enlaces MUST dar «Identical Functionality», «Consistent Behavior», «Same Error Handling», «Equivalent Authentication».
- §5.5: las serializaciones JSON usan camelCase y nombres de enumeración ProtoJSON; el enlace gRPC en sí lleva protobuf binario, así que nada de §5.5 a §5.7 cambia nada en el cable para gRPC salvo la semántica de presencia de campos (campos `optional` en el proto: `history_length`, `page_size`, `include_artifacts`, `documentation_url`, `icon_url`, `streaming`, `push_notifications`, `extended_agent_card`).
- §7.1 a §7.5 (autenticación) son neutrales al enlace; las fuentes fijadas no dicen nada específico de gRPC sobre credenciales más allá del par de metadatos `"authorization", "Bearer token"` del ejemplo de §10.2.
- docs whats-new-v1: «- Elevate a2a.proto from being a gRPC-specific implementation file to the universal, normative source of truth» y «#### ✅ Google API Design Guidelines» «- **Usage:** gRPC binding design patterns».

### B.2 Estado en el origen y en los SDK

#### B.2.1 Qué SDK implementan gRPC y cómo activarlo

| SDK | Servidor | Cliente | Activar | Comportamiento de la versión por metadatos en gRPC (de la nota B7) |
|---|---|---|---|---|
| a2a-python 1.2.2 | `GrpcHandler` (`a2a.server.request_handlers.grpc_handler`) que implementa `a2a_pb2_grpc.A2AServiceServicer` | `GrpcTransport` (`a2a.client.transports.grpc`) | `pip install a2a-sdk[grpc]` (extra: `grpcio`, `grpcio-tools`, `grpcio_reflection`); servidor: `a2a_pb2_grpc.add_A2AServiceServicer_to_server(GrpcHandler(request_handler), server)`; cliente: `ClientFactory` registra `TransportProtocol.GRPC` cuando la configuración lo enumera | el cliente envía metadatos `a2a-version: 1.0` más los parámetros de servicio en minúsculas en cada llamada; el servidor gRPC no tiene decorador `validate_version` (solo los despachadores REST y JSON-RPC lo tienen), así que una versión ausente o errónea se acepta en gRPC |
| a2a-js 1.3.0 | `grpcService(options)` (`@grpc/grpc-js`, solo Node) | `GrpcTransport` mediante `GrpcTransportFactory` | no está en `ClientFactoryOptions.default`; añadir `new GrpcTransportFactory()` | servidor: metadatos `a2a-version`, ausente = `0.3`, rechazada salvo que la tarjeta la enumere; `FAILED_PRECONDITION` |
| a2a-go 2.6.0 | `a2agrpc/v1.NewHandler(requestHandler)`, servicio `lf.a2a.v1.A2AService` | `a2agrpc/v1.WithGRPCTransport` | no registrado por omisión (`defaultOptions` solo tiene JSON-RPC y REST) | el servidor nunca lee `A2A-Version` en ningún enlace; el cliente envía `1.0` |
| a2a-java 1.4.0.Final | `transport/grpc` + `reference/grpc` de Quarkus | `client/transport/grpc` | módulos Maven | ausente = 0.3 y rechazada; gRPC `UNIMPLEMENTED` (no `FAILED_PRECONDITION`); clave de metadatos `a2a-version` |
| a2a-dotnet 1.0.0-preview2 | ninguno en la etiqueta (solo la constante `ProtocolBindingNames.Grpc = "GRPC"`) | ninguno | main `6894043` añade `A2A.Grpc.AspNetCore` (`AddA2AGrpc`, `MapGrpcA2A`) y `A2A.Grpc` (`A2AGrpcClient`), sin publicar (`1.0.0-preview3`) | main: solo se acepta exactamente `"1.0"`, ausente aceptado, `0.3` rechazado con `FAILED_PRECONDITION` y razón `VERSION_NOT_SUPPORTED` |
| a2a-rs (`a2a-grpc` 0.3.9) | `a2a_grpc::GrpcHandler` (tonic) | `GrpcTransport` en `a2a-grpc` | `A2AClientFactory` registra solo JSON-RPC y REST; quien llama registra gRPC | el servidor gRPC ignora la cabecera de versión |

Evidencia:

- a2a-python: [pyproject.toml#L39](https://github.com/a2aproject/a2a-python/blob/v1.2.2/pyproject.toml#L39) `grpc = ["grpcio>=1.60", "grpcio-tools>=1.60", "grpcio_reflection>=1.7.0"]`; [grpc_handler.py#L9-L17](https://github.com/a2aproject/a2a-python/blob/v1.2.2/src/a2a/server/request_handlers/grpc_handler.py#L9-L17) guarda de importación «'pip install a2a-sdk[grpc]'»; [#L104-L105](https://github.com/a2aproject/a2a-python/blob/v1.2.2/src/a2a/server/request_handlers/grpc_handler.py#L104-L105) `class GrpcHandler(a2a_grpc.A2AServiceServicer)`; [#L84-L98](https://github.com/a2aproject/a2a-python/blob/v1.2.2/src/a2a/server/request_handlers/grpc_handler.py#L84-L98) `_ERROR_CODE_MAP` (coincide con §5.4 para los nueve errores de A2A; añade `InvalidRequestError`/`InvalidParamsError` a `INVALID_ARGUMENT`, `MethodNotFoundError` a `NOT_FOUND`, `InternalError` a `INTERNAL`); registro en pruebas [tests/integration/test_end_to_end.py#L291](https://github.com/a2aproject/a2a-python/blob/v1.2.2/tests/integration/test_end_to_end.py#L291); metadatos de cliente [src/a2a/client/transports/grpc.py#L299-L308](https://github.com/a2aproject/a2a-python/blob/v1.2.2/src/a2a/client/transports/grpc.py#L299-L308); fábrica [src/a2a/client/client_factory.py#L172-L173](https://github.com/a2aproject/a2a-python/blob/v1.2.2/src/a2a/client/client_factory.py#L172-L173). Versión ausente en gRPC: `grep -rn validate_version src/a2a/server` solo encuentra `rest_dispatcher.py` y `jsonrpc_dispatcher.py`.
- a2a-js: [src/server/grpc/grpc_service.ts#L59](https://github.com/a2aproject/a2a-js/blob/v1.3.0/src/server/grpc/grpc_service.ts#L59); [src/client/factory.ts#L33-L35](https://github.com/a2aproject/a2a-js/blob/v1.3.0/src/client/factory.ts#L33-L35).
- a2a-go: [README.md#L61](https://github.com/a2aproject/a2a-go/blob/v2.6.0/README.md#L61) `grpcHandler := a2agrpc.NewHandler(requestHandler)`; [a2aclient/factory.go#L64](https://github.com/a2aproject/a2a-go/blob/v2.6.0/a2aclient/factory.go#L64); [a2apb/v1/a2av1_grpc.pb.go#L30](https://github.com/a2aproject/a2a-go/blob/v2.6.0/a2apb/v1/a2av1_grpc.pb.go#L30) `"/lf.a2a.v1.A2AService/SubscribeToTask"`.
- a2a-java: [README.md#L14](https://github.com/a2aproject/a2a-java/blob/v1.4.0.Final/README.md#L14); [spec-grpc/src/main/proto/a2a.proto#L3](https://github.com/a2aproject/a2a-java/blob/v1.4.0.Final/spec-grpc/src/main/proto/a2a.proto#L3) `package lf.a2a.v1;` (archivo marcado «From tag v1.0.0»).
- a2a-dotnet: [src/A2A/Client/ProtocolBindingNames.cs#L12-L13](https://github.com/a2aproject/a2a-dotnet/blob/v1.0.0-preview2/src/A2A/Client/ProtocolBindingNames.cs#L12-L13); main `src/A2A.Grpc/Protos/a2a.proto` (paquete `lf.a2a.v1`, anotaciones quitadas) según `notes/dotnet.md`.
- a2a-rs: [README.md#L41-L43](https://github.com/a2aproject/a2a-rs/blob/a2a-server-lf-v0.5.1/README.md#L41-L43) tabla de enlaces; [a2a-client/src/factory.rs#L201-L206](https://github.com/a2aproject/a2a-rs/blob/a2a-server-lf-v0.5.1/a2a-client/src/factory.rs#L201-L206); [a2a-pb/proto/a2a.proto#L3](https://github.com/a2aproject/a2a-rs/blob/a2a-server-lf-v0.5.1/a2a-pb/proto/a2a.proto#L3).

Paquete del proto entre versiones (las fuentes fijadas no dicen nada de 0.3): el servicio 0.3 es `package a2a.v1;` ([A2A v0.3.0 `specification/grpc/a2a.proto#L3`](https://github.com/a2aproject/A2A/blob/v0.3.0/specification/grpc/a2a.proto#L3)); 1.0 es `lf.a2a.v1`. Java y Python despachan gRPC 0.3 frente a 1.0 por paquete, no por metadatos (`notes/java.md` hechos de SDK; a2a-python `src/a2a/compat/v0_3/README.md`: «It is generated into the `a2a.v1` package namespace.»). Detalles en `migration.md` D.4.

#### B.2.2 El enlace SLIMRPC experimental

- Repo: [a2aproject/experimental-cpb-slimrpc](https://github.com/a2aproject/experimental-cpb-slimrpc/tree/1328426d3226326f86dd21f1d9853083e91bc4bc), HEAD `1328426` 2026-09-29. Historia: inicializado el 2026-05-14, especificación añadida el 2026-05-20 (#1), especificación de multicast el 2026-05-27 (#2), carpeta versionada `spec/v1/` el 2026-06-11 (#4), extensión de tarea colaborativa y perfil broadcast-live el 2026-09-29 (#5). Así que es anterior a la etiqueta pero nunca fue parte del repositorio de A2A.
- Estado: README «**Status: Experimental** — This is a community-contributed custom protocol binding for A2A. It is not part of the core A2A specification.» Nivel de gobernanza: experimental (prefijo `experimental-cpb-`). No es un entregable de SDK de `a2aproject`; los SDK de A2A «SHOULD implement official custom protocol bindings» solo cuando son oficiales.
- Qué es: RPC Protobuf sobre SLIM (Secure Low-Latency Interactive Messaging, `agntcy/slim`), «Like gRPC is Protobuf RPC over HTTP/2, SLIMRPC is Protobuf RPC over SLIM»; añade direccionamiento por nombre, cifrado de extremo a extremo MLS, grupos de multicast.
- Identificador del enlace (`protocolBinding` en la tarjeta): `https://a2a-protocol.org/bindings/experimental-slimrpc/v1` ([spec/v1/slimrpc.md L17](https://github.com/a2aproject/experimental-cpb-slimrpc/blob/1328426d3226326f86dd21f1d9853083e91bc4bc/spec/v1/slimrpc.md)). `url` lleva un nombre SLIM (`domain/namespace/service`), no una URL (L37). Los errores reutilizan valores de `google.rpc.Code` (L208-L233); los flujos cierran en estados terminales e interrumpidos (L254-L255).
- Implementaciones de referencia (tabla del README): `agntcy/slim-a2a-go` y `agntcy/slim-a2a-python` (ambas «v0.3.0, v1.0.0»), y el crate `a2a-slimrpc` de `a2aproject/a2a-rs` ([a2a-slimrpc/README.md](https://github.com/a2aproject/a2a-rs/blob/a2a-slimrpc-v0.2.11/a2a-slimrpc/README.md)): «`Transport` implementation for A2A over SLIMRPC», acepta destinos `org/namespace/app`, `slim://...`, `slimrpc://...`. Ese README dice que la fábrica empareja tarjetas que «advertise `SLIMRPC`», un token suelto en lugar del URI que exige la especificación del enlace; no verificado en el código.

---

## C. El campo `tenant` y la multitenencia

### C.1 Reglas de las fuentes fijadas

#### C.1.1 Todos los campos `tenant` del proto

Diez mensajes de petición llevan el mismo comentario, literal: «Optional. Opaque routing identifier. Must match the `tenant` value from the selected `AgentInterface` in the Agent Card when that field is set.»

| Mensaje | Campo | Número | Nota |
|---|---|---|---|
| `SendMessageRequest` | `string tenant` | 1 | |
| `GetTaskRequest` | `string tenant` | 1 | |
| `ListTasksRequest` | `string tenant` | 1 | |
| `CancelTaskRequest` | `string tenant` | 1 | |
| `SubscribeToTaskRequest` | `string tenant` | 1 | |
| `TaskPushNotificationConfig` | `string tenant` | 1 | la petición de creación y la configuración almacenada comparten este tipo, así que la configuración almacenada también lleva `tenant` |
| `GetTaskPushNotificationConfigRequest` | `string tenant` | 1 | |
| `ListTaskPushNotificationConfigsRequest` | `string tenant` | 4 | el único no numerado 1 (`task_id = 1`, `page_size = 2`, `page_token = 3`); irrelevante en JSON, visible en el cable gRPC |
| `DeleteTaskPushNotificationConfigRequest` | `string tenant` | 1 | |
| `GetExtendedAgentCardRequest` | `string tenant` | 1 | el único campo de ese mensaje |

Más el lado de la declaración, proto `AgentInterface`, `string tenant = 3;` con el comentario: «Optional. An opaque string used for routing requests to a specific agent or tenant when multiple agents are served behind a single A2A endpoint. When set, clients MUST include this value in the `tenant` field of all request messages sent to this interface. The server is responsible for interpreting the value and routing requests accordingly; the protocol does not define its format or semantics.»

No hay `tenant` en `Task`, `Message`, `Artifact`, los eventos, `AgentCard` ni las respuestas. Ninguno de los campos `tenant` está anotado REQUIRED.

#### C.1.2 El texto de la especificación sobre arrendatarios

La palabra aparece dos veces en `specification.md`:

- §8.3.2 Client Protocol Selection, regla 4 (después de «Clients **MUST** follow these rules:»): «4. Set the `tenant` field in every request message to exactly the value declared in the selected `AgentInterface` entry (omit the field if `tenant` is not set in that entry)»
- §13.1 Data Access and Authorization Scoping, bajo «Authorization models are agent-defined and **MAY** be based on:»: «    - Organizational or tenant boundaries (multi-tenant authorization)»

Eso es todo. La especificación no tiene sección sobre multitenencia, ni definición del formato del valor (el proto dice «the protocol does not define its format or semantics»), ni un MUST de servidor para validar un `tenant` que no concuerda, ni un error para ello, ni ninguna afirmación sobre `tenant` en JSON-RPC (donde es simplemente un miembro de `params`) o gRPC (un campo de mensaje). Las fuentes fijadas no dicen nada sobre qué hace un servidor cuando un cliente envía un `tenant` que la tarjeta no declaró.

docs whats-new-v1, «### NEW: Multi-Tenancy Support»:

- v0.3.0: «- No native multi-tenancy support in protocol» ; «- Tenants handled implicitly via authentication or URL paths»
- v1.0: «- **✅ NEW:** `tenant` field added to all request messages» ; «- **✅ NEW:** `tenant` field added to `AgentInterface` to specify default tenant» ; «- **✅ CLARIFIED:** Tenant provided per-request, inherited from AgentInterface» ; «- **✅ USE CASE:** Enables to serve multiple agents from a single endpoint»
- Lista de temas: «- **Multi-tenancy support** - Native tenant scoping in gRPC requests» (se queda corto: véase N3)

docs announcing-1.0: «- **Multi-tenancy support** allows a single endpoint to securely host many agents.»

#### C.1.3 Las rutas `/{tenant}/...` en HTTP+JSON

Solo el proto las define, como `additional_bindings` en cada RPC:

| RPC | Ruta principal | Ruta de arrendatario |
|---|---|---|
| `SendMessage` | `post: "/message:send"` | `post: "/{tenant}/message:send"` |
| `SendStreamingMessage` | `post: "/message:stream"` | `post: "/{tenant}/message:stream"` |
| `GetTask` | `get: "/tasks/{id=*}"` | `get: "/{tenant}/tasks/{id=*}"` |
| `ListTasks` | `get: "/tasks"` | `get: "/{tenant}/tasks"` |
| `CancelTask` | `post: "/tasks/{id=*}:cancel"` | `post: "/{tenant}/tasks/{id=*}:cancel"` |
| `SubscribeToTask` | `get: "/tasks/{id=*}:subscribe"` | `get: "/{tenant}/tasks/{id=*}:subscribe"` |
| `CreateTaskPushNotificationConfig` | `post: "/tasks/{task_id=*}/pushNotificationConfigs"` | `post: "/{tenant}/tasks/{task_id=*}/pushNotificationConfigs"` |
| `GetTaskPushNotificationConfig` | `get: "/tasks/{task_id=*}/pushNotificationConfigs/{id=*}"` | `get: "/{tenant}/tasks/{task_id=*}/pushNotificationConfigs/{id=*}"` |
| `ListTaskPushNotificationConfigs` | `get: "/tasks/{task_id=*}/pushNotificationConfigs"` | `get: "/{tenant}/tasks/{task_id=*}/pushNotificationConfigs"` |
| `GetExtendedAgentCard` | `get: "/extendedAgentCard"` | `get: "/{tenant}/extendedAgentCard"` |
| `DeleteTaskPushNotificationConfig` | `delete: "/tasks/{task_id=*}/pushNotificationConfigs/{id=*}"` | `delete: "/{tenant}/tasks/{task_id=*}/pushNotificationConfigs/{id=*}"` |

En el enlace HTTP+JSON el segmento de ruta es el campo `tenant` (la transcodificación ata `{tenant}` al campo del mensaje), así que un cliente pone el valor en la URL, no en el cuerpo JSON. La prosa nunca lo dice: spec §5.3, §11.3 y §11.5 enumeran solo las rutas sin prefijo (N12). En JSON-RPC el valor es `params.tenant`; en gRPC es el campo del mensaje. Las fuentes fijadas no dicen nada sobre si un servidor REST debe aceptar también `tenant` en un cuerpo POST, ni sobre qué pasa cuando el arrendatario de la ruta y el del cuerpo difieren.

#### C.1.4 Cómo aprende un cliente qué arrendatario usar

De la tarjeta: `AgentInterface.tenant` en la entrada seleccionada de `supportedInterfaces` (comentario del proto en C.1.1), aplicado por la regla 4 de §8.3.2. La tag page multi-tenancy dice lo mismo y es la única prosa sobre el tema (C.2).

### C.2 `multi-tenancy.md` en la etiqueta y en main

- Ruta `docs/topics/multi-tenancy.md`, añadida el 2026-05-26 por #1848 «docs: add multi-tenancy guide and clarify tenant field semantics» (dos días antes de la etiqueta), en la navegación de mkdocs de `v1.0.1` bajo «Multi-Tenancy». Copia de la etiqueta: [v1.0.1/docs/topics/multi-tenancy.md](https://github.com/a2aproject/A2A/blob/v1.0.1/docs/topics/multi-tenancy.md). main (`679ab3a`) es idéntica byte a byte a la etiqueta (`diff` vacío).
- Apertura: «A single A2A endpoint can serve multiple agents or tenants. The A2A protocol does not prescribe a specific routing implementation — operators are free to choose the approach that best fits their infrastructure.»
- Tres enfoques («Three complementary approaches are available:»): «### 1. URL-Based Routing (Sub-Path)» (cada agente tiene su propia `url` en `supportedInterfaces`), «### 2. Authentication Header-Based Routing» (la pasarela enruta según la credencial), «### 3. Body-Based Routing Using the `tenant` Field».
- Sobre el campo: «Every A2A request message contains an optional `tenant` field. This is an **opaque string** whose value is defined entirely by the server operator; the protocol does not impose any format or semantics on it. A gateway or agent implementation can inspect this field and forward the request to the appropriate backend.»
- «The `tenant` value that a client should use for a particular agent is advertised in the `AgentInterface` entry inside `supportedInterfaces`:» con un ejemplo `"tenant": "billing"`.
- «**Client requirement**: The client **MUST** always echo the `tenant` value from the selected `AgentInterface` entry back in every request message. If the `AgentInterface` does not set `tenant`, the field **MUST** be omitted from the request.» seguido de un puntero a «Section 8.3.2 ... of the specification for the normative rule.»
- «A server MAY use the `tenant` field to represent any routing key that suits its deployment — agent identifiers, workspace slugs, organization IDs, or any other opaque discriminator.»
- Combinación: «The three approaches are not mutually exclusive.»
- Descubrimiento: «When multiple agents are deployed behind a shared domain, each agent **SHOULD** have its own Agent Card published at an appropriate location».
- Nombre obsoleto en la página: el enfoque 2 dice que las credenciales se declaran «in the Agent Card's `securitySchemes` and `security` fields»; el campo 1.0 es `securityRequirements` (misma familia que el registro D6).
- La página tampoco menciona las rutas REST `/{tenant}/`; llama al enfoque 3 «Body-Based».

Recomendación: añadir `multi-tenancy.md` (copia de la etiqueta, idéntica en main) a `docs.md`; es la única prosa que explica el campo. Añadir también `custom-protocol-bindings.md` (copia de la etiqueta; main añade una nota «URI Namespaces» de 9 líneas el 2026-07-09) y `extension-and-binding-governance.md` (copia de la etiqueta; main añade la sección «URI namespaces» y cambia un enlace RFC). Las tres están en la navegación de la etiqueta y las referencian páginas que ya están en `docs.md`.

### C.3 Cómo maneja a2a-python 1.2.2 `tenant`

Servidor:

- `ServerCallContext.tenant` vale `''` por omisión ([src/a2a/server/context.py#L24](https://github.com/a2aproject/a2a-python/blob/v1.2.2/src/a2a/server/context.py#L24)); el agente lo lee como `RequestContext.tenant` ([src/a2a/server/agent_execution/context.py#L158-L161](https://github.com/a2aproject/a2a-python/blob/v1.2.2/src/a2a/server/agent_execution/context.py#L158-L161)).
- REST: `create_rest_routes` monta cada ruta base una segunda vez bajo `/{tenant}`: [src/a2a/server/routes/rest_routes.py#L123](https://github.com/a2aproject/a2a-python/blob/v1.2.2/src/a2a/server/routes/rest_routes.py#L123) `routes.append(Mount(path='/{tenant}', routes=base_route_objects))`; el despachador copia el parámetro de ruta al contexto: [src/a2a/server/routes/rest_dispatcher.py#L107-L111](https://github.com/a2aproject/a2a-python/blob/v1.2.2/src/a2a/server/routes/rest_dispatcher.py#L107-L111).
- JSON-RPC: `call_context.tenant = getattr(specific_request, 'tenant', '')` desde los `params` analizados ([src/a2a/server/routes/jsonrpc_dispatcher.py#L311](https://github.com/a2aproject/a2a-python/blob/v1.2.2/src/a2a/server/routes/jsonrpc_dispatcher.py#L311)).
- gRPC: `server_context.tenant = getattr(request, 'tenant', '')` ([src/a2a/server/request_handlers/grpc_handler.py#L421-L428](https://github.com/a2aproject/a2a-python/blob/v1.2.2/src/a2a/server/request_handlers/grpc_handler.py#L421-L428)).
- El adaptador de compat 0.3 también lo rellena ([src/a2a/compat/v0_3/jsonrpc_adapter.py#L128-L131](https://github.com/a2aproject/a2a-python/blob/v1.2.2/src/a2a/compat/v0_3/jsonrpc_adapter.py#L128-L131)).
- Sin validación: nada compara el valor entrante con el `AgentInterface.tenant` de la tarjeta (grep de `tenant` en `src/a2a/server` solo muestra las tres asignaciones anteriores). El servidor no enruta por arrendatario; entrega la cadena al agente.

Cliente:

- `ClientFactory.create` envuelve el transporte en `TenantTransportDecorator` cuando la interfaz seleccionada declara un arrendatario ([src/a2a/client/client_factory.py#L354-L357](https://github.com/a2aproject/a2a-python/blob/v1.2.2/src/a2a/client/client_factory.py#L354-L357)); el decorador pone `request.tenant = tenant or self._tenant` en cada tipo de petición ([src/a2a/client/transports/tenant_decorator.py#L25-L48](https://github.com/a2aproject/a2a-python/blob/v1.2.2/src/a2a/client/transports/tenant_decorator.py#L25-L48)), lo que satisface la regla 4 de §8.3.2 para JSON-RPC y gRPC (el valor va en el mensaje).
- Transporte REST: arma la ruta como `f'/{tenant}{base_path}' if tenant else base_path` ([src/a2a/client/transports/rest.py#L336-L338](https://github.com/a2aproject/a2a-python/blob/v1.2.2/src/a2a/client/transports/rest.py#L336-L338)) y quita `tenant` de los parámetros de consulta en las llamadas GET/DELETE (por ejemplo [#L153-L154](https://github.com/a2aproject/a2a-python/blob/v1.2.2/src/a2a/client/transports/rest.py#L153-L154)); la llamada de la tarjeta extendida es `'GET', '/extendedAgentCard', request.tenant` ([#L327](https://github.com/a2aproject/a2a-python/blob/v1.2.2/src/a2a/client/transports/rest.py#L327)).
- La impresión de la tarjeta muestra `tenant=<value>` junto a cada interfaz ([src/a2a/helpers/agent_card.py#L33-L42](https://github.com/a2aproject/a2a-python/blob/v1.2.2/src/a2a/helpers/agent_card.py#L33-L42)).

Otros SDK, según las notas: a2a-go tiene `a2asrv.NewTenantRESTHandler` junto a `NewRESTHandler` (`notes/go.md` hechos de SDK, viñeta de enlaces); a2a-js `ServerCallContext.tenant` con `setTenant` fijado por el transporte ([src/server/context.ts#L105-L121](https://github.com/a2aproject/a2a-js/blob/v1.3.0/src/server/context.ts#L105-L121)). El manejo de arrendatarios en Java, .NET y Rust no se examinó.
