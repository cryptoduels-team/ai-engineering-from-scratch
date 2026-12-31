# Protocolos de comunicación

> Los agentes que no hablan el mismo idioma no son un equipo. Son extraños gritando al vacío.

**Tipo:** Construir
**Lenguajes:** TypeScript
**Prerrequisitos:** Fase 14 (Agent Engineering), Lección 16.01 (Why Multi-Agent)
**Tiempo:** ~120 minutes

## Objetivos de aprendizaje

- Implementar el descubrimiento e invocación de herramientas MCP para que los agentes puedan usar herramientas expuestas por servidores externos
- Construir una Agent Card A2A y un endpoint de tareas que permita a un agente delegar trabajo a otro a través de HTTP
- Comparar MCP (acceso a herramientas), A2A (agente a agente), ACP (auditoría empresarial) y ANP (confianza descentralizada), y explicar qué protocolo resuelve qué problema
- Conectar varios protocolos en un único sistema donde los agentes descubren herramientas vía MCP y delegan tareas vía A2A

## El problema

Divides tu sistema en múltiples agentes. Un investigador, un programador, un revisor. Son excelentes en sus trabajos individuales. Pero ahora necesitas que realmente se comuniquen entre ellos.

Tu primer intento es obvio: pasar cadenas de un lado a otro. El investigador devuelve un blob de texto, el programador lo interpreta como puede. Funciona hasta que el programador malinterpreta un resumen de investigación, o dos agentes entran en interbloqueo esperándose mutuamente, o necesitas que agentes construidos por equipos distintos colaboren. De repente, "solo pasar cadenas" se derrumba.

Este es el problema del protocolo de comunicación. Sin un contrato compartido sobre cómo los agentes intercambian información, los sistemas multiagente son frágiles, no auditables e imposibles de escalar más allá de un puñado de agentes que escribiste personalmente.

El ecosistema de IA ha respondido con cuatro protocolos, cada uno resolviendo una porción distinta del problema:

- **MCP** para acceso a herramientas
- **A2A** para colaboración agente a agente
- **ACP** para auditabilidad empresarial
- **ANP** para identidad y confianza descentralizada

Esta lección va a fondo. Leerás formatos de cable reales de cada especificación, construirás implementaciones funcionales y conectarás los cuatro en un sistema unificado.

## El concepto

### El panorama de protocolos

Piensa en estos cuatro protocolos como capas, cada una abordando una pregunta distinta:

```mermaid
flowchart TD
  ANP["ANP: ¿Cómo confían los agentes entre desconocidos?<br/>Identidad descentralizada (DID), E2EE, metaprotocolo"]
  A2A["A2A: ¿Cómo colaboran los agentes en objetivos?<br/>Agent Cards, ciclo de vida de tareas, streaming, negociación"]
  ACP["ACP: ¿Cómo hablan los agentes en sistemas auditables?<br/>Runs, metadatos de trayectoria, continuidad de sesión"]
  MCP["MCP: ¿Cómo usa un agente una herramienta?<br/>Descubrimiento de herramientas, ejecución, compartir contexto"]

  style ANP fill:#f3e8ff,stroke:#7c3aed
  style A2A fill:#dbeafe,stroke:#2563eb
  style ACP fill:#fef3c7,stroke:#d97706
  style MCP fill:#d1fae5,stroke:#059669
```

No son competidores. Resuelven problemas distintos a distintos niveles.

### MCP (repaso)

MCP se cubre en profundidad en la Fase 13. Repaso rápido: MCP estandariza cómo un LLM se conecta a herramientas externas y fuentes de datos. Es un protocolo **cliente-servidor** en el que el agente (cliente) descubre y llama a las herramientas que expone un servidor.

```mermaid
sequenceDiagram
    participant Agent as Agente (cliente)
    participant MCP1 as Servidor MCP<br/>(base de datos, API, archivos)

    Agent->>MCP1: listar herramientas
    MCP1-->>Agent: definiciones de herramientas
    Agent->>MCP1: llamar a la herramienta X
    MCP1-->>Agent: resultado
```

MCP es comunicación **agente-a-herramienta**. No ayuda a que los agentes hablen entre ellos.

### A2A (Agent2Agent Protocol)

**Creado por:** Google (ahora bajo la Linux Foundation como `lf.a2a.v1`)
**Versión de la especificación:** 1.0.1
**Problema:** ¿Cómo colaboran, negocian y delegan tareas entre sí los agentes autónomos?

A2A es el protocolo de **colaboración entre pares de agentes**. Mientras MCP conecta un agente con herramientas, A2A conecta un agente con otros agentes. Cada agente publica una **Agent Card** en una URL well-known, y otros agentes la descubren, negocian con ella y le delegan tareas.

#### Cómo funciona A2A

```mermaid
sequenceDiagram
    participant Client as Agente cliente
    participant Remote as Agente remoto

    Client->>Remote: GET /.well-known/agent-card.json
    Remote-->>Client: Agent Card (habilidades, modos, seguridad)

    Client->>Remote: POST /message:send (returnImmediately)
    Remote-->>Client: Tarea (TASK_STATE_SUBMITTED o TASK_STATE_WORKING)

    alt Sondeo
        Client->>Remote: GET /tasks/{id}
        Remote-->>Client: Estado de la tarea + artefactos
    else Streaming
        Client->>Remote: POST /message:stream
        Remote-->>Client: SSE: statusUpdate
        Remote-->>Client: SSE: artifactUpdate
        Remote-->>Client: SSE: statusUpdate TASK_STATE_COMPLETED, el stream se cierra
    end
```

#### La Agent Card real

Esto es lo que realmente parece una Agent Card de A2A en producción. Se sirve en `GET /.well-known/agent-card.json`:

```json
{
  "name": "Research Agent",
  "description": "Searches documentation and summarizes findings",
  "version": "1.0.0",
  "supportedInterfaces": [
    {
      "url": "https://research-agent.example.com/a2a/v1",
      "protocolBinding": "JSONRPC",
      "protocolVersion": "1.0"
    },
    {
      "url": "https://research-agent.example.com/a2a/rest",
      "protocolBinding": "HTTP+JSON",
      "protocolVersion": "1.0"
    }
  ],
  "provider": {
    "organization": "Your Company",
    "url": "https://example.com"
  },
  "capabilities": {
    "streaming": true,
    "pushNotifications": false
  },
  "defaultInputModes": ["text/plain", "application/json"],
  "defaultOutputModes": ["text/plain", "application/json"],
  "skills": [
    {
      "id": "web-research",
      "name": "Web Research",
      "description": "Searches the web and synthesizes findings",
      "tags": ["research", "search", "summarization"],
      "examples": ["Research the latest changes in React 19"]
    },
    {
      "id": "doc-analysis",
      "name": "Documentation Analysis",
      "description": "Reads and analyzes technical documentation",
      "tags": ["docs", "analysis"],
      "inputModes": ["text/plain", "application/pdf"],
      "outputModes": ["application/json"]
    }
  ],
  "securitySchemes": {
    "bearer": {
      "httpAuthSecurityScheme": {
        "scheme": "Bearer",
        "bearerFormat": "JWT"
      }
    }
  },
  "securityRequirements": [{ "schemes": { "bearer": { "list": [] } } }]
}
```

Puntos clave a observar:
- **Skills**: lo que un agente puede hacer. Cada una tiene un ID, etiquetas y tipos MIME de entrada/salida soportados. Así es como un agente cliente decide si este agente remoto puede manejar su solicitud.
- **supportedInterfaces** lista múltiples bindings de protocolo. Un solo agente puede hablar JSON-RPC, REST y gRPC simultáneamente.
- **Security** está integrada en la tarjeta: `securitySchemes` nombra cada esquema y `securityRequirements` indica cuáles aplican. El cliente sabe qué autenticación necesita antes de hacer una sola solicitud.

#### Ciclo de vida de las tareas

Las tareas son la unidad de trabajo central en A2A. Pasan por estados definidos (el diagrama omite el prefijo `TASK_STATE_` que todo estado lleva en el cable):

```mermaid
stateDiagram-v2
    [*] --> SUBMITTED
    SUBMITTED --> WORKING
    WORKING --> INPUT_REQUIRED: necesita más información
    INPUT_REQUIRED --> WORKING: el cliente envía datos
    WORKING --> COMPLETED: éxito
    WORKING --> FAILED: error
    WORKING --> CANCELED: el cliente cancela
    SUBMITTED --> REJECTED: el agente la rechaza

    COMPLETED --> [*]
    FAILED --> [*]
    CANCELED --> [*]
    REJECTED --> [*]

    note right of COMPLETED
        Los estados terminales son inmutables.
        Los seguimientos crean tareas nuevas
        dentro del mismo contextId.
    end note
```

Los 8 estados (la especificación también define `UNSPECIFIED` como centinela, omitido aquí):

| Estado | ¿Terminal? | Significado |
|---|---|---|
| `TASK_STATE_SUBMITTED` | No | Confirmada, aún no en procesamiento |
| `TASK_STATE_WORKING` | No | En procesamiento activo |
| `TASK_STATE_INPUT_REQUIRED` | No | El agente necesita más información del cliente |
| `TASK_STATE_AUTH_REQUIRED` | No | Se requiere autenticación |
| `TASK_STATE_COMPLETED` | Sí | Finalizada con éxito |
| `TASK_STATE_FAILED` | Sí | Finalizada con error |
| `TASK_STATE_CANCELED` | Sí | Cancelada antes de completarse |
| `TASK_STATE_REJECTED` | Sí | El agente rechazó la tarea |

Una vez que una tarea alcanza un estado terminal, es inmutable. No se aceptan más mensajes. Los seguimientos crean una nueva tarea dentro del mismo `contextId`.

#### Formato de cable

A2A usa JSON-RPC 2.0. Así se ve un intercambio de mensajes real:

**El cliente envía un mensaje:**
```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "SendMessage",
  "params": {
    "message": {
      "messageId": "msg-001",
      "role": "ROLE_USER",
      "parts": [{ "text": "Research React 19 compiler features" }]
    },
    "configuration": {
      "acceptedOutputModes": ["text/plain", "application/json"],
      "historyLength": 10
    }
  }
}
```

**El agente responde con una tarea:**
```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "result": {
    "task": {
      "id": "task-abc-123",
      "contextId": "ctx-xyz-789",
      "status": {
        "state": "TASK_STATE_COMPLETED",
        "timestamp": "2026-03-27T10:30:00Z"
      },
      "artifacts": [
        {
          "artifactId": "art-001",
          "name": "research-results",
          "parts": [{
            "data": {
              "findings": [
                "React 19 compiler auto-memoizes components",
                "No more manual useMemo/useCallback needed",
                "Compiler runs at build time, not runtime"
              ]
            },
            "mediaType": "application/json"
          }]
        }
      ]
    }
  }
}
```

**Streaming vía SSE:**
```text
POST /message:stream HTTP/1.1
Content-Type: application/a2a+json
A2A-Version: 1.0

data: {"task":{"id":"task-123","contextId":"ctx-123","status":{"state":"TASK_STATE_WORKING"}}}

data: {"statusUpdate":{"taskId":"task-123","contextId":"ctx-123","status":{"state":"TASK_STATE_WORKING","message":{"messageId":"msg-002","role":"ROLE_AGENT","parts":[{"text":"Searching documentation..."}]}}}}

data: {"artifactUpdate":{"taskId":"task-123","contextId":"ctx-123","artifact":{"artifactId":"art-1","parts":[{"text":"partial findings..."}]},"append":true,"lastChunk":false}}

data: {"statusUpdate":{"taskId":"task-123","contextId":"ctx-123","status":{"state":"TASK_STATE_COMPLETED"}}}
```

### ACP (Agent Communication Protocol)

**Creado por:** IBM / BeeAI
**Versión de la especificación:** 0.2.0 (OpenAPI 3.1.1)
**Estado:** Fusionándose en A2A bajo la Linux Foundation
**Problema:** ¿Cómo se comunican los agentes con auditabilidad total, continuidad de sesión y seguimiento de trayectoria?

ACP es el **protocolo empresarial**. Al contrario de lo que afirman muchos resúmenes, ACP **no** usa JSON-LD. Es una API REST/JSON sencilla definida vía OpenAPI. Lo que la hace especial es **TrajectoryMetadata**: cada respuesta del agente puede llevar un registro detallado de los pasos de razonamiento y las llamadas a herramientas que la produjeron.

```mermaid
sequenceDiagram
    participant Client
    participant ACP as ACP Agent
    participant Audit as Registro de auditoría

    Client->>ACP: POST /runs (mode: sync)
    ACP->>ACP: Procesar solicitud...
    ACP->>Audit: Registrar trayectoria:<br/>razonamiento + llamadas a herramientas
    ACP-->>Client: Respuesta + TrajectoryMetadata
    Note over Audit: Cada paso registrado:<br/>tool_name, tool_input,<br/>tool_output, razonamiento
```

#### Descubrimiento de agentes en ACP

ACP define cuatro métodos de descubrimiento:

```mermaid
graph LR
    A[Descubrimiento de agentes] --> B["Runtime<br/>GET /agents"]
    A --> C["Leer<br/>.well-known/agent.yml"]
    A --> D["Registro<br/>Catálogo centralizado"]
    A --> E["Embebido<br/>Etiquetas de contenedor"]

    style B fill:#dbeafe,stroke:#2563eb
    style C fill:#d1fae5,stroke:#059669
    style D fill:#fef3c7,stroke:#d97706
    style E fill:#f3e8ff,stroke:#7c3aed
```

El **AgentManifest** es más simple que la Agent Card de A2A:

```json
{
  "name": "summarizer",
  "description": "Summarizes documents with source citations",
  "input_content_types": ["text/plain", "application/pdf"],
  "output_content_types": ["text/plain", "application/json"],
  "metadata": {
    "tags": ["summarization", "RAG"],
    "framework": "BeeAI",
    "capabilities": [
      {
        "name": "Document Summarization",
        "description": "Condenses long documents into key points"
      }
    ],
    "recommended_models": ["llama3.3:70b-instruct-fp16"],
    "license": "Apache-2.0",
    "programming_language": "Python"
  }
}
```

#### Ciclo de vida de los Runs

ACP usa "Runs" en lugar de "Tasks". Un Run es una ejecución de agente con tres modos:

| Modo | Comportamiento |
|---|---|
| `sync` | Bloqueante. La respuesta contiene el resultado completo. |
| `async` | Devuelve 202 inmediatamente. Consulta `GET /runs/{id}` para ver el estado. |
| `stream` | Stream SSE. Los eventos se disparan mientras el agente trabaja. |

```mermaid
stateDiagram-v2
    [*] --> created
    created --> in_progress
    in_progress --> completed: éxito
    in_progress --> failed: error
    in_progress --> awaiting: necesita entrada
    awaiting --> in_progress: el cliente reanuda
    in_progress --> cancelling: solicitud de cancelación
    cancelling --> cancelled

    completed --> [*]
    failed --> [*]
    cancelled --> [*]
```

#### TrajectoryMetadata (el rastro de auditoría)

Este es el diferenciador clave de ACP. Cada parte del mensaje puede incluir metadatos que muestran exactamente qué hizo el agente:

```json
{
  "role": "agent/researcher",
  "parts": [
    {
      "content_type": "text/plain",
      "content": "The weather in San Francisco is 72F and sunny.",
      "metadata": {
        "kind": "trajectory",
        "message": "I need to check the weather for this location",
        "tool_name": "weather_api",
        "tool_input": { "location": "San Francisco, CA" },
        "tool_output": { "temperature": 72, "condition": "sunny" }
      }
    }
  ]
}
```

Para las industrias reguladas esto es oro. Cada respuesta viene con una cadena de razonamiento demostrable: qué herramientas se llamaron, qué entradas se usaron, qué salidas se recibieron. Sin caja negra.

ACP también soporta **CitationMetadata** para la atribución de fuentes:

```json
{
  "kind": "citation",
  "start_index": 0,
  "end_index": 47,
  "url": "https://weather.gov/sf",
  "title": "NWS San Francisco Forecast"
}
```

### ANP (Agent Network Protocol)

**Creado por:** Comunidad de código abierto (fundada por GaoWei Chang)
**Repo:** [github.com/agent-network-protocol/AgentNetworkProtocol](https://github.com/agent-network-protocol/AgentNetworkProtocol)
**Problema:** ¿Cómo confían entre sí agentes de diferentes organizaciones sin una autoridad central?

ANP es el **protocolo de identidad descentralizada**. Construye confianza usando W3C Decentralized Identifiers (DIDs) y cifrado de extremo a extremo. A diferencia de A2A, donde descubres agentes a través de endpoints conocidos, ANP permite a los agentes demostrar su identidad criptográficamente.

ANP tiene tres capas:

```mermaid
graph TB
    subgraph Layer3["Capa 3: Protocolo de aplicación"]
        AD[Documentos de descripción de agente]
        DISC[Endpoints de descubrimiento]
    end
    subgraph Layer2["Capa 2: Metaprotocolo"]
        NEG[Negociación de protocolo asistida por IA]
        CODE[Generación dinámica de código]
    end
    subgraph Layer1["Capa 1: Identidad y comunicación segura"]
        DID["did:wba (W3C DID)"]
        HPKE[HPKE E2EE - RFC 9180]
        SIG[Verificación de firma]
    end

    Layer3 --> Layer2
    Layer2 --> Layer1

    style Layer1 fill:#d1fae5,stroke:#059669
    style Layer2 fill:#dbeafe,stroke:#2563eb
    style Layer3 fill:#f3e8ff,stroke:#7c3aed
```

#### Documentos DID (estructura real)

ANP usa un método DID personalizado llamado `did:wba` (Web-Based Agent). El DID `did:wba:example.com:user:alice` resuelve a `https://example.com/user/alice/did.json`:

```json
{
  "@context": [
    "https://www.w3.org/ns/did/v1",
    "https://w3id.org/security/suites/jws-2020/v1",
    "https://w3id.org/security/suites/secp256k1-2019/v1"
  ],
  "id": "did:wba:example.com:user:alice",
  "verificationMethod": [
    {
      "id": "did:wba:example.com:user:alice#key-1",
      "type": "EcdsaSecp256k1VerificationKey2019",
      "controller": "did:wba:example.com:user:alice",
      "publicKeyJwk": {
        "crv": "secp256k1",
        "x": "NtngWpJUr-rlNNbs0u-Aa8e16OwSJu6UiFf0Rdo1oJ4",
        "y": "qN1jKupJlFsPFc1UkWinqljv4YE0mq_Ickwnjgasvmo",
        "kty": "EC"
      }
    },
    {
      "id": "did:wba:example.com:user:alice#key-x25519-1",
      "type": "X25519KeyAgreementKey2019",
      "controller": "did:wba:example.com:user:alice",
      "publicKeyMultibase": "z9hFgmPVfmBZwRvFEyniQDBkz9LmV7gDEqytWyGZLmDXE"
    }
  ],
  "authentication": [
    "did:wba:example.com:user:alice#key-1"
  ],
  "keyAgreement": [
    "did:wba:example.com:user:alice#key-x25519-1"
  ],
  "humanAuthorization": [
    "did:wba:example.com:user:alice#key-1"
  ],
  "service": [
    {
      "id": "did:wba:example.com:user:alice#agent-description",
      "type": "AgentDescription",
      "serviceEndpoint": "https://example.com/agents/alice/ad.json"
    }
  ]
}
```

Puntos clave a observar:
- La **separación de claves** se aplica estrictamente. Las claves de firma (secp256k1) están separadas de las claves de cifrado (X25519).
- **`humanAuthorization`** es exclusivo de ANP. Estas claves requieren aprobación humana explícita (biometría, contraseña, HSM) antes de su uso. Operaciones de alto riesgo, como transferencias de fondos, pasan por esta vía.
- Las claves **`keyAgreement`** se usan para el cifrado de extremo a extremo HPKE (RFC 9180).
- La sección **service** enlaza al documento Agent Description.

#### Cómo funciona la confianza en ANP

ANP **no** usa una web de confianza ni un grafo de endosos. La confianza es bilateral y se verifica en cada interacción:

```mermaid
sequenceDiagram
    participant A as Agent A
    participant Domain as Dominio del agente A
    participant B as Agente B

    A->>B: Solicitud HTTP + DID + firma
    B->>Domain: Obtener documento DID (HTTPS)
    Domain-->>B: Documento DID + clave pública
    B->>B: Verificar firma con clave pública
    B-->>A: Emitir token de acceso
    A->>B: Las solicitudes siguientes usan el token
    Note over A,B: Confianza = verificación de dominio TLS<br/>+ verificación de firma DID<br/>+ principio de mínima confianza
```

La confianza proviene de tres fuentes:
1. **TLS a nivel de dominio** verifica el host del documento DID
2. Las **firmas criptográficas DID** verifican la identidad del agente
3. El **principio de mínima confianza** otorga solo los permisos mínimos

No hay propagación de confianza tipo gossip ni puntuación estilo PageRank. Verificas cada agente directamente a través de su DID.

#### Negociación de metaprotocolo

Esta es la característica más novedosa de ANP. Cuando dos agentes de ecosistemas distintos se encuentran, no necesitan formatos de datos acordados de antemano. Negocian en lenguaje natural:

```json
{
  "action": "protocolNegotiation",
  "sequenceId": 0,
  "candidateProtocols": "I can communicate using:\n1. JSON-RPC with hotel booking schema\n2. REST with OpenAPI 3.1 spec\n3. Natural language over HTTP",
  "modificationSummary": "Initial proposal",
  "status": "negotiating"
}
```

```mermaid
sequenceDiagram
    participant A as Agent A
    participant B as Agent B

    A->>B: protocolNegotiation (candidateProtocols)
    B->>A: protocolNegotiation (contraoferta)
    A->>B: protocolNegotiation (accepted)
    Note over A,B: Los agentes generan código dinámicamente<br/>para manejar el formato acordado.<br/>Máximo 10 rondas y luego timeout.
```

Los agentes intercambian mensajes (máximo 10 rondas) hasta que acuerdan un formato, y luego generan código dinámicamente para manejarlo. Valores de estado: `negotiating`, `rejected`, `accepted`, `timeout`.

Esto significa que dos agentes que nunca se han visto antes pueden descubrir cómo comunicarse sin que nadie predefina un esquema compartido.

### Comparación (corregida)

| | MCP | A2A | ACP | ANP |
|---|---|---|---|---|
| **Creado por** | Anthropic | Google / Linux Foundation | IBM / BeeAI | Comunidad |
| **Formato de especificación** | JSON-RPC | JSON-RPC / REST / gRPC | OpenAPI 3.1 (REST) | JSON-RPC |
| **Uso principal** | Agente a herramienta | Agente a agente | Agente a agente | Agente a agente |
| **Descubrimiento** | Listado de herramientas | `/.well-known/agent-card.json` | `GET /agents`, `/.well-known/agent.yml` | `/.well-known/agent-descriptions`, endpoints de servicio DID |
| **Identidad** | Implícita (local) | Esquemas de seguridad (OAuth, mTLS) | A nivel de servidor | W3C DID (`did:wba`) con E2EE |
| **Rastro de auditoría** | N/A | Básico (historial de tareas) | TrajectoryMetadata (llamadas a herramientas, razonamiento) | No especificado formalmente |
| **Máquina de estados** | N/A | 9 estados de tarea | 7 estados de run | N/A |
| **Streaming** | N/A | SSE | SSE | Independiente del transporte |
| **Característica única** | Esquemas de herramientas | Agent Cards + Skills | Rastro de auditoría de trayectoria | Negociación de metaprotocolo |
| **Mejor para** | Herramientas y datos | Colaboración dinámica | Industrias reguladas | Confianza entre organizaciones |
| **Estado** | Estable | Estable (v1.0) | Fusionándose en A2A | Desarrollo activo |

### Cómo funcionan juntos

Estos protocolos no son mutuamente excluyentes. Un sistema empresarial realista usa varios:

```mermaid
graph TB
    subgraph org["Tu organización"]
        RA[Agente de investigación] <-->|A2A| CA[Agente de programación]
        RA -->|MCP| SS[Servidor de búsqueda]
        CA -->|MCP| GS[Servidor de GitHub]
        AUDIT["Todas las respuestas de agentes llevan<br/>TrajectoryMetadata de ACP"]
    end

    subgraph ext["Externo (DID verificado vía ANP)"]
        EA[Agente externo]
        PA[Agente socio]
    end

    RA <-->|ANP + A2A| EA
    CA <-->|ANP + A2A| PA

    style org fill:#f8fafc,stroke:#334155
    style ext fill:#fef2f2,stroke:#991b1b
    style AUDIT fill:#fef3c7,stroke:#d97706
```

- **MCP** conecta cada agente a sus herramientas
- **A2A** gestiona la colaboración entre agentes (internos y externos)
- **ACP** envuelve las respuestas en metadatos de trayectoria para auditabilidad
- **ANP** proporciona verificación de identidad para agentes que no controlas

```figure
swarm-message-bus
```

## Constrúyelo

### Paso 1: Tipos de mensaje centrales

Todo sistema multiagente empieza con un formato de mensaje. Definimos tipos que se corresponden con los que usan los protocolos reales:

```typescript
import crypto from "node:crypto";

type MessageRole = "ROLE_USER" | "ROLE_AGENT";

type MessagePart =
  | { text: string }
  | { data: unknown; mediaType: string }
  | { url: string; filename: string; mediaType: string };

type TrajectoryEntry = {
  reasoning: string;
  toolName?: string;
  toolInput?: unknown;
  toolOutput?: unknown;
  timestamp: number;
};

type AgentMessage = {
  id: string;
  role: MessageRole;
  parts: MessagePart[];
  trajectory?: TrajectoryEntry[];
  replyTo?: string;
  timestamp: number;
};

function createMessage(
  role: MessageRole,
  parts: MessagePart[],
  replyTo?: string
): AgentMessage {
  return {
    id: crypto.randomUUID(),
    role,
    parts,
    replyTo,
    timestamp: Date.now(),
  };
}

function textMessage(role: MessageRole, text: string): AgentMessage {
  return createMessage(role, [{ text }]);
}
```

Fíjate: `MessagePart` es multimodal (texto, datos estructurados, archivos), igual que en las especificaciones reales de A2A y ACP. Como en A2A 1.0, el campo presente (`text`, `data` o `url`) indica qué es la parte; no hay etiqueta `kind`. `TrajectoryEntry` captura la cadena de razonamiento, en correspondencia con el TrajectoryMetadata de ACP.

### Paso 2: Agent Card y registro de A2A

Construye el descubrimiento de agentes siguiendo la especificación real de A2A:

```typescript
type Skill = {
  id: string;
  name: string;
  description: string;
  tags: string[];
  inputModes: string[];
  outputModes: string[];
};

type AgentInterface = {
  url: string;
  protocolBinding: string;
  protocolVersion: string;
};

type AgentCard = {
  name: string;
  description: string;
  version: string;
  supportedInterfaces: AgentInterface[];
  capabilities: {
    streaming: boolean;
    pushNotifications: boolean;
  };
  defaultInputModes: string[];
  defaultOutputModes: string[];
  skills: Skill[];
};

class AgentRegistry {
  private cards: Map<string, AgentCard> = new Map();

  register(card: AgentCard) {
    this.cards.set(card.name, card);
  }

  discoverBySkillTag(tag: string): AgentCard[] {
    return [...this.cards.values()].filter((card) =>
      card.skills.some((skill) => skill.tags.includes(tag))
    );
  }

  discoverByInputMode(mimeType: string): AgentCard[] {
    return [...this.cards.values()].filter(
      (card) =>
        card.defaultInputModes.includes(mimeType) ||
        card.skills.some((skill) => skill.inputModes.includes(mimeType))
    );
  }

  resolve(name: string): AgentCard | undefined {
    return this.cards.get(name);
  }

  listAll(): AgentCard[] {
    return [...this.cards.values()];
  }
}
```

Esto es sustancialmente más rico que un simple mapa de nombre a capacidad. Puedes descubrir agentes por etiquetas de skills, por tipos MIME de entrada o por nombre, tal como lo permite la especificación real de A2A.

### Paso 3: Ciclo de vida de tareas de A2A

Construye la máquina de estados completa de tareas:

```typescript
type TaskState =
  | "TASK_STATE_SUBMITTED"
  | "TASK_STATE_WORKING"
  | "TASK_STATE_INPUT_REQUIRED"
  | "TASK_STATE_AUTH_REQUIRED"
  | "TASK_STATE_COMPLETED"
  | "TASK_STATE_FAILED"
  | "TASK_STATE_CANCELED"
  | "TASK_STATE_REJECTED";

const TERMINAL_STATES: TaskState[] = [
  "TASK_STATE_COMPLETED",
  "TASK_STATE_FAILED",
  "TASK_STATE_CANCELED",
  "TASK_STATE_REJECTED",
];

type TaskStatus = {
  state: TaskState;
  message?: AgentMessage;
  timestamp: number;
};

type Artifact = {
  id: string;
  name: string;
  parts: MessagePart[];
};

type Task = {
  id: string;
  contextId: string;
  status: TaskStatus;
  artifacts: Artifact[];
  history: AgentMessage[];
};

type TaskEvent =
  | { statusUpdate: { taskId: string; status: TaskStatus } }
  | {
      artifactUpdate: {
        taskId: string;
        artifact: Artifact;
        append: boolean;
        lastChunk: boolean;
      };
    };

type TaskHandler = (
  task: Task,
  message: AgentMessage
) => AsyncGenerator<TaskEvent>;

class TaskManager {
  private tasks: Map<string, Task> = new Map();
  private handlers: Map<string, TaskHandler> = new Map();
  private listeners: Map<string, ((event: TaskEvent) => void)[]> = new Map();

  registerHandler(agentName: string, handler: TaskHandler) {
    this.handlers.set(agentName, handler);
  }

  subscribe(taskId: string, listener: (event: TaskEvent) => void) {
    const existing = this.listeners.get(taskId) ?? [];
    existing.push(listener);
    this.listeners.set(taskId, existing);
  }

  async sendMessage(
    agentName: string,
    message: AgentMessage,
    contextId?: string
  ): Promise<Task> {
    const handler = this.handlers.get(agentName);
    if (!handler) {
      const task = this.createTask(contextId);
      task.status = {
        state: "TASK_STATE_REJECTED",
        timestamp: Date.now(),
        message: textMessage("ROLE_AGENT", `No handler for ${agentName}`),
      };
      return task;
    }

    const task = this.createTask(contextId);
    task.history.push(message);
    task.status = { state: "TASK_STATE_SUBMITTED", timestamp: Date.now() };

    this.processTask(task, handler, message).catch((err) => {
      task.status = {
        state: "TASK_STATE_FAILED",
        timestamp: Date.now(),
        message: textMessage("ROLE_AGENT", String(err)),
      };
    });
    return task;
  }

  getTask(taskId: string): Task | undefined {
    return this.tasks.get(taskId);
  }

  cancelTask(taskId: string): boolean {
    const task = this.tasks.get(taskId);
    if (!task || TERMINAL_STATES.includes(task.status.state)) return false;
    task.status = { state: "TASK_STATE_CANCELED", timestamp: Date.now() };
    this.emit(taskId, {
      statusUpdate: { taskId, status: task.status },
    });
    return true;
  }

  private createTask(contextId?: string): Task {
    const task: Task = {
      id: crypto.randomUUID(),
      contextId: contextId ?? crypto.randomUUID(),
      status: { state: "TASK_STATE_SUBMITTED", timestamp: Date.now() },
      artifacts: [],
      history: [],
    };
    this.tasks.set(task.id, task);
    return task;
  }

  private async processTask(
    task: Task,
    handler: TaskHandler,
    message: AgentMessage
  ) {
    task.status = { state: "TASK_STATE_WORKING", timestamp: Date.now() };
    this.emit(task.id, {
      statusUpdate: { taskId: task.id, status: task.status },
    });

    try {
      for await (const event of handler(task, message)) {
        if (TERMINAL_STATES.includes(task.status.state)) break;

        if ("statusUpdate" in event) {
          task.status = event.statusUpdate.status;
        }
        if ("artifactUpdate" in event) {
          const update = event.artifactUpdate;
          const existing = task.artifacts.find(
            (a) => a.id === update.artifact.id
          );
          if (existing && update.append) {
            existing.parts.push(...update.artifact.parts);
          } else {
            task.artifacts.push(update.artifact);
          }
        }
        this.emit(task.id, event);
      }
    } catch (err) {
      task.status = {
        state: "TASK_STATE_FAILED",
        timestamp: Date.now(),
        message: textMessage("ROLE_AGENT", String(err)),
      };
      this.emit(task.id, {
        statusUpdate: { taskId: task.id, status: task.status },
      });
    }
  }

  private emit(taskId: string, event: TaskEvent) {
    for (const listener of this.listeners.get(taskId) ?? []) {
      listener(event);
    }
  }
}
```

Esto implementa el ciclo de vida de tareas real de A2A: `TASK_STATE_SUBMITTED`, `TASK_STATE_WORKING`, `TASK_STATE_INPUT_REQUIRED` y luego un estado terminal. Los handlers son generadores asíncronos que emiten eventos `statusUpdate` y `artifactUpdate`, los mismos envoltorios que transporta el stream SSE.

### Paso 4: Rastro de auditoría estilo ACP

Envuelve la comunicación con seguimiento de trayectoria:

```typescript
type AuditEntry = {
  runId: string;
  agentName: string;
  input: AgentMessage[];
  output: AgentMessage[];
  trajectory: TrajectoryEntry[];
  status: "created" | "in-progress" | "completed" | "failed" | "awaiting";
  startedAt: number;
  completedAt?: number;
  sessionId?: string;
};

class AuditableRunner {
  private log: AuditEntry[] = [];
  private handlers: Map<
    string,
    (input: AgentMessage[]) => Promise<{
      output: AgentMessage[];
      trajectory: TrajectoryEntry[];
    }>
  > = new Map();

  registerAgent(
    name: string,
    handler: (input: AgentMessage[]) => Promise<{
      output: AgentMessage[];
      trajectory: TrajectoryEntry[];
    }>
  ) {
    this.handlers.set(name, handler);
  }

  async run(
    agentName: string,
    input: AgentMessage[],
    sessionId?: string
  ): Promise<AuditEntry> {
    const entry: AuditEntry = {
      runId: crypto.randomUUID(),
      agentName,
      input: structuredClone(input),
      output: [],
      trajectory: [],
      status: "created",
      startedAt: Date.now(),
      sessionId,
    };
    this.log.push(entry);

    const handler = this.handlers.get(agentName);
    if (!handler) {
      entry.status = "failed";
      return entry;
    }

    entry.status = "in-progress";
    try {
      const result = await handler(input);
      entry.output = structuredClone(result.output);
      entry.trajectory = structuredClone(result.trajectory);
      entry.status = "completed";
      entry.completedAt = Date.now();
    } catch (err) {
      entry.status = "failed";
      entry.trajectory.push({
        reasoning: `Error: ${String(err)}`,
        timestamp: Date.now(),
      });
      entry.completedAt = Date.now();
    }
    return entry;
  }

  getFullAuditLog(): AuditEntry[] {
    return structuredClone(this.log);
  }

  getAuditLogForAgent(agentName: string): AuditEntry[] {
    return structuredClone(
      this.log.filter((e) => e.agentName === agentName)
    );
  }

  getAuditLogForSession(sessionId: string): AuditEntry[] {
    return structuredClone(
      this.log.filter((e) => e.sessionId === sessionId)
    );
  }

  getTrajectoryForRun(runId: string): TrajectoryEntry[] {
    const entry = this.log.find((e) => e.runId === runId);
    return entry ? structuredClone(entry.trajectory) : [];
  }
}
```

Cada ejecución de agente produce una entrada de auditoría completa: qué entró, qué salió y la trayectoria completa de llamadas a herramientas y pasos de razonamiento intermedios. Puedes consultar por agente, por sesión o por run individual.

### Paso 5: Verificación de identidad estilo ANP

Construye identidad y verificación basadas en DID:

```typescript
type VerificationMethod = {
  id: string;
  type: string;
  controller: string;
  publicKeyDer: string;
};

type DIDDocument = {
  id: string;
  verificationMethod: VerificationMethod[];
  authentication: string[];
  keyAgreement: string[];
  humanAuthorization: string[];
  service: { id: string; type: string; serviceEndpoint: string }[];
};

type AgentIdentity = {
  did: string;
  document: DIDDocument;
  privateKey: crypto.KeyObject;
  publicKey: crypto.KeyObject;
};

class IdentityRegistry {
  private documents: Map<string, DIDDocument> = new Map();

  publish(doc: DIDDocument) {
    this.documents.set(doc.id, doc);
  }

  resolve(did: string): DIDDocument | undefined {
    return this.documents.get(did);
  }

  verify(did: string, signature: string, payload: string): boolean {
    const doc = this.documents.get(did);
    if (!doc) return false;

    const authKeyIds = doc.authentication;
    const authKeys = doc.verificationMethod.filter((vm) =>
      authKeyIds.includes(vm.id)
    );

    for (const key of authKeys) {
      const publicKey = crypto.createPublicKey({
        key: Buffer.from(key.publicKeyDer, "base64"),
        format: "der",
        type: "spki",
      });
      const isValid = crypto.verify(
        null,
        Buffer.from(payload),
        publicKey,
        Buffer.from(signature, "hex")
      );
      if (isValid) return true;
    }
    return false;
  }

  requiresHumanAuth(did: string, operationKeyId: string): boolean {
    const doc = this.documents.get(did);
    if (!doc) return false;
    return doc.humanAuthorization.includes(operationKeyId);
  }
}

function createIdentity(domain: string, agentName: string): AgentIdentity {
  const did = `did:wba:${domain}:agent:${agentName}`;
  const { publicKey, privateKey } = crypto.generateKeyPairSync("ed25519");

  const publicKeyDer = publicKey
    .export({ format: "der", type: "spki" })
    .toString("base64");

  const keyId = `${did}#key-1`;
  const encKeyId = `${did}#key-x25519-1`;

  const document: DIDDocument = {
    id: did,
    verificationMethod: [
      {
        id: keyId,
        type: "Ed25519VerificationKey2020",
        controller: did,
        publicKeyDer,
      },
      {
        id: encKeyId,
        type: "X25519KeyAgreementKey2019",
        controller: did,
        publicKeyDer,
      },
    ],
    authentication: [keyId],
    keyAgreement: [encKeyId],
    humanAuthorization: [],
    service: [
      {
        id: `${did}#agent-description`,
        type: "AgentDescription",
        serviceEndpoint: `https://${domain}/agents/${agentName}/ad.json`,
      },
    ],
  };

  return { did, document, privateKey, publicKey };
}

function signPayload(identity: AgentIdentity, payload: string): string {
  return crypto
    .sign(null, Buffer.from(payload), identity.privateKey)
    .toString("hex");
}
```

Esto refleja el modelo de identidad real de ANP: los agentes tienen documentos DID con claves separadas de autenticación, acuerdo de claves y autorización humana. El `IdentityRegistry` simula la resolución de DID (en producción esto serían peticiones HTTP al dominio del agente).

### Paso 6: Gateway de protocolos

Conecta los cuatro protocolos en un sistema unificado:

```mermaid
graph LR
    REQ[Solicitud entrante] --> ANP_V{ANP: ¿verificar DID?}
    ANP_V -->|Válido| A2A_D{A2A: descubrir agente}
    ANP_V -->|Inválido| REJECT[Rechazar]
    A2A_D -->|Encontrado| ACP_A[ACP: auditar el Run]
    A2A_D -->|No encontrado| REJECT
    ACP_A --> A2A_T[A2A: crear tarea]
    A2A_T --> RESULT[Tarea + entrada de auditoría]

    style ANP_V fill:#d1fae5,stroke:#059669
    style A2A_D fill:#dbeafe,stroke:#2563eb
    style ACP_A fill:#fef3c7,stroke:#d97706
    style A2A_T fill:#dbeafe,stroke:#2563eb
```

```typescript
class ProtocolGateway {
  private registry: AgentRegistry;
  private taskManager: TaskManager;
  private auditRunner: AuditableRunner;
  private identityRegistry: IdentityRegistry;

  constructor(
    registry: AgentRegistry,
    taskManager: TaskManager,
    auditRunner: AuditableRunner,
    identityRegistry: IdentityRegistry
  ) {
    this.registry = registry;
    this.taskManager = taskManager;
    this.auditRunner = auditRunner;
    this.identityRegistry = identityRegistry;
  }

  async delegateTask(
    fromDid: string,
    signature: string,
    targetAgent: string,
    message: AgentMessage,
    sessionId?: string
  ): Promise<{ task: Task; audit: AuditEntry } | { error: string }> {
    if (!this.identityRegistry.verify(fromDid, signature, message.id)) {
      return { error: "Identity verification failed" };
    }

    const card = this.registry.resolve(targetAgent);
    if (!card) {
      return { error: `Agent ${targetAgent} not found in registry` };
    }

    const audit = await this.auditRunner.run(
      targetAgent,
      [message],
      sessionId
    );
    const task = await this.taskManager.sendMessage(targetAgent, message);

    return { task, audit };
  }

  discoverAndDelegate(
    fromDid: string,
    signature: string,
    skillTag: string,
    message: AgentMessage
  ): Promise<{ task: Task; audit: AuditEntry } | { error: string }> {
    const candidates = this.registry.discoverBySkillTag(skillTag);
    if (candidates.length === 0) {
      return Promise.resolve({
        error: `No agents found with skill tag: ${skillTag}`,
      });
    }
    return this.delegateTask(
      fromDid,
      signature,
      candidates[0].name,
      message
    );
  }
}
```

El gateway hace cuatro cosas en una sola llamada:
1. **ANP**: Verifica la identidad del llamante mediante firma DID
2. **A2A**: Descubre el agente de destino y comprueba sus capacidades
3. **ACP**: Envuelve la ejecución en un rastro de auditoría con trayectoria
4. **A2A**: Crea una tarea con seguimiento completo del ciclo de vida

### Paso 7: Conecta todo

```typescript
async function protocolDemo() {
  const registry = new AgentRegistry();
  registry.register({
    name: "researcher",
    description: "Searches and summarizes findings",
    version: "1.0.0",
    supportedInterfaces: [
      {
        url: "https://researcher.local/a2a/v1",
        protocolBinding: "JSONRPC",
        protocolVersion: "1.0",
      },
    ],
    capabilities: { streaming: true, pushNotifications: false },
    defaultInputModes: ["text/plain"],
    defaultOutputModes: ["text/plain", "application/json"],
    skills: [
      {
        id: "web-research",
        name: "Web Research",
        description: "Searches the web",
        tags: ["research", "search", "summarization"],
        inputModes: ["text/plain"],
        outputModes: ["application/json"],
      },
    ],
  });
  registry.register({
    name: "coder",
    description: "Writes code from specs",
    version: "1.0.0",
    supportedInterfaces: [
      {
        url: "https://coder.local/a2a/v1",
        protocolBinding: "JSONRPC",
        protocolVersion: "1.0",
      },
    ],
    capabilities: { streaming: false, pushNotifications: false },
    defaultInputModes: ["text/plain", "application/json"],
    defaultOutputModes: ["text/plain"],
    skills: [
      {
        id: "code-gen",
        name: "Code Generation",
        description: "Generates code",
        tags: ["coding", "generation"],
        inputModes: ["text/plain", "application/json"],
        outputModes: ["text/plain"],
      },
    ],
  });

  const taskManager = new TaskManager();
  const auditRunner = new AuditableRunner();

  const researchTrajectory: TrajectoryEntry[] = [];

  taskManager.registerHandler(
    "researcher",
    async function* (task, message) {
      yield {
        statusUpdate: {
          taskId: task.id,
          status: {
            state: "TASK_STATE_WORKING" as const,
            timestamp: Date.now(),
          },
        },
      };

      researchTrajectory.push({
        reasoning: "Searching for React 19 documentation",
        toolName: "web_search",
        toolInput: { query: "React 19 compiler features" },
        toolOutput: {
          results: ["react.dev/blog/react-19", "github.com/react/react"],
        },
        timestamp: Date.now(),
      });

      researchTrajectory.push({
        reasoning: "Extracting key findings from search results",
        toolName: "doc_analysis",
        toolInput: { url: "react.dev/blog/react-19" },
        toolOutput: {
          summary:
            "React 19 compiler auto-memoizes, no manual useMemo needed",
        },
        timestamp: Date.now(),
      });

      yield {
        artifactUpdate: {
          taskId: task.id,
          artifact: {
            id: crypto.randomUUID(),
            name: "research-results",
            parts: [
              {
                data: {
                  findings: [
                    "React 19 compiler auto-memoizes components",
                    "No more manual useMemo/useCallback needed",
                    "Compiler runs at build time, not runtime",
                  ],
                  sources: ["react.dev/blog/react-19"],
                },
                mediaType: "application/json",
              },
            ],
          },
          append: false,
          lastChunk: true,
        },
      };

      yield {
        statusUpdate: {
          taskId: task.id,
          status: {
            state: "TASK_STATE_COMPLETED" as const,
            timestamp: Date.now(),
          },
        },
      };
    }
  );

  auditRunner.registerAgent("researcher", async () => ({
    output: [
      textMessage("ROLE_AGENT", "React 19 compiler auto-memoizes components"),
    ],
    trajectory: researchTrajectory,
  }));

  const identityRegistry = new IdentityRegistry();

  const coderIdentity = createIdentity("coder.local", "coder");
  const researcherIdentity = createIdentity("researcher.local", "researcher");

  identityRegistry.publish(coderIdentity.document);
  identityRegistry.publish(researcherIdentity.document);

  const gateway = new ProtocolGateway(
    registry,
    taskManager,
    auditRunner,
    identityRegistry
  );

  console.log("=== Protocol Demo ===\n");

  console.log("1. Agent Discovery (A2A)");
  const researchAgents = registry.discoverBySkillTag("research");
  console.log(
    `   Found ${researchAgents.length} agent(s):`,
    researchAgents.map((a) => a.name)
  );

  console.log("\n2. Identity Verification (ANP)");
  const message = textMessage("ROLE_USER", "Research React 19 compiler features");
  const signature = signPayload(coderIdentity, message.id);
  const verified = identityRegistry.verify(
    coderIdentity.did,
    signature,
    message.id
  );
  console.log(`   Coder DID: ${coderIdentity.did}`);
  console.log(`   Signature verified: ${verified}`);

  console.log("\n3. Task Delegation (A2A + ACP + ANP)");
  const result = await gateway.delegateTask(
    coderIdentity.did,
    signature,
    "researcher",
    message,
    "session-001"
  );

  if ("error" in result) {
    console.log(`   Error: ${result.error}`);
    return;
  }

  console.log(`   Task ID: ${result.task.id}`);
  console.log(`   Task state: ${result.task.status.state}`);
  console.log(`   Artifacts: ${result.task.artifacts.length}`);

  console.log("\n4. Audit Trail (ACP)");
  console.log(`   Run ID: ${result.audit.runId}`);
  console.log(`   Status: ${result.audit.status}`);
  console.log(`   Trajectory steps: ${result.audit.trajectory.length}`);
  for (const step of result.audit.trajectory) {
    console.log(`     - ${step.reasoning}`);
    if (step.toolName) {
      console.log(`       Tool: ${step.toolName}`);
    }
  }

  console.log("\n5. Full Audit Log");
  const fullLog = auditRunner.getFullAuditLog();
  console.log(`   Total runs: ${fullLog.length}`);
  for (const entry of fullLog) {
    const duration = entry.completedAt
      ? `${entry.completedAt - entry.startedAt}ms`
      : "in-progress";
    console.log(`   ${entry.agentName}: ${entry.status} (${duration})`);
  }
}

protocolDemo().catch((err) => {
  console.error("Protocol demo failed:", err);
  process.exitCode = 1;
});
```

## Qué sale mal

Los protocolos resuelven el camino feliz. Esto es lo que se rompe en producción:

**Deriva de esquema.** El agente A publica una Agent Card que anuncia una salida `application/json`. Pero el esquema JSON cambia entre versiones. El agente B parsea el formato antiguo y obtiene basura. Solución: versiona tus skills y tus esquemas de salida. La especificación de A2A soporta `version` en las Agent Cards por esta razón.

**Violaciones de la máquina de estados.** El handler de un agente emite una actualización de estado `TASK_STATE_COMPLETED` y luego intenta emitir más artefactos. La tarea es inmutable. Tu código descarta las actualizaciones silenciosamente o lanza un error. Solución: comprueba el estado terminal antes de emitir. El `TaskManager` de arriba lo aplica mediante el `break` después de los estados terminales.

**Fallos de resolución de confianza.** El agente A intenta verificar el DID del agente B, pero el dominio del agente B está caído. No se puede obtener el documento DID. ¿Aplicas fail-open (aceptar agentes sin verificar) o fail-closed (rechazar todo)? ANP recomienda fail-closed con el principio de mínima confianza.

**Inflado de trayectoria.** El registro de trayectoria de ACP es potente pero costoso. Un agente complejo que hace 200 llamadas a herramientas por run produce entradas de auditoría masivas. Solución: registra la trayectoria con niveles de verbosidad configurables. Guarda los nombres de las herramientas y sus E/S por cumplimiento, y omite los pasos de razonamiento en cargas de trabajo no reguladas.

**Thundering herd de descubrimiento.** 50 agentes consultan `GET /agents` todos a la vez al arrancar. Solución: cachea las Agent Cards con TTL, escalona los intervalos de descubrimiento o usa registro basado en push en lugar de polling.

## Úsalo

### Implementaciones reales

**A2A** es el más maduro. La [especificación oficial](https://github.com/google/A2A) de Google es de código abierto bajo la Linux Foundation. SDKs para Python y TypeScript. Si tus agentes necesitan descubrimiento dinámico y colaboración, empieza aquí.

**ACP** se está fusionando en A2A. El [proyecto BeeAI](https://github.com/i-am-bee/acp) de IBM creó ACP como una alternativa REST-first, pero el concepto de metadatos de trayectoria está siendo absorbido por el ecosistema A2A. Usa los patrones de ACP (registro de trayectoria, ciclo de vida de runs) incluso si empleas A2A como transporte.

**ANP** es el más experimental. El [repo de la comunidad](https://github.com/agent-network-protocol/AgentNetworkProtocol) tiene un SDK de Python (AgentConnect). El concepto de negociación de metaprotocolo es genuinamente novedoso. Vale la pena vigilarlo para despliegues de agentes entre organizaciones.

**MCP** ya está cubierto en la Fase 13. Si quieres que los agentes usen herramientas, MCP es el estándar.

### Cómo elegir el protocolo adecuado

```mermaid
graph TD
    START{¿Los agentes necesitan<br/>usar herramientas?}
    START -->|Sí| MCP_R[Usar MCP]
    START -->|No| TALK{¿Los agentes necesitan<br/>hablar entre ellos?}
    TALK -->|No| NONE[No necesitas<br/>un protocolo]
    TALK -->|Sí| AUDIT{¿Rastros de auditoría<br/>para cumplimiento?}
    AUDIT -->|Sí| ACP_R[A2A + ACP<br/>patrones de trayectoria]
    AUDIT -->|No| ORG{¿Todos los agentes<br/>en tu organización?}
    ORG -->|Sí| A2A_R[A2A<br/>Agent Cards + tareas]
    ORG -->|No| INFRA{¿Infraestructura<br/>compartida?}
    INFRA -->|Sí| BROKER[A2A + broker de mensajes]
    INFRA -->|No| ANP_R[ANP + A2A<br/>verificación de DID]

    style MCP_R fill:#d1fae5,stroke:#059669
    style A2A_R fill:#dbeafe,stroke:#2563eb
    style ACP_R fill:#fef3c7,stroke:#d97706
    style ANP_R fill:#f3e8ff,stroke:#7c3aed
    style BROKER fill:#e0e7ff,stroke:#4338ca
```

## Envíalo

Esta lección produce:
- `code/main.ts` -- implementación completa de los cuatro patrones de protocolo
- `outputs/prompt-protocol-selector.md` -- un prompt que te ayuda a elegir protocolos para tu sistema

## Ejercicios

1. **Delegación de tareas multi-salto.** Extiende el `TaskManager` para que el handler de un agente pueda delegar subtareas a otros agentes. El investigador recibe una tarea, delega las subtareas "search" y "summarize" a dos agentes especialistas, espera a que ambas terminen y luego fusiona los resultados en sus propios artefactos.

2. **Rastro de auditoría en streaming.** Modifica el `AuditableRunner` para soportar el modo streaming. En lugar de esperar el resultado completo, emite actualizaciones `AuditEntry` en tiempo real a medida que se agregan entradas de trayectoria. Usa un generador asíncrono que produzca instantáneas de auditoría.

3. **Rotación de DID.** Agrega rotación de claves al `IdentityRegistry`. Un agente debería poder publicar un nuevo documento DID con claves actualizadas manteniendo una referencia `previousDid`. Los verificadores deberían aceptar firmas tanto de la clave actual como de la anterior durante un período de gracia.

4. **Negociación de protocolo.** Implementa el concepto de metaprotocolo de ANP. Dos agentes intercambian mensajes `protocolNegotiation` con formatos candidatos (p. ej., "Puedo hablar JSON-RPC" frente a "Prefiero REST"). Tras un máximo de 3 rondas, acuerdan un formato o se agota el tiempo. El formato acordado determina qué `TaskManager` o `AuditableRunner` usan.

5. **Descubrimiento con límite de tasa.** Agrega un envoltorio `RateLimitedRegistry` que cachee las búsquedas de Agent Cards con un TTL configurable y limite las consultas de descubrimiento por agente por segundo. Simula un thundering herd de 100 agentes descubriéndose entre sí al arrancar y mide la diferencia.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|----------------|----------------------|
| MCP | "El protocolo para herramientas de IA" | Un protocolo cliente-servidor para que los agentes descubran y usen herramientas. Agente a herramienta, no agente a agente. |
| A2A | "El protocolo de agentes de Google" | Un protocolo entre pares para colaboración de agentes bajo la Linux Foundation. Descubrimiento vía Agent Cards, ciclo de vida de tareas de 9 estados, streaming vía SSE. Soporta bindings JSON-RPC, REST y gRPC. |
| ACP | "Mensajería de agentes empresarial" | La API REST de IBM/BeeAI para runs de agentes con TrajectoryMetadata: cada respuesta lleva la cadena completa de razonamiento y llamadas a herramientas. Se está fusionando en A2A. |
| ANP | "Identidad descentralizada de agentes" | Un protocolo comunitario que usa `did:wba` (DID) para identidad criptográfica, HPKE para E2EE y negociación de metaprotocolo impulsada por IA para agentes que nunca se han visto entre sí. |
| Agent Card | "La tarjeta de presentación de un agente" | Un documento JSON en `/.well-known/agent-card.json` que describe skills, tipos MIME soportados, esquemas de seguridad y bindings de protocolo. |
| DID | "ID descentralizado" | Estándar del W3C para identidades verificables criptográficamente, alojadas en el propio dominio del agente. ANP usa el método `did:wba`. |
| TrajectoryMetadata | "El recibo de auditoría" | El mecanismo de ACP para adjuntar a cada respuesta del agente los pasos de razonamiento, las llamadas a herramientas y sus entradas/salidas. |
| Metaprotocolo | "Agentes negociando cómo hablar" | El enfoque de ANP en el que los agentes usan lenguaje natural para acordar dinámicamente los formatos de datos y luego generan código para manejarlos. |
| Task | "Una unidad de trabajo" | El objeto con estado de A2A que sigue el trabajo desde el envío hasta la finalización. Inmutable una vez en estado terminal. |

## Lecturas adicionales

- [Especificación A2A de Google](https://github.com/google/A2A) -- especificación oficial y SDKs (v1.0.1, Linux Foundation)
- [Especificación ACP de IBM/BeeAI](https://github.com/i-am-bee/acp) -- especificación OpenAPI 3.1 para runs de agentes y metadatos de trayectoria
- [Agent Network Protocol](https://github.com/agent-network-protocol/AgentNetworkProtocol) -- identidad basada en DID, E2EE, negociación de metaprotocolo
- [Documentación de Model Context Protocol](https://modelcontextprotocol.io/) -- especificación MCP de Anthropic (cubierto en la Fase 13)
- [W3C Decentralized Identifiers](https://www.w3.org/TR/did-core/) -- el estándar de identidad que sustenta ANP
- [RFC 9180 (HPKE)](https://www.rfc-editor.org/rfc/rfc9180) -- el esquema de cifrado que ANP usa para E2EE
- [FIPA Agent Communication Language](http://www.fipa.org/specs/fipa00061/SC00061G.html) -- el precursor académico de los protocolos de agentes modernos