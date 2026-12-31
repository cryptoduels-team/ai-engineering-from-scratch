# Brief de hechos de A2A 101: protocolo Agent2Agent (A2A), especificación v1.0.1

Brief de referencia para el manual técnico «A2A 101». Construido el 2026-10-06 a partir de un clon local de `github.com/a2aproject/A2A`, fijado en la etiqueta de git `v1.0.1` (commit `3303592588e388e62e0f69f701af531d2f4e3991`). Cada hecho de abajo se leyó de los archivos de esa etiqueta, salvo los marcados `main`, que se leyeron del commit 679ab3a. Donde la especificación calla, el brief dice `SPEC SILENT`. Donde dos fuentes discrepan, el brief lo indica y da ambas citas. Los cambios que existen solo en `main` después de la etiqueta se recogen en la sección 14; donde un defecto de v1.0.1 ya estaba corregido en `main`, el registro de discrepancias (12.2) lo dice explícitamente y la corrección nunca se presenta como parte de v1.0.1.

## 0. Cómo leer este brief

Clave de citas. Cada viñeta y cada fila de tabla termina con una o más citas entre corchetes. Los números de línea son números de línea con base 1 del archivo tal como existe en la etiqueta (o en `main` donde la clave dice `main`).

```text
[spec §N, La-Lb]       docs/specification.md en v1.0.1 (3610 líneas). §N es el encabezado numerado que engloba la línea La.
                       "§0" significa que la línea queda por encima del primer encabezado numerado (el banner al principio del archivo).
[proto La-Lb]          specification/a2a.proto en v1.0.1 (811 líneas). Normativo para objetos de datos y mensajes.
[doc FILE, La-Lb]      otros archivos en v1.0.1 (guías no normativas): topics/*.md, whats-new-v1.md, announcing-1.0.md, roadmap.md, json-README.md.
[adr-001, La-Lb]       adrs/adr-001-protojson-serialization.md en v1.0.1.
[changelog, La-Lb]     CHANGELOG.md en v1.0.1.
[macros, La-Lb]        .mkdocs/macros.py en v1.0.1 (las macros del build de documentación que expanden {{ proto_to_table(...) }} en la spec).
[main spec §N, La-Lb]  docs/specification.md en main (commit 679ab3a, 2026-10-05). Solo se usa en la sección 14 y en las notas de discrepancia.
[main proto La-Lb]     specification/a2a.proto en main (commit 679ab3a).
[git commit 3303592]   metadatos del propio commit de la etiqueta (autor, fecha, mensaje). Sin números de línea.
```

Ranking de fiabilidad que se usa cuando las fuentes discrepan: (1) `a2a.proto` para objetos de datos, nombres de campos, presencia de campos y las anotaciones URL de `google.api.http`; (2) la prosa de `specification.md` para comportamiento; (3) las guías topic bajo `docs/topics/`; (4) `whats-new-v1.md` y los tutoriales. La sección 12.2 lista cada desacuerdo encontrado. El texto entrecomillado es literal de las líneas citadas (se normalizan espacios en blanco y énfasis markdown). El texto marcado «Derived» es una inferencia a partir de las líneas citadas y la spec no lo afirma con esas palabras. El texto marcado «Constructed» es un ejemplo armado estrictamente a partir de nombres de campos del proto y no es un ejemplo de la spec.

### 0.1 Mapa de la especificación (encabezados numerados y la línea donde empieza cada uno)

| sección | título | empieza en la línea | cita |
|---|---|---|---|
| §1 | Introduction | L13 | [spec §1, L13] |
| §1.1 | Key Goals of A2A | L24 | [spec §1.1, L24] |
| §1.2 | Guiding Principles | L33 | [spec §1.2, L33] |
| §1.3 | Specification Structure | L43 | [spec §1.3, L43] |
| §1.4 | Normative Content | L105 | [spec §1.4, L105] |
| §2 | Terminology | L125 | [spec §2, L125] |
| §2.1 | Requirements Language | L127 | [spec §2.1, L127] |
| §2.2 | Core Concepts | L131 | [spec §2.2, L131] |
| §3 | A2A Protocol Operations | L147 | [spec §3, L147] |
| §3.1 | Core Operations | L151 | [spec §3.1, L151] |
| §3.1.1 | Send Message | L159 | [spec §3.1.1, L159] |
| §3.1.2 | Send Streaming Message | L182 | [spec §3.1.2, L182] |
| §3.1.3 | Get Task | L214 | [spec §3.1.3, L214] |
| §3.1.4 | List Tasks | L232 | [spec §3.1.4, L232] |
| §3.1.5 | Cancel Task | L264 | [spec §3.1.5, L264] |
| §3.1.6 | Subscribe to Task | L285 | [spec §3.1.6, L285] |
| §3.1.7 | Create Push Notification Config | L313 | [spec §3.1.7, L313] |
| §3.1.8 | Get Push Notification Config | L339 | [spec §3.1.8, L339] |
| §3.1.9 | List Push Notification Configs | L362 | [spec §3.1.9, L362] |
| §3.1.10 | Delete Push Notification Config | L383 | [spec §3.1.10, L383] |
| §3.1.11 | Get Extended Agent Card | L404 | [spec §3.1.11, L404] |
| §3.2 | Operation Parameter Objects | L430 | [spec §3.2, L430] |
| §3.2.1 | SendMessageRequest | L434 | [spec §3.2.1, L434] |
| §3.2.2 | SendMessageConfiguration | L438 | [spec §3.2.2, L438] |
| §3.2.3 | Stream Response | L456 | [spec §3.2.3, L456] |
| §3.2.4 | History Length Semantics | L465 | [spec §3.2.4, L465] |
| §3.2.5 | Metadata | L473 | [spec §3.2.5, L473] |
| §3.2.6 | Service Parameters | L477 | [spec §3.2.6, L477] |
| §3.3 | Operation Semantics | L490 | [spec §3.3, L490] |
| §3.3.1 | Idempotency | L492 | [spec §3.3.1, L492] |
| §3.3.2 | Error Handling | L498 | [spec §3.3.2, L498] |
| §3.3.3 | Asynchronous Processing | L565 | [spec §3.3.3, L565] |
| §3.3.4 | Capability Validation | L569 | [spec §3.3.4, L569] |
| §3.4 | Multi-Turn Interactions | L580 | [spec §3.4, L580] |
| §3.4.1 | Context Identifier Semantics | L584 | [spec §3.4.1, L584] |
| §3.4.2 | Task Identifier Semantics | L604 | [spec §3.4.2, L604] |
| §3.4.3 | Multi-Turn Conversation Patterns | L617 | [spec §3.4.3, L617] |
| §3.5 | Task Update Delivery Mechanisms | L646 | [spec §3.5, L646] |
| §3.5.1 | Overview of Update Mechanisms | L650 | [spec §3.5.1, L650] |
| §3.5.2 | Streaming Event Delivery | L679 | [spec §3.5.2, L679] |
| §3.5.3 | Push Notification Delivery | L702 | [spec §3.5.3, L702] |
| §3.6 | Versioning | L706 | [spec §3.6, L706] |
| §3.6.1 | Client Responsibilities | L710 | [spec §3.6.1, L710] |
| §3.6.2 | Server Responsibilities | L735 | [spec §3.6.2, L735] |
| §3.6.3 | Tooling support | L743 | [spec §3.6.3, L743] |
| §3.7 | Messages and Artifacts | L747 | [spec §3.7, L747] |
| §4 | Protocol Data Model | L766 | [spec §4, L766] |
| §4.1 | Core Objects | L770 | [spec §4.1, L770] |
| §4.1.1 | Task | L774 | [spec §4.1.1, L774] |
| §4.1.2 | TaskStatus | L780 | [spec §4.1.2, L780] |
| §4.1.3 | TaskState | L786 | [spec §4.1.3, L786] |
| §4.1.4 | Message | L792 | [spec §4.1.4, L792] |
| §4.1.5 | Role | L798 | [spec §4.1.5, L798] |
| §4.1.6 | Part | L804 | [spec §4.1.6, L804] |
| §4.1.7 | Artifact | L810 | [spec §4.1.7, L810] |
| §4.2 | Streaming Events | L814 | [spec §4.2, L814] |
| §4.2.1 | TaskStatusUpdateEvent | L818 | [spec §4.2.1, L818] |
| §4.2.2 | TaskArtifactUpdateEvent | L824 | [spec §4.2.2, L824] |
| §4.3 | Push Notification Objects | L828 | [spec §4.3, L828] |
| §4.3.1 | PushNotificationConfig | L832 | [spec §4.3.1, L832] |
| §4.3.2 | AuthenticationInfo | L838 | [spec §4.3.2, L838] |
| §4.3.3 | Push Notification Payload | L842 | [spec §4.3.3, L842] |
| §4.4 | Agent Discovery Objects | L891 | [spec §4.4, L891] |
| §4.4.1 | AgentCard | L895 | [spec §4.4.1, L895] |
| §4.4.2 | AgentProvider | L901 | [spec §4.4.2, L901] |
| §4.4.3 | AgentCapabilities | L907 | [spec §4.4.3, L907] |
| §4.4.4 | AgentExtension | L913 | [spec §4.4.4, L913] |
| §4.4.5 | AgentSkill | L919 | [spec §4.4.5, L919] |
| §4.4.6 | AgentInterface | L925 | [spec §4.4.6, L925] |
| §4.4.7 | AgentCardSignature | L931 | [spec §4.4.7, L931] |
| §4.5 | Security Objects | L935 | [spec §4.5, L935] |
| §4.5.1 | SecurityScheme | L940 | [spec §4.5.1, L940] |
| §4.5.2 | APIKeySecurityScheme | L946 | [spec §4.5.2, L946] |
| §4.5.3 | HTTPAuthSecurityScheme | L952 | [spec §4.5.3, L952] |
| §4.5.4 | OAuth2SecurityScheme | L958 | [spec §4.5.4, L958] |
| §4.5.5 | OpenIdConnectSecurityScheme | L964 | [spec §4.5.5, L964] |
| §4.5.6 | MutualTlsSecurityScheme | L970 | [spec §4.5.6, L970] |
| §4.5.7 | OAuthFlows | L976 | [spec §4.5.7, L976] |
| §4.5.8 | AuthorizationCodeOAuthFlow | L982 | [spec §4.5.8, L982] |
| §4.5.9 | ClientCredentialsOAuthFlow | L988 | [spec §4.5.9, L988] |
| §4.5.10 | DeviceCodeOAuthFlow | L994 | [spec §4.5.10, L994] |
| §4.6 | Extensions | L998 | [spec §4.6, L998] |
| §4.6.1 | Extension Declaration | L1002 | [spec §4.6.1, L1002] |
| §4.6.2 | Extensions Points | L1077 | [spec §4.6.2, L1077] |
| §4.6.3 | Extension Versioning and Compatibility | L1137 | [spec §4.6.3, L1137] |
| §5 | Protocol Binding Requirements and Interoperability | L1143 | [spec §5, L1143] |
| §5.1 | Functional Equivalence Requirements | L1145 | [spec §5.1, L1145] |
| §5.2 | Protocol Selection and Negotiation | L1154 | [spec §5.2, L1154] |
| §5.3 | Method Mapping Reference | L1160 | [spec §5.3, L1160] |
| §5.4 | Error Code Mappings | L1176 | [spec §5.4, L1176] |
| §5.5 | JSON Field Naming Convention | L1202 | [spec §5.5, L1202] |
| §5.6 | Data Type Conventions | L1224 | [spec §5.6, L1224] |
| §5.6.1 | Timestamps | L1228 | [spec §5.6.1, L1228] |
| §5.7 | Field Presence and Optionality | L1257 | [spec §5.7, L1257] |
| §5.8 | Custom Binding Identification | L1277 | [spec §5.8, L1277] |
| §6 | Common Workflows & Examples | L1304 | [spec §6, L1304] |
| §6.1 | Basic Task Execution | L1308 | [spec §6.1, L1308] |
| §6.2 | Streaming Task Execution | L1349 | [spec §6.2, L1349] |
| §6.3 | Multi-Turn Interaction | L1383 | [spec §6.3, L1383] |
| §6.4 | Version Negotiation Error | L1442 | [spec §6.4, L1442] |
| §6.5 | Task Listing and Management | L1479 | [spec §6.5, L1479] |
| §6.6 | Push Notification Setup and Usage | L1620 | [spec §6.6, L1620] |
| §6.7 | File Exchange (Upload and Download) | L1692 | [spec §6.7, L1692] |
| §6.8 | Structured Data Exchange | L1753 | [spec §6.8, L1753] |
| §6.9 | Fetching Authenticated Extended Agent Card | L1819 | [spec §6.9, L1819] |
| §7 | Authentication and Authorization | L1871 | [spec §7, L1871] |
| §7.1 | Protocol Security | L1877 | [spec §7.1, L1877] |
| §7.2 | Server Identity Verification | L1881 | [spec §7.2, L1881] |
| §7.3 | Client Authentication Process | L1885 | [spec §7.3, L1885] |
| §7.4 | Server Authentication Responsibilities | L1891 | [spec §7.4, L1891] |
| §7.5 | Server Authorization Responsibilities | L1899 | [spec §7.5, L1899] |
| §7.6 | In-Task Authorization | L1908 | [spec §7.6, L1908] |
| §7.6.1 | In-Task Authorization Agent Responsibilities | L1921 | [spec §7.6.1, L1921] |
| §7.6.2 | In-Task Authorization Client Responsibilities | L1935 | [spec §7.6.2, L1935] |
| §7.6.3 | In-Task Authorization Security Considerations | L1953 | [spec §7.6.3, L1953] |
| §8 | Agent Discovery: The Agent Card | L1964 | [spec §8, L1964] |
| §8.1 | Purpose | L1968 | [spec §8.1, L1968] |
| §8.2 | Discovery Mechanisms | L1974 | [spec §8.2, L1974] |
| §8.3 | Protocol Declaration Requirements | L1982 | [spec §8.3, L1982] |
| §8.3.1 | Supported Interfaces Declaration | L1986 | [spec §8.3.1, L1986] |
| §8.3.2 | Client Protocol Selection | L1993 | [spec §8.3.2, L1993] |
| §8.4 | Agent Card Signing | L2002 | [spec §8.4, L2002] |
| §8.4.1 | Canonicalization Requirements | L2006 | [spec §8.4.1, L2006] |
| §8.4.2 | Signature Format | L2058 | [spec §8.4.2, L2058] |
| §8.4.3 | Signature Verification | L2117 | [spec §8.4.3, L2117] |
| §8.5 | Sample Agent Card | L2136 | [spec §8.5, L2136] |
| §8.6 | Caching | L2213 | [spec §8.6, L2213] |
| §8.6.1 | Server Requirements | L2217 | [spec §8.6.1, L2217] |
| §8.6.2 | Client Requirements | L2223 | [spec §8.6.2, L2223] |
| §9 | JSON-RPC Protocol Binding | L2229 | [spec §9, L2229] |
| §9.1 | Protocol Requirements | L2233 | [spec §9.1, L2233] |
| §9.2 | Service Parameter Transmission | L2240 | [spec §9.2, L2240] |
| §9.3 | Base Request Structure | L2268 | [spec §9.3, L2268] |
| §9.4 | Core Methods | L2281 | [spec §9.4, L2281] |
| §9.4.1 | `SendMessage` | L2283 | [spec §9.4.1, L2283] |
| §9.4.2 | `SendStreamingMessage` | L2316 | [spec §9.4.2, L2316] |
| §9.4.3 | `GetTask` | L2332 | [spec §9.4.3, L2332] |
| §9.4.4 | `ListTasks` | L2350 | [spec §9.4.4, L2350] |
| §9.4.5 | `CancelTask` | L2370 | [spec §9.4.5, L2370] |
| §9.4.6 | `SubscribeToTask` | L2387 | [spec §9.4.6, L2387] |
| §9.4.7 | Push Notification Configuration Methods | L2410 | [spec §9.4.7, L2410] |
| §9.4.8 | `GetExtendedAgentCard` | L2417 | [spec §9.4.8, L2417] |
| §9.5 | Error Handling | L2431 | [spec §9.5, L2431] |
| §10 | gRPC Protocol Binding | L2505 | [spec §10, L2505] |
| §10.1 | Protocol Requirements | L2509 | [spec §10.1, L2509] |
| §10.2 | Service Parameter Transmission | L2516 | [spec §10.2, L2516] |
| §10.3 | Service Definition | L2547 | [spec §10.3, L2547] |
| §10.4 | Core Methods | L2551 | [spec §10.4, L2551] |
| §10.4.1 | SendMessage | L2553 | [spec §10.4.1, L2553] |
| §10.4.2 | SendStreamingMessage | L2565 | [spec §10.4.2, L2565] |
| §10.4.3 | GetTask | L2575 | [spec §10.4.3, L2575] |
| §10.4.4 | ListTasks | L2585 | [spec §10.4.4, L2585] |
| §10.4.5 | CancelTask | L2597 | [spec §10.4.5, L2597] |
| §10.4.6 | SubscribeToTask | L2607 | [spec §10.4.6, L2607] |
| §10.4.7 | CreateTaskPushNotificationConfig | L2617 | [spec §10.4.7, L2617] |
| §10.4.8 | GetTaskPushNotificationConfig | L2627 | [spec §10.4.8, L2627] |
| §10.4.9 | ListTaskPushNotificationConfigs | L2637 | [spec §10.4.9, L2637] |
| §10.4.10 | DeleteTaskPushNotificationConfig | L2649 | [spec §10.4.10, L2649] |
| §10.4.11 | GetExtendedAgentCard | L2659 | [spec §10.4.11, L2659] |
| §10.5 | gRPC-Specific Data Types | L2669 | [spec §10.5, L2669] |
| §10.5.1 | TaskPushNotificationConfig | L2671 | [spec §10.5.1, L2671] |
| §10.6 | Error Handling | L2677 | [spec §10.6, L2677] |
| §10.7 | Streaming | L2737 | [spec §10.7, L2737] |
| §11 | HTTP+JSON/REST Protocol Binding | L2743 | [spec §11, L2743] |
| §11.1 | Protocol Requirements | L2747 | [spec §11.1, L2747] |
| §11.2 | Service Parameter Transmission | L2755 | [spec §11.2, L2755] |
| §11.3 | URL Patterns and HTTP Methods | L2783 | [spec §11.3, L2783] |
| §11.3.1 | Message Operations | L2785 | [spec §11.3.1, L2785] |
| §11.3.2 | Task Operations | L2790 | [spec §11.3.2, L2790] |
| §11.3.3 | Push Notification Configuration | L2797 | [spec §11.3.3, L2797] |
| §11.3.4 | Agent Card | L2804 | [spec §11.3.4, L2804] |
| §11.4 | Request/Response Format | L2808 | [spec §11.4, L2808] |
| §11.5 | Query Parameter Naming for Request Parameters | L2851 | [spec §11.5, L2851] |
| §11.6 | Error Handling | L2896 | [spec §11.6, L2896] |
| §11.7 | Streaming | L2946 | [spec §11.7, L2946] |
| §12 | Custom Binding Guidelines | L2975 | [spec §12, L2975] |
| §12.1 | Binding Requirements | L2979 | [spec §12.1, L2979] |
| §12.2 | Data Type Mappings | L2988 | [spec §12.2, L2988] |
| §12.3 | Service Parameter Transmission | L2997 | [spec §12.3, L2997] |
| §12.4 | Error Mapping | L3011 | [spec §12.4, L3011] |
| §12.5 | Streaming Support | L3020 | [spec §12.5, L3020] |
| §12.6 | Authentication and Authorization | L3031 | [spec §12.6, L3031] |
| §12.7 | Agent Card Declaration | L3040 | [spec §12.7, L3040] |
| §12.8 | Interoperability Testing | L3060 | [spec §12.8, L3060] |
| §13 | Security Considerations | L3069 | [spec §13, L3069] |
| §13.1 | Data Access and Authorization Scoping | L3073 | [spec §13.1, L3073] |
| §13.2 | Push Notification Security | L3103 | [spec §13.2, L3103] |
| §13.3 | Extended Agent Card Access Control | L3136 | [spec §13.3, L3136] |
| §13.4 | General Security Best Practices | L3169 | [spec §13.4, L3169] |
| §14 | IANA Considerations | L3220 | [spec §14, L3220] |
| §14.1 | Media Type Registration | L3224 | [spec §14.1, L3224] |
| §14.1.1 | application/a2a+json | L3226 | [spec §14.1.1, L3226] |
| §14.2 | HTTP Header Field Registrations | L3280 | [spec §14.2, L3280] |
| §14.2.1 | A2A-Version Header | L3284 | [spec §14.2.1, L3284] |
| §14.2.2 | A2A-Extensions Header | L3305 | [spec §14.2.2, L3305] |
| §14.3 | Well-Known URI Registration | L3326 | [spec §14.3, L3326] |
| §A | Migration & Legacy Compatibility | L3355 | [spec §A, L3355] |
| §A.1 | Legacy Documentation Anchors | L3374 | [spec §A.1, L3374] |
| §A.2 | Migration Guidance | L3419 | [spec §A.2, L3419] |
| §A.2.1 | Breaking Change: Kind Discriminator Removed | L3432 | [spec §A.2.1, L3432] |
| §A.2.2 | Breaking Change: Extended Agent Card Field Relocated | L3529 | [spec §A.2.2, L3529] |
| §A.3 | Future Automation | L3594 | [spec §A.3, L3594] |
| §B | Relationship to MCP (Model Context Protocol) | L3598 | [spec §B, L3598] |

### 0.2 Números que conviene memorizar (todos contados en los archivos fijados)

- `TaskState` tiene 9 valores (incluido `TASK_STATE_UNSPECIFIED`): 2 activos, 4 terminales, 2 interrumpidos. [proto L187-L208]
- `A2AService` tiene 11 RPC: 6 operaciones de mensaje y tarea, 4 operaciones de configuración push, 1 operación de tarjeta extendida. [proto L19-L139]
- Hay 3 bindings estándar (`JSONRPC`, `GRPC`, `HTTP+JSON`), 2 parámetros de servicio estándar (`A2A-Version`, `A2A-Extensions`) y 9 errores específicos de A2A (JSON-RPC `-32001` a `-32009`). [proto L340-L343] [spec §3.2.6, L483-L486] [spec §5.4, L1182-L1190]
- Un `StreamResponse` tiene 4 tipos de carga (`task`, `message`, `statusUpdate`, `artifactUpdate`); un `Part` tiene 4 tipos de contenido (`text`, `raw`, `url`, `data`); un `SecurityScheme` tiene 5 variantes; `OAuthFlows` tiene 5 flujos, 2 de ellos obsoletos. [proto L789-L802] [proto L224-L234] [proto L503-L516] [proto L567-L580]
- `ListTasks` devuelve por defecto 50 resultados por página, con un mínimo de 1 y un máximo de 100. [proto L683-L687]
- En la etiqueta, la spec en prosa tiene 3610 líneas y el proto tiene 811 líneas. [spec §0, L1] [proto L1]

## 1. Fijación y conformidad

### 1.1 Qué versión describe este brief

- La fuente fijada es la etiqueta de git `v1.0.1`, una etiqueta ligera (resuelve directamente a un commit) que apunta al commit `3303592588e388e62e0f69f701af531d2f4e3991`, asunto "chore(main): release 1.0.1 (#1749)", autor "Agent2Agent (A2A) Bot", fecha de commit 2026-05-28 06:34:16 -0500. [git commit 3303592]
- Los metadatos de fecha de lanzamiento son incoherentes dentro de la etiqueta: el encabezado del CHANGELOG para 1.0.1 dice (2026-05-26), el cuerpo del mensaje del commit de la etiqueta dice (2026-04-23), y el commit en sí está fechado el 2026-05-28. El mensaje del commit de la etiqueta es una plantilla de bot de lanzamientos (empieza con `Add release notes for A2A - Python SDK v1.0.1`, lista solo las dos primeras correcciones de abajo y lleva la fecha 2026-04-23), así que es la más débil de las tres. Usa la fórmula `v1.0.1, tagged 2026-05-28` y no afirmes una única fecha de lanzamiento autoritativa. [changelog, L3] [git commit 3303592]
- El lanzamiento anterior, 1.0.0, está fechado el 2026-03-12 en el CHANGELOG y es el primer lanzamiento de la línea `1.x`. [changelog, L12]
- El CHANGELOG lista exactamente tres correcciones para 1.0.1: "prefer application/a2a+json in HTTP binding" (#1753), "recent transcoding-related error changes" (#1627) y "TaskStatus values in the specification" (#1801). [changelog, L6-L10]
- La spec en prosa todavía lleva un banner que nombra `1.0.0` como "Latest Released Version", así que el banner no se actualizó cuando el archivo se etiquetó 1.0.1. [spec §0, L3]
- El archivo de la spec no declara un número de versión para el texto del protocolo. Los identificadores de versión que define son el valor de la cabecera `A2A-Version`, que "MUST be in the format `Major.Minor`", y el campo `protocolVersion` por interfaz cuyos ejemplos en el proto son "0.3" y "1.0". [spec §14.2.1, L3297] [proto L351-L354]
- Las versiones del protocolo se identifican solo por `Major.Minor`. La spec dice "Patch version numbers SHOULD NOT be used in requests, responses and Agent Cards, and MUST not be considered when clients and servers negotiate protocol versions." Así que v1.0.0 y v1.0.1 son ambos versión de protocolo `1.0`. [spec §3.6, L708]
- El proto declara `syntax = "proto3";` y `package lf.a2a.v1;` y lleva el comentario "Older protoc compilers don't understand edition yet." El prefijo `lf` se añadió en 1.0.0. [proto L1-L3] [changelog, L20]
- El proto define un servicio gRPC, `A2AService`, en el paquete `lf.a2a.v1`. Derivado: por la nomenclatura gRPC habitual, los nombres completos de método son `/lf.a2a.v1.A2AService/SendMessage` y así. La spec solo dice "Implement the `A2AService` gRPC service". [proto L3] [proto L19] [spec §10.1, L2514]
- Opciones de lenguaje en el proto: `csharp_namespace "Lf.A2a.V1"`, `go_package "google.golang.org/lf/a2a/v1"`, `java_package "com.google.lf.a2a.v1"`, `java_outer_classname "A2A"`. [proto L12-L16]
- El proto importa `google/api/annotations.proto`, `google/api/client.proto`, `google/api/field_behavior.proto`, `google/protobuf/empty.proto`, `google/protobuf/struct.proto` y `google/protobuf/timestamp.proto`. Quien lo implemente necesita los protos de anotaciones de la API de Google para compilarlo. [proto L5-L10]
- El lanzamiento se anuncia como "the first stable, production-ready version of the open standard", gobernado por un comité directivo técnico con representantes de AWS, Cisco, Google, IBM Research, Microsoft, Salesforce, SAP y ServiceNow. [doc announcing-1.0.md, L3] [doc announcing-1.0.md, L51]
- El anuncio dice que una Agent Card "now allows agents to advertise support for both existing v0.3 protocol behavior and v1.0 simultaneously", que es la ruta de migración para los clientes. [doc announcing-1.0.md, L36]

### 1.2 Qué archivo es normativo

- La spec en prosa convierte al proto en la fuente normativa: "the file `spec/a2a.proto` is the single authoritative normative definition of all protocol data objects and request/response messages." [spec §1.4, L107]
- La ruta de esa frase es incorrecta. La ruta del repositorio es `specification/a2a.proto`, que es la que usan §5.7 y §10.1. [spec §1.4, L107] [spec §5.7, L1259] [spec §10.1, L2512]
- El artefacto JSON Schema no es normativo: es "produced at build time and not committed" y MAY publicarse "for convenience to tooling and the website". Lo genera `scripts/proto_to_json_schema.sh` usando `protoc-gen-jsonschema` y se describe como "non-normative build artifact". Por tanto, en la etiqueta no hay ningún JSON Schema commiteado con el que validar. [spec §1.4, L107] [doc json-README.md, L3-L9]
- Los artefactos derivados no se editan a mano: "SDK language bindings, schemas, and any other derived forms MUST be regenerated from the proto (directly or via code generation) rather than edited manually." [spec §1.4, L107]
- Política de renombrado y obsolescencia: cuando se renombra un mensaje o campo del proto, "the new name is added while existing published names remain available, but marked deprecated, until the next major release". Un nombre obsoleto "SHOULD NOT be removed earlier than the next major version after introduction of its replacement." [spec §1.4, L111] [spec §1.4, L115]
- La spec expone su propia justificación para centrarse en el proto: "Centering the proto file as the normative source ensures protocol neutrality, reduces specification drift, and provides a deterministic evolution path for the ecosystem." [spec §1.4, L123]
- La spec en prosa contiene requisitos que el proto no puede expresar ("In addition to the protocol requirements defined in this document"). Así que una implementación conforme debe satisfacer ambos archivos, y el proto solo prevalece para "protocol data objects and request/response messages". [spec §1.4, L107]
- SPEC SILENT: no hay ninguna regla de precedencia declarada para comportamiento (frente a objetos de datos) cuando el proto y la prosa discrepan. El único caso concreto en v1.0.1 es el verbo HTTP de `SubscribeToTask` (proto `get`, prosa `POST`), listado en la sección 12.2. [spec §1.4, L107-L119] [proto L76-L82]
- La decisión ProtoJSON se registra en el ADR-001 (estado Accepted, 2025-11-18, responsables de la decisión: Technical Steering Committee). Hace de ProtoJSON "the normative approach to serializing JSON based on the proto definition referenced by the specification". [adr-001, L3-L7] [adr-001, L34]
- El ADR registra sus costes: los valores de enum pasan a SCREAMING_SNAKE_CASE, los valores desconocidos no pueden ir y volver por JSON, y "Certain field names need to have less than optimal names to avoid conflicts with proto keywords. e.g. message." [adr-001, L52-L58]

### 1.3 Las capas que establece la propia spec

- La spec "is organized into three distinct layers": capa 1 modelo de datos canónico, capa 2 operaciones abstractas, capa 3 bindings de protocolo. [spec §1.3, L45]
- Capa 1: "Canonical Data Model defines the core data structures and message formats that all A2A implementations must understand. These are protocol agnostic definitions expressed as Protocol Buffer messages." En el documento esa capa es §4 "Protocol Data Model" (más las convenciones JSON de §5.5 a §5.7). [spec §1.3, L92] [spec §4, L766]
- Capa 2: "Abstract Operations describes the fundamental capabilities and behaviors that A2A agents must support, independent of how they are exposed over specific protocols." En el documento esa capa es §3 "A2A Protocol Operations". [spec §1.3, L94] [spec §3, L147]
- Capa 3: "Protocol Bindings provides concrete mappings of the abstract operations and data structures to specific protocol bindings (JSON-RPC, gRPC, HTTP/REST), including method names, endpoint patterns, and protocol-specific behaviors." En el documento los tres bindings estándar son §9 JSON-RPC, §10 gRPC y §11 HTTP+JSON/REST, regidos por las reglas comunes de §5 y ampliados por §12 "Custom Binding Guidelines". [spec §1.3, L96] [spec §9, L2229] [spec §10, L2505] [spec §11, L2743] [spec §12, L2975]
- El propósito declarado de las capas: "Core semantics remain consistent across all protocol bindings", "New protocol bindings can be added without changing the fundamental data model" e "Interoperability is maintained through shared understanding of the canonical data model". [spec §1.3, L100-L103]
- El diagrama de la capa 2 lista las operaciones Send Message, Send Streaming Message, Get Task, List Tasks, Cancel Task y "Get Agent Card". §3.1 no define ninguna operación "Get Agent Card" (solo "Get Extended Agent Card", §3.1.11) y el servicio del proto no tiene RPC de tarjeta pública, así que el diagrama es laxo. La tarjeta pública se obtiene con un HTTP GET simple (sección 8). [spec §1.3, L54-L57] [spec §3.1.11, L404-L406] [proto L19-L140]
- El diagrama también omite Subscribe to Task y las cuatro operaciones de configuración push, que §3.1 sí define. [spec §1.3, L54-L57] [spec §3.1.6, L285-L289] [spec §3.1.7, L313-L318]

- Todos los bindings llevan el mismo modelo: "All protocol bindings **MUST** provide functionally equivalent representations of these data structures." [spec §4, L768]
- Un agente que ofrece varios bindings debe mantenerlos equivalentes: "Identical Functionality", "Consistent Behavior", "Same Error Handling" y "Equivalent Authentication" son cada uno un MUST para "all supported protocols". [spec §5.1, L1147-L1152]
- §3.1 dice que las operaciones centrales son "fundamental capabilities that all A2A implementations must support", pero el streaming, las push notifications y la tarjeta extendida son capacidades opcionales que un agente puede rechazar con un error definido (sección 3.3.4). Lee §3.1 como que todas las operaciones existen en el protocolo y toma los indicadores de capacidad como la forma de rechazarlas. [spec §3, L149] [spec §3.3.4, L571-L578]

### 1.4 Cómo usa la spec MUST y SHOULD

- El lenguaje normativo se define una sola vez, en una frase: las palabras clave “MUST”, “MUST NOT”, “REQUIRED”, “SHALL”, “SHALL NOT”, “SHOULD”, “SHOULD NOT”, “RECOMMENDED”, “MAY” y “OPTIONAL” "in this document are to be interpreted as described in" RFC 2119. [spec §2.1, L129]
- La prosa usa las palabras clave tanto en negrita (`**MUST**`) como en mayúsculas sin formato (inferencia: no se pretende diferencia semántica). La redacción en minúsculas en la prosa, por ejemplo "Clients should check for an empty string", no está escrita como palabra clave de requisito, así que léela como orientación (solo convención; la spec no lo dice). [spec §3.1.4, L246]
- Los campos obligatorios son normativos mediante una anotación, no mediante la palabra REQUIRED en un comentario: "Fields marked with `[(google.api.field_behavior) = REQUIRED]` indicate that the field **MUST** be present and set in valid messages. Implementations **SHOULD** validate these requirements and reject messages with missing required fields. Arrays marked as required **MUST** contain at least one element." [spec §5.7, L1263]
- Dentro de los comentarios de `a2a.proto` aparecen tanto palabras clave en mayúsculas como `must` en minúscula. Ejemplos en mayúsculas: "Agents SHOULD use this to tailor their output.", "The server MUST NOT" y "clients MUST include this value in the `tenant` field of all request messages sent to this interface." [proto L145] [proto L152-L153] [proto L346-L347]
- Ejemplos en minúscula del proto: "It must be unique within a task.", "Must contain at least one part.", "Must be a valid absolute HTTPS URL in production." y "For server messages, `context_id` must be provided". [proto L281] [proto L287] [proto L337] [proto L255-L256]
- SPEC SILENT: si un `must` en minúscula en los comentarios del proto obliga como el MUST de RFC 2119. §2.1 acota la definición de la palabra clave a la frase "in this document" (el archivo de prosa). Trata igualmente las afirmaciones con `must` en minúscula del proto como requisitos, porque §1.4 hace del proto "the single authoritative normative definition of all protocol data objects and request/response messages". [spec §2.1, L129] [spec §1.4, L107]
- Algunas frases con MUST se generan al construir la documentación y no aparecen en la fuente de `specification.md`. La macro `proto_to_table` añade una nota que dice que el mensaje "MUST contain exactly one of the following" miembros bajo cualquier mensaje que tenga un `oneof` con más de un miembro. En el sitio construido afecta a `Part`, `SecurityScheme`, `OAuthFlows`, `SendMessageResponse` y `StreamResponse`. [macros, L112-L120]
- La misma macro pinta la columna "Required" como `Yes` cuando el campo tiene `field_behavior = REQUIRED`, `Optional (OneOf)` para los miembros de `oneof` y `No` en otro caso, y deriva el nombre JSON convirtiendo snake_case a camelCase. [macros, L303-L319]
- Las guías no normativas también usan las palabras clave (por ejemplo en `extensions.md` y `streaming-and-async.md`), pero están bajo `docs/topics/` y no son la spec. Las citas de abajo las marcan con el prefijo `doc`. [doc topics/streaming-and-async.md, L83-L90]

### 1.5 Conformidad

- SPEC SILENT: la especificación no define clases de conformidad, perfiles ni requisito de suite de pruebas. Las afirmaciones más cercanas son la regla de validación de campos de §5.7 y las reglas de equivalencia de §5.1. [spec §5.7, L1263] [spec §5.1, L1145-L1152]
- Las capacidades opcionales se declaran en la Agent Card y condicionan las operaciones: un indicador ausente o falso obliga al agente a devolver un error concreto (streaming, push notifications, tarjeta extendida, extensiones obligatorias). [spec §3.3.4, L569-L578]
- Las extensiones y los bindings personalizados son opcionales para la conformidad: "Extension support is not required for protocol conformance" y "Custom protocol binding support is not required for protocol conformance". [doc topics/extension-and-binding-governance.md, L152] [doc topics/extension-and-binding-governance.md, L161]
- Existe un kit de compatibilidad de protocolo fuera de la spec: el roadmap nombra "A2A Inspector" y el "A2A Protocol Technology Compatibility Kit" (TCK) como herramientas de validación. La spec no los menciona. [doc roadmap.md, L22]
- Rigor a nivel de cable: los campos JSON desconocidos se toleran ("Implementations **SHOULD** ignore unrecognized fields in messages"), mientras que los campos `REQUIRED` deben estar presentes. [spec §5.7, L1275] [spec §5.7, L1263]

### 1.6 Terminología (sección 2.2, literal)

- "A2A Client: An application or agent that initiates requests to an A2A Server on behalf of a user or another system." [spec §2.2, L135]
- "A2A Server (Remote Agent): An agent or agentic system that exposes an A2A-compliant endpoint, processing tasks and providing responses." [spec §2.2, L136]
- "Agent Card: A JSON metadata document published by an A2A Server, describing its identity, capabilities, skills, service endpoint, and authentication requirements." [spec §2.2, L137]
- "Message: A communication turn between a client and a remote agent, having a `role` (“user” or “agent”) and containing one or more `Parts`." [spec §2.2, L138]
- Nota: §2.2 describe el `role` de un Message como "user" o "agent", pero los valores de cable en v1.0 son los identificadores de enum `ROLE_USER` y `ROLE_AGENT`. [spec §2.2, L138] [proto L244-L252]
- "Task: The fundamental unit of work managed by A2A, identified by a unique ID. Tasks are stateful and progress through a defined lifecycle." [spec §2.2, L139]
- "Part: The smallest unit of content within a Message or Artifact. Parts can contain text, file references, or structured data." [spec §2.2, L140]
- "Artifact: An output (e.g., a document, image, structured data) generated by the agent as a result of a task, composed of `Parts`." [spec §2.2, L141]
- "Streaming: Real-time, incremental updates for tasks (status changes, artifact chunks) delivered via protocol-specific streaming mechanisms." [spec §2.2, L142]
- "Push Notifications: Asynchronous task updates delivered via server-initiated HTTP POST requests to a client-provided webhook URL, for long-running or disconnected scenarios." [spec §2.2, L143]
- "Context: An optional identifier to logically group related tasks and messages." [spec §2.2, L144]
- "Extension: A mechanism for agents to provide additional functionality or data beyond the core A2A specification." [spec §2.2, L145]

### 1.7 Objetivos y principios rectores (secciones 1.1 y 1.2, literal)

- "Interoperability: Bridge the communication gap between disparate agentic systems." [spec §1.1, L26]
- "Collaboration: Enable agents to delegate tasks, exchange context, and work together on complex user requests." [spec §1.1, L27]
- "Discovery: Allow agents to dynamically find and understand the capabilities of other agents." [spec §1.1, L28]
- "Flexibility: Support various interaction modes including synchronous request/response, streaming for real-time updates, and asynchronous push notifications for long-running tasks." [spec §1.1, L29]
- "Security: Facilitate secure communication patterns suitable for enterprise environments, relying on standard web security practices." [spec §1.1, L30]
- "Asynchronicity: Natively support long-running tasks and interactions that may involve human-in-the-loop scenarios." [spec §1.1, L31]
- "Simple: Reuse existing, well-understood standards (HTTP, JSON-RPC 2.0, Server-Sent Events)." [spec §1.2, L35]
- "Enterprise Ready: Address authentication, authorization, security, privacy, tracing, and monitoring by aligning with established enterprise practices." [spec §1.2, L36]
- "Async First: Designed for (potentially very) long-running tasks and human-in-the-loop interactions." [spec §1.2, L37]
- "Modality Agnostic: Support exchange of diverse content types including text, audio/video (via file references), structured data/forms, and potentially embedded UI components (e.g., iframes referenced in parts)." [spec §1.2, L38]
- "Opaque Execution: Agents collaborate based on declared capabilities and exchanged information, without needing to share their internal thoughts, plans, or tool implementations." [spec §1.2, L39]
- La introducción enuncia la promesa central: A2A permite a los agentes intercambiar información de forma segura "without needing access to each other's internal state, memory, or tools." [spec §1, L22]


## 2. Modelo de datos

El modelo de datos es el archivo proto. Las tablas de abajo se generan mecánicamente a partir de `a2a.proto` en la etiqueta (nombre de campo, número de campo, tipo, anotación de presencia, comentario del proto, rango de líneas) y el nombre JSON es la conversión a lowerCamelCase que exige §5.5. La sección 2.0 enuncia primero las reglas de serialización; luego 2.1 a 2.7 dan todos los mensajes y enums, y 2.8 lista el mapeo de RPC a mensaje y los nombres que no existen en v1.0.1.

### 2.0 Reglas de serialización y presencia que se aplican a todo objeto

- Nombres JSON: "All JSON serializations of the A2A protocol data model MUST use camelCase naming for field names, not the snake_case convention used in Protocol Buffer definitions." [spec §5.5, L1204]
- Los ejemplos propios de la spec para la conversión son `protocol_version` a `protocolVersion`, `context_id` a `contextId`, `default_input_modes` a `defaultInputModes` y `push_notification_config` a `pushNotificationConfig`. El último está desactualizado: no existe ningún campo llamado `push_notification_config` en v1.0.1 (el campo es `task_push_notification_config`). [spec §5.5, L1208-L1211] [proto L149]
- Valores de enum: "Enum values MUST be represented according to the" especificación ProtoJSON, "which serializes enums as their string names as defined in the Protocol Buffer definition (typically SCREAMING_SNAKE_CASE)". Ejemplos dados: `TASK_STATE_INPUT_REQUIRED` pasa a la cadena JSON `"TASK_STATE_INPUT_REQUIRED"` y `ROLE_USER` pasa a `"ROLE_USER"`. [spec §5.5, L1215] [spec §5.5, L1219-L1220]
- Así que las grafías JSON exactas son los identificadores de enum del proto tal cual, incluidos los prefijos `TASK_STATE_` y `ROLE_` y los valores cero `_UNSPECIFIED` (ver las tablas de enum de abajo). Las grafías de v0.3 (`"completed"`, `"input-required"`, `"user"`, `"agent"`) son inválidas en v1.0. [proto L187-L208] [proto L244-L252] [doc whats-new-v1.md, L745-L754]
- El ADR-001 es el registro de la decisión detrás de esto: "Breaking change: This decision will result in breaking changes to existing JSON payloads, specifically relating to the casing of enum values (ProtoJSON uses SCREAMING_SNAKE_CASE for enums)". [adr-001, L52] [spec §5.5, L1222]
- Los objetos polimórficos ya no tienen un discriminador `kind`: "The member name acts as the discriminator, and the value structure depends on the specific type". El campo legado `kind` "is no longer part of the protocol and should not be emitted". Esto aplica a `Part` (miembro `text`, `raw`, `url` o `data`) y a los eventos de stream (miembro `task`, `message`, `statusUpdate` o `artifactUpdate`). [spec §A.2.1, L3462] [spec §A.2.1, L3515]
- Datos binarios: `Part.raw` es `bytes` y "In JSON serialization, this is encoded as a base64 string." [proto L228-L229]
- Datos de forma libre: los campos `google.protobuf.Struct` (todos los `metadata`, `params`, `header`) son objetos JSON. `Part.data` es `google.protobuf.Value`, "Arbitrary structured `data` as a JSON value (object, array, string, number, boolean, or null)". [proto L232-L233] [proto L235-L236]
- Las claves de metadata son cadenas y "values can be any valid value that can be represented in JSON"; las extensiones "can be used to strongly type metadata values". [spec §3.2.5, L475]
- Marcas de tiempo (`google.protobuf.Timestamp`) "MUST be represented as ISO 8601 formatted strings in UTC timezone". Patrón `YYYY-MM-DDTHH:mm:ss.sssZ`; "Millisecond precision SHOULD be used where available"; "Timestamps MUST NOT include timezone offsets other than 'Z' (all times are UTC)". [spec §5.6.1, L1230] [spec §5.6.1, L1236-L1237] [spec §5.6.1, L1255]
- Los ejemplos propios de la spec son más laxos que su patrón: `TaskStatus.timestamp` se documenta con el ejemplo "2023-10-27T10:00:00Z" (sin parte fraccionaria) y una muestra de streaming muestra microsegundos (`2025-04-17T17:47:09.680794Z`). Emite milisegundos, acepta cualquier longitud fraccionaria. [proto L216-L218] [spec §6.8, L1803]
- Presencia de campos: "Fields marked with `[(google.api.field_behavior) = REQUIRED]` indicate that the field MUST be present and set in valid messages." [spec §5.7, L1263]
- La palabra clave `optional` del proto existe para distinguir "explicitly set" de "omitted". La spec nombra dos usos: campos con valores no implícitos por defecto y la canonicalización de la Agent Card para firmas. [spec §5.7, L1267-L1271]
- Campos desconocidos: "Implementations **SHOULD** ignore unrecognized fields in messages, allowing for forward compatibility". El ADR-001 añade que ProtoJSON "doesn't support preserving unknown fields", así que los valores desconocidos no van y vuelven. [spec §5.7, L1275] [adr-001, L53]
- Formatos de identificador: los comentarios del proto dicen "(e.g. UUID)" para `Task.id`, `Task.context_id`, `Message.message_id`, `Artifact.artifact_id` y el `id` de la configuración push, pero el formato no se impone. Los IDs son cadenas simples, no nombres de recurso: v1.0 hizo que "All IDs are now simple literals" (sin nombres compuestos `tasks/{id}`). [proto L168] [proto L261] [proto L281] [proto L474] [doc whats-new-v1.md, L187]
- Riesgo derivado (la primera frase es comportamiento de ProtoJSON fuera de esta spec y esta no lo repite): un serializador ProtoJSON estándar omite los campos que tienen su valor por defecto. La spec exige sin embargo algunos campos con valor por defecto en el cable: "The `nextPageToken` field MUST always be present in the response" (cadena vacía al final de la lista) y los campos `REQUIRED` "MUST always be present, even if the field value matches the default" para la firma de la Agent Card. Configura el serializador para emitir siempre los campos `REQUIRED`. [spec §3.1.4, L246] [spec §8.4.1, L2015]
- Riesgo derivado: §5.7 dice que los arrays marcados `REQUIRED` "MUST contain at least one element". Leído al pie de la letra, esto vuelve inválido un `ListTasksResponse.tasks` vacío o una Agent Card con `skills: []`, y sin embargo el ejemplo de canonicalización de §8.4.1 conserva `"skills": []` como campo REQUIRED. La spec no reconcilia ambas cosas. [spec §5.7, L1263] [spec §8.4.1, L2050] [proto L704-L705]

### 2.1 Task, TaskState, TaskStatus

- Comentario del mensaje proto `Task`: "`Task` is the core unit of action for A2A. It has a current status and when results are created for the task they are stored in the artifact. If there are multiple turns for a task, these are stored in history." [proto L163-L167]

| campo proto (#) | nombre JSON | tipo | presencia | significado (comentario del proto) | cita |
|---|---|---|---|---|---|
| `id` (#1) | `id` | `string` | REQUIRED | Unique identifier (e.g. UUID) for the task, generated by the server for a new task. | [proto L168-L170] |
| `context_id` (#2) | `contextId` | `string` | not annotated REQUIRED | Unique identifier (e.g. UUID) for the contextual collection of interactions (tasks and messages). | [proto L171-L173] |
| `status` (#3) | `status` | `TaskStatus` | REQUIRED | The current status of a `Task`, including `state` and a `message`. | [proto L174-L175] |
| `artifacts` (#4) | `artifacts` | `repeated Artifact` | not annotated REQUIRED | A set of output artifacts for a `Task`. | [proto L176-L177] |
| `history` (#5) | `history` | `repeated Message` | not annotated REQUIRED | The history of interactions from a `Task`. | [proto L178-L180] |
| `metadata` (#6) | `metadata` | `google.protobuf.Struct` | not annotated REQUIRED | A key/value object to store custom metadata about a task. | [proto L181-L183] |

- `Task.id` es "generated by the server for a new task". La spec lo repite: "Task IDs are server-generated when a new task is created in response to a Message". [proto L168-L169] [spec §3.4.2, L610]
- `Task.context_id` no lleva anotación `REQUIRED`, pero `TaskStatusUpdateEvent.context_id` y `TaskArtifactUpdateEvent.context_id` sí. Derivado: cualquier tarea que se transmita en stream necesita un `contextId` en cada evento, así que un servidor que hace streaming debe asignarlo siempre. [proto L171-L173] [proto L299-L300] [proto L311-L312]
- `Task.history` contiene objetos `Message`; su longitud está acotada por `historyLength` (sección 3.2.4). La spec advierte que "not all Messages are guaranteed to be persisted in the Task history" y que "The agent is responsible to determine which Messages are persisted in the Task History." [proto L178-L180] [spec §3.7, L760]
- En las respuestas de `ListTasks` el miembro `artifacts` "MUST be omitted entirely" salvo que `includeArtifacts` sea verdadero. [spec §3.1.4, L240]
- Ejemplo construido de una tarea completada mínima (nombres de campo del proto): `{"id": "task-1", "contextId": "ctx-1", "status": {"state": "TASK_STATE_COMPLETED"}}`. La versión propia de la spec es el miembro `task` de su ejemplo básico. [proto L167-L184] [spec §6.1, L1336-L1345]

- Comentario del enum proto `TaskState`: "Defines the possible lifecycle states of a `Task`." [proto L186-L187]

| valor de enum (#) | cadena JSON | significado (comentario del proto) | cita |
|---|---|---|---|
| `TASK_STATE_UNSPECIFIED` (#0) | `TASK_STATE_UNSPECIFIED` | The task is in an unknown or indeterminate state. | [proto L188-L189] |
| `TASK_STATE_SUBMITTED` (#1) | `TASK_STATE_SUBMITTED` | Indicates that a task has been successfully submitted and acknowledged. | [proto L190-L191] |
| `TASK_STATE_WORKING` (#2) | `TASK_STATE_WORKING` | Indicates that a task is actively being processed by the agent. | [proto L192-L193] |
| `TASK_STATE_COMPLETED` (#3) | `TASK_STATE_COMPLETED` | Indicates that a task has finished successfully. This is a terminal state. | [proto L194-L195] |
| `TASK_STATE_FAILED` (#4) | `TASK_STATE_FAILED` | Indicates that a task has finished with an error. This is a terminal state. | [proto L196-L197] |
| `TASK_STATE_CANCELED` (#5) | `TASK_STATE_CANCELED` | Indicates that a task was canceled before completion. This is a terminal state. | [proto L198-L199] |
| `TASK_STATE_INPUT_REQUIRED` (#6) | `TASK_STATE_INPUT_REQUIRED` | Indicates that the agent requires additional user input to proceed. This is an interrupted state. | [proto L200-L201] |
| `TASK_STATE_REJECTED` (#7) | `TASK_STATE_REJECTED` | Indicates that the agent has decided to not perform the task. This may be done during initial task creation or later once an agent has determined it can't or won't proceed. This is a terminal state. | [proto L202-L205] |
| `TASK_STATE_AUTH_REQUIRED` (#8) | `TASK_STATE_AUTH_REQUIRED` | Indicates that authentication is required to proceed. This is an interrupted state. | [proto L206-L207] |

- Estados terminales: el proto marca COMPLETED, FAILED, CANCELED y REJECTED con "This is a terminal state." La prosa lista esos mismos cuatro cada vez que dice "terminal". [proto L194-L205] [spec §3.1.2, L210]
- Estados interrumpidos: INPUT_REQUIRED y AUTH_REQUIRED se marcan "This is an interrupted state." SUBMITTED y WORKING no son ni terminales ni interrumpidos (el proto no dice nada de ellos más allá de sus definiciones). [proto L200-L201] [proto L206-L207] [proto L190-L193]
- La grafía es la estadounidense: `CANCELED` con una sola L, según el cambio de 1.0.0 “Standardize spelling of “canceled” to use American Spelling throughout” (las comillas alrededor de canceled están en la propia línea del CHANGELOG). [proto L198-L199] [changelog, L22]
- SPEC SILENT: si un servidor puede llegar a emitir `TASK_STATE_UNSPECIFIED` ("unknown or indeterminate"), y qué significa `ListTasksRequest.status = TASK_STATE_UNSPECIFIED` (sin filtro es la lectura natural). [proto L188-L189] [proto L681-L682]

- Comentario del mensaje proto `TaskStatus`: "A container for the status of a task" [proto L210-L211]

| campo proto (#) | nombre JSON | tipo | presencia | significado (comentario del proto) | cita |
|---|---|---|---|---|---|
| `state` (#1) | `state` | `TaskState` | REQUIRED | The current state of this task. | [proto L212-L213] |
| `message` (#2) | `message` | `Message` | not annotated REQUIRED | A message associated with the status. | [proto L214-L215] |
| `timestamp` (#3) | `timestamp` | `google.protobuf.Timestamp` | not annotated REQUIRED | ISO 8601 Timestamp when the status was recorded. Example: "2023-10-27T10:00:00Z" | [proto L216-L218] |

- `TaskStatus.message` es donde un agente explica un estado interrumpido: "Status Messages: Agents attach Messages to status update events to inform clients about task progress, request additional input, or provide informational updates." [spec §3.7, L755]
- `TaskStatus.timestamp` es "ISO 8601 Timestamp when the status was recorded." Es también la clave de ordenación de `ListTasks`: "Implementations MUST return tasks sorted by their status timestamp time in descending order". [proto L216-L218] [spec §3.1.4, L262]

### 2.2 Message, Role, Part, Artifact

- Comentario del mensaje proto `Message`: "`Message` is one unit of communication between client and server. It can be associated with a context and/or a task. For server messages, `context_id` must be provided, and `task_id` only if a task was created. For client messages, both fields are optional, with the caveat that if both are provided, they have to match (the `context_id` has to be the one that is set on the task). If only `task_id` is provided, the server will infer `context_id` from it." [proto L254-L260]

| campo proto (#) | nombre JSON | tipo | presencia | significado (comentario del proto) | cita |
|---|---|---|---|---|---|
| `message_id` (#1) | `messageId` | `string` | REQUIRED | The unique identifier (e.g. UUID) of the message. This is created by the message creator. | [proto L261-L262] |
| `context_id` (#2) | `contextId` | `string` | not annotated REQUIRED | Optional. The context id of the message. If set, the message will be associated with the given context. | [proto L263-L264] |
| `task_id` (#3) | `taskId` | `string` | not annotated REQUIRED | Optional. The task id of the message. If set, the message will be associated with the given task. | [proto L265-L266] |
| `role` (#4) | `role` | `Role` | REQUIRED | Identifies the sender of the message. | [proto L267-L268] |
| `parts` (#5) | `parts` | `repeated Part` | REQUIRED | Parts is the container of the message content. | [proto L269-L270] |
| `metadata` (#6) | `metadata` | `google.protobuf.Struct` | not annotated REQUIRED | Optional. Any metadata to provide along with the message. | [proto L271-L272] |
| `extensions` (#7) | `extensions` | `repeated string` | not annotated REQUIRED | The URIs of extensions that are present or contributed to this Message. | [proto L273-L274] |
| `reference_task_ids` (#8) | `referenceTaskIds` | `repeated string` | not annotated REQUIRED | A list of task IDs that this message references for additional context. | [proto L275-L276] |

- Quién fija cada id (el comentario del proto sobre `Message` es la regla): "For server messages, `context_id` must be provided, and `task_id` only if a task was created. For client messages, both fields are optional, with the caveat that if both are provided, they have to match (the `context_id` has to be the one that is set on the task). If only `task_id` is provided, the server will infer `context_id` from it." [proto L254-L259]
- `messageId` es REQUIRED y lo "created by the message creator", así que (derivado) un cliente genera el id de sus propios mensajes y un agente genera el id de los suyos. §3.3.1 permite a los agentes usar `messageId` "to detect duplicate messages". [proto L261-L262] [spec §3.3.1, L495]
- `parts` es REQUIRED y, según §5.7, debe tener al menos un elemento. [proto L269-L270] [spec §5.7, L1263]
- `extensions` lista URIs de extensión "present or contributed to this Message"; `referenceTaskIds` lista "task IDs that this message references for additional context". [proto L273-L276]
- Los mensajes llevan conversación, no entregables: "Messages SHOULD NOT be used to deliver task outputs. Results SHOULD BE returned using Artifacts associated with a Task." [spec §3.7, L758]
- Papeles de un Message en el protocolo: iniciación de tarea, aclaración, mensajes de estado e interacción de tarea (cuatro viñetas en §3.7). [spec §3.7, L751-L756]

- Comentario del enum proto `Role`: "Defines the sender of a message in A2A protocol communication." [proto L244-L245]

| valor de enum (#) | cadena JSON | significado (comentario del proto) | cita |
|---|---|---|---|
| `ROLE_UNSPECIFIED` (#0) | `ROLE_UNSPECIFIED` | The role is unspecified. | [proto L246-L247] |
| `ROLE_USER` (#1) | `ROLE_USER` | The message is from the client to the server. | [proto L248-L249] |
| `ROLE_AGENT` (#2) | `ROLE_AGENT` | The message is from the server to the client. | [proto L250-L251] |

- Semántica de dirección: `ROLE_USER` es "from the client to the server" y `ROLE_AGENT` es "from the server to the client", con independencia de que el cliente sea una persona u otro agente. [proto L248-L251]

- Comentario del mensaje proto `Part`: "`Part` represents a container for a section of communication content. Parts can be purely textual, some sort of file (image, video, etc) or a structured data blob (i.e. JSON)." [proto L221-L224]

| campo proto (#) | nombre JSON | tipo | presencia | significado (comentario del proto) | cita |
|---|---|---|---|---|---|
| `text` (#1) | `text` | `string` | oneof `content` member | The string content of the `text` part. | [proto L226-L227] |
| `raw` (#2) | `raw` | `bytes` | oneof `content` member | The `raw` byte content of a file. In JSON serialization, this is encoded as a base64 string. | [proto L228-L229] |
| `url` (#3) | `url` | `string` | oneof `content` member | A `url` pointing to the file's content. | [proto L230-L231] |
| `data` (#4) | `data` | `google.protobuf.Value` | oneof `content` member | Arbitrary structured `data` as a JSON value (object, array, string, number, boolean, or null). | [proto L232-L233] |
| `metadata` (#5) | `metadata` | `google.protobuf.Struct` | not annotated REQUIRED | Optional. metadata associated with this part. | [proto L235-L236] |
| `filename` (#6) | `filename` | `string` | not annotated REQUIRED | An optional `filename` for the file (e.g., "document.pdf"). | [proto L237-L238] |
| `media_type` (#7) | `mediaType` | `string` | not annotated REQUIRED | The `media_type` (MIME type) of the part content (e.g., "text/plain", "application/json", "image/png"). This field is available for all part types. | [proto L239-L241] |

- Un `Part` lleva exactamente un miembro de contenido. La nota generada por la macro en la spec construida dice "MUST contain exactly one of the following" (`text`, `raw`, `url`, `data`), y la guía Core Concepts dice lo mismo: "A Part must contain exactly one of the following content fields". [macros, L112-L120] [doc topics/key-concepts.md, L70]
- Qué miembro está presente es el discriminador de tipo. El apéndice A muestra el JSON actual: una parte de texto es `{ "text": "Hello, world!" }`, una parte de archivo es `{ "raw": "iVBORw0KGgo...", "filename": "diagram.png", "mediaType": "image/png" }` "(or `url` instead of `raw`)", y una parte de datos es `{ "data": {...}, "mediaType": "application/json" }`. [spec §A.2.1, L3464-L3480] [spec §A.2.1, L3490-L3493]
- `mediaType`, `filename` y `metadata` son hermanos del miembro de contenido y "This field is available for all part types." Ninguno lleva anotación REQUIRED. SPEC SILENT sobre un `mediaType` por defecto para una parte de texto. [proto L239-L241] [proto L235-L238]
- El contenido de archivo se envía en línea (`raw`, base64 en JSON) o por referencia (`url`). La advertencia SSRF de la spec sobre referencias de archivo está en §14.1.1: "File references within A2A messages MUST be validated to prevent server-side request forgery (SSRF)". [proto L228-L231] [spec §14.1.1, L3245]
- El ejemplo de datos estructurados de la spec mete un JSON Schema en el `metadata` de la parte (`"mediaType": "application/json"`, `"schema": {...}`) y devuelve el JSON como cadena serializada dentro de una parte `text`. Esas claves son ejemplos, no campos definidos por el protocolo. [spec §6.8, L1769-L1784] [spec §6.8, L1810]

- Comentario del mensaje proto `Artifact`: "Artifacts represent task outputs." [proto L279-L280]

| campo proto (#) | nombre JSON | tipo | presencia | significado (comentario del proto) | cita |
|---|---|---|---|---|---|
| `artifact_id` (#1) | `artifactId` | `string` | REQUIRED | Unique identifier (e.g. UUID) for the artifact. It must be unique within a task. | [proto L281-L282] |
| `name` (#2) | `name` | `string` | not annotated REQUIRED | A human readable name for the artifact. | [proto L283-L284] |
| `description` (#3) | `description` | `string` | not annotated REQUIRED | Optional. A human readable description of the artifact. | [proto L285-L286] |
| `parts` (#4) | `parts` | `repeated Part` | REQUIRED | The content of the artifact. Must contain at least one part. | [proto L287-L288] |
| `metadata` (#5) | `metadata` | `google.protobuf.Struct` | not annotated REQUIRED | Optional. Metadata included with the artifact. | [proto L289-L290] |
| `extensions` (#6) | `extensions` | `repeated string` | not annotated REQUIRED | The URIs of extensions that are present or contributed to this Artifact. | [proto L291-L292] |

- `artifactId` "must be unique within a task", lo que importa para el streaming porque los trozos `append` se emparejan por id de artefacto (sección 5). [proto L281-L282] [proto L315-L317]
- Un artefacto "Must contain at least one part." y su lista `extensions` es paralela a `Message.extensions`. [proto L287-L288] [proto L291-L292]

### 2.3 Objetos de evento de streaming

- Comentario del mensaje proto `TaskStatusUpdateEvent`: "An event sent by the agent to notify the client of a change in a task's status." [proto L295-L296]

| campo proto (#) | nombre JSON | tipo | presencia | significado (comentario del proto) | cita |
|---|---|---|---|---|---|
| `task_id` (#1) | `taskId` | `string` | REQUIRED | The ID of the task that has changed. | [proto L297-L298] |
| `context_id` (#2) | `contextId` | `string` | REQUIRED | The ID of the context that the task belongs to. | [proto L299-L300] |
| `status` (#3) | `status` | `TaskStatus` | REQUIRED | The new status of the task. | [proto L301-L302] |
| `metadata` (#4) | `metadata` | `google.protobuf.Struct` | not annotated REQUIRED | Optional. Metadata associated with the task update. | [proto L303-L304] |

- v1.0 eliminó el booleano `final` que v0.3 usaba para marcar el último evento. La guía de migración dice "`final` boolean field removed from TaskStatusUpdateEvent. Leverage protocol binding specific stream closure mechanism instead." [changelog, L24] [doc whats-new-v1.md, L72]
- Derivado: los tres campos `taskId`, `contextId` y `status` son REQUIRED, así que no se puede enviar un evento de estado para una tarea cuyo id de contexto se desconoce. [proto L297-L302]

- Comentario del mensaje proto `TaskArtifactUpdateEvent`: "A task delta where an artifact has been generated." [proto L307-L308]

| campo proto (#) | nombre JSON | tipo | presencia | significado (comentario del proto) | cita |
|---|---|---|---|---|---|
| `task_id` (#1) | `taskId` | `string` | REQUIRED | The ID of the task for this artifact. | [proto L309-L310] |
| `context_id` (#2) | `contextId` | `string` | REQUIRED | The ID of the context that this task belongs to. | [proto L311-L312] |
| `artifact` (#3) | `artifact` | `Artifact` | REQUIRED | The artifact that was generated or updated. | [proto L313-L314] |
| `append` (#4) | `append` | `bool` | not annotated REQUIRED | If true, the content of this artifact should be appended to a previously sent artifact with the same ID. | [proto L315-L317] |
| `last_chunk` (#5) | `lastChunk` | `bool` | not annotated REQUIRED | If true, this is the final chunk of the artifact. | [proto L318-L319] |
| `metadata` (#6) | `metadata` | `google.protobuf.Struct` | not annotated REQUIRED | Optional. Metadata associated with the artifact update. | [proto L320-L321] |

- El contrato de troceado en el proto son solo dos frases: `append` es "If true, the content of this artifact should be appended to a previously sent artifact with the same ID." y `lastChunk` es "If true, this is the final chunk of the artifact." SPEC SILENT sobre el comportamiento del primer trozo, sobre qué reemplaza `append: false` y sobre el orden de `parts` dentro de trozos añadidos. [proto L315-L319]
- La guía de migración menciona un campo `index` en `TaskArtifactUpdateEvent`. No existe en el proto en v1.0.1, así que no lo emitas. [doc whats-new-v1.md, L504] [proto L307-L322]

- Comentario del mensaje proto `StreamResponse`: "A wrapper object used in streaming operations to encapsulate different types of response data." [proto L789-L790]

| campo proto (#) | nombre JSON | tipo | presencia | significado (comentario del proto) | cita |
|---|---|---|---|---|---|
| `task` (#1) | `task` | `Task` | oneof `payload` member | A Task object containing the current state of the task. | [proto L793-L794] |
| `message` (#2) | `message` | `Message` | oneof `payload` member | A Message object containing a message from the agent. | [proto L795-L796] |
| `status_update` (#3) | `statusUpdate` | `TaskStatusUpdateEvent` | oneof `payload` member | An event indicating a task status update. | [proto L797-L798] |
| `artifact_update` (#4) | `artifactUpdate` | `TaskArtifactUpdateEvent` | oneof `payload` member | An event indicating a task artifact update. | [proto L799-L800] |

- Forma JSON: un `StreamResponse` es un objeto con exactamente un miembro. La sección de push notifications lo detalla: la carga del webhook es un `StreamResponse` "object containing exactly one of the following": `task`, `message`, `statusUpdate`, `artifactUpdate`. [spec §4.3.3, L864-L869] [proto L789-L802]
- Los nombres de los miembros del wrapper vienen de los nombres de campo del proto: `status_update` pasa a `statusUpdate` y `artifact_update` pasa a `artifactUpdate`. La guía de migración de v1.0.1 muestra `taskStatusUpdate` y `taskArtifactUpdate` como nombres del wrapper en v1.0, lo que es incorrecto. [proto L797-L800] [doc whats-new-v1.md, L459] [doc whats-new-v1.md, L491]

### 2.4 Objetos de push notification

- Comentario del mensaje proto `AuthenticationInfo`: "Defines authentication details, used for push notifications." [proto L324-L325]

| campo proto (#) | nombre JSON | tipo | presencia | significado (comentario del proto) | cita |
|---|---|---|---|---|---|
| `scheme` (#1) | `scheme` | `string` | REQUIRED | HTTP Authentication Scheme from the [IANA registry](https://www.iana.org/assignments/http-authschemes/). Examples: `Bearer`, `Basic`, `Digest`. Scheme names are case-insensitive per [RFC 9110 Section 11.1](https://www.rfc-editor.org/rfc/rfc9110#section-11.1). | [proto L326-L329] |
| `credentials` (#2) | `credentials` | `string` | not annotated REQUIRED | Push Notification credentials. Format depends on the scheme (e.g., token for Bearer). | [proto L330-L331] |

- `AuthenticationInfo` solo se usa para el envío de push notifications: "Defines authentication details, used for push notifications." El scheme se compara sin distinguir mayúsculas. [proto L324-L329]

- Comentario del mensaje proto `TaskPushNotificationConfig`: "A container associating a push notification configuration with a specific task." [proto L468-L469]

| campo proto (#) | nombre JSON | tipo | presencia | significado (comentario del proto) | cita |
|---|---|---|---|---|---|
| `tenant` (#1) | `tenant` | `string` | not annotated REQUIRED | Optional. Opaque routing identifier. Must match the `tenant` value from the selected `AgentInterface` in the Agent Card when that field is set. | [proto L470-L472] |
| `id` (#2) | `id` | `string` | not annotated REQUIRED | The push notification configuration details. A unique identifier (e.g. UUID) for this push notification configuration. | [proto L473-L475] |
| `task_id` (#3) | `taskId` | `string` | not annotated REQUIRED | The ID of the task this configuration is associated with. | [proto L476-L477] |
| `url` (#4) | `url` | `string` | REQUIRED | The URL where the notification should be sent. | [proto L478-L479] |
| `token` (#5) | `token` | `string` | not annotated REQUIRED | A token unique for this task or session. | [proto L480-L481] |
| `authentication` (#6) | `authentication` | `AuthenticationInfo` | not annotated REQUIRED | Authentication information required to send the notification. | [proto L482-L483] |

- En v1.0.1 hay un solo mensaje de configuración push, `TaskPushNotificationConfig`. Es a la vez el cuerpo de la petición de creación y el recurso almacenado. El `PushNotificationConfig` independiente que nombran la prosa de §3.1.7, §3.1.8, §4.3.1, §13.2 y la sección gRPC no existe en el proto. [proto L90] [proto L468-L484] [spec §4.3.1, L832-L834] [changelog, L17]
- El comentario del proto del campo `id` está confuso (dos comentarios fundidos: "The push notification configuration details. A unique identifier (e.g. UUID) for this push notification configuration."). Léelo así: `id` es el identificador propio de la configuración. §3.1.7 dice que la configuración creada vuelve "with assigned ID", así que el servidor asigna el id. SPEC SILENT sobre si se respeta un `id` aportado por el cliente al crear. [proto L473-L475] [spec §3.1.7, L326]
- `token` es "A token unique for this task or session." SPEC SILENT sobre cómo se entrega el token al webhook (no se define ningún nombre de cabecera ni campo del cuerpo). Solo `authentication` tiene regla de entrega (sección 6). [proto L480-L481] [spec §4.3.3, L871-L873]

### 2.5 Objetos de Agent Card

- Comentario del mensaje proto `AgentCard`: "A self-describing manifest for an agent. It provides essential metadata including the agent's identity, capabilities, skills, supported communication methods, and security requirements." [proto L357-L361]

| campo proto (#) | nombre JSON | tipo | presencia | significado (comentario del proto) | cita |
|---|---|---|---|---|---|
| `name` (#1) | `name` | `string` | REQUIRED | A human readable name for the agent. Example: "Recipe Agent" | [proto L362-L364] |
| `description` (#2) | `description` | `string` | REQUIRED | A human-readable description of the agent, assisting users and other agents in understanding its purpose. Example: "Agent that helps users with recipes and cooking." | [proto L365-L368] |
| `supported_interfaces` (#3) | `supportedInterfaces` | `repeated AgentInterface` | REQUIRED | Ordered list of supported interfaces. The first entry is preferred. | [proto L369-L370] |
| `provider` (#4) | `provider` | `AgentProvider` | not annotated REQUIRED | The service provider of the agent. | [proto L371-L372] |
| `version` (#5) | `version` | `string` | REQUIRED | The version of the agent. Example: "1.0.0" | [proto L373-L375] |
| `documentation_url` (#6) | `documentationUrl` | `string` | optional (explicit presence) | A URL providing additional documentation about the agent. | [proto L376-L377] |
| `capabilities` (#7) | `capabilities` | `AgentCapabilities` | REQUIRED | A2A Capability set supported by the agent. | [proto L378-L379] |
| `security_schemes` (#8) | `securitySchemes` | `map<string, SecurityScheme>` | not annotated REQUIRED | The security scheme details used for authenticating with this agent. | [proto L380-L381] |
| `security_requirements` (#9) | `securityRequirements` | `repeated SecurityRequirement` | not annotated REQUIRED | Security requirements for contacting the agent. | [proto L382-L383] |
| `default_input_modes` (#10) | `defaultInputModes` | `repeated string` | REQUIRED | The set of interaction modes that the agent supports across all skills. This can be overridden per skill. Defined as media types. | [proto L384-L387] |
| `default_output_modes` (#11) | `defaultOutputModes` | `repeated string` | REQUIRED | The media types supported as outputs from this agent. | [proto L388-L389] |
| `skills` (#12) | `skills` | `repeated AgentSkill` | REQUIRED | Skills represent the abilities of an agent. It is largely a descriptive concept but represents a more focused set of behaviors that the agent is likely to succeed at. | [proto L390-L393] |
| `signatures` (#13) | `signatures` | `repeated AgentCardSignature` | not annotated REQUIRED | JSON Web Signatures computed for this `AgentCard`. | [proto L394-L395] |
| `icon_url` (#14) | `iconUrl` | `string` | optional (explicit presence) | Optional. A URL to an icon for the agent. | [proto L396-L397] |

- Miembros obligatorios: `name`, `description`, `supportedInterfaces`, `version`, `capabilities`, `defaultInputModes`, `defaultOutputModes`, `skills`. Todo lo demás (`provider`, `documentationUrl`, `securitySchemes`, `securityRequirements`, `signatures`, `iconUrl`) es opcional. [proto L362-L397]
- `documentationUrl` e `iconUrl` son proto `optional`, así que para la firma de la tarjeta los campos "that were not explicitly set MUST be omitted from the JSON object". [proto L376-L377] [proto L396-L397] [spec §8.4.1, L2013]
- Los campos de seguridad de la tarjeta se llaman `securitySchemes` y `securityRequirements`. La prosa y su muestra usan el nombre antiguo `security` en varios sitios, y la muestra pone bajo él la forma antigua de array al estilo OpenAPI. [proto L380-L383] [spec §8.5, L2166] [spec §13.3, L3143]
- Tarjeta mínima construida (todos los miembros REQUIRED presentes, nombres de campo del proto, no es un ejemplo de la spec): [proto L357-L398]

```json
{
  "name": "Recipe Agent",
  "description": "Agent that helps users with recipes and cooking.",
  "supportedInterfaces": [
    {"url": "https://agent.example.com/a2a", "protocolBinding": "JSONRPC", "protocolVersion": "1.0"}
  ],
  "version": "1.0.0",
  "capabilities": {"streaming": true, "pushNotifications": false},
  "defaultInputModes": ["text/plain"],
  "defaultOutputModes": ["text/plain"],
  "skills": [
    {"id": "recipes", "name": "Recipe search", "description": "Finds recipes.", "tags": ["cooking"]}
  ]
}
```

- Comentario del mensaje proto `AgentInterface`: "Declares a combination of a target URL, transport and protocol version for interacting with the agent. This allows agents to expose the same functionality over multiple protocol binding mechanisms." [proto L334-L336]

| campo proto (#) | nombre JSON | tipo | presencia | significado (comentario del proto) | cita |
|---|---|---|---|---|---|
| `url` (#1) | `url` | `string` | REQUIRED | The URL where this interface is available. Must be a valid absolute HTTPS URL in production. Example: "https://api.example.com/a2a/v1", "https://grpc.example.com/a2a" | [proto L337-L339] |
| `protocol_binding` (#2) | `protocolBinding` | `string` | REQUIRED | The protocol binding supported at this URL. This is an open form string, to be easily extended for other protocol bindings. The core ones officially supported are `JSONRPC`, `GRPC` and `HTTP+JSON`. | [proto L340-L343] |
| `tenant` (#3) | `tenant` | `string` | not annotated REQUIRED | Optional. An opaque string used for routing requests to a specific agent or tenant when multiple agents are served behind a single A2A endpoint. When set, clients MUST include this value in the `tenant` field of all request messages sent to this interface. The server is responsible for interpreting the value and routing requests accordingly; the protocol does not define its format or semantics. | [proto L344-L350] |
| `protocol_version` (#4) | `protocolVersion` | `string` | REQUIRED | The version of the A2A protocol this interface exposes. Use the latest supported minor version per major version. Examples: "0.3", "1.0" | [proto L351-L354] |

- Las cadenas de `protocolBinding` que nombra la spec son `JSONRPC`, `GRPC` y `HTTP+JSON`; el campo es "an open form string", así que un binding personalizado usa un URI (sección 8.3). [proto L340-L343] [spec §5.8, L1279-L1283]
- `url` "Must be a valid absolute HTTPS URL in production." El único ejemplo gRPC del comentario es `https://grpc.example.com/a2a`, una forma de URL, y la spec no da una regla aparte para un destino de dial gRPC (`host:port`); en main se reescribe el comentario para cubrirlo (sección 14). [proto L337-L339]

- Comentario del mensaje proto `AgentProvider`: "Represents the service provider of an agent." [proto L400-L401]

| campo proto (#) | nombre JSON | tipo | presencia | significado (comentario del proto) | cita |
|---|---|---|---|---|---|
| `url` (#1) | `url` | `string` | REQUIRED | A URL for the agent provider's website or relevant documentation. Example: "https://ai.google.dev" | [proto L402-L404] |
| `organization` (#2) | `organization` | `string` | REQUIRED | The name of the agent provider's organization. Example: "Google" | [proto L405-L407] |

- Comentario del mensaje proto `AgentCapabilities`: "Defines optional capabilities supported by an agent." [proto L410-L411]

| campo proto (#) | nombre JSON | tipo | presencia | significado (comentario del proto) | cita |
|---|---|---|---|---|---|
| `streaming` (#1) | `streaming` | `bool` | optional (explicit presence) | Indicates if the agent supports streaming responses. | [proto L412-L413] |
| `push_notifications` (#2) | `pushNotifications` | `bool` | optional (explicit presence) | Indicates if the agent supports sending push notifications for asynchronous task updates. | [proto L414-L415] |
| `extensions` (#3) | `extensions` | `repeated AgentExtension` | not annotated REQUIRED | A list of protocol extensions supported by the agent. | [proto L416-L417] |
| `extended_agent_card` (#4) | `extendedAgentCard` | `bool` | optional (explicit presence) | Indicates if the agent supports providing an extended agent card when authenticated. | [proto L418-L419] |

- Los tres booleanos son proto `optional`: ausente y `false` se distinguen en el cable, pero las comprobaciones de capacidad de §3.3.4 tratan "`false` or not present" de forma idéntica. [proto L411-L419] [spec §3.3.4, L573-L575]
- `extendedAgentCard` llegó aquí en v1.0 desde un campo de nivel superior `supportsAuthenticatedExtendedCard`. El apéndice A.2.2 dice que el nuevo número de campo del proto es 5, pero el proto le asigna el número de campo 4, y el antiguo campo 13 es ahora `signatures`. El proto es normativo. [proto L418-L419] [spec §A.2.2, L3555-L3558]

- Comentario del mensaje proto `AgentExtension`: "A declaration of a protocol extension supported by an Agent." [proto L422-L423]

| campo proto (#) | nombre JSON | tipo | presencia | significado (comentario del proto) | cita |
|---|---|---|---|---|---|
| `uri` (#1) | `uri` | `string` | not annotated REQUIRED | The unique URI identifying the extension. | [proto L424-L425] |
| `description` (#2) | `description` | `string` | not annotated REQUIRED | A human-readable description of how this agent uses the extension. | [proto L426-L427] |
| `required` (#3) | `required` | `bool` | not annotated REQUIRED | If true, the client must understand and comply with the extension's requirements. | [proto L428-L429] |
| `params` (#4) | `params` | `google.protobuf.Struct` | not annotated REQUIRED | Optional. Extension-specific configuration parameters. | [proto L430-L431] |

- Ningún campo de `AgentExtension` lleva anotación REQUIRED, incluido `uri`. El booleano `required` significa "the client must understand and comply with the extension's requirements" (sección 11). [proto L423-L432]

- Comentario del mensaje proto `AgentSkill`: "Represents a distinct capability or function that an agent can perform." [proto L434-L435]

| campo proto (#) | nombre JSON | tipo | presencia | significado (comentario del proto) | cita |
|---|---|---|---|---|---|
| `id` (#1) | `id` | `string` | REQUIRED | A unique identifier for the agent's skill. | [proto L436-L437] |
| `name` (#2) | `name` | `string` | REQUIRED | A human-readable name for the skill. | [proto L438-L439] |
| `description` (#3) | `description` | `string` | REQUIRED | A detailed description of the skill. | [proto L440-L441] |
| `tags` (#4) | `tags` | `repeated string` | REQUIRED | A set of keywords describing the skill's capabilities. | [proto L442-L443] |
| `examples` (#5) | `examples` | `repeated string` | not annotated REQUIRED | Example prompts or scenarios that this skill can handle. | [proto L444-L445] |
| `input_modes` (#6) | `inputModes` | `repeated string` | not annotated REQUIRED | The set of supported input media types for this skill, overriding the agent's defaults. | [proto L446-L447] |
| `output_modes` (#7) | `outputModes` | `repeated string` | not annotated REQUIRED | The set of supported output media types for this skill, overriding the agent's defaults. | [proto L448-L449] |
| `security_requirements` (#8) | `securityRequirements` | `repeated SecurityRequirement` | not annotated REQUIRED | Security schemes necessary for this skill. | [proto L450-L451] |

- Las entradas de `skills` necesitan `id`, `name`, `description` y una lista `tags` no vacía. `examples`, `inputModes`/`outputModes` por skill (sobrescriben los valores por defecto de la tarjeta) y `securityRequirements` por skill son opcionales. [proto L436-L451]

- Comentario del mensaje proto `AgentCardSignature`: "AgentCardSignature represents a JWS signature of an AgentCard. This follows the JSON format of an RFC 7515 JSON Web Signature (JWS)." [proto L454-L456]

| campo proto (#) | nombre JSON | tipo | presencia | significado (comentario del proto) | cita |
|---|---|---|---|---|---|
| `protected` (#1) | `protected` | `string` | REQUIRED | Required. The protected JWS header for the signature. This is always a base64url-encoded JSON object. | [proto L457-L461] |
| `signature` (#2) | `signature` | `string` | REQUIRED | Required. The computed signature, base64url-encoded. | [proto L462-L463] |
| `header` (#3) | `header` | `google.protobuf.Struct` | not annotated REQUIRED | The unprotected JWS header values. | [proto L464-L465] |

- Esta es la serialización JSON de JWS dividida en tres miembros: `protected` (base64url de la cabecera protegida), `signature` (base64url) y el `header` opcional no protegido. La carga útil no se lleva dentro del objeto de firma (es la propia tarjeta canonicalizada; ver sección 8.4). [proto L454-L466] [spec §8.4.2, L2060-L2064]

### 2.6 Objetos de seguridad

- Comentario del mensaje proto `SecurityScheme`: "Defines a security scheme that can be used to secure an agent's endpoints. This is a discriminated union type based on the OpenAPI 3.2 Security Scheme Object. See: https://spec.openapis.org/oas/v3.2.0.html#security-scheme-object" [proto L500-L503]

| campo proto (#) | nombre JSON | tipo | presencia | significado (comentario del proto) | cita |
|---|---|---|---|---|---|
| `api_key_security_scheme` (#1) | `apiKeySecurityScheme` | `APIKeySecurityScheme` | oneof `scheme` member | API key-based authentication. | [proto L505-L506] |
| `http_auth_security_scheme` (#2) | `httpAuthSecurityScheme` | `HTTPAuthSecurityScheme` | oneof `scheme` member | HTTP authentication (Basic, Bearer, etc.). | [proto L507-L508] |
| `oauth2_security_scheme` (#3) | `oauth2SecurityScheme` | `OAuth2SecurityScheme` | oneof `scheme` member | OAuth 2.0 authentication. | [proto L509-L510] |
| `open_id_connect_security_scheme` (#4) | `openIdConnectSecurityScheme` | `OpenIdConnectSecurityScheme` | oneof `scheme` member | OpenID Connect authentication. | [proto L511-L512] |
| `mtls_security_scheme` (#5) | `mtlsSecurityScheme` | `MutualTlsSecurityScheme` | oneof `scheme` member | Mutual TLS authentication. | [proto L513-L514] |

- Forma JSON: un scheme de seguridad es un objeto con exactamente un miembro que nombra la variante, por ejemplo `{"openIdConnectSecurityScheme": {"openIdConnectUrl": "https://accounts.google.com/.well-known/openid-configuration"}}`. Esta es la forma que usa la tarjeta de ejemplo de la spec. [spec §8.5, L2159-L2165] [proto L503-L516]
- El scheme es "a discriminated union type based on the OpenAPI 3.2 Security Scheme Object." [proto L500-L502]

- Comentario del mensaje proto `SecurityRequirement`: "Defines the security requirements for an agent." [proto L494-L495]

| campo proto (#) | nombre JSON | tipo | presencia | significado (comentario del proto) | cita |
|---|---|---|---|---|---|
| `schemes` (#1) | `schemes` | `map<string, StringList>` | not annotated REQUIRED | A map of security schemes to the required scopes. | [proto L496-L497] |

- Comentario del mensaje proto `StringList`: "A list of strings." [proto L486-L488]

| campo proto (#) | nombre JSON | tipo | presencia | significado (comentario del proto) | cita |
|---|---|---|---|---|---|
| `list` (#1) | `list` | `repeated string` | not annotated REQUIRED | The individual string values. | [proto L489-L490] |

- Forma JSON derivada de un requirement, a partir de `map<string, StringList>` y `StringList.list`: `{"schemes": {"google": {"list": ["openid", "profile", "email"]}}}`, y `securityRequirements` es un array de esos. La muestra corregida en main usa exactamente esta forma; la muestra de v1.0.1 (`"security": [{ "google": [...] }]`) es incorrecta. [proto L488-L498] [main spec §8.5, L2176]

- Comentario del mensaje proto `APIKeySecurityScheme`: "Defines a security scheme using an API key." [proto L518-L519]

| campo proto (#) | nombre JSON | tipo | presencia | significado (comentario del proto) | cita |
|---|---|---|---|---|---|
| `description` (#1) | `description` | `string` | not annotated REQUIRED | An optional description for the security scheme. | [proto L520-L521] |
| `location` (#2) | `location` | `string` | REQUIRED | The location of the API key. Valid values are "query", "header", or "cookie". | [proto L522-L523] |
| `name` (#3) | `name` | `string` | REQUIRED | The name of the header, query, or cookie parameter to be used. | [proto L524-L525] |

- Comentario del mensaje proto `HTTPAuthSecurityScheme`: "Defines a security scheme using HTTP authentication." [proto L528-L529]

| campo proto (#) | nombre JSON | tipo | presencia | significado (comentario del proto) | cita |
|---|---|---|---|---|---|
| `description` (#1) | `description` | `string` | not annotated REQUIRED | An optional description for the security scheme. | [proto L530-L531] |
| `scheme` (#2) | `scheme` | `string` | REQUIRED | The name of the HTTP Authentication scheme to be used in the Authorization header, as defined in RFC7235 (e.g., "Bearer"). This value should be registered in the IANA Authentication Scheme registry. | [proto L532-L535] |
| `bearer_format` (#3) | `bearerFormat` | `string` | not annotated REQUIRED | A hint to the client to identify how the bearer token is formatted (e.g., "JWT"). Primarily for documentation purposes. | [proto L536-L538] |

- Comentario del mensaje proto `OAuth2SecurityScheme`: "Defines a security scheme using OAuth 2.0." [proto L541-L542]

| campo proto (#) | nombre JSON | tipo | presencia | significado (comentario del proto) | cita |
|---|---|---|---|---|---|
| `description` (#1) | `description` | `string` | not annotated REQUIRED | An optional description for the security scheme. | [proto L543-L544] |
| `flows` (#2) | `flows` | `OAuthFlows` | REQUIRED | An object containing configuration information for the supported OAuth 2.0 flows. | [proto L545-L546] |
| `oauth2_metadata_url` (#3) | `oauth2MetadataUrl` | `string` | not annotated REQUIRED | URL to the OAuth2 authorization server metadata [RFC 8414](https://datatracker.ietf.org/doc/html/rfc8414). TLS is required. | [proto L547-L549] |

- Comentario del mensaje proto `OpenIdConnectSecurityScheme`: "Defines a security scheme using OpenID Connect." [proto L552-L553]

| campo proto (#) | nombre JSON | tipo | presencia | significado (comentario del proto) | cita |
|---|---|---|---|---|---|
| `description` (#1) | `description` | `string` | not annotated REQUIRED | An optional description for the security scheme. | [proto L554-L555] |
| `open_id_connect_url` (#2) | `openIdConnectUrl` | `string` | REQUIRED | The [OpenID Connect Discovery URL](https://openid.net/specs/openid-connect-discovery-1_0.html) for the OIDC provider's metadata. | [proto L556-L557] |

- Comentario del mensaje proto `MutualTlsSecurityScheme`: "Defines a security scheme using mTLS authentication." [proto L560-L561]

| campo proto (#) | nombre JSON | tipo | presencia | significado (comentario del proto) | cita |
|---|---|---|---|---|---|
| `description` (#1) | `description` | `string` | not annotated REQUIRED | An optional description for the security scheme. | [proto L562-L563] |

- Comentario del mensaje proto `OAuthFlows`: "Defines the configuration for the supported OAuth 2.0 flows." [proto L566-L567]

| campo proto (#) | nombre JSON | tipo | presencia | significado (comentario del proto) | cita |
|---|---|---|---|---|---|
| `authorization_code` (#1) | `authorizationCode` | `AuthorizationCodeOAuthFlow` | oneof `flow` member | Configuration for the OAuth Authorization Code flow. | [proto L569-L570] |
| `client_credentials` (#2) | `clientCredentials` | `ClientCredentialsOAuthFlow` | oneof `flow` member | Configuration for the OAuth Client Credentials flow. | [proto L571-L572] |
| `implicit` (#3) | `implicit` | `ImplicitOAuthFlow` | oneof `flow` member (deprecated) | Deprecated: Use Authorization Code + PKCE instead. | [proto L573-L574] |
| `password` (#4) | `password` | `PasswordOAuthFlow` | oneof `flow` member (deprecated) | Deprecated: Use Authorization Code + PKCE or Device Code. | [proto L575-L576] |
| `device_code` (#5) | `deviceCode` | `DeviceCodeOAuthFlow` | oneof `flow` member | Configuration for the OAuth Device Code flow. | [proto L577-L578] |

- `ImplicitOAuthFlow` y `PasswordOAuthFlow` siguen existiendo en el proto de v1.0.1, marcados `deprecated = true` ("Deprecated: Use Authorization Code + PKCE instead." y "Deprecated: Use Authorization Code + PKCE or Device Code."). La guía de migración dice que se "Removed"; el proto, que es normativo, los conserva. No los ofrezcas en tarjetas nuevas. [proto L573-L576] [proto L607-L631] [doc whats-new-v1.md, L510-L513]

- Comentario del mensaje proto `AuthorizationCodeOAuthFlow`: "Defines configuration details for the OAuth 2.0 Authorization Code flow." [proto L582-L583]

| campo proto (#) | nombre JSON | tipo | presencia | significado (comentario del proto) | cita |
|---|---|---|---|---|---|
| `authorization_url` (#1) | `authorizationUrl` | `string` | REQUIRED | The authorization URL to be used for this flow. | [proto L584-L585] |
| `token_url` (#2) | `tokenUrl` | `string` | REQUIRED | The token URL to be used for this flow. | [proto L586-L587] |
| `refresh_url` (#3) | `refreshUrl` | `string` | not annotated REQUIRED | The URL to be used for obtaining refresh tokens. | [proto L588-L589] |
| `scopes` (#4) | `scopes` | `map<string, string>` | REQUIRED | The available scopes for the OAuth2 security scheme. | [proto L590-L591] |
| `pkce_required` (#5) | `pkceRequired` | `bool` | not annotated REQUIRED | Indicates if PKCE (RFC 7636) is required for this flow. PKCE should always be used for public clients and is recommended for all clients. | [proto L592-L594] |

- Comentario del mensaje proto `ClientCredentialsOAuthFlow`: "Defines configuration details for the OAuth 2.0 Client Credentials flow." [proto L597-L598]

| campo proto (#) | nombre JSON | tipo | presencia | significado (comentario del proto) | cita |
|---|---|---|---|---|---|
| `token_url` (#1) | `tokenUrl` | `string` | REQUIRED | The token URL to be used for this flow. | [proto L599-L600] |
| `refresh_url` (#2) | `refreshUrl` | `string` | not annotated REQUIRED | The URL to be used for obtaining refresh tokens. | [proto L601-L602] |
| `scopes` (#3) | `scopes` | `map<string, string>` | REQUIRED | The available scopes for the OAuth2 security scheme. | [proto L603-L604] |

- Comentario del mensaje proto `DeviceCodeOAuthFlow`: "Defines configuration details for the OAuth 2.0 Device Code flow (RFC 8628). This flow is designed for input-constrained devices such as IoT devices, and CLI tools where the user authenticates on a separate device." [proto L633-L636]

| campo proto (#) | nombre JSON | tipo | presencia | significado (comentario del proto) | cita |
|---|---|---|---|---|---|
| `device_authorization_url` (#1) | `deviceAuthorizationUrl` | `string` | REQUIRED | The device authorization endpoint URL. | [proto L637-L638] |
| `token_url` (#2) | `tokenUrl` | `string` | REQUIRED | The token URL to be used for this flow. | [proto L639-L640] |
| `refresh_url` (#3) | `refreshUrl` | `string` | not annotated REQUIRED | The URL to be used for obtaining refresh tokens. | [proto L641-L642] |
| `scopes` (#4) | `scopes` | `map<string, string>` | REQUIRED | The available scopes for the OAuth2 security scheme. | [proto L643-L644] |

- Comentario del mensaje proto `ImplicitOAuthFlow`: "Deprecated: Use Authorization Code + PKCE instead." [proto L607-L608]

| campo proto (#) | nombre JSON | tipo | presencia | significado (comentario del proto) | cita |
|---|---|---|---|---|---|
| `authorization_url` (#1) | `authorizationUrl` | `string` | not annotated REQUIRED | The authorization URL to be used for this flow. This MUST be in the form of a URL. The OAuth2 standard requires the use of TLS | [proto L609-L611] |
| `refresh_url` (#2) | `refreshUrl` | `string` | not annotated REQUIRED | The URL to be used for obtaining refresh tokens. This MUST be in the form of a URL. The OAuth2 standard requires the use of TLS. | [proto L612-L614] |
| `scopes` (#3) | `scopes` | `map<string, string>` | not annotated REQUIRED | The available scopes for the OAuth2 security scheme. A map between the scope name and a short description for it. The map MAY be empty. | [proto L615-L617] |

- Comentario del mensaje proto `PasswordOAuthFlow`: "Deprecated: Use Authorization Code + PKCE or Device Code." [proto L620-L621]

| campo proto (#) | nombre JSON | tipo | presencia | significado (comentario del proto) | cita |
|---|---|---|---|---|---|
| `token_url` (#1) | `tokenUrl` | `string` | not annotated REQUIRED | The token URL to be used for this flow. This MUST be in the form of a URL. The OAuth2 standard requires the use of TLS. | [proto L622-L624] |
| `refresh_url` (#2) | `refreshUrl` | `string` | not annotated REQUIRED | The URL to be used for obtaining refresh tokens. This MUST be in the form of a URL. The OAuth2 standard requires the use of TLS. | [proto L625-L627] |
| `scopes` (#3) | `scopes` | `map<string, string>` | not annotated REQUIRED | The available scopes for the OAuth2 security scheme. A map between the scope name and a short description for it. The map MAY be empty. | [proto L628-L630] |

### 2.7 Mensajes de petición y respuesta

- Comentario del mensaje proto `SendMessageConfiguration`: "Configuration of a send message request." (texto literal del proto) [proto L142-L143]

| campo proto (#) | nombre JSON | tipo | presencia | significado (comentario del proto) | cita |
|---|---|---|---|---|---|
| `accepted_output_modes` (#1) | `acceptedOutputModes` | `repeated string` | not annotated REQUIRED | A list of media types the client is prepared to accept for response parts. Agents SHOULD use this to tailor their output. | [proto L144-L146] |
| `task_push_notification_config` (#2) | `taskPushNotificationConfig` | `TaskPushNotificationConfig` | not annotated REQUIRED | Configuration for the agent to send push notifications for task updates. Task id should be empty when sending this configuration in a `SendMessage` request. | [proto L147-L149] |
| `history_length` (#3) | `historyLength` | `int32` | optional (explicit presence) | The maximum number of most recent messages from the task's history to retrieve in the response. An unset value means the client does not impose any limit. A value of zero is a request to not include any messages. The server MUST NOT return more messages than the provided value, but MAY apply a lower limit. | [proto L150-L154] |
| `return_immediately` (#4) | `returnImmediately` | `bool` | not annotated REQUIRED | If `true`, the operation returns immediately after creating the task, even if processing is still in progress. If `false` (default), the operation MUST wait until the task reaches a terminal (`COMPLETED`, `FAILED`, `CANCELED`, `REJECTED`) or interrupted (`INPUT_REQUIRED`, `AUTH_REQUIRED`) state before returning. | [proto L155-L160] |

- Comentario del mensaje proto `SendMessageRequest`: "Represents a request for the `SendMessage` method." [proto L647-L648]

| campo proto (#) | nombre JSON | tipo | presencia | significado (comentario del proto) | cita |
|---|---|---|---|---|---|
| `tenant` (#1) | `tenant` | `string` | not annotated REQUIRED | Optional. Opaque routing identifier. Must match the `tenant` value from the selected `AgentInterface` in the Agent Card when that field is set. | [proto L649-L651] |
| `message` (#2) | `message` | `Message` | REQUIRED | The message to send to the agent. | [proto L652-L653] |
| `configuration` (#3) | `configuration` | `SendMessageConfiguration` | not annotated REQUIRED | Configuration for the send request. | [proto L654-L655] |
| `metadata` (#4) | `metadata` | `google.protobuf.Struct` | not annotated REQUIRED | A flexible key-value map for passing additional context or parameters. | [proto L656-L657] |

- Comentario del mensaje proto `SendMessageResponse`: "Represents the response for the `SendMessage` method." [proto L778-L779]

| campo proto (#) | nombre JSON | tipo | presencia | significado (comentario del proto) | cita |
|---|---|---|---|---|---|
| `task` (#1) | `task` | `Task` | oneof `payload` member | The task created or updated by the message. | [proto L782-L783] |
| `message` (#2) | `message` | `Message` | oneof `payload` member | A message from the agent. | [proto L784-L785] |

- Todos los mensajes de petición llevan un `tenant` de tipo string opcional (para el RPC create-config la petición es `TaskPushNotificationConfig`, que tiene su propio campo `tenant`). El comentario del proto es idéntico cada vez: "Optional. Opaque routing identifier. Must match the `tenant` value from the selected `AgentInterface` in the Agent Card when that field is set." [proto L649-L651] [proto L662-L664] [proto L676-L678] [proto L716-L718]

- Comentario del mensaje proto `GetTaskRequest`: "Represents a request for the `GetTask` method." [proto L660-L661]

| campo proto (#) | nombre JSON | tipo | presencia | significado (comentario del proto) | cita |
|---|---|---|---|---|---|
| `tenant` (#1) | `tenant` | `string` | not annotated REQUIRED | Optional. Opaque routing identifier. Must match the `tenant` value from the selected `AgentInterface` in the Agent Card when that field is set. | [proto L662-L664] |
| `id` (#2) | `id` | `string` | REQUIRED | The resource ID of the task to retrieve. | [proto L665-L666] |
| `history_length` (#3) | `historyLength` | `int32` | optional (explicit presence) | The maximum number of most recent messages from the task's history to retrieve. An unset value means the client does not impose any limit. A value of zero is a request to not include any messages. The server MUST NOT return more messages than the provided value, but MAY apply a lower limit. | [proto L667-L671] |

- Comentario del mensaje proto `ListTasksRequest`: "Parameters for listing tasks with optional filtering criteria." [proto L674-L675]

| campo proto (#) | nombre JSON | tipo | presencia | significado (comentario del proto) | cita |
|---|---|---|---|---|---|
| `tenant` (#1) | `tenant` | `string` | not annotated REQUIRED | Optional. Opaque routing identifier. Must match the `tenant` value from the selected `AgentInterface` in the Agent Card when that field is set. | [proto L676-L678] |
| `context_id` (#2) | `contextId` | `string` | not annotated REQUIRED | Filter tasks by context ID to get tasks from a specific conversation or session. | [proto L679-L680] |
| `status` (#3) | `status` | `TaskState` | not annotated REQUIRED | Filter tasks by their current status state. | [proto L681-L682] |
| `page_size` (#4) | `pageSize` | `int32` | optional (explicit presence) | The maximum number of tasks to return. The service may return fewer than this value. If unspecified, at most 50 tasks will be returned. The minimum value is 1. The maximum value is 100. | [proto L683-L687] |
| `page_token` (#5) | `pageToken` | `string` | not annotated REQUIRED | A page token, received from a previous `ListTasks` call. `ListTasksResponse.next_page_token`. Provide this to retrieve the subsequent page. | [proto L688-L691] |
| `history_length` (#6) | `historyLength` | `int32` | optional (explicit presence) | The maximum number of messages to include in each task's history. | [proto L692-L693] |
| `status_timestamp_after` (#7) | `statusTimestampAfter` | `google.protobuf.Timestamp` | not annotated REQUIRED | Filter tasks which have a status updated after the provided timestamp in ISO 8601 format (e.g., "2023-10-27T10:00:00Z"). Only tasks with a status timestamp time greater than or equal to this value will be returned. | [proto L694-L696] |
| `include_artifacts` (#8) | `includeArtifacts` | `bool` | optional (explicit presence) | Whether to include artifacts in the returned tasks. Defaults to false to reduce payload size. | [proto L697-L699] |

- `ListTasksRequest.page_size` tiene valores por defecto y límites solo en el comentario: "If unspecified, at most 50 tasks will be returned. The minimum value is 1. The maximum value is 100." [proto L683-L687]
- `statusTimestampAfter` se llama `after`, pero el comentario del proto hace el límite inclusivo: "Only tasks with a status timestamp time greater than or equal to this value will be returned." [proto L694-L696]

- Comentario del mensaje proto `ListTasksResponse`: "Result object for `ListTasks` method containing an array of tasks and pagination information." [proto L702-L703]

| campo proto (#) | nombre JSON | tipo | presencia | significado (comentario del proto) | cita |
|---|---|---|---|---|---|
| `tasks` (#1) | `tasks` | `repeated Task` | REQUIRED | Array of tasks matching the specified criteria. | [proto L704-L705] |
| `next_page_token` (#2) | `nextPageToken` | `string` | REQUIRED | A token to retrieve the next page of results, or empty if there are no more results in the list. | [proto L706-L707] |
| `page_size` (#3) | `pageSize` | `int32` | REQUIRED | The page size used for this response. | [proto L708-L709] |
| `total_size` (#4) | `totalSize` | `int32` | REQUIRED | Total number of tasks available (before pagination). | [proto L710-L711] |

- Los cuatro miembros son REQUIRED, incluidos `nextPageToken` (cadena vacía en la última página), `pageSize` ("The page size used for this response.") y `totalSize` ("Total number of tasks available (before pagination)."). [proto L704-L711] [spec §3.1.4, L246]

- Comentario del mensaje proto `CancelTaskRequest`: "Represents a request for the `CancelTask` method." [proto L714-L715]

| campo proto (#) | nombre JSON | tipo | presencia | significado (comentario del proto) | cita |
|---|---|---|---|---|---|
| `tenant` (#1) | `tenant` | `string` | not annotated REQUIRED | Optional. Opaque routing identifier. Must match the `tenant` value from the selected `AgentInterface` in the Agent Card when that field is set. | [proto L716-L718] |
| `id` (#2) | `id` | `string` | REQUIRED | The resource ID of the task to cancel. | [proto L719-L720] |
| `metadata` (#3) | `metadata` | `google.protobuf.Struct` | not annotated REQUIRED | A flexible key-value map for passing additional context or parameters. | [proto L721-L722] |

- Comentario del mensaje proto `SubscribeToTaskRequest`: "Represents a request for the `SubscribeToTask` method." [proto L747-L748]

| campo proto (#) | nombre JSON | tipo | presencia | significado (comentario del proto) | cita |
|---|---|---|---|---|---|
| `tenant` (#1) | `tenant` | `string` | not annotated REQUIRED | Optional. Opaque routing identifier. Must match the `tenant` value from the selected `AgentInterface` in the Agent Card when that field is set. | [proto L749-L751] |
| `id` (#2) | `id` | `string` | REQUIRED | The resource ID of the task to subscribe to. | [proto L752-L753] |

- Comentario del mensaje proto `GetTaskPushNotificationConfigRequest`: "Represents a request for the `GetTaskPushNotificationConfig` method." [proto L725-L726]

| campo proto (#) | nombre JSON | tipo | presencia | significado (comentario del proto) | cita |
|---|---|---|---|---|---|
| `tenant` (#1) | `tenant` | `string` | not annotated REQUIRED | Optional. Opaque routing identifier. Must match the `tenant` value from the selected `AgentInterface` in the Agent Card when that field is set. | [proto L727-L729] |
| `task_id` (#2) | `taskId` | `string` | REQUIRED | The parent task resource ID. | [proto L730-L731] |
| `id` (#3) | `id` | `string` | REQUIRED | The resource ID of the configuration to retrieve. | [proto L732-L733] |

- Comentario del mensaje proto `DeleteTaskPushNotificationConfigRequest`: "Represents a request for the `DeleteTaskPushNotificationConfig` method." [proto L736-L737]

| campo proto (#) | nombre JSON | tipo | presencia | significado (comentario del proto) | cita |
|---|---|---|---|---|---|
| `tenant` (#1) | `tenant` | `string` | not annotated REQUIRED | Optional. Opaque routing identifier. Must match the `tenant` value from the selected `AgentInterface` in the Agent Card when that field is set. | [proto L738-L740] |
| `task_id` (#2) | `taskId` | `string` | REQUIRED | The parent task resource ID. | [proto L741-L742] |
| `id` (#3) | `id` | `string` | REQUIRED | The resource ID of the configuration to delete. | [proto L743-L744] |

- Comentario del mensaje proto `ListTaskPushNotificationConfigsRequest`: "Represents a request for the `ListTaskPushNotificationConfigs` method." [proto L756-L757]

| campo proto (#) | nombre JSON | tipo | presencia | significado (comentario del proto) | cita |
|---|---|---|---|---|---|
| `tenant` (#4) | `tenant` | `string` | not annotated REQUIRED | Optional. Opaque routing identifier. Must match the `tenant` value from the selected `AgentInterface` in the Agent Card when that field is set. | [proto L758-L760] |
| `task_id` (#1) | `taskId` | `string` | REQUIRED | The parent task resource ID. | [proto L761-L762] |
| `page_size` (#2) | `pageSize` | `int32` | not annotated REQUIRED | The maximum number of configurations to return. | [proto L764-L765] |
| `page_token` (#3) | `pageToken` | `string` | not annotated REQUIRED | A page token received from a previous `ListTaskPushNotificationConfigsRequest` call. | [proto L767-L768] |

- Rareza de compatibilidad de cable: en esta petición `tenant` es el campo número 4 (es el número 1 en todos los demás mensajes de petición), mientras que `task_id` es 1, `page_size` es 2 y `page_token` es 3. Una entrada relacionada del CHANGELOG cubre otro mensaje: "Adjust field number for `ListTasksRequest.tenant` to prevent missing number". [proto L756-L769] [changelog, L63]
- `ListTaskPushNotificationConfigsRequest.page_size` es un `int32` simple (sin `optional`, sin valor por defecto ni máximo declarados), a diferencia de `ListTasksRequest.page_size`. [proto L764-L765] [proto L683-L687]

- Proto message `ListTaskPushNotificationConfigsResponse` comment: "Represents a successful response for the `ListTaskPushNotificationConfigs` method." [proto L804-L806]

| campo proto (#) | nombre JSON | tipo | presencia | significado (comentario del proto) | cita |
|---|---|---|---|---|---|
| `configs` (#1) | `configs` | `repeated TaskPushNotificationConfig` | not annotated REQUIRED | The list of push notification configurations. | [proto L807-L808] |
| `next_page_token` (#2) | `nextPageToken` | `string` | not annotated REQUIRED | A token to retrieve the next page of results, or empty if there are no more results in the list. | [proto L809-L810] |

- A diferencia de `ListTasksResponse`, la respuesta de listado de configuraciones no marca nada como REQUIRED: `configs` y `nextPageToken` están ambos sin anotar. [proto L806-L811]

- Proto message `GetExtendedAgentCardRequest` comment: "Represents a request for the `GetExtendedAgentCard` method." [proto L771-L772]

| campo proto (#) | nombre JSON | tipo | presencia | significado (comentario del proto) | cita |
|---|---|---|---|---|---|
| `tenant` (#1) | `tenant` | `string` | not annotated REQUIRED | Optional. Opaque routing identifier. Must match the `tenant` value from the selected `AgentInterface` in the Agent Card when that field is set. | [proto L773-L775] |

### 2.8 Mapeo de RPC a mensaje, y nombres que no existen en v1.0.1

| RPC (`A2AService`) | mensaje de petición | mensaje de respuesta | streaming | cita |
|---|---|---|---|---|
| `SendMessage` | `SendMessageRequest` | `SendMessageResponse` | unary | [proto L21] |
| `SendStreamingMessage` | `SendMessageRequest` | `StreamResponse` | server streaming | [proto L33] |
| `GetTask` | `GetTaskRequest` | `Task` | unary | [proto L45] |
| `ListTasks` | `ListTasksRequest` | `ListTasksResponse` | unary | [proto L55] |
| `CancelTask` | `CancelTaskRequest` | `Task` | unary | [proto L64] |
| `SubscribeToTask` | `SubscribeToTaskRequest` | `StreamResponse` | server streaming | [proto L76] |
| `CreateTaskPushNotificationConfig` | `TaskPushNotificationConfig` | `TaskPushNotificationConfig` | unary | [proto L90] |
| `GetTaskPushNotificationConfig` | `GetTaskPushNotificationConfigRequest` | `TaskPushNotificationConfig` | unary | [proto L102] |
| `ListTaskPushNotificationConfigs` | `ListTaskPushNotificationConfigsRequest` | `ListTaskPushNotificationConfigsResponse` | unary | [proto L112] |
| `GetExtendedAgentCard` | `GetExtendedAgentCardRequest` | `AgentCard` | unary | [proto L122] |
| `DeleteTaskPushNotificationConfig` | `DeleteTaskPushNotificationConfigRequest` | `google.protobuf.Empty` | unary | [proto L131] |

- El RPC de creación toma directamente el mensaje de recurso; no hay ningún mensaje `CreateTaskPushNotificationConfigRequest` en el proto, aunque la prosa de §10.4.7 y el Apéndice A nombra uno. La macro de prosa correspondiente imprime un error en la documentación construida. [proto L90] [spec §10.4.7, L2623] [spec §A, L3364] [macros, L71-L73]
- Nombres que aparecen en la prosa, en las guías o en material antiguo pero que no existen como tipos o campos del proto en v1.0.1 (no los uses en el manual): `PushNotificationConfig`, `CreateTaskPushNotificationConfigRequest`, `TextPart`, `FilePart`, `DataPart`, the `kind` discriminator, `TaskStatusUpdateEvent.final`, `Task.createdAt`, `Task.lastModified`, `TaskArtifactUpdateEvent.index`, `AgentCard.url`, `AgentCard.protocolVersion`, `AgentCard.preferredTransport`, `AgentCard.additionalInterfaces`, `AgentCard.supportsAuthenticatedExtendedCard`, `AgentCard.security`. [proto L142-L811] [doc whats-new-v1.md, L384-L388] [doc whats-new-v1.md, L86]
- Renombrados de legado a actual que la spec lista en el Apéndice A: `MessageSendParams` to `SendMessageRequest`, `SendMessageSuccessResponse` to `SendMessageResponse`, `SendStreamingMessageSuccessResponse` to `StreamResponse`, `SetTaskPushNotificationConfigRequest` to `CreateTaskPushNotificationConfigRequest`, `ListTaskPushNotificationConfigSuccessResponse` to `ListTaskPushNotificationConfigsResponse`, `GetAuthenticatedExtendedCardRequest` to `GetExtendedAgentCardRequest`. [spec §A, L3359-L3366]


## 3. Operaciones

Las operaciones se definen de forma independiente del binding en §3 y se mapean a los tres bindings estándar en §9 (JSON-RPC), §10 (gRPC) y §11 (HTTP+JSON/REST). Hay once operaciones: seis de mensaje y tarea (send, send streaming, get, list, cancel, subscribe), cuatro de configuración push (create, get, list, delete) y una de tarjeta extendida. No existe una operación separada «get public Agent Card»: la tarjeta pública es un simple GET HTTP (sección 8). Fíjate en la propia advertencia de la spec de que toda llamada está sujeta a autorización: "Servers **MUST** implement authorization checks on every A2A Protocol Operations request". [proto L19-L140] [spec §13.1, L3079]

### 3.0 Nombres exactos de operación en cada binding

| Operación | `method` de JSON-RPC | `rpc` de gRPC (servicio `A2AService`) | HTTP+JSON según el `google.api.http` del proto (normativo) | HTTP+JSON según la prosa (§5.3, §11.3) | cita |
|---|---|---|---|---|---|
| Enviar mensaje | `SendMessage` | `SendMessage` | `POST /message:send`, body `*`; also `POST /{tenant}/message:send` | `POST /message:send` | [spec §5.3, L1164] [proto L21-L30] [spec §11.3.1, L2787] |
| Enviar mensaje en streaming | `SendStreamingMessage` | `SendStreamingMessage` (server streaming) | `POST /message:stream`, body `*`; also `POST /{tenant}/message:stream` | `POST /message:stream` | [spec §5.3, L1165] [proto L33-L42] [spec §11.3.1, L2788] |
| Obtener tarea | `GetTask` | `GetTask` | `GET /tasks/{id=*}`; also `GET /{tenant}/tasks/{id=*}` | `GET /tasks/{id}` | [spec §5.3, L1166] [proto L45-L53] [spec §11.3.2, L2792] |
| Listar tareas | `ListTasks` | `ListTasks` | `GET /tasks`; also `GET /{tenant}/tasks` | `GET /tasks` | [spec §5.3, L1167] [proto L55-L62] [spec §11.3.2, L2793] |
| Cancelar tarea | `CancelTask` | `CancelTask` | `POST /tasks/{id=*}:cancel`, body `*`; also `POST /{tenant}/tasks/{id=*}:cancel` | `POST /tasks/{id}:cancel` | [spec §5.3, L1168] [proto L64-L73] [spec §11.3.2, L2794] |
| Suscribirse a una tarea | `SubscribeToTask` | `SubscribeToTask` (server streaming) | **`GET /tasks/{id=*}:subscribe`**; also `GET /{tenant}/tasks/{id=*}:subscribe` | **`POST /tasks/{id}:subscribe`** | [spec §5.3, L1169] [proto L76-L83] [spec §11.3.2, L2795] |
| Crear configuración de push notification | `CreateTaskPushNotificationConfig` | `CreateTaskPushNotificationConfig` | `POST /tasks/{task_id=*}/pushNotificationConfigs`, body `*`; también con `/{tenant}` de prefijo | `POST /tasks/{id}/pushNotificationConfigs` | [spec §5.3, L1170] [proto L90-L100] [spec §11.3.3, L2799] |
| Obtener configuración de push notification | `GetTaskPushNotificationConfig` | `GetTaskPushNotificationConfig` | `GET /tasks/{task_id=*}/pushNotificationConfigs/{id=*}`; también con `/{tenant}` de prefijo | `GET /tasks/{id}/pushNotificationConfigs/{configId}` | [spec §5.3, L1171] [proto L102-L110] [spec §11.3.3, L2800] |
| Listar configuraciones de push notification | `ListTaskPushNotificationConfigs` | `ListTaskPushNotificationConfigs` | `GET /tasks/{task_id=*}/pushNotificationConfigs`; también con `/{tenant}` de prefijo | `GET /tasks/{id}/pushNotificationConfigs` | [spec §5.3, L1172] [proto L112-L120] [spec §11.3.3, L2801] |
| Borrar configuración de push notification | `DeleteTaskPushNotificationConfig` | `DeleteTaskPushNotificationConfig` | `DELETE /tasks/{task_id=*}/pushNotificationConfigs/{id=*}`; también con `/{tenant}` de prefijo | `DELETE /tasks/{id}/pushNotificationConfigs/{configId}` | [spec §5.3, L1173] [proto L131-L139] [spec §11.3.3, L2802] |
| Obtener tarjeta de agente extendida | `GetExtendedAgentCard` | `GetExtendedAgentCard` | `GET /extendedAgentCard`; also `GET /{tenant}/extendedAgentCard` | `GET /extendedAgentCard` | [spec §5.3, L1174] [proto L122-L129] [spec §11.3.4, L2806] |

- Los nombres de método JSON-RPC son los de gRPC: "Method Naming: PascalCase method names matching gRPC conventions (e.g., `SendMessage`, `GetTask`)". Los nombres con barra de v0.3 (`message/send`, `tasks/get`, `tasks/resubscribe`, `agent/getAuthenticatedExtendedCard`) ya no existen. La plantilla de §9.3 todavía muestra `"method": "category/action"`, que es un marcador obsoleto. [spec §9.1, L2237] [spec §9.3, L2276] [doc whats-new-v1.md, L48-L132]
- El mapeo HTTP+JSON tiene dos descripciones independientes. Las anotaciones `google.api.http` del proto son el único sitio que define las variantes `/{tenant}/...`, y dicen que `SubscribeToTask` es un `GET`. La prosa de §5.3 y §11.3.2 dice `POST /tasks/{id}:subscribe` y nunca menciona rutas con prefijo de tenant. Para una implementación de v1.0.1, sigue el proto para el conjunto de rutas y marca el verbo de Subscribe como defecto no resuelto de la spec; un servidor tolerante puede aceptar ambos verbos. [proto L76-L83] [spec §5.3, L1169] [spec §11.3.2, L2795]
- Los nombres de variable de ruta difieren entre las dos descripciones: el proto liga el id de tarea en las rutas de tarea como `{id=*}` pero como `{task_id=*}` en las rutas de configuración push, y el id de configuración como `{id=*}`; la prosa usa `{id}` para la tarea y `{configId}` para la configuración. Ambas describen las mismas formas de URL. [proto L47] [proto L92] [proto L104] [spec §11.3.3, L2799-L2802]
- Las rutas URL de v1.0 no llevan prefijo `/v1`: "Removed `/v1` prefix from HTTP+JSON URL paths", "Version can be part of the base url if required by agent owner". [doc whats-new-v1.md, L201-L203]
- Los verbos personalizados usan un sufijo de dos puntos (`:send`, `:stream`, `:cancel`, `:subscribe`) en las rutas del proto. La spec dice que el binding gRPC usa las directrices de API "to simplify gRPC to HTTP mapping". [proto L22-L29] [spec §10, L2507]
- La spec abstracta indica qué operaciones existen además como métodos en cada binding: las once son obligatorias en todos los bindings estándar (derivado de §5.1 y de la tabla de §5.3), y un binding personalizado debe "Implement All Core Operations". [spec §5.3, L1162-L1174] [spec §12.1, L2983]
- En las rutas GET y DELETE, los parámetros de petición viajan como parámetros de ruta o de consulta con nombre camelCase (`contextId`, `pageSize`, `pageToken`, `historyLength`, `taskId`), los booleanos como `true`/`false`, los enums por su valor de cadena y las marcas de tiempo en ISO 8601; "Nested Objects: Not supported in query parameters". [spec §11.5, L2853-L2894]
- Las peticiones JSON-RPC son POST de un sobre JSON-RPC 2.0 con `jsonrpc`, `id`, `method`, `params`; `params` es el mensaje de petición del proto (por ejemplo `{"id": "task-uuid", "historyLength": 10}` para `GetTask`) y `GetExtendedAgentCard` se envía sin `params`. [spec §9.3, L2270-L2279] [spec §9.4.3, L2338-L2347] [spec §9.4.8, L2423-L2428]
- El binding JSON-RPC no dice nada sobre peticiones por lotes ni notificaciones (peticiones sin `id`). SPEC SILENT. [spec §9.3, L2268-L2279]

### 3.1 SendMessage

- Propósito: "The primary operation for initiating agent interactions. Clients send a message to an agent and receive either a task that tracks the processing or a direct response message." [spec §3.1.1, L161]
- Entrada: `SendMessageRequest` (`message` REQUIRED; `configuration`, `metadata` y `tenant` opcionales). Salida: `SendMessageResponse`, un `oneof` de `task` o `message`, así que en el cable llega `{"task": {...}}` o `{"message": {...}}`. [spec §3.1.1, L163-L170] [proto L648-L658] [proto L779-L787] [spec §9.4.1, L2306-L2311]
- Errores que lista la operación: `ContentTypeNotSupportedError` (un tipo de medio de las partes de la petición no está soportado), `UnsupportedOperationError` (mensaje enviado a una tarea en estado terminal) y `TaskNotFoundError` (el id de tarea no existe o no es accesible). También aplican los errores de versión y de extensión (secciones 7 y 9). [spec §3.1.1, L172-L176]
- Que devuelva Task o Message lo elige el agente, sin regla de selección: "The agent MAY create a new `Task` to process the provided message asynchronously or MAY return a direct `Message` response for simple interactions." [spec §3.1.1, L180]
- El mismo párrafo también dice "The operation MUST return immediately with either task information or response message." Eso contradice el valor por defecto bloqueante que se enuncia en §3.2.2 y en el proto. Criterio: el proto y §3.2.2 coinciden en que por defecto se espera, y el CHANGELOG registra una corrección sobre llamadas bloqueantes ("Clarify blocking calls return on interrupted states"), así que trata la frase de §3.1.1 como obsoleta. [spec §3.1.1, L180] [spec §3.2.2, L446] [proto L155-L160] [changelog, L47]
- Bloqueante (por defecto, `returnImmediately` falso o sin definir): "The operation MUST wait until the task reaches a terminal state (`TASK_STATE_COMPLETED`, `TASK_STATE_FAILED`, `TASK_STATE_CANCELED`, `TASK_STATE_REJECTED`) or an interrupted state (`TASK_STATE_INPUT_REQUIRED`, `TASK_STATE_AUTH_REQUIRED`) before returning. The response MUST include the latest task state with all artifacts and status information." [spec §3.2.2, L446]
- Comportamiento al volver de un estado interrumpido: una llamada bloqueante regresa en cuanto la tarea está en `TASK_STATE_INPUT_REQUIRED` o `TASK_STATE_AUTH_REQUIRED`; no sigue esperando a una persona. El cliente continúa después enviando otro mensaje con el mismo `taskId` (y `contextId`). El comentario del proto dice lo mismo: "MUST wait until the task reaches a terminal (`COMPLETED`, `FAILED`, `CANCELED`, `REJECTED`) or interrupted (`INPUT_REQUIRED`, `AUTH_REQUIRED`) state before returning." [spec §3.2.2, L446] [spec §3.4.3, L632-L633] [proto L157-L159]
- No bloqueante (`returnImmediately: true`): "The operation MUST return immediately after creating the task, even if processing is still in progress. The returned task will have an in-progress state (e.g., `TASK_STATE_WORKING`, `TASK_STATE_INPUT_REQUIRED`)." Quien llama debe entonces sondear, suscribirse o usar notificaciones push. [spec §3.2.2, L448]
- `returnImmediately` "has no effect" cuando el agente responde con un `Message` directo, en operaciones de streaming o sobre configuraciones push ya configuradas. [spec §3.2.2, L450-L454]
- SendMessage puede ser idempotente: "Send Message operations MAY be idempotent. Agents may utilize the messageId to detect duplicate messages." [spec §3.3.1, L495]
- Continuar el trabajo: un `taskId` en el mensaje "MUST reference an existing task", si no, `TaskNotFoundError`; un mensaje a una tarea terminal produce `UnsupportedOperationError`. Detalles en la sección 4. [spec §3.4.2, L613-L614] [spec §3.1.1, L175]
- `acceptedOutputModes` es indicativo: "A list of media types the client is prepared to accept for response parts. Agents SHOULD use this to tailor their output." Una parte de petición que el agente no puede manejar produce `ContentTypeNotSupportedError`. [proto L144-L146] [spec §3.1.1, L174]
- `configuration.taskPushNotificationConfig` registra un webhook en la misma llamada; su `taskId` "should be empty when sending this configuration in a `SendMessage` request". [proto L147-L149] [spec §6.6, L1642-L1650]
- `configuration.historyLength` limita el historial de la tarea devuelta (sección 3.12). [proto L150-L154]

### 3.2 SendStreamingMessage

- Propósito: "Similar to Send Message but with real-time streaming of updates during processing." Misma entrada (`SendMessageRequest`); la salida es un flujo de objetos `StreamResponse`. [spec §3.1.2, L184-L195] [proto L33]
- Errores: `UnsupportedOperationError` cuando el streaming no está soportado o la tarea destino es terminal, `ContentTypeNotSupportedError`, `TaskNotFoundError`. [spec §3.1.2, L197-L202]
- Regla de forma del flujo: "The operation MUST establish a streaming connection for real-time updates. The stream MUST follow one of these patterns:" un flujo solo de Message ("exactly one `Message` object and then close immediately") o un flujo de ciclo de vida de Task ("MUST begin with the Task object, followed by zero or more" eventos de estado o de artefacto). [spec §3.1.2, L206-L210]
- "The implementation MUST provide immediate feedback on progress and intermediate results." [spec §3.1.2, L212]
- Requiere `capabilities.streaming`; si no, `UnsupportedOperationError`. La sección 5 cubre la terminación del flujo, que la spec enuncia de forma inconsistente. [spec §3.3.4, L574]

### 3.3 GetTask

- Propósito: recuperar "the current state (including status, artifacts, and optionally history) of a previously initiated task", típicamente para sondear, "or for fetching the final state of a task after being notified via a push notification or after a stream has ended". [spec §3.1.3, L216]
- Entrada `GetTaskRequest`: `id` REQUIRED, `historyLength` y `tenant` opcionales. Salida: `Task`. Error: `TaskNotFoundError` ("The task ID does not exist or is not accessible."). [spec §3.1.3, L218-L230] [proto L661-L672]
- Forma REST: `GET /tasks/{id}?historyLength=10`. Forma JSON-RPC: `{"method": "GetTask", "params": {"id": "task-uuid", "historyLength": 10}}`. [spec §11.5, L2879] [spec §9.4.3, L2338-L2347]
- Autorización: el servidor "MUST verify the authenticated client has access to the requested task". [spec §13.1, L3092]

### 3.4 ListTasks

- Propósito: "Retrieves a list of tasks with optional filtering and pagination capabilities." Entrada `ListTasksRequest` (`contextId`, `status`, `pageSize`, `pageToken`, `historyLength`, `statusTimestampAfter`, `includeArtifacts`, `tenant`); salida `ListTasksResponse`; "None specific to this operation beyond standard protocol errors." [spec §3.1.4, L234-L250] [proto L675-L712]
- Artefactos: "When `includeArtifacts` is false (the default), the artifacts field MUST be omitted entirely from each Task object in the response. The field should not be present as an empty array or null value." [spec §3.1.4, L240]
- Paginación: "The `nextPageToken` field MUST always be present in the response. When there are no more results to retrieve (i.e., this is the final page), the field MUST be set to an empty string (\"\")." [spec §3.1.4, L246]
- "The operation MUST return only tasks visible to the authenticated client and MUST use cursor-based pagination for performance and consistency. Tasks MUST be sorted by last update time in descending order." La clave de ordenación se repite como la marca de tiempo de estado: "Implementations MUST return tasks sorted by their status timestamp time in descending order (most recently updated tasks first)." [spec §3.1.4, L254] [spec §3.1.4, L262]
- La spec eligió paginación por cursor en vez de por desplazamiento a propósito ("Cursor-based pagination avoids the \"deep pagination problem\""), y los tokens son opacos para el cliente (el token de ejemplo es la cadena `base64-encoded-cursor-token`). [spec §3.1.4, L258] [spec §6.5, L1563]
- Tamaño de página: por defecto 50, mínimo 1, máximo 100 (comentario del proto). El ejemplo de validación de la spec devuelve un error para `pageSize=150` con el mensaje "Must be between 1 and 100 inclusive, got 150". [proto L683-L687] [spec §6.5, L1606]
- El alcance de autorización se aplica incluso sin filtros: "Even when `contextId` or other filter parameters are not specified in requests, implementations **MUST** scope results to the caller's authorized access boundaries". [spec §13.1, L3081]

### 3.5 CancelTask

- Propósito: "Requests the cancellation of an ongoing task. The server will attempt to cancel the task, but success is not guaranteed (e.g., the task might have already completed or failed, or cancellation might not be supported at its current stage)." [spec §3.1.5, L266]
- Entrada `CancelTaskRequest` (`id` REQUIRED, `metadata` y `tenant` opcionales). Salida: la `Task` actualizada "with cancellation status". [spec §3.1.5, L268-L274] [proto L715-L723]
- Errores: `TaskNotCancelableError` ("The task is not in a cancelable state (e.g., already completed, failed, or canceled).") y `TaskNotFoundError`. [spec §3.1.5, L276-L279]
- Frase de comportamiento: "The operation attempts to cancel the specified task and returns its updated state." SPEC SILENT sobre qué estados no terminales son cancelables (por ejemplo si `TASK_STATE_INPUT_REQUIRED` lo es) y sobre si la tarea devuelta ya está en `TASK_STATE_CANCELED`. [spec §3.1.5, L283]
- Enunciado de idempotencia y su salvedad: "Cancel Task operations are idempotent - multiple cancellation requests have the same effect. A duplicate cancellation request MAY return `TaskNotFoundError` if the task has already been canceled and purged." Esto encaja mal con que `TaskNotCancelableError` liste "canceled" como estado no cancelable; la spec no dice qué error recibe un segundo cancel de una tarea `CANCELED`. [spec §3.3.1, L496] [spec §3.1.5, L278]

### 3.6 SubscribeToTask

- Propósito: "Establishes a streaming connection to receive updates for an existing task." Entrada `SubscribeToTaskRequest` (`id` REQUIRED, `tenant`). Salida: un flujo cuyo primer evento es la `Task` actual, seguido de eventos de actualización de estado y de artefacto. [spec §3.1.6, L289-L299] [proto L748-L754]
- Regla del primer evento: "The operation MUST return a `Task` object as the first event in the stream, representing the current state of the task at the time of subscription. This prevents a potential loss of information between a call to `GetTask` and calling `SubscribeToTask`." [spec §3.1.6, L311]
- Terminación: "The stream MUST terminate when the task reaches a terminal state (`TASK_STATE_COMPLETED`, `TASK_STATE_FAILED`, `TASK_STATE_CANCELED`, `TASK_STATE_REJECTED`)." [spec §3.1.6, L309]
- Errores: `UnsupportedOperationError` si el streaming no está soportado, `TaskNotFoundError`, y `UnsupportedOperationError` "if the task is already in a terminal state" (el proto y §9.4.6 y §10.4.6 lo repiten). Así que suscribirse a una tarea terminada es un error, no un flujo vacío. [spec §3.1.6, L301-L305] [proto L74-L75] [spec §9.4.6, L2408] [spec §10.4.6, L2609]
- Es el reemplazo en v1.0 de `tasks/resubscribe` de v0.3. Úsalo para reconexiones y usa `GetTask` cuando el flujo ya está cerrado. [doc whats-new-v1.md, L132-L144]
- Se permiten varias suscripciones concurrentes a una misma tarea (sección 5.3). [spec §3.5.2, L687-L694]

### 3.7 CreateTaskPushNotificationConfig

- Propósito: "Creates a push notification configuration for a task to receive asynchronous updates via webhook." La entrada es el propio mensaje `TaskPushNotificationConfig`; la salida es la configuración creada "with assigned ID". [spec §3.1.7, L318-L326] [proto L90]
- Errores: `PushNotificationNotSupportedError` y `TaskNotFoundError`. [spec §3.1.7, L328-L331]
- Reglas: "The operation MUST establish a webhook endpoint for task update notifications." Las actualizaciones se envían como POST HTTP con cargas `StreamResponse`. "The configuration MUST persist until task completion or explicit deletion." [spec §3.1.7, L335]
- Condicionada por `capabilities.pushNotifications`. [spec §3.3.4, L573]

### 3.8 GetTaskPushNotificationConfig

- Entrada `GetTaskPushNotificationConfigRequest` (`taskId` e `id` ambos REQUIRED); salida `TaskPushNotificationConfig`. [spec §3.1.8, L343-L351] [proto L726-L734]
- Errores: `PushNotificationNotSupportedError`, y `TaskNotFoundError` para "The push notification configuration does not exist." (no hay un error separado de configuración no encontrada). [spec §3.1.8, L353-L356]
- "The operation MUST return configuration details including webhook URL and notification settings. The operation MUST fail if the configuration does not exist or the client lacks access." [spec §3.1.8, L360]

### 3.9 ListTaskPushNotificationConfigs

- Entrada `ListTaskPushNotificationConfigsRequest` (`taskId` REQUIRED, `pageSize`, `pageToken`); salida `ListTaskPushNotificationConfigsResponse` (`configs`, `nextPageToken`). [spec §3.1.9, L364-L372] [proto L757-L769] [proto L806-L811]
- "The operation MUST return all active push notification configurations for the specified task and MAY support pagination for tasks with many configurations." [spec §3.1.9, L381]
- Errores: `PushNotificationNotSupportedError`, `TaskNotFoundError`. [spec §3.1.9, L374-L377]

### 3.10 DeleteTaskPushNotificationConfig

- Entrada `DeleteTaskPushNotificationConfigRequest` (`taskId` e `id` REQUIRED); salida "Confirmation of deletion (implementation-specific)", que en gRPC es `google.protobuf.Empty`. [spec §3.1.10, L385-L393] [proto L131]
- "The operation MUST permanently remove the specified push notification configuration. No further notifications will be sent to the configured webhook after deletion. This operation MUST be idempotent - multiple deletions of the same config have the same effect." [spec §3.1.10, L402]
- Errores: `PushNotificationNotSupportedError`, `TaskNotFoundError` ("The task ID does not exist."). [spec §3.1.10, L395-L398]
- SPEC SILENT sobre el cuerpo de resultado JSON-RPC y el cuerpo de respuesta REST de un delete (gRPC devuelve `Empty`). [spec §9.4.7, L2410-L2415]

### 3.11 GetExtendedAgentCard

- Propósito: "Retrieves a potentially more detailed version of the Agent Card after the client has authenticated. This endpoint is available only if `AgentCard.capabilities.extendedAgentCard` is `true`." Entrada `GetExtendedAgentCardRequest` (solo `tenant`); salida un `AgentCard` completo. [spec §3.1.11, L406-L414] [proto L772-L776]
- Errores: `UnsupportedOperationError` ("The agent does not support authenticated extended cards") y `ExtendedAgentCardNotConfiguredError` ("The agent declares support but does not have an extended agent card configured."). [spec §3.1.11, L416-L419]
- Autenticación: "The client MUST authenticate the request using one of the schemes declared in the public `AgentCard.securitySchemes` and `AgentCard.security` fields." El segundo nombre de campo es incorrecto (el campo del proto es `securityRequirements`). [spec §3.1.11, L423] [proto L380-L383]
- "Card Replacement: Clients retrieving this extended card SHOULD replace their cached public Agent Card with the content received from this endpoint for the duration of their authenticated session or until the card's version changes." [spec §3.1.11, L425]
- La tarjeta extendida "MAY return different details based on client authentication level, including additional skills, capabilities, or configuration not available in the public Agent Card." [spec §3.1.11, L424]
- Ejemplo resuelto de la spec: obtén la tarjeta pública con `GET /.well-known/agent-card.json`, comprueba `capabilities.extendedAgentCard: true`, consigue credenciales fuera de banda y luego haz `GET /extendedAgentCard` con `Authorization: Bearer ...`. [spec §6.9, L1823-L1857]

### 3.12 Parámetros compartidos por varias operaciones

- Semántica de `historyLength` (§3.2.4): "Unset/undefined: No limit imposed; server returns its default amount of history (implementation-defined, may be all history)"; "0: No history should be returned; the `history` field SHOULD be omitted"; "> 0: Return at most this many recent messages from the task's history". [spec §3.2.4, L469-L471]
- El proto enuncia el mismo límite en el servidor: "The server MUST NOT return more messages than the provided value, but MAY apply a lower limit." y "An unset value means the client does not impose any limit." (`GetTaskRequest.history_length`, `SendMessageConfiguration.history_length`, `ListTasksRequest.history_length`, que solo dice "The maximum number of messages to include in each task's history."). [proto L150-L154] [proto L667-L671] [proto L692-L693]
- Ejemplo REST de un valor inválido: la muestra de validación de la spec rechaza `historyLength=-5` con "Must be non-negative integer, got -5". [spec §6.5, L1610]
- `metadata`: "A flexible key-value map for passing additional context or parameters with operations." Existe en `SendMessageRequest` y `CancelTaskRequest` (no en `GetTaskRequest` ni `ListTasksRequest`). [spec §3.2.5, L475] [proto L656-L657] [proto L721-L722]
- Los parámetros de servicio (`A2A-Version`, `A2A-Extensions`) son pares clave-valor con alcance de petición que transporta el binding, cubiertos en la sección 9. [spec §3.2.6, L479]
- Condicionamiento por capacidad de las operaciones: las operaciones de configuración push necesitan `pushNotifications`; `SendStreamingMessage` y `SubscribeToTask` necesitan `streaming`; `GetExtendedAgentCard` necesita `extendedAgentCard`. El error que hay que devolver en cada caso está en la sección 7. [spec §3.3.4, L573-L575]
- Todas las operaciones de tarea exigen comprobaciones de acceso: "Task-related operations (Cancel, Subscribe, Push Notification Config): **MUST** verify the client has appropriate access rights according to the agent's authorization model". [spec §13.1, L3093]
- Modelo asíncrono: "Operations return immediately with either" objetos `Task` o `Message`, "and when a Task is returned, processing continues in the background." Esta frase también es incoherente con el valor por defecto bloqueante (ver 3.1) salvo que se fije `returnImmediately`. [spec §3.3.3, L567]

### 3.13 Ejemplos de cable construidos (formas de v1.0, todos los miembros REQUIRED presentes)

Las propias muestras de la spec omiten miembros REQUIRED y contienen errores de JSON en algunos sitios (sección 12.2 D23 y D24), así que los ejemplos de abajo se arman a partir de los nombres de campo del proto, la regla de nombres JSON y las reglas de binding anteriores. Son construidos, no citados. Los ids y tokens son marcadores.

- Envío bloqueante HTTP+JSON (modo de ejecución por defecto) y su respuesta de tarea completada. [proto L648-L658] [spec §3.2.2, L446] [spec §11.1, L2750]

```http
POST /message:send HTTP/1.1
Host: agent.example.com
Content-Type: application/a2a+json
A2A-Version: 1.0
Authorization: Bearer <token>

{"message": {"messageId": "m-1", "role": "ROLE_USER", "parts": [{"text": "What is the weather today?"}]}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/a2a+json

{"task": {"id": "t-1", "contextId": "c-1", "status": {"state": "TASK_STATE_COMPLETED"},
  "artifacts": [{"artifactId": "a-1", "parts": [{"text": "Sunny, 75F"}]}]}}
```

- Envío no bloqueante JSON-RPC: el objeto `params` es el `SendMessageRequest`, el nombre del método es `SendMessage`, el tipo de contenido es `application/json` y la versión va en una cabecera. [spec §9.2, L2242-L2266] [spec §9.1, L2236] [spec §3.2.2, L448]

```http
POST /a2a HTTP/1.1
Host: agent.example.com
Content-Type: application/json
A2A-Version: 1.0
Authorization: Bearer <token>

{"jsonrpc": "2.0", "id": 1, "method": "SendMessage",
 "params": {"message": {"messageId": "m-2", "role": "ROLE_USER", "parts": [{"text": "Run the report"}]},
            "configuration": {"returnImmediately": true, "historyLength": 0}}}
```

- Continuar una tarea interrumpida: la misma llamada con el `taskId` que emitió el servidor (y `contextId`, o omítelo para que el servidor lo infiera). [spec §3.4.3, L625-L633] [proto L254-L259]

```json
{"message": {"messageId": "m-3", "taskId": "t-1", "contextId": "c-1", "role": "ROLE_USER",
             "parts": [{"text": "From San Francisco to New York"}]}}
```

- Streaming sobre HTTP+JSON: `POST /message:stream` devuelve `text/event-stream`; cada línea `data:` es un `StreamResponse` desnudo; el primer elemento es la `Task`; los eventos de estado y de artefacto llevan `taskId` y `contextId`; el flujo se cierra tras el estado terminal. Los valores de `append` y `lastChunk` de abajo siguen los comentarios del proto, y la spec calla sobre las convenciones del primer fragmento. [spec §3.1.2, L210] [spec §11.7, L2950-L2970] [proto L296-L322]

```text
data: {"task": {"id": "t-1", "contextId": "c-1", "status": {"state": "TASK_STATE_WORKING"}}}

data: {"artifactUpdate": {"taskId": "t-1", "contextId": "c-1", "artifact": {"artifactId": "a-1", "parts": [{"text": "Part one. "}]}}}

data: {"artifactUpdate": {"taskId": "t-1", "contextId": "c-1", "artifact": {"artifactId": "a-1", "parts": [{"text": "Part two."}]}, "append": true, "lastChunk": true}}

data: {"statusUpdate": {"taskId": "t-1", "contextId": "c-1", "status": {"state": "TASK_STATE_COMPLETED"}}}
```

- El mismo flujo sobre JSON-RPC envuelve cada elemento: `data: {"jsonrpc": "2.0", "id": 1, "result": {"statusUpdate": {...}}}`. [spec §9.4.2, L2322-L2328]
- Registro de un webhook en la primera llamada, y la notificación que el servidor hace después por POST (la cabecera es `Authorization: <scheme> <credentials>` tomada de `authentication`). [proto L147-L149] [spec §4.3.3, L848-L860]

```json
{"message": {"messageId": "m-4", "role": "ROLE_USER", "parts": [{"text": "Generate the Q1 sales report"}]},
 "configuration": {"taskPushNotificationConfig": {"url": "https://client.example.com/webhook/a2a",
                   "authentication": {"scheme": "Bearer", "credentials": "<secret-for-this-task>"}}}}
```

```http
POST /webhook/a2a HTTP/1.1
Host: client.example.com
Authorization: Bearer <secret-for-this-task>
Content-Type: application/a2a+json

{"statusUpdate": {"taskId": "t-9", "contextId": "c-9", "status": {"state": "TASK_STATE_COMPLETED"}}}
```

- Un error de no encontrado sobre HTTP+JSON: JSON de `google.rpc.Status` en un objeto `error` con un detalle `ErrorInfo`. La forma JSON-RPC es la misma información en `error.code` `-32001`, `error.message` y `error.data` (un array). [spec §11.6, L2898-L2942] [spec §9.5, L2481-L2503]

```http
HTTP/1.1 404 Not Found
Content-Type: application/a2a+json

{"error": {"code": 404, "status": "NOT_FOUND", "message": "Task not found",
  "details": [{"@type": "type.googleapis.com/google.rpc.ErrorInfo", "reason": "TASK_NOT_FOUND",
               "domain": "a2a-protocol.org", "metadata": {"taskId": "t-404"}}]}}
```


## 4. Ciclo de vida de la tarea

### 4.1 Estados, terminales frente a interrumpidos

| `TaskState` (cadena JSON) | número | clase | qué dice la spec | cita |
|---|---|---|---|---|
| `TASK_STATE_UNSPECIFIED` | 0 | ninguno | "The task is in an unknown or indeterminate state." | [proto L188-L189] |
| `TASK_STATE_SUBMITTED` | 1 | activo | "successfully submitted and acknowledged" | [proto L190-L191] |
| `TASK_STATE_WORKING` | 2 | activo | "actively being processed by the agent" | [proto L192-L193] |
| `TASK_STATE_COMPLETED` | 3 | terminal | "finished successfully" | [proto L194-L195] |
| `TASK_STATE_FAILED` | 4 | terminal | "finished with an error" | [proto L196-L197] |
| `TASK_STATE_CANCELED` | 5 | terminal | "canceled before completion" | [proto L198-L199] |
| `TASK_STATE_INPUT_REQUIRED` | 6 | interrumpido | "requires additional user input to proceed" | [proto L200-L201] |
| `TASK_STATE_REJECTED` | 7 | terminal | "decided to not perform the task", al crear o después | [proto L202-L205] |
| `TASK_STATE_AUTH_REQUIRED` | 8 | interrumpido | "authentication is required to proceed" | [proto L206-L207] |

- Conjunto terminal (cuatro estados): `TASK_STATE_COMPLETED`, `TASK_STATE_FAILED`, `TASK_STATE_CANCELED`, `TASK_STATE_REJECTED`. La prosa repite esta lista exacta siempre que necesita "terminal". [spec §3.1.2, L210] [spec §3.1.6, L309] [spec §3.2.2, L446]
- Conjunto interrumpido (dos estados): `TASK_STATE_INPUT_REQUIRED`, `TASK_STATE_AUTH_REQUIRED`. Un `SendMessage` bloqueante vuelve cuando la tarea alcanza un estado terminal o interrumpido. [proto L200-L201] [proto L206-L207] [spec §3.2.2, L446]
- `TASK_STATE_REJECTED` es distinto de `TASK_STATE_FAILED`: rechazado significa que el agente "has decided to not perform the task", lo que "may be done during initial task creation or later once an agent has determined it can't or won't proceed." [proto L202-L205]
- Las clasificaciones de terminal e interrumpido viven en los comentarios del proto y en listas de la prosa; no hay ningún indicador legible por máquina. Un cliente debería fijar en su código los dos conjuntos de arriba. [proto L186-L208]
- Los cambios de grafía de v0.3 a v1.0 (tabla de migración no normativa): `submitted` a `TASK_STATE_SUBMITTED`, `working` a `TASK_STATE_WORKING`, `completed` a `TASK_STATE_COMPLETED`, `failed` a `TASK_STATE_FAILED`, `canceled` a `TASK_STATE_CANCELED`, `rejected` a `TASK_STATE_REJECTED`, `input-required` a `TASK_STATE_INPUT_REQUIRED`, `auth-required` a `TASK_STATE_AUTH_REQUIRED`. [doc whats-new-v1.md, L745-L752]
- La propia muestra de validación de ListTasks de la spec enumera los valores legales del filtro `status` y omite `TASK_STATE_UNSPECIFIED`: "Must be one of: TASK_STATE_SUBMITTED, TASK_STATE_WORKING, TASK_STATE_COMPLETED, TASK_STATE_FAILED, TASK_STATE_CANCELED, TASK_STATE_REJECTED, TASK_STATE_INPUT_REQUIRED, TASK_STATE_AUTH_REQUIRED". [spec §6.5, L1614]

### 4.2 Transiciones

- SPEC SILENT: ni la prosa ni el proto contienen un diagrama de máquina de estados, una tabla de transiciones ni una lista de estados siguientes permitidos. La palabra "transition" aparece solo en tres frases de comportamiento (abajo) y en el texto de migración. No presentes un grafo completo de transiciones como normativo. [spec §3.4.3, L632] [spec §7.6.1, L1926]
- Frase 1 (entrada): "Agents can request additional input mid-processing by transitioning a task to the `input-required` state" y "The client continues the interaction by sending a new message with the same `taskId` and `contextId`". [spec §3.4.3, L632-L633]
- Frase 2 (autorización): para pedir autorización dentro de la tarea el agente "MUST use a Task to track the operation", "MUST transition the TaskState to `TASK_STATE_AUTH_REQUIRED`" y "MUST include a TaskStatus message explaining the required authorization, unless the details of the authorization have been negotiated out-of-band or via an extension". [spec §7.6.1, L1925-L1927]
- Tras llegar una credencial fuera de banda, el agente "MAY immediately continue Task processing after receiving the credential, without a requirement that clients send a follow-up message." Así que volver de `TASK_STATE_AUTH_REQUIRED` a un estado activo sin mensaje del cliente está permitido. [spec §7.6.1, L1931]
- Un cliente que es a su vez un agente A2A puede pasar la petición de autorización hacia arriba "by transitioning its own Task to `TASK_STATE_AUTH_REQUIRED`", formando "a chain of Tasks in `TASK_STATE_AUTH_REQUIRED`". [spec §7.6.2, L1945]
- Los estados terminales son finales: ver 4.3. Las extensiones no pueden añadir valores de enum (la guía de extensiones dice "Extensions should use existing enum values and annotate additional semantic meaning in the `metadata` field"), aunque esa misma guía lista "State Machine Extensions" que añaden "new states or transitions". Las guías se contradicen y ninguna es la spec. [doc topics/extensions.md, L76-L78] [doc topics/extensions.md, L42-L43]
- Órdenes típicos observados en los ejemplos de la spec (solo ilustrativos): `TASK_STATE_SUBMITTED` devuelto de inmediato y después un webhook con `TASK_STATE_COMPLETED`; un flujo de `TASK_STATE_WORKING`, luego un artefacto y luego `TASK_STATE_COMPLETED`; una llamada bloqueante que devuelve `TASK_STATE_INPUT_REQUIRED` con un mensaje del agente. [spec §6.6, L1665] [spec §6.6, L1685] [spec §6.2, L1376-L1380] [spec §6.3, L1414-L1418]
- El diagrama no normativo del ciclo de una petición muestra un flujo "Task (Submitted)", "TaskStatusUpdateEvent (Working)", dos `TaskArtifactUpdateEvent` y luego "TaskStatusUpdateEvent (Completed)". También usa nombres de endpoint obsoletos (`/sendMessage`, `/sendMessageStream`, "GET agent card eg: (/.well-known/agent-card)") que no son nombres de v1.0. [doc topics/what-is-a2a.md, L208-L212] [doc topics/what-is-a2a.md, L184] [doc topics/what-is-a2a.md, L200-L207]

### 4.3 Las tareas terminales son inmutables; qué pasa con un mensaje dirigido a una

- Un mensaje dirigido a una tarea terminal es un error, no una tarea nueva ni una reanudación: `UnsupportedOperationError`: "Messages sent to Tasks that are in a terminal state (`TASK_STATE_COMPLETED`, `TASK_STATE_FAILED`, `TASK_STATE_CANCELED`, `TASK_STATE_REJECTED`) cannot accept further messages." El mismo error se lista para `SendStreamingMessage`. Forma en el cable: JSON-RPC `-32004`, HTTP `400 Bad Request`, gRPC `FAILED_PRECONDITION`. [spec §3.1.1, L175] [spec §3.1.2, L200] [spec §5.4, L1185]
- Principio de inmutabilidad de la tarea (guía): "Once a task reaches a terminal state (completed, canceled, rejected, or failed), it cannot restart. Any subsequent interaction related to that task, such as a refinement, must initiate a new task within the same `contextId`." [doc topics/life-of-a-task.md, L83-L85]
- Por tanto, un refinamiento es un mensaje nuevo con el mismo `contextId` y, como pista, `referenceTaskIds` apuntando a la tarea terminada: "Clients further hint the agent by providing references to the original task using `referenceTaskIds` in the `Message` object." El agente responde con una `Task` nueva o un `Message`. [doc topics/life-of-a-task.md, L74-L79] [spec §3.4.3, L638]
- Otras operaciones sobre una tarea terminal: `SubscribeToTask` devuelve `UnsupportedOperationError` (no un flujo vacío); `CancelTask` devuelve `TaskNotCancelableError` (JSON-RPC `-32002`, HTTP `400`, gRPC `FAILED_PRECONDITION`); `GetTask` sigue funcionando porque es "for fetching the final state of a task". [spec §3.1.6, L305] [spec §3.1.5, L278] [spec §5.4, L1183] [spec §3.1.3, L216]
- La retención de datos no está especificada. La spec menciona tareas "already completed and purged" y "deleted", y que un cancel duplicado "MAY return `TaskNotFoundError` if the task has already been canceled and purged", pero no da periodo de retención ni regla de purga. SPEC SILENT. [spec §3.3.2, L555] [spec §3.3.2, L529] [spec §3.3.1, L496]
- Guía para agentes híbridos (guía): "Once a task is created, the agent will only return `Task` objects in response to messages sent, and once a task is complete, no more messages can be sent." Es la reformulación no normativa de la regla anterior. [doc topics/life-of-a-task.md, L65-L67]
- Aceptar mensajes extra en tareas vivas es opcional: "Agents MAY accept additional messages for tasks in non-terminal states to enable multi-turn interactions". SPEC SILENT sobre el error de un agente que no los acepta. [spec §3.3.3, L567]

### 4.4 Reglas de identificadores

- `taskId` siempre lo genera el servidor. "Task IDs are **server-generated** when a new task is created in response to a Message"; "Agents **MUST** generate a unique `taskId` for each new task they create"; el id generado "**MUST** be included in the Task object returned to the client". [spec §3.4.2, L610-L612]
- Un cliente no puede elegir el id de una tarea nueva: "Client-provided `taskId` values for creating new tasks is **NOT** supported". Un `taskId` que el cliente sí envíe "**MUST** reference an existing task", y el agente "**MUST** return a TaskNotFoundError if the provided `taskId` does not correspond to an existing task". [spec §3.4.2, L613-L615]
- `contextId` es opcional en el lado del cliente y lo genera el servidor, si acaso: "Agents **MAY** generate a new `contextId` when processing a Message that does not include a `contextId` field". Si lo genera, "it **MUST** be included in the response (either Task or Message)". [spec §3.4.1, L590-L591]
- contextId aportados por el cliente: "Agents **MAY** accept and preserve client-provided `contextId` values"; "If an agent cannot accept a client-provided `contextId`, it **MUST** reject the request with an error and **MUST NOT** generate a new `contextId` for the response"; "Clients **SHOULD NOT** provide a client-generated `contextId` to a server unless they understand how the server will process that `contextId`"; y "Server-generated `contextId` values **SHOULD** be treated as opaque identifiers by clients". [spec §3.4.1, L592-L595]
- SPEC SILENT sobre qué error produce un `contextId` de cliente rechazado. Derivado de las categorías genéricas: un fallo de validación, así que JSON-RPC `-32602`, HTTP `400`, gRPC `INVALID_ARGUMENT`. [spec §3.3.2, L518-L523]
- Ambos ids de un mismo mensaje deben coincidir: "Agents **MUST** infer `contextId` from the task if only `taskId` is provided" y "Agents **MUST** reject messages containing mismatching `contextId` and `taskId` (i.e., the provided `contextId` is different from that of the referenced Task)." SPEC SILENT sobre el tipo de error (misma derivación que arriba). [spec §3.4.3, L627-L628]
- Qué significa un `contextId`: "logically groups multiple Task objects and Message objects"; "All tasks and messages with the same `contextId` **SHOULD** be treated as part of the same conversational session"; los agentes "**MAY** implement context expiration or cleanup policies and **SHOULD** document any such policies". [spec §3.4.1, L599-L602]
- Los mensajes del servidor deben llevar el contexto: "For server messages, `context_id` must be provided, and `task_id` only if a task was created." Por tanto un agente sin estado que responde con un `Message` a secas devuelve igualmente un `contextId` (el comentario del proto es más estricto que la formulación "MAY generate" de arriba). [proto L254-L256] [spec §3.4.1, L590]
- La guía de conceptos básicos llama a `contextId` "A server-generated identifier", lo que es más estricto que el texto de la spec (los clientes pueden proponer uno). [doc topics/key-concepts.md, L100] [spec §3.4.1, L592]
- Otros ids: `messageId` es "created by the message creator" (REQUIRED); `artifactId` "must be unique within a task"; el `id` de la configuración push lo asigna el servidor ("Created configuration with assigned ID"). SPEC SILENT sobre quién acuña `artifactId` (el agente, ya que los agentes producen artefactos). [proto L261] [proto L281] [spec §3.1.7, L326]

### 4.5 Cómo continúa un cliente una tarea, paso a paso

- Empezar: envía `SendMessage` (o `SendStreamingMessage`) con un `message` que no tenga `taskId`. El agente responde con una `Task` (`id` y `contextId` acuñados por el servidor) o con un `Message`. [spec §3.1.1, L180] [spec §3.4.2, L610]
- Continuar la misma tarea (por ejemplo tras `TASK_STATE_INPUT_REQUIRED`): envía un mensaje nuevo que lleve ese `taskId` (y el mismo `contextId`, o omítelo para que el servidor lo infiera). [spec §3.4.3, L633] [spec §3.4.3, L625-L627]
- Empezar una tarea nueva dentro de la misma conversación: envía un mensaje con el `contextId` pero sin `taskId`: "Clients **MAY** use `contextId` without `taskId` to start a new task within an existing conversation context". [spec §3.4.3, L626]
- Refinar o seguir trabajando sobre trabajo anterior: "Clients **SHOULD** use the `referenceTaskIds` field in Message to explicitly reference related tasks", y "Agents **SHOULD** use referenced tasks to understand the context and intent of follow-up requests". [spec §3.4.3, L638-L639]
- Responder a `TASK_STATE_AUTH_REQUIRED`: envía un mensaje sobre la misma tarea para "negotiate, correct, or reject the authorization request", o satisface la petición fuera de banda; para no perder actualizaciones "a client SHOULD" suscribirse, registrar un webhook o sondear. [spec §7.6.2, L1941] [spec §7.6.2, L1947-L1951]
- Trabajo en paralelo: "A2A supports parallel work by enabling agents to create distinct, parallel tasks for each follow-up message sent within the same `contextId`." (guía). [doc topics/life-of-a-task.md, L100-L103]
- El linaje de artefactos entre refinamientos no forma parte del protocolo: "this linkage is not part of the A2A protocol specification. Clients should maintain this version history on their end". [doc topics/life-of-a-task.md, L125]

## 5. Streaming

### 5.1 Mecanismo por binding

| Binding | cómo viajan los eventos | encapsulado de un evento | operaciones | cita |
|---|---|---|---|---|
| JSON-RPC | HTTP 200, `Content-Type: text/event-stream` (Server-Sent Events) | `data: {"jsonrpc": "2.0", "id": 1, "result": <StreamResponse>}`, una respuesta JSON-RPC completa por evento, mismo `id` que la petición | `SendStreamingMessage`, `SubscribeToTask` | [spec §9.4.2, L2322-L2328] [spec §9.4.6, L2406] |
| HTTP+JSON | HTTP 200, `Content-Type: text/event-stream` (Server-Sent Events) | `data: <StreamResponse JSON>` | `POST /message:stream`, ruta `SubscribeToTask` | [spec §11.7, L2950-L2970] [spec §11.3.1, L2788] |
| gRPC | RPC server-streaming | cada mensaje es un `StreamResponse` | `SendStreamingMessage`, `SubscribeToTask` | [spec §10.4.2, L2573] [spec §10.7, L2739] [proto L33] [proto L76] |

- "gRPC streaming uses server streaming RPCs for real-time updates. The `StreamResponse` message provides a union of possible streaming events". [spec §10.7, L2739]
- REST: "REST streaming uses Server-Sent Events with the `data` field containing JSON serializations of the protocol data objects". [spec §11.7, L2950]
- JSON-RPC: "Sends a message and subscribes to real-time updates via Server-Sent Events." El flujo de `SubscribeToTask` usa el "same format as `SendStreamingMessage`". [spec §9.4.2, L2318] [spec §9.4.6, L2406]
- SPEC SILENT sobre todo detalle de SSE más allá de las líneas `data:` y el tipo de medio: sin nombres `event:`, sin valores `id:`, sin `retry:`, sin comentarios de keep-alive ni heartbeat, sin reanudación por `Last-Event-ID`, sin cabecera `Accept` requerida en la petición y sin guía de compresión. Los clientes no deben depender de ninguno de ellos. [spec §11.7, L2946-L2973]
- La petición que abre el flujo (`POST /message:stream`) usa `Content-Type: application/a2a+json`; la respuesta del flujo usa `text/event-stream` (las peticiones JSON-RPC usan `application/json`). [spec §11.7, L2953-L2955] [spec §9.1, L2236]
- Un flujo solo está disponible si el agente lo declara: `AgentCard.capabilities.streaming` debe ser `true`. [spec §3.5.1, L666] [spec §3.3.4, L574]

### 5.2 El envoltorio de evento y sus miembros

- Cada elemento del flujo es un `StreamResponse`: "A wrapper object used in streaming operations to encapsulate different types of response data." Exactamente uno de `task`, `message`, `statusUpdate`, `artifactUpdate`. [proto L789-L802] [spec §3.2.3, L463]
- "This wrapper allows streaming endpoints to return different types of updates through a single response stream while maintaining type safety." [spec §3.2.3, L463]
- Evento inicial: una `Task` o un `Message`. Después de una `Task`, "Subsequent events following a `Task` MAY include stream of" objetos `TaskStatusUpdateEvent` y `TaskArtifactUpdateEvent`. [spec §3.1.2, L192-L194]
- Derivado: el proto permite que un `StreamResponse` lleve un `message` en cualquier momento, pero los patrones de §3.1.2 solo permiten un `Message` como único elemento de un flujo solo de mensaje; tras una `Task`, el texto del agente viaja en `TaskStatus.message` dentro de los eventos de estado. [proto L795-L796] [spec §3.1.2, L208-L210] [spec §3.7, L755]
- Muestras JSON de la spec (binding REST): `data: {"task": {"id": "task-uuid", "status": {"state": "TASK_STATE_WORKING"}}}`, luego un `artifactUpdate` y luego un `statusUpdate` con `TASK_STATE_COMPLETED`. Esas muestras omiten miembros obligatorios (`contextId`, `artifactId`), así que no las copies como cargas válidas. [spec §6.2, L1376-L1380]

### 5.3 Orden y múltiples flujos

- Orden: "All implementations MUST deliver events in the order they were generated. Events MUST NOT be reordered during transmission, regardless of protocol binding." [spec §3.5.2, L683]
- Varios flujos por tarea son legales: "An agent MAY serve multiple concurrent streams to one or more clients for the same task." Cuando hay varios abiertos: "Events MUST be broadcast to all active streams for that task", "Each stream MUST receive the same events in the same order", "Closing one stream MUST NOT affect other active streams for the same task" y "The task lifecycle is independent of any individual stream's lifecycle". [spec §3.5.2, L687-L694]
- Usos previstos que nombra la spec: miembros del equipo observando una tarea, "A client reconnecting to a task after a network interruption by opening a new stream" y paneles de control. [spec §3.5.2, L696-L700]
- La sección REST suaviza el orden a "Implementations SHOULD avoid re-ordering events and MAY optionally resend a final `Task` snapshot before closing." Rige el MUST de §3.5.2, independiente de binding. [spec §11.7, L2973] [spec §3.5.2, L683]

### 5.4 Cuándo termina el flujo (la regla tras eliminar `final`)

- El booleano `final` de `TaskStatusUpdateEvent` ya no existe. El CHANGELOG de 1.0.0 lista "Remove redundant `final` field from `TaskStatusUpdateEvent`" como cambio incompatible y la guía de migración dice que hay que "Leverage protocol binding specific stream closure mechanism instead." El final del flujo es la única señal de completitud. [changelog, L24] [doc whats-new-v1.md, L72] [doc whats-new-v1.md, L470-L472]
- Regla para un resultado Message: "If the agent returns a Message, the stream MUST contain exactly one `Message` object and then close immediately. No task tracking or updates are provided." [spec §3.1.2, L208]
- Regla para un resultado Task: "If the agent returns a Task, the stream MUST begin with the Task object, followed by zero or more TaskStatusUpdateEvent or TaskArtifactUpdateEvent objects. The stream MUST close when the task reaches a terminal state (`TASK_STATE_COMPLETED`, `TASK_STATE_FAILED`, `TASK_STATE_CANCELED`, `TASK_STATE_REJECTED`)." [spec §3.1.2, L210]
- Regla para `SubscribeToTask`: "The stream MUST terminate when the task reaches a terminal state". [spec §3.1.6, L309]
- Conflicto sobre los estados interrumpidos. Cuatro sitios discrepan. (a) §3.1.2 y §3.1.6 solo hacen de los cuatro estados terminales un MUST de cierre. (b) La prosa del binding REST describe el cierre "until the task reaches a terminal or interrupted state, at which point the stream closes". (c) La guía de streaming dice "When a task reaches a terminal or interrupted state (e.g., `COMPLETED`, `FAILED`, `CANCELED`, `REJECTED`, or `INPUT_REQUIRED`), the server closes the stream and sends no further updates." (d) La sección de autorización dentro de la tarea dice que el agente "SHOULD maintain any active response streams with the client after setting the TaskState to `TASK_STATE_AUTH_REQUIRED`". [spec §3.1.2, L210] [spec §3.1.6, L309] [spec §11.7, L2973] [doc topics/streaming-and-async.md, L23] [spec §7.6.1, L1931]
- Lectura derivada que satisface cada MUST: cerrar en estados terminales (obligatorio); no contar con que un flujo siga abierto en `TASK_STATE_INPUT_REQUIRED` o `TASK_STATE_AUTH_REQUIRED` (algunos servidores cerrarán ahí); tras cualquier final inesperado, llama a `GetTask` y, si la tarea no es terminal, llama a `SubscribeToTask` para retomar la observación. Los servidores que mantienen el flujo abierto en `TASK_STATE_AUTH_REQUIRED` satisfacen el SHOULD de §7.6.1. [spec §3.1.2, L210] [spec §7.6.1, L1931] [spec §3.1.6, L311]
- La lista de salida de §3.1.2 aún nombra un "Final completion indicator", resto del indicador eliminado; el único indicador definido es el cierre del flujo. [spec §3.1.2, L195]
- Qué errores terminan un flujo (un error a mitad de flujo) no está especificado. SPEC SILENT sobre el encapsulado de errores en mitad de un flujo SSE; gRPC usaría un estado en el flujo y JSON-RPC un objeto de error, pero la spec no describe ninguno de los dos. [spec §9.5, L2431-L2437] [spec §10.6, L2679-L2683]

### 5.5 Semántica de reconexión y suscripción

- Un flujo caído no detiene la tarea: "The task lifecycle is independent of any individual stream's lifecycle". [spec §3.5.2, L694]
- Reanudar llamando a `SubscribeToTask` sobre una tarea no terminal. El primer evento es siempre la `Task` actual, "representing the current state of the task at the time of subscription", así que el estado nunca se pierde entre un `GetTask` y la suscripción. [spec §3.1.6, L311]
- Los eventos emitidos mientras el cliente estaba desconectado no se reproducen. La spec advierte: "Clients using streaming to retrieve task updates MAY not receive all status update messages if the client is disconnected and then reconnects. Messages MUST NOT be considered a reliable delivery mechanism for critical information." SPEC SILENT sobre cualquier reproducción de eventos o cursor. [spec §3.7, L762]
- Si la tarea terminó mientras el cliente estaba fuera, `SubscribeToTask` falla con `UnsupportedOperationError`; lee el estado final con `GetTask`. [spec §3.1.6, L305] [spec §3.1.3, L216]
- Derivado: `SendStreamingMessage` no se puede reanudar por sí solo, porque es una petición que crea o continúa trabajo. Tras un corte usa `SubscribeToTask` (necesita el `taskId`, que lleva el primer evento del flujo, una `Task`). [spec §3.1.2, L210] [spec §3.1.6, L289]
- Persistir contenido importante: "Agents MAY choose to persist all Messages that contain important information in the Task history to ensure clients can retrieve it later. However, clients MUST NOT rely on this behavior unless negotiated out-of-band." [spec §3.7, L764]

### 5.6 Troceado de artefactos (`append`, `lastChunk`)

- Campos de `TaskArtifactUpdateEvent`: `artifact` (REQUIRED, "The artifact that was generated or updated."), `append`, `lastChunk`. [proto L313-L319]
- `append`: "If true, the content of this artifact should be appended to a previously sent artifact with the same ID." La clave de coincidencia es `Artifact.artifactId`, "unique within a task". [proto L315-L317] [proto L281]
- `lastChunk`: "If true, this is the final chunk of the artifact." Marca el final de un artefacto, no del flujo ni de la tarea. [proto L318-L319]
- La guía de streaming describe el propósito: los eventos se "used to stream large files or data structures in chunks, with fields like `append` and `lastChunk` to help reassemble." [doc topics/streaming-and-async.md, L21]
- SPEC SILENT: cómo trata un receptor `append: true` para un `artifactId` no visto; si `append` es `false` en el primer fragmento; si las `parts` de los fragmentos se concatenan por parte o por artefacto; si los metadatos de fragmentos posteriores se fusionan o reemplazan; y si la instantánea final de `Task` debe contener el artefacto completamente ensamblado. Elige un comportamiento documentado y pruébalo contra los SDK que te propongas usar. [proto L307-L322]

### 5.7 Errores de streaming y condicionamiento

- `SendStreamingMessage` y `SubscribeToTask` devuelven `UnsupportedOperationError` cuando `capabilities.streaming` es falso o falta, y `SubscribeToTask` también lo devuelve para tareas terminales. [spec §3.3.4, L574] [spec §3.1.6, L303-L305]
- `returnImmediately` se ignora en streaming: "for streaming operations, which always return updates in real-time." [spec §3.2.2, L453]
- Los webhooks son un canal de entrega aparte con su propia bandera de capacidad; un cliente puede usar streaming y push a la vez. [spec §3.5.1, L668-L677] [spec §3.2.2, L454]


## 6. Push notifications

### 6.1 Configuración

- Las push notifications son el tercer canal de actualizaciones, pensado para escenarios de larga duración o con el cliente desconectado. Definición: "Asynchronous task updates delivered via server-initiated HTTP POST requests to a client-provided webhook URL, for long-running or disconnected scenarios." [spec §2.2, L143]
- El objeto de configuración es `TaskPushNotificationConfig` con los miembros `tenant`, `id`, `taskId`, `url` (REQUIRED), `token`, `authentication` (`AuthenticationInfo` con `scheme` REQUIRED y `credentials`). Tabla completa en la sección 2.4. [proto L468-L484] [proto L325-L332]
- Dos formas de registrar: (1) en línea en la primera llamada como `SendMessageRequest.configuration.taskPushNotificationConfig` (su `taskId` queda vacío), o (2) más tarde con `CreateTaskPushNotificationConfig` para una tarea existente. [proto L147-L149] [spec §3.1.7, L318-L322] [spec §6.6, L1642-L1650]
- Operaciones de gestión: create, get, list, delete (secciones 3.7 a 3.10). Una tarea puede tener varias configuraciones porque list devuelve "all active push notification configurations for the specified task" con paginación opcional. [spec §3.1.9, L381]
- Condición de capacidad: cuando `AgentCard.capabilities.pushNotifications` es falso o falta, las cuatro operaciones de configuración "MUST return `PushNotificationNotSupportedError`". [spec §3.3.4, L573]
- Vigencia: "The configuration MUST persist until task completion or explicit deletion." Eliminar una significa "No further notifications will be sent to the configured webhook after deletion." [spec §3.1.7, L335] [spec §3.1.10, L402]
- La `url` no tiene restricción de esquema en el proto, pero la spec dice "Webhook URLs SHOULD use HTTPS to protect payload confidentiality in transit". [proto L478-L479] [spec §13.2, L3129]

### 6.2 Qué envía el servidor

- Disparador: "When a task update occurs, the agent sends an HTTP POST request to the configured webhook URL." [spec §4.3.3, L844]
- Cuerpo: "The payload uses the same `StreamResponse` format as streaming operations, allowing push notifications to deliver the same event types as real-time streams." Así que el cuerpo es un objeto con exactamente uno de `task`, `message`, `statusUpdate`, `artifactUpdate`. [spec §4.3.3, L844] [spec §4.3.3, L864-L869]
- Formato de petición dado por la spec: `POST {webhook_url}` con las cabeceras `Authorization: {authentication_scheme} {credentials}` y `Content-Type: application/a2a+json`, después el cuerpo JSON. [spec §4.3.3, L848-L860]
- Con independencia del binding del propio agente, el formato del webhook es el de HTTP+JSON: "Regardless of the protocol binding being used by the agent, WebHook calls use plain HTTP and the JSON payloads as defined in the HTTP protocol binding". Un agente solo JSON-RPC o solo gRPC envía igualmente JSON plano, no un sobre JSON-RPC. [spec §3.5.1, L677]
- Ejemplo resuelto de la spec: un cliente envía `message` más `configuration.taskPushNotificationConfig` (`url`, `authentication.scheme` `Bearer`, `authentication.credentials`); la respuesta es una `task` en `TASK_STATE_SUBMITTED`; más tarde el servidor hace POST de un `statusUpdate` con `TASK_STATE_COMPLETED` que lleva `Authorization: Bearer secure-client-token-for-task-aaa`. [spec §6.6, L1626-L1690]
- Qué actualizaciones disparan un webhook no está especificado. SPEC SILENT sobre si se hace POST de cada evento de estado y de artefacto, solo de los estados terminales e interrumpidos, o solo de una instantánea final de `Task`. La guía de streaming dice "The A2A Server decides when to send a push notification, typically when a task reaches a significant state change". [spec §4.3.3, L842-L844] [doc topics/streaming-and-async.md, L54]
- Tras una notificación, la guía dice que el cliente "typically uses the `GetTask` RPC method with the `taskId` from the notification to retrieve the complete, updated `Task` object". [doc topics/streaming-and-async.md, L56]
- No se enuncia ninguna garantía de orden para las entregas de webhook (el MUST de orden de §3.5.2 es sobre flujos). SPEC SILENT. [spec §3.5.2, L681-L683] [spec §4.3.3, L882-L887]

### 6.3 Cómo se autentica el servidor ante el webhook

- "The agent MUST include authentication credentials in the request headers as specified in the `PushNotificationConfig.authentication` field. The format follows standard HTTP authentication patterns (Bearer tokens, Basic auth, etc.)." (El tipo nombrado está obsoleto: el campo es `TaskPushNotificationConfig.authentication`.) [spec §4.3.3, L873] [proto L482-L483]
- Mapeo: `authentication.scheme` es el nombre de un esquema de autenticación HTTP "from the IANA registry" (por ejemplo `Bearer`, `Basic`, `Digest`), comparado sin distinguir mayúsculas; `authentication.credentials` es el valor cuyo "Format depends on the scheme (e.g., token for Bearer)". La cabecera es `Authorization: <scheme> <credentials>`. [proto L326-L331] [spec §4.3.3, L850]
- El receptor debe comprobar esa credencial: "Clients MUST validate webhook authenticity using the provided authentication credentials". [spec §13.2, L3120]
- `token` ("A token unique for this task or session.") no tiene transporte declarado. SPEC SILENT sobre una ubicación en cabecera o cuerpo para `token`, así que la spec no da al receptor ninguna forma estándar de leerlo. No se nombra ningún campo de cabecera ni de cuerpo para el token en toda la spec ni en las guías de v1.0.1 (una búsqueda de la cadena `notification-token` en la spec y las guías no encuentra nada). [proto L480-L481]
- La guía de streaming describe un patrón JWT más JWKS (el servidor firma un JWT con claims como `iss`, `aud`, `iat`, `exp`, `jti`, `taskId`; el cliente obtiene la clave por `kid`) solo como ejemplo. [doc topics/streaming-and-async.md, L96-L109]

### 6.4 Garantías de entrega y qué debe hacer el receptor

- Deberes del receptor: "Clients MUST respond with HTTP 2xx status codes to acknowledge successful receipt", "Clients SHOULD process notifications idempotently, as duplicate deliveries may occur", "Clients MUST validate the task ID matches an expected task", "Clients SHOULD implement appropriate security measures to verify the notification source". [spec §4.3.3, L877-L880]
- Deberes del emisor: "Agents MUST attempt delivery at least once for each configured webhook" (así que los duplicados son posibles); "Agents MAY implement retry logic with exponential backoff for failed deliveries"; "Agents SHOULD include a reasonable timeout for webhook requests (recommended: 10-30 seconds)"; "Agents MAY stop attempting delivery after a configured number of consecutive failures". [spec §4.3.3, L884-L887]
- SPEC SILENT: pauta de reintentos, máximo de intentos, cabecera de id de entrega o de idempotencia, cabeceras de firma, límites de tamaño y qué debe provocar una respuesta no 2xx más allá de que la "retry logic" sea opcional. [spec §4.3.3, L882-L887]
- La sección 13.2 repite y amplía estos puntos (timeouts, backoff, limitación de tasa, tokens únicos de un solo uso); ver la sección 10.4 para la lista citada completa. [spec §13.2, L3103-L3134]

### 6.5 Guía de seguridad específica de push

- SSRF: "Agents SHOULD validate webhook URLs to prevent SSRF (Server-Side Request Forgery) attacks": rechaza los rangos privados `127.0.0.0/8`, `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, rechaza localhost y direcciones link-local, e "Implement URL allowlists where appropriate". [spec §13.2, L3113-L3116]
- Secretos: "Authentication tokens in `PushNotificationConfig` SHOULD be treated as secrets and rotated periodically"; "Agents SHOULD securely store push notification configurations and credentials"; "Clients SHOULD use unique, single-purpose tokens for each push notification configuration". [spec §13.2, L3130-L3132]
- Endurecimiento del receptor: "Clients SHOULD implement rate limiting to prevent webhook flooding" y "Clients SHOULD use HTTPS endpoints for webhook URLs to ensure confidentiality". [spec §13.2, L3124-L3125]

### 6.6 Relación con streaming y polling

- El protocolo ofrece "three complementary mechanisms": polling con `GetTask`, streaming (`SendStreamingMessage`, `SubscribeToTask`; necesita `capabilities.streaming`) y push notifications (create/get/list/delete; necesita `capabilities.pushNotifications`). Son independientes: `returnImmediately` no tiene "no effect" sobre las configuraciones push ya configuradas, "which operates independently of execution mode". [spec §3.5, L648] [spec §3.5.1, L666] [spec §3.5.1, L676] [spec §3.2.2, L450-L454]
- Push es la opción para clientes que no pueden mantener una conexión: "Client does not maintain persistent connection" y "client must be reachable via HTTP". [spec §3.5.1, L671-L672]
- Para `TASK_STATE_AUTH_REQUIRED`, un cliente que no tiene flujo abierto debería suscribirse, registrar un webhook o sondear, "To avoid" perder actualizaciones cuando llega una credencial fuera de banda. [spec §7.6.2, L1947-L1951]
- La semántica de entrega se define en §4.3 ("The delivery semantics and reliability guarantees are defined in Section 4.3"). [spec §3.5.3, L704]

## 7. Errores

### 7.1 Los errores específicos de A2A (lista completa: nueve)

| Nombre de error | `error.code` de JSON-RPC | Estado HTTP | Estado gRPC | `ErrorInfo.reason` (derivado) | significado (texto de la spec) | cita |
|---|---|---|---|---|---|---|
| `TaskNotFoundError` | `-32001` | `404 Not Found` | `NOT_FOUND` | `TASK_NOT_FOUND` | "The specified task ID does not correspond to an existing or accessible task. It might be invalid, expired, or already completed and purged." | [spec §5.4, L1182] [spec §3.3.2, L555] |
| `TaskNotCancelableError` | `-32002` | `400 Bad Request` | `FAILED_PRECONDITION` | `TASK_NOT_CANCELABLE` | "An attempt was made to cancel a task that is not in a cancelable state" | [spec §5.4, L1183] [spec §3.3.2, L556] |
| `PushNotificationNotSupportedError` | `-32003` | `400 Bad Request` | `FAILED_PRECONDITION` | `PUSH_NOTIFICATION_NOT_SUPPORTED` | "Client attempted to use push notification features but the server agent does not support them" | [spec §5.4, L1184] [spec §3.3.2, L557] |
| `UnsupportedOperationError` | `-32004` | `400 Bad Request` | `FAILED_PRECONDITION` | `UNSUPPORTED_OPERATION` | "The requested operation or a specific aspect of it is not supported by this server agent implementation." | [spec §5.4, L1185] [spec §3.3.2, L558] |
| `ContentTypeNotSupportedError` | `-32005` | `400 Bad Request` | `INVALID_ARGUMENT` | `CONTENT_TYPE_NOT_SUPPORTED` | "A Media Type provided in the request's message parts or implied for an artifact is not supported by the agent or the specific skill being invoked." | [spec §5.4, L1186] [spec §3.3.2, L559] |
| `InvalidAgentResponseError` | `-32006` | `500 Internal Server Error` | `INTERNAL` | `INVALID_AGENT_RESPONSE` | "An agent returned a response that does not conform to the specification for the current method." | [spec §5.4, L1187] [spec §3.3.2, L560] |
| `ExtendedAgentCardNotConfiguredError` | `-32007` | `400 Bad Request` | `FAILED_PRECONDITION` | `EXTENDED_AGENT_CARD_NOT_CONFIGURED` | "The agent does not have an extended agent card configured when one is required for the requested operation." | [spec §5.4, L1188] [spec §3.3.2, L561] |
| `ExtensionSupportRequiredError` | `-32008` | `400 Bad Request` | `FAILED_PRECONDITION` | `EXTENSION_SUPPORT_REQUIRED` | "Server requested use of an extension marked as `required: true` in the Agent Card but the client did not declare support for it in the request." | [spec §5.4, L1189] [spec §3.3.2, L562] |
| `VersionNotSupportedError` | `-32009` | `400 Bad Request` | `FAILED_PRECONDITION` | `VERSION_NOT_SUPPORTED` | "The A2A protocol version specified in the request (via `A2A-Version` service parameter) is not supported by the agent." | [spec §5.4, L1190] [spec §3.3.2, L563] |

- La tabla de mapeo autoritativa es §5.4, titulada "Error Code Mappings" (filas L1182-L1190); la tabla descriptiva es la lista "A2A-Specific Errors" de §3.3.2 (L553-L563). La regla que las une: "All A2A-specific errors defined in Section 3.3.2 **MUST** be mapped to binding-specific error representations." [spec §5.4, L1176-L1178] [spec §3.3.2, L551-L553]
- JSON-RPC reserva la banda de A2A: "A2A-specific errors use codes in the range `-32001` to `-32099`." Solo `-32001` a `-32009` están asignados en v1.0.1. [spec §9.5, L2451]
- La columna `ErrorInfo.reason` se deriva de la regla de la spec "The A2A error type in UPPER_SNAKE_CASE without the \"Error\" suffix (e.g., `TASK_NOT_FOUND`, `TASK_NOT_CANCELABLE`)". La spec solo escribe `TASK_NOT_FOUND` y `TASK_NOT_CANCELABLE`; los otros siete son aplicaciones mecánicas de esa regla. [spec §11.6, L2913] [spec §10.6, L2689]
- Error sobrecargado: `UnsupportedOperationError` se usa para tres situaciones no relacionadas (streaming no declarado, tarea en estado terminal y tarjeta extendida no declarada), todas con el mismo código `-32004`, HTTP `400` y `reason` `UNSUPPORTED_OPERATION`. Los clientes solo pueden distinguirlas por `message` y `metadata`. [spec §3.1.1, L175] [spec §3.3.4, L574-L575] [spec §3.1.6, L305]
- `TaskNotFoundError` sirve también como error de configuración push ausente en `GetTaskPushNotificationConfig`; la spec no define un error separado de configuración no encontrada. [spec §3.1.8, L356]
- El HTTP `400` lo comparten siete errores de A2A, por eso la spec añade el requisito: "Since multiple A2A error types may map to the same HTTP status code (e.g., `TaskNotCancelableError` and `PushNotificationNotSupportedError` both map to `400 Bad Request`), implementations **MUST** include a `google.rpc.ErrorInfo` object in the `details` array for A2A-specific errors". [spec §11.6, L2910]

### 7.2 Errores JSON-RPC estándar que la spec referencia

| código | nombre | mensaje estándar | significado | cita |
|---|---|---|---|---|
| `-32700` | `JSONParseError` | "Invalid JSON payload" | El servidor recibió JSON inválido | [spec §9.5, L2443] |
| `-32600` | `InvalidRequestError` | "Request payload validation error" | El JSON enviado no es un objeto Request válido | [spec §9.5, L2444] |
| `-32601` | `MethodNotFoundError` | "Method not found" | El método solicitado no existe o no está disponible | [spec §9.5, L2445] |
| `-32602` | `InvalidParamsError` | "Invalid parameters" | Los parámetros del método son inválidos | [spec §9.5, L2446] |
| `-32603` | `InternalError` | "Internal error" | Ocurrió un error interno en el servidor | [spec §9.5, L2447] |

- Las categorías genéricas nombran también `-32602 Invalid params` para errores de validación y `-32603 Internal error` para errores de sistema; los fallos de autenticación y autorización se mapean a "JSON-RPC custom error" (sin código asignado). [spec §3.3.2, L522] [spec §3.3.2, L535] [spec §3.3.2, L508] [spec §3.3.2, L515]

### 7.3 Categorías genéricas de error y deberes del servidor (§3.3.2)

- Autenticación: "Servers **MUST** reject requests with invalid or missing authentication credentials"; SHOULD incluir información de challenge y decir qué esquema se requiere. Ejemplos: HTTP `401 Unauthorized`, gRPC `UNAUTHENTICATED`. [spec §3.3.2, L505-L508]
- Autorización: "Servers **MUST** return an authorization error when the authenticated client lacks required permissions" y "Servers **MUST NOT** reveal the existence of resources the client is not authorized to access". Ejemplos: HTTP `403 Forbidden`, gRPC `PERMISSION_DENIED`. [spec §3.3.2, L512-L515]
- Validación: "Servers **MUST** validate all input parameters before processing"; ejemplos HTTP `400 Bad Request`, gRPC `INVALID_ARGUMENT`, JSON-RPC `-32602 Invalid params`. [spec §3.3.2, L519-L522]
- Recurso: "Servers **MUST** return a not found error when a requested resource does not exist or is not accessible to the authenticated client" y "Servers **SHOULD NOT** distinguish between \"does not exist\" and \"not authorized\" to prevent information leakage". Ejemplos: HTTP `404 Not Found`, gRPC `NOT_FOUND`. [spec §3.3.2, L526-L528]
- Sistema: SHOULD devolver códigos distintos para fallos temporales y permanentes; MAY incluir indicaciones de reintento como una cabecera `Retry-After`; ejemplos HTTP `500` o `503`, gRPC `INTERNAL` o `UNAVAILABLE`, JSON-RPC `-32603`. El límite de tasa excedido se lista entre los errores de sistema. [spec §3.3.2, L532-L536]
- Todo error, en todo binding, "**MUST** convey" tres cosas: un código de error, un mensaje de error y detalles opcionales; "Protocol bindings **MUST** map these elements to their native error representations while preserving semantic meaning." [spec §3.3.2, L540-L549]

### 7.4 Forma de la carga de error en cada binding

- Los detalles de error son un array de objetos tipados: "Each object in the array **MUST** include a `@type` key that identifies the object's type (using ProtoJSON `Any` representation)", y "Well-known types from the `google.rpc` error model (e.g., `ErrorInfo`, `BadRequest`) **SHOULD** be used where applicable." [spec §3.3.2, L544]
- JSON-RPC: el objeto de error estándar, con `error.code` el código numérico, `error.message` la cadena y `error.data` "array of objects, each containing a `@type` key". Fíjate en que `data` es un array, no un objeto (v0.3 usaba un objeto). Ejemplo: `{"code": -32001, "message": "Task not found", "data": [{"@type": "type.googleapis.com/google.rpc.ErrorInfo", "reason": "TASK_NOT_FOUND", "domain": "a2a-protocol.org", "metadata": {"taskId": "nonexistent-task-id", "timestamp": "2025-11-09T10:30:00.000Z"}}]}`. [spec §9.5, L2433-L2437] [spec §9.5, L2483-L2503] [doc whats-new-v1.md, L775-L793]
- gRPC: `google.rpc.Status` con `status.code`, `status.message` y `status.details`. "For A2A-specific errors, implementations **MUST** include a `google.rpc.ErrorInfo` message in the `status.details` array with" `reason` ("The A2A error type in UPPER_SNAKE_CASE without the \"Error\" suffix"), `domain` fijado a `"a2a-protocol.org"` y `metadata` opcional. [spec §10.6, L2679-L2691]
- HTTP+JSON: la forma JSON de `google.rpc.Status`, envuelta en un objeto `error`: `{"error": {"code": 404, "status": "NOT_FOUND", "message": "...", "details": [{"@type": "type.googleapis.com/google.rpc.ErrorInfo", "reason": "TASK_NOT_FOUND", "domain": "a2a-protocol.org", "metadata": {...}}]}}`, enviado con `Content-Type: application/a2a+json`. El objeto `ErrorInfo` MUST tener `@type` `type.googleapis.com/google.rpc.ErrorInfo`, `reason` y `domain`. [spec §11.6, L2898-L2916] [spec §11.6, L2920-L2942]
- Los errores de validación deberían adjuntar `google.rpc.BadRequest` con `fieldViolations` (`field`, `description`), por ejemplo el campo `message.parts` con "At least one part is required". [spec §9.5, L2455] [spec §9.5, L2466-L2477]
- Los ejemplos de `metadata` de error usan `taskId` y `timestamp` en JSON-RPC y HTTP (camelCase) y `task_id` en el ejemplo gRPC; las claves de metadata son de forma libre. [spec §9.5, L2496] [spec §10.6, L2729] [spec §11.6, L2944]
- Material obsoleto: los ejemplos de negociación de versión y de validación de §6.4 y §6.5 aún muestran cuerpos RFC 9457 `application/problem+json` (`type`, `title`, `status`, `detail`, `supportedVersions`), que contradicen §11.6; la guía de migración dice que los errores HTTP pasaron de `application/problem+json` a `application/json`, mientras que la muestra de §11.6 usa `application/a2a+json`. Sigue §11.6. [spec §6.4, L1466-L1477] [spec §6.5, L1596-L1617] [doc whats-new-v1.md, L767] [spec §11.6, L2922]

### 7.5 Qué operación puede lanzar qué error de A2A (de §3.1 y §3.3.4)

| Operación | errores que lista la spec | cita |
|---|---|---|
| `SendMessage` | `ContentTypeNotSupportedError`, `UnsupportedOperationError` (tarea terminal), `TaskNotFoundError` | [spec §3.1.1, L174-L176] |
| `SendStreamingMessage` | `UnsupportedOperationError` (streaming no soportado), `UnsupportedOperationError` (tarea terminal), `ContentTypeNotSupportedError`, `TaskNotFoundError` | [spec §3.1.2, L199-L202] |
| `GetTask` | `TaskNotFoundError` | [spec §3.1.3, L230] |
| `ListTasks` | ninguno específico | [spec §3.1.4, L250] |
| `CancelTask` | `TaskNotCancelableError`, `TaskNotFoundError` | [spec §3.1.5, L278-L279] |
| `SubscribeToTask` | `UnsupportedOperationError` (streaming no soportado), `TaskNotFoundError`, `UnsupportedOperationError` (tarea terminal) | [spec §3.1.6, L303-L305] |
| `CreateTaskPushNotificationConfig` | `PushNotificationNotSupportedError`, `TaskNotFoundError` | [spec §3.1.7, L330-L331] |
| `GetTaskPushNotificationConfig` | `PushNotificationNotSupportedError`, `TaskNotFoundError` (configuración ausente) | [spec §3.1.8, L355-L356] |
| `ListTaskPushNotificationConfigs` | `PushNotificationNotSupportedError`, `TaskNotFoundError` | [spec §3.1.9, L376-L377] |
| `DeleteTaskPushNotificationConfig` | `PushNotificationNotSupportedError`, `TaskNotFoundError` | [spec §3.1.10, L397-L398] |
| `GetExtendedAgentCard` | `UnsupportedOperationError` (capacidad desactivada), `ExtendedAgentCardNotConfiguredError` | [spec §3.1.11, L418-L419] |
| cualquier operación | `VersionNotSupportedError` (`A2A-Version` incorrecta), `ExtensionSupportRequiredError` (extensión obligatoria no solicitada), errores de autenticación y autorización | [spec §3.6.2, L737] [spec §3.3.4, L576] |

## 8. Agent Card y descubrimiento

### 8.1 Obligación y propósito

- "A2A Servers **MUST** make an Agent Card available. The Agent Card describes the server's identity, capabilities, skills, and interaction requirements." La spec no impone una ubicación: los mecanismos de descubrimiento de abajo son alternativas. [spec §8.1, L1970]
- Definición: "A JSON metadata document published by an A2A Server, describing its identity, capabilities, skills, service endpoint, and authentication requirements." [spec §2.2, L137]

### 8.2 Dónde vive la tarjeta y cómo la encuentran los clientes

- URI well-known, exacta: "Accessing `https://{server_domain}/.well-known/agent-card.json`". El nombre de archivo es `agent-card.json`. La ruta también aparece en la plantilla IANA ("URI suffix: agent-card.json", estado Permanent) y en el ejemplo resuelto `GET /.well-known/agent-card.json HTTP/1.1`. [spec §8.2, L1978] [spec §14.3, L3328] [spec §14.3, L3337] [spec §6.9, L1826]
- Qué debe devolver la URI: "The resource at this URI MUST return an AgentCard object as defined in Section 4.4.1 of the A2A specification." [spec §14.3, L3335]
- Los tres mecanismos que nombra la spec: "Well-Known URI", "Registries/Catalogs: Querying curated catalogs of agents" y "Direct Configuration: Pre-configured Agent Card URLs or content". [spec §8.2, L1976-L1980]
- La guía de descubrimiento añade detalle y un límite: los registros ofrecen "Centralized management and governance." y "The current A2A specification does not prescribe a standard API for curated registries." La configuración directa es para "tightly coupled systems, private agents, or development purposes". [doc topics/agent-discovery.md, L52-L53] [doc topics/agent-discovery.md, L59] [doc topics/agent-discovery.md, L63]
- Tipo de medio de la respuesta de la tarjeta pública: SPEC SILENT. El único tipo de medio de A2A que define la spec es `application/a2a+json` (plantilla de registro IANA, pensada para el binding HTTP+JSON), y la muestra de §6.9 no indica `Content-Type` para la tarjeta pública. Sirve JSON válido y deja que los clientes ignoren el tipo de medio. La guía solo dice que el servidor "returns it as a JSON response". La tarjeta extendida, operación HTTP+JSON corriente, se muestra con `Content-Type: application/a2a+json`. [spec §14.1.1, L3250] [spec §6.9, L1823-L1845] [spec §6.9, L1859-L1861] [doc topics/agent-discovery.md, L30]
- HTTPS: "Implementations SHOULD support HTTPS to ensure authenticity and integrity of the Agent Card" y la tarjeta "SHOULD NOT include sensitive credentials or internal implementation details". [spec §14.3, L3341-L3342]
- Control de acceso en el endpoint de la tarjeta: la guía dice que una tarjeta con datos sensibles "must be protected with authentication and authorization mechanisms" y recomienda tarjetas extendidas autenticadas para los detalles sensibles. [doc topics/agent-discovery.md, L84] [doc topics/agent-discovery.md, L92]

### 8.3 Declarar bindings: `supportedInterfaces`

- El campo es REQUIRED y está ordenado: "Ordered list of supported interfaces. The first entry is preferred." [proto L369-L370]
- Reglas del servidor: "The `supportedInterfaces` field **SHOULD** declare all supported protocol combinations in preference order", "The first entry in `supportedInterfaces` represents the preferred interface", "Each interface **MUST** accurately declare its transport protocol and URL" y "URLs **MAY** be reused if multiple transports are available at the same endpoint". [spec §8.3.1, L1988-L1991]
- Tarjeta completa: "The AgentCard **MUST** properly declare supported protocols" y los agentes "**MUST** declare all supported protocols in their AgentCard". [spec §8.3, L1984] [spec §5.2, L1156]
- Reglas del cliente (todas MUST): "Parse `supportedInterfaces` if present, and select the first supported transport"; "Prefer earlier entries in the ordered list when multiple options are supported"; "Use the correct URL for the selected transport"; "Set the `tenant` field in every request message to exactly the value declared in the selected `AgentInterface` entry (omit the field if `tenant` is not set in that entry)". [spec §8.3.2, L1995-L2000]
- Los clientes pueden elegir cualquier binding declarado ("Clients **MAY** choose any protocol declared by the agent") y "**SHOULD** implement fallback logic for alternative protocols". [spec §5.2, L1157-L1158]
- Cada `AgentInterface` tiene `url`, `protocolBinding`, `protocolVersion` (todos REQUIRED) y `tenant` opcional. La misma tarjeta puede listar el mismo binding varias veces con versiones distintas: "Agents CAN expose multiple interfaces for the same transport with different versions under the same or different URLs." [proto L334-L355] [spec §3.6.2, L741]
- Cadenas estándar de `protocolBinding`: `JSONRPC`, `GRPC`, `HTTP+JSON`; la tarjeta de ejemplo lista las tres en URL distintas con `protocolVersion` `1.0`. [proto L340-L343] [spec §8.5, L2142-L2146]
- Bindings personalizados: "The `protocolBinding` field in the Agent Card's `supportedInterfaces` entry **SHOULD** be a URI" (por ejemplo `https://example.com/bindings/websocket/v1`), y "When a breaking change is introduced to a binding, a new URI **MUST** be used". Los bindings oficiales de A2A usan el prefijo `https://a2a-protocol.org/bindings/`. [spec §5.8, L1281-L1283] [spec §5.8, L1297] [doc topics/custom-protocol-bindings.md, L127-L129]
- Campos eliminados de v0.3: los de nivel superior `url`, `protocolVersion`, `preferredTransport`, `additionalInterfaces` ya no existen; el endpoint principal es `supportedInterfaces[0].url`. [doc whats-new-v1.md, L382-L388] [doc whats-new-v1.md, L406-L414]

### 8.4 Capacidades, skills, modos

- `capabilities` (objeto REQUIRED) contiene `streaming`, `pushNotifications`, `extensions[]` y `extendedAgentCard`. Una capacidad falsa o ausente obliga al agente a rechazar la operación relacionada con los errores de la sección 7. [proto L411-L419] [spec §3.3.4, L571-L576]
- `skills` (REQUIRED) son descriptivas: "It is largely a descriptive concept but represents a more focused set of behaviors that the agent is likely to succeed at." Cada skill: `id`, `name`, `description`, `tags` REQUIRED; `examples`, `inputModes`, `outputModes`, `securityRequirements` opcionales. [proto L390-L393] [proto L435-L452]
- `defaultInputModes` y `defaultOutputModes` (REQUIRED, tipos de medio) aplican a todas las skills; los `inputModes`/`outputModes` de cada skill los sustituyen. [proto L384-L389] [proto L446-L449]
- Otros miembros de la tarjeta: `provider` (`organization`, `url`), `version` (la cadena de versión propia del agente), `documentationUrl`, `iconUrl`. [proto L371-L377] [proto L396-L408]
- La bandera de tarjeta extendida es `capabilities.extendedAgentCard` (v0.3: `supportsAuthenticatedExtendedCard` en el nivel superior). [proto L418-L419] [spec §A.2.2, L3529-L3553]

### 8.5 Esquemas y requisitos de seguridad en la tarjeta

- `securitySchemes` es un mapa de nombre de esquema a `SecurityScheme`; `securityRequirements` lista qué esquemas nombrados (con scopes) se necesitan. El `securityRequirements` de cada skill puede restringirlo. [proto L380-L383] [proto L450-L451]
- Variantes de `SecurityScheme` (exactamente una por objeto): `apiKeySecurityScheme`, `httpAuthSecurityScheme`, `oauth2SecurityScheme`, `openIdConnectSecurityScheme`, `mtlsSecurityScheme`. [proto L503-L516]
- Campos de las variantes: API key (`location` uno de query, header, cookie; `name`); autenticación HTTP (`scheme`, `bearerFormat` opcional); OAuth2 (`flows`, `oauth2MetadataUrl` opcional); OpenID Connect (`openIdConnectUrl`); mTLS (solo `description`). Tipos de flujo OAuth: `authorizationCode` (con `pkceRequired`), `clientCredentials`, `deviceCode`, más los obsoletos `implicit` y `password`. [proto L518-L564] [proto L566-L645]
- PKCE: "Indicates if PKCE (RFC 7636) is required for this flow. PKCE should always be used for public clients and is recommended for all clients." [proto L592-L594]
- El transporte de credenciales se describe en la sección 10. El cliente descubre los requisitos en la tarjeta: "The client discovers the server's required authentication schemes via the `securitySchemes` field in the AgentCard." [spec §7.3, L1887]
- SPEC SILENT sobre la semántica AND/OR de varias entradas de requisito o de varios esquemas dentro de un requisito. El proto dice solo que el tipo sigue el Security Scheme Object de OpenAPI 3.2, así que la semántica de OpenAPI es la referencia natural. [proto L500-L502] [proto L494-L498]
- La tarjeta de ejemplo de §8.5 usa `"security": [{ "google": ["openid", "profile", "email"] }]`, lo que es incorrecto para v1.0.1 (el campo es `securityRequirements` y cada entrada es `{"schemes": {"google": {"list": [...]}}}`). Main corrige el ejemplo (sección 14). [spec §8.5, L2166] [main spec §8.5, L2176]

### 8.6 Firmas de la Agent Card (JWS)

- Firmar es opcional: "Agent Cards **MAY** be digitally signed using JSON Web Signature (JWS) as defined in RFC 7515 to ensure authenticity and integrity." [spec §8.4, L2004]
- La canonicalización es obligatoria antes de firmar: "Before signing, the Agent Card content **MUST** be canonicalized using the JSON Canonicalization Scheme (JCS) as defined in RFC 8785." [spec §8.4.1, L2008]
- Regla 1, presencia de campos: antes de la canonicalización el JSON "**MUST** respect Protocol Buffer field presence semantics". Los campos opcionales no fijados explícitamente "**MUST** be omitted"; los campos opcionales fijados explícitamente a un valor, aunque sea el de por defecto, "**MUST** be included"; "Fields marked with `REQUIRED` **MUST** always be present, even if the field value matches the default."; "Fields with default values **MUST** be omitted unless the field is marked as `REQUIRED` or has the `optional` keyword." [spec §8.4.1, L2012-L2016]
- Regla 2, RFC 8785: orden de propiedades predecible (lexicográfico), representación coherente de números y cadenas, sin espacios en blanco irrelevantes. [spec §8.4.1, L2018-L2021]
- Regla 3: "The `signatures` field itself **MUST** be excluded from the content being signed to avoid circular dependencies." [spec §8.4.1, L2023]
- Ejemplo resuelto de canonicalización: el fragmento con `streaming: false` y `pushNotifications: false` conserva ambos (campos opcionales fijados explícitamente), descarta el `extensions` repetido vacío, conserva el `description` y el `skills` REQUIRED vacíos, y canonicaliza a `{"capabilities":{"pushNotifications":false,"streaming":false},"description":"","name":"Example Agent","skills":[]}`. [spec §8.4.1, L2025-L2056]
- Objeto de firma: `protected` (requerido, cabecera JSON en base64url), `signature` (requerido, base64url), `header` (opcional, cabecera sin proteger como objeto JSON, no base64url). [spec §8.4.2, L2060-L2064]
- Cabecera protegida: "The protected header **MUST** include" `alg` (por ejemplo `ES256`, `RS256`), `typ` ("**SHOULD** be set to \"JOSE\" for JWS") y `kid`; "**MAY** include" `jku` (URL de JWKS). La línea de `typ` se lista bajo MUST pero está formulada como SHOULD, así que trata `typ` como esperado pero tolera su ausencia solo si tu verificador es permisivo. [spec §8.4.2, L2068-L2076]
- Pasos de generación: (1) quitar las propiedades con valor por defecto, excluir `signatures`, canonicalizar con RFC 8785 para obtener la carga; (2) construir y codificar en base64url la cabecera protegida; (3) firmar la JWS Signing Input `ASCII(BASE64URL(UTF8(JWS Protected Header)) || '.' || BASE64URL(JWS Payload))` con la clave de `alg` y pasar la firma a base64url; (4) armar `AgentCardSignature`. La carga nunca se guarda en el objeto de firma, así que la verificación la recalcula desde la tarjeta recibida. [spec §8.4.2, L2078-L2098]
- El paso 1 dice "Remove properties with default values", una formulación más laxa que la regla 1 (los campos opcionales fijados explícitamente y los REQUIRED se quedan). La regla 1 es la precisa. [spec §8.4.2, L2081] [spec §8.4.1, L2012-L2016]
- Verificación, todo MUST: extraer la firma del array `signatures`; obtener la clave pública "using the `kid` and `jku` (or from a trusted key store)"; quitar las propiedades con valor por defecto; excluir `signatures`; canonicalizar con RFC 8785; verificar contra la carga canónica. [spec §8.4.3, L2119-L2126]
- Reglas de confianza: "Clients **SHOULD** verify at least one signature before trusting an Agent Card"; "Public keys **SHOULD** be retrieved over secure channels (HTTPS)"; "Clients **MAY** maintain a trusted key store for known agent providers"; "Expired or revoked keys **MUST NOT** be used for verification"; "Multiple signatures **MAY** be present to support key rotation". [spec §8.4.3, L2130-L2134]
- SPEC SILENT: si la tarjeta extendida (sección 8.8) va firmada; cómo elige un cliente entre varias firmas; el descubrimiento de claves más allá de `jku`/`kid`; y qué algoritmos son aceptables (solo `ES256` y `RS256` aparecen como ejemplos). [spec §8.4.2, L2070]
- La propia muestra de firma de la spec es un marcador (`ES256`, `kid` `key-1`, `jku` `https://example.com/agent/jwks.json`) y no un vector de prueba verificable. [spec §8.4.2, L2104-L2115]

### 8.7 Tarjeta de ejemplo de la spec (qué muestra y qué está mal)

- La muestra de §8.5 es un "GeoSpatial Route Planner Agent" con tres `supportedInterfaces` (JSONRPC, GRPC, HTTP+JSON, todas con `protocolVersion` `1.0`), `provider`, `iconUrl`, `version`, `documentationUrl`, `capabilities` (`streaming`, `pushNotifications`, `extendedAgentCard` en true), un esquema OpenID Connect llamado `google`, dos skills y un array `signatures`. [spec §8.5, L2138-L2210]
- Defectos que no hay que copiar: la muestra usa el miembro antiguo `security`, y su entrada `signatures` es un marcador. El ejemplo de tarjeta de §4.6.1 declara `"protocolVersion": "0.3"` para una interfaz `HTTP+JSON` de una tarjeta de v1.0, con una coma final que hace que el JSON sea inválido. [spec §8.5, L2166] [spec §4.6.1, L1013-L1018]

### 8.8 Agent Card extendida

- Bandera: `AgentCard.capabilities.extendedAgentCard` ("Indicates if the agent supports providing an extended agent card when authenticated."). Operación: `GetExtendedAgentCard`; REST `GET /extendedAgentCard`. [proto L418-L419] [spec §3.1.11, L406] [spec §11.3.4, L2806]
- Control de acceso: la operación "**MUST** require authentication" usando "one of the schemes declared in the public `AgentCard.securitySchemes` and `AgentCard.security` fields" (nombre de campo obsoleto, ver 3.11). [spec §13.3, L3142-L3143]
- Contenido: "Agents **MAY** return different extended card content based on the authenticated client's identity or authorization level"; las tarjetas extendidas "**MAY** include additional skills not present in the public card", "**MAY** expose more detailed capability information (e.g., rate limits, quotas)" y "**SHOULD NOT** include sensitive information that could be exploited if leaked (e.g., internal service URLs, unmasked credentials)". [spec §13.3, L3144] [spec §13.3, L3149-L3150] [spec §13.3, L3156]
- Caché y reemplazo: los clientes "**SHOULD** replace their cached public Agent Card with the extended version for the duration of their authenticated session"; los agentes "**SHOULD** implement appropriate caching headers to control client-side caching of extended cards" y "**SHOULD** version extended cards appropriately and honor client cache invalidation". [spec §13.3, L3158] [spec §13.3, L3145] [spec §13.3, L3159]
- Errores: la bandera falsa o ausente da `UnsupportedOperationError`; la bandera true sin tarjeta configurada da `ExtendedAgentCardNotConfiguredError`. [spec §13.3, L3164-L3165]

### 8.9 Caché de la tarjeta

- "Servers and clients **SHOULD** use standard HTTP caching mechanisms to reduce unnecessary network overhead." [spec §8.6, L2215]
- Lado del servidor: `Cache-Control` con `max-age`; un `ETag` "derived from the Agent Card's `version` field or a hash of the card content"; `Last-Modified` opcional. [spec §8.6.1, L2219-L2221]
- Lado del cliente: respetar RFC 9111; al caducar, usar peticiones condicionales ("`If-None-Match` with the stored `ETag`, or `If-Modified-Since`"); sin cabeceras de caché los clientes "**MAY** apply an implementation-specific default cache duration". [spec §8.6.2, L2225-L2227]

### 8.10 Alojamiento y descubrimiento de varios agentes

- Varios agentes tras un mismo host: cada uno "SHOULD have its own Agent Card published at an appropriate location", y los clientes usan el `supportedInterfaces` de esa tarjeta, incluido el `tenant` si lo hay. La spec no estandariza diseños de URL por tarjeta más allá de la única ruta well-known. [doc topics/multi-tenancy.md, L119-L123] [spec §8.2, L1978]


## 9. Negociación de versión del protocolo y cabeceras

### 9.1 Parámetros de servicio y cómo los lleva cada binding

- Definición: "A key-value map for passing horizontally applicable context or parameters with case-insensitive string keys and case-sensitive string values." El transporte depende del binding y "Custom protocol bindings **MUST** specify how service parameters are transmitted in their binding specification." [spec §3.2.6, L479]
- Los parámetros de servicio estándar son exactamente dos: `A2A-Extensions` ("Comma-separated list of extension URIs that the client wants to use for the request") y `A2A-Version` ("The A2A protocol version that the client is using"). [spec §3.2.6, L483-L486]
- Regla de nombres: "all service parameters defined by this specification will be prefixed with `a2a-`". [spec §3.2.6, L488]
- Binding JSON-RPC: los parámetros de servicio "MUST be transmitted using standard HTTP request headers". Los nombres son campos de cabecera HTTP, sin distinguir mayúsculas, y varios valores "SHOULD be comma-separated in a single header field". [spec §9.2, L2242-L2248]
- Binding HTTP+JSON: la misma regla ("MUST be transmitted using standard HTTP request headers"). [spec §11.2, L2757-L2763]
- Binding gRPC: "MUST be transmitted using gRPC metadata (headers)". Las claves se convierten "automatically converted to lowercase by gRPC", así que en el cable son `a2a-version` y `a2a-extensions`; las implementaciones "MUST extract A2A service parameters from gRPC metadata" y los servidores "SHOULD validate required service parameters (e.g., `A2A-Version`) from metadata". [spec §10.2, L2518-L2545]
- `A2A-Version` también puede enviarse como parámetro de petición: "Clients MAY provide the `A2A-Version` as a request parameter instead of a header", mostrado como `GET /tasks/task-123?A2A-Version=1.0`. Esto choca con las reglas de JSON-RPC y HTTP+JSON de que los parámetros de servicio "MUST" viajar en cabeceras; envía la cabecera. [spec §3.6.1, L724-L733] [spec §9.2, L2242]
- Los bindings personalizados deben documentar: mecanismo de transmisión, restricciones de valor, nombres reservados y un respaldo "when the protocol lacks native header support (e.g., passing service parameters in metadata)", por ejemplo un campo de metadata de petición `a2a-service-parameters`. [spec §12.3, L2999-L3009]

### 9.2 `A2A-Version`

- Formato: "The value MUST be in the format `Major.Minor` (e.g., “0.3”)." Solo se usan los dos componentes iniciales; los números de parche "SHOULD NOT be used in requests, responses and Agent Cards". [spec §14.2.1, L3297] [spec §3.6, L708]
- Deber del cliente: "Clients MUST send the `A2A-Version` header with each request to maintain compatibility after an agent upgrades to a new version of the protocol (except for 0.3 Clients - 0.3 will be assumed for empty header)." La razón declarada es también la visibilidad: enviarla "provides visibility to agents about version usage in the ecosystem". [spec §3.6.1, L712]
- Deber del servidor: "Agents MUST process requests using the semantics of the requested `A2A-Version` (matching `Major.Minor`). If the version is not supported by the interface, agents MUST return a `VersionNotSupportedError`." [spec §3.6.2, L737]
- Cabecera vacía o ausente: "Agents MUST interpret empty value as 0.3 version." Así que un cliente v1.0 que olvida la cabecera recibe semántica v0.3, no un error. [spec §3.6.2, L739]
- Varias versiones: "Agents CAN expose multiple interfaces for the same transport with different versions under the same or different URLs." Un cliente elige la interfaz cuyo `protocolVersion` habla y envía ese valor en `A2A-Version`. [spec §3.6.2, L741] [proto L351-L354]
- Error: `VersionNotSupportedError`, JSON-RPC `-32009`, HTTP `400 Bad Request`, gRPC `FAILED_PRECONDITION`. [spec §5.4, L1190]
- Política de SDK y cliente: las herramientas "MUST provide mechanisms to help clients manage protocol versioning, such as negotiation of the transport and protocol version used", y los clientes que necesitan las últimas funciones "should be configured to request specific versions and avoid automatic fallback to older versions, to prevent silently losing functionality." [spec §3.6.3, L745]
- Varios ejemplos de la spec copian `A2A-Version: 0.3` en peticiones v1.0 (las muestras de parámetros de servicio de JSON-RPC, gRPC, REST y la muestra IANA), y la tabla de parámetros de servicio lista `0.3` como valor de ejemplo. Un cliente v1.0 debe enviar `1.0` (el ejemplo GET de §3.6.1 lo hace). [spec §3.2.6, L486] [spec §9.2, L2257] [spec §10.2, L2532] [spec §11.2, L2772] [spec §14.2.1, L3302] [spec §3.6.1, L719]
- SPEC SILENT sobre cómo lista un servidor las versiones que soporta dentro del error (la muestra obsoleta de §6.4 usaba un array `supportedVersions`; `ErrorInfo.metadata` es de forma libre), sobre si debe avisarse de una cabecera ausente y sobre negociar hacia abajo automáticamente. [spec §6.4, L1466-L1477] [spec §11.6, L2910-L2914]
- La versión la llevan las interfaces, no la tarjeta: v1.0 movió `protocolVersion` de la parte alta de la tarjeta a cada `AgentInterface`, y el proto pide "the latest supported minor version per major version". [doc whats-new-v1.md, L128] [proto L351-L353]

### 9.3 `A2A-Extensions`

- Valor: "Comma-separated list of extension URIs that the client wants to use for the request", por ejemplo `https://example.com/extensions/geolocation/v1,https://standards.org/extensions/citations/v1`. [spec §3.2.6, L485]
- Plantilla IANA: "The A2A-Extensions header field contains a comma-separated list of extension URIs that the client wants to use for the request." [spec §14.2.2, L3318]
- El eco del servidor de las extensiones activadas no está en la spec normativa; la guía de extensiones dice "the response SHOULD include the `A2A-Extensions` header, listing all extensions that were successfully activated for that request." [doc topics/extensions.md, L168-L170]
- La activación y el tratamiento de `required` están en la sección 11; la spec dice que los clientes se apuntan mediante mecanismos específicos del binding. [spec §4.6.1, L1051]

### 9.4 Tipos de contenido y tipos de medio

| Contexto | tipo de medio | fuerza | cita |
|---|---|---|---|
| Petición y respuesta JSON-RPC | `application/json` | declarado como tipo de contenido para ambas | [spec §9.1, L2236] |
| Streaming JSON-RPC | `text/event-stream` | Server-Sent Events | [spec §9.1, L2238] [spec §9.4.2, L2322] |
| Petición y respuesta HTTP+JSON | `application/a2a+json` | "SHOULD be used" | [spec §11.1, L2750] |
| Streaming HTTP+JSON | `text/event-stream` | respuesta SSE | [spec §11.7, L2965] |
| Respuesta de error HTTP+JSON | `application/a2a+json` (muestra) | solo ejemplo | [spec §11.6, L2922] |
| POST de push notification | `application/a2a+json` | en el formato de petición especificado | [spec §4.3.3, L851] |
| gRPC | protobuf sobre HTTP/2 con TLS | "Serialization: Protocol Buffers version 3" | [spec §10.1, L2511-L2513] |
| Agent Card (pública, en la URI well-known) | no especificado | SPEC SILENT | [spec §8.2, L1978] |
| Respuesta de Agent Card extendida (muestra REST) | `application/a2a+json` | solo ejemplo | [spec §6.9, L1859-L1861] |

- Texto de registro: §14.1.1 es una plantilla de registro IANA para `application/a2a+json` (tipo `application`, subtipo `a2a+json`, "UTF-8 encoding MUST be used for JSON text", extensión de archivo `.a2a.json`). La plantilla está "intended for submission" a IANA y usa una dirección de contacto de marcador, así que no afirmes que el tipo ya está registrado. [spec §14.1.1, L3226-L3278] [spec §14, L3222]
- El registro dice que el tipo "is intended for the HTTP+JSON/REST binding", por eso JSON-RPC se queda en `application/json`. [spec §14.1.1, L3250]
- v1.0.1 cambió esta área: la entrada del CHANGELOG es "prefer application/a2a+json in HTTP binding" (#1753). La redacción ahora es SHOULD, no MUST, así que (consejo derivado) un servidor debería ser tolerante con `application/json` en peticiones HTTP+JSON; la spec no lo dice explícitamente. SPEC SILENT sobre si un servidor debe aceptar `application/json` o debe enviar `application/a2a+json`. [changelog, L8] [spec §11.1, L2750]
- Los ejemplos HTTP de la spec usan `Content-Type: application/a2a+json` para peticiones y respuestas, y `Accept: application/json` en un ejemplo GET. [spec §6.1, L1317-L1333] [spec §3.6.1, L721]

### 9.5 Multi-tenancy (`tenant`)

- Propósito y regla, del comentario del proto sobre `AgentInterface.tenant`: "An opaque string used for routing requests to a specific agent or tenant when multiple agents are served behind a single A2A endpoint. When set, clients MUST include this value in the `tenant` field of all request messages sent to this interface. The server is responsible for interpreting the value and routing requests accordingly; the protocol does not define its format or semantics." [proto L344-L350]
- La misma regla como MUST de selección de protocolo del cliente: "Set the `tenant` field in every request message to exactly the value declared in the selected `AgentInterface` entry (omit the field if `tenant` is not set in that entry)". [spec §8.3.2, L2000]
- Todo mensaje de petición lleva el campo opcional: su comentario dice "Optional. Opaque routing identifier. Must match the `tenant` value from the selected `AgentInterface` in the Agent Card when that field is set." Eso incluye `TaskPushNotificationConfig` (usado como petición de creación). [proto L649-L651] [proto L470-L472]
- HTTP+JSON: el proto define una segunda ruta para cada operación con un segmento inicial `/{tenant}` en la ruta (por ejemplo `POST /{tenant}/message:send`, `GET /{tenant}/tasks/{id=*}`, `GET /{tenant}/extendedAgentCard`). La prosa nunca menciona estas rutas. SPEC SILENT sobre cómo interactúan un `tenant` en el cuerpo y un `{tenant}` en la ruta cuando están ambos. [proto L26] [proto L49] [proto L126] [spec §11.3.1, L2785-L2788]
- Derivado: gRPC y JSON-RPC llevan `tenant` como campo normal del mensaje de petición (en JSON-RPC, un miembro de `params`). El cambio de 1.0.0 fue "Natively Support Multi-tenancy on gRPC through an additional scope field on the request". [changelog, L38] [spec §8.3.2, L2000]
- SPEC SILENT sobre el comportamiento del servidor cuando `tenant` falta o no coincide con un tenant conocido (tipo de error, estado). Consejo derivado: usa la categoría de validación (`INVALID_ARGUMENT`, `400`, `-32602`) o la regla de no encontrado si el tenant es desconocido, y evita filtrar la existencia del tenant. [spec §3.3.2, L518-L528]
- Tres estilos de enrutado se documentan en la guía de multi-tenancy: enrutado por subruta URL con el `url` propio de cada tarjeta, enrutado por cabecera de autenticación y enrutado por cuerpo con `tenant`. "are not mutually exclusive". [doc topics/multi-tenancy.md, L16-L21] [doc topics/multi-tenancy.md, L109-L111]
- El requisito del cliente repetido en la guía: "The client **MUST** always echo the `tenant` value from the selected `AgentInterface` entry back in every request message." [doc topics/multi-tenancy.md, L98-L101]
- La multi-tenancy es también un asunto de autorización: los modelos de autorización pueden basarse en "Organizational or tenant boundaries (multi-tenant authorization)". [spec §13.1, L3086]


### 9.6 Qué exige cada binding estándar (secciones 9.1, 10.1 y 11.1, literal)

- "Protocol: JSON-RPC 2.0 over HTTP(S)" [spec §9.1, L2235]
- "Content-Type: `application/json` for requests and responses" [spec §9.1, L2236]
- "Method Naming: PascalCase method names matching gRPC conventions (e.g., `SendMessage`, `GetTask`)" [spec §9.1, L2237]
- "Streaming: Server-Sent Events (`text/event-stream`)" [spec §9.1, L2238]
- "Protocol: gRPC over HTTP/2 with TLS" [spec §10.1, L2511]
- "Definition: Use the normative Protocol Buffers definition in `specification/a2a.proto`" [spec §10.1, L2512]
- "Serialization: Protocol Buffers version 3" [spec §10.1, L2513]
- "Service: Implement the `A2AService` gRPC service" [spec §10.1, L2514]
- "Protocol: HTTP(S) with JSON payloads" [spec §11.1, L2749]
- "Content-Type: application/a2a+json SHOULD be used for requests and responses" [spec §11.1, L2750]
- "Methods: Standard HTTP verbs (GET, POST, PUT, DELETE)" [spec §11.1, L2751]
- "URL Patterns: RESTful resource-based URLs" [spec §11.1, L2752]
- "Streaming: Server-Sent Events for real-time updates" [spec §11.1, L2753]

### 9.7 Equivalencia funcional y selección de protocolo (secciones 5.1 y 5.2, literal)

- "When an agent supports multiple protocols, all supported protocols MUST:" [spec §5.1, L1147]
- "Identical Functionality: Provide the same set of operations and capabilities" [spec §5.1, L1149]
- "Consistent Behavior: Return semantically equivalent results for the same requests" [spec §5.1, L1150]
- "Same Error Handling: Map errors consistently using appropriate protocol-specific codes" [spec §5.1, L1151]
- "Equivalent Authentication: Support the same authentication schemes declared in the AgentCard" [spec §5.1, L1152]
- "Agent Declaration: Agents MUST declare all supported protocols in their AgentCard" [spec §5.2, L1156]
- "Client Choice: Clients MAY choose any protocol declared by the agent" [spec §5.2, L1157]
- "Fallback Behavior: Clients SHOULD implement fallback logic for alternative protocols" [spec §5.2, L1158]

### 9.8 Bindings de protocolo personalizados (secciones 5.8 y 12, literal)

- "Custom protocol bindings SHOULD be identified by a URI. Using a URI as the identifier provides globally unique identification across all implementers. The `protocolBinding` field in the Agent Card's `supportedInterfaces` entry SHOULD be a URI:" [spec §5.8, L1279-L1283]
- "When a breaking change is introduced to a binding, a new URI MUST be used" [spec §5.8, L1297]
- "While the A2A protocol provides three standard bindings (JSON-RPC, gRPC, and HTTP+JSON/REST), implementers MAY create custom protocol bindings to support additional transport mechanisms or communication patterns. Custom bindings MUST comply with all requirements defined in Section 5 (Protocol Binding Requirements and Interoperability). This section provides additional guidelines specific to developing custom bindings." [spec §12, L2977]
- "Custom protocol bindings MUST:" [spec §12.1, L2981]
- "Implement All Core Operations: Support all operations defined in Section 3 (A2A Protocol Operations)" [spec §12.1, L2983]
- "Preserve Data Model: Use data structures functionally equivalent to those defined in Section 4 (Protocol Data Model)" [spec §12.1, L2984]
- "Maintain Semantics: Ensure operations behave consistently with the abstract operation definitions" [spec §12.1, L2985]
- "Document Completely: Provide comprehensive documentation of the binding specification" [spec §12.1, L2986]
- "Custom bindings MUST provide clear mappings for:" [spec §12.2, L2990]
- "Protocol Buffer Types: Define how each Protocol Buffer message type is represented" [spec §12.2, L2992]
- "Timestamps: Follow the conventions in Section 5.6.1 (Timestamps)" [spec §12.2, L2993]
- "Binary Data: Specify encoding for binary content (e.g., base64 for text-based protocols)" [spec §12.2, L2994]
- "Enumerations: Define representation of enum values (e.g., strings, integers)" [spec §12.2, L2995]
- "As specified in Section 3.2.6 (Service Parameters), custom protocol bindings MUST document how service parameters are transmitted. The binding specification MUST address:" [spec §12.3, L2999]
- "Transmission Mechanism: The protocol-specific method for transmitting service parameter key-value pairs" [spec §12.3, L3001]
- "Value Constraints: Any limitations on service parameter values (e.g., character encoding, size limits)" [spec §12.3, L3002]
- "Reserved Names: Any service parameter names reserved by the binding itself" [spec §12.3, L3003]
- "Fallback Strategy: What happens when the protocol lacks native header support (e.g., passing service parameters in metadata)" [spec §12.3, L3004]
- "Custom bindings MUST:" [spec §12.4, L3013]
- "Map Standard Errors: Provide mappings for all A2A-specific error types defined in Section 3.2.2 (Error Handling)" [spec §12.4, L3015]
- "Preserve Error Information: Ensure error details are accessible to clients" [spec §12.4, L3016]
- "Use Appropriate Codes: Map to protocol-native error codes where applicable" [spec §12.4, L3017]
- "Document Error Format: Specify the structure of error responses" [spec §12.4, L3018]
- "If the binding supports streaming operations:" [spec §12.5, L3022]
- "Define Stream Mechanism: Document how streaming is implemented (e.g., WebSockets, long-polling, chunked encoding)" [spec §12.5, L3024]
- "Event Ordering: Specify ordering guarantees for streaming events" [spec §12.5, L3025]
- "Reconnection: Define behavior for connection interruption and resumption" [spec §12.5, L3026]
- "Stream Termination: Specify how stream completion is signaled" [spec §12.5, L3027]
- "If streaming is not supported, the binding MUST clearly document this limitation in the Agent Card." [spec §12.5, L3029]
- "Custom bindings MUST be declared in the Agent Card:" [spec §12.7, L3042]
- "Transport Identifier: Use a URI to identify the binding (see Section 5.8)" [spec §12.7, L3044]
- "Endpoint URL: Provide the full URL where the binding is available" [spec §12.7, L3045]
- "Custom binding implementers SHOULD:" [spec §12.8, L3062]
- "Test Against Reference: Verify behavior matches standard bindings" [spec §12.8, L3064]
- "Document Differences: Clearly note any deviations from standard binding behavior" [spec §12.8, L3065]
- "Provide Examples: Include sample requests and responses" [spec §12.8, L3066]
- "Test Edge Cases: Verify handling of error conditions, large payloads, and long-running tasks" [spec §12.8, L3067]
- Las URI oficiales de bindings personalizados usan `https://a2a-protocol.org/bindings/` y los repositorios oficiales usan el prefijo `cpb-` (experimental: `experimental-cpb-`); los SDK "SHOULD implement official custom protocol bindings" y deben mantenerlos desactivados por defecto. [doc topics/extension-and-binding-governance.md, L17-L21] [doc topics/extension-and-binding-governance.md, L154-L158]


## 10. Consideraciones de seguridad

Esta sección cita cada enunciado RFC 2119 que la spec hace sobre seguridad, agrupado por tema. Cada viñeta es una cita literal (sin énfasis markdown ni destinos de enlace, con las comillas internas mostradas como comillas tipográficas) con su ubicación exacta, para que un manual pueda citar requisitos sin parafrasear. El capítulo de seguridad consolidado de la spec es §13, con §7 (autenticación y autorización), §3.3.2 (deberes de error) y las notas de seguridad IANA de §14 añadiendo más. Los enunciados de guías no normativas van marcados con `doc`.

- The security model in one sentence: A2A "treats agents as standard enterprise applications, relying on established web security practices. Identity information is handled at the protocol layer, not within A2A semantics." [spec §7, L1873]

### 10.1 Seguridad del transporte

- "Production deployments MUST use encrypted communication (HTTPS for HTTP-based bindings, TLS for gRPC). Implementations SHOULD use modern TLS configurations (TLS 1.3+ recommended) with strong cipher suites." [spec §7.1, L1879]
- "A2A Clients SHOULD verify the A2A Server's identity by validating its TLS certificate against trusted certificate authorities (CAs) during the TLS handshake." [spec §7.2, L1883]
- "Production deployments MUST use encrypted communication (HTTPS for HTTP-based bindings, TLS for gRPC)" [spec §13.4, L3173]
- "Implementations SHOULD use modern TLS configurations (TLS 1.3+ recommended) with strong cipher suites" [spec §13.4, L3174]
- "Agents SHOULD enforce HSTS (HTTP Strict Transport Security) headers when using HTTP-based bindings" [spec §13.4, L3175]
- "Implementations SHOULD disable support for deprecated SSL/TLS versions (SSLv3, TLS 1.0, TLS 1.1)" [spec §13.4, L3176]
- "Implementations SHOULD support HTTPS to ensure authenticity and integrity of the Agent Card" [spec §14.3, L3342]
- "Credentials SHOULD be transmitted only over encrypted connections" [spec §13.4, L3188]
- "The URL where this interface is available. Must be a valid absolute HTTPS URL in production. Example: “https://api.example.com/a2a/v1”, “https://grpc.example.com/a2a”" [proto L337-L338]
- "URL to the OAuth2 authorization server metadata RFC 8414. TLS is required." [proto L547-L548]
- "The authorization URL to be used for this flow. This MUST be in the form of a URL. The OAuth2 standard requires the use of TLS" [proto L609-L610]
- gRPC corre "over HTTP/2 with TLS" y los tres bindings estándar quedan cubiertos por la regla HTTPS de arriba; la guía añade que "TLS 1.2 or higher is recommended", lo que es más débil que el "TLS 1.3+ recommended" de la spec. Sigue la spec. [spec §10.1, L2511] [spec §7.1, L1879] [doc topics/enterprise-ready.md, L22-L24]

### 10.2 Autenticación

- "Discovery of Requirements: The client discovers the server's required authentication schemes via the `securitySchemes` field in the AgentCard." [spec §7.3, L1887]
- "Credential Acquisition (Out-of-Band): The client obtains the necessary credentials through an out-of-band process specific to the required authentication scheme." [spec §7.3, L1888]
- "Credential Transmission: The client includes these credentials in protocol-appropriate headers or metadata for every A2A request." [spec §7.3, L1889]
- "MUST authenticate every incoming request based on the provided credentials and its declared authentication requirements." [spec §7.4, L1895]
- "SHOULD use appropriate binding-specific error codes for authentication challenges or rejections." [spec §7.4, L1896]
- "SHOULD provide relevant authentication challenge information with error responses." [spec §7.4, L1897]
- "Servers MUST reject requests with invalid or missing authentication credentials" [spec §3.3.2, L505]
- "Servers SHOULD include authentication challenge information in the error response" [spec §3.3.2, L506]
- "Servers SHOULD specify which authentication scheme is required" [spec §3.3.2, L507]
- "Equivalent Authentication: Support the same authentication schemes declared in the AgentCard" [spec §5.1, L1152]
- "Server-Side Validation: The A2A server must authenticate every incoming request using the credentials provided in the HTTP headers." [doc topics/enterprise-ready.md, L47-L48]
- "`401 Unauthorized`: If the credentials are missing or invalid. This response should include a `WWW-Authenticate` header to inform the client about the supported authentication methods." [doc topics/enterprise-ready.md, L51-L53]
- "API keys, tokens, and other credentials MUST be treated as secrets" [spec §13.4, L3186]
- "Credentials SHOULD be rotated periodically" [spec §13.4, L3187]
- "Agents SHOULD implement credential revocation mechanisms" [spec §13.4, L3189]
- "Agents SHOULD log authentication failures and implement rate limiting to prevent brute-force attacks" [spec §13.4, L3190]
- The guide states that payloads carry no identity: "A2A protocol payloads, such as `JSON-RPC` messages, don't carry user or client identity information directly. Identity is established at the transport/HTTP layer." [doc topics/enterprise-ready.md, L36-L38]

### 10.3 Autorización y alcance de datos

- "Once authenticated, the A2A Server authorizes requests based on the authenticated identity and its own policies. Authorization logic is implementation-specific and MAY consider:" [spec §7.5, L1901]
- "Servers MUST return an authorization error when the authenticated client lacks required permissions" [spec §3.3.2, L512]
- "Servers SHOULD indicate what permission or scope is missing (without leaking sensitive information about resources the client cannot access)" [spec §3.3.2, L513]
- "Servers MUST NOT reveal the existence of resources the client is not authorized to access" [spec §3.3.2, L514]
- "Servers MUST return a not found error when a requested resource does not exist or is not accessible to the authenticated client" [spec §3.3.2, L526]
- "Servers SHOULD NOT distinguish between “does not exist” and “not authorized” to prevent information leakage" [spec §3.3.2, L527]
- "The operation MUST return only tasks visible to the authenticated client and MUST use cursor-based pagination for performance and consistency. Tasks MUST be sorted by last update time in descending order. Implementations MUST implement appropriate authorization scoping to ensure clients can only access authorized tasks. See Section 13.1 Data Access and Authorization Scoping for detailed security requirements." [spec §3.1.4, L254]
- "Implementations MUST ensure appropriate scope limitation based on the authenticated caller's authorization boundaries. This applies to all operations that access or list tasks and other resources." [spec §13.1, L3075]
- "Servers MUST implement authorization checks on every A2A Protocol Operations request" [spec §13.1, L3079]
- "Implementations MUST scope results to the caller's authorized access boundaries as defined by the agent's authorization model" [spec §13.1, L3080]
- "Even when `contextId` or other filter parameters are not specified in requests, implementations MUST scope results to the caller's authorized access boundaries" [spec §13.1, L3081]
- "`List Tasks`: MUST only return tasks visible to the authenticated client according to the agent's authorization model" [spec §13.1, L3091]
- "`Get Task`: MUST verify the authenticated client has access to the requested task according to the agent's authorization model" [spec §13.1, L3092]
- "Task-related operations (Cancel, Subscribe, Push Notification Config): MUST verify the client has appropriate access rights according to the agent's authorization model" [spec §13.1, L3093]
- "Authorization checks MUST occur before any database queries or operations that could leak information about the existence of resources outside the caller's authorization scope" [spec §13.1, L3098]
- "Agents SHOULD document their authorization model and access control policies" [spec §13.1, L3099]
- "Data and Action-Level Authorization: Agents that interact with backend systems, databases, or tools must enforce appropriate authorization before performing sensitive actions or accessing sensitive data through those underlying resources. The agent acts as a gatekeeper." [doc topics/enterprise-ready.md, L77-L80]
- "Principle of Least Privilege: Agents must grant only the necessary permissions required for a client or user to perform their intended operations through the A2A interface." [doc topics/enterprise-ready.md, L81-L83]

### 10.4 Seguridad de las push notifications

- "The agent MUST include authentication credentials in the request headers as specified in the `PushNotificationConfig.authentication` field. The format follows standard HTTP authentication patterns (Bearer tokens, Basic auth, etc.)." [spec §4.3.3, L873]
- "The operation MUST return configuration details including webhook URL and notification settings. The operation MUST fail if the configuration does not exist or the client lacks access." [spec §3.1.8, L360]
- "Clients MUST respond with HTTP 2xx status codes to acknowledge successful receipt" [spec §4.3.3, L877]
- "Clients SHOULD process notifications idempotently, as duplicate deliveries may occur" [spec §4.3.3, L878]
- "Clients MUST validate the task ID matches an expected task" [spec §4.3.3, L879]
- "Clients SHOULD implement appropriate security measures to verify the notification source" [spec §4.3.3, L880]
- "Agents MUST attempt delivery at least once for each configured webhook" [spec §4.3.3, L884]
- "Agents MAY implement retry logic with exponential backoff for failed deliveries" [spec §4.3.3, L885]
- "Agents SHOULD include a reasonable timeout for webhook requests (recommended: 10-30 seconds)" [spec §4.3.3, L886]
- "Agents MAY stop attempting delivery after a configured number of consecutive failures" [spec §4.3.3, L887]
- "Agents MUST include authentication credentials in webhook requests as specified in `PushNotificationConfig.authentication`" [spec §13.2, L3109]
- "Agents SHOULD implement reasonable timeout values for webhook requests (recommended: 10-30 seconds)" [spec §13.2, L3110]
- "Agents SHOULD implement retry logic with exponential backoff for failed deliveries" [spec §13.2, L3111]
- "Agents MAY stop attempting delivery after a configured number of consecutive failures" [spec §13.2, L3112]
- "Agents SHOULD validate webhook URLs to prevent SSRF (Server-Side Request Forgery) attacks:" [spec §13.2, L3113]
- "Reject private IP ranges (127.0.0.0/8, 10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16)" [spec §13.2, L3114]
- "Reject localhost and link-local addresses" [spec §13.2, L3115]
- "Implement URL allowlists where appropriate" [spec §13.2, L3116]
- "Clients MUST validate webhook authenticity using the provided authentication credentials" [spec §13.2, L3120]
- "Clients SHOULD verify the task ID in the payload matches an expected task they created" [spec §13.2, L3121]
- "Clients MUST respond with HTTP 2xx status codes to acknowledge successful receipt" [spec §13.2, L3122]
- "Clients SHOULD process notifications idempotently, as duplicate deliveries may occur" [spec §13.2, L3123]
- "Clients SHOULD implement rate limiting to prevent webhook flooding" [spec §13.2, L3124]
- "Clients SHOULD use HTTPS endpoints for webhook URLs to ensure confidentiality" [spec §13.2, L3125]
- "Webhook URLs SHOULD use HTTPS to protect payload confidentiality in transit" [spec §13.2, L3129]
- "Authentication tokens in `PushNotificationConfig` SHOULD be treated as secrets and rotated periodically" [spec §13.2, L3130]
- "Agents SHOULD securely store push notification configurations and credentials" [spec §13.2, L3131]
- "Clients SHOULD use unique, single-purpose tokens for each push notification configuration" [spec §13.2, L3132]
- "Webhook URL Validation: Servers SHOULD NOT blindly trust and send POST requests to any URL provided by a client. Malicious clients could provide URLs pointing to internal services or unrelated third-party systems, leading to Server-Side Request Forgery (SSRF) attacks or acting as Distributed Denial of Service (DDoS) amplifiers." [doc topics/streaming-and-async.md, L83]
- "Authenticating to the Client's Webhook: The A2A Server MUST authenticate itself to the client's webhook URL according to the scheme specified in `PushNotificationConfig.authentication`. Common schemes include Bearer Tokens (OAuth 2.0), API keys, HMAC signatures, or mutual TLS (mTLS)." [doc topics/streaming-and-async.md, L85]
- "Authenticating the A2A Server: The webhook endpoint MUST rigorously verify the authenticity of incoming notification requests to ensure they originate from the legitimate A2A Server and not an imposter." [doc topics/streaming-and-async.md, L89]
- "Timestamps: Notifications SHOULD include a timestamp. The webhook SHOULD reject notifications that are too old." [doc topics/streaming-and-async.md, L92]

### 10.5 Control de acceso a la Agent Card extendida

- "Authentication: The client MUST authenticate the request using one of the schemes declared in the public `AgentCard.securitySchemes` and `AgentCard.security` fields." [spec §3.1.11, L423]
- "Card Replacement: Clients retrieving this extended card SHOULD replace their cached public Agent Card with the content received from this endpoint for the duration of their authenticated session or until the card's version changes." [spec §3.1.11, L425]
- "The `Get Extended Agent Card` operation MUST require authentication" [spec §13.3, L3142]
- "Agents MUST authenticate requests using one of the schemes declared in the public `AgentCard.securitySchemes` and `AgentCard.security` fields" [spec §13.3, L3143]
- "Agents MAY return different extended card content based on the authenticated client's identity or authorization level" [spec §13.3, L3144]
- "Agents SHOULD implement appropriate caching headers to control client-side caching of extended cards" [spec §13.3, L3145]
- "Extended cards SHOULD NOT include sensitive information that could be exploited if leaked (e.g., internal service URLs, unmasked credentials)" [spec §13.3, L3156]
- "Agents MUST validate that clients have appropriate permissions before returning privileged information in extended cards" [spec §13.3, L3157]
- "Clients retrieving extended cards SHOULD replace their cached public Agent Card with the extended version for the duration of their authenticated session" [spec §13.3, L3158]
- "Agents SHOULD version extended cards appropriately and honor client cache invalidation" [spec §13.3, L3159]
- "When `capabilities.extendedAgentCard` is `false` or not present, the operation MUST return `UnsupportedOperationError`" [spec §13.3, L3164]
- "When support is declared but no extended card is configured, the operation MUST return `ExtendedAgentCardNotConfiguredError`" [spec §13.3, L3165]

### 10.6 Integridad de la Agent Card (firmas) y contenido de la tarjeta

- "Agent Cards MAY be digitally signed using JSON Web Signature (JWS) as defined in RFC 7515 to ensure authenticity and integrity. Signatures allow clients to verify that an Agent Card has not been tampered with and originates from the claimed provider." [spec §8.4, L2004]
- "Before signing, the Agent Card content MUST be canonicalized using the JSON Canonicalization Scheme (JCS) as defined in RFC 8785. This ensures consistent signature generation and verification across different JSON implementations." [spec §8.4.1, L2008]
- "Signature Field Exclusion: The `signatures` field itself MUST be excluded from the content being signed to avoid circular dependencies." [spec §8.4.1, L2023]
- "Clients verifying Agent Card signatures MUST:" [spec §8.4.3, L2119]
- "Extract the signature from the `signatures` array" [spec §8.4.3, L2121]
- "Retrieve the public key using the `kid` and `jku` (or from a trusted key store)" [spec §8.4.3, L2122]
- "Remove properties with default values from the received Agent Card" [spec §8.4.3, L2123]
- "Exclude the `signatures` field" [spec §8.4.3, L2124]
- "Canonicalize the resulting JSON using RFC 8785" [spec §8.4.3, L2125]
- "Verify the signature against the canonicalized payload" [spec §8.4.3, L2126]
- "Clients SHOULD verify at least one signature before trusting an Agent Card" [spec §8.4.3, L2130]
- "Public keys SHOULD be retrieved over secure channels (HTTPS)" [spec §8.4.3, L2131]
- "Expired or revoked keys MUST NOT be used for verification" [spec §8.4.3, L2133]
- "The Agent Card MAY contain public information about an agent's capabilities and SHOULD NOT include sensitive credentials or internal implementation details" [spec §14.3, L3341]
- "Clients SHOULD verify signatures when present to ensure the Agent Card has not been tampered with" [spec §14.3, L3344]
- "Extended Agent Cards retrieved via authenticated endpoints (Section 3.1.11) MAY contain additional information and MUST enforce appropriate access controls" [spec §14.3, L3345]

### 10.7 Autorización dentro de la tarea (`TASK_STATE_AUTH_REQUIRED`)

- "To request that a client fulfills an authorization request, the agent:" [spec §7.6.1, L1923]
- "MUST use a Task to track the operation it is performing" [spec §7.6.1, L1925]
- "MUST transition the TaskState to `TASK_STATE_AUTH_REQUIRED`" [spec §7.6.1, L1926]
- "MUST include a TaskStatus message explaining the required authorization, unless the details of the authorization have been negotiated out-of-band or via an extension" [spec §7.6.1, L1927]
- "Agents MUST arrange to receive credentials via an out-of-band means, unless an in-band mechanism has been negotiated out-of-band or via an extension." [spec §7.6.1, L1929]
- "If the credential is received out-of-band, the agent SHOULD maintain any active response streams with the client after setting the TaskState to `TASK_STATE_AUTH_REQUIRED`. The agent MAY immediately continue Task processing after receiving the credential, without a requirement that clients send a follow-up message." [spec §7.6.1, L1931]
- "Agents SHOULD support receiving messages directed to the Task while the Task remains in `TASK_STATE_AUTH_REQUIRED`. This enables clients to negotiate, correct, or reject an authorization request." [spec §7.6.1, L1933]
- "If the client is itself an A2A agent actively processing a Task, the client may further delegate the authorization request to its client by transitioning its own Task to `TASK_STATE_AUTH_REQUIRED`. The client SHOULD follow all In-Task Authorization Agent Responsibilities. This enables forming a chain of Tasks in `TASK_STATE_AUTH_REQUIRED`." [spec §7.6.2, L1945]
- "Clients may not be aware of when the agent receives credentials out-of-band and subsequently continues Task processing. If a client does not have an active response stream open with the agent, the client risks missing Task updates. To avoid this, a client SHOULD perform one of the following:" [spec §7.6.2, L1947]
- "Agents SHOULD receive credentials for in-task authorization requests out of band via a secure channel, such as HTTPS. This ensures that credentials are provided directly to the agent." [spec §7.6.3, L1955]
- "In-band credential exchange may be negotiated via out-of-band means or by using extensions. In-band credential exchange can allow credentials to be passed across chains of multiple A2A agents, exposing those credentials to each agent participating in the chain." [spec §7.6.3, L1957]
- "Credentials SHOULD be bound to the agent which originated the request, such that only this agent is able to use the credentials. This ensures that credentials propagating through a chain of A2A requests are only usable by the requesting agent." [spec §7.6.3, L1961]
- "Credentials containing sensitive information SHOULD be only readable by the agent which originated the request, such as by encrypting the credential." [spec §7.6.3, L1962]

### 10.8 Validación de entrada, límites y contenido de archivos o URL

- "Servers MUST validate all input parameters before processing" [spec §3.3.2, L519]
- "Agents MUST validate all input parameters before processing" [spec §13.4, L3180]
- "Agents SHOULD implement appropriate limits on message sizes, file sizes, and request complexity" [spec §13.4, L3181]
- "Agents SHOULD sanitize or validate file content types and reject unexpected media types" [spec §13.4, L3182]
- "Content MUST be validated against the A2A protocol schema before processing" [spec §14.1.1, L3243]
- "Implementations MUST sanitize user-provided content to prevent injection attacks" [spec §14.1.1, L3244]
- "File references within A2A messages MUST be validated to prevent server-side request forgery (SSRF)" [spec §14.1.1, L3245]
- "Encoding considerations: Binary (UTF-8 encoding MUST be used for JSON text)" [spec §14.1.1, L3238]
- "The `raw` byte content of a file. In JSON serialization, this is encoded as a base64 string." [proto L228]
- "A `url` pointing to the file's content." [proto L230]

### 10.9 Credenciales, registro, auditoría, limitación de tasa, privacidad

- "Agents SHOULD log security-relevant events (authentication failures, authorization denials, suspicious requests)" [spec §13.4, L3194]
- "Agents SHOULD implement monitoring for unusual patterns (rapid task creation, excessive cancellations)" [spec §13.4, L3195]
- "Agents SHOULD provide audit trails for sensitive operations" [spec §13.4, L3196]
- "Logs MUST NOT include sensitive information (credentials, personal data) unless required and properly protected" [spec §13.4, L3197]
- "Agents SHOULD implement rate limiting on all operations" [spec §13.4, L3201]
- "Agents SHOULD return appropriate error responses when rate limits are exceeded" [spec §13.4, L3202]
- "Agents MAY implement different rate limits for different operations or user tiers" [spec §13.4, L3203]
- "Agents MUST comply with applicable data protection regulations" [spec §13.4, L3207]
- "Agents SHOULD provide mechanisms for users to request deletion of their data" [spec §13.4, L3208]
- "Agents SHOULD implement appropriate data retention policies" [spec §13.4, L3209]
- "Agents SHOULD minimize logging of sensitive or personal information" [spec §13.4, L3210]

### 10.10 Mensajes, historial y artefactos como superficie de protección de datos

- "Messages SHOULD NOT be used to deliver task outputs. Results SHOULD BE returned using Artifacts associated with a Task. This separation allows for a clear distinction between communication (Messages) and data output (Artifacts)." [spec §3.7, L758]
- "The Task History field contains Messages exchanged during task execution. However, not all Messages are guaranteed to be persisted in the Task history; for example, transient informational messages may not be stored. Messages exchanged prior to task creation may not be stored in Task history. The agent is responsible to determine which Messages are persisted in the Task History." [spec §3.7, L760]
- "Clients using streaming to retrieve task updates MAY not receive all status update messages if the client is disconnected and then reconnects. Messages MUST NOT be considered a reliable delivery mechanism for critical information." [spec §3.7, L762]
- "Agents MAY choose to persist all Messages that contain important information in the Task history to ensure clients can retrieve it later. However, clients MUST NOT rely on this behavior unless negotiated out-of-band." [spec §3.7, L764]
- "Sensitive information in task history and artifacts MUST be protected according to applicable data protection regulations" [spec §14.1.1, L3247]
- "Sensitivity Awareness: Implementers must be acutely aware of the sensitivity of data exchanged in Message and Artifact parts of A2A interactions." [doc topics/enterprise-ready.md, L90-L92]
- "Compliance: Ensure compliance with relevant data privacy regulations such as GDPR, CCPA, and HIPAA, based on the domain and data involved." [doc topics/enterprise-ready.md, L93-L94]
- "Data Minimization: Avoid including or requesting unnecessarily sensitive information in A2A exchanges." [doc topics/enterprise-ready.md, L95-L96]
- "Secure Handling: Protect data both in transit, using TLS as mandated, and at rest if persisted by agents, according to enterprise data security policies and regulatory requirements." [doc topics/enterprise-ready.md, L97-L99]

### 10.11 Bindings personalizados y extensiones

- "Custom protocol bindings MUST address security considerations in their specification" [spec §13.4, L3214]
- "Custom bindings SHOULD follow the same security principles as standard bindings" [spec §13.4, L3215]
- "Custom bindings MUST document authentication integration and credential transmission" [spec §13.4, L3216]
- "Custom bindings MUST:" [spec §12.6, L3033]
- "Support Standard Schemes: Implement authentication schemes declared in the Agent Card" [spec §12.6, L3035]
- "Document Integration: Specify how credentials are transmitted in the protocol" [spec §12.6, L3036]
- "Handle Challenges: Define how authentication challenges are communicated" [spec §12.6, L3037]
- "Maintain Security: Follow security best practices for the transport protocol" [spec §12.6, L3038]
- "Input Validation: Any new data fields, parameters, or methods introduced by an extension MUST be rigorously validated. Treat all extension-related data from an external party as untrusted input." [doc topics/extensions.md, L267-L269]
- "Scope of Required Extensions: Be mindful when marking an extension as `required: true` in an Agent Card. This creates a hard dependency for all clients and should only be used for extensions fundamental to the agent's core function and security (for example, a message signing extension)." [doc topics/extensions.md, L270-L274]
- "Authentication and Authorization: If an extension adds new methods, the implementation MUST ensure these methods are subject to the same authentication and authorization checks as the core A2A methods. An extension MUST NOT provide a way to bypass the agent's primary security controls." [doc topics/extensions.md, L275-L279]


## 11. Extensiones

### 11.1 Qué es una extensión

- Spec definition: "A mechanism for agents to provide additional functionality or data beyond the core A2A specification." Extensions are for "additional functionality or data beyond the core specification while maintaining backward compatibility and interoperability". [spec §2.2, L145] [spec §4.6, L1000]
- Objetivos declarados: dejar que los agentes declaren "protocol enhancements or vendor-specific features", mantener la compatibilidad con clientes que no soportan una extensión dada, habilitar "innovation through experimental or domain-specific features without modifying the core protocol" y dar a las funciones de la comunidad un camino hacia el núcleo. [spec §4.6, L1000]
- The extensions guide: "Extensions are identified by a URI and defined by their own specification. Anyone is able to define, publish, and implement an extension." [doc topics/extensions.md, L12-L13]

### 11.2 Declaración (Agent Card)

- Los agentes declaran soporte en la tarjeta: "Agents declare their supported extensions in the AgentCard using the `extensions` field, which contains an array of AgentExtension objects." En el modelo v1.0 ese array es `capabilities.extensions`, como muestra el propio ejemplo de la spec. [spec §4.6.1, L1004] [spec §4.6.1, L1019-L1034] [proto L416-L417]
- Cada `AgentExtension` tiene `uri` ("The unique URI identifying the extension."), `description` ("A human-readable description of how this agent uses the extension."), `required` ("If true, the client must understand and comply with the extension's requirements.") y `params` ("Optional. Extension-specific configuration parameters.", un objeto JSON). Ninguno está anotado REQUIRED. [proto L423-L432]
- La guía de extensiones muestra `params` llevando datos de la extensión dentro de la declaración, por ejemplo un array `hints`. Su tarjeta de ejemplo aún usa un `"url"` de nivel superior; la tarjeta debe usar `supportedInterfaces` (corregido en main). [doc topics/extensions.md, L96-L108] [doc topics/extensions.md, L93]
- Convenciones de URI: las extensiones oficiales usan el prefijo `https://a2a-protocol.org/extensions/` y viven en repositorios con el prefijo `ext-` (experimental: `experimental-ext-`); los terceros usan sus propias URI. [doc topics/extensions.md, L56-L60] [doc topics/extension-and-binding-governance.md, L17-L21]
- Versioning in the URI: "Extensions **SHOULD** include version information in their URI identifier. This allows clients and agents to negotiate compatible versions of extensions during interactions. A new URI **MUST** be created for breaking changes to an extension." [spec §4.6.3, L1139]

### 11.3 Activación por petición

- El cliente se apunta en cada petición: "Clients indicate their desire to opt into the use of specific extensions through binding-specific mechanisms such as HTTP headers, gRPC metadata, or JSON-RPC request parameters that identify the extension identifiers they wish to utilize during the interaction." [spec §4.6.1, L1051]
- El mecanismo concreto es el parámetro de servicio `A2A-Extensions`: una cabecera HTTP (bindings JSON-RPC y HTTP+JSON) o una clave de metadata gRPC en minúsculas `a2a-extensions`, con una lista de URI separadas por comas. (Pese a la redacción de §4.6.1, §9.2 sitúa los parámetros de servicio JSON-RPC en cabeceras HTTP, no en `params`.) [spec §3.2.6, L485] [spec §9.2, L2242-L2248] [spec §10.2, L2518-L2524]
- Ejemplo de la spec: `POST /message:send` con `A2A-Extensions: https://example.com/extensions/geolocation/v1,https://standards.org/extensions/citations/v1`, y un mensaje cuyo array `extensions` y mapa `metadata` están indexados por la URI de la extensión. [spec §4.6.1, L1055-L1075]
- Existen dos listas separadas: la cabecera `A2A-Extensions` a nivel de petición (lo que el cliente activa para esta llamada) y los arrays `extensions` a nivel de objeto en `Message` y `Artifact` (qué extensiones están "present or contributed to" ese objeto). Su relación no se detalla; el ejemplo de la spec fija ambas. [proto L273-L274] [proto L291-L292] [spec §4.6.1, L1060-L1066]
- Estado por defecto (guía): "Extensions default to being inactive, providing a baseline experience for extension-unaware clients." El agente identifica las extensiones soportadas en la petición y realiza la activación; "Any requested extensions not supported by the agent can be ignored." [doc topics/extensions.md, L158-L167]
- Eco en la respuesta (guía, no spec): "the response SHOULD include the `A2A-Extensions` header, listing all extensions that were successfully activated for that request." La spec normativa no define cabecera de respuesta. [doc topics/extensions.md, L168-L170]

### 11.4 Dónde van los datos de extensión (puntos de extensión)

- Message extensions: "Messages can be extended to allow clients to provide additional strongly typed context or parameters relevant to the message being sent, or TaskStatus Messages to include extra information about the task's progress." The pattern is `extensions: [uri]` plus `metadata: { "<uri>": {...} }`. [spec §4.6.2, L1083] [spec §4.6.2, L1087-L1103]
- Artifact extensions: "Artifacts can include extension data to provide strongly typed context or metadata about the generated content." [spec §4.6.2, L1107] [spec §4.6.2, L1111-L1135]
- El `metadata` a nivel de petición en `SendMessageRequest` y `CancelTaskRequest`, y el `metadata` en Task, Message, Part, Artifact y los eventos de flujo, son los huecos de forma libre; la guía dice que las extensiones "should place custom attributes in the `metadata` map present on core data structures". [proto L656-L657] [proto L721-L722] [doc topics/extensions.md, L72-L75]
- Alcances de extensión listados por la guía (no normativo): solo datos, de perfil, de método (nuevos métodos RPC) y de máquina de estados. [doc topics/extensions.md, L24-L43]
- Límites listados por la guía: las extensiones no pueden cambiar "the Definition of Core Data Structures" ni añadir valores de enum ("Extensions should use existing enum values and annotate additional semantic meaning in the `metadata` field"). Eso choca con el punto "State Machine Extensions" de la misma guía. [doc topics/extensions.md, L69-L78] [doc topics/extensions.md, L42-L43]

### 11.5 `required: true`

- Meaning in the proto: "If true, the client must understand and comply with the extension's requirements." [proto L428-L429]
- Deber del servidor cuando el cliente no se apuntó: "When a server requests use of an extension marked as `required: true` in the Agent Card but the client does not declare support for it, the agent **MUST** return `ExtensionSupportRequiredError`." Forma en el cable: JSON-RPC `-32008`, HTTP `400 Bad Request`, gRPC `FAILED_PRECONDITION`, `ErrorInfo.reason` `EXTENSION_SUPPORT_REQUIRED` (derivado). [spec §3.3.4, L576] [spec §5.4, L1189]
- Version mismatch rule: "If a client requests a versions of an extension that the agent does not support, the agent **SHOULD** ignore the extension for that interaction and proceed without it, unless the extension is marked as `required` in the AgentCard, in which case the agent **MUST** return an error indicating unsupported extension. It **MUST NOT** fall back to a previous version of the extension automatically." [spec §4.6.3, L1141]
- La frase `declares support` no está definida con precisión. Derivado: el único canal de declaración por petición que define la spec es el parámetro de servicio `A2A-Extensions`, así que un cliente satisface `required` listando ahí la URI. [spec §3.2.6, L485] [spec §3.3.4, L576]
- Orientación de uso (guía): "Agents shouldn't mark data-only extensions as required"; marcar una como required "creates a hard dependency for all clients and should only be used for extensions fundamental to the agent's core function and security (for example, a message signing extension)". [doc topics/extensions.md, L129] [doc topics/extensions.md, L270-L274]
- Los clientes deberían leer la tarjeta antes de llamar: "Clients **SHOULD** validate capability support by examining the Agent Card before attempting operations that require optional capabilities." [spec §3.3.4, L578]

### 11.6 Gobernanza y comportamiento de los SDK

- Niveles: oficiales (`ext-*`, prefijo de URI `https://a2a-protocol.org/extensions/`) y experimentales (`experimental-ext-*`). Las especificaciones oficiales de extensión "MUST use the same language as the core specification" (RFC 2119), ser Apache 2.0 y tener al menos una implementación de referencia. [doc topics/extension-and-binding-governance.md, L17-L35]
- SDKs: "Extensions MUST be disabled by default and require explicit opt-in", and "Extension support is not required for protocol conformance". [doc topics/extension-and-binding-governance.md, L149] [doc topics/extension-and-binding-governance.md, L152]
- Breaking changes need a new identifier: "Breaking changes require a new identifier". [doc topics/extension-and-binding-governance.md, L126]
- Contenidos de la especificación de una extensión (guía): las URI, el esquema de `params`, los esquemas de las estructuras de datos añadidas y los flujos o endpoints nuevos; las extensiones pueden depender de otras y "It is the client's responsibility to activate an extension and all its required dependencies". [doc topics/extensions.md, L135-L154]
- Extension security (guide): "Any new data fields, parameters, or methods introduced by an extension MUST be rigorously validated", and "An extension MUST NOT provide a way to bypass the agent's primary security controls." [doc topics/extensions.md, L267-L269] [doc topics/extensions.md, L275-L279]

### 11.7 Extensiones frente a bindings de protocolo personalizados

- Las extensiones cambian comportamiento sobre un transporte existente; los bindings personalizados cambian el propio transporte: "Extensions modify the *behavior* of protocol interactions by adding new data, methods, or state transitions on top of an existing transport. Custom protocol bindings change the *transport layer* itself". [doc topics/custom-protocol-bindings.md, L8-L12]
- Un binding personalizado se declara en `supportedInterfaces` con una URI como `protocolBinding`; hay que especificar todas las operaciones centrales, el modelo de datos, el mapeo de errores, las reglas de streaming y la transmisión de parámetros de servicio (sección 12 de la spec). [spec §5.8, L1279-L1283] [spec §12, L2977] [spec §12.1, L2981-L2986]


## 12. Aristas afiladas

### 12.1 Reglas que un constructor puede romper en silencio (40)

Cada punto da la regla y luego qué sale mal si se pasa por alto. Los puntos marcados "unresolved" son defectos de la spec en los que las fuentes discrepan (registro completo en 12.2).

1. **Los ids de tarea los acuña el servidor.** "Client-provided `taskId` values for creating new tasks is **NOT** supported", y un `taskId` en un mensaje "**MUST** reference an existing task" o el agente devuelve `TaskNotFoundError`. Rompe: los clientes que pregeneran ids de tarea y esperan que el servidor los adopte reciben errores; los servidores que los adoptan pierden interoperabilidad. [spec §3.4.2, L613-L615]
2. **Un `contextId` rechazado no debe sustituirse.** "If an agent cannot accept a client-provided `contextId`, it **MUST** reject the request with an error and **MUST NOT** generate a new `contextId` for the response". Rompe: los servidores que abren en silencio un contexto nuevo, partiendo una conversación sin avisar. [spec §3.4.1, L593]
3. **`taskId` y `contextId` deben coincidir.** "Agents **MUST** infer `contextId` from the task if only `taskId` is provided" y "**MUST** reject messages containing mismatching `contextId` and `taskId`". Rompe: los servidores que confían en el id que leen primero. El tipo de error no está especificado. [spec §3.4.3, L627-L628]
4. **`messageId` es REQUIRED y lo acuña el remitente.** "The unique identifier (e.g. UUID) of the message. This is created by the message creator." Varios ejemplos de la spec lo omiten; no los copies. Rompe: los servidores que generan ids de mensaje para mensajes de cliente, lo que anula la detección de duplicados que permite §3.3.1. [proto L261-L262] [spec §3.3.1, L495]
5. **Los mensajes del servidor y los eventos de flujo llevan `contextId`.** El comentario de `Message` dice "For server messages, `context_id` must be provided", y ambos mensajes de evento de flujo marcan `context_id` como REQUIRED, mientras que `Task.context_id` no está anotado. Rompe: los agentes sin estado que responden con un `Message` a secas y sin `contextId`, y los servidores que no pueden hacer streaming de una tarea por falta de id de contexto. [proto L254-L256] [proto L299-L300] [proto L311-L312]
6. **Las tareas terminales son inmutables.** Los mensajes a tareas en `TASK_STATE_COMPLETED`, `FAILED`, `CANCELED` o `REJECTED` "cannot accept further messages" y dan `UnsupportedOperationError`; la guía añade que un refinamiento "must initiate a new task within the same `contextId`". Rompe: los servidores que reabren una tarea terminada y los clientes que reintentan con el mismo id de tarea. [spec §3.1.1, L175] [doc topics/life-of-a-task.md, L83-L85]
7. **Suscribirse a una tarea terminada es un error.** `SubscribeToTask` devuelve `UnsupportedOperationError` para tareas terminales en vez de un flujo vacío. Rompe: los bucles de reconexión que nunca caen a `GetTask`. [spec §3.1.6, L305] [proto L74-L75]
8. **Cancel tiene dos enunciados que no encajan.** `CancelTask` sobre una tarea terminal es `TaskNotCancelableError`, pero "Cancel Task operations are idempotent" y una repetición "MAY return `TaskNotFoundError` if the task has already been canceled and purged". Rompe: los clientes que tratan un segundo cancel como éxito o como fallo. No resuelto. [spec §3.1.5, L278] [spec §3.3.1, L496]
9. **Conoce los dos conjuntos: terminal (4) e interrumpido (2).** Terminal: COMPLETED, FAILED, CANCELED, REJECTED. Interrumpido: INPUT_REQUIRED, AUTH_REQUIRED. `REJECTED` es el que más se olvida y es terminal. Rompe: los clientes que sondean para siempre una tarea rechazada. [proto L194-L207] [spec §3.1.2, L210]
10. **`SendMessage` bloquea por defecto.** Con `returnImmediately` falso o sin fijar la operación "MUST wait until the task reaches a terminal state" (o "an interrupted state") antes de devolver, y la respuesta "MUST include the latest task state with all artifacts and status information". Rompe: los clientes que asumen una `Task` inmediata y los servidores que devuelven `TASK_STATE_SUBMITTED` por defecto. §3.1.1 lo contradice (ver 12.2 D2). [spec §3.2.2, L446] [proto L155-L160]
11. **El bloqueo vuelve también en estados interrumpidos, y `returnImmediately` tiene alcance limitado.** Una llamada bloqueante regresa en cuanto la tarea está en `TASK_STATE_INPUT_REQUIRED` o `TASK_STATE_AUTH_REQUIRED`. La bandera "no effect" cuando la respuesta es un `Message`, en streaming o sobre configuraciones push. Rompe: los clientes que esperan COMPLETED y nunca envían el seguimiento que pidió el agente. [spec §3.2.2, L446] [spec §3.2.2, L450-L454]
12. **Message o Task lo elige el agente; no hay regla.** "The agent MAY create a new `Task` to process the provided message asynchronously or MAY return a direct `Message` response for simple interactions". Los clientes deben manejar ambas formas de resultado en cada envío. Rompe: los clientes que siempre desreferencian `result.task`. [spec §3.1.1, L180] [proto L778-L787]
13. **Los flujos terminan en estados terminales; no hay bandera `final`.** "The stream MUST close when the task reaches a terminal state". Si un flujo también se cierra en un estado interrumpido se dice de forma inconsistente (el texto REST y la guía dicen que sí, §7.6.1 dice SHOULD mantenerlo abierto para `TASK_STATE_AUTH_REQUIRED`). Rompe: los clientes que esperan un evento `final: true` o que tratan cualquier cierre como completitud. No resuelto. [spec §3.1.2, L210] [spec §11.7, L2973] [spec §7.6.1, L1931] [changelog, L24]
14. **`SubscribeToTask` empieza con una instantánea de `Task` y no reproduce.** "The operation MUST return a `Task` object as the first event in the stream"; los eventos perdidos no se reenvían ("MAY not receive all status update messages"). Rompe: los clientes que esperan un cursor de reproducción o que tratan el primer evento como una actualización. [spec §3.1.6, L311] [spec §3.7, L762]
15. **Un flujo solo de mensaje tiene exactamente un elemento.** "the stream MUST contain exactly one `Message` object and then close immediately." Rompe: los servidores que mantienen el flujo abierto tras una respuesta directa, y los clientes que esperan una `Task` que nunca llega. [spec §3.1.2, L208]
16. **Los eventos conservan el orden, y cada flujo ve cada evento.** "Events MUST NOT be reordered", "Each stream MUST receive the same events in the same order", y cerrar un flujo no debe afectar a los demás. Rompe: los servidores que reparten por colas con pérdidas o que cancelan una tarea al desconectarse un observador. [spec §3.5.2, L683] [spec §3.5.2, L691-L694]
17. **El trato de fragmentos de artefacto está especificado a medias.** `append` significa "should be appended to a previously sent artifact with the same ID"; `lastChunk` termina un artefacto, no el flujo. El comportamiento en el primer fragmento, con un id desconocido y en la fusión de metadatos no está especificado. Rompe: los receptores que sobrescriben en cada fragmento o que tratan `lastChunk` como final de tarea. [proto L315-L319]
18. **El encapsulado SSE es mínimo y JSON-RPC envuelve cada evento.** Los flujos son `text/event-stream` con líneas `data:`; en JSON-RPC cada carga `data:` es una respuesta JSON-RPC completa (`jsonrpc`, `id`, `result`), en REST es el `StreamResponse` desnudo. No existen reglas de `event:`, `id:` ni keep-alive. Rompe: los analizadores que esperan la forma REST en flujos JSON-RPC o que dependen de `Last-Event-ID`. [spec §9.4.2, L2322-L2328] [spec §11.7, L2950-L2970]
19. **La capacidad de streaming condiciona dos operaciones.** Con `capabilities.streaming` falso o ausente tanto `SendStreamingMessage` como `SubscribeToTask` "MUST return `UnsupportedOperationError`". Rompe: los servidores que solo condicionan la llamada de envío. [spec §3.3.4, L574]
20. **Los cuerpos de webhook son objetos `StreamResponse` envueltos en forma HTTP+JSON para todo agente.** Un cuerpo push es `{"statusUpdate": {...}}` (o `task`, `message`, `artifactUpdate`) enviado con `Content-Type: application/a2a+json`, "Regardless of the protocol binding being used by the agent". Rompe: los agentes JSON-RPC que hacen POST de un sobre JSON-RPC y los receptores que esperan una `Task` desnuda. [spec §4.3.3, L848-L860] [spec §3.5.1, L677]
21. **La autenticación push es `Authorization: <scheme> <credentials>`, y `token` no tiene transporte.** "The agent MUST include authentication credentials in the request headers as specified in" el campo `authentication`. El campo `token`, aparte, no tiene ninguna ubicación definida en cabecera ni en cuerpo. Rompe: los receptores que esperan una cabecera de token que la spec nunca define. [spec §4.3.3, L850] [spec §4.3.3, L873] [proto L480-L481]
22. **La entrega de webhook es al menos una vez.** "Agents MUST attempt delivery at least once", así que hay duplicados; los receptores "MUST respond with HTTP 2xx", "MUST validate the task ID matches an expected task" y deberían ser idempotentes. Rompe: los receptores que actúan dos veces o que devuelven 3xx o 4xx como acuse de recibo y disparan reintentos infinitos. [spec §4.3.3, L877-L879] [spec §4.3.3, L884]
23. **Valida las URL de webhook (SSRF).** Los agentes "SHOULD validate webhook URLs to prevent SSRF" rechazando los rangos privados (`127.0.0.0/8`, `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`), localhost y direcciones link-local; las URL de webhook "SHOULD use HTTPS". Rompe: los servidores que hacen POST a cualquier URL que entregue un cliente. [spec §13.2, L3113-L3116] [spec §13.2, L3129]
24. **Las reglas de configuración push son fáciles de implementar a medias.** Las cuatro operaciones de configuración necesitan `capabilities.pushNotifications` ("MUST return `PushNotificationNotSupportedError`"), una configuración ausente se reporta como `TaskNotFoundError`, la configuración "MUST persist until task completion or explicit deletion" y delete "MUST be idempotent". Rompe: los servidores que devuelven un no-encontrado propio o que fallan el segundo delete. [spec §3.3.4, L573] [spec §3.1.8, L356] [spec §3.1.7, L335] [spec §3.1.10, L402]
25. **Elige la interfaz de la lista ordenada y replica su `tenant`.** `supportedInterfaces` está ordenado con la primera entrada preferida; los clientes "select the first supported transport" y deben "Set the `tenant` field in every request message to exactly the value declared in the selected `AgentInterface` entry". Rompe: los clientes que leen un `url` de nivel superior (eliminado en v1.0) o que omiten el tenant. [proto L369-L370] [spec §8.3.2, L1997-L2000]
26. **Los campos de seguridad de la tarjeta tienen nombres y formas nuevos.** Los miembros son `securitySchemes` y `securityRequirements`; un requisito es `{"schemes": {"<name>": {"list": [scopes]}}}`. La muestra de v1.0.1 y dos frases de prosa aún dicen `security` con la vieja forma de arrays de arrays. Rompe: tarjetas que los clientes no pueden analizar o clientes que nunca encuentran los requisitos. [proto L380-L383] [proto L488-L498] [spec §8.5, L2166]
27. **Firmar la tarjeta es fácil de sutilmente arruinar.** La tarjeta debe canonicalizarse con RFC 8785 tras aplicar las reglas de presencia de campos: los campos REQUIRED siempre presentes incluso en su valor por defecto, los campos `optional` fijados explícitamente presentes, todo lo demás con valor por defecto omitido, y `signatures` excluido. `kid` y `alg` MUST estar en la cabecera protegida. Rompe: firmar un volcado de serializador por defecto que emite valores por defecto, con lo que todo verificador falla. [spec §8.4.1, L2012-L2023] [spec §8.4.2, L2068-L2071]
28. **La ruta well-known es `/.well-known/agent-card.json`.** La spec no define tipo de medio para la respuesta de la tarjeta. Rompe: los clientes que prueban otro nombre de archivo o exigen un `Content-Type` concreto. [spec §8.2, L1978] [spec §14.3, L3328]
29. **La tarjeta extendida es una bandera más una operación autenticada.** Se necesita `capabilities.extendedAgentCard` en true; la llamada requiere credenciales de un esquema declarado en la tarjeta pública; los clientes deberían reemplazar su tarjeta en caché durante la sesión. Rompe: llamarla sin autenticar o buscar la vieja bandera de nivel superior. [spec §3.1.11, L406] [spec §3.1.11, L425] [spec §A.2.2, L3531]
30. **Los clientes MUST enviar `A2A-Version`; vacío significa 0.3.** "Clients MUST send the `A2A-Version` header with each request" y "Agents MUST interpret empty value as 0.3 version." Rompe: los clientes v1.0 que omiten la cabecera y reciben comportamiento v0.3 (no un error), y los servidores que tratan una cabecera ausente como la última versión. Varias muestras de la spec envían `0.3`. [spec §3.6.1, L712] [spec §3.6.2, L739]
31. **Los tipos de contenido varían según el binding.** JSON-RPC usa `application/json`; HTTP+JSON "SHOULD" usar `application/a2a+json` (v1.0.1 cambió la preferencia); SSE es `text/event-stream`; los errores ya no son `application/problem+json`. Rompe: los servidores JSON-RPC que exigen `application/a2a+json`, los servidores REST que rechazan `application/json` y los clientes que analizan problem+json. [spec §9.1, L2236] [spec §11.1, L2750] [changelog, L8]
32. **Los nombres y las rutas son mecánicos pero tienen un conflicto vivo.** Los métodos JSON-RPC son PascalCase (`SendMessage`); REST no tiene `/v1`; las rutas con prefijo de tenant solo existen en el proto; y el proto dice que `SubscribeToTask` es `GET` mientras la prosa dice `POST`. Rompe: los clientes que usan `message/send`, `/v1/message:send` o un solo verbo para Subscribe. No resuelto. [spec §9.1, L2237] [doc whats-new-v1.md, L201] [proto L78] [spec §11.3.2, L2795]
33. **Los enums son los identificadores del proto como cadenas.** `TASK_STATE_COMPLETED`, `ROLE_USER` y así; los valores en minúscula de v0.3 son inválidos y los valores numéricos de enum no son lo que pide la spec. Rompe: los analizadores que solo aceptan las grafías antiguas. [spec §5.5, L1215-L1220]
34. **Un `Part` es exactamente uno de `text`, `raw`, `url`, `data`.** No hay `kind`, ni `file` anidado; `raw` es base64, `data` es cualquier valor JSON, y `mediaType` y `filename` aplican a toda variante. Rompe: los codificadores que envían dos miembros de contenido o que aún emiten `kind`. [macros, L112-L120] [spec §A.2.1, L3515] [proto L224-L242]
35. **Los campos REQUIRED están presentes incluso en su valor por defecto, y los formatos son estrictos.** Los campos REQUIRED "MUST be present and set"; las respuestas de lista siempre llevan `nextPageToken` (cadena vacía en la última página); las marcas de tiempo son UTC con sufijo `Z` y sin desplazamientos. Rompe: los serializadores que omiten valores por defecto y descartan `nextPageToken: ""`, o los servidores que emiten `+02:00`. [spec §5.7, L1263] [spec §3.1.4, L246] [spec §5.6.1, L1255]
36. **`ListTasks` tiene varias reglas exactas.** `artifacts` se omite por completo salvo que `includeArtifacts` sea verdadero; los resultados se ordenan por marca de tiempo de estado descendente; el tamaño de página por defecto es 50 con máximo 100; y `statusTimestampAfter` es inclusivo pese a su nombre. Rompe: un `artifacts: []` vacío en cada tarea, paginación inestable, filtros con error de uno. [spec §3.1.4, L240] [spec §3.1.4, L262] [proto L683-L687] [proto L694-L696]
37. **`historyLength` tiene tres regímenes.** Sin fijar significa el valor por defecto del servidor (posiblemente todo el historial), `0` significa omitir el historial (el campo SHOULD omitirse) y `N > 0` significa como mucho los N mensajes más recientes; el servidor "MUST NOT return more messages than the provided value". Rompe: tratar `0` como sin fijar o devolver todo el historial a un cliente que pidió tres mensajes. [spec §3.2.4, L469-L471] [proto L150-L154]
38. **Los errores llevan detalles tipados.** Los errores de A2A en HTTP y gRPC MUST incluir un `google.rpc.ErrorInfo` con `reason` (UPPER_SNAKE sin el sufijo "Error") y `domain` `a2a-protocol.org`; en JSON-RPC `error.data` es un array de objetos `@type`, no un objeto. Rompe: los clientes que no pueden distinguir los siete errores que comparten HTTP `400`. [spec §11.6, L2910-L2914] [spec §10.6, L2687-L2691] [spec §9.5, L2437]
39. **`UnsupportedOperationError` está sobrecargado.** Cubre streaming no soportado, tareas en estado terminal y tarjeta extendida no soportada, con códigos idénticos. Rompe: la lógica de reintento basada solo en el código. [spec §3.1.1, L175] [spec §3.3.4, L574-L575] [spec §5.4, L1185]
40. **No autorizado y ausente son indistinguibles, y la autorización corre primero.** Los servidores "MUST NOT reveal the existence of resources the client is not authorized to access" y las comprobaciones de autorización "MUST occur before any database queries or operations that could leak information". Rompe: oráculos 403 frente a 404, y un `ListTasks` que devuelve tareas de otros usuarios cuando no se da filtro. [spec §3.3.2, L514] [spec §13.1, L3098] [spec §13.1, L3081]

### 12.2 Registro de discrepancias (spec frente a proto, spec frente a sí misma, spec frente a guías)

| ID | tema | un lado dice | el otro lado dice | usar esto | citas |
|---|---|---|---|---|---|
| D1 | Verbo HTTP de `SubscribeToTask` | proto: `get: "/tasks/{id=*}:subscribe"` | prosa: `POST /tasks/{id}:subscribe` en §5.3 y §11.3.2 | sigue el proto; acepta ambos verbos en un servidor (sin cambios en main) | [proto L76-L83] [spec §5.3, L1169] [spec §11.3.2, L2795] |
| D2 | ¿`SendMessage` bloquea? | §3.1.1: "The operation MUST return immediately" | §3.2.2 y el proto: por defecto espera a estado terminal o interrumpido | sigue §3.2.2 y el proto | [spec §3.1.1, L180] [spec §3.2.2, L446] [proto L157-L159] |
| D3 | cierre del flujo en estados interrumpidos | §3.1.2 y §3.1.6: cerrar en estados terminales | texto REST y guía de streaming: cerrar en terminal o interrumpido; §7.6.1: mantener flujos para `TASK_STATE_AUTH_REQUIRED` | cerrar en terminal; ser tolerante en interrumpido | [spec §3.1.2, L210] [spec §11.7, L2973] [doc topics/streaming-and-async.md, L23] [spec §7.6.1, L1931] |
| D4 | nombre del tipo de configuración push | prosa: `PushNotificationConfig` (§3.1.7, §3.1.8, §4.3.1, §13.2, §10.4.8) | proto: solo `TaskPushNotificationConfig`; la macro de §4.3.1 imprime un error en la doc construida | usa `TaskPushNotificationConfig` (renombrado en main, queda una mención obsoleta) | [spec §4.3.1, L832-L834] [proto L468-L484] [macros, L71-L73] [main spec §13.2, L3117] |
| D5 | mensaje de petición de creación de configuración | prosa y Apéndice A: `CreateTaskPushNotificationConfigRequest` | proto: create toma directamente `TaskPushNotificationConfig` | usa el proto | [spec §10.4.7, L2623] [spec §A, L3364] [proto L90] |
| D6 | nombre del miembro de seguridad de la tarjeta | §3.1.11, §13.3 y muestra §8.5: `security` (forma antigua) | proto: `securityRequirements` de `SecurityRequirement{schemes}` | usa el proto (muestra corregida en main; la prosa sigue obsoleta allí) | [spec §3.1.11, L423] [spec §13.3, L3143] [spec §8.5, L2166] [proto L382-L383] [main spec §3.1.11, L423] |
| D7 | número de campo del proto de `extended_agent_card` | Apéndice A.2.2: campo 5 | proto: campo 4 (y el antiguo campo 13 ahora es `signatures`) | el proto es normativo (sigue mal en main) | [spec §A.2.2, L3557-L3558] [proto L418-L419] [proto L394-L395] [main spec §A.2.2, L3566] |
| D8 | versión de protocolo por tarjeta o por interfaz | pasos del Apéndice A.2.1: `protocolVersions` en la tarjeta | proto: `protocolVersion` en cada `AgentInterface` | por interfaz (corregido en main) | [spec §A.2.1, L3509] [spec §A.2.1, L3517] [proto L351-L354] [main spec §A.2.1, L3517] |
| D9 | nombres de los miembros de evento de flujo | guía de migración: `taskStatusUpdate`, `taskArtifactUpdate` | proto y §4.3.3: `statusUpdate`, `artifactUpdate` | nombres del proto (corregido en main) | [doc whats-new-v1.md, L459] [doc whats-new-v1.md, L491] [proto L797-L800] [spec §4.3.3, L857-L858] |
| D10 | campos fantasma en la guía de migración | `Task.createdAt`, `Task.lastModified`, `PushNotificationConfig.configId`, `createdAt`, `TaskArtifactUpdateEvent.index` | ninguno existe en el proto | no los uses (la mayoría eliminados en main; `index` queda en la guía) | [doc whats-new-v1.md, L86] [doc whats-new-v1.md, L432-L433] [doc whats-new-v1.md, L504] [proto L296-L322] |
| D11 | flujos OAuth obsoletos | guía: flujos implicit y password "Removed" | proto conserva ambos con `deprecated = true` | proto: aún presentes, no los uses | [doc whats-new-v1.md, L510-L513] [proto L573-L576] |
| D12 | nombres de paginación | guía: `cursor`, `limit`, `nextCursor` | proto: `pageToken`, `pageSize`, `nextPageToken` | proto (corregido en main) | [doc whats-new-v1.md, L711-L714] [proto L683-L691] [proto L706-L707] |
| D13 | formato y tipo de medio del cuerpo de error | muestras de §6.4 y §6.5: RFC 9457 `application/problem+json`; guía: `application/json` | §11.6: `google.rpc.Status` JSON, muestra `application/a2a+json` | sigue §11.6 | [spec §6.4, L1466-L1477] [spec §6.5, L1596-L1617] [doc whats-new-v1.md, L767] [spec §11.6, L2898-L2922] |
| D14 | plantilla de método JSON-RPC | §9.3: `"method": "category/action"` | §9.1 y §9.4: nombres PascalCase | PascalCase | [spec §9.3, L2276] [spec §9.1, L2237] |
| D15 | ruta del archivo normativo | §1.4: `spec/a2a.proto` | §5.7, §10.1 y el repo: `specification/a2a.proto` | `specification/a2a.proto` | [spec §1.4, L107] [spec §5.7, L1259] [spec §10.1, L2512] |
| D16 | qué versión y fecha | banner: última `1.0.0`; CHANGELOG: 1.0.1 el 2026-05-26 | fecha del commit de la etiqueta 2026-05-28; cuerpo del mensaje 2026-04-23 | di v1.0.1 etiquetada el 2026-05-28 | [spec §0, L3] [changelog, L3] [git commit 3303592] |
| D17 | los registros IANA de cabeceras citan la sección equivocada | "Section 3.2.5 of the A2A Protocol Specification" | los parámetros de servicio son §3.2.6 | cita §3.2.6 (sigue mal en main) | [spec §14.2.1, L3294] [spec §14.2.2, L3315] [spec §3.2.6, L477] |
| D18 | versión TLS recomendada | spec: TLS 1.3+ recomendado | guía enterprise: TLS 1.2 o superior recomendado | sigue la spec | [spec §7.1, L1879] [doc topics/enterprise-ready.md, L22-L24] |
| D19 | arrays REQUIRED vacíos | §5.7: los arrays REQUIRED MUST tener al menos un elemento | el ejemplo de §8.4.1 conserva `"skills": []`; `ListTasksResponse.tasks` es REQUIRED pero legítimamente vacío | emite `tasks` vacío para resultados vacíos; exige al menos un elemento solo fuera de las excepciones que documenta la spec | [spec §5.7, L1263] [spec §8.4.1, L2050] [proto L704-L705] |
| D20 | `typ` en la cabecera JWS | listado bajo "MUST include" | formulado "SHOULD be set to" JOSE | incluye siempre `alg`, `kid` y `typ: JOSE` | [spec §8.4.2, L2068-L2071] |
| D21 | redacción del paso de firma | §8.4.2 y §8.4.3: "Remove properties with default values" | regla 1 de §8.4.1: los REQUIRED y los opcionales fijados explícitamente se quedan | aplica la regla 1 | [spec §8.4.2, L2081] [spec §8.4.3, L2123] [spec §8.4.1, L2012-L2016] |
| D22 | ejemplo de nombres JSON | ejemplo de campo `push_notification_config` en §5.5 | campo del proto `task_push_notification_config` | nombre del proto | [spec §5.5, L1211] [proto L149] |
| D23 | muestras que rompen las reglas REQUIRED | `Message` sin `messageId` (§4.6.1, §11.2, §6.3 mensaje de estado); `artifactUpdate` sin `artifactId` (§6.2) | `messageId`, `artifactId` y el `contextId` de los eventos son REQUIRED | no copies nunca muestras sin los miembros REQUIRED | [spec §4.6.1, L1062-L1074] [spec §11.2, L2775-L2780] [spec §6.3, L1415-L1418] [spec §6.2, L1378] [proto L262] [proto L282] |
| D24 | JSON inválido en las muestras | coma final en la tarjeta de §4.6.1; coma ausente y coma final en la parte de archivo de §6.7; objeto sin cerrar en §9.4.1 | sintaxis JSON | no copies las muestras literalmente | [spec §4.6.1, L1016] [spec §6.7, L1712-L1715] [spec §9.4.1, L2302-L2312] |
| D25 | diagrama de la capa 2 | lista "Get Agent Card" como operación | §3.1 solo define Get Extended Agent Card; la tarjeta pública es HTTP simple | trata el diagrama como informal | [spec §1.3, L56] [spec §3.1.11, L404-L406] |
| D26 | qué operaciones son obligatorias | §3.1: operaciones que "all A2A implementations must support" | §3.3.4: streaming, push y tarjeta extendida pueden rechazarse por capacidad | las capacidades deciden | [spec §3, L149] [spec §3.3.4, L571-L576] |
| D27 | enunciado de transporte en la guía de conceptos básicos | "JSON-RPC 2.0 is used as the payload format for all requests and responses" | spec: tres bindings estándar | gana la spec | [doc topics/key-concepts.md, L101] [spec §1.3, L96] |
| D28 | quién crea `contextId` | guía: "A server-generated identifier" | spec: el servidor MAY generar; el cliente MAY proponer; el servidor puede rechazar | gana la spec | [doc topics/key-concepts.md, L100] [spec §3.4.1, L590-L592] |
| D29 | máquinas de estados de extensión frente a la regla de enum | guía: "State Machine Extensions" añaden estados nuevos | la misma guía: las extensiones no pueden añadir valores de enum | no normativo; evita estados nuevos | [doc topics/extensions.md, L42-L43] [doc topics/extensions.md, L76-L78] |
| D30 | canal de activación para JSON-RPC | §4.6.1: "JSON-RPC request parameters" | §9.2: cabeceras HTTP para los parámetros de servicio JSON-RPC | usa la cabecera | [spec §4.6.1, L1051] [spec §9.2, L2242] |
| D31 | `A2A-Version` como parámetro o cabecera | §3.6.1: puede enviarse "as a request parameter instead of a header" | §9.2 y §11.2: los parámetros de servicio MUST ser cabeceras HTTP | envía la cabecera | [spec §3.6.1, L724] [spec §9.2, L2242] [spec §11.2, L2757] |
| D32 | nombres de endpoint obsoletos en una guía | diagrama de what-is-a2a: `POST /sendMessage`, `POST /sendMessageStream`, `/.well-known/agent-card` | v1.0: `message:send`, `message:stream`, `agent-card.json` | nombres de la spec | [doc topics/what-is-a2a.md, L184] [doc topics/what-is-a2a.md, L200] [doc topics/what-is-a2a.md, L207] [spec §5.3, L1164-L1165] |
| D33 | una guía aún describe tipos de streaming solo JSON-RPC | guía de streaming: los eventos son objetos JSON-RPC `SendStreamingMessageResponse` | spec: `StreamResponse` por binding | nombres de la spec | [doc topics/streaming-and-async.md, L17] [spec §3.2.3, L463] |
| D34 | `AgentInterface.url` para gRPC | proto en la etiqueta: "valid absolute HTTPS URL" (ejemplo `https://grpc.example.com/a2a`) | gRPC marca host:port | en main: `hostname:port`; en la etiqueta la spec calla | [proto L337-L339] [main proto L337-L339] |
| D35 | grafía del rol de Message en el glosario | §2.2: un `role` ("user" o "agent") | proto y §5.5: `ROLE_USER`, `ROLE_AGENT` | los valores del cable son los identificadores de enum | [spec §2.2, L138] [proto L244-L252] [spec §5.5, L1220] |

## 13. No objetivos / fuera de alcance

- La opacidad es un objetivo e implica lo que A2A no hace: los agentes colaboran "without needing access to each other's internal state, memory, or tools", y "Opaque Execution: Agents collaborate based on declared capabilities and exchanged information, without needing to share their internal thoughts, plans, or tool implementations." Así que no hay protocolo para inspeccionar el razonamiento, la memoria ni las herramientas de un agente. [spec §1, L22] [spec §1.2, L39]
- La identidad no es un concepto de A2A: "Identity information is handled at the protocol layer, not within A2A semantics." Las credenciales se obtienen fuera de banda ("The client obtains the necessary credentials through an out-of-band process specific to the required authentication scheme."). [spec §7, L1873] [spec §7.3, L1888]
- La política de autorización no se prescribe: "Authorization logic is implementation-specific", y "Authorization boundaries are defined by each agent's authorization model, not prescribed by the protocol". [spec §7.5, L1901] [spec §13.1, L3097]
- El significado de una autorización obtenida mediante `TASK_STATE_AUTH_REQUIRED` queda a las implementaciones. En v1.0.1 la spec solo dice que los agentes usan ese estado; el texto explícito de no objetivo ("The A2A protocol does not define the scope, representation, validity, or revocation semantics of the authorization decision or credential") existe solo en main. [spec §7.6, L1908-L1919] [main spec §7.6.4, L1966]
- Los identificadores de tenant no tienen formato: "the protocol does not define its format or semantics." [proto L348-L349]
- La vida del contexto no está estandarizada: los agentes "MAY implement context expiration or cleanup policies and SHOULD document any such policies". La retención y la purga de tareas tampoco están especificadas. [spec §3.4.1, L602]
- El historial no es un registro garantizado: "The agent is responsible to determine which Messages are persisted in the Task History." "Messages MUST NOT be considered a reliable delivery mechanism for critical information". [spec §3.7, L760] [spec §3.7, L762]
- No hay API estándar de registros: "The current A2A specification does not prescribe a standard API for curated registries." [doc topics/agent-discovery.md, L59]
- El linaje de versiones de artefactos queda fuera de alcance: "this linkage is not part of the A2A protocol specification. Clients should maintain this version history on their end". [doc topics/life-of-a-task.md, L125]
- Los clientes no pueden elegir los ids de tarea: "Client-provided `taskId` values for creating new tasks is **NOT** supported". [spec §3.4.2, L615]
- La paginación es solo por cursor: la spec usa paginación por cursor "rather than offset-based pagination". [spec §3.1.4, L258]
- Las skills son descriptivas, no un contrato: "It is largely a descriptive concept". [proto L391-L392]
- Los internos de una extensión son libres: "While the exact format is not mandated" para las especificaciones de extensión, y el soporte de extensiones "is not required for protocol conformance". [doc topics/extensions.md, L135-L137] [doc topics/extension-and-binding-governance.md, L152]
- Relación con MCP: A2A y MCP "are complementary protocols designed for different aspects of agentic systems". MCP estandariza cómo usan los agentes las herramientas y los recursos; A2A estandariza cómo colaboran los agentes como pares. A2A no define la invocación de herramientas. [spec §B, L3600-L3603]
- Los detalles de la política de webhook no están fijados: los reintentos y los umbrales de fallo son opcionales (MAY), y el tiempo de espera de 10-30 segundos solo está recomendado. [spec §4.3.3, L885-L887]
- La spec no da cifras de rendimiento, límites de tasa ni tamaños (solo que los agentes "SHOULD implement appropriate limits on message sizes, file sizes, and request complexity" y limitación de tasa). [spec §13.4, L3181] [spec §13.4, L3201]

## 14. Cambios sin publicar en main tras v1.0.1

Comparación: `git diff v1.0.1 HEAD -- docs/specification.md specification/a2a.proto` en `HEAD` = commit 679ab3afc6f95ef47bb969d511053d0f63bca2a2 (2026-10-05). El diff tiene un hunk en el proto y 27 hunks en la spec en prosa (`git diff --shortstat`: 2 files changed, 39 insertions, 30 deletions). El clon local es superficial, así que los 10 commits que tocan estos dos archivos desde 2026-07-21 son visibles, pero los commits anteriores al límite de superficialidad (2026-07-16) no; la atribución de hunks de abajo usa los commits visibles. Ninguno de estos cambios está publicado, y los únicos enunciados MUST normativos nuevos están en la nueva §7.6.4. [git diff --stat v1.0.1 HEAD]

- Proto, comentario de `AgentInterface.url` (commit cfc9d34, 2026-07-21, corrección del ejemplo de URL gRPC): el comentario ahora dice "The URL or address where this interface is available. For HTTP-based transports, must be a valid absolute HTTPS URL in production. For gRPC, the address should be in the format “hostname:port”." y el ejemplo gRPC pasa a `grpc.example.com:443`. Esto resuelve el silencio de v1.0.1 sobre cómo se escribe un destino gRPC. Los nombres y números de campo no cambian. [main proto L337-L339] [proto L337-L339]
- Nueva §7.6.4 "In-Task Authorization Scope" (commit 6550d34, 2026-07-30, aclaración del alcance de la autorización dentro de la tarea): "The A2A protocol does not define the scope, representation, validity, or revocation semantics of the authorization decision or credential obtained in response to this state." más "Agents MUST NOT treat the `TASK_STATE_AUTH_REQUIRED` state transition, by itself, as authorization for any particular operation." y "A credential or authorization decision obtained while a Task is in `TASK_STATE_AUTH_REQUIRED` MUST NOT be assumed to authorize subsequent messages on the Task unless that behavior is explicitly defined by the implementation, credential issuer, or extension." Esto inserta 10 líneas y desplaza los números de línea posteriores en 10 en main. [main spec §7.6.4, L1964-L1973]
- Corregida la tarjeta de ejemplo de Agent Card (dfe216a, 2026-07-22): `"security": [{ "google": [...] }]` pasa a `"securityRequirements": [{ "schemes": { "google": { "list": ["openid", "profile", "email"] } } }]`, igual que el proto. La prosa sigue diciendo `AgentCard.security` en §3.1.11 y §13.3. [main spec §8.5, L2176] [spec §8.5, L2166] [main spec §3.1.11, L423]
- `PushNotificationConfig` renombrado a `TaskPushNotificationConfig` en la prosa (f63dbb4, 2026-08-28): las salidas de §3.1.7 y §3.1.8, el encabezado, el ancla y la macro de §4.3.1, la frase de autenticación de §4.3.3, §10.4.7, §10.4.8 y una frase de §13.2. La macro rota `CreateTaskPushNotificationConfigRequest` de §10.4.7 se sustituye por "See `TaskPushNotificationConfig` object definition." para petición y respuesta. Queda una referencia desnuda a `PushNotificationConfig.authentication` en §13.2. [main spec §3.1.7, L326] [main spec §3.1.8, L351] [main spec §4.3.1, L832-L834] [main spec §4.3.3, L873] [main spec §10.4.7, L2631-L2633] [main spec §13.2, L3117]
- Corregido el ejemplo de streaming (84ba07f, 2026-08-11): las tres líneas SSE `data:` de §6.2 ahora incluyen `"contextId": "context-uuid"`. Siguen omitiendo `artifactId` dentro del artefacto. [main spec §6.2, L1376-L1380] [spec §6.2, L1376-L1380]
- Corregida la frase sobre metadata (1eb4aa0, 2026-08-14; también 7608bd0): "Metadata keys must be strings, and values can be any valid JSON value." sustituye al texto agramatical de v1.0.1. [main spec §3.2.5, L475] [spec §3.2.5, L475]
- Pasos de migración alineados con el proto (aa042ec, 2026-08-28): el paso 3 de clientes del Apéndice A.2.1 pasa a "Implement version detection based on `protocolVersion` in the agent's `supportedInterfaces` entries" y el paso 4 de servidores pasa a "Ensure each `AgentInterface` in the `AgentCard` declares the correct `protocolVersion` (e.g., "1.0" or later)", sustituyendo el campo inexistente `protocolVersions` de la tarjeta. [main spec §A.2.1, L3517] [main spec §A.2.1, L3525] [spec §A.2.1, L3509] [spec §A.2.1, L3517]
- Reparaciones de anclas y enlaces (0a43195, 2026-08-12): el enlace de la operación Get-config en §3.5.1 pasa a `#318-get-push-notification-config`, y los dos enlaces `StreamResponse` de §10.4.2 y §10.4.6 pasan a `#323-stream-response`. [main spec §3.5.1, L674] [main spec §10.4.2, L2583] [main spec §10.4.6, L2625]
- Cambios de URL del comprobador de enlaces (1ae57a6, 2026-09-29): los enlaces RFC pasan a `datatracker.ietf.org/doc/html/...` (RFC 2119 en §2.1, RFC 7515 y RFC 8785 en §8.4, RFC 9111 en §8.6.2) y el enlace de ProtoJSON gana una barra final en §3.3.2. Sin cambios de texto. [main spec §2.1, L129] [main spec §8.4, L2014] [main spec §8.4.1, L2018] [main spec §8.6.2, L2235] [main spec §3.3.2, L544]
- Sin cambios en main (siguen defectuosos en HEAD): el conflicto de verbo de `SubscribeToTask` (prosa POST, proto GET); `AgentCard.security` en §3.1.11 y §13.3; "field 5" en el Apéndice A.2.2; las muestras `application/problem+json` de §6.4 y §6.5; `"method": "category/action"` en §9.3; "Section 3.2.5" en los registros IANA de cabeceras; y `PushNotificationConfig.authentication` en §13.2. [main spec §5.3, L1169] [main spec §11.3.2, L2803] [main spec §A.2.2, L3566] [main spec §6.4, L1468] [main spec §9.3, L2286] [main spec §14.2.1, L3302]
- Archivos que no son la spec también cambiaron en main (la guía de migración `whats-new-v1.md` pierde los fantasma `createdAt`, `lastModified`, `configId` y renombra los miembros del envoltorio a `statusUpdate` y `artifactUpdate` y los nombres de paginación a `pageToken`, `pageSize`, `nextPageToken`; las guías de temas añaden notas de espacio de nombres URI y ejemplos actualizados). No forman parte de la spec fijada. [doc whats-new-v1.md, L86] [doc whats-new-v1.md, L459] [doc whats-new-v1.md, L711-L714]
- Sin cambios en main en: ningún mensaje ni número de campo del proto salvo el comentario de `AgentInterface.url`, ningún RPC, ninguna ruta `google.api.http`, ningún enum, la tabla de errores de §5.4, las reglas de validación de capacidades ni las reglas de cierre de flujos. [main proto L19-L140] [main spec §5.4, L1180-L1190]
