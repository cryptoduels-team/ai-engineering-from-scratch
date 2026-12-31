# A2A — El protocolo Agent-to-Agent

> Google anunció A2A en abril de 2025; en abril de 2026 la especificación está en https://a2a-protocol.org/latest/specification/ y la respaldan más de 150 organizaciones. A2A es el complemento horizontal de MCP (Lección 13): donde MCP es vertical (agente ↔ herramientas), A2A es entre pares (agente ↔ agente). Define Agent Cards (descubrimiento), tareas con artefactos (texto, datos estructurados, video), ciclos de vida de tarea opacos y autenticación. Los sistemas en producción combinan MCP con A2A cada vez más. Google Cloud incorporó el soporte de A2A en Vertex AI Agent Builder durante 2025-2026.

**Tipo:** Aprender + Construir
**Lenguajes:** Python (stdlib, `http.server`, `json`), TypeScript
**Prerrequisitos:** Fase 16 · 04 (Modelo primitivo)
**Tiempo:** ~75 minutos

## Problema

Tu agente necesita llamar a otro agente en otro sistema. ¿Cómo? Puedes exponer un endpoint HTTP, definir un esquema JSON a medida y esperar que la otra parte lo hable. Cada par de agentes se convierte en una integración personalizada.

A2A es el protocolo de cable universal para esa llamada. Descubrimiento estándar, modelo de tareas estándar, transporte estándar, artefactos estándar. Como HTTP+REST pero para agentes como ciudadanos de primera clase.

## Concepto

### Los cuatro elementos

**Agent Card.** Un documento JSON en `/.well-known/agent-card.json` que describe el agente: nombre, habilidades, `supportedInterfaces` (URL del endpoint, binding del protocolo, versión del protocolo), tipos de medios de entrada y salida por defecto, y requisitos de autenticación (`securitySchemes` más `securityRequirements`). El descubrimiento ocurre leyendo la tarjeta.

```http
GET /.well-known/agent-card.json HTTP/1.1
Host: agent.example.com
```

```json
{
  "name": "code-review-agent",
  "description": "Reviews Python and TypeScript code.",
  "version": "1.0.0",
  "supportedInterfaces": [
    {
      "url": "https://agent.example.com",
      "protocolBinding": "HTTP+JSON",
      "protocolVersion": "1.0"
    }
  ],
  "capabilities": {"streaming": false, "pushNotifications": false},
  "securitySchemes": {
    "bearer": {"httpAuthSecurityScheme": {"scheme": "Bearer"}}
  },
  "securityRequirements": [{"schemes": {"bearer": {"list": []}}}],
  "defaultInputModes": ["text/plain", "application/json"],
  "defaultOutputModes": ["application/json"],
  "skills": [
    {
      "id": "review-python",
      "name": "Review Python",
      "description": "Reviews Python code.",
      "tags": ["code-review", "python"]
    },
    {
      "id": "review-typescript",
      "name": "Review TypeScript",
      "description": "Reviews TypeScript code.",
      "tags": ["code-review", "typescript"]
    }
  ]
}
```

**Tarea.** La unidad de trabajo. Un objeto asíncrono y con estado, con un ciclo de vida: `TASK_STATE_SUBMITTED` → `TASK_STATE_WORKING` → `TASK_STATE_COMPLETED` / `TASK_STATE_FAILED` / `TASK_STATE_CANCELED`. Un cliente envía un mensaje, el servidor crea la tarea y el cliente hace polling o se suscribe a las actualizaciones.

**Artefacto.** El tipo de resultado que produce una tarea. Texto, JSON estructurado, imagen, video, audio. Los artefactos son tipados: cada parte lleva uno de `text`, `raw`, `url` o `data` y puede nombrar su `mediaType`, de modo que las diferentes modalidades son de primera clase.

**Ciclo de vida opaco.** A2A no prescribe *cómo* el agente remoto resuelve la tarea. El cliente ve transiciones de estado y artefactos; la implementación es libre de usar cualquier framework.

### La división MCP/A2A

- **MCP** (Lección 13): agente ↔ herramienta. El agente lee/escribe vía JSON-RPC hacia un servidor de herramientas. Sin estado por defecto.
- **A2A**: agente ↔ agente. Protocolo entre pares; ambos lados son agentes con su propio razonamiento.

Los sistemas multiagente en producción usan ambos. Un par A2A llama a herramientas MCP de su lado. La división mantiene las dos preocupaciones bien separadas.

### Flujo de descubrimiento

```mermaid
sequenceDiagram
    participant C as Cliente
    participant S as Servidor del agente
    C->>S: GET /.well-known/agent-card.json
    S-->>C: Ficha del agente en JSON
    C->>S: POST /message:send (returnImmediately)
    S-->>C: task, TASK_STATE_SUBMITTED
    C->>S: GET /tasks/{id}
    S-->>C: TASK_STATE_WORKING
    C->>S: GET /tasks/{id}
    S-->>C: TASK_STATE_COMPLETED, artifacts
```

Estas son las rutas del binding HTTP+JSON, y cada petición lleva `A2A-Version: 1.0`. Por defecto `SendMessage` se bloquea hasta que la tarea alcanza un estado terminal o interrumpido, así que un cliente que hace polling establece `configuration.returnImmediately` para obtener la tarea de inmediato.

O con streaming: `POST /message:stream` devuelve Server-Sent Events (primero un `task`, luego eventos `statusUpdate` y `artifactUpdate`), y `/tasks/{id}:subscribe` se reconecta a una tarea en ejecución. El stream se cierra cuando la tarea alcanza un estado terminal; no hay un flag `final`.

### Autenticación

A2A admite tres patrones comunes:

- **Bearer token**: OAuth2 u opaco (`httpAuthSecurityScheme` o `oauth2SecurityScheme`).
- **mTLS**: TLS mutuo; las organizaciones demuestran su identidad entre sí (`mtlsSecurityScheme`).
- **API key**: una clave en una cabecera, parámetro de consulta o cookie (`apiKeySecurityScheme`).

La autenticación se declara en el Agent Card: `securitySchemes` nombra cada esquema y `securityRequirements` indica cuáles debe satisfacer un cliente. Los clientes descubren y cumplen.

### Más de 150 organizaciones en abril de 2026

La adopción empresarial impulsó la escala de A2A. Lo esencial: A2A se convirtió en la manera en que los sistemas de agentes empresariales cruzan los límites de confianza. Google Cloud lanzó el soporte de A2A en Vertex AI Agent Builder; Microsoft Agent Framework lo soporta; la mayoría de los frameworks principales (LangGraph, CrewAI, AutoGen) incluyen adaptadores de A2A.

### Dónde destaca A2A

- **Llamadas entre organizaciones.** Un agente en la empresa A llama a un agente en la empresa B. Sin A2A, cada par es un contrato a medida.
- **Frameworks heterogéneos.** Un agente LangGraph llama a un agente CrewAI que llama a un agente Python a medida. A2A normaliza.
- **Artefactos tipados.** Resultado en video, JSON estructurado, audio — todos de primera clase.
- **Tareas de larga duración.** Ciclo de vida opaco + polling hace que las tareas de horas sean sencillas.

### Dónde A2A tiene dificultades

- **Microllamadas sensibles a la latencia.** El ciclo de vida de A2A es asíncrono. Las llamadas agente-a-agente en submilisegundos no encajan; usa RPC directo.
- **Agentes fuertemente acoplados en el mismo proceso.** Si ambos agentes corren en el mismo proceso Python, el ida y vuelta HTTP de A2A es excesivo.
- **Equipos pequeños.** La sobrecarga de la especificación es real; los agentes solo internos pueden no necesitar esa formalidad.

### A2A frente a ACP, ANP, NLIP

Varias especificaciones relacionadas surgieron en 2024-2026:

- **ACP** (IBM/Linux Foundation) — predecesor de A2A, con un alcance más limitado.
- **ANP** (Agent Network Protocol) — centrado en el descubrimiento entre pares, descentralizado desde el principio.
- **NLIP** (Ecma Natural Language Interaction Protocol, estandarizado en diciembre de 2025) — tipo de contenido de lenguaje natural.

A2A es el protocolo entre pares más adoptado a fecha de abril de 2026. Consulta arXiv:2505.02279 (Liu et al., “A Survey of Agent Interoperability Protocols”) para la comparación.

```figure
sw-agent-card-discovery
```

## Constrúyelo

`code/main.py` implementa un servidor y un cliente A2A mínimos usando `http.server` y JSON, sobre el binding HTTP+JSON 1.0. El servidor:

- expone `/.well-known/agent-card.json`,
- acepta `POST /message:send`,
- gestiona el estado de las tareas,
- devuelve artefactos en `GET /tasks/{id}`.

El cliente:

- obtiene el Agent Card,
- envía un mensaje con `returnImmediately`,
- hace polling hasta la finalización,
- lee el artefacto.

Ejecuta:

```
python3 code/main.py
npx tsx code/main.ts
```

El script arranca el servidor en un hilo en segundo plano y luego ejecuta el cliente contra él. Ves el flujo completo: descubrimiento, envío, polling, artefacto.

## Úsalo

`outputs/skill-a2a-integrator.md` diseña una integración A2A: contenido del Agent Card, esquemas de tareas, elección de autenticación, streaming frente a polling.

## Envíalo a producción

Lista de verificación:

- **Fija la versión de la especificación.** A2A sigue evolucionando; cada entrada `supportedInterfaces` declara su `protocolVersion`, y los clientes envían `A2A-Version: 1.0`.
- **Creación de tareas idempotente.** Los envíos duplicados (reintentos de red) deben producir una sola tarea. Deduplica por el `messageId` del cliente.
- **Esquemas de artefactos.** Declara qué formas devuelve el agente; los consumidores deberían validar.
- **Límites de tasa + autenticación.** A2A es de cara al público; aplica la seguridad web estándar.
- **Cola de mensajes muertos para tareas fallidas.** Examina los patrones a lo largo del tiempo para detectar tipos de fallo recurrentes.

## Ejercicios

1. Ejecuta `code/main.py`. Confirma que el cliente descubre el servidor y recibe el artefacto correcto.
2. Añade una segunda habilidad al servidor (p. ej., "resumir"). Actualiza el Agent Card. Escribe un cliente que elija la habilidad según el tipo de tarea. Una petición 1.0 no tiene campo de habilidad, así que el servidor enruta por las partes del mensaje.
3. Implementa `POST /message:stream`: responde con Server-Sent Events (primero un `task`, luego eventos `statusUpdate`) y cierra el stream en un estado terminal. ¿Qué necesita hacer el cliente de manera diferente?
4. Lee la especificación de A2A (https://a2a-protocol.org/latest/specification/). Identifica tres cosas que la especificación exige y que esta demo no implementa.
5. Compara A2A (descubrimiento vía Agent Card) con MCP (listado de capacidades del lado del servidor vía `listTools`). ¿Cuál es el compromiso entre agentes autodescriptivos y sondeo de capacidades?

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|----------------|------------------------|
| A2A | “Agente-a-agente” | Protocolo entre pares para que los agentes llamen a otros agentes a través de sistemas. Google, 2025. |
| Agent Card | “La tarjeta de presentación del agente” | JSON en `/.well-known/agent-card.json` que describe habilidades, `supportedInterfaces`, autenticación. |
| Tarea | “La unidad de trabajo” | Objeto asíncrono y con estado, con un ciclo de vida; se producen artefactos al completarse. |
| Artefacto | “El resultado” | Salida tipada: texto, JSON estructurado, imagen, video, audio. Medios de primera clase. |
| Ciclo de vida opaco | “Cómo se resuelve es asunto del agente” | El cliente ve transiciones de estado; el servidor es libre de elegir framework/herramientas. |
| Descubrimiento | “Encontrar el agente” | `GET /.well-known/agent-card.json` devuelve la tarjeta. |
| MCP vs A2A | “Herramientas vs pares” | MCP: vertical, agente ↔ herramienta. A2A: horizontal, agente ↔ agente. |
| ACP / ANP / NLIP | “Protocolos hermanos” | Especificaciones adyacentes; A2A es la más adoptada en 2026. |

## Lecturas recomendadas

- [Especificación de A2A](https://a2a-protocol.org/latest/specification/) — la especificación canónica
- [Publicación de A2A v1.0.1](https://github.com/a2aproject/A2A/tree/v1.0.1): el `docs/specification.md` y el `specification/a2a.proto` etiquetados que sigue esta lección
- [Google Developers Blog — anuncio de A2A](https://developers.googleblog.com/en/a2a-a-new-era-of-agent-interoperability/) — publicación del lanzamiento en abril de 2025
- [Repositorio de A2A en GitHub](https://github.com/a2aproject/A2A) — implementaciones de referencia y SDKs
- [Liu et al. — A Survey of Agent Interoperability Protocols](https://arxiv.org/html/2505.02279v1) — comparación de MCP, ACP, A2A, ANP