# A2A — Protocolo Agent-to-Agent

> MCP es de agente a herramienta. A2A (Agent2Agent) es de agente a agente: un protocolo abierto que permite que agentes opacos, construidos sobre frameworks distintos, colaboren entre sí. Lanzado por Google en abril de 2025, donado a la Linux Foundation en junio de 2025 y con la v1.0 en abril de 2026, con más de 150 organizaciones de apoyo, entre ellas AWS, Cisco, Microsoft, Salesforce, SAP y ServiceNow. Absorbió el ACP de IBM y añadió la extensión de pagos AP2. Esta lección recorre la Agent Card, el ciclo de vida de las Task y los tres bindings del protocolo, usando los nombres a nivel de cable de A2A 1.0.1.

**Tipo:** Construir
**Lenguajes:** Python (stdlib, Agent Card + Task harness)
**Prerrequisitos:** Fase 13 · 06 (fundamentos de MCP), Fase 13 · 08 (cliente de MCP)
**Tiempo:** ~75 minutos

## Objetivos de aprendizaje

- Distinguir los casos de uso de agente a herramienta (MCP) de los de agente a agente (A2A).
- Publicar una Agent Card en `/.well-known/agent-card.json` con skills y metadatos `supportedInterfaces`.
- Recorrer el ciclo de vida de las Task: `TASK_STATE_SUBMITTED`, `TASK_STATE_WORKING`, `TASK_STATE_INPUT_REQUIRED` y los estados terminales `TASK_STATE_COMPLETED`, `TASK_STATE_FAILED`, `TASK_STATE_CANCELED`, `TASK_STATE_REJECTED`.
- Usar Messages cuyos Parts contengan, cada uno, uno de `text`, `raw`, `url` o `data`, y Artifacts como salidas.

## El problema

Un agente de atención al cliente necesita delegar la redacción de informes a un agente escritor especializado. Opciones antes de A2A:

- API REST a medida. Funciona, pero cada emparejamiento es un caso único.
- Base de código compartida. Requiere que los dos agentes corran el mismo framework.
- MCP. No encaja: MCP sirve para llamar herramientas, no para que dos agentes colaboren preservando el razonamiento interno opaco de cada uno.

A2A llena ese vacío. Modela la interacción como un agente que envía una Task a otro, con un ciclo de vida, mensajes y artifacts. El estado interno del agente llamado permanece opaco — el invocador solo ve las transiciones de estado de la task y las salidas finales.

A2A es el protocolo de "que los agentes de distintos frameworks hablen entre sí". No reemplaza a MCP; los dos son complementarios.

## El concepto

### Agent Card

Todo agente conforme a A2A publica una Agent Card en `/.well-known/agent-card.json`:

```json
{
  "name": "research-agent",
  "description": "Summarizes academic papers and drafts citations.",
  "version": "1.2.0",
  "supportedInterfaces": [
    {
      "url": "https://research.example.com/a2a",
      "protocolBinding": "JSONRPC",
      "protocolVersion": "1.0"
    }
  ],
  "capabilities": {"streaming": true, "pushNotifications": true},
  "securitySchemes": {
    "bearer": {"httpAuthSecurityScheme": {"scheme": "Bearer"}}
  },
  "securityRequirements": [{"schemes": {"bearer": {"list": []}}}],
  "defaultInputModes": ["text/plain"],
  "defaultOutputModes": ["text/markdown"],
  "skills": [
    {
      "id": "summarize_paper",
      "name": "Summarize a paper",
      "description": "Read a paper PDF and produce a 3-paragraph summary.",
      "tags": ["research", "summarization"],
      "inputModes": ["text/plain", "application/pdf"],
      "outputModes": ["text/markdown"]
    }
  ]
}
```

El descubrimiento se basa en URLs: obtén la tarjeta, elige la primera entrada `supportedInterfaces` cuyo `protocolBinding` hable tu cliente y enumera las skills. Los modos de entrada y de salida son tipos de medios.

### Agent Cards firmadas

Una tarjeta puede llevar un array `signatures`. Cada entrada es un JWS (RFC 7515) calculado sobre el JSON canónico RFC 8785 de la tarjeta, con el campo `signatures` excluido. Los consumidores canonicalizan la tarjeta del mismo modo y verifican. Evita la suplantación de identidad.

```text
TASK_STATE_SUBMITTED
  -> TASK_STATE_WORKING
  -> TASK_STATE_COMPLETED | TASK_STATE_FAILED | TASK_STATE_CANCELED | TASK_STATE_REJECTED

TASK_STATE_WORKING
  -> TASK_STATE_INPUT_REQUIRED
  -> TASK_STATE_WORKING (el cliente envía un mensaje con el mismo taskId)
```

### Ciclo de vida de la Task

Los clientes inician con `SendMessage` y el servidor crea la Task. El agente llamado transita por estados; los clientes hacen polling con `GetTask` o reciben streaming por SSE con `SendStreamingMessage` y `SubscribeToTask`. Un stream transporta eventos `statusUpdate` y `artifactUpdate` y se cierra cuando la task alcanza un estado terminal. No hay flag `final`.

### Messages y Parts

Un Message tiene un `messageId`, un `role` (`ROLE_USER` o `ROLE_AGENT`) y una o más Parts. Cada Part contiene exactamente un campo de contenido, y el nombre de ese campo es el tipo. No hay campo `kind`.

- `text`: contenido en texto plano.
- `raw`: bytes de archivo, en base64 dentro del JSON, normalmente con `filename` y `mediaType`.
- `url`: un enlace al contenido del archivo.
- `data`: payload JSON estructurado (entrada estructurada para el agente llamado).

Ejemplo:

```json
{
  "messageId": "msg-001",
  "role": "ROLE_USER",
  "parts": [
    {"text": "Summarize this paper."},
    {"raw": "...", "filename": "paper.pdf", "mediaType": "application/pdf"},
    {"data": {"targetLength": "3 paragraphs"}, "mediaType": "application/json"}
  ]
}
```

### Artifacts

Las salidas son Artifacts, no cadenas en bruto. Un Artifact es una salida con nombre y tipo:

```json
{
  "artifactId": "art-001",
  "name": "summary",
  "parts": [{"text": "...", "mediaType": "text/markdown"}]
}
```

Los Artifacts pueden transmitirse por streaming como chunks. Cada evento `artifactUpdate` lleva el artifact junto con `append` y `lastChunk`. El invocador va acumulando.

### Los tres bindings del protocolo

1. **JSON-RPC 2.0 sobre HTTP** (`JSONRPC`). POST para peticiones, SSE para streaming. Los métodos van en PascalCase: `SendMessage`, `SendStreamingMessage`, `GetTask`, `ListTasks`, `CancelTask`, `SubscribeToTask`, `CreateTaskPushNotificationConfig`, `GetTaskPushNotificationConfig`, `ListTaskPushNotificationConfigs`, `DeleteTaskPushNotificationConfig` y `GetExtendedAgentCard`.
2. **gRPC** (`GRPC`). Para entornos empresariales donde gRPC es nativo. Los mismos nombres de método.
3. **HTTP+JSON/REST** (`HTTP+JSON`). URLs de recursos como `POST /message:send` y `GET /tasks/{id}`.

Los tres bindings transportan el mismo modelo de datos. Cada entrada `supportedInterfaces` nombra un binding y su `protocolVersion`. Los clientes envían la cabecera `A2A-Version: 1.0` en cada petición, porque un servidor interpreta una petición sin ella como la versión 0.3.

```http
POST /a2a HTTP/1.1
Host: research.example.com
Content-Type: application/json
A2A-Version: 1.0

{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "SendMessage",
  "params": {
    "message": {
      "messageId": "msg-001",
      "role": "ROLE_USER",
      "parts": [{"text": "Summarize this paper."}]
    }
  }
}
```

### Preservación de la opacidad

Un principio de diseño clave: el estado interno del agente llamado es opaco. El invocador ve el estado de la task y los artifacts. La chain-of-thought del agente llamado, sus llamadas a herramientas, su delegación en sub-agentes — todo invisible. Esto difiere de MCP, donde las llamadas a herramientas son transparentes.

La razón: A2A permite que competidores colaboren sin revelar sus entrañas. A2A puede ser "llama a este agente de atención al cliente" sin que el invocador averigüe cómo implementa ese agente el servicio.

### Cronología

- **2025-04-09.** Google anuncia A2A.
- **2025-06-23.** Donado a la Linux Foundation.
- **2025-08.** Absorbe el ACP de IBM.
- **2025-09.** Se lanza la extensión AP2 (Agent Payments).
- **2026-04.** Se publica la v1.0 con más de 150 organizaciones de apoyo.

### Relación con MCP

| Dimensión | MCP | A2A |
|-----------|-----|-----|
| Caso de uso | Agente a herramienta | Agente a agente |
| Opacidad | Llamadas a herramientas transparentes | Razonamiento interno opaco |
| Invocador típico | Runtime del agente | Otro agente |
| Estado | Resultado de una llamada a herramienta | Task con ciclo de vida |
| Autorización | OAuth 2.1 (Fase 13 · 16) | Agent Card `securitySchemes` + `securityRequirements` |
| Transporte | Stdio / Streamable HTTP | JSON-RPC / gRPC / HTTP+JSON |

Usa MCP cuando quieras invocar una herramienta concreta. Usa A2A cuando quieras delegar una tarea completa a otro agente. Muchos sistemas en producción usan ambos: un agente usa MCP para su capa de herramientas y A2A para su capa de colaboración.

```figure
a2a-task-lifecycle
```

## Pruébalo

`code/main.py` implementa un harness mínimo de A2A: el agente escritor publica su tarjeta, el agente investigador le envía una petición `SendMessage` con una parte PDF y una instrucción en texto, y la task pasa por `TASK_STATE_WORKING` → `TASK_STATE_INPUT_REQUIRED` → `TASK_STATE_WORKING` → `TASK_STATE_COMPLETED` antes de devolver un artifact de texto. Todo con la stdlib; usa un transporte en memoria para centrarse en la forma de los mensajes.

Qué observar:

- La forma del JSON de la Agent Card.
- La asignación del id de task en el servidor y las transiciones de estado.
- Parts tipadas según qué campo de contenido está presente.
- La rama `TASK_STATE_INPUT_REQUIRED` a mitad de task.
- La devolución del Artifact al completarse.

## Lánzalo

Esta lección produce `outputs/skill-a2a-agent-spec.md`. Dado un agente nuevo que deba poder ser llamado por otros agentes, la skill produce el JSON de la Agent Card, el esquema de skills y el blueprint de endpoints.

## Ejercicios

1. Ejecuta `code/main.py`. Traza el ciclo de vida completo de la Task, incluida la pausa `TASK_STATE_INPUT_REQUIRED` en la que el agente llamado solicita una aclaración.

2. Añade una Agent Card firmada. Incluye una entrada JWS en `signatures` con `alg` establecido en `HS256`, firmando el JSON canónico de la tarjeta sin el campo `signatures`. Escribe un verificador y confirma que falla ante una tarjeta mutada.

3. Implementa el streaming de la task con `SendStreamingMessage`: el agente escritor emite el `task`, tres chunks `artifactUpdate` y un `statusUpdate` con `TASK_STATE_COMPLETED`, y luego cierra el stream. El invocador acumula los chunks.

4. Diseña un agente A2A que envuelva un servidor MCP. Mapea cada herramienta MCP a una skill de A2A. Señala los trade-offs — ¿qué opacidad se pierde?

5. Lee el anuncio de la v1.0 de A2A e identifica la única característica que ningún framework ha implementado todavía a abril de 2026. (Pista: se relaciona con la delegación multi-hop de tasks.)

## Términos clave

| Término | Qué dice la gente | Qué significa realmente |
|------|----------------|------------------------|
| A2A | "Protocolo Agent-to-Agent" | Protocolo abierto para colaboración de agentes opacos |
| Agent Card | "`/.well-known/agent-card.json`" | Metadatos publicados que describen las skills de un agente y su `supportedInterfaces` |
| Skill | "Una unidad invocable" | Una operación con nombre que el agente soporta (análoga a una herramienta de MCP) |
| Task | "Unidad de delegación" | Un elemento de trabajo con ciclo de vida y artifact final |
| Message | "Entrada de la task" | Transporta Parts (`text`, `raw`, `url`, `data`) |
| Part | "Chunk tipado" | Exactamente uno de `text` / `raw` / `url` / `data`, más un `mediaType` opcional; sin campo `kind` |
| Artifact | "Salida de la task" | Salida con nombre y tipo devuelta al completarse |
| AP2 | "Agent Payments Protocol" | Extensión de pagos construida sobre A2A; la firma de la tarjeta es parte del núcleo de A2A (`signatures`) |
| Opacidad | "Colaboración caja negra" | Los detalles internos del agente llamado están ocultos al invocador |
| `TASK_STATE_INPUT_REQUIRED` | "Pausa de la task" | Estado interrumpido cuando el agente necesita más información |

## Lecturas adicionales

- [a2a-protocol.org](https://a2a-protocol.org/latest/) — especificación canónica de A2A
- [a2aproject/A2A — GitHub](https://github.com/a2aproject/A2A) — implementaciones de referencia y SDKs
- [Lanzamiento de A2A v1.0.1](https://github.com/a2aproject/A2A/tree/v1.0.1): el `docs/specification.md` etiquetado y el `specification/a2a.proto` normativo que sigue esta lección
- [Linux Foundation — nota de prensa del lanzamiento de A2A](https://www.linuxfoundation.org/press/linux-foundation-launches-the-agent2agent-protocol-project-to-enable-secure-intelligent-communication-between-ai-agents) — transferencia de gobernanza, junio de 2025
- [Google Cloud — actualización del protocolo A2A](https://cloud.google.com/blog/products/ai-machine-learning/agent2agent-protocol-is-getting-an-upgrade) — roadmap e impulso entre partners
- [Google Dev — hito de A2A 1.0](https://discuss.google.dev/t/the-a2a-1-0-milestone-ensuring-and-testing-backward-compatibility/352258) — notas de la versión v1.0 y guía de compatibilidad con versiones anteriores