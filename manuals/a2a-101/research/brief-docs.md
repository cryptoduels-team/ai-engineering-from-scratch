# A2A 101 brief de investigación: documentación oficial del proyecto (no la especificación normativa)

Fuente fijada: `a2aproject/A2A`, etiqueta `v1.0.1`, commit `3303592588e388e62e0f69f701af531d2f4e3991`, confirmado el 2026-05-28 06:34:16 -0500 con el mensaje "chore(main): release 1.0.1 (#1749)". El clon local es superficial (un commit, sin historia), así que aparte de la fecha del commit de la etiqueta citada aquí (leída con `git log -1 v1.0.1`), toda fecha de este archivo sale del contenido de los archivos.

Convenciones de este archivo. Las citas son rutas relativas al repo en la etiqueta v1.0.1 con rangos de línea de base 1, escritas como `[docs/topics/life-of-a-task.md L10-L42]`; una viñeta con varias fuentes las enumera separadas por punto y coma. Las citas usan comillas tipográficas, se copian literalmente de las líneas citadas (los saltos de línea duros se colapsan a espacios simples, los marcadores de negrita de markdown se omiten cuando quedan fuera de las palabras citadas), y `[...]` marca una omisión. Los bloques de código cercados se copian línea por línea con la sangría de lista de la fuente quitada. FLAG (stale) marca texto de la documentación que todavía usa nombres anteriores a 1.0. FLAG (conflict) marca texto que contradice otra línea de la documentación o el proto normativo. CROSS-CHECK marca una comparación contra `specification/a2a.proto` or `docs/specification.md`, que quedan fuera del alcance de este brief y se citan solo para verificar una afirmación de la documentación.

Guía de lectura:

- Regla general para el manual: cuando la documentación y `specification/a2a.proto` no coinciden en un nombre, sigue al proto. La propia documentación lo dice: “The normative A2A protocol definition in Protocol Buffers (proto3 syntax). This is the source of truth for the A2A protocol specification.” `[docs/definitions.md L5-L6]`
- El JSON Schema es derivado, no autoritativo: “This schema is automatically generated from the protocol buffer definitions and bundled into a single file with all message definitions.” `[docs/definitions.md L20-L21]`
- Mapa del sitio de documentación (orden de navegación): Documentation = What is A2A?, Core Concepts, Agent Discovery, Enterprise Features, Life of a Task, Extensions, Custom Protocol Bindings, Extension & Binding Governance, Streaming & Asynchronous Operations, Multi-Tenancy, A2A and MCP; luego Tutorials, Specification (Overview, What's New in v1.0, Protocol Definition), SDK Reference, Community, Partners, Roadmap. `[mkdocs.yml L21-L57]`

## 1. Para qué sirve A2A, en palabras del propio proyecto

### 1.1 Definición y propósito

- Definición: “The A2A protocol is an open standard that enables seamless communication and collaboration between AI agents. It provides a common language for agents built using diverse frameworks and by different vendors, fostering interoperability and breaking down silos.” `[docs/topics/what-is-a2a.md L3-L6]`
- Los agentes como unidad de colaboración: “Agents are autonomous problem-solvers that act independently within their environment. A2A allows agents from different developers, built on different frameworks, and owned by different organizations to unite and work together.” `[docs/topics/what-is-a2a.md L6-L9]`
- Lema del repositorio: “An open protocol enabling communication and interoperability between opaque agentic applications.” `[README.md L48]`
- Agentes, no herramientas: “enabling gen AI agents, built on diverse frameworks by different companies running on separate servers, to communicate and collaborate effectively - as agents, not just as tools.” `[README.md L50]`
- Qué pueden hacer los agentes con A2A (cuatro capacidades del README): “Discover each other's capabilities.” y después “Negotiate interaction modalities (text, forms, media).” y después “Securely collaborate on long-running tasks.” y después “Operate without exposing their internal state, memory, or tools.” `[README.md L52-L57]`
- Definición de la página principal: “an open standard designed to enable seamless communication and collaboration between AI agents.” `[docs/index.md L16]`
- Frase de procedencia de la página principal: “Originally developed by Google and now donated to the Linux Foundation, A2A provides the definitive common language for agent interoperability in a world where agents are built using diverse frameworks and by different vendors.” `[docs/index.md L18]`
- Frase de una línea de la página principal (paráfrasis): construye con ADK o cualquier framework, equipa con MCP o cualquier tool, y comunica con A2A, terminando en “to remote agents, local agents, and humans.” `[docs/index.md L20-L26]`
- Tarjetas de valor de la página principal: Interoperabilidad, “Connect agents built on different platforms (LangGraph, CrewAI, Semantic Kernel, custom solutions) to create powerful, composite AI systems.” Flujos de trabajo complejos, “Enable agents to delegate sub-tasks, exchange information, and coordinate actions to solve complex problems that a single agent cannot.” Seguro y opaco, “Agents interact without needing to share internal memory, tools, or proprietary logic, ensuring security and preserving intellectual property.” `[docs/index.md L104-L114]`
- Objetivos del README "¿Por qué A2A?", en orden: “Connect agents across different ecosystems.” (Derribar silos), “Allow specialized agents to work together on tasks that a single agent cannot handle alone.” (Habilitar colaboración compleja), “Foster a community-driven approach to agent communication, encouraging innovation and broad adoption.” (Promover estándares abiertos), “Allow agents to collaborate without needing to share internal memory, proprietary logic, or specific tool implementations, enhancing security and protecting intellectual property.” (Preservar la opacidad). `[README.md L75-L80]`
- Posicionamiento de v1.0: “marking the first stable, production-ready version of the open standard for communication between AI agents.” `[docs/announcing-1.0.md L3]`
- Posicionamiento de v1.0, qué cambió en espíritu: “The v1.0 release emphasizes maturity rather than reinvention: the core ideas remain intact, while rough edges have been removed, ambiguous areas clarified, and enterprise deployment requirements addressed more directly.” `[docs/announcing-1.0.md L7]`
- Posicionamiento de v1.0, qué baja es la barrera: “in its simplest form, an A2A interaction can begin with a single HTTP request.” `[docs/announcing-1.0.md L24]`
- Posicionamiento de v1.0, alineación con la web: “A2A v1.0 aligns with core architectural principles of the web: stateless, layered architecture, standard protocol bindings, and infrastructure-friendly communication patterns.” `[docs/announcing-1.0.md L22]`

### 1.2 Planteamientos del problema (qué va mal sin A2A)

- La petición motivadora: “Consider a user request for an AI assistant to plan an international trip. This task involves orchestrating multiple specialized agents, such as:” seguida de un agente de reserva de vuelos, un agente de reserva de hotel, un agente de recomendaciones de tours locales y un agente de conversión de divisas. `[docs/topics/what-is-a2a.md L19-L25]`
- Introducción a la lista de problemas: “Without A2A, integrating these diverse agents presents several challenges:” `[docs/topics/what-is-a2a.md L27]`
- Problema 1, exposición del agente: “However, this approach is inefficient because agents are designed to negotiate directly. Wrapping agents as tools limits their capabilities. A2A allows agents to be exposed as they are, without requiring this wrapping.” `[docs/topics/what-is-a2a.md L29-L33]`
- FLAG (conflict): la misma viñeta expande MCP como “Multi-agent Control Platform (Model Context Protocol)”, que no es lo que significa MCP; todas las demás páginas de la documentación dicen “Model Context Protocol” (véase la sección 7). No reutilices esa frase. `[docs/topics/what-is-a2a.md L29-L33; docs/topics/a2a-and-mcp.md L5-L6]`
- Problema 2, integraciones a medida: “Each interaction requires custom, point-to-point solutions, creating significant engineering overhead.” `[docs/topics/what-is-a2a.md L34-L35]`
- Problema 3, innovación lenta: “Bespoke development for each new integration slows innovation.” `[docs/topics/what-is-a2a.md L36-L37]`
- Problema 4, problemas de escalabilidad: “Systems become difficult to scale and maintain as the number of agents and interactions grows.” `[docs/topics/what-is-a2a.md L38-L39]`
- Problema 5, interoperabilidad: “This approach limits interoperability, preventing the organic formation of complex AI ecosystems.” `[docs/topics/what-is-a2a.md L40-L41]`
- Problema 6, brechas de seguridad: “Ad hoc communication often lacks consistent security measures.” `[docs/topics/what-is-a2a.md L42-L43]`
- Frase de resolución: “The A2A protocol addresses these challenges by establishing interoperability for AI agents to interact reliably and securely.” `[docs/topics/what-is-a2a.md L45-L46]`
- Encuadre del anuncio de lanzamiento del mismo problema: “interoperability has become the defining challenge. Teams can coordinate agents effectively within a single platform, but connecting those systems across technology stacks and organizational boundaries remains difficult.” `[docs/announcing-1.0.md L5]`

### 1.3 El escenario resuelto de la propia documentación (planificar un viaje internacional)

- Paso 1, el prompt del usuario: “A user interacts with an AI assistant, giving it a complex prompt like "Plan an international trip."” `[docs/topics/what-is-a2a.md L54]`
- Paso 2, el asistente necesita especialistas: un agente de reserva de vuelos, un agente de reserva de hotel, un agente de conversión de divisas y un agente de tours locales. `[docs/topics/what-is-a2a.md L63]`
- Paso 3, el problema de interoperabilidad: “The core problem: The agents are unable to work together because each has its own bespoke development and deployment.” `[docs/topics/what-is-a2a.md L82]`
- Paso 3, consecuencia: “The consequence of a lack of a standardized protocol is that these agents cannot collaborate with each other let alone discover what they can do.” `[docs/topics/what-is-a2a.md L84]`
- Paso 4, con A2A: “The A2A Protocol provides standard methods and data structures for agents to communicate with one another, regardless of their underlying implementation, so the same agents can be used as an interconnected system, communicating seamlessly through the standardized protocol.” `[docs/topics/what-is-a2a.md L88]`
- Paso 5, el resultado: “The AI assistant, now acting as an orchestrator, receives the cohesive information from all the A2A-enabled agents. It then presents a single, complete travel plan as a seamless response to the user's initial prompt.” `[docs/topics/what-is-a2a.md L90]`

### 1.4 Beneficios centrales que la documentación afirma

- Colaboración segura: “Without a standard, it's difficult to ensure secure communication between agents. A2A uses HTTPS for secure communication and maintains opaque operations, so agents can't see the inner workings of other agents during collaboration.” `[docs/topics/what-is-a2a.md L98-L101]`
- Interoperabilidad: “A2A breaks down silos between different AI agent ecosystems, enabling agents from various vendors and frameworks to work together seamlessly.” `[docs/topics/what-is-a2a.md L102-L104]`
- Autonomía del agente: “A2A allows agents to retain their individual capabilities and act as autonomous entities while collaborating with other agents.” `[docs/topics/what-is-a2a.md L105-L106]`
- Menor complejidad de integración: “The protocol standardizes agent communication, enabling teams to focus on the unique value their agents provide.” `[docs/topics/what-is-a2a.md L107-L109]`
- Soporte de operaciones de larga duración (LRO): “The protocol supports long-running operations (LRO) and streaming with Server-Sent Events (SSE) and asynchronous execution.” `[docs/topics/what-is-a2a.md L110-L111]`

### 1.5 Principios de diseño (como los nombra la documentación)

- Introducción: “A2A development follows principles that prioritize broad adoption, enterprise-grade capabilities, and future-proofing.” `[docs/topics/what-is-a2a.md L115-L116]`
- Simplicidad (construida sobre estándares existentes): “A2A leverages existing standards like HTTP, JSON-RPC, and Server-Sent Events (SSE). This avoids reinventing core technologies and accelerates developer adoption.” `[docs/topics/what-is-a2a.md L118-L120]`
- Preparación empresarial: “A2A addresses critical enterprise needs. It aligns with standard web practices for robust authentication, authorization, security, privacy, tracing, and monitoring.” `[docs/topics/what-is-a2a.md L121-L123]`
- Asíncrono (asíncrono primero): “A2A natively supports long-running tasks. It handles scenarios where agents or users might not remain continuously connected. It uses mechanisms like streaming and push notifications.” `[docs/topics/what-is-a2a.md L124-L126]`
- Independiente de la modalidad: “The protocol allows agents to communicate using a wide variety of content types. This enables rich and flexible interactions beyond plain text.” `[docs/topics/what-is-a2a.md L127-L129]`
- Ejecución opaca (opacidad): “Agents collaborate effectively without exposing their internal logic, memory, or proprietary tools. Interactions rely on declared capabilities and exchanged context. This preserves intellectual property and enhances security.” `[docs/topics/what-is-a2a.md L130-L133]`
- CROSS-CHECK: la especificación nombra los mismos cinco principios de otra forma (Simple, Enterprise Ready, Async First, Modality Agnostic, Opaque Execution); usa un solo conjunto de etiquetas de forma coherente en el manual y di a qué fuente sigue. `[docs/specification.md L33-L39]`
- FLAG (stale): el principio de Simplicidad nombra solo HTTP, JSON-RPC y SSE, pero v1.0 trae tres bindings; el post de lanzamiento dice “The standard builds on industry-proven protocols, including JSON+HTTP, gRPC, and JSON-RPC.” `[docs/topics/what-is-a2a.md L118-L120; docs/announcing-1.0.md L24]`

### 1.6 Los agentes no son herramientas

- La documentación sostiene que envolver un agente como herramienta pierde capacidad: “The practice of encapsulating an agent as a simple tool is fundamentally limiting, as it fails to capture the agent's full capabilities.” `[docs/topics/what-is-a2a.md L157]`
- El enfoque de A2A, en sus palabras: “Enabling agents to collaborate within their native modalities, allowing them to communicate as agents (or as users) rather than being constrained to tool-like interactions.” `[docs/topics/what-is-a2a.md L153]`
- Ejemplo del estilo de interacción al que apunta: “For example, this facilitates multi-turn interactions, such as those involving negotiation or clarification when placing an order.” `[docs/topics/what-is-a2a.md L153]`
- La documentación remite a un post externo para el argumento: "Why Agents Are Not Tools" (discuss.google.dev, URL no consultada para este brief). `[docs/topics/what-is-a2a.md L157]`

### 1.7 Dónde encaja A2A en la pila de agentes

- Las cuatro capas que enumera la documentación, en orden. A2A: “Standardizes communication among agents deployed in different organizations and developed using diverse frameworks.” MCP: “Connects models to data and external resources.” Frameworks (como ADK): “Provide toolkits for constructing agents.” Modelos: “Fundamental to an agent's reasoning, these can be any Large Language Model (LLM).” `[docs/topics/what-is-a2a.md L139-L142]`
- A2A frente a ADK: “A2A is a communication protocol for agents that enables inter-agent communication, regardless of the framework used for their construction (e.g., ADK, LangGraph, or Crew AI).” `[docs/topics/what-is-a2a.md L164-L167]`
- ADK se describe como “an open-source agent development toolkit developed by Google.” `[docs/topics/what-is-a2a.md L163-L164]`
- Otros protocolos nombrados en la página principal: IBM ACP está “Incorporated into the A2A Protocol”, y Cisco agntcy es “A framework that provides components to the Internet of Agents with discovery, group communication, identity and observability and leverages A2A and MCP for agent communication and tool calling.” `[docs/index.md L128-L129]`

## 2. Conceptos clave tal como los define la documentación

Frase de encuadre: “A2A uses a set of core concepts that define how agents interact.” `[docs/topics/key-concepts.md L3]`

### 2.1 Actores

- Usuario: “The end user, which can be a human operator or an automated service. The user initiates a request or defines a goal that requires assistance from one or more AI agents.” `[docs/topics/key-concepts.md L11-L13]`
- Agente cliente (la documentación lo llama “A2A Client (Client Agent)”): “An application, service, or another AI agent that acts on behalf of the user. The client initiates communication using the A2A protocol.” `[docs/topics/key-concepts.md L14-L16]`
- Agente remoto (la documentación lo llama “A2A Server (Remote Agent)”): “An AI agent or an agentic system that exposes an HTTP endpoint implementing the A2A protocol. It receives requests from clients, processes tasks, and returns results or status updates.” `[docs/topics/key-concepts.md L17-L19]`
- Opacidad desde el punto de vista del cliente: “From the client's perspective, the remote agent operates as an _opaque_ (black-box) system, meaning its internal workings, memory, or tools are not exposed.” `[docs/topics/key-concepts.md L19-L20]`
- El diagrama de la página principal usa el vocabulario Usuario, Agente cliente, Agente remoto 1, Agente remoto 2, con una arista A2A entre el agente cliente y cada agente remoto. `[docs/index.md L86-L98]`

### 2.2 Elementos fundamentales de la comunicación (la tabla de la documentación)

- Agent Card: “A JSON metadata document describing an agent's identity, capabilities, endpoint, skills, and authentication requirements.” Propósito: “Enables clients to discover agents and understand how to interact with them securely and effectively.” `[docs/topics/key-concepts.md L28]`
- Task: “A stateful unit of work initiated by an agent, with a unique ID and defined lifecycle.” Propósito: “Facilitates tracking of long-running operations and enables multi-turn interactions and collaboration.” `[docs/topics/key-concepts.md L29]`
- Message: “A single turn of communication between a client and an agent, containing content and a role ("user" or "agent").” Propósito: “Conveys instructions, context, questions, answers, or status updates that are not necessarily formal artifacts.” `[docs/topics/key-concepts.md L30]`
- Part: “The fundamental content container used within Messages and Artifacts. A Part holds one of: text content, a file reference (URL or inline bytes), or structured data.” Propósito: “Provides flexibility for agents to exchange various content types within messages and artifacts.” `[docs/topics/key-concepts.md L31]`
- Artifact: “A tangible output generated by an agent during a task (for example, a document, image, or structured data).” Propósito: “Delivers the concrete results of an agent's work, ensuring structured and retrievable outputs.” `[docs/topics/key-concepts.md L32]`

### 2.3 Secciones de detalle de conceptos

- Agent Card como documento de descubrimiento: “The Agent Card is a JSON document that serves as a digital business card for initial discovery and interaction setup.” `[docs/topics/key-concepts.md L56-L57]`
- Qué hacen los clientes con él: “Clients parse this information to determine if an agent is suitable for a given task, how to structure requests, and how to communicate securely.” `[docs/topics/key-concepts.md L58-L59]`
- Qué contiene: “Key information includes identity, service endpoint (URL), A2A capabilities, authentication requirements, and a list of skills.” `[docs/topics/key-concepts.md L59-L61]`
- Message: “A message represents a single turn of communication between a client and an agent. It includes a role ("user" or "agent") and a unique `messageId`. It contains one or more Part objects, which are granular containers for the actual content. This design allows A2A to be modality independent.” `[docs/topics/key-concepts.md L65-L68]`
- Part es un contenedor one-of: “The `Part` object is a flexible container that can hold different types of content using a `oneof` field structure. A Part must contain exactly one of the following content fields:” `[docs/topics/key-concepts.md L70]`
- Campo de contenido de Part `text`: “A string containing plain textual content.” `[docs/topics/key-concepts.md L72]`
- Campo de contenido de Part `raw`: “A byte array containing binary file data (inline).” `[docs/topics/key-concepts.md L73]`
- Campo de contenido de Part `url`: “A string URI referencing external file content.” `[docs/topics/key-concepts.md L74]`
- Campo de contenido de Part `data`: “A structured JSON value (e.g., object, array) for machine-readable data.” `[docs/topics/key-concepts.md L75]`
- Campos que puede llevar todo Part: `mediaType` es “The MIME type of the content (e.g., `"text/plain"`, `"image/png"`, `"application/json"`).” `filename` es “An optional name for the file or content.” `metadata` es “A key-value map for additional context.” `[docs/topics/key-concepts.md L77-L81]`
- Artifact: “An artifact represents a tangible output or a concrete result generated by a remote agent during task processing. Unlike general messages, artifacts are the actual deliverables. An artifact has a unique `artifactId`, a human-readable name, and consists of one or more part objects. Artifacts are closely tied to the task lifecycle and can be streamed incrementally to the client.” `[docs/topics/key-concepts.md L85-L89]`
- La respuesta del agente es una Task o un Message: “The agent response can be a new `Task` (when the agent needs to perform a long-running operation) or a `Message` (when the agent can respond immediately).” `[docs/topics/key-concepts.md L93-L94]`
- Contexto (`contextId`): “A server-generated identifier that can be used to logically group multiple related `Task` objects, providing context across a series of interactions.” `[docs/topics/key-concepts.md L100]`
- Transporte y formato: “A2A communication occurs over HTTP(S). JSON-RPC 2.0 is used as the payload format for all requests and responses.” `[docs/topics/key-concepts.md L101]`
- Autenticación y autorización: “A2A relies on standard web security practices. Authentication requirements are declared in the Agent Card, and credentials (e.g., OAuth tokens, API keys) are typically passed through HTTP headers, separate from the A2A protocol messages themselves.” `[docs/topics/key-concepts.md L102]`
- Descubrimiento de agentes: “The process by which clients find Agent Cards to learn about available A2A Servers and their capabilities.” `[docs/topics/key-concepts.md L103]`
- Extensiones: “A2A allows agents to declare custom protocol extensions as part of their AgentCard.” `[docs/topics/key-concepts.md L104]`

### 2.4 FLAGs y comprobaciones cruzadas de la sección 2

- FLAG (stale): “JSON-RPC 2.0 is used as the payload format for all requests and responses” es anterior a los tres bindings estándar de v1.0: “The A2A protocol ships with three standard bindings (JSON-RPC, gRPC, and HTTP+JSON/REST) that cover the majority of deployment scenarios.” El README raíz repite la afirmación de un solo binding: “JSON-RPC 2.0 over HTTP(S).” `[docs/topics/key-concepts.md L101; docs/topics/custom-protocol-bindings.md L3-L6; README.md L84]`
- FLAG (stale): los valores de rol “user” y “agent” son taquigrafía en prosa; en el cable en v1.0 los nombres del enum son `ROLE_USER` y `ROLE_AGENT`, y el enum `Role` también tiene `ROLE_UNSPECIFIED = 0`. `[docs/topics/key-concepts.md L30; specification/a2a.proto L245-L252]`
- FLAG (stale): “service endpoint (URL)” suena al antiguo `url` de nivel superior; en v1.0 un Agent Card enumera `supportedInterfaces`, cada uno con `url`, `protocolBinding`, opcional `tenant` y `protocolVersion`. `[docs/topics/key-concepts.md L59-L61; specification/a2a.proto L334-L355]`
- CROSS-CHECK: `contextId` no es estrictamente solo del servidor. El proto dice que un mensaje de cliente puede llevar ambos `context_id` y `task_id` y deben coincidir, y “If only `task_id` is provided, the server will infer `context_id` from it.” `[docs/topics/key-concepts.md L100; specification/a2a.proto L254-L259]`
- CROSS-CHECK: el proto marca estos campos de Agent Card como REQUIRED: `name`, `description`, `supported_interfaces`, `version`, `capabilities`, `default_input_modes`, `default_output_modes`, `skills`. `[specification/a2a.proto L361-L398]`
- CROSS-CHECK: `Task` lleva `id`, `context_id`, `status`, `artifacts`, `history`, `metadata`; `Part` lleva un `oneof content` of `text`, `raw` (bytes, base64 en JSON), `url`, `data`, más `metadata`, `filename`, `media_type`; `Artifact` lleva `artifact_id`, `name`, `description`, `parts`, `metadata`, `extensions`. `[specification/a2a.proto L167-L184; specification/a2a.proto L224-L242; specification/a2a.proto L280-L293]`
- CROSS-CHECK: JSON usa camelCase (`contextId`, `mediaType`, `supportedInterfaces`) aunque el proto y `docs/llms.txt` usan snake_case (`context_id`, `media_type`, `supported_interfaces`). `[docs/specification.md L1204-L1211; docs/llms.txt L28-L50]`

## 3. Vida de una tarea

### 3.0 Toda la secuencia en una pasada (ensamblada en orden de varias páginas de la documentación)

- Paso 1, descubrir el agente: “A client agent knows or programmatically discovers the domain of a potential A2A Server (e.g., `smart-thermostat.example.com`).” y después “The client performs an HTTP GET request to `https://smart-thermostat.example.com/.well-known/agent-card.json`.” `[docs/topics/agent-discovery.md L28-L29]`
- Paso 2, obtener credenciales y autenticar: “The A2A Client obtains the necessary credentials, such as OAuth 2.0 tokens or API keys, through processes external to the A2A protocol itself.” y “Credentials **must** be transmitted in standard HTTP headers as per the requirements of the chosen authentication scheme.” `[docs/topics/enterprise-ready.md L42-L45]`
- Paso 3, enviar un mensaje: “A message represents a single turn of communication between a client and an agent. It includes a role ("user" or "agent") and a unique `messageId`.” La operación es `SendMessage` (or `SendStreamingMessage`). `[docs/topics/key-concepts.md L65-L66; docs/topics/streaming-and-async.md L13]`
- Paso 4, el agente responde con un Message o un Task: “The agent response can be a new `Task` (when the agent needs to perform a long-running operation) or a `Message` (when the agent can respond immediately).” `[docs/topics/key-concepts.md L93-L94]`
- Paso 4, los identificadores aparecen en esa primera respuesta: “When a client sends a message for the first time, the agent responds with a new `contextId`. If a task is initiated, it will also have a `taskId`.” `[docs/topics/life-of-a-task.md L22-L23]`
- Paso 5, la tarea corre y el cliente la sigue con sondeo, streaming SSE o notificaciones push (sección 4); los cambios de estado llegan como eventos de estado y las salidas como eventos de artefacto. `[docs/topics/key-concepts.md L41-L49; docs/topics/streaming-and-async.md L20-L21]`
- Paso 6, la tarea puede pausarse para el cliente en un estado interrumpido (`input-required` or `auth-required`); el cliente responde con otro mensaje que lleva el mismo `contextId` y, opcionalmente, el `taskId`: “Clients optionally attach the `taskId` to a subsequent message to indicate that it continues that specific task.” Para `auth-required`, “the A2A server indicates to the client that more information is needed.” `[docs/topics/life-of-a-task.md L10-L14; docs/topics/life-of-a-task.md L24-L28; docs/topics/enterprise-ready.md L58-L59]`
- Paso 7, la tarea termina en un estado terminal y sus resultados son artefactos: “Once a task reaches a terminal state (completed, canceled, rejected, or failed), it cannot restart.” y “Unlike general messages, artifacts are the actual deliverables.” `[docs/topics/life-of-a-task.md L83-L84; docs/topics/key-concepts.md L86-L87]`
- Paso 8, el trabajo de seguimiento se convierte en una tarea nueva en el mismo contexto: “Any subsequent interaction related to that task, such as a refinement, must initiate a new task within the same `contextId`.” con la tarea anterior nombrada en `referenceTaskIds`. `[docs/topics/life-of-a-task.md L84-L85; docs/topics/life-of-a-task.md L76-L78]`

### 3.1 Las dos formas en que un agente puede responder a un mensaje

- Alcance de la página: “In the Agent2Agent (A2A) Protocol, interactions can range from simple, stateless exchanges to complex, long-running processes.” `[docs/topics/life-of-a-task.md L3-L4]`
- La bifurcación: “When an agent receives a message from a client, it can respond in one of two fundamental ways:” `[docs/topics/life-of-a-task.md L4-L5]`
- Ruta 1, un `Message`: “This type of response is typically used for immediate, self-contained interactions that conclude without requiring further state management.” `[docs/topics/life-of-a-task.md L7-L9]`
- Ruta 2, un `Task`: “If the response is a `Task`, the agent will process it through a defined lifecycle, communicating progress and requiring input as needed, until it reaches an interrupted state (e.g., `input-required`, `auth-required`) or a terminal state (e.g., `completed`, `canceled`, `rejected`, `failed`).” `[docs/topics/life-of-a-task.md L10-L14]`
- FLAG (stale): los nombres de estado de esta prosa son las grafías en minúsculas anteriores a 1.0. En v1.0 son `TASK_STATE_INPUT_REQUIRED`, `TASK_STATE_AUTH_REQUIRED`, `TASK_STATE_COMPLETED`, `TASK_STATE_CANCELED`, `TASK_STATE_REJECTED`, `TASK_STATE_FAILED` (más `TASK_STATE_SUBMITTED`, `TASK_STATE_WORKING` y `TASK_STATE_UNSPECIFIED = 0`). `[docs/topics/life-of-a-task.md L10-L14; docs/whats-new-v1.md L214-L216; specification/a2a.proto L187-L208]`
- CROSS-CHECK, los comentarios del proto que definen las dos familias: “Indicates that a task has finished successfully. This is a terminal state.” y “Indicates that the agent requires additional user input to proceed. This is an interrupted state.” y “Indicates that authentication is required to proceed. This is an interrupted state.” `[specification/a2a.proto L194; specification/a2a.proto L200; specification/a2a.proto L206]`
- CROSS-CHECK, el comentario del proto para `REJECTED`: “Indicates that the agent has decided to not perform the task. This may be done during initial task creation or later once an agent has determined it can't or won't proceed. This is a terminal state.” `[specification/a2a.proto L202-L205]`

### 3.2 Agrupar interacciones relacionadas: contextId y taskId

- Qué es `contextId` is: “A `contextId` is a crucial identifier that logically groups multiple `Task` objects and independent `Message` objects, providing continuity across a series of interactions.” `[docs/topics/life-of-a-task.md L18-L20]`
- Primer mensaje: “When a client sends a message for the first time, the agent responds with a new `contextId`. If a task is initiated, it will also have a `taskId`.” `[docs/topics/life-of-a-task.md L22-L23]`
- Continuar una conversación: “Clients can send subsequent messages and include the same `contextId` to indicate that they are continuing their previous interaction within the same context.” `[docs/topics/life-of-a-task.md L24-L26]`
- Continuar una tarea concreta: “Clients optionally attach the `taskId` to a subsequent message to indicate that it continues that specific task.” `[docs/topics/life-of-a-task.md L27-L28]`
- Por qué existe: “The `contextId` enables collaboration towards a common goal or a shared contextual session across multiple, potentially concurrent tasks.” `[docs/topics/life-of-a-task.md L30-L31]`
- Cómo lo usan los agentes: “Internally, an A2A agent (especially one using an LLM) uses the `contextId` to manage its internal conversational state or its LLM context.” `[docs/topics/life-of-a-task.md L31-L33]`
- CROSS-CHECK: las tareas terminales rechazan más mensajes: “Messages sent to Tasks that are in a terminal state (`TASK_STATE_COMPLETED`, `TASK_STATE_FAILED`, `TASK_STATE_CANCELED`, `TASK_STATE_REJECTED`) cannot accept further messages.” `[docs/specification.md L175]`

### 3.3 Message o Task, y los tres tipos de agente

- Cuándo encaja un Message: “`Message` objects are suitable for transactional interactions that don't require long-running processing or complex state management. An agent might use messages to negotiate the acceptance or scope of a task before committing to a `Task` object.” `[docs/topics/life-of-a-task.md L40-L44]`
- Cuándo encaja un Task: “Once an agent maps the intent of an incoming message to a supported capability that requires substantial, trackable work over an extended period, the agent responds with a `Task` object.” `[docs/topics/life-of-a-task.md L45-L48]`
- Agentes solo de mensajes: “Always respond with `Message` objects. They typically don't manage complex state or long-running executions, and use `contextId` to tie messages together. These agents might directly wrap LLM invocations and simple tools.” `[docs/topics/life-of-a-task.md L52-L55]`
- Agentes generadores de tareas: “Always respond with `Task` objects, even for responses, which are then modeled as completed tasks.” y “This approach avoids deciding between `Task` versus `Message`, but creates completed task objects for even simple interactions.” `[docs/topics/life-of-a-task.md L56-L61]`
- Agentes híbridos: “Generate both `Message` and `Task` objects. These agents use messages to negotiate agent capability and the scope of work for a task, then send a `Task` object to track execution and manage states like `input-required` or error handling.” `[docs/topics/life-of-a-task.md L62-L65]`
- Regla compartida por agentes generadores de tareas e híbridos: “Once a task is created, the agent will only return `Task` objects in response to messages sent, and once a task is complete, no more messages can be sent.” `[docs/topics/life-of-a-task.md L57-L60; docs/topics/life-of-a-task.md L65-L67]`
- La documentación enlaza un post externo para el patrón híbrido, "A2A protocol: Demystifying Tasks vs Messages" (discuss.google.dev); la página de comunidad lo lista con la fecha "August 18". `[docs/topics/life-of-a-task.md L70; docs/community.md L13]`

### 3.4 Seguimientos: refinamiento, inmutabilidad, trabajo en paralelo, referencias a artefactos

- El refinamiento es una interacción nueva en el mismo contexto: “This is modeled by starting another interaction using the same `contextId` as the original task. Clients further hint the agent by providing references to the original task using `referenceTaskIds` in the `Message` object. The agent then responds with either a new `Task` or a `Message`.” `[docs/topics/life-of-a-task.md L75-L79]`
- Regla de inmutabilidad: “Once a task reaches a terminal state (completed, canceled, rejected, or failed), it cannot restart. Any subsequent interaction related to that task, such as a refinement, must initiate a new task within the same `contextId`.” `[docs/topics/life-of-a-task.md L83-L85]`
- Beneficio, referencias fiables: “Clients reliably reference tasks and their associated state, artifacts, and messages, providing a clean mapping of inputs to outputs. This is valuable for orchestration and traceability.” `[docs/topics/life-of-a-task.md L88-L90]`
- Beneficio, unidad de trabajo clara: “Every new request, refinement, or follow-up becomes a distinct task. This simplifies bookkeeping, allows for granular tracking of an agent's work, and enables tracing each artifact to a specific unit of work.” `[docs/topics/life-of-a-task.md L91-L94]`
- Beneficio, agentes más simples: “This removes ambiguity for agent developers regarding whether to create a new task or restart an existing one.” `[docs/topics/life-of-a-task.md L95-L96]`
- Seguimientos en paralelo: “A2A supports parallel work by enabling agents to create distinct, parallel tasks for each follow-up message sent within the same `contextId`. This allows clients to track individual tasks and create new dependent tasks as soon as a prerequisite task is complete.” `[docs/topics/life-of-a-task.md L100-L103]`
- Seguimientos en paralelo, el ejemplo de la documentación: “Task 1: Book a flight to Helsinki.” y después “Task 2: Based on Task 1, book a hotel.” y después “Task 3: Based on Task 1, book a snowmobile activity.” y después “Task 4: Based on Task 2, add a spa reservation to the hotel booking.” `[docs/topics/life-of-a-task.md L107-L110]`
- Referenciar artefactos anteriores: “The serving agent infers the relevant artifact from a referenced task or from the `contextId`.” `[docs/topics/life-of-a-task.md L114-L115]`
- Cuando es ambiguo: “If there is ambiguity, the agent asks the client for clarification by returning an `input-required` state. The client then specifies the artifact in its response, optionally populating artifact references (`artifactId`, `taskId`) in `Part` metadata.” `[docs/topics/life-of-a-task.md L116-L119]`
- Mutar artefactos es trabajo del cliente: “Therefore, the serving agent shouldn't be responsible for tracking artifact mutations, and this linkage is not part of the A2A protocol specification. Clients should maintain this version history on their end and present the latest acceptable version to the user.” `[docs/topics/life-of-a-task.md L125]`
- Pista de nombre para artefactos refinados: “To facilitate client-side tracking, serving agents should use a consistent `artifact-name` when generating a refined version of an existing artifact.” `[docs/topics/life-of-a-task.md L127]`
- FLAG (stale): no existe un campo llamado `artifact-name`; el campo legible del artefacto es `name` (el ejemplo resuelto de abajo reutiliza `"name": "sailboat_image.png"` con un nuevo `artifactId`). `[docs/topics/life-of-a-task.md L127; specification/a2a.proto L280-L293]`
- Si el cliente no da referencia de artefacto: “Attempt to infer the intended artifact based on the current `contextId`.” y “If there is ambiguity or insufficient context, the agent should respond with an `input-required` task state to request clarification from the client.” `[docs/topics/life-of-a-task.md L129-L132]`

### 3.5 El "ciclo de vida de una petición A2A" en What is A2A?

- El resumen de la propia documentación: “The A2A request lifecycle is a sequence that details the four main steps a request follows: agent discovery, authentication, `sendMessage` API, and `sendMessageStream` API.” `[docs/topics/what-is-a2a.md L174]`
- Paso 1, descubrimiento del agente: el cliente hace un GET de la tarjeta del agente (el diagrama escribe la ruta como `/.well-known/agent-card`) y el servidor A2A devuelve el Agent Card. `[docs/topics/what-is-a2a.md L183-L185]`
- Paso 2, autenticación: el cliente analiza el Agent Card buscando `securitySchemes`; si el esquema es `openIdConnect` pide un token usando `authorizationUrl` y `tokenUrl` del servidor de autorización y recibe un JWT. `[docs/topics/what-is-a2a.md L189-L194]`
- Paso 3, `sendMessage` API: el cliente analiza el Agent Card buscando el parámetro `url`, envía `POST /sendMessage` con el JWT, el servidor procesa el mensaje y crea una tarea, y devuelve una respuesta Task. `[docs/topics/what-is-a2a.md L198-L202]`
- Paso 4, `sendMessageStream` API: el cliente envía `POST /sendMessageStream` con el JWT y el servidor transmite Task (Submitted), TaskStatusUpdateEvent (Working), TaskArtifactUpdateEvent (artefacto A), TaskArtifactUpdateEvent (artefacto B), TaskStatusUpdateEvent (Completed). `[docs/topics/what-is-a2a.md L206-L212]`
- El diagrama, literal (fuente Mermaid). `[docs/topics/what-is-a2a.md L177-L213]`

```mermaid
sequenceDiagram
    participant Client
    participant A2A Server
    participant Auth Server

    rect rgb(240, 240, 240)
    Note over Client, A2A Server: 1. Agent Discovery
    Client->>A2A Server: GET agent card eg: (/.well-known/agent-card)
    A2A Server-->>Client: Returns Agent Card
    end

    rect rgb(240, 240, 240)
    Note over Client, Auth Server: 2. Authentication
    Client->>Client: Parse Agent Card for securitySchemes
    alt securityScheme is "openIdConnect"
        Client->>Auth Server: Request token based on "authorizationUrl" and "tokenUrl".
        Auth Server-->>Client: Returns JWT
    end
    end

    rect rgb(240, 240, 240)
    Note over Client, A2A Server: 3. sendMessage API
    Client->>Client: Parse Agent Card for "url" param to send API requests to.
    Client->>A2A Server: POST /sendMessage (with JWT)
    A2A Server->>A2A Server: Process message and create task
    A2A Server-->>Client: Returns Task Response
    end

    rect rgb(240, 240, 240)
    Note over Client, A2A Server: 4. sendMessageStream API
    Client->>A2A Server: POST /sendMessageStream (with JWT)
    A2A Server-->>Client: Stream: Task (Submitted)
    A2A Server-->>Client: Stream: TaskStatusUpdateEvent (Working)
    A2A Server-->>Client: Stream: TaskArtifactUpdateEvent (artifact A)
    A2A Server-->>Client: Stream: TaskArtifactUpdateEvent (artifact B)
    A2A Server-->>Client: Stream: TaskStatusUpdateEvent (Completed)
    end
```

- FLAG (stale), ruta de descubrimiento: el diagrama dice `/.well-known/agent-card`; la página de descubrimiento de la documentación y la especificación dicen “The standard path is `https://{agent-server-domain}/.well-known/agent-card.json`”. `[docs/topics/what-is-a2a.md L184; docs/topics/agent-discovery.md L25; docs/specification.md L1978]`
- FLAG (stale), búsqueda del extremo: “Parse Agent Card for "url" param” describe el antiguo `url` de nivel superior anterior a 1.0; v1.0 lo eliminó y el extremo vive en `supportedInterfaces[0].url`. `[docs/topics/what-is-a2a.md L199; docs/whats-new-v1.md L388; docs/whats-new-v1.md L690-L694]`
- FLAG (stale), nombres de extremo: `POST /sendMessage` y `POST /sendMessageStream` no son rutas en ningún binding de v1.0. HTTP+JSON usa `POST /message:send` y `POST /message:stream`; JSON-RPC usa una URL con nombres de método `SendMessage` y `SendStreamingMessage`. `[docs/topics/what-is-a2a.md L200; docs/topics/what-is-a2a.md L207; specification/a2a.proto L21-L42; docs/specification.md L1160-L1174; docs/specification.md L2237]`
- FLAG (stale), la prosa nombra `sendMessage` y `sendMessageStream`; los nombres de operación en v1.0 son `SendMessage` y `SendStreamingMessage`. `[docs/topics/what-is-a2a.md L174; docs/whats-new-v1.md L57; docs/whats-new-v1.md L69]`

### 3.6 Ejemplo resuelto: una tarea con seguimiento (los únicos payloads extremo a extremo de la documentación)

- Qué versión de la especificación siguen estos ejemplos: tienen forma de v1.0 (método JSON-RPC en PascalCase `SendMessage`, a `result.task` wrapper, `TASK_STATE_COMPLETED`, Parts sin campo `kind`, con una excepción: ambos mensajes de usuario llevan `mediaType`, `raw`, que es la grafía de v0.3. v1.0 exige `"role": "user"` (y `ROLE_USER`- Línea de introducción: `ROLE_AGENT`). `[docs/topics/life-of-a-task.md L136-L249; docs/whats-new-v1.md L251-L253; docs/whats-new-v1.md L48-L57; docs/whats-new-v1.md L214-L216; docs/whats-new-v1.md L273; specification/a2a.proto L245-L252]`
- Paso 1, el cliente envía un mensaje (literal). “The following example illustrates a typical task flow with a follow-up:” `[docs/topics/life-of-a-task.md L136]`
- Paso 1, el cliente envía un mensaje (literal). `[docs/topics/life-of-a-task.md L141-L156]`

```json
{
  "jsonrpc": "2.0",
  "id": "req-001",
  "method": "SendMessage",
  "params": {
    "message": {
      "role": "user",
      "parts": [
        {
          "text": "Generate an image of a sailboat on the ocean."
        }
      ],
      "messageId": "msg-user-001"
    }
  }
}
```

- Paso 2, el agente responde con una tarea completada que contiene un artefacto de imagen (literal). `[docs/topics/life-of-a-task.md L162-L188]`

```json
{
  "jsonrpc": "2.0",
  "id": "req-001",
  "result": {
    "task": {
      "id": "task-boat-gen-123",
      "contextId": "ctx-conversation-abc",
      "status": {
        "state": "TASK_STATE_COMPLETED"
      },
      "artifacts": [
        {
          "artifactId": "artifact-boat-v1-xyz",
          "name": "sailboat_image.png",
          "description": "A generated image of a sailboat on the ocean.",
          "parts": [
            {
              "filename": "sailboat_image.png",
              "mediaType": "image/png",
              "raw": "base64_encoded_png_data_of_a_sailboat"
            }
          ]
        }
      ]
    }
  }
}
```

- Paso 3 narración: “This refinement request refers to the previous `taskId` and uses the same `contextId`.” `[docs/topics/life-of-a-task.md L191-L192]`
- Paso 3, el cliente pide un refinamiento; el payload lleva la referencia como `referenceTaskIds` (literal). `[docs/topics/life-of-a-task.md L195-L214]`

```json
{
  "jsonrpc": "2.0",
  "id": "req-002",
  "method": "SendMessage",
  "params": {
    "message": {
      "role": "user",
      "messageId": "msg-user-002",
      "contextId": "ctx-conversation-abc",
      "referenceTaskIds": [
        "task-boat-gen-123"
      ],
      "parts": [
        {
          "text": "Please modify the sailboat to be red."
        }
      ]
    }
  }
}
```

- Paso 4 narración: “The agent creates a new task within the same `contextId`. The new boat image artifact retains the same name but has a new `artifactId`.” `[docs/topics/life-of-a-task.md L218-L219]`
- Paso 4, el agente crea una tarea nueva en el mismo contexto (literal). `[docs/topics/life-of-a-task.md L222-L248]`

```json
{
  "jsonrpc": "2.0",
  "id": "req-002",
  "result": {
    "task": {
      "id": "task-boat-color-456",
      "contextId": "ctx-conversation-abc",
      "status": {
        "state": "TASK_STATE_COMPLETED"
      },
      "artifacts": [
        {
          "artifactId": "artifact-boat-v2-red-pqr",
          "name": "sailboat_image.png",
          "description": "A generated image of a red sailboat on the ocean.",
          "parts": [
            {
              "filename": "sailboat_image.png",
              "mediaType": "image/png",
              "raw": "base64_encoded_png_data_of_a_RED_sailboat"
            }
          ]
        }
      ]
    }
  }
}
```

- Qué muestra el ejemplo (mi lectura de la regla de inmutabilidad de la documentación): la primera tarea está `TASK_STATE_COMPLETED`, así que el refinamiento no pudo reabrirla; se convirtió en `task-boat-color-456` con el mismo `contextId` `ctx-conversation-abc`. `[docs/topics/life-of-a-task.md L83-L85; docs/topics/life-of-a-task.md L217-L219]`
- CROSS-CHECK, `SendMessage` forma del resultado en JSON-RPC: la respuesta del proto es un `oneof payload` of `task` or `message`, por eso los ejemplos muestran `"result": {"task": {...}}`. `[specification/a2a.proto L778-L787; docs/specification.md L2300-L2312]`
- CROSS-CHECK, un segundo ejemplo multiturno (input-required, luego un seguimiento con el mismo `taskId`) en forma HTTP+JSON aparece en la especificación en `docs/specification.md L1383-L1440`. `[docs/specification.md L1383-L1440]`

### 3.7 Recorridos del quickstart de Python (cómo se ve una ejecución real del SDK)

- Ciclo de vida del ejecutor (Hello World): “It enqueues a `TaskStatusUpdateEvent` with a state of `TASK_STATE_WORKING` to indicate the agent has begun processing.” y después “It enqueues a `TaskArtifactUpdateEvent` containing the result text from the agent.” y después “Finally, it enqueues a `TaskStatusUpdateEvent` with a state of `TASK_STATE_COMPLETED` to conclude the task.” `[docs/tutorials/python/4-agent-executor.md L44-L54]`
- Primer paso del ejecutor: “The `A2A instance` (server) retrieves the current task from the context. If there is no task in context, then it creates a new task and adds it to the `EventQueue`.” `[docs/tutorials/python/4-agent-executor.md L46]`
- Comportamiento del cliente: “The client's `send_message` method returns an async iterator that yields a single final `Task` or `Message` response from the agent. In this example, it is a `Task`.” `[docs/tutorials/python/6-interact-with-server.md L56]`
- Salida no transmitida que imprime el tutorial (formato de texto protobuf, nombres de campo snake_case; en el cable JSON es camelCase). `[docs/tutorials/python/6-interact-with-server.md L111-L141]`

```
// Non-streaming response
task {
  id: "xxxxxxxx"
  context_id: "yyyyyyyy"
  status {
    state: TASK_STATE_COMPLETED
  }
  artifacts {
    artifact_id: "zzzzzzzz"
    name: "result"
    parts {
      text: "Hello, World!"
    }
  }
  history {
    message_id: "vvvvvvvv"
    context_id: "yyyyyyyy"
    task_id: "xxxxxxxx"
    role: ROLE_USER
    parts {
      text: "Say hello."
    }
  }
  history {
    message_id: "wwwwwwww"
    role: ROLE_AGENT
    parts {
      text: "Processing request..."
    }
  }
}
```

- El resumen propio del tutorial de la salida en streaming enumera cuatro trozos: “the initial `task`, a `status_update` for WORKING, an `artifact_update` with the result, and a final `status_update` for COMPLETED.” `[docs/tutorials/python/6-interact-with-server.md L74]`
- Ejecución en streaming, literal (es la mejor imagen concreta de un flujo v1.0: Task inicial en SUBMITTED, luego WORKING con un mensaje de estado...). `[docs/tutorials/python/6-interact-with-server.md L143-L197]`

```
// Streaming response
task {
  id: "xxxxxxxx-s"
  context_id: "yyyyyyyy-s"
  status {
    state: TASK_STATE_SUBMITTED
  }
  history {
    message_id: "vvvvvvvv"
    context_id: "yyyyyyyy-s"
    task_id: "xxxxxxxx-s"
    role: ROLE_USER
    parts {
      text: "Say hello."
    }
  }
}

Response chunk:
status_update {
  task_id: "xxxxxxxx-s"
  context_id: "yyyyyyyy-s"
  status {
    state: TASK_STATE_WORKING
    message {
      message_id: "zzzzzzzz-s"
      role: ROLE_AGENT
      parts {
        text: "Processing request..."
      }
    }
  }
}

Response chunk:
artifact_update {
  task_id: "xxxxxxxx-s"
  context_id: "yyyyyyyy-s"
  artifact {
    artifact_id: "wwwwwwww-s"
    name: "result"
    parts {
      text: "Hello, World!"
    }
  }
}

Response chunk:
status_update {
  task_id: "xxxxxxxx-s"
  context_id: "yyyyyyyy-s"
  status {
    state: TASK_STATE_COMPLETED
  }
}
```

- Multiturno en el ejemplo de LangGraph: el agente “will enqueue a `TaskStatusUpdateEvent` where `status.state` is `TaskState.input_required` and `status.message` contains the agent's question” y “The stream closes after this event.” El cliente entonces “sends a second message, including the `taskId` and `contextId` from the first turn's `Task` response, to provide the missing information ("in GBP"). This continues the same task.” `[docs/tutorials/python/7-streaming-and-multiturn.md L82-L86]`
- FLAG (conflict): el tutorial 7 usa `TaskState.completed`, `TaskState.input_required`, `lastChunk` y `A2AStarletteApplication`, mientras los tutoriales 4 a 6 usan `TASK_STATE_*`, `Role.ROLE_USER` y `create_jsonrpc_routes`. Los dos conjuntos de nombres no pueden ser vigentes a la vez, y el tutorial 7 parece la API más antigua; no los mezcles en el manual. `[docs/tutorials/python/7-streaming-and-multiturn.md L75-L82; docs/tutorials/python/7-streaming-and-multiturn.md L92; docs/tutorials/python/6-interact-with-server.md L55; docs/tutorials/python/5-start-server.md L5]`
- Cableado del servidor del tutorial: “`create_agent_card_routes(public_agent_card)` returns Starlette routes that expose the Agent Card at the `/.well-known/agent-card.json` endpoint for public discovery.” `[docs/tutorials/python/5-start-server.md L29]`

## 4. Streaming y operaciones asíncronas

### 4.1 Los tres mecanismos de entrega (encuadre de la documentación)

- Por qué existe la página: “The Agent2Agent (A2A) protocol is explicitly designed to handle tasks that might not complete immediately. Many AI-driven operations are often long-running, involve multiple steps, produce incremental results, or require human intervention.” `[docs/topics/streaming-and-async.md L3]`
- Encuadre en Core Concepts: “The A2A Protocol supports various interaction patterns to accommodate different needs for responsiveness and persistence.” `[docs/topics/key-concepts.md L36-L37]`
- Petición/Respuesta (sondeo): “Clients send a request and the server responds. For long-running tasks, the client periodically polls the server for updates.” `[docs/topics/key-concepts.md L41-L43]`
- Streaming con Server-Sent Events (SSE): “Clients initiate a stream to receive real-time, incremental results or status updates from the server over an open HTTP connection.” `[docs/topics/key-concepts.md L44-L46]`
- Notificaciones push: “For very long-running tasks or disconnected scenarios, the server can actively send asynchronous notifications to a client-provided webhook when significant task updates occur.” `[docs/topics/key-concepts.md L47-L49]`
- Resumen del post de lanzamiento: “Depending on workload and operational needs, clients can use polling, streaming, or webhooks to consume task updates and responses.” `[docs/announcing-1.0.md L26]`

### 4.2 Streaming con SSE: qué especifica la documentación

- Cuándo aplica: “For tasks that produce incremental results (like generating a long document or streaming media) or provide ongoing status updates, A2A supports real-time communication using Server-Sent Events (SSE). This approach is ideal when the client is able to maintain an active HTTP connection with the A2A Server.” `[docs/topics/streaming-and-async.md L7]`
- Indicador de capacidad: “The A2A Server must indicate its support for streaming by setting `capabilities.streaming: true` in its Agent Card.” `[docs/topics/streaming-and-async.md L11]`
- Abrir un flujo: “The client uses the `SendStreamingMessage` RPC method to send an initial message (for example, a prompt or command) and simultaneously subscribe to updates for that task.” `[docs/topics/streaming-and-async.md L13]`
- Conexión: “If the subscription is successful, the server responds with an HTTP 200 OK status and a `Content-Type: text/event-stream`. This HTTP connection remains open for the server to push events to the client.” `[docs/topics/streaming-and-async.md L15]`
- Sobre del evento: “Each event's `data` field contains a JSON-RPC 2.0 Response object, typically a `SendStreamingMessageResponse`.” `[docs/topics/streaming-and-async.md L17]`
- Tipo de evento `Task`: “Represents the current state of the work.” `[docs/topics/streaming-and-async.md L19]`
- Tipo de evento `TaskStatusUpdateEvent`: “Communicates changes in the task's lifecycle state (for example, from `working` to `input-required` or `completed`). It also provides intermediate messages from the agent.” `[docs/topics/streaming-and-async.md L20]`
- Tipo de evento `TaskArtifactUpdateEvent`: “Delivers new or updated Artifacts generated by the task. This is used to stream large files or data structures in chunks, with fields like `append` and `lastChunk` to help reassemble.” `[docs/topics/streaming-and-async.md L21]`
- Terminación: “When a task reaches a terminal or interrupted state (e.g., `COMPLETED`, `FAILED`, `CANCELED`, `REJECTED`, or `INPUT_REQUIRED`), the server closes the stream and sends no further updates.” `[docs/topics/streaming-and-async.md L23]`
- Reconexión: “If a client's SSE connection breaks prematurely while a task is still active, the client is able to attempt to reconnect to the stream using the `SubscribeToTask` RPC method.” `[docs/topics/streaming-and-async.md L25]`
- Lista "When to Use Streaming", en orden: “Real-time progress monitoring of long-running tasks.” “Receiving large results (artifacts) incrementally.” “Interactive, conversational exchanges where immediate feedback or partial responses are beneficial.” “Applications requiring low-latency updates from the agent.” `[docs/topics/streaming-and-async.md L29-L34]`
- Aclaraciones de v1.0 registradas en What's New: “Multiple concurrent streams allowed; all receive same ordered events” y “`final` boolean field removed from TaskStatusUpdateEvent. Leverage protocol binding specific stream closure mechanism instead.” `[docs/whats-new-v1.md L72-L73]`
- Aclaración de v1.0 para reconexiones: operación renombrada `tasks/resubscribe` to `SubscribeToTask`, con “Multiple concurrent subscriptions supported per task”. `[docs/whats-new-v1.md L132-L144]`
- CROSS-CHECK, primer evento al suscribirse: “The operation MUST return a `Task` object as the first event in the stream, representing the current state of the task at the time of subscription.” `[docs/specification.md L311]`
- CROSS-CHECK, suscribirse a una tarea terminada falla: “Returns `UnsupportedOperationError` if the task is already in a terminal state (completed, failed, canceled, rejected).” `[specification/a2a.proto L74-L75]`
- CROSS-CHECK, validación de capacidad: “If `AgentCard.capabilities.streaming` is `false` or not present, attempts to use `SendStreamingMessage` or `SubscribeToTask` operations **MUST** return [`UnsupportedOperationError`](#332-error-handling).” `[docs/specification.md L574]`
- NOTA (cierre de flujo en estados interrumpidos): la página de la documentación dice que el flujo se cierra en estados interrumpidos (L23) y el tutorial de Python “The stream closes after this event.” tras `input_required`), y el texto de streaming HTTP+JSON de la especificación lo confirma (“until the task reaches a terminal or interrupted state, at which point the stream closes”), pero el texto de operación de la especificación para `SendStreamingMessage` enumera solo los estados terminales como cierre del flujo. Describe el cierre por estado interrumpido como comportamiento documentado y evita afirmarlo... `[docs/topics/streaming-and-async.md L23; docs/tutorials/python/7-streaming-and-multiturn.md L82; docs/specification.md L2973; docs/specification.md L210]`

### 4.3 Notificaciones push: qué especifica la documentación

- Cuándo aplica: “For very long-running tasks (for example, lasting minutes, hours, or even days) or when clients are unable to or prefer not to maintain persistent connections (like mobile clients or serverless functions), A2A supports asynchronous updates using push notifications. This allows the A2A Server to actively notify a client-provided webhook when a significant task update occurs.” `[docs/topics/streaming-and-async.md L45]`
- Indicador de capacidad: “The A2A Server must indicate its support for this feature by setting `capabilities.pushNotifications: true` in its Agent Card.” `[docs/topics/streaming-and-async.md L49]`
- Dónde aporta el cliente la configuración, opción 1: “Within the initial `SendMessage` or `SendStreamingMessage` request, or” `[docs/topics/streaming-and-async.md L51]`
- Dónde aporta el cliente la configuración, opción 2: “Separately, using the `CreateTaskPushNotificationConfig` RPC method for an existing task.” `[docs/topics/streaming-and-async.md L52]`
- Qué contiene la configuración: “The `PushNotificationConfig` includes a `url` (the HTTPS webhook URL), an optional `token` (for client-side validation), and optional `authentication` details (for the A2A Server to authenticate to the webhook).” `[docs/topics/streaming-and-async.md L53]`
- Cuándo notifica el servidor: “The A2A Server decides when to send a push notification, typically when a task reaches a significant state change (for example, terminal state, `input-required`, or `auth-required`).” `[docs/topics/streaming-and-async.md L54]`
- Carga útil: “matching the format used in streaming operations. The payload contains one of: `task`, `message`, `statusUpdate`, or `artifactUpdate`.” `[docs/topics/streaming-and-async.md L55]`
- Qué hace el cliente después: “Upon receiving a push notification (and successfully verifying its authenticity), the client typically uses the `GetTask` RPC method with the `taskId` from the notification to retrieve the complete, updated `Task` object, including any new artifacts.” `[docs/topics/streaming-and-async.md L56]`
- Lista "When to Use Push Notifications", en orden: “Very long-running tasks that can take minutes, hours, or days to complete.” “Clients that cannot or prefer not to maintain persistent connections, such as mobile applications or serverless functions.” “Scenarios where clients only need to be notified of significant state changes rather than continuous updates.” `[docs/topics/streaming-and-async.md L62-L64]`
- El receptor del cliente: “The `url` specified in `PushNotificationConfig.url` points to a client-side Push Notification Service. This service is responsible for receiving the HTTP POST notification from the A2A Server. Its responsibilities include authenticating the incoming notification, validating its relevance, and relaying the notification or its content to the appropriate client application logic or system.” `[docs/topics/streaming-and-async.md L75]`
- Cambios de v1.0 que tocan push: operaciones renombradas a `CreateTaskPushNotificationConfig`, `GetTaskPushNotificationConfig`, `ListTaskPushNotificationConfigs`, `DeleteTaskPushNotificationConfig`; “Push notification payloads now use StreamResponse format”; y “model changed for all methods, with TaskPushNotificationConfig flattened”. `[docs/whats-new-v1.md L157-L160]`
- CROSS-CHECK, garantías de entrega y deberes del cliente: “Agents MUST attempt delivery at least once for each configured webhook”, “Clients MUST respond with HTTP 2xx status codes to acknowledge successful receipt”, “Clients SHOULD process notifications idempotently, as duplicate deliveries may occur”. `[docs/specification.md L877-L884]`
- FLAG (stale): la documentación llama al objeto `PushNotificationConfig`; en v1.0 el proto tiene un único `TaskPushNotificationConfig` aplanado (campos `tenant`, `id`, `task_id`, `url`, `token`, `authentication`), y `SendMessageConfiguration` lo lleva como `task_push_notification_config`. No hay mensaje `PushNotificationConfig` en `a2a.proto` en esta etiqueta. `[docs/topics/streaming-and-async.md L50-L53; specification/a2a.proto L142-L161; specification/a2a.proto L468-L484; CHANGELOG.md L17]`

### 4.4 Seguridad de las notificaciones push (guía de la documentación)

- Por qué importa: “Security is paramount for push notifications due to their asynchronous and server-initiated outbound nature.” `[docs/topics/streaming-and-async.md L79]`
- El servidor no debe ser un relé SSRF: “Servers SHOULD NOT blindly trust and send POST requests to any URL provided by a client. Malicious clients could provide URLs pointing to internal services or unrelated third-party systems, leading to Server-Side Request Forgery (SSRF) attacks or acting as Distributed Denial of Service (DDoS) amplifiers.” `[docs/topics/streaming-and-async.md L83]`
- Mitigaciones: “Allowlisting of trusted domains, ownership verification (for example, challenge-response mechanisms), and network controls (e.g., egress firewalls).” `[docs/topics/streaming-and-async.md L84]`
- El servidor se autentica ante el webhook: “The A2A Server MUST authenticate itself to the client's webhook URL according to the scheme specified in `PushNotificationConfig.authentication`. Common schemes include Bearer Tokens (OAuth 2.0), API keys, HMAC signatures, or mutual TLS (mTLS).” `[docs/topics/streaming-and-async.md L85]`
- El webhook autentica al servidor: “The webhook endpoint MUST rigorously verify the authenticity of incoming notification requests to ensure they originate from the legitimate A2A Server and not an imposter.” `[docs/topics/streaming-and-async.md L89]`
- Métodos de verificación: “Verify signatures/tokens (for example, JWT signatures against the A2A Server's trusted public keys, HMAC signatures, or API key validation). Also, validate the `PushNotificationConfig.token` if provided.” `[docs/topics/streaming-and-async.md L90]`
- Protección contra repetición, marcas de tiempo: “Notifications SHOULD include a timestamp. The webhook SHOULD reject notifications that are too old.” `[docs/topics/streaming-and-async.md L92]`
- Protección contra repetición, IDs únicos: “For critical notifications, consider using unique, single-use identifiers (for example, JWT's `jti` claim or event IDs) to prevent processing duplicate notifications.” `[docs/topics/streaming-and-async.md L93]`
- Gestión de claves: “Implement secure key management practices, including regular key rotation, especially for cryptographic keys. Protocols like JWKS (JSON Web Key Set) facilitate key rotation for asymmetric keys.” `[docs/topics/streaming-and-async.md L94]`
- Flujo resuelto "Example Asymmetric Key Flow (JWT + JWKS)", paso 1: “Client creates a `PushNotificationConfig` specifying `authentication.scheme: "Bearer"` and possibly an expected `issuer` or `audience` for the JWT.” `[docs/topics/streaming-and-async.md L98]`
- Flujo resuelto, paso 2 (lado servidor): “Generates a JWT, signing it with its private key. The JWT includes claims like `iss` (issuer), `aud` (audience), `iat` (issued at), `exp` (expires), `jti` (JWT ID), and `taskId`.” y después “The JWT header indicates the signing algorithm and key ID (`kid`).” y después “The A2A Server makes its public keys available through a JWKS endpoint.” `[docs/topics/streaming-and-async.md L100-L102]`
- Flujo resuelto, paso 3 (lado webhook): “Extracts the JWT from the Authorization header.” y después “Inspects the `kid` (key ID) in the JWT header.” y después “Fetches the corresponding public key from the A2A Server's JWKS endpoint (caching keys is recommended).” y después “Verifies the JWT signature using the public key.” y después “Validates claims (`iss`, `aud`, `iat`, `exp`, `jti`).” y después “Checks the `PushNotificationConfig.token` if provided.” `[docs/topics/streaming-and-async.md L104-L109]`
- Declaración de cierre: “This comprehensive, layered approach to security for push notifications helps ensure that messages are authentic, integral, and timely, protecting both the sending A2A Server and the receiving client webhook infrastructure.” `[docs/topics/streaming-and-async.md L111]`
- CROSS-CHECK, reglas SSRF concretas de la especificación: “Reject private IP ranges (127.0.0.0/8, 10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16)”, “Reject localhost and link-local addresses”, “Implement URL allowlists where appropriate”. `[docs/specification.md L3113-L3116]`

### 4.5 Sondeo: qué dice la documentación (y qué no)

- Brecha: `streaming-and-async.md` solo tiene secciones para SSE y push; no hay sección "When to Use Polling". El sondeo aparece en `key-concepts.md` (línea 41 a 43 citada arriba) y como paso de seguimiento tras una notificación push (el cliente llama `GetTask`). `[docs/topics/streaming-and-async.md L5-L111; docs/topics/key-concepts.md L41-L43; docs/topics/streaming-and-async.md L56]`
- Operación de sondeo en términos de v1.0: `GetTask` (“Returns task with status, artifacts, and optionally history”), y v1.0 añade una operación de listado: “New operation **ListTasks** with filtering capabilities”, con “Cursor-based pagination for scalable task listing”. `[docs/whats-new-v1.md L80; docs/whats-new-v1.md L99; docs/whats-new-v1.md L42]`
- `SendMessage` bloqueante frente a no bloqueante (la única ilustración a nivel de código de la documentación de "poll later"), literal. `[docs/whats-new-v1.md L835-L839]`

```typescript
// Wait for task completion (Default)
const result = await sendMessage(message, { returnImmediately: false });

// Return immediately, poll later
const task = await sendMessage(message, { returnImmediately: true });
```

- CROSS-CHECK, la semántica del proto detrás de ese fragmento: “If `true`, the operation returns immediately after creating the task, even if processing is still in progress.” y “If `false` (default), the operation MUST wait until the task reaches a terminal (`COMPLETED`, `FAILED`, `CANCELED`, `REJECTED`) or interrupted (`INPUT_REQUIRED`, `AUTH_REQUIRED`) state before returning.” El campo en el cable es `return_immediately`, en JSON `returnImmediately`. `[specification/a2a.proto L155-L160]`
- CROSS-CHECK, dónde no tiene efecto: `return_immediately` no tiene efecto: “when the operation returns a direct [`Message`](#414-message) response instead of a task.” y “for streaming operations, which always return updates in real-time.” y “on configured push notification configurations, which operates independently of execution mode.” `[docs/specification.md L450-L454]`
- CROSS-CHECK, la guía propia de la especificación de "Best for" por mecanismo (no está en las páginas de la documentación): el sondeo es “Best for: Simple integrations, infrequent updates, clients behind restrictive firewalls”; el streaming es “Best for: Interactive applications, real-time dashboards, live progress monitoring”; push es “Best for: Server-to-server integrations, long-running tasks, event-driven architectures”. `[docs/specification.md L657; docs/specification.md L665; docs/specification.md L673]`
- Brecha a marcar en el manual: `whats-new-v1.md` menciona `returnImmediately` solo como "New Capability" (y como tarea pendiente en su lista de prioridades) y nunca lo describe como renombrado o inversión de un campo anterior... `[docs/whats-new-v1.md L832-L840; docs/whats-new-v1.md L967]`

### 4.6 Elegir un mecanismo (tabla de decisión ensamblada de la documentación)

| Situación | Mecanismo y operación | Base en la documentación | Cita |
| :-- | :-- | :-- | :-- |
| El cliente puede mantener una conexión HTTP; quiere progreso en vivo, artefactos incrementales o turnos interactivos; la latencia importa | Streaming: `SendStreamingMessage`, el servidor necesita `capabilities.streaming: true` | Lista "When to Use Streaming" y regla de capacidad | `[docs/topics/streaming-and-async.md L11-L13; docs/topics/streaming-and-async.md L29-L34]` |
| El flujo se corta mientras la tarea sigue activa | Reconecta con `SubscribeToTask` | Regla de resusbscripción | `[docs/topics/streaming-and-async.md L25]` |
| La tarea puede durar minutos, horas o días, o el cliente es móvil o sin servidor | Notificaciones push: registra una configuración de webhook, el servidor necesita `capabilities.pushNotifications: true`, y luego `GetTask` al recibir la notificación | Lista "When to Use Push Notifications" | `[docs/topics/streaming-and-async.md L45; docs/topics/streaming-and-async.md L49; docs/topics/streaming-and-async.md L56; docs/topics/streaming-and-async.md L62-L64]` |
| El cliente quiere solo cambios de estado significativos, no un flujo continuo | Notificaciones push | Tercera viñeta de push | `[docs/topics/streaming-and-async.md L64]` |
| Cliente simple, sin streaming, sin webhook accesible | Sondeo con `GetTask`, opcionalmente `SendMessage` con `returnImmediately: true` | Sondeo descrito en Core Concepts; fragmento en What's New | `[docs/topics/key-concepts.md L41-L43; docs/whats-new-v1.md L835-L839]` |
| Quiere el resultado final de una sola llamada | `SendMessage` con el comportamiento bloqueante por omisión (`returnImmediately: false`) | Comentario del fragmento "Wait for task completion (Default)" | `[docs/whats-new-v1.md L835-L836]` |

### 4.7 Flujos de ejemplo en la documentación

- El diagrama de What is A2A? muestra el orden canónico de streaming: Task (Submitted), luego TaskStatusUpdateEvent (Working), luego uno o más TaskArtifactUpdateEvent... `[docs/topics/what-is-a2a.md L206-L212]`
- El quickstart de Python imprime un flujo real de cuatro trozos (citado en la sección 3.7). `[docs/tutorials/python/6-interact-with-server.md L74; docs/tutorials/python/6-interact-with-server.md L143-L197]`
- CROSS-CHECK, la muestra SSE de la especificación usa los nombres de miembro de v1.0 `artifactUpdate` y `statusUpdate` dentro de líneas `data:`; `data: {"artifactUpdate": {"taskId": "task-uuid", "artifact": {"parts": [{"text": "# Climate Change Report\n\n"}]}}}` y `data: {"statusUpdate": {"taskId": "task-uuid", "status": {"state": "TASK_STATE_COMPLETED"}}}`. `[docs/specification.md L1376-L1380]`

### 4.8 FLAGs específicos de streaming y asíncrono

- FLAG (stale): `SendStreamingMessageResponse` es un nombre anterior a 1.0; la misma página usa después el nombre de v1.0 `StreamResponse`, y la tabla de nombres heredados de la especificación mapea el antiguo nombre relacionado `SendStreamingMessageSuccessResponse` a él. Usa `StreamResponse`. `[docs/topics/streaming-and-async.md L17; docs/topics/streaming-and-async.md L55; docs/specification.md L3363; specification/a2a.proto L789-L802]`
- FLAG (stale): las palabras de ciclo de vida en L20 (`working`, `input-required`, `completed`) y L23 (`COMPLETED`, `FAILED`, `CANCELED`, `REJECTED`, `INPUT_REQUIRED`) son taquigrafía; las cadenas en el cable son `TASK_STATE_*`. `[docs/topics/streaming-and-async.md L20; docs/topics/streaming-and-async.md L23; specification/a2a.proto L187-L208]`
- FLAG (conflict): What's New nombra los miembros del wrapper de flujo `taskStatusUpdate` y `taskArtifactUpdate`, pero los nombres de campo del proto son `status_update` y `artifact_update`, que serializan como `statusUpdate` y `artifactUpdate`; la propia página de streaming usa el `statusUpdate` y `artifactUpdate` correcto. Véase la sección 9.6. `[docs/whats-new-v1.md L457-L465; docs/topics/streaming-and-async.md L55; specification/a2a.proto L797-L800]`

## 5. Descubrimiento de agentes

### 5.1 Para qué dice la documentación que sirve el Agent Card

- El problema: “AI agents need to first find each other and understand their capabilities.” `[docs/topics/agent-discovery.md L3]`
- La división entre la tarjeta y encontrar la tarjeta: “The Agent Card defines what an agent offers. Various strategies exist for a client agent to discover these cards.” `[docs/topics/agent-discovery.md L3]`
- Cómo elegir: “The choice of strategy depends on the deployment environment and security requirements.” `[docs/topics/agent-discovery.md L3]`
- Definición: “The Agent Card is a JSON document that serves as a digital "business card" for an A2A Server (the remote agent). It is crucial for agent discovery and interaction.” `[docs/topics/agent-discovery.md L7]`
- Lista de información clave, tal como está escrita: Identity es “Includes `name`, `description`, and `provider` information.” Service Endpoint es “Specifies the `url` for the A2A service.” A2A Capabilities es “Lists supported features such as `streaming` or `pushNotifications`.” Authentication es “Details the required `schemes` (e.g., "Bearer", "OAuth2").” Skills es “Describes the agent's tasks using `AgentSkill` objects, including `id`, `name`, `description`, `inputModes`, `outputModes`, and `examples`.” `[docs/topics/agent-discovery.md L9-L13]`
- Qué hacen los clientes con él: “Client agents use the Agent Card to determine an agent's suitability, structure requests, and ensure secure communication.” `[docs/topics/agent-discovery.md L15]`
- FLAG (stale): “Specifies the `url` for the A2A service” y “Details the required `schemes`” usan nombres de campo anteriores a 1.0. En v1.0 el extremo vive en cada entrada `supportedInterfaces[]` (`url`, `protocolBinding`, `protocolVersion`, opcional `tenant`; “The first entry is preferred.”) y la autenticación se declara con un mapa `securitySchemes` más una lista `securityRequirements` lista. `[docs/topics/agent-discovery.md L10-L12; specification/a2a.proto L334-L355; specification/a2a.proto L369-L370; specification/a2a.proto L380-L383; docs/whats-new-v1.md L376-L420]`
- Trampa de memoria de v0.2: el nombre del archivo well-known cambió en 0.3.0. El changelog registra “Change Well-Known URI for Agent Card hosting from `agent.json` to `agent-card.json`”. `[CHANGELOG.md L102]`

### 5.2 Las tres estrategias de descubrimiento que nombra la documentación

- Introducción: “The following sections detail common strategies used by client agents to discover remote Agent Cards:” `[docs/topics/agent-discovery.md L19]`

#### Estrategia 1: URI well-known

- Cuándo usarla: “This approach is recommended for public agents or agents intended for broad discovery within a specific domain.” `[docs/topics/agent-discovery.md L23]`
- Mecanismo: “A2A Servers make their Agent Card discoverable by hosting it at a standardized, `well-known` URI on their domain.” y “The standard path is `https://{agent-server-domain}/.well-known/agent-card.json`, following the principles of” RFC 8615. `[docs/topics/agent-discovery.md L25]`
- Paso 1 del proceso: “A client agent knows or programmatically discovers the domain of a potential A2A Server (e.g., `smart-thermostat.example.com`).” `[docs/topics/agent-discovery.md L28]`
- Paso 2 del proceso: “The client performs an HTTP GET request to `https://smart-thermostat.example.com/.well-known/agent-card.json`.” `[docs/topics/agent-discovery.md L29]`
- Paso 3 del proceso: “If the Agent Card exists and is accessible, the server returns it as a JSON response.” `[docs/topics/agent-discovery.md L30]`
- Ventajas enumeradas: “Ease of implementation”, “Adheres to standards”, “Facilitates automated discovery”. `[docs/topics/agent-discovery.md L33-L35]`
- Consideraciones enumeradas: “Best suited for open or domain-controlled discovery scenarios.” y “Authentication is necessary at the endpoint serving the Agent Card if it contains sensitive details.” `[docs/topics/agent-discovery.md L38-L39]`

#### Estrategia 2: registros curados (descubrimiento basado en catálogo)

- Nombre tal como está escrito: “Curated Registries (Catalog-Based Discovery)”. `[docs/topics/agent-discovery.md L41]`
- Cuándo usarla: “This approach is employed in enterprise environments or public marketplaces, where Agent Cards are often managed by a central registry. The curated registry acts as a central repository, allowing clients to query and discover agents based on criteria like "skills" or "tags".” `[docs/topics/agent-discovery.md L43]`
- Mecanismo: “An intermediary service (the registry) maintains a collection of Agent Cards. Clients query this registry to find agents based on various criteria (e.g., skills offered, tags, provider name, capabilities).” `[docs/topics/agent-discovery.md L45]`
- Proceso: “A2A Servers publish their Agent Cards to the registry.” y después “Client agents query the registry's API, and search by criteria such as "specific skills".” y después “The registry returns matching Agent Cards or references.” `[docs/topics/agent-discovery.md L48-L50]`
- Ventajas enumeradas: “Centralized management and governance.” “Capability-based discovery (e.g., by skill).” “Support for access controls and trust frameworks.” “Applicable in both private and public marketplaces.” `[docs/topics/agent-discovery.md L53-L56]`
- Consideraciones enumeradas: “Requires deployment and maintenance of a registry service.” y la brecha clave, “The current A2A specification does not prescribe a standard API for curated registries.” `[docs/topics/agent-discovery.md L58-L59]`

#### Estrategia 3: configuración directa / descubrimiento privado

- Nombre tal como está escrito: “Direct Configuration / Private Discovery”. `[docs/topics/agent-discovery.md L61]`
- Cuándo usarla: “This approach is used for tightly coupled systems, private agents, or development purposes, where clients are directly configured with Agent Card information or URLs.” `[docs/topics/agent-discovery.md L63]`
- Mecanismo: “Client applications utilize hardcoded details, configuration files, environment variables, or proprietary APIs for discovery.” `[docs/topics/agent-discovery.md L65]`
- Proceso: “The process is specific to the application's deployment and configuration strategy.” `[docs/topics/agent-discovery.md L66]`
- Ventaja: “This method is straightforward for establishing connections within known, static relationships.” `[docs/topics/agent-discovery.md L67]`
- Consideraciones enumeradas: “Inflexible for dynamic discovery scenarios.” “Changes to Agent Card information necessitate client reconfiguration.” “Proprietary API-based discovery also lacks standardization.” `[docs/topics/agent-discovery.md L69-L71]`

#### Pregunta abierta que deja la documentación

- Trabajo futuro: “The A2A community explores standardizing registry interactions or advanced discovery protocols.” `[docs/topics/agent-discovery.md L112]`
- CROSS-CHECK, la versión de una línea de la especificación de los mismos tres mecanismos: “Well-Known URI”, registros/catálogos (“Querying curated catalogs of agents”) y configuración directa (“Pre-configured Agent Card URLs or content”); y “A2A Servers **MUST** make an Agent Card available.” `[docs/specification.md L1976-L1980; docs/specification.md L1970]`
- Enlace con el tutorial: “When `get_agent_card()` is called, it fetches the `AgentCard` from the server's `/.well-known/agent-card.json` endpoint (based on the provided base URL), which is then used to initialize the client.” `[docs/tutorials/python/6-interact-with-server.md L46]`

### 5.3 Proteger los Agent Cards (tarjetas privadas y sensibles)

- Qué puede filtrarse: “Agent Cards include sensitive information, such as:” y después “URLs for internal or restricted agents.” y después “Descriptions of sensitive skills.” `[docs/topics/agent-discovery.md L75-L78]`
- Introducción: “To mitigate risks, the following protection mechanisms should be considered:” `[docs/topics/agent-discovery.md L82]`
- Las tarjetas extendidas autenticadas son el mecanismo recomendado: la documentación las recomienda “for sensitive information or for serving a more detailed version of the card.” `[docs/topics/agent-discovery.md L84]`
- Extremos seguros: “Implement access controls on the HTTP endpoint serving the Agent Card (e.g., `/.well-known/agent-card.json` or registry API). The methods include:” seguido de “Mutual TLS (mTLS)”, “Network restrictions (e.g., IP ranges)” y “HTTP Authentication (e.g., OAuth 2.0)”. `[docs/topics/agent-discovery.md L85-L88]`
- Divulgación selectiva del registro: “Registries return different Agent Cards based on the client's identity and permissions.” `[docs/topics/agent-discovery.md L90]`
- Regla: “Any Agent Card containing sensitive data must be protected with authentication and authorization mechanisms. The A2A specification strongly recommends the use of out-of-band dynamic credentials rather than embedding static secrets within the Agent Card.” `[docs/topics/agent-discovery.md L92]`

### 5.4 El Agent Card extendido (autenticado)

- Ubicación del flag en v1.0: “`supportsAuthenticatedExtendedCard` moved to `capabilities.extendedAgentCard`”, y la operación se renombró de `agent/getAuthenticatedExtendedCard` to `GetExtendedAgentCard`. `[docs/whats-new-v1.md L125-L126]`
- Cómo lo sirve el servidor de Python: “`extended_agent_card` is passed so the handler can serve it via the `GetExtendedAgentCard` RPC method to authenticated clients.” `[docs/tutorials/python/5-start-server.md L25]`
- La salida del tutorial muestra una tarjeta pública y una tarjeta extendida con una skill extra: “The extended agent card, displayed in a formatted summary (with an additional `super_hello_world` skill).” `[docs/tutorials/python/6-interact-with-server.md L75]`
- El caché de tarjetas extendidas remite a la especificación: “For Extended Agent Cards, clients should also follow the session-scoped caching guidance described in the” especificación. `[docs/topics/agent-discovery.md L106]`
- CROSS-CHECK: “Retrieves a potentially more detailed version of the Agent Card after the client has authenticated. This endpoint is available only if `AgentCard.capabilities.extendedAgentCard` is `true`.” `[docs/specification.md L406]`
- CROSS-CHECK: “Clients retrieving this extended card SHOULD replace their cached public Agent Card with the content received from this endpoint for the duration of their authenticated session or until the card's version changes.” `[docs/specification.md L425]`
- CROSS-CHECK, campo del proto: `extended_agent_card` se documenta como “Indicates if the agent supports providing an extended agent card when authenticated.” `[specification/a2a.proto L418-L419]`

### 5.5 Agent Cards firmados (confianza antes del primer contacto)

- Tema empresarial de v1.0: “Agent Card signature verification using JWS and JSON Canonicalization”. `[docs/whats-new-v1.md L37]`
- Post de lanzamiento: Signed Agent Cards “provide cryptographic verification of agent identity and metadata, establishing trust before interaction across organizational boundaries.” `[docs/announcing-1.0.md L15]`
- Papel de RFC 8785: “Deterministic JSON serialization for signing”, usado para “Agent Card signature verification”, con “Canonical form used before JWS signing (excludes `signatures` field)”. `[docs/whats-new-v1.md L567-L570]`
- Papel de RFC 7515: “Industry-standard signature format for trust verification”, con “Supports detached signatures with public key retrieval via `jku` or trusted keystores”. `[docs/whats-new-v1.md L574-L577]`
- CROSS-CHECK, el mensaje del proto: “AgentCardSignature represents a JWS signature of an AgentCard.” con campos `protected`, `signature`, `header`. `[specification/a2a.proto L454-L466]`

### 5.6 Caché de Agent Cards

- Por qué cachear: “Agent Cards describe an agent's capabilities and typically change infrequently” y “Applying standard HTTP caching practices to Agent Card endpoints reduces unnecessary network requests while ensuring clients eventually receive updated information.” `[docs/topics/agent-discovery.md L96]`
- Guía para el servidor: “Servers hosting Agent Card endpoints should include HTTP caching headers in their responses. The `Cache-Control` header with an appropriate `max-age` directive allows clients and intermediaries to cache the card for a specified duration.” `[docs/topics/agent-discovery.md L100]`
- Guía de ETag: un encabezado `ETag`- Guía para el cliente: “derived from the card's `version` field or a content hash” “enables clients to make conditional requests and avoid re-downloading unchanged cards.” `[docs/topics/agent-discovery.md L100]`
- Guía para el cliente: “Clients fetching Agent Cards should honor standard HTTP caching semantics. When a cached card expires, clients should use conditional requests (for example, `If-None-Match` with the stored `ETag` or `If-Modified-Since`) rather than unconditionally re-fetching the full card. When the server does not provide caching headers, clients may apply a reasonable default cache duration.” `[docs/topics/agent-discovery.md L104]`
- Puntero normativo: “For normative requirements, see” Sección 8.6 de la especificación. `[docs/topics/agent-discovery.md L108]`
- CROSS-CHECK, la redacción de la especificación: “Agent Card HTTP endpoints **SHOULD** include a `Cache-Control` response header with a `max-age` directive appropriate for the agent's expected update frequency” y “Clients **SHOULD** honor HTTP caching semantics as defined in [RFC 9111]”. `[docs/specification.md L2219; docs/specification.md L2225]`

### 5.7 Muchos agentes tras un host: enrutado y el campo `tenant` (docs/topics/multi-tenancy.md)

- Premisa: “A single A2A endpoint can serve multiple agents or tenants.” y “The A2A protocol does not prescribe a specific routing implementation” `[docs/topics/multi-tenancy.md L3-L4]`
- “Three complementary approaches are available:” `[docs/topics/multi-tenancy.md L16]`
- Enfoque 1, enrutado por URL: “Each agent is assigned a distinct URL prefix. The Agent Card for each agent advertises its own `url` in `supportedInterfaces`, so clients automatically send requests to the correct path.” `[docs/topics/multi-tenancy.md L20-L22]`
- Veredicto del enfoque 1: “This is the simplest approach and requires no special client awareness beyond reading the Agent Card.” `[docs/topics/multi-tenancy.md L55-L56]`
- Enfoque 1 ejemplo, tarjeta del agente de facturación (literal). `[docs/topics/multi-tenancy.md L27-L36]`

```json
{
  "name": "Billing Agent",
  "supportedInterfaces": [
    {
      "url": "https://agents.example.com/billing",
      "protocolBinding": "HTTP+JSON",
      "protocolVersion": "1.0"
    }
  ]
}
```

- Enfoque 1 ejemplo, tarjeta del agente de soporte (literal). `[docs/topics/multi-tenancy.md L42-L51]`

```json
{
  "name": "Support Agent",
  "supportedInterfaces": [
    {
      "url": "https://agents.example.com/support",
      "protocolBinding": "HTTP+JSON",
      "protocolVersion": "1.0"
    }
  ]
}
```

- Enfoque 2, enrutado por encabezado de autenticación: “When multiple agents share the same URL, a gateway can use the authentication credentials already present in the request to determine which agent to route to.” `[docs/topics/multi-tenancy.md L60-L61]`
- Ejemplos del enfoque 2: “A bearer token whose claims (such as audience or scope) identify the target agent.” y “An API key that maps to a particular agent in the gateway's configuration.” `[docs/topics/multi-tenancy.md L67-L68]`
- Enfoque 3, enrutado por cuerpo: “Every A2A request message contains an optional `tenant` field. This is an **opaque string** whose value is defined entirely by the server operator; the protocol does not impose any format or semantics on it.” `[docs/topics/multi-tenancy.md L75-L78]`
- Dónde aprende el cliente el valor: “The `tenant` value that a client should use for a particular agent is advertised in the `AgentInterface` entry inside `supportedInterfaces`:” `[docs/topics/multi-tenancy.md L81-L82]`
- Ejemplo de inquilino (literal). `[docs/topics/multi-tenancy.md L85-L95]`

```json
{
  "name": "Billing Agent",
  "supportedInterfaces": [
    {
      "url": "https://agents.example.com/a2a",
      "protocolBinding": "HTTP+JSON",
      "protocolVersion": "1.0",
      "tenant": "billing"
    }
  ]
}
```

- Regla para el cliente: “The client **MUST** always echo the `tenant` value from the selected `AgentInterface` entry back in every request message. If the `AgentInterface` does not set `tenant`, the field **MUST** be omitted from the request.” `[docs/topics/multi-tenancy.md L98-L101]`
- Combinación: “The three approaches are not mutually exclusive.” `[docs/topics/multi-tenancy.md L111]`
- Regla de descubrimiento: “each agent **SHOULD** have its own Agent Card published at an appropriate location” `[docs/topics/multi-tenancy.md L119-L120]`
- Redacción de What's New: “`tenant` field added to all request messages” y “`tenant` field added to `AgentInterface` to specify default tenant” y “Enables to serve multiple agents from a single endpoint”. `[docs/whats-new-v1.md L171-L174]`
- Post de lanzamiento: soporte multi-tenancy “allows a single endpoint to securely host many agents.” `[docs/announcing-1.0.md L14]`
- FLAG (stale): el enfoque 2 dice que los requisitos de autenticación se declaran en “`securitySchemes` and `security` fields”; el campo del proto es `security_requirements`. Véase la sección 6.9. `[docs/topics/multi-tenancy.md L62-L63; specification/a2a.proto L380-L383]`
- FLAG (stale): el diagrama del ciclo de vida de what-is-a2a usa una ruta de descubrimiento sin `.json` y un `url` de nivel superior; véase la sección 3.5. `[docs/topics/what-is-a2a.md L184; docs/topics/what-is-a2a.md L199]`

## 6. Características empresariales

### 6.1 Encuadre

- Postura de diseño: “The Agent2Agent (A2A) protocol is designed with enterprise requirements at its core. Rather than inventing new, proprietary standards for security and operations, A2A aims to integrate seamlessly with existing enterprise infrastructure and widely adopted best practices.” `[docs/topics/enterprise-ready.md L3-L6]`
- Beneficio: “This approach allows organizations to use their existing investments and expertise in security, monitoring, governance, and identity management.” `[docs/topics/enterprise-ready.md L6-L8]`
- La opacidad como propiedad de seguridad: “A key principle of A2A is that agents are typically **opaque** because they don't share internal memory, tools, or direct resource access with each other. This opacity naturally aligns with standard client-server security paradigms, treating remote agents as standard HTTP-based enterprise applications.” `[docs/topics/enterprise-ready.md L10-L13]`

### 6.2 Seguridad del transporte (TLS)

- Por qué: “Ensuring the confidentiality and integrity of data in transit is fundamental for any enterprise application.” `[docs/topics/enterprise-ready.md L17-L18]`
- Mandato HTTPS: “All A2A communication in production environments must occur over `HTTPS`.” `[docs/topics/enterprise-ready.md L20-L21]`
- Versiones y cifrados: “Implementations should use modern TLS versions. TLS 1.2 or higher is recommended. Strong, industry-standard cipher suites should be used to protect data from eavesdropping and tampering.” `[docs/topics/enterprise-ready.md L22-L24]`
- Identidad del servidor: “A2A clients should verify the A2A server's identity by validating its TLS certificate against trusted certificate authorities during the TLS handshake. This prevents man-in-the-middle attacks.” `[docs/topics/enterprise-ready.md L25-L28]`
- FLAG (conflict): la documentación recomienda “TLS 1.2 or higher”, mientras la especificación dice “Implementations **SHOULD** use modern TLS configurations (TLS 1.3+ recommended) with strong cipher suites.” y What's New enumera “TLS (RFC 8446 recommended)”. Expón la discrepancia o elige la redacción de la especificación. `[docs/topics/enterprise-ready.md L22-L24; docs/specification.md L1879; docs/whats-new-v1.md L599]`
- Añadido de v1.0 para TLS mutuo: “Enhanced security scheme declarations with mutual TLS support”. `[docs/whats-new-v1.md L39]`

### 6.3 Autenticación

- Principio: “A2A delegates authentication to standard web mechanisms. It primarily relies on HTTP headers and established standards like OAuth2 and OpenID Connect. Authentication requirements are advertised by the A2A server in its Agent Card.” `[docs/topics/enterprise-ready.md L32-L34]`
- Sin identidad en el payload: “A2A protocol payloads, such as `JSON-RPC` messages, don't carry user or client identity information directly. Identity is established at the transport/HTTP layer.” `[docs/topics/enterprise-ready.md L36-L38]`
- Declaración en la tarjeta: “The A2A server's Agent Card describes the authentication schemes it supports in its `security` field and aligns with those defined in the OpenAPI Specification for authentication.” `[docs/topics/enterprise-ready.md L39-L41]`
- La obtención de credenciales queda fuera de banda: “The A2A Client obtains the necessary credentials, such as OAuth 2.0 tokens or API keys, through processes external to the A2A protocol itself. Examples include OAuth flows or secure key distribution.” `[docs/topics/enterprise-ready.md L42-L43]`
- Transmisión de credenciales: “Credentials **must** be transmitted in standard HTTP headers as per the requirements of the chosen authentication scheme. Examples include `Authorization: Bearer <TOKEN>` or `API-Key: <KEY_VALUE>`.” `[docs/topics/enterprise-ready.md L44-L46]`
- Validación del servidor: “The A2A server **must** authenticate every incoming request using the credentials provided in the HTTP headers.” `[docs/topics/enterprise-ready.md L47-L48]`
- Respuesta de fallo, 401: “If the credentials are missing or invalid. This response **should** include a `WWW-Authenticate` header to inform the client about the supported authentication methods.” `[docs/topics/enterprise-ready.md L51-L53]`
- Respuesta de fallo, 403: “If the credentials are valid, but the authenticated client does not have permission to perform the requested action.” `[docs/topics/enterprise-ready.md L54-L55]`
- Credenciales (secundarias) dentro de la tarea: “If an agent needs additional credentials to access a different system or service during a task (for example, to use a specific tool on the user's behalf), the A2A server indicates to the client that more information is needed. The client is then responsible for obtaining these secondary credentials through a process outside of the A2A protocol itself (for example, an OAuth flow) and providing them back to the A2A server to continue the task.” `[docs/topics/enterprise-ready.md L56-L62]`
- CROSS-CHECK, cómo se mapea la autenticación dentro de la tarea a la máquina de estados: “A2A provides the capability for agents to delegate the fulfillment of this authorization to the client via the `TASK_STATE_AUTH_REQUIRED` Task state.” `[docs/specification.md L1919]`
- CROSS-CHECK, el proto define los tipos de esquema soportados como un `oneof`: API key, HTTP auth, OAuth 2.0, OpenID Connect, TLS mutuo; y `SecurityRequirement` is “A map of security schemes to the required scopes.” `[specification/a2a.proto L494-L516]`
- Cambios de OAuth en v1.0: “Added Device Code flow (RFC 8628), removed deprecated implicit/password flows” y “Added `pkce_required` field to Authorization Code flow for enhanced security”. `[docs/whats-new-v1.md L40-L41]`

### 6.4 Autorización

- Responsabilidad: “Once a client is authenticated, the A2A server is responsible for authorizing the request. Authorization logic is specific to the agent's implementation, the data it handles, and applicable enterprise policies.” `[docs/topics/enterprise-ready.md L66-L68]`
- Control granular: “Authorization **should** be applied based on the authenticated identity, which could represent an end user, a client application, or both.” `[docs/topics/enterprise-ready.md L70-L72]`
- Basado en skill: “Access can be controlled on a per-skill basis, as advertised in the Agent Card. For example, specific OAuth scopes **should** grant an authenticated client access to invoke certain skills but not others.” `[docs/topics/enterprise-ready.md L73-L76]`
- Nivel de datos y acción: “Agents that interact with backend systems, databases, or tools **must** enforce appropriate authorization before performing sensitive actions or accessing sensitive data through those underlying resources. The agent acts as a gatekeeper.” `[docs/topics/enterprise-ready.md L77-L80]`
- Mínimo privilegio: “Agents **must** grant only the necessary permissions required for a client or user to perform their intended operations through the A2A interface.” `[docs/topics/enterprise-ready.md L81-L83]`
- Regla de alcance de v1.0 registrada en What's New: “servers MUST only return tasks visible to caller” y “Task visibility scoped to authenticated caller”. `[docs/whats-new-v1.md L89; docs/whats-new-v1.md L100]`
- CROSS-CHECK, la seguridad por skill existe en el modelo de datos: `AgentSkill.security_requirements` is “Security schemes necessary for this skill.” `[specification/a2a.proto L450-L451]`
- CROSS-CHECK, regla de alcance en la especificación: “Servers **MUST** implement authorization checks on every [A2A Protocol Operations](#3-a2a-protocol-operations) request”. `[docs/specification.md L3079]`

### 6.5 Privacidad y confidencialidad de los datos

- Por qué: “Protecting sensitive data exchanged between agents is paramount, requiring strict adherence to privacy regulations and best practices.” `[docs/topics/enterprise-ready.md L87-L88]`
- Conocimiento: “Implementers must be acutely aware of the sensitivity of data exchanged in Message and Artifact parts of A2A interactions.” `[docs/topics/enterprise-ready.md L90-L92]`
- Cumplimiento: “Ensure compliance with relevant data privacy regulations such as GDPR, CCPA, and HIPAA, based on the domain and data involved.” `[docs/topics/enterprise-ready.md L93-L94]`
- Minimización: “Avoid including or requesting unnecessarily sensitive information in A2A exchanges.” `[docs/topics/enterprise-ready.md L95-L96]`
- Manejo: “Protect data both in transit, using TLS as mandated, and at rest if persisted by agents, according to enterprise data security policies and regulatory requirements.” `[docs/topics/enterprise-ready.md L97-L99]`

### 6.6 Trazado, observabilidad y monitorización

- Por qué ayuda HTTP: “A2A's reliance on HTTP allows for straightforward integration with standard enterprise tracing, logging, and monitoring tools, providing critical visibility into inter-agent workflows.” `[docs/topics/enterprise-ready.md L103-L105]`
- Trazado distribuido: “A2A Clients and Servers **should** participate in distributed tracing systems. For example, use OpenTelemetry to propagate trace context, including trace IDs and span IDs, through standard HTTP headers, such as W3C Trace Context headers. This enables end-to-end visibility for debugging and performance analysis.” `[docs/topics/enterprise-ready.md L107-L111]`
- Registro: “Log details on both client and server, including taskId, sessionId, correlation IDs, and trace context for troubleshooting and auditing.” `[docs/topics/enterprise-ready.md L112-L114]`
- Métricas: “A2A servers should expose key operational metrics, such as request rates, error rates, task processing latency, and resource utilization, to enable performance monitoring, alerting, and capacity planning.” `[docs/topics/enterprise-ready.md L115-L118]`
- Auditoría: “Audit significant events, such as task creation, critical state changes, and agent actions, especially when involving sensitive data or high-impact operations.” `[docs/topics/enterprise-ready.md L119-L121]`
- El trazado es por referencia a otros estándares: la documentación nombra OpenTelemetry y W3C Trace Context solo como ejemplos, y la tabla de la especificación de... `A2A-Extensions` y `A2A-Version`. `[docs/topics/enterprise-ready.md L107-L111; docs/specification.md L483-L486]`
- Se espera que los bindings personalizados lleven también contexto de trazado: “Service parameters are key-value pairs used to carry horizontally applicable context such as tracing identifiers or authentication hints.” `[docs/topics/custom-protocol-bindings.md L70-L72]`
- FLAG (stale): `sessionId` no es un campo de v1.0 (ni del proto en esta etiqueta); el identificador de agrupación es `contextId`. `[docs/topics/enterprise-ready.md L113; specification/a2a.proto L167-L184]`

### 6.7 Gestión de API y gobernanza

- Recomendación: “For A2A servers exposed externally, across organizational boundaries, or even within large enterprises, integration with API Management solutions is highly recommended, as this provides:” `[docs/topics/enterprise-ready.md L125-L127]`
- Aplicación centralizada de políticas: “Consistent application of security policies such as authentication and authorization, rate limiting, and quotas.” `[docs/topics/enterprise-ready.md L129-L130]`
- Gestión del tráfico: “Load balancing, routing, and mediation.” `[docs/topics/enterprise-ready.md L131]`
- Analítica: “Insights into agent usage, performance, and trends.” `[docs/topics/enterprise-ready.md L132-L133]`
- Portales de desarrolladores: “Facilitate discovery of A2A-enabled agents, provide documentation such as Agent Cards, and streamline onboarding for client developers.” `[docs/topics/enterprise-ready.md L134-L135]`
- Cierre: “By adhering to these enterprise-grade practices, A2A implementations can be deployed securely, reliably, and manageably within complex organizational environments. This fosters trust and enables scalable inter-agent collaboration.” `[docs/topics/enterprise-ready.md L137-L139]`

### 6.8 Seguridad de las notificaciones push y lo que v1.0 añadió para empresas

- El modelo de amenazas de las notificaciones push y el flujo JWT más JWKS se citan en la sección 4.4. `[docs/topics/streaming-and-async.md L77-L111]`
- Lista de temas empresariales de v1.0: “Agent Card signature verification using JWS and JSON Canonicalization”; “Formal specification of all three protocol bindings with equivalence guarantees”; “Enhanced security scheme declarations with mutual TLS support”; “Cursor-based pagination for scalable task listing”. `[docs/whats-new-v1.md L37-L42]`
- Post de lanzamiento, entornos heterogéneos: “enables interoperability across diverse technology stacks through multi-protocol bindings and version negotiation, so enterprises are not tied to a single vendor or platform.” `[docs/announcing-1.0.md L13]`
- Post de lanzamiento, postura de seguridad: “modernizes security flows and removes legacy patterns that are no longer aligned with current best practices.” `[docs/announcing-1.0.md L16]`
- Post de lanzamiento, resumen: “Together, these changes move A2A from early adopter implementations toward broader enterprise confidence, especially in regulated or multi-party scenarios.” `[docs/announcing-1.0.md L18]`
- Negociación de versión: “Client sends A2A-Version header” es el fragmento de What's New; la documentación enumera añadir el encabezado a todas las peticiones como “Critical (Do Immediately)”. `[docs/whats-new-v1.md L875-L877; docs/whats-new-v1.md L957-L961]`

### 6.9 FLAGs de la sección 6

- FLAG (conflict): el campo que enumera los requisitos de autenticación del agente. La documentación dice `security`; el proto normativo dice `security_requirements` (JSON `securityRequirements`). La prosa de la especificación y su tarjeta de muestra todavía dicen `security`, así que el propio proyecto es incoherente en esta etiqueta. Sigue al proto, y menciona que las tarjetas de muestra en circulación pueden mostrar `security`. `[docs/topics/enterprise-ready.md L39-L41; docs/topics/multi-tenancy.md L62-L63; specification/a2a.proto L380-L383; docs/specification.md L423; docs/specification.md L2166]`
- FLAG (stale): `sessionId` en la viñeta de registro (véase 6.6). `[docs/topics/enterprise-ready.md L112-L114]`
- FLAG (conflict): guía de versión de TLS (véase 6.2). `[docs/topics/enterprise-ready.md L22-L24; docs/specification.md L1879]`
- FLAG (conflict): What's New dice que v1.0 “removed deprecated implicit/password flows”, pero el proto todavía lleva `ImplicitOAuthFlow` y `PasswordOAuthFlow`, marcado como deprecated; los diseños nuevos deben usar authorization code más PKCE o device code. Véase la sección 9.6. `[docs/whats-new-v1.md L40; docs/whats-new-v1.md L510-L513; specification/a2a.proto L573-L576; specification/a2a.proto L607-L631]`

## 7. A2A y MCP

### 7.1 El posicionamiento de la documentación, literal

- Encuadre central: “One connects agents to tools and resources. The other enables agent-to-agent collaboration.” y los dos protocolos “address these distinct but highly complementary needs.” `[docs/topics/a2a-and-mcp.md L4-L6]`
- MCP en una frase: “The Model Context Protocol (MCP) defines how an AI agent interacts with and utilizes individual tools and resources, such as a database or an API.” `[docs/topics/a2a-and-mcp.md L10]`
- Capacidades de MCP, tal como se enumeran: “Standardizes how AI models and agents connect to and interact with tools, APIs, and other external resources.” y después “Defines a structured way to describe tool capabilities, similar to function calling in Large Language Models.” y después “Passes inputs to tools and receives structured outputs.” y después “Supports common use cases, such as an LLM calling an external API, an agent querying a database, or an agent connecting to predefined functions.” `[docs/topics/a2a-and-mcp.md L14-L20]`
- A2A en una frase: “The Agent2Agent Protocol focuses on enabling different agents to collaborate with one another to achieve a common goal.” `[docs/topics/a2a-and-mcp.md L24]`
- Capacidades de A2A, tal como se enumeran: “Standardizes how independent, often opaque, AI agents communicate and collaborate as peers.” y después “Provides an application-level protocol for agents to discover each other, negotiate interactions, manage shared tasks, and exchange conversational context and complex data.” y después “Supports typical use cases, including a customer service agent delegating an inquiry to a billing agent, or a travel agent coordinating with flight, hotel, and activity agents.” `[docs/topics/a2a-and-mcp.md L28-L35]`
- La prueba de frontera: “Both the MCP and A2A protocols are essential for building complex AI systems, and they address distinct but highly complementary needs. The distinction between A2A and MCP depends on what an agent interacts with.” `[docs/topics/a2a-and-mcp.md L39]`
- Herramientas y recursos (dominio de MCP): “These are typically primitives with well-defined, structured inputs and outputs. They perform specific, often stateless, functions. Examples include a calculator, a database query API, or a weather lookup service.” y “Agents use tools to gather information and perform discrete functions.” `[docs/topics/a2a-and-mcp.md L42-L47]`
- Agentes (dominio de A2A): “These are more autonomous systems. They reason, plan, use multiple tools, maintain state over longer interactions, and engage in complex, often multi-turn dialogues to achieve novel or evolving tasks.” y “Agents collaborate with other agents to tackle broader, more complex goals.” `[docs/topics/a2a-and-mcp.md L49-L54]`
- Cómo se combinan: “An agentic application might primarily use A2A to communicate with other agents. Each individual agent internally uses MCP to interact with its specific tools and resources.” `[docs/topics/a2a-and-mcp.md L58-L60]`
- Leyenda de la figura: “An agentic application might use A2A to communicate with other agents, while each agent internally uses MCP to interact with its specific tools and resources.” `[docs/topics/a2a-and-mcp.md L66]`
- Texto alternativo de la figura (la topología): “A User interacts with Agent A using A2A. Agent A interacts with Agent B using A2A. Agent B uses MCP to interact with Tool 1 and Tool 2.” `[docs/topics/a2a-and-mcp.md L64]`
- Forma breve en la página de introducción: “MCP's Focus:” reduciendo la complejidad de conectar agentes con herramientas, donde “Tools are typically stateless and perform specific, predefined functions (e.g., a calculator, a database query).” y “A2A's Focus:” permitiendo que los agentes colaboren en sus modalidades nativas. `[docs/topics/what-is-a2a.md L152-L153]`
- Relación declarada de A2A: “A2A is positioned to complement MCP, addressing a distinct yet related aspect of agent interaction.” `[docs/topics/what-is-a2a.md L150]`
- MCP tal como se describe en la página de introducción: “Notably, the Model Context Protocol (MCP) is an emerging standard focused on connecting Large Language Models (LLMs) with data and external resources.” `[docs/topics/what-is-a2a.md L148]`
- Versión de la página principal: A2A y MCP “are complementary standards for building robust agentic applications:”, con MCP “standardizes how an agent connects to its tools, APIs, and resources to get information.” y A2A “Provides agent-to-agent communication. As a universal, decentralized standard, A2A acts as the public internet that allows” para que los agentes interoperen. `[docs/index.md L125-L130]`
- Post de lanzamiento: “MCP and A2A solve different layers of the problem. MCP is commonly used for tool and context integration at the individual agent level. A2A focuses on communication and coordination between agents. In practice, many systems will use both: MCP inside agents, A2A between agents.” `[docs/announcing-1.0.md L32]`
- Post de lanzamiento sobre por qué se dijo: “a point that has generated confusion in early ecosystem discussions.” `[docs/announcing-1.0.md L30]`
- Redacción de What's New: “Relationship clarified: MCP handles tool/resource integration, A2A handles agent-to-agent coordination”, “Protocols are complementary, not competing”, “Agents may support both protocols for different use cases”. `[docs/whats-new-v1.md L605-L607]`
- CROSS-CHECK, el apéndice de la especificación dice lo mismo en dos frases: “Think of MCP as the "how-to" for an agent to *use* a specific capability or access a resource.” y A2A es “about how agents *partner* or *delegate* work.” `[docs/specification.md L3602-L3603]`

### 7.2 El escenario resuelto de la documentación: el taller de reparaciones

- Preparación: “Consider an auto repair shop staffed by autonomous AI agent "mechanics". These mechanics use special-purpose tools, such as vehicle diagnostic scanners, repair manuals, and platform lifts, to diagnose and repair problems. The repair process can involve extensive conversations, research, and interaction with part suppliers.” `[docs/topics/a2a-and-mcp.md L72-L76]`
- Paso 1, Usuario a Agente por A2A: “A customer (or their primary assistant agent) uses A2A to communicate with the "Shop Manager" agent.” con el enunciado de ejemplo “My car is making a rattling noise”. `[docs/topics/a2a-and-mcp.md L78-L82]`
- Paso 2, Agente a Agente por A2A (diagnóstico multiturno): “The Shop Manager agent uses A2A for a multi-turn diagnostic conversation.” con “Can you send a video of the noise?” y “I see some fluid leaking. How long has this been happening?” `[docs/topics/a2a-and-mcp.md L84-L87]`
- Paso 3, Agente a Herramienta por MCP: “The Mechanic agent, assigned the task by the Shop Manager, needs to diagnose the issue. The Mechanic agent uses MCP to interact with its specialized tools.” `[docs/topics/a2a-and-mcp.md L89-L91]`
- Llamadas a herramientas mostradas en el paso 3: `scan_vehicle_for_error_codes(vehicle_id='XYZ123')` a un "Vehicle Diagnostic Scanner"; `get_repair_procedure(error_code='P0300', vehicle_make='Toyota', vehicle_model='Camry')` a un "Repair Manual Database"; `raise_platform(height_meters=2)` a un "Platform Lift". `[docs/topics/a2a-and-mcp.md L95-L100]`
- Paso 4, Agente a Agente por A2A (proveedor): “The Mechanic agent determines that a specific part is needed. The Mechanic agent uses A2A to communicate with a "Parts Supplier" agent to order a part.” con “Do you have part #12345 in stock for a Toyota Camry 2018?” `[docs/topics/a2a-and-mcp.md L102-L106]`
- Paso 5, Agente a Agente por A2A (pedido): “The Parts Supplier agent, which is also an A2A-compliant system, responds, potentially leading to an order.” `[docs/topics/a2a-and-mcp.md L108-L110]`
- Conclusión del escenario para A2A: “A2A facilitates the higher-level, conversational, and task-oriented interactions between the customer and the shop, and between the shop's agents and external supplier agents.” `[docs/topics/a2a-and-mcp.md L114-L116]`
- Conclusión del escenario para MCP: “MCP enables the mechanic agent to use its specific, structured tools to perform its diagnostic and repair functions.” `[docs/topics/a2a-and-mcp.md L117-L118]`

### 7.3 Dónde se tocan los dos (casos de frontera)

- Skills de A2A expuestas como recursos MCP: “An A2A server could expose some of its skills as MCP-compatible resources. However, A2A's primary strength lies in its support for more flexible, stateful, and collaborative interactions. These interactions go beyond a typical tool invocation. A2A focuses on agents partnering on tasks, whereas MCP focuses on agents using capabilities.” `[docs/topics/a2a-and-mcp.md L120-L124]`
- Detalle de ese puente: “An A2A Server (a remote agent) could expose some of its skills as MCP-compatible resources, especially if those skills are well-defined and can be invoked in a more tool-like, stateless manner. In such a case, another agent might "discover" this A2A agent's specific skill through an MCP-style tool description (perhaps derived from its Agent Card).” `[docs/topics/a2a-and-mcp.md L128]`
- Regla mnemotécnica: “A2A is about agents _partnering_ on tasks, while MCP is more about agents _using_ capabilities.” `[docs/topics/a2a-and-mcp.md L130]`
- Cierre: “By leveraging both A2A for inter-agent collaboration and MCP for tool integration, developers can build more powerful, flexible, and interoperable AI systems.” `[docs/topics/a2a-and-mcp.md L132]`
- Por qué se desaconseja envolver un agente como herramienta: véase la sección 1.6. `[docs/topics/what-is-a2a.md L29-L33; docs/topics/what-is-a2a.md L157]`
- FLAG (conflict): el planteamiento del problema "Agent Exposure" escribe MCP como “Multi-agent Control Platform (Model Context Protocol)”; no lo copies. `[docs/topics/what-is-a2a.md L29-L33]`

## 8. Extensiones

### 8.1 Para qué sirven las extensiones

- Por qué existen: “However, specific domains or advanced use cases often require additional structure, custom data, or new interaction patterns beyond the generic methods.” y “Extensions are A2A's powerful mechanism for layering new capabilities onto the base protocol.” `[docs/topics/extensions.md L3-L7]`
- Qué pueden añadir: “Extensions allow for extending the A2A protocol with new data, requirements, RPC methods, and state machines.” `[docs/topics/extensions.md L9-L10]`
- Cómo se usan: “Agents declare their support for specific extensions in their Agent Card, and clients can then opt in to the behavior offered by an extension as part of requests they make to the agent.” `[docs/topics/extensions.md L10-L12]`
- Identidad y apertura: “Extensions are identified by a URI and defined by their own specification. Anyone is able to define, publish, and implement an extension.” `[docs/topics/extensions.md L12-L13]`
- Objetivo: “The flexibility of extensions allows for customizing A2A without fragmenting the core standard, fostering innovation and domain-specific optimizations.” `[docs/topics/extensions.md L15-L16]`
- Frase de key-concepts: “A2A allows agents to declare custom protocol extensions as part of their AgentCard.” `[docs/topics/key-concepts.md L104]`
- Tema de What's New: “Enhanced extension mechanism with versioning and requirement declarations” se enumera entre los cambios de experiencia de desarrollador de v1.0. `[docs/whats-new-v1.md L29]`

### 8.2 Cuatro tipos previsibles de extensión

- Intención: “The exact set of possible ways to use extensions is intentionally broad, facilitating the ability to expand A2A beyond known use cases.” `[docs/topics/extensions.md L20-L21]`
- Extensiones solo de datos: “Exposing new, structured information in the Agent Card that doesn't impact the request-response flow. For example, an extension could add structured data about an agent's GDPR compliance.” `[docs/topics/extensions.md L24-L26]`
- Extensiones de perfil: “Overlaying additional structure and state change requirements on the core request-response messages. This type effectively acts as a profile on the core A2A protocol, narrowing the space of allowed values (for example, requiring all messages to use `DataParts` adhering to a specific schema).” `[docs/topics/extensions.md L27-L31]`
- Extensiones de perfil, el truco de subestados: “This can also include augmenting existing states in the task state machine by using metadata. For example, an extension could define a 'generating-image' substate when `TaskStatus.state` is 'working' and `TaskStatus.message.metadata["generating-image"]` is true.” `[docs/topics/extensions.md L31-L34]`
- Extensiones de método (skills extendidas): “Adding entirely new RPC methods beyond the core set defined by the protocol. An Extended Skill refers to a capability or function an agent gains or exposes specifically through the implementation of an extension that defines new RPC methods. For example, a `task-history` extension might add a `tasks/search` RPC method to retrieve a list of previous tasks, effectively providing the agent with a new, extended skill.” `[docs/topics/extensions.md L35-L41]`
- Extensiones de máquina de estados: “Adding new states or transitions to the task state machine.” `[docs/topics/extensions.md L42-L43]`
- FLAG (stale): los ejemplos usan vocabulario anterior a 1.0: `DataParts` (v1.0 tiene un `Part` unificado con un miembro `data`, sin tipo `DataPart`), minúsculas `'working'` (v1.0: `TASK_STATE_WORKING`), y un nombre de método con barra `tasks/search` (los nombres de método de v1.0 son PascalCase, por ejemplo `SendMessage`). `[docs/topics/extensions.md L30; docs/topics/extensions.md L33-L34; docs/topics/extensions.md L39; docs/whats-new-v1.md L338; docs/specification.md L2237]`
- FLAG (conflict): “State Machine Extensions” (añadir estados nuevos) convive con la regla de Limitaciones que prohíbe “Adding New Values to Enum Types”; la lectura coherente es añadir subestados mediante `metadata` sobre valores de enum existentes, como en el ejemplo de extensión de perfil. `[docs/topics/extensions.md L42-L43; docs/topics/extensions.md L76-L77; docs/topics/extensions.md L31-L34]`

### 8.3 Extensiones de ejemplo enumeradas por la documentación

| Extensión | Descripción de la documentación | Cita |
| :-- | :-- | :-- |
| Extensión Secure Passport | “Adds a trusted, contextual layer for immediate personalization and reduced overhead (v1).” | `[docs/topics/extensions.md L49]` |
| Extensión Hello World o Timestamp | “A simple extension demonstrating how to augment base A2A types by adding timestamps to the `metadata` field of `Message` and `Artifact` objects (v1).” | `[docs/topics/extensions.md L50]` |
| Extensión Traceability | “Explore the Python implementation and basic usage of the Traceability Extension (v1).” | `[docs/topics/extensions.md L51]` |
| Extensión Agent Gateway Protocol (AGP) | “A Core Protocol Layer or Routing Extension that introduces Autonomous Squads (ASq) and routes Intent payloads based on declared Capabilities, enhancing scalability (v1).” | `[docs/topics/extensions.md L52]` |

- Las cuatro filas enlazan con rutas `a2aproject/a2a-samples` (no consultadas para este brief); la página no explica el sufijo "(v1)", así que no lo leas como la versión del protocolo A2A. `[docs/topics/extensions.md L47-L52]`
- La página de comunidad también menciona el Agent Payments Protocol: una noticia “Announcing Agent Payments Protocol (AP2)” fechada el “September 16” (sin año), y un SDK comunitario de Rust descrito como una “AP2 extension”. `[docs/community.md L11; docs/community.md L84]`

### 8.4 Declarar una extensión en el Agent Card

- Dónde: “Agents declare their support for extensions in their Agent Card by including `AgentExtension` objects within their `AgentCapabilities` object.” `[docs/topics/extensions.md L81-L82]`
- La tabla de campos la genera en tiempo de build de la documentación una macro (`{{ proto_to_table("AgentExtension") }}`), no está escrita en el markdown. La macro renderiza el mensaje del proto como tabla con encabezados Field, Type, Required, Description. `[docs/topics/extensions.md L84; .mkdocs/macros.py L60-L64; .mkdocs/macros.py L109]`
- CROSS-CHECK, los cuatro campos del proto: `uri` es “The unique URI identifying the extension.”; `description` es “A human-readable description of how this agent uses the extension.”; `required` es “If true, the client must understand and comply with the extension's requirements.”; `params` es “Optional. Extension-specific configuration parameters.” `[specification/a2a.proto L423-L432]`
- El ejemplo de Agent Card con extensión de la documentación (literal). `[docs/topics/extensions.md L89-L120]`

```json
{
  "name": "Magic 8-ball",
  "description": "An agent that can tell your future... maybe.",
  "version": "0.1.0",
  "url": "https://example.com/agents/eightball",
  "capabilities": {
    "streaming": true,
    "extensions": [
      {
        "uri": "https://example.com/ext/konami-code/v1",
        "description": "Provide cheat codes to unlock new fortunes",
        "required": false,
        "params": {
          "hints": [
            "When your sims need extra cash fast",
            "You might deny it, but we've seen the evidence of those cows."
          ]
        }
      }
    ]
  },
  "defaultInputModes": ["text/plain"],
  "defaultOutputModes": ["text/plain"],
  "skills": [
    {
      "id": "fortune",
      "name": "Fortune teller",
      "description": "Seek advice from the mystical magic 8-ball",
      "tags": ["mystical", "untrustworthy"]
    }
  ]
}
```

- FLAG (stale): esta tarjeta usa un `"url"` de nivel superior, que v1.0 eliminó, y no tiene `supportedInterfaces`, que el proto marca REQUIRED. La ubicación `capabilities.extensions` y los campos `AgentExtension` (`uri`, `description`, `required`, `params`) son correctos para v1.0. `[docs/topics/extensions.md L93; docs/whats-new-v1.md L388; specification/a2a.proto L369-L370; specification/a2a.proto L416-L417]`
- CROSS-CHECK, una tarjeta con forma de v1.0 con `supportedInterfaces` y extensiones aparece en la especificación en `docs/specification.md L1008-L1049`. `[docs/specification.md L1008-L1049]`

### 8.5 Extensiones obligatorias, especificaciones y dependencias

- `required: true`: “While extensions generally offer optional functionality, some agents may have stricter requirements. When an Agent Card declares an extension as `required: true`, it signals to clients that some aspect of the extension impacts how requests are structured or processed, and that the client must abide by it.” `[docs/topics/extensions.md L125-L128]`
- Límites de `required`: “Agents shouldn't mark data-only extensions as required.” `[docs/topics/extensions.md L129]`
- Hacerla cumplir: “If a client does not request activation of a required extension, or fails to follow its protocol, the agent should reject the incoming request with an appropriate error.” `[docs/topics/extensions.md L129-L131]`
- CROSS-CHECK, el error nombrado correspondiente: “Server requested use of an extension marked as `required: true` in the Agent Card but the client did not declare support for it in the request.” `[docs/specification.md L562]`
- Qué contiene la especificación de una extensión: “The detailed behavior and structure of an extension are defined by its **specification**. While the exact format is not mandated, it should contain at least:” y después “The specific URI(s) that identify the extension.” y después “The schema and meaning of objects specified in the `params` field of the `AgentExtension` object.” y después “Schemas of any additional data structures communicated between client and agent.” y después “Details of new request-response flows, additional endpoints, or any other logic required to implement the extension.” `[docs/topics/extensions.md L135-L145]`
- Dependencias: “Extensions might depend on other extensions. This can be a required dependency (where the extension cannot function without the dependent) or an optional one (where additional functionality is enabled if another extension is present).” `[docs/topics/extensions.md L149-L151]`
- Deber de dependencia: “It is the client's responsibility to activate an extension and all its required dependencies as listed in the extension's specification.” `[docs/topics/extensions.md L152-L154]`

### 8.6 Límites: qué no puede hacer una extensión

- Motivo: “There are some changes to the protocol that extensions don't allow, primarily to prevent breaking core type validations:” `[docs/topics/extensions.md L69-L70]`
- Sin campos nuevos en los tipos centrales: “For example, adding new fields or removing required fields to protocol-defined data structures. Extensions should place custom attributes in the `metadata` map present on core data structures.” `[docs/topics/extensions.md L72-L75]`
- Sin valores de enum nuevos: “Extensions should use existing enum values and annotate additional semantic meaning in the `metadata` field.” `[docs/topics/extensions.md L76-L77]`

### 8.7 Activación: el encabezado `A2A-Extensions` encabezado

- Estado por omisión: “Extensions default to being inactive, providing a baseline experience for extension-unaware clients. Clients and agents perform negotiation to determine which extensions are active for a specific request.” `[docs/topics/extensions.md L158-L160]`
- Paso 1, petición del cliente: “A client requests extension activation by including the `A2A-Extensions` header in the HTTP request to the agent. The value is a comma-separated list of extension URIs the client intends to activate.” `[docs/topics/extensions.md L162-L164]`
- Paso 2, procesamiento del agente: “Agents are responsible for identifying supported extensions in the request and performing the activation. Any requested extensions not supported by the agent can be ignored.” `[docs/topics/extensions.md L165-L167]`
- Paso 3, respuesta: “Once the agent has identified all activated extensions, the response SHOULD include the `A2A-Extensions` header, listing all extensions that were successfully activated for that request.” `[docs/topics/extensions.md L168-L170]`
- Ejemplo de petición (literal; el ejemplo HTTP de la fuente no tiene línea en blanco entre encabezados y cuerpo). `[docs/topics/extensions.md L177-L196]`

```http
POST /agents/eightball HTTP/1.1
Host: example.com
Content-Type: application/json
A2A-Extensions: https://example.com/ext/konami-code/v1
Content-Length: 519
{
  "jsonrpc": "2.0",
  "method": "SendMessage",
  "id": "1",
  "params": {
    "message": {
      "messageId": "1",
      "role": "ROLE_USER",
      "parts": [{"text": "Oh magic 8-ball, will it rain today?"}]
    },
    "metadata": {
      "https://example.com/ext/konami-code/v1/code": "motherlode"
    }
  }
}
```

- Ejemplo de respuesta que hace eco de la extensión activada (literal). `[docs/topics/extensions.md L202-L216]`

```http
HTTP/1.1 200 OK
Content-Type: application/json
A2A-Extensions: https://example.com/ext/konami-code/v1
Content-Length: 338
{
  "jsonrpc": "2.0",
  "id": "1",
  "result": {
    "message": {
      "messageId": "2",
      "role": "ROLE_AGENT",
      "parts": [{"text": "That's a bingo!"}]
    }
  }
}
```

- Nota de versión: estos dos payloads tienen forma de v1.0 (PascalCase `SendMessage`, `ROLE_USER` y `ROLE_AGENT`, `result.message`). La petición omite el encabezado `A2A-Version` que la especificación dice que los clientes MUST enviar. `[docs/topics/extensions.md L177-L216; docs/specification.md L712]`
- El encabezado es un parámetro de servicio nombrado: “Comma-separated list of extension URIs that the client wants to use for the request”. `[docs/specification.md L485]`
- Tema de v1.0: “More explicit service parameter handling (A2A-Version, A2A-Extensions headers)”. `[docs/whats-new-v1.md L30]`

### 8.8 Guía de implementación para autores de extensiones

- Versionado, usa la URI: “Use the extension's URI as the primary version identifier, ideally including a version number (for example, `https://example.com/ext/my-extension/v1`).” `[docs/topics/extensions.md L228-L230]`
- Versionado, cambios incompatibles: “A new URI MUST be used when introducing a breaking change to an extension's logic, data structures, or required parameters.” `[docs/topics/extensions.md L231-L232]`
- Versionado, desajustes: “If a client requests a version not supported by the agent, the agent SHOULD ignore the activation request for that extension; it MUST NOT fall back to a different version.” `[docs/topics/extensions.md L233-L235]`
- Publicación: “The extension specification document **should** be hosted at the extension's URI.” y “Authors are encouraged to use a permanent identifier service, such as `w3id.org`, for their extension URIs to prevent broken links.” `[docs/topics/extensions.md L237-L241]`
- Empaquetado: “An extension implementation should be distributed as a standard package for its language ecosystem (for example, a PyPI package for Python, an npm package for TypeScript/JavaScript).” `[docs/topics/extensions.md L250-L252]`
- Seguridad, introducción: “Extensions modify the core behavior of the A2A protocol, and therefore introduce new security considerations:” `[docs/topics/extensions.md L264-L265]`
- Seguridad, validación de entrada: “Any new data fields, parameters, or methods introduced by an extension MUST be rigorously validated. Treat all extension-related data from an external party as untrusted input.” `[docs/topics/extensions.md L267-L269]`
- Seguridad, `required`: “Be mindful when marking an extension as `required: true` in an Agent Card. This creates a hard dependency for all clients and should only be used for extensions fundamental to the agent's core function and security (for example, a message signing extension).” `[docs/topics/extensions.md L270-L274]`
- Seguridad, sin bypass: “If an extension adds new methods, the implementation MUST ensure these methods are subject to the same authentication and authorization checks as the core A2A methods. An extension MUST NOT provide a way to bypass the agent's primary security controls.” `[docs/topics/extensions.md L275-L279]`
- La página termina remitiendo a un post de blog, "A2A Extensions: Empowering Custom Agent Functionality" (developers.googleblog.com), que es... “September 9” sin año. `[docs/topics/extensions.md L281; docs/community.md L12]`

### 8.9 Gobernanza de extensiones (oficial frente a experimental)

- En la página de extensiones: “Official extensions use the `https://a2a-protocol.org/extensions/` URI prefix and are hosted under the `a2aproject` organization with the `ext-` repository prefix (experimental extensions use `experimental-ext-`).” `[docs/topics/extensions.md L56-L60]`
- Alcance de la página de gobernanza: “Anyone may develop and publish extensions or custom protocol bindings independently. The tiers and lifecycle described here apply specifically to those hosted under the `a2aproject` GitHub organization.” `[docs/topics/extension-and-binding-governance.md L8-L10]`
- Dos niveles: “Both extensions and custom protocol bindings use a two-tier system within the `a2aproject` organization.” `[docs/topics/extension-and-binding-governance.md L14-L15]`
- Tabla de prefijos: prefijo de repo oficial `ext-{name}` para extensiones y `cpb-{name}` para bindings de protocolo personalizados; experimental `experimental-ext-{name}` y `experimental-cpb-{name}`; prefijos de URI `https://a2a-protocol.org/extensions/` y `https://a2a-protocol.org/bindings/`. `[docs/topics/extension-and-binding-governance.md L17-L21]`
- Requisitos oficiales: “Specifications MUST use the same language as the core specification” (RFC 2119), “MUST be licensed under Apache 2.0”, “MUST have at least one reference implementation”, “SHOULD have associated documentation on the A2A website”. `[docs/topics/extension-and-binding-governance.md L31-L35]`
- Nivel experimental: “Experimental artifacts provide an incubation pathway for community contributors to prototype and collaborate on ideas before graduation to official status.” y “An experimental repository can ONLY be created with sponsorship from an A2A Maintainer” `[docs/topics/extension-and-binding-governance.md L39-L45]`
- Voto de graduación: “At least 50% of TSC voting members must be present” y “Requires majority vote of those in attendance (per A2A governance)”. `[docs/topics/extension-and-binding-governance.md L108-L111]`
- Iteración oficial: “Breaking changes require a new identifier” y “Breaking changes require TSC review”. `[docs/topics/extension-and-binding-governance.md L126-L127]`
- Soporte de extensiones en SDK: “Extensions MUST be disabled by default and require explicit opt-in” y “Extension support is not required for protocol conformance”. `[docs/topics/extension-and-binding-governance.md L149; docs/topics/extension-and-binding-governance.md L152]`
- Legal: “Official extensions and custom protocol bindings MUST be available under the Apache 2.0 license, consistent with the core A2A project.” `[docs/topics/extension-and-binding-governance.md L167-L168]`

### 8.10 Bindings de protocolo personalizados (la documentación los contrasta con las extensiones)

- Conjunto estándar: “The A2A protocol ships with three standard bindings (JSON-RPC, gRPC, and HTTP+JSON/REST) that cover the majority of deployment scenarios. Custom protocol bindings let implementers expose A2A operations over additional transport mechanisms not covered by the standard set.” `[docs/topics/custom-protocol-bindings.md L3-L6]`
- Contraste con las extensiones: “Extensions modify the *behavior* of protocol interactions by adding new data, methods, or state transitions on top of an existing transport. Custom protocol bindings change the *transport layer*” y los ejemplos de la página son “exposing A2A over WebSockets for low-latency bidirectional communication, or over MQTT for IoT environments with constrained connectivity.” `[docs/topics/custom-protocol-bindings.md L9-L13]`
- Declaración en la tarjeta (literal). `[docs/topics/custom-protocol-bindings.md L24-L32]`

```json
{
  "supportedInterfaces": [
    {
      "url": "wss://agent.example.com/a2a/websocket",
      "protocolBinding": "https://a2a-protocol.org/bindings/websocket",
      "protocolVersion": "1.0"
    }
  ]
}
```

- Regla de selección del cliente: “Agents that support multiple bindings list all of them. Clients parse `supportedInterfaces` in order and select the first transport they support, so entries should be listed in preference order.” `[docs/topics/custom-protocol-bindings.md L35-L37]`
- Requisitos: “All core operations must be supported.” y “The data model must be preserved.” y “Behavior must be consistent.” `[docs/topics/custom-protocol-bindings.md L45-L53]`
- Áreas que debe cubrir la especificación de un binding: mapeos de tipos de datos, parámetros de servicio, mapeo de errores, streaming, y autenticación y autorización.`[docs/topics/custom-protocol-bindings.md L55-L109]`
- Gobernanza: “Official bindings use the `https://a2a-protocol.org/bindings/` URI prefix and are hosted under the `a2aproject` organization with the `cpb-` repository prefix (experimental bindings use `experimental-cpb-`). A2A SDKs SHOULD implement official custom protocol bindings.” `[docs/topics/custom-protocol-bindings.md L126-L130]`
- CROSS-CHECK, el proto permite nombres de binding abiertos: “The protocol binding supported at this URL. This is an open form string, to be easily extended for other protocol bindings. The core ones officially supported are `JSONRPC`, `GRPC` and `HTTP+JSON`.” `[specification/a2a.proto L340-L342]`

## 9. Qué cambió en v1.0 (de whats-new-v1.md)

### 9.1 Encuadre y los cuatro temas

- Alcance de la página: “This document provides a comprehensive overview of changes from A2A Protocol v0.3.0 to v1.0. The v1.0 release represents a significant maturation of the protocol with enhanced clarity, stronger specifications, and important structural improvements.” `[docs/whats-new-v1.md L3]`
- Tema 1, madurez y estandarización del protocolo: “Elevate a2a.proto from being a gRPC-specific implementation file to the universal, normative source of truth”; “Leverage formal specification standards (RFC 8785, RFC 7515) and google.rpc.Status where possible”; “Enhanced versioning strategy with explicit backward compatibility rules”; “Comprehensive error taxonomy with protocol-specific mappings”. `[docs/whats-new-v1.md L11-L15]`
- Tema 2, mayor seguridad de tipos y claridad: “Removal of discriminator `kind` fields in favor of JSON member-based polymorphism”; “Enum values changed from `kebab-case` to `SCREAMING_SNAKE_CASE` for compliance with the ProtoJSON specification”; “Stricter field naming conventions (`camelCase` for JSON)”; “More precise timestamp specifications (ISO 8601 with millisecond precision)”. `[docs/whats-new-v1.md L19-L22]`
- Tema 3, mejor experiencia de desarrollador: “Renamed operations for consistency and clarity”; “Reorganized Agent Card structure for better logical grouping”; “More explicit service parameter handling (A2A-Version, A2A-Extensions headers)”; “Removed complex compound IDs (e.g., `tasks/{id}`) in favor of simple UUIDs”; “Each AgentInterface specifies its own protocol version for better backward compatibility”; “Native tenant scoping in gRPC requests”. `[docs/whats-new-v1.md L27-L33]`
- Tema 4, características listas para empresas: Agent Cards firmados, tres bindings con garantías de equivalencia, soporte de TLS mutuo, “Added Device Code flow (RFC 8628), removed deprecated implicit/password flows”, `pkce_required` y “Cursor-based pagination for scalable task listing”. `[docs/whats-new-v1.md L37-L42]`
- Resumen del post de lanzamiento sobre la historia de migración: “The v1.0 release tightens specification behavior, which includes breaking changes in the interaction protocol. AgentCard, however, has evolved in a backward-compatible way and now allows agents to advertise support for both existing v0.3 protocol behavior and v1.0 simultaneously. This enables clients to migrate progressively rather than through a single cutover.” `[docs/announcing-1.0.md L36]`
- El proto es el ancla: “Elevate a2a.proto from being a gRPC-specific implementation file to the universal, normative source of truth” y la especificación dice que el proto “is the single authoritative normative definition of all protocol data objects and request/response messages.” `[docs/whats-new-v1.md L11; docs/specification.md L107]`
- Las fechas de lanzamiento de v1.0 y v1.0.1 están en la sección 10.2. `[CHANGELOG.md L3; CHANGELOG.md L12]`

### 9.2 Chuleta: nombres que alguien que escriba de memoria desde v0.2 o v0.3 se equivocará

Nombres de operación y URL (nombre de v0.3.0 a la izquierda, nombre de v1.0 a la derecha):

| v0.3.0 | v1.0 | Cite |
| :-- | :-- | :-- |
| `message/send` | `SendMessage` | `[docs/whats-new-v1.md L48-L57]` |
| `message/stream` | `SendStreamingMessage` | `[docs/whats-new-v1.md L60-L69]` |
| `tasks/get` | `GetTask` | `[docs/whats-new-v1.md L75-L85]` |
| (operation unavailable) | `ListTasks` | `[docs/whats-new-v1.md L91-L99]` |
| `tasks/cancel` | `CancelTask` | `[docs/whats-new-v1.md L102-L111]` |
| `tasks/resubscribe` | `SubscribeToTask` | `[docs/whats-new-v1.md L132-L141]` |
| `tasks/pushNotificationConfig/set` | `CreateTaskPushNotificationConfig` | `[docs/whats-new-v1.md L150-L157]` |
| `tasks/pushNotificationConfig/get` | `GetTaskPushNotificationConfig` | `[docs/whats-new-v1.md L150-L157]` |
| `tasks/pushNotificationConfig/list` | `ListTaskPushNotificationConfigs` (plural) | `[docs/whats-new-v1.md L150-L157; CHANGELOG.md L19]` |
| `tasks/pushNotificationConfig/delete` | `DeleteTaskPushNotificationConfig` | `[docs/whats-new-v1.md L150-L157]` |
| `agent/getAuthenticatedExtendedCard` | `GetExtendedAgentCard` | `[docs/whats-new-v1.md L115-L125]` |
| HTTP+JSON `POST /v1/message:send` | `POST /message:send` (no `/v1` prefix) | `[docs/whats-new-v1.md L196-L202]` |

Grafías de enum (el valor en el cable es el nombre completo en SCREAMING_SNAKE_CASE):

| v0.3.0 | v1.0 | Cite |
| :-- | :-- | :-- |
| `"submitted"` | `"TASK_STATE_SUBMITTED"` | `[docs/whats-new-v1.md L745]` |
| `"working"` | `"TASK_STATE_WORKING"` | `[docs/whats-new-v1.md L746]` |
| `"completed"` | `"TASK_STATE_COMPLETED"` | `[docs/whats-new-v1.md L747]` |
| `"failed"` | `"TASK_STATE_FAILED"` | `[docs/whats-new-v1.md L748]` |
| `"canceled"` | `"TASK_STATE_CANCELED"` | `[docs/whats-new-v1.md L749]` |
| `"rejected"` | `"TASK_STATE_REJECTED"` | `[docs/whats-new-v1.md L750]` |
| `"input-required"` | `"TASK_STATE_INPUT_REQUIRED"` | `[docs/whats-new-v1.md L751]` |
| `"auth-required"` | `"TASK_STATE_AUTH_REQUIRED"` | `[docs/whats-new-v1.md L752]` |
| `"user"` | `"ROLE_USER"` | `[docs/whats-new-v1.md L753]` |
| `"agent"` | `"ROLE_AGENT"` | `[docs/whats-new-v1.md L754]` |
| (not listed in What's New) | `TASK_STATE_UNSPECIFIED = 0` y `ROLE_UNSPECIFIED = 0` exist in the proto | `[specification/a2a.proto L189; specification/a2a.proto L247]` |

Nombres de objeto y campo:

| v0.3.0 | v1.0 | Cite |
| :-- | :-- | :-- |
| `TextPart`, `FilePart`, `DataPart`, cada uno con un discriminador `kind` | un `Part` cuyo contenido es exactamente uno de `text`, `raw`, `url`, `data`; sin `kind` | `[docs/whats-new-v1.md L338-L342]` |
| `mimeType` | `mediaType` (on every part type) | `[docs/whats-new-v1.md L343; docs/whats-new-v1.md L758]` |
| `file.fileWithUri` | `url` | `[docs/whats-new-v1.md L346]` |
| `file.fileWithBytes` | `raw` (base64 in JSON) | `[docs/whats-new-v1.md L626-L629; docs/whats-new-v1.md L644-L645]` |
| AgentCard `url` | `supportedInterfaces[0].url` | `[docs/whats-new-v1.md L388]` |
| AgentCard `preferredTransport`, `additionalInterfaces` | `supportedInterfaces[]` | `[docs/whats-new-v1.md L385-L386]` |
| AgentCard `protocolVersion` | `protocolVersion` on each `AgentInterface` | `[docs/whats-new-v1.md L384]` |
| `supportsAuthenticatedExtendedCard` | `capabilities.extendedAgentCard` | `[docs/whats-new-v1.md L387]` |
| `TaskStatusUpdateEvent.final` | removed; stream closure signals the end | `[docs/whats-new-v1.md L470]` |
| stream event `kind` field | removed; the member name discriminates (proto: `statusUpdate`, `artifactUpdate`; see flag in 9.6) | `[docs/whats-new-v1.md L469-L471; specification/a2a.proto L797-L800]` |
| compound IDs such as `tasks/{taskId}` | plain IDs; parent and resource IDs are separate fields | `[docs/whats-new-v1.md L187-L189]` |
| `PushNotificationConfig` nested under a task config | one flattened `TaskPushNotificationConfig` | `[docs/whats-new-v1.md L160; CHANGELOG.md L17]` |
| page-based `ListTasks` paging | cursor-style paging (proto: `page_size`, `page_token`, `next_page_token`; see flag in 9.6) | `[docs/whats-new-v1.md L696-L715; specification/a2a.proto L687-L691; specification/a2a.proto L707]` |
| implicit and password OAuth flows | deprecated (proto keeps them marked deprecated); device code flow and `pkce_required` added | `[docs/whats-new-v1.md L510-L527; specification/a2a.proto L573-L578]` |
| proto package before the "LF prefix" change | package `lf.a2a.v1` | `[CHANGELOG.md L20; specification/a2a.proto L3]` |

### 9.3 Todo cambio incompatible o de renombrado en What's New, en orden de documento, con un motivo de una línea

- `message/send` ahora es `SendMessage`; el motivo dado es la coherencia, más una regla más estricta sobre cuándo se devuelve Task frente a Message: “More precise specification of Task vs Message return semantics”. `[docs/whats-new-v1.md L48-L58]`
- `message/stream` ahora es `SendStreamingMessage`; los eventos de flujo pierden su discriminador: “Stream events no longer have `kind` field”; en su lugar los clientes “Use JSON member names to discriminate between `TaskStatusUpdateEvent` and `TaskArtifactUpdateEvent`”. `[docs/whats-new-v1.md L60-L71]`
- `final` desaparece del evento de estado, porque el cierre del flujo ya lo dice: “`final` boolean field removed from TaskStatusUpdateEvent. Leverage protocol binding specific stream closure mechanism instead.” `[docs/whats-new-v1.md L72]`
- Regla de concurrencia añadida: “Multiple concurrent streams allowed; all receive same ordered events”. `[docs/whats-new-v1.md L73]`
- `tasks/get` ahora es `GetTask`; la semántica de historial se especifica con más precisión y hay una regla de alcance: “Authentication/authorization scoping - servers MUST only return tasks visible to caller”. `[docs/whats-new-v1.md L75-L89]`
- `tasks/list` no existía en v0.3.0 y es nuevo como `ListTasks`: “New operation **ListTasks** with filtering capabilities”, acotado al llamador. `[docs/whats-new-v1.md L91-L100]`
- `tasks/cancel` ahora es `CancelTask`, con reglas más claras: “More precise specification of when cancellation is allowed”. `[docs/whats-new-v1.md L102-L113]`
- `agent/getAuthenticatedExtendedCard` ahora es `GetExtendedAgentCard`, y el flag se movió: “`supportsAuthenticatedExtendedCard` moved to `capabilities.extendedAgentCard`”. `[docs/whats-new-v1.md L125-L126]`
- La versión del protocolo es por interfaz: “`protocolVersion` moved from AgentCard to individual AgentInterface objects” y “`preferredTransport` and `additionalInterfaces` consolidated into `supportedInterfaces[]`”, donde “Each interface has `url`, `protocolBinding`, and `protocolVersion`”. `[docs/whats-new-v1.md L128-L130]`
- `tasks/resubscribe` ahora es `SubscribeToTask`, con el ciclo de vida de la suscripción y el comportamiento de cierre especificados formalmente y “Multiple concurrent subscriptions supported per task”. `[docs/whats-new-v1.md L132-L144]`
- Se renombran las operaciones de push-config (`set` pasa a Create; `list` pasa a plural) y se aplana el modelo de datos: “model changed for all methods, with TaskPushNotificationConfig flattened”; los payloads reutilizan la forma del flujo: “Push notification payloads now use StreamResponse format”. `[docs/whats-new-v1.md L146-L160]`
- La multitenencia es nativa: “`tenant` field added to all request messages”, con un valor por omisión anunciado en `AgentInterface`. `[docs/whats-new-v1.md L162-L174]`
- Los IDs son simples: “All IDs are now simple literals”, so “Operations that previously used compound IDs now separate parent and resource ID”, lo que hace los IDs “map directly to database keys”. `[docs/whats-new-v1.md L178-L190]`
- El binding HTTP+JSON quita su prefijo de versión: “Removed `/v1` prefix from HTTP+JSON URL paths”, porque “Version can be part of the base url if required by agent owner”. `[docs/whats-new-v1.md L192-L204]`
- Los valores de estado de Task son SCREAMING_SNAKE_CASE: “Enum values changed from lowercase to `SCREAMING_SNAKE_CASE` with `TASK_STATE_` prefix”, y las marcas de tiempo son “Now explicitly ISO 8601 UTC with millisecond precision (YYYY-MM-DDTHH:mm:ss.sssZ)”. `[docs/whats-new-v1.md L210-L217]`
- Los valores de rol de Message siguen igual: “Enum values changed from lowercase to `SCREAMING_SNAKE_CASE` with `ROLE_` prefix”; los mensajes también ganan un array `extensions[]` array. `[docs/whats-new-v1.md L243-L253]`
- Part se rediseña: “The Part structure has been completely redesigned in v1.0. Instead of separate TextPart, FilePart, and DataPart message types, there is now a single unified `Part` message.” La regla de migración es la pertenencia, no `kind`: `if ("text" in part)` sustituye a `if (part.kind === "text")`. `[docs/whats-new-v1.md L275-L279; docs/whats-new-v1.md L361-L363]`
- Part, detalles: “`mediaType` field (replaces `mimeType`) - available for all part types”, “`filename` field - available for all part types (not just files)”, “`raw` field for inline binary content (base64 in JSON)”, “`url` field for file references (replaces `file.fileWithUri`)”. `[docs/whats-new-v1.md L343-L346]`
- Artifact gana `extensions[]` y usa la nueva forma de Part. `[docs/whats-new-v1.md L366-L374]`
- AgentCard se reestructura: nuevo `supportedInterfaces[]`; eliminado `protocolVersion`, `preferredTransport`, `additionalInterfaces`, `supportsAuthenticatedExtendedCard` y `url` (“Primary endpoint now in `supportedInterfaces[0].url`”). `[docs/whats-new-v1.md L376-L388]`
- AgentCapabilities lleva el flag de tarjeta extendida: “Moved from top-level `supportsAuthenticatedExtendedCard` field”. `[docs/whats-new-v1.md L422-L426]`
- Los objetos de evento de flujo se envuelven y pierden `kind` y `final`; “Terminal state indicated by protocol-specific stream closure mechanism”. (Véase el FLAG de 9.6 sobre los nombres del miembro del wrapper.) `[docs/whats-new-v1.md L439-L472]`
- OAuth 2.0 se moderniza: “v1.0 modernizes OAuth 2.0 support in alignment with OAuth 2.0 Security Best Current Practice (BCP).” Los flujos Implicit y password se quitan de la guía (“Deprecated due to token leakage risks in browser history/logs”; “Deprecated due to credential exposure risks”), se añade el flujo device code (“For CLI tools, IoT devices, and input-constrained scenarios”) y se puede exigir PKCE: “`pkce_required` field added to `AuthorizationCodeOAuthFlow` (RFC 7636)”. `[docs/whats-new-v1.md L506-L527]`
- Dependencias normativas nuevas: `google.rpc.Status` y `google.rpc.ErrorInfo` (“Replaces RFC 9457 for HTTP errors. Enforces structured `ErrorInfo` with `reason` and `domain` for A2A-specific errors.”), RFC 8785 JSON Canonicalization, RFC 7515 JWS, Google API Design Guidelines, ISO 8601. `[docs/whats-new-v1.md L553-L589]`
- Errores: “HTTP+JSON error responses have been updated to use the ProtoJSON representation of `google.rpc.Status` instead of RFC 9457 (Problem Details).” La entrada `ErrorInfo` lleva `reason` en UPPER_SNAKE_CASE y `domain: "a2a-protocol.org"`. `[docs/whats-new-v1.md L761-L769]`
- Paginación: “List Tasks implementation must switch from page-based to cursor-based”. `[docs/whats-new-v1.md L696-L715]`
- Modo de ejecución: la opción `returnImmediately` aparece bajo capacidades nuevas (“Wait for task completion (Default)” frente a “Return immediately, poll later”). `[docs/whats-new-v1.md L832-L840]`
- La negociación de versión es explícita: el cliente envía un encabezado `A2A-Version` (“Client sends A2A-Version header”) y el servidor rechaza versiones no soportadas; y “Each `AgentInterface` now specifies its own `protocolVersion` field”, so “Agents can support multiple protocol versions simultaneously by exposing multiple interfaces”. `[docs/whats-new-v1.md L873-L883; docs/whats-new-v1.md L911-L915]`
- Los nombres de operación se envían con alias durante la transición: “Operation names (aliases provided during transition)”. `[docs/whats-new-v1.md L759]`

### 9.4 Elementos incompatibles que aparecen en el CHANGELOG pero no en What's New

- La lista de cambios incompatibles de 1.0.0 también nombra estos cambios: “Add LF prefix to the package.”; “Standardize spelling of "canceled" to use American Spelling throughout”; “Fixes for the last_updated_after field”; “Make "message" field name consistent between protocol bindings”; “Remove deprecated fields from a2a.proto for v1.0 release”; “Remove v1s from a2a url http bindings”; “Large refactor of specification to separate application protocol definition from mapping to transports”. `[CHANGELOG.md L15-L32]`
- Renombrado intermedio que no sobrevivió: “Rename `supportsAuthenticatedExtendedCard` to `supportsExtendedAgentCard`” está en los cambios incompatibles, pero la ubicación final en v1.0 es `capabilities.extendedAgentCard` (“Move `extendedAgentCard` field to `AgentCapabilities`”). No uses `supportsExtendedAgentCard` en ejemplos de v1.0. `[CHANGELOG.md L25; CHANGELOG.md L30; specification/a2a.proto L418-L419]`
- Detalle de nombre del flag antiguo: What's New nombra el booleano de nivel superior de v0.3.0 `supportsAuthenticatedExtendedCard` (coincidiendo con la entrada de 0.2.1 “Add a new boolean for supporting authenticated extended cards”), mientras el apéndice de migración de la especificación muestra el campo heredado como `supportsExtendedAgentCard`; ninguno de los dos nombres existe en v1.0. `[docs/whats-new-v1.md L121; CHANGELOG.md L186; docs/specification.md L3537; docs/specification.md L3564]`
- Cambio de nombres de push-config dentro de 1.0.0: “Combine `TaskPushNotificationConfig` and `PushNotificationConfig`”, “remove duplicated ID from the create task push config request”, “pluralize configs in `ListTaskPushNotificationConfigs`”. `[CHANGELOG.md L17-L19]`
- Campo de capacidad eliminado: “Remove unimplemented state_transition_history capability field”. `[CHANGELOG.md L55]`
- `history_length` pasa a ser opcional (“make `history_length` optional”) y `SendMessageConfiguration` ahora tiene `return_immediately` (false por omisión significa esperar). `[CHANGELOG.md L69; specification/a2a.proto L150-L160]`
- El aplanado de Part llegó tarde: “Simplify Part message structure by flattening FilePart and DataPart”. `[CHANGELOG.md L58]`
- Semántica de bloqueo aclarada: “Clarify blocking calls return on interrupted states”. `[CHANGELOG.md L47]`
- Identificadores únicos: “Suggest Unique Identifier fields to be UUID”. `[CHANGELOG.md L78]`
- Multitenencia sobre gRPC: “Natively Support Multi-tenancy on gRPC through an additional scope field on the request.” `[CHANGELOG.md L38]`
- Característica de compatibilidad de SDK: “Provide ability for SDKs to be backwards compatible.” `[CHANGELOG.md L39]`
- Característica de listado de tareas: “Add `tasks/list` method with filtering and pagination to the specification”. `[CHANGELOG.md L36]`
- Arreglos de v1.0.1: “prefer application/a2a+json in HTTP binding”, “recent transcoding-related error changes”, “TaskStatus values in the specification”. `[CHANGELOG.md L6-L10]`
- Consecuencia del arreglo de tipo de medio de 1.0.1: What's New dice que el tipo de contenido HTTP+JSON es “Changed from `application/problem+json` to `application/json`.”, pero el arreglo de 1.0.1 prefiere `application/a2a+json`, y la especificación ahora dice “application/a2a+json **SHOULD** be used for requests and responses”. Usa `application/a2a+json` en ejemplos HTTP+JSON. `[docs/whats-new-v1.md L767; CHANGELOG.md L8; docs/specification.md L2750]`

### 9.5 Historia de v0.2 a v0.3 registrada en el CHANGELOG (trampas de memoria)

- 0.2.1 (2025-05-27): añadido “a new boolean for supporting authenticated extended cards” y “optional referenceTaskIds for task followups”. `[CHANGELOG.md L182-L187]`
- 0.2.2 (2025-06-09): añadido “gRPC and REST definitions to A2A protocol specifications”, “protocol support for extensions” y “an optional iconUrl field to the AgentCard”; el elemento incompatible fue “Resolve spec inconsistencies with JSON-RPC 2.0”. `[CHANGELOG.md L163-L174]`
- 0.2.4 (2025-06-30): “Add support for multiple transport announcement in AgentCard”. `[CHANGELOG.md L149-L154]`
- 0.2.5 (2025-06-30): elementos incompatibles “Add a required protocol version to the agent card.” y “Support for multiple pushNotification config per task”; elemento de documentación “update spec & doc topic with non-restartable tasks”. `[CHANGELOG.md L130-L147]`
- 0.3.0 (2025-07-30): elementos incompatibles “Add mTLS to SecuritySchemes, add oauth2 metadata url field, allow Skills to specify Security”, “Change Well-Known URI for Agent Card hosting from `agent.json` to `agent-card.json`”, “Add method for fetching extended card”; característica “Add `signatures` to the `AgentCard`”. `[CHANGELOG.md L96-L109]`

### 9.6 Registro: dónde What's New y otra documentación discrepan del proto de v1.0.1 (verificado)

- FLAG (conflict), nombres del wrapper de flujo. What's New escribe los eventos de v1.0 como `{"taskStatusUpdate": {...}}` y `{"taskArtifactUpdate": {...}}` y dice a los lectores que prueben `"taskStatusUpdate" in event`. Los miembros del oneof en el proto `StreamResponse`), la muestra SSE de la especificación usa `status_update` y `artifact_update` (JSON `statusUpdate`, `artifactUpdate`, y la página de streaming dice `statusUpdate` y `artifactUpdate`- FLAG (conflict), “`statusUpdate`, or `artifactUpdate`”. `[docs/whats-new-v1.md L457-L471; docs/whats-new-v1.md L667-L672; specification/a2a.proto L789-L802; docs/specification.md L1378-L1380; docs/topics/streaming-and-async.md L55]`
- FLAG (conflict), `index` y dice que `"index": 0` to `taskArtifactUpdate` tiene “`index` field indicates artifact position in task's artifacts array”. Los miembros del oneof en el proto `TaskArtifactUpdateEvent` y no `task_id`, `context_id`, `artifact`, `append`, `last_chunk`, `metadata`- FLAG (conflict), marcas de tiempo de Task. What's New dice `index`. `[docs/whats-new-v1.md L495; docs/whats-new-v1.md L504; specification/a2a.proto L308-L322]`
- FLAG (conflict), marcas de tiempo de Task. What's New dice “`createdAt` and `lastModified` timestamp fields added to Task object”; el proto `task.createdAt` y `task.lastModified` solo (la única marca de tiempo de la tarea es `Task` y no `id`, `context_id`, `status`, `artifacts`, `history`, `metadata`). La sección de marcas de tiempo de la especificación usa `TaskStatus.timestamp` solo como JSON de muestra. `createdAt` y `lastModified`- FLAG (conflict), campos de push-config. What's New enumera `[docs/whats-new-v1.md L86; docs/whats-new-v1.md L869-L870; specification/a2a.proto L167-L184; specification/a2a.proto L211-L219; docs/specification.md L1241-L1246]`
- FLAG (conflict), campos de push-config. What's New enumera `configId` y `createdAt`, y describe campos de petición separados `PushNotificationConfig`); y los mensajes de petición usan `task_id` y `config_id` de paginación. El fragmento de What's New usa `TaskPushNotificationConfig` y no `tenant`, `id`, `task_id`, `url`, `token`, `authentication` (no `createdAt`, mientras el proto usa `task_id` y `id`. `[docs/whats-new-v1.md L158; docs/whats-new-v1.md L189; docs/whats-new-v1.md L432-L433; specification/a2a.proto L468-L484; specification/a2a.proto L725-L745]`
- FLAG (conflict), `ListTasks`), y la especificación lo llama orientado a cursor `cursor`, `limit` y `response.nextCursor`. What's New también se contradice: dice que `page_size`, `page_token` y `next_page_token` (JSON `pageSize`, `pageToken`, `nextPageToken` fue “(via `pageToken`/`nextPageToken`)” en v0.3.0 y luego muestra un fragmento de v0.3.0 `tasks/list`- FLAG (conflict), dónde viven las extensiones. El fragmento de What's New lee “Operation unavailable.”; en v1.0 son `listTasks({ page: 1, perPage: 50 })`. `[docs/whats-new-v1.md L95; docs/whats-new-v1.md L700-L714; specification/a2a.proto L683-L691; specification/a2a.proto L706-L707; docs/specification.md L258]`
- FLAG (conflict), dónde viven las extensiones. El fragmento de What's New lee `agentCard.extensions` de nivel superior). `capabilities.extensions`- FLAG (conflict), flujos de OAuth "eliminados". What's New titula `extensions`). `[docs/whats-new-v1.md L856; specification/a2a.proto L411-L417]`
- FLAG (conflict), flujos de OAuth "eliminados". What's New titula “Removed Flows (Deprecated by OAuth BCP):” en los miembros `ImplicitOAuthFlow` y `PasswordOAuthFlow` con `[deprecated = true]`, di "deprecated y a evitar", no "desaparecidos". `oneof`- FLAG (conflict), tipo de contenido HTTP: véase 9.4 (`[docs/whats-new-v1.md L510-L513; specification/a2a.proto L573-L576]`
- FLAG (conflict), el campo que enumera requisitos de seguridad es `application/json` frente a `application/a2a+json`). `[docs/whats-new-v1.md L767; CHANGELOG.md L8]`
- FLAG (conflict), el campo que enumera requisitos de seguridad es `security_requirements` en varias páginas de la documentación y en la tarjeta de muestra de la especificación (sección 6.9). `security`- FLAG (conflict), el ejemplo de migración de Message en What's New no es JSON válido: la mitad de v1.0 termina con una coma tras `[specification/a2a.proto L383; docs/specification.md L2166]`
- FLAG (overstatement), marcas de tiempo. What's New dice que las marcas de tiempo son `"parts": [{"text": "Hello"}],`. `[docs/whats-new-v1.md L264-L268]`
- FLAG (overstatement), marcas de tiempo. What's New dice que las marcas de tiempo son “Now explicitly ISO 8601 UTC with millisecond precision (YYYY-MM-DDTHH:mm:ss.sssZ)” y permite omitir la parte fraccionaria. “Millisecond precision **SHOULD** be used where available”- FLAG (nivel de especificación, fuera de la documentación): el verbo REST para suscribirse. La especificación dice `[docs/whats-new-v1.md L217; docs/specification.md L1236; docs/specification.md L1254]`
- FLAG (nivel de especificación, fuera de la documentación): el verbo REST para suscribirse. La especificación dice `POST /tasks/{id}:subscribe`. Prefiere el proto, y marca la ambigüedad si el manual muestra rutas REST. `get: "/tasks/{id=*}:subscribe"`. Prefiere el proto, y marca la ambigüedad si el manual muestra rutas REST. `[docs/specification.md L1169; docs/specification.md L2795; specification/a2a.proto L76-L83]`
- FLAG (nivel de especificación, fuera de la documentación): la cabecera de la especificación todavía dice “Latest Released Version” is `1.0.0` aunque esta etiqueta es 1.0.1. `[docs/specification.md L3]`
- FLAG (nivel de especificación, fuera de la documentación): el propio apéndice de migración de la especificación confirma los nombres del wrapper de flujo de v1.0 como `statusUpdate` y `artifactUpdate`, pero da los discriminadores heredados como “"kind": "status-update"” y “"kind": "artifact-update"”, mientras What's New muestra el valor heredado como `"kind": "taskStatusUpdate"`. El repositorio no puede resolver qué grafía usó v0.3.0, así que no cita valores heredados `kind` en el manual. `[docs/specification.md L3496-L3501; docs/whats-new-v1.md L447; docs/whats-new-v1.md L480]`
- FLAG (nivel de especificación, fuera de la documentación): el apéndice de migración dice que el flag de tarjeta extendida se añadió como `AgentCapabilities.extended_agent_card` “(field 5)” y dice a los clientes que detecten la versión mediante “`protocolVersions` in the `AgentCard`”; el proto tiene el campo `extended_agent_card = 4`- FLAG (conflict), marcas de tiempo de Task. What's New dice `protocolVersions` (la versión vive en `AgentInterface.protocol_version`). Trata la prosa del apéndice como poco fiable y el proto como autoridad. `[docs/specification.md L3558; docs/specification.md L3509; specification/a2a.proto L419; specification/a2a.proto L351-L354]`

### 9.7 Registro: dónde la otra documentación todavía usa nombres anteriores a 1.0 (archivo por archivo)

- `docs/topics/what-is-a2a.md`: el diagrama de ciclo de vida (`/.well-known/agent-card` sin `.json`, `url`, `POST /sendMessage`, `POST /sendMessageStream` de nivel superior) y la prosa nombra `sendMessage` y `sendMessageStream`; también la expansión errónea de MCP. Véase 3.5 y 1.2. `[docs/topics/what-is-a2a.md L174; docs/topics/what-is-a2a.md L184; docs/topics/what-is-a2a.md L199-L200; docs/topics/what-is-a2a.md L207; docs/topics/what-is-a2a.md L30-L31]`
- `docs/topics/key-concepts.md`: “JSON-RPC 2.0 is used as the payload format for all requests and responses.” y las cadenas de rol “user” or “agent”. `[docs/topics/key-concepts.md L101; docs/topics/key-concepts.md L30; docs/topics/key-concepts.md L66]`
- `docs/topics/life-of-a-task.md`: nombres de estado en minúsculas en la prosa, el `artifact-name` y `"role": "user"` sin definir en ambas peticiones de ejemplo. `[docs/topics/life-of-a-task.md L12-L14; docs/topics/life-of-a-task.md L83-L85; docs/topics/life-of-a-task.md L127; docs/topics/life-of-a-task.md L147; docs/topics/life-of-a-task.md L202]`
- `docs/topics/streaming-and-async.md`: `SendStreamingMessageResponse`, nombres de estado en minúsculas y abreviados, y `PushNotificationConfig`. `[docs/topics/streaming-and-async.md L17; docs/topics/streaming-and-async.md L20; docs/topics/streaming-and-async.md L23; docs/topics/streaming-and-async.md L50-L53]`
- `docs/topics/agent-discovery.md`: Agent Card `url` y `schemes`. `[docs/topics/agent-discovery.md L10-L12]`
- `docs/topics/enterprise-ready.md`: `security`, con una excepción: ambos mensajes de usuario llevan `sessionId`, y la guía de TLS 1.2. `[docs/topics/enterprise-ready.md L22-L24; docs/topics/enterprise-ready.md L40; docs/topics/enterprise-ready.md L113]`
- `docs/topics/extensions.md`: `DataParts`, `working`, `tasks/search` en minúsculas, y un `url` de nivel superior en el Agent Card de ejemplo. `[docs/topics/extensions.md L30; docs/topics/extensions.md L33-L34; docs/topics/extensions.md L39; docs/topics/extensions.md L93]`
- `docs/topics/multi-tenancy.md`: `securitySchemes` y `security`. `[docs/topics/multi-tenancy.md L62-L63]`
- `README.md`: la línea de características clave “Standardized Communication” dice “JSON-RPC 2.0 over HTTP(S).” y una lista "What's next" anterior a v1.0 (“Investigate a `QuerySkill()` method for dynamically checking unsupported or unanticipated skills.”). Usa `docs/roadmap.md`, actualizado por última vez el 10 de marzo de 2026, en su lugar. `[README.md L84; README.md L112-L124; docs/roadmap.md L3]`
- `docs/tutorials/python/7-streaming-and-multiturn.md`: nombres que chocan con los tutoriales 4 a 6 y parecen la API más antigua del SDK (véase 3.7). `[docs/tutorials/python/7-streaming-and-multiturn.md L75-L92]`
- `docs/llms.txt`: usa snake_case del proto (`supported_interfaces`, `security_requirements`) y nombres de estado sin prefijo (“`SUBMITTED`, `WORKING`, `COMPLETED` (terminal)”); está bien como resumen pero no como fuente de grafías de campos JSON. `[docs/llms.txt L31; docs/llms.txt L34; docs/llms.txt L46]`

### 9.8 Payloads antes y después (literal de What's New)

- Migración de TaskStatus (las líneas `// v0.3.0` y `// v1.0` son comentarios dentro del bloque fuente). `[docs/whats-new-v1.md L226-L240]`

```json
// v0.3.0
{
  "status": {
    "state": "completed",
    "timestamp": "2024-03-15T10:15:00Z"
  }
}

// v1.0
{
  "status": {
    "state": "TASK_STATE_COMPLETED",
    "timestamp": "2024-03-15T10:15:00.000Z"
  }
}
```

- Migración de Message (fíjate en la coma final de la mitad de v1.0, que hace que el bloque fuente sea JSON inválido). `[docs/whats-new-v1.md L258-L268]`

```json
// v0.3.0
{
  "role": "user",
  "parts": [{"kind": "text", "text": "Hello"}]
}

// v1.0
{
  "role": "ROLE_USER",
  "parts": [{"text": "Hello"}],
}
```

- Estructura de Part en v0.3.0. `[docs/whats-new-v1.md L284-L303]`

```json
// Text example
{
  "kind": "text",
  "text": "Hello world"
}

// File example
{
  "kind": "file",
  "file": {
    "fileWithUri": "https://example.com/doc.pdf",
    "mimeType": "application/pdf"
  }
}

// Data example
{
  "kind": "data",
  "data": {"key": "value"}
}
```

- Estructura de Part en v1.0. `[docs/whats-new-v1.md L309-L333]`

```json
// Text example
{
  "text": "Hello world",
  "mediaType": "text/plain"
}

// File with URL example
{
  "url": "https://example.com/doc.pdf",
  "filename": "doc.pdf",
  "mediaType": "application/pdf"
}

// File with raw bytes example
{
  "raw": "base64encodedcontent==",
  "filename": "image.png",
  "mediaType": "image/png"
}

// Data example
{
  "data": {"key": "value"},
  "mediaType": "application/json"
}
```

- AgentCard en v0.3.0. `[docs/whats-new-v1.md L395-L401]`

```json
{
  "protocolVersion": "0.3",
  "url": "https://agent.example.com/a2a",
  "preferredTransport": "JSONRPC",
  "supportsAuthenticatedExtendedCard": true,
  "additionalInterfaces": [...]
}
```

- AgentCard en v1.0. `[docs/whats-new-v1.md L407-L419]`

```json
{
  "supportedInterfaces": [
    {
      "url": "https://agent.example.com/a2a",
      "protocolBinding": "JSONRPC",
      "protocolVersion": "1.0"
    }
  ],
  "capabilities": {
    "extendedAgentCard": true
  },
  "signatures": [...]
}
```

- Evento de estado, forma de v0.3.0. `[docs/whats-new-v1.md L446-L452]`

```json
{
  "kind": "taskStatusUpdate",
  "taskId": "...",
  "contextId": "...",
  "status": {...},
  "final": true
}
```

- Evento de estado, forma de v1.0 tal como la escribe What's New (el nombre del miembro del wrapper `taskStatusUpdate` choca con el proto; véase 9.6). `[docs/whats-new-v1.md L458-L464]`

```json
{
  "taskStatusUpdate": {
    "taskId": "...",
    "contextId": "...",
    "status": {...}
  }
}
```

- Evento de artefacto, forma de v0.3.0. `[docs/whats-new-v1.md L479-L484]`

```json
{
  "kind": "taskArtifactUpdate",
  "taskId": "...",
  "contextId": "...",
  "artifact": {...}
}
```

- Evento de artefacto, forma de v1.0 tal como la escribe What's New (el nombre del wrapper y `index` chocan ambos con el proto; véase 9.6). `[docs/whats-new-v1.md L490-L497]`

```json
{
  "taskArtifactUpdate": {
    "taskId": "...",
    "contextId": "...",
    "artifact": {...},
    "index": 0
  }
}
```

- Migración de error JSON-RPC. `[docs/whats-new-v1.md L774-L793]`

```json
// v0.3.0
"error": {
  "code": -32001,
  "message": "Task not found",
  "data": { "taskId": "123" }
}

// v1.0
"error": {
  "code": -32001,
  "message": "Task not found",
  "data": [
    {
      "@type": "type.googleapis.com/google.rpc.ErrorInfo",
      "reason": "TASK_NOT_FOUND",
      "domain": "a2a-protocol.org",
      "metadata": { "taskId": "123" }
    }
  ]
}
```

- Migración de error HTTP+JSON (la mitad de v1.0 muestra `Content-Type: application/json`; 1.0.1 prefiere después `application/a2a+json`, véase 9.4). `[docs/whats-new-v1.md L799-L827]`

```http
// v0.3.0 (Draft using RFC 9457)
HTTP/1.1 404 Not Found
Content-Type: application/problem+json

{
  "type": "https://a2a-protocol.org/errors/task-not-found",
  "title": "Task Not Found",
  "status": 404,
  "detail": "The specified task ID does not exist"
}

// v1.0
HTTP/1.1 404 Not Found
Content-Type: application/json

{
  "error": {
    "code": 404,
    "status": "NOT_FOUND",
    "message": "The specified task ID does not exist",
    "details": [
      {
        "@type": "type.googleapis.com/google.rpc.ErrorInfo",
        "reason": "TASK_NOT_FOUND",
        "domain": "a2a-protocol.org"
      }
    ]
  }
}
```

### 9.9 Consejos de migración en What's New

- Fase 1, capa de compatibilidad: “Add support for parsing both old and new discriminator patterns”, “Implement version detection based on protocol version”, “Support both Agent Card structures during transition”. `[docs/whats-new-v1.md L887-L891]`
- Fase 2, soporte dual: “Update all APIs to emit v1.0 format”, “Maintain backward compatibility readers for v0.3.0”, “Add A2A-Version header handling”, “Implement cursor-based pagination alongside legacy page-based”. `[docs/whats-new-v1.md L893-L898]`
- Fase 3, solo v1.0: “Deprecate v0.3.0 compatibility code”, “Remove legacy discriminator parsing”, “Remove page-based pagination”. `[docs/whats-new-v1.md L900-L904]`
- Estrategia de compatibilidad hacia atrás: “v1.0 introduces a formal approach to protocol versioning that enables SDK backward compatibility.” y “Clients negotiate version by selecting appropriate interface from Agent Card”. `[docs/whats-new-v1.md L909; docs/whats-new-v1.md L915]`
- Prioridades, críticas: “Update Part and streaming event parsing (discriminator pattern)”, “Update Agent Card parsing (structure changes)”, “Add A2A-Version header to all requests”. `[docs/whats-new-v1.md L957-L961]`
- Prioridades, altas: “Implement cursor-based pagination”, “Update enum value handling (state field)”, “Add return_immediately parameter support”. `[docs/whats-new-v1.md L963-L967]`
- CROSS-CHECK, las reglas del encabezado de versión: “Clients MUST send the `A2A-Version` header with each request to maintain compatibility after an agent upgrades to a new version of the protocol (except for 0.3 Clients - 0.3 will be assumed for empty header).” y “Agents MUST interpret empty value as 0.3 version.” `[docs/specification.md L712; docs/specification.md L739]`
- CROSS-CHECK, la lista completa de operaciones en v1.0 (11 operaciones), con nombres idénticos en JSON-RPC y gRPC: SendMessage, SendStreamingMessage, GetTask, ListTasks, CancelTask, SubscribeToTask, CreateTaskPushNotificationConfig, GetTaskPushNotificationConfig, ListTaskPushNotificationConfigs, DeleteTaskPushNotificationConfig, GetExtendedAgentCard. `[docs/specification.md L1164-L1174]`
- Post de lanzamiento sobre compatibilidad de SDK: “The official SDKs ensure v1.0 A2A agents work seamlessly with older versions.” `[docs/announcing-1.0.md L7]`

## 10. Gobernanza y hechos fechados

### 10.1 Quién gobierna el proyecto

- Órgano de gobierno: “The Agent2Agent project is governed by the Technical Steering Committee. The Committee has eight seats, each held by the following companies:” `[GOVERNANCE.md L3]`
- Las ocho empresas con asiento, en el orden enumerado: Google, Microsoft, Cisco, Amazon Web Services, Salesforce, ServiceNow, SAP, IBM Research. `[GOVERNANCE.md L5-L14]`
- Versión del post de lanzamiento del mismo hecho: “The protocol is guided by a technical steering committee with representatives from eight major technology companies.” y “The A2A Technical Steering Committee includes representatives from AWS, Cisco, Google, IBM Research, Microsoft, Salesforce, SAP, and ServiceNow.” `[docs/announcing-1.0.md L3; docs/announcing-1.0.md L51]`
- Relación con la Linux Foundation, redacción del repositorio: “The A2A Protocol is an open source project under the Linux Foundation, contributed by Google.” `[README.md L128]`
- Relación con la Linux Foundation, redacción de la documentación: “Originally developed by Google and now donated to the Linux Foundation, A2A provides the definitive common language for agent interoperability in a world where agents are built using diverse frameworks and by different vendors.” `[docs/index.md L18]`
- Relación con la Linux Foundation, archivo de resumen para LLM: “an open standard initiated by Google and donated to the Linux Foundation”. `[docs/llms.txt L3]`
- BRECHA DE FECHA: ninguno de los archivos anteriores, ni ningún otro archivo en esta etiqueta, dice cuándo ocurrió la donación ni cuándo se anunció el proyecto. `[docs/index.md L18; README.md L128; docs/llms.txt L3]`
- Rastro fechado de la tutela de la Linux Foundation dentro del árbol: la configuración del sitio lleva “Copyright 2026 The Linux Foundation. Licensed under the Apache License, Version 2.0.”, la configuración de docs del SDK de Python lista “The Linux Foundation” como autor con año de copyright 2026, el paquete del proto es `lf.a2a.v1`, y el texto de la licencia es Apache License Version 2.0, January 2004. `[mkdocs.yml L64; docs/sdk/python/conf.py L4-L5; specification/a2a.proto L3; LICENSE L2-L3]`
- Misión del proyecto: “The mission of the Project is to help AI agents across different ecosystems communicate with each other.” `[GOVERNANCE.md L18]`
- Supervisión técnica: “The Technical Steering Committee (the "TSC") will be responsible for all technical oversight of the open source Project.” `[GOVERNANCE.md L30]`
- Arranque frente a estado estable: el TSC decidirá una composición estable “to take effect from the date that is 18 months following the inception of the Project, or at such other point as determined by the TSC.” La fecha de inicio no se declara. `[GOVERNANCE.md L37]`
- Votación: “the voting members of the TSC will vote on a one vote per voting member basis.” con quórum “at least fifty percent of all voting members of the TSC to be present” y decisiones por “a majority vote of those in attendance, provided quorum is met.” `[GOVERNANCE.md L68-L70]`
- Miembros inactivos: “A voting member who has not attended a meeting of the TSC within the last six weeks (as measured by the LFX attendance tracking) shall be determined to be an inactive voting member.” `[GOVERNANCE.md L72]`
- Reuniones: “TSC Meetings are held on the Linux Foundation's meeting platform.” `[GOVERNANCE.md L75]`
- Dónde viven las decisiones: “our goal is that GitHub is the source of truth for significant project decisions.” y Discord se usa para el chat. `[GOVERNANCE.md L80-L82]`
- Propiedad del código: cada ruta del repositorio es propiedad de `@a2aproject/a2a-tsc`. `[.github/CODEOWNERS L7-L18]`
- Archivo de mantenedores: “This document lists the maintainers of various repositories within the project.” que cubre a2a-dotnet, a2a-go, a2a-java, a2a-js, a2a-python y a2a-samples (sin entrada de a2a-rs). `[MAINTAINERS.md L3; MAINTAINERS.md L7; MAINTAINERS.md L24; MAINTAINERS.md L33; MAINTAINERS.md L46; MAINTAINERS.md L51; MAINTAINERS.md L77]`
- Informes de seguridad: “To report a security issue, please use email <security@lists.a2aproject.org>.” `[SECURITY.md L3]`
- Licencia: la insignia del repositorio dice `License-Apache_2.0` y el README dice que “is licensed under the” Apache License 2.0. `[README.md L4; README.md L128]`

### 10.2 Fechas de lanzamiento (el CHANGELOG es el único registro fechado de lanzamientos en el árbol)

| Version | Date in CHANGELOG | Highlights recorded | Cite |
| :-- | :-- | :-- | :-- |
| 1.0.1 | 2026-05-26 | `application/a2a+json` preference, transcoding-related error fixes, TaskStatus values in the spec | `[CHANGELOG.md L3-L10]` |
| 1.0.0 | 2026-03-12 | first stable release; breaking changes listed in 9.3 and 9.4 | `[CHANGELOG.md L12-L32]` |
| 0.3.0 | 2025-07-30 | well-known file renamed to `agent-card.json`, extended-card method, mTLS, `signatures` | `[CHANGELOG.md L96-L109]` |
| 0.2.6 | 2025-07-17 | type fix and gRPC JSON-name fixes | `[CHANGELOG.md L122-L128]` |
| 0.2.5 | 2025-06-30 | required protocol version in the card, multiple push configs per task | `[CHANGELOG.md L130-L147]` |
| 0.2.4 | 2025-06-30 | multiple transport announcement in the card | `[CHANGELOG.md L149-L154]` |
| 0.2.3 | 2025-06-12 | gRPC annotation typo fixes | `[CHANGELOG.md L156-L161]` |
| 0.2.2 | 2025-06-09 | gRPC and REST definitions, extensions, `iconUrl` | `[CHANGELOG.md L163-L180]` |
| 0.2.1 | 2025-05-27 | extended-card boolean, `referenceTaskIds` | `[CHANGELOG.md L182-L187]` |

- La etiqueta misma: `v1.0.1` apunta al commit `3303592`, confirmado el 2026-05-28 06:34:16 -0500 (dos días después de la fecha del CHANGELOG para 1.0.1). `[CHANGELOG.md L3]`
- No existe entrada de CHANGELOG para 0.1.0 ni 0.2.0, aunque la cabecera de la especificación enumera versiones anteriores `0.3.0`, `0.2.6` y `0.1.0`. `[docs/specification.md L5-L9]`
- FLAG (stale): la cabecera de la especificación dice “Latest Released Version” es 1.0.0 aunque el árbol está en 1.0.1. `[docs/specification.md L3]`

### 10.3 Otros hechos fechados del árbol

- ADR-001, - ADR-001 se aceptó el 2025-11-18. `[adrs/adr-001-protojson-serialization.md L3-L5]`
- Roadmap: actualizado por última vez “March 10, 2026”. Los elementos a corto plazo incluyen publicar 1.0, continuar el soporte de extensiones y SDK, y el desarrollo liderado por la comunidad. `[docs/roadmap.md L3; docs/roadmap.md L5-L10]`
- Herramientas de validación del roadmap: “The community has launched two efforts to help with validation.” Los dos esfuerzos son el A2A Inspector y el A2A Protocol Technology Compatibility Kit (TCK). `[docs/roadmap.md L22]`
- Planes de gobernanza y comunidad del roadmap: “The TSC looks to streamline opportunities for contribution through” extensiones, ejemplos y participación; y “we are looking to accelerate the learning of the community by collecting and sharing the best practices and success stories that A2A enabled.” `[docs/roadmap.md L18; docs/roadmap.md L30]`
- El post de lanzamiento de v1.0 no lleva fecha dentro del archivo; la fecha del CHANGELOG para 1.0.0 es el mejor ancla dentro del árbol (2026-03-12). `[docs/announcing-1.0.md L3; CHANGELOG.md L12]`
- Las noticias de comunidad ponen solo día y mes, sin año: anuncio de AP2 “September 16”, post de extensiones “September 9”, "Demystifying Tasks vs Messages" “August 18”, post de evaluación de Vertex AI “August 7”, post "getting an upgrade" “July 26”. `[docs/community.md L11-L15]`
- Fechas legibles solo en las rutas de URL de la página de partners (las páginas enlazadas no se consultaron): SAP `news.sap.com/2025/04/...`, Microsoft `.../blog/2025/05/07/...`, y un blog de comunidad de LF AI & Data en `lfaidata.foundation/communityblog/2025/08/29/acp-joins-forces-with-a2a-under-the-linux-foundations-lf-ai-data/`. `[docs/partners.md L102; docs/partners.md L135; docs/partners.md L79]`
- IBM ACP: la página principal dice que fue “Incorporated into the A2A Protocol”, y la página de partners enlaza IBM Research con el post de LF AI & Data anterior. `[docs/index.md L128; docs/partners.md L79]`
- Año de copyright del build de docs: 2026. `[mkdocs.yml L64; docs/sdk/python/conf.py L4]`
- Curso recomendado: DeepLearning.AI, construido “in partnership with Google Cloud and IBM Research”. `[README.md L63]`

### 10.4 Lenguajes de SDK enumerados (la documentación no coincide consigo misma)

- Tabla de SDK oficiales: Python (`a2a-python`), Go (`a2a-go`), Java (`a2a-java`), JavaScript (`a2a-js`), C#/.NET (`a2a-dotnet`), Rust (`a2a-rs`), seis en total, todos bajo `github.com/a2aproject`. `[docs/sdk/index.md L5-L12]`
- Recuento del roadmap: “A2A Project currently hosts SDKs in six languages (Python, Go, JS, Java, .NET, and Rust).” `[docs/roadmap.md L26]`
- Lista de descargas de la página principal: cinco SDK (Python, JavaScript, Java, C#/.NET, Golang), sin Rust. `[docs/index.md L68-L78]`
- Lista de inicio del README: cinco SDK (Python, Go, JS, Java, .NET), sin Rust, con instalaciones `pip install a2a-sdk`, `go get github.com/a2aproject/a2a-go`, `npm install @a2a-js/sdk`, Java “using maven” y .NET `dotnet add package A2A`. `[README.md L94-L99]`
- Archivo de resumen para LLM: “Production-ready SDKs for Python, JS/TS, Java, Go, and .NET.” y su línea "Official SDKs" en la sección de estado de implementación enumera “Python (`a2a-sdk`), JS/TS (`@a2a-js/sdk`), Java, Go, C#/.NET.” `[docs/llms.txt L8; docs/llms.txt L80]`
- SDK comunitarios (no oficiales), cada uno con la versión de especificación que declama: Rust `tomtom215/a2a-rust` “A2A spec v1.0.0”; Rust `EmilLindfors/a2a-rs` “A2A spec v0.3.0”; Swift `tolgaki/a2a-client-swift` “A2A spec v1.0.0”; Elixir `actioncard/a2a-elixir` “A2A spec v0.2.0”. `[docs/community.md L74-L96]`
- Reglas de listado de SDK comunitarios: “Spec compliance, published package on standard registry, documentation, tests with CI, Apache 2.0 license, and active maintenance.” `[docs/community.md L101]`
- FLAG (conflict): la entrada oficial de Rust es `a2aproject/a2a-rs` mientras otro proyecto comunitario también se llama `a2a-rs` (`EmilLindfors/a2a-rs`); no los confundas. `[docs/sdk/index.md L12; docs/community.md L80-L84]`
- La documentación del SDK de Python se genera con Sphinx desde `docs/sdk/python`, y la página de Python solo redirige a la referencia de API. `[docs/README.md L27-L47; docs/sdk/python.md L1-L7]`
- Integraciones de frameworks que la página de comunidad lista como integradas: ADK, Agno, AG2, BeeAI Framework, CrewAI, Hector, LangGraph, LiteLLM, Microsoft... `[docs/community.md L55-L68]`

### 10.5 Afirmaciones sobre partners

- Encuadre de la página: “Below is a list of partners (and a link to their A2A announcement or blog post, if available) who are part of the A2A community and are helping build, codify, and adopt A2A as the standard protocol for AI agents to communicate and collaborate effectively with each other and with users.” `[docs/partners.md L3-L6]`
- En la página de partners ni en ningún README, home, anuncio, comunidad, roadmap o gobernanza aparece un número de partners ni una fecha "as of". `[docs/partners.md L1-L6; docs/index.md L14-L18; docs/announcing-1.0.md L3]`
- Recuento de entradas de la lista en la página, calculado contando las líneas `- [`: 166 entradas, desde “A2A Net” to “zyprova”. Es un número calculado, no una afirmación que haga la documentación, y la página no lleva fecha. `[docs/partners.md L8; docs/partners.md L173]`
- Los únicos recuentos de organizaciones que se declaran en el árbol son los ocho asientos del TSC. `[GOVERNANCE.md L3; docs/announcing-1.0.md L3]`
- Programa de partners (una oferta aparte, sin fecha): “Google Cloud customers can join our partner program via this” formulario. `[README.md L110]`

## 11. ADRs

- Inventario: existe exactamente un registro de decisión en esta etiqueta, `adr-001-protojson-serialization.md`, más `adr-template.md`; el campo de estado de la plantilla ofrece “[Proposed | Accepted | Deprecated | Superseded]”. `[adrs/adr-001-protojson-serialization.md L1; adrs/adr-template.md L1-L3]`
- ADR-001, "Leverage ProtoJSON Specification for JSON Serialization". Estado Accepted, fechado el 2025-11-18, decidido por el Technical Steering... “implementers could create incompatible JSON representations, leading to interoperability issues across different A2A implementations.” Las opciones eran ProtoJSON frente a reglas de transformación explícitas en la especificación, y la decisión es: “The TSC has decided to leverage the ProtoJSON specification as the normative approach to serializing JSON based on the proto definition referenced by the specification.” Se tomó “with some reservation” y es explícitamente reversible: “the decision is reversible if we identify significant issues during implementation, at which point we can duplicate the ProtoJSON conventions in the A2A specification where applicable and describe differences as needed.” `[adrs/adr-001-protojson-serialization.md L1-L36]`
- ADR-001, - Las consecuencias positivas de ADR-001 incluyen “Wide ecosystem support with mature libraries across multiple languages” y “Removes the need to define data type handling rules for dates and numbers in the A2A specification”. `[adrs/adr-001-protojson-serialization.md L43; adrs/adr-001-protojson-serialization.md L48]`
- ADR-001, - Las consecuencias negativas de ADR-001 incluyen la ruptura del enum (“This decision will result in breaking changes to existing JSON payloads, specifically relating to the casing of enum values (ProtoJSON uses SCREAMING_SNAKE_CASE for enums)”), sin ida y vuelta de valores desconocidos (“We will not be able to roundtrip unknown values because ProtoJSON doesn't support preserving unknown fields in the JSON representation”), “Developers are not used to seeing enum values in SCREAMING_SNAKE_CASE in JSON, which may lead to confusion or errors during implementation”, “Enums require a "unspecified" value even when they are only used for required fields to meet Proto best practices.”, y nombres de campo incómodos (“Certain field names need to have less than optimal names to avoid conflicts with proto keywords. e.g. message.”). `[adrs/adr-001-protojson-serialization.md L52-L58]`
- ADR-001, - Guía de cierre de ADR-001: “Implementers should be aware that the enum casing change is the most visible breaking change and should plan accordingly for version transitions.” `[adrs/adr-001-protojson-serialization.md L73]`
- Dónde aparece la decisión: la lista de cambios incompatibles de 1.0.0 dice “Align enum format with ADR-001 ProtoJSON specification”, la especificación enuncia las reglas de enum y camelCase con un puntero al ADR, y What's New cita el cumplimiento de ProtoJSON como motivo de la... `[CHANGELOG.md L23; docs/specification.md L1213-L1222; docs/whats-new-v1.md L20]`

## 12. Candidatos a glosario (40 términos, con las definiciones de la propia documentación)

- **A2A protocol**: “The A2A protocol is an open standard that enables seamless communication and collaboration between AI agents.” `[docs/topics/what-is-a2a.md L3-L4]`
- **Agent**: “Agents are autonomous problem-solvers that act independently within their environment.” `[docs/topics/what-is-a2a.md L6-L7]`
- **User**: “The end user, which can be a human operator or an automated service.” `[docs/topics/key-concepts.md L11-L12]`
- **A2A Client (Client Agent)**: “An application, service, or another AI agent that acts on behalf of the user.” `[docs/topics/key-concepts.md L14-L15]`
- **A2A Server (Remote Agent)**: “An AI agent or an agentic system that exposes an HTTP endpoint implementing the A2A protocol.” `[docs/topics/key-concepts.md L17-L18]`
- **Opaque execution**: “Agents collaborate effectively without exposing their internal logic, memory, or proprietary tools.” `[docs/topics/what-is-a2a.md L130-L131]`
- **Agent Card**: “A JSON metadata document describing an agent's identity, capabilities, endpoint, skills, and authentication requirements.” `[docs/topics/key-concepts.md L28]`
- **Agent Skill**: una `AgentSkill` “describes a specific capability or function the agent can perform. It's a building block that tells clients what kinds of tasks the agent is good for.” `[docs/tutorials/python/3-agent-skills-and-card.md L9]`
- **Task**: “A stateful unit of work initiated by an agent, with a unique ID and defined lifecycle.” `[docs/topics/key-concepts.md L29]`
- **Message**: “A single turn of communication between a client and an agent, containing content and a role ("user" or "agent").” `[docs/topics/key-concepts.md L30]`
- **Part**: “The fundamental content container used within Messages and Artifacts.” `[docs/topics/key-concepts.md L31]`
- **Artifact**: “A tangible output generated by an agent during a task (for example, a document, image, or structured data).” `[docs/topics/key-concepts.md L32]`
- **Context (`contextId`)**: “A server-generated identifier that can be used to logically group multiple related `Task` objects, providing context across a series of interactions.” `[docs/topics/key-concepts.md L100]`
- **`taskId` y `referenceTaskIds`**: “Clients optionally attach the `taskId` to a subsequent message to indicate that it continues that specific task.” y “Clients further hint the agent by providing references to the original task using `referenceTaskIds` in the `Message` object.” `[docs/topics/life-of-a-task.md L27-L28; docs/topics/life-of-a-task.md L76-L78]`
- **Estados interrumpidos y terminales**: una tarea corre hasta “an interrupted state (e.g., `input-required`, `auth-required`) or a terminal state (e.g., `completed`, `canceled`, `rejected`, `failed`)”. `[docs/topics/life-of-a-task.md L12-L14]`
- **Inmutabilidad de la tarea**: “Once a task reaches a terminal state (completed, canceled, rejected, or failed), it cannot restart.” `[docs/topics/life-of-a-task.md L83-L84]`
- **Arquetipos de agente**: un agente solo de mensajes “Always respond with `Message` objects.”, un agente generador de tareas “Always respond with `Task` objects, even for responses, which are then modeled as completed tasks.”, y un agente híbrido “Generate both `Message` and `Task` objects.” `[docs/topics/life-of-a-task.md L52-L53; docs/topics/life-of-a-task.md L56-L57; docs/topics/life-of-a-task.md L62]`
- **Polling**: “Clients send a request and the server responds. For long-running tasks, the client periodically polls the server for updates.” `[docs/topics/key-concepts.md L41-L43]`
- **Streaming (SSE)**: “Clients initiate a stream to receive real-time, incremental results or status updates from the server over an open HTTP connection.” `[docs/topics/key-concepts.md L44-L46]`
- **Push notification**: “the server can actively send asynchronous notifications to a client-provided webhook when significant task updates occur.” `[docs/topics/key-concepts.md L47-L49]`
- **Stream events**: `TaskStatusUpdateEvent` “Communicates changes in the task's lifecycle state”; `TaskArtifactUpdateEvent` “Delivers new or updated Artifacts generated by the task.” `[docs/topics/streaming-and-async.md L20; docs/topics/streaming-and-async.md L21]`
- **StreamResponse**: “The payload contains one of: `task`, `message`, `statusUpdate`, or `artifactUpdate`.” `[docs/topics/streaming-and-async.md L55]`
- **Servicio de notificaciones push del lado del cliente**: la configuración push `url` “points to a client-side Push Notification Service. This service is responsible for receiving the HTTP POST notification from the A2A Server.” `[docs/topics/streaming-and-async.md L75]`
- **Well-known URI**: “hosting it at a standardized, `well-known` URI on their domain.” `[docs/topics/agent-discovery.md L25]`
- **Curated registry**: “An intermediary service (the registry) maintains a collection of Agent Cards.” `[docs/topics/agent-discovery.md L45]`
- **Direct configuration**: “Client applications utilize hardcoded details, configuration files, environment variables, or proprietary APIs for discovery.” `[docs/topics/agent-discovery.md L65]`
- **Extended Agent Card**: recomendado “for sensitive information or for serving a more detailed version of the card.” `[docs/topics/agent-discovery.md L84]`
- **Extension**: “Extensions are identified by a URI and defined by their own specification.” `[docs/topics/extensions.md L12-L13]`
- **Required extension**: “When an Agent Card declares an extension as `required: true`, it signals to clients that some aspect of the extension impacts how requests are structured or processed, and that the client must abide by it.” `[docs/topics/extensions.md L126-L128]`
- **`A2A-Extensions` enviar ese encabezado para activarla. “A client requests extension activation by including the `A2A-Extensions` header in the HTTP request to the agent.” `[docs/topics/extensions.md L162-L163]`
- **Protocol binding**: “The A2A protocol ships with three standard bindings (JSON-RPC, gRPC, and HTTP+JSON/REST)”. `[docs/topics/custom-protocol-bindings.md L3-L4]`
- **Custom protocol binding**: “Custom protocol bindings let implementers expose A2A operations over additional transport mechanisms not covered by the standard set.” `[docs/topics/custom-protocol-bindings.md L4-L6]`
- **Service parameters**: “Service parameters are key-value pairs used to carry horizontally applicable context such as tracing identifiers or authentication hints.” `[docs/topics/custom-protocol-bindings.md L70-L72]`
- **Tenant**: “This is an **opaque string** whose value is defined entirely by the server operator; the protocol does not impose any format or semantics on it.” `[docs/topics/multi-tenancy.md L75-L78]`
- **`supportedInterfaces`**: “Each entry identifies the transport by URI, the endpoint URL, and the A2A protocol version it implements.” `[docs/topics/custom-protocol-bindings.md L18-L19]`
- **ProtoJSON**: “The TSC has decided to leverage the ProtoJSON specification as the normative approach to serializing JSON based on the proto definition referenced by the specification.” `[adrs/adr-001-protojson-serialization.md L34]`
- **Technical Steering Committee (TSC)**: “The Agent2Agent project is governed by the Technical Steering Committee.” `[GOVERNANCE.md L3]`
- **MCP (Model Context Protocol)**: “The Model Context Protocol (MCP) defines how an AI agent interacts with and utilizes individual tools and resources, such as a database or an API.” `[docs/topics/a2a-and-mcp.md L10]`
- **In-task (secondary) authentication**: “the A2A server indicates to the client that more information is needed.” `[docs/topics/enterprise-ready.md L58-L59]`
- **`A2A-Version` encabezado**: What's New lo enumera entre los “More explicit service parameter handling (A2A-Version, A2A-Extensions headers)”, y la especificación exige que “Clients MUST send the `A2A-Version` header with each request”. `[docs/whats-new-v1.md L30; docs/specification.md L712]`
