# Proyecto final: Ecosistema de herramientas sin estado

> Un sistema de agentes de producción es un conjunto de fronteras, no un montón de funcionalidades. Este proyecto final separa una simulación en proceso legible de los clientes de protocolo, el servidor de autorización, el sandbox y el exportador de telemetría que un despliegue real todavía necesita.

**Tipo:** Construir
**Lenguajes:** Python (stdlib, simulación en proceso), TypeScript
**Prerrequisitos:** Fase 13 · 01 a 22, usando la revisión de MCP `2026-07-28`
**Tiempo:** ~120 minutos

## Objetivos de aprendizaje

- Componer llamadas a herramientas, resultados con forma de tarea, trabajo delegado, recursos de UI, política de autorización y registros de trazas en un solo flujo.
- Transportar la versión del protocolo, la identidad del cliente y las capacidades en cada solicitud MCP en lugar de depender de una sesión de conexión.
- Descubrir un servidor antes de usarlo y dirigir el trabajo largo mediante la extensión oficial de Tasks.
- Distinguir una simulación con forma de protocolo de una implementación de MCP, A2A, OAuth u OpenTelemetry.
- Mapear cada frontera simulada al componente de producción que debe reemplazarla.
- Mantener `AGENTS.md`, un Agent Skill, los adaptadores de runtime, las herramientas y la política de seguridad en sus roles correctos.
- Explicar qué afirmaciones se pueden verificar a partir de la salida local y cuáles necesitan pruebas de integración en vivo.

## El problema

Diseñar un sistema de investigación y elaboración de informes. Un usuario pide artículos sobre protocolos de agentes. El sistema busca en un catálogo de artículos, delega el resumen, genera un informe, devuelve un recurso de UI y registra la ruta a través del sistema.

Esa frase oculta varios contratos independientes:

- un esquema de herramientas orientado al modelo;
- un sobre de solicitud sin estado y un contrato de descubrimiento de servidores;
- una decisión de gateway sobre actor, alcance e identidad de herramienta;
- un contrato de operación de larga duración;
- un protocolo de delegación;
- un puente entre host y aplicación;
- propagación y exportación de trazas;
- un procedimiento operativo reutilizable.

`code/main.py` mantiene esas fronteras visibles con funciones y diccionarios Python ordinarios. No abre un transporte, no contacta arXiv, no realiza OAuth, no llama a un servidor A2A, no renderiza una MCP App ni exporta telemetría. Esto hace que el flujo de control sea fácil de inspeccionar sin presentar la simulación como un servicio conforme.

## El concepto

### Arquitectura objetivo

```mermaid
flowchart LR
  U[Usuario] --> C[Cliente del agente]
  C --> G[Pasarela de autorización]
  G --> M[Servidor MCP de investigación]
  M --> T[Herramientas de búsqueda e informes]
  M --> R[Recursos y prompts]
  M --> Q[Almacén de tareas]
  M --> A[Cliente A2A]
  A --> W[Agente redactor]
  M --> UI[Recurso de la aplicación MCP]
  C --> O[Exportador de telemetría]
  G --> O
  M --> O
  A --> O
```

La arquitectura es una composición conceptual de patrones de protocolo públicos. No es una afirmación sobre los detalles internos privados de ningún producto.

### Traza objetivo

```mermaid
flowchart TD
  I[agent.invoke_agent] --> SD[server/discover]
  I --> L1[llm.chat]
  I --> S[tools/call: arxiv_search]
  I --> D[A2A SendMessage]
  D --> X[Ejecución interna del agente redactor]
  I --> G[tools/call: generate_report]
  G --> K[Consultas periódicas a tasks/get]
  K --> V[Tarea completada con el resultado final]
  V --> UI[Recurso del informe ui://]
  I --> L2[Síntesis final con llm.chat]
```

En una implementación real, cada salto propaga el contexto de traza. Los nombres y atributos de los spans deben seguir las convenciones semánticas de OpenTelemetry admitidas por la versión de instrumentación elegida. Por sí solo, un identificador de traza compartido no prueba el parentesco correcto, la exportación ni la ingesta en el backend.

### Superficies de protocolo actuales

Usa los nombres de métodos definidos por el protocolo actual, no nombres recordados de un borrador antiguo:

| Frontera | Superficie actual | Lo que simula el proyecto final |
|---|---|---|
| Descubrimiento MCP | `server/discover` obligatorio | Una función directa que devuelve versiones, capacidades e identidad del servidor |
| Contexto de solicitud MCP | Versión, capacidades e identidad del cliente en cada `params._meta` | Metadatos de solicitud nuevos pasados a cada llamada simulada |
| Llamada a herramienta MCP | `tools/call` | Despacho directo a una función Python |
| Sondeo de tareas MCP | `io.modelcontextprotocol/tasks` con `tasks/get` | Un handle funcional seguido de una tarea completada que transporta su resultado final |
| Delegación A2A | `SendMessage` en gRPC y JSON-RPC; `POST /message:send` en HTTP+JSON | Un span anidado sin llamada remota ni retraso artificial |
| MCP App que llama a una herramienta del servidor | `app.callServerTool({ name, arguments })` | Una cadena HTML sin puente en vivo |
| Autorización OAuth | Servidor de autorización, metadatos de recurso protegido, validación de audiencia y alcance | Búsqueda estática de tokens y pertenencia a alcances |
| OpenTelemetry | SDK, propagador, exportador y colector o backend | Diccionarios de spans en memoria |

Los nombres del protocolo son solo la primera capa. Las pruebas de producción deben ejercitar la serialización, los fallos de autenticación, la cancelación, los timeouts, los reintentos y la compatibilidad de versiones a través del cable real.

### El MCP sin estado cambia la frontera de integración

La revisión `2026-07-28` elimina las sesiones de protocolo y el handshake `initialize` / `notifications/initialized`. También elimina `Mcp-Session-Id`. Cada solicitud lleva estos campos `_meta` con espacio de nombres:

```json
{
  "io.modelcontextprotocol/protocolVersion": "2026-07-28",
  "io.modelcontextprotocol/clientCapabilities": {
    "extensions": {
      "io.modelcontextprotocol/tasks": {}
    }
  },
  "io.modelcontextprotocol/clientInfo": {
    "name": "capstone-client",
    "version": "1.0.0"
  }
}
```

El servidor debe implementar `server/discover`. Los resultados ordinarios usan `resultType: "complete"`; un handle de tarea usa `resultType: "task"`. Cada resultado debería identificar al servidor en `_meta.io.modelcontextprotocol/serverInfo`.

La extensión de tareas tiene `tasks/get`, `tasks/update` y `tasks/cancel`. Una herramienta puede devolver primero `resultType: "task"`; `tasks/get` en sí devuelve `resultType: "complete"`, y la `Task` completada contiene el resultado final. Los antiguos métodos `tasks/result` y `tasks/list` no forman parte de la extensión actual. Un cliente debe anunciar `io.modelcontextprotocol/tasks` en la misma solicitud que puede recibir un handle de tarea. Si no lo hace, el servidor devuelve `-32021` con `requiredCapabilities` con la forma del objeto de capacidades de cliente faltante, incluido `extensions.io.modelcontextprotocol/tasks`.

### Postura de seguridad

El despliegue previsto usa defensa en profundidad:

- autorización OAuth con PKCE donde el tipo de cliente lo requiere;
- vinculación de recurso y audiencia para los tokens de acceso emitidos;
- RBAC del gateway que comprueba la herramienta y el alcance solicitados;
- credenciales upstream conservadas fuera del contexto visible para el modelo;
- un manifiesto de descripciones de herramientas fijado o revisado;
- una revisión de Rule of Two para entradas no confiables, datos sensibles y acciones con consecuencias;
- un sandbox de ejecución cuyos límites de sistema de archivos, procesos, red, credenciales y recursos se aplican fuera de la skill.

La demo implementa solo tokens estáticos, comprobaciones de alcance y hashes de descripciones. Es útil para el flujo de políticas, no para la validación de seguridad.

### Las skills son procedimiento, no transporte

Un Agent Skill puede indicar al runtime cómo ejecutar el flujo de trabajo de investigación, qué contratos de herramientas esperar, qué evidencia guardar y cuándo detenerse. No puede hacer que exista un servidor MCP, establecer compatibilidad con A2A, conceder alcances ni crear un sandbox.

```mermaid
flowchart TD
  RI[Instrucciones del repositorio] --> H[Entorno de ejecución anfitrión]
  SK[Procedimiento de la habilidad del agente] --> H
  H --> P[Política de invocación y permisos]
  P --> MCP[Adaptador del cliente MCP]
  P --> A2A[Adaptador del cliente A2A]
  P --> EX[Ejecutor aislado]
```

Entrega el directorio completo de la skill cuando el procedimiento referencie archivos complementarios. El artefacto plano de este proyecto final antiguo es un plano del curso, no una prueba de que un host preserve un paquete portátil. Las lecciones 24 a 27 construyen y prueban el ciclo de vida completo del paquete.

### Los metadatos del artefacto del curso son un adaptador local

El catálogo del curso y el instalador reconocen archivos planos llamados `skill-*.md`, pero eso es una convención del repositorio y no el contrato de paquete portátil de Agent Skills. Su parser mínimo de frontmatter lee solo las claves de nivel superior. Por eso, esta lección mantiene los campos de identidad portátiles y los campos del catálogo del curso al mismo nivel:

```yaml
---
name: ecosystem-blueprint
description: Produce a full Phase 13 ecosystem architecture for a product need.
version: "1.0.0"
phase: "13"
lesson: "23"
tags: [mcp, capstone, ecosystem, architecture, a2a, otel]
---
```

`name` y `description` son los campos de identidad portátiles. `version`, `phase`, `lesson` y `tags` son extensiones de catálogo específicas del curso. El parser del curso requiere `tags` como una lista en línea para que `--tag capstone` pueda coincidir con ella.

Una skill de directorio portátil puede usar el mapa opcional `metadata` para datos de extensión con valores de cadena. Eso no hace que `metadata` sea intercambiable con el esquema de catálogo de este repositorio. Si este archivo plano anida `version` o `tags` debajo de `metadata`, el parser mínimo omite esas claves indentadas, el catálogo registra una versión vacía y el filtrado por etiquetas no puede encontrar el artefacto. Los hosts de producción deberían usar un parser YAML seguro y validar su propio esquema documentado.

### Simulación frente a producción

| Capa | `code/main.py` | Reemplazo de producción | Evidencia requerida |
|---|---|---|---|
| Descubrimiento | `server_discover()` más `TOOLS` estático | `server/discover` seguido de `tools/list` consciente de la caché | Transcripción del cable, orden determinista y validación de esquema |
| Autenticación | Diccionario indexado por token | Autorización OAuth y validación del servidor de recursos | Pruebas de emisor, audiencia, alcance, expiración y fallos |
| Autorización | Pertenencia a alcances | Política de gateway ligada a actor, herramienta, objetivo y tenant | Casos de auditoría de permiso y denegación |
| Búsqueda | Fixtures estáticos de artículos | API de búsqueda o servidor MCP | Pruebas de procedencia de fuentes, ranking y errores |
| Tareas | Handle local más `tasks/get` inmediato | Almacén duradero de `io.modelcontextprotocol/tasks` con `tasks/get`, `tasks/update`, `tasks/cancel` y TTL | Pruebas de transición de estados, entrada, cancelación y recuperación |
| Delegación | Sleep más span anidado | Cliente A2A y Agent Card remota | Pruebas de contrato, timeout, reintento y opacidad |
| App | Cadena HTML y URI | Recurso de MCP Apps y puente `App` | Pruebas de CSP, permisos, llamadas a herramientas y navegador |
| Telemetría | Lista en memoria | SDK de OTel y exportador | Recibo del colector y aserciones de trace-parent |
| Sandbox | Ninguno | Ejecutor aislado impuesto por el host | Pruebas de escape, egreso, secretos y límites de recursos |

Esta tabla es la frontera de traspaso. Una ejecución local en verde valida solo la simulación.

### Mapa de la Fase 13

| Lecciones | Contribución |
|---|---|
| 01-05 | Interfaces de herramientas, llamadas, esquemas, resultados estructurados y validación determinista |
| 06-14 | Sobres de solicitud MCP sin estado, descubrimiento, transportes, recursos, prompts, extensiones y Apps |
| 15-18 | Defensas contra el envenenamiento, OAuth, gateways, registros y autenticación de producción |
| 19 | Delegación de mensajes y tareas A2A |
| 20 | Diseño de trazas de OpenTelemetry GenAI |
| 21 | Enrutamiento de proveedores de modelos |
| 22 | Contrato de skill portátil y frontera de runtime |

```figure
t3-capstone-chain
```

## Constrúyelo

Ejecuta el harness en proceso:

```bash
cd phases/13-tools-and-protocols/23-capstone-tool-ecosystem
python3 code/main.py
npx tsx code/main.ts
```

Inspecciona seis cosas:

1. `server/discover` anuncia la revisión `2026-07-28` y la extensión de Tasks.
2. Alice puede leer y generar un informe, mientras que la llamada de Bob con alcance de escritura se deniega.
3. Cada span local en una ejecución del orquestador comparte un identificador de traza y registra los identificadores de los spans padre.
4. El informe comienza como un handle de tarea. `tasks/get` devuelve una tarea completada cuyo resultado final contiene texto y una referencia `ui://`.
5. El escritor delegado sigue siendo opaco porque el orquestador registra solo el span de frontera.
6. Ninguna salida afirma que haya ocurrido una conexión de red, un intercambio OAuth, una exportación al colector, un renderizado en navegador o una ejecución en sandbox.

El script se ejecuta dos veces, por lo que produce dos trazas raíz. Las entradas de auditoría son locales al proceso y se restablecen en la siguiente ejecución.

## Úsalo

Promueve una capa a la vez:

1. Reemplaza `server_discover()` y la lista estática de herramientas con llamadas reales a `server/discover` y `tools/list`. Envía versión, identidad y capacidades en cada solicitud.
2. Reemplaza los tokens estáticos con un servidor de autorización y validación de recurso protegido.
3. Implementa la extensión `io.modelcontextprotocol/tasks` y prueba `tasks/get`, `tasks/update`, `tasks/cancel`, timeout, TTL y recuperación tras reinicio. No añadas `tasks/result` ni `tasks/list`.
4. Reemplaza el stub de delegación con un cliente A2A que resuelva un Agent Card y envíe un mensaje.
5. Construye la App con el SDK oficial y llama a las herramientas del servidor a través de `app.callServerTool`.
6. Exporta los spans a un colector de pruebas y verifica el parentesco en el receptor.
7. Ejecuta las herramientas y los scripts dentro del contrato de sandbox de la Lección 26.
8. Empaqueta el procedimiento como un paquete de directorio completo y pasa la puerta de release de la Lección 27.

Cada promoción necesita una prueba de integración que cruce la nueva frontera. No elimines las pruebas de políticas de niveles inferiores cuando el cable se vuelva real.

## Publícalo

Esta lección produce `outputs/skill-ecosystem-blueprint.md`, un artefacto de curso heredado de un solo archivo. Pide una arquitectura de una página que cubra primitivas, seguridad, delegación, telemetría, empaquetado y el riesgo operativo más difícil. Sus campos de catálogo de nivel superior son ejercitados por los parsers reales de catálogo e instalador del repositorio.

Como no es un paquete de directorio, no puede llevar referencias, scripts, assets ni fixtures de evaluación. Usa el formato de paquete de las Lecciones 22 y 24 a 27 al publicar una skill reutilizable fuera de este curso.

## Ejercicios

1. Ejecuta `code/main.py`. Separa los hechos demostrados por la salida de las afirmaciones de producción que todavía necesitan evidencia de integración.
2. Añade un segundo backend estático y define la regla de colisión para dos herramientas con el mismo nombre. Después reemplaza ambas listas con llamadas reales a `tools/list`.
3. Reemplaza el stub del escritor por un servidor de pruebas A2A. Registra el Agent Card, la solicitud de mensaje, la ruta de timeout y el artefacto devuelto.
4. Añade un almacén de tareas que sobreviva a un reinicio del proceso. Demuestra que un cliente puede reanudar con `tasks/get`, respetar `pollIntervalMs` y leer el resultado final de la tarea completada sin `tasks/result`.
5. Construye una MCP App mínima y verifica `app.callServerTool` en un navegador con una CSP restrictiva y permisos explícitos.
6. Exporta los spans simulados a través de un SDK de OTel hacia un colector local. Verifica la recepción, los identificadores de traza, el parentesco y el estado de error.
7. Escribe `AGENTS.md` para las reglas de mantenimiento de todo el repositorio y un paquete de skill aparte para el procedimiento de investigación reutilizable. Explica por qué ninguno de los dos concede autoridad sobre las herramientas.

## Términos clave

| Término | Lo que dice la gente | Qué significa en realidad |
|---|---|---|
| Proyecto final | "Todo conectado entre sí" | Una integración por etapas cuyas fronteras simuladas y reales permanecen explícitas |
| Simulación con forma de protocolo | "Es básicamente MCP" | Datos y llamadas locales que se asemejan a un protocolo sin implementar su contrato de cable |
| Extensión de Tasks | "Llamada a herramienta larga" | Un ciclo de vida opcional `io.modelcontextprotocol/tasks` con identidad duradera, sondeo, entrada del cliente, resultado final y semántica de cancelación |
| Frontera de opacidad | "El otro agente se encarga" | Quien llama ve la interfaz declarada y los artefactos, no el razonamiento privado ni el estado interno |
| Adaptador de runtime | "Integración de la skill" | Código del host que mapea el procedimiento portátil a descubrimiento, invocación, herramientas, políticas y contexto |
| Evidencia de integración | "Pasó la prueba" | Una transcripción, un artefacto o una observación del lado del receptor que prueba que se cruzó la frontera real |

## Lecturas adicionales

- [Especificación MCP 2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28) para solicitudes sin estado, descubrimiento, herramientas, autorización y comportamiento de transporte.
- [Cambios clave de MCP 2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28/changelog) para la eliminación de sesiones, los metadatos por solicitud, MRTR, las extensiones y las obsolescencias.
- [Extensión de Tasks de MCP](https://tasks.extensions.modelcontextprotocol.io/specification/draft/tasks) para `tasks/get`, `tasks/update`, `tasks/cancel` y los resultados finales que transportan las tareas terminales.
- [SDK de MCP Apps](https://github.com/modelcontextprotocol/ext-apps/blob/main/docs/overview.md) para `App` y `app.callServerTool`.
- [Protocolo A2A](https://a2a-protocol.org/latest/) para Agent Cards, entrega de mensajes, tareas, artefactos y vinculaciones de transporte.
- [Convenciones semánticas de OpenTelemetry GenAI](https://opentelemetry.io/docs/specs/semconv/gen-ai/) para las convenciones de trazas y atributos.
- [Especificación de Agent Skills](https://agentskills.io/specification) para el contrato de paquete portátil usado por la capa de procedimientos.