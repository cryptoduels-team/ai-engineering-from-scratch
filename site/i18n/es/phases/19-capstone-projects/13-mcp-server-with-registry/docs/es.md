# Proyecto final 13: Servidor MCP sin estado con registro y gobernanza

> MCP en producción no es un proceso de servidor único. Es una cadena de contratos: metadatos publicables, descubrimiento en vivo, un sobre de solicitud sin estado, autorización, política, auditoría y evidencia de despliegue.

**Tipo:** Proyecto final
**Lenguajes:** Modelos de referencia en Python y TypeScript; cualquier lenguaje de producción
**Prerrequisitos:** Fase 11, Fase 13, Fase 14, Fase 17 y Fase 18
**Análisis MCP en profundidad requeridos:** [Lección 28: Contratos de herramientas](../../../13-tools-and-protocols/28-mcp-tool-contracts-and-content/docs/en.md), [Lección 29: Fiabilidad](../../../13-tools-and-protocols/29-mcp-reliability-cancellation-and-flow-control/docs/en.md), [Lección 30: Cadena de suministro del Registry](../../../13-tools-and-protocols/30-mcp-registry-supply-chain-and-drift/docs/en.md) y [Lección 31: Operaciones de conformidad](../../../13-tools-and-protocols/31-mcp-conformance-versioning-and-operations/docs/en.md)
**Objetivo de protocolo:** MCP `2026-07-28`
**Tiempo:** ~25 horas

## Objetivos de aprendizaje

- Implementar el sobre de solicitudes y resultados MCP sin estado.
- Mantener los metadatos del Registry separados del descubrimiento de protocolo en vivo.
- Construir un descubrimiento de herramientas determinístico y consciente de la caché.
- Aplicar emisor, audiencia, alcance y política de aprobación en cada llamada a herramienta.
- Desplegar Streamable HTTP sin afinidad de sesión.
- Demostrar el comportamiento en los límites de cable, autorización, política, Registry y auditoría.

## Ruta de prerrequisitos MCP requerida

Completa las cuatro lecciones enlazadas de la Fase 13 en orden antes de considerar este capstone listo para producción:

1. [Lección 28](../../../13-tools-and-protocols/28-mcp-tool-contracts-and-content/docs/en.md) define los contratos de herramienta, esquema, contenido, paginación, completado, enrutamiento y errores que este servidor debe exponer.
2. [Lección 29](../../../13-tools-and-protocols/29-mcp-reliability-cancellation-and-flow-control/docs/en.md) define las condiciones de carrera de cancelación, los plazos límite, la idempotencia, la contrapresión, los reintentos y el comportamiento de reconexión.
3. [Lección 30](../../../13-tools-and-protocols/30-mcp-registry-supply-chain-and-drift/docs/en.md) define el espacio de nombres, la procedencia, el pin de admisión, el estado del Registry, la desviación, el libro de admisión y la evidencia de reversión.
4. [Lección 31](../../../13-tools-and-protocols/31-mcp-conformance-versioning-and-operations/docs/en.md) define las transcripciones doradas y negativas, las eras de versión estrictas, las comprobaciones diferenciales de SDK, las pruebas de proxy, la redacción, la salud y el bloqueo de release.

El capstone integra esos artefactos. No los sustituye con una única prueba de SDK del camino feliz.

## El problema

Una plataforma interna necesita herramientas de datos de solo lectura y un pequeño conjunto de herramientas que modifican estado. Los desarrolladores deben poder descubrir el servidor, entender cómo conectarse, inspeccionar sus capacidades en vivo y llamar solo a las operaciones para las que están autorizados.

La parte difícil no es registrar una función. La parte difícil es mantener alineadas seis verdades distintas:

1. `server.json` indica dónde se puede instalar o alcanzar el servidor.
2. `server/discover` indica qué admite ahora mismo el proceso en vivo.
3. Cada solicitud indica qué revisión de protocolo y capacidades de cliente usa.
4. La autorización vincula al llamador con el emisor, recurso y alcances correctos.
5. La política decide si esta acción concreta puede ejecutarse.
6. La evidencia de auditoría registra qué cruzó el límite sin filtrar secretos ni cargas sensibles.

Si alguna de estas se desvía, la plataforma puede listar un servidor que no se puede alcanzar, enrutar a un cliente incompatible, aceptar un token emitido para otro recurso o exponer una acción destructiva sin la revisión esperada.

## Las dos capas de descubrimiento

El Registry y el servidor MCP en vivo responden a preguntas distintas.

| Capa | Contrato | Pregunta que responde |
|---|---|---|
| Publicación | `server.json` y API del Registry | ¿Qué es este servidor, dónde está su paquete o endpoint remoto y cómo se configura? |
| Ejecución | `server/discover` | ¿Qué versiones de protocolo, capacidades, extensiones e identidad de servidor admite este proceso? |

El Registry oficial usa un esquema versionado `server.json`. Una entrada remota puede nombrar una URL de Streamable HTTP:

```json
{
  "$schema": "https://static.modelcontextprotocol.io/schemas/2025-12-11/server.schema.json",
  "name": "com.example/internal-readonly",
  "title": "Internal Read-Only Tools",
  "description": "Read-only incident and data lookup tools.",
  "version": "1.0.0",
  "remotes": [
    {
      "type": "streamable-http",
      "url": "https://mcp.internal.example.com/readonly"
    }
  ]
}
```

La versión del esquema del Registry y la revisión del protocolo MCP son independientes. No reescribas una fecha para que coincida con la otra. Valida cada documento contra su propio contrato.

La validez del esquema no prueba la propiedad del espacio de nombres. Un publicador verificado para `example.com` usa el espacio de nombres DNS inverso `com.example/*` o uno de sus espacios de nombres hijos. El flujo de autenticación del Registry prueba esa propiedad. Dejar las etiquetas de dominio en su orden habitual nombra un espacio de nombres distinto.

La función `validate_registry_document` del modelo de stdlib es, intencionadamente, un validador parcial de perfiles remotos. Comprueba los campos oficiales obligatorios `name`, `description` y `version`; el opcional `title`; las restricciones de nombre y longitud publicadas; la forma de la versión concreta; y la forma de la URL HTTP(S) de cada remoto `streamable-http` o `sse`. Además exige una lista `remotes` no vacía porque este capstone siempre sondea en vivo un remoto. `validate_publisher_namespace` comprueba por separado el nombre contra el dominio verificado del publicador, mientras que `validate_runtime_alignment` compara el nombre y la versión de la publicación con el `serverInfo` en vivo. El esquema oficial también admite registros de solo paquete y más campos remotos. Antes de publicar, valida el documento completo con el JSON Schema oficial fijado (pin) o con `mcp-publisher`; no presentes este subconjunto sin dependencias como una validación completa del esquema.

El servidor debe implementar `server/discover`; un cliente puede llamarlo antes que otros métodos. El cliente de este capstone lo hace tras resolver el endpoint, y recibe la revisión de protocolo actual y las capacidades en vivo:

```json
{
  "resultType": "complete",
  "supportedVersions": ["2026-07-28"],
  "capabilities": {
    "tools": {
      "listChanged": false
    }
  },
  "_meta": {
    "io.modelcontextprotocol/serverInfo": {
      "name": "com.example/internal-readonly",
      "version": "1.0.0"
    }
  },
  "ttlMs": 3600000,
  "cacheScope": "public"
}
```

Un catálogo privado puede indexar datos adicionales de propiedad, revisión o ciclo de vida, pero no debe inventar esos datos como campos de cable MCP ni como campos raíz de `server.json`. Guarda la política organizacional junto al registro publicado. Cuando sean necesarios metadatos personalizados públicos, usa la extensión `_meta.io.modelcontextprotocol.registry/publisher-provided` del Registry y quédate dentro de su límite de 4 KB.

## Núcleo MCP sin estado

La revisión MCP `2026-07-28` elimina las sesiones de protocolo y el handshake `initialize` / `notifications/initialized`. También elimina `Mcp-Session-Id`.

Cada solicitud lleva el contexto de protocolo en `params._meta`:

```json
{
  "io.modelcontextprotocol/protocolVersion": "2026-07-28",
  "io.modelcontextprotocol/clientCapabilities": {},
  "io.modelcontextprotocol/clientInfo": {
    "name": "internal-platform-client",
    "version": "1.0.0"
  }
}
```

La versión y las capacidades son hechos de la solicitud, no hechos de la conexión. Un balanceador de carga puede enviar solicitudes consecutivas a réplicas sanas distintas porque cualquier réplica puede validar la solicitud a partir del propio mensaje.

Los resultados ordinarios incluyen `resultType: "complete"`. Los servidores deberían colocar su identidad en `_meta.io.modelcontextprotocol/serverInfo` en cada resultado. Una versión de protocolo ausente o que no es cadena es invalid params `-32602`. El error `-32022` es solo para una cadena aportada que no está soportada, con exactamente `{"supported": ["2026-07-28"], "requested": "..."}` como su data.

### Descubrimiento cacheable

`tools/list` debe ser determinístico para el mismo conjunto efectivo de herramientas. El resultado incluye:

- `ttlMs`, una pista de frescura para el cliente;
- `cacheScope`, ya sea `public` o `private`;
- un orden de herramientas estable para que las listas idénticas puedan reutilizar cachés de prompts;
- `resultType: "complete"` y metadatos de identidad del servidor.

La autorización por usuario normalmente debería producir `cacheScope: "private"`. No pongas la visibilidad de herramientas específica del usuario detrás de una caché pública compartida.

## Streamable HTTP

Un servidor de red expone un único endpoint MCP que acepta POST. Cada solicitud o notificación JSON-RPC tiene su propio POST.

Para una solicitud, el servidor devuelve un único objeto JSON o un flujo SSE acotado a esa solicitud. Una solicitud `subscriptions/listen` de larga duración transporta notificaciones de cambio solo si el cliente las activó previamente. No existe flujo GET independiente, DELETE de sesión, encabezado de sesión ni reemisión de `Last-Event-ID` en el transporte actual.

Cada solicitud incluye:

- `MCP-Protocol-Version`, coincidiendo con los metadatos del cuerpo;
- `Mcp-Method`, coincidiendo con el método JSON-RPC;
- `Mcp-Name` para `tools/call`, `resources/read` y `prompts/get`;
- `Accept: application/json, text/event-stream`.

Rechaza los encabezados espejo discordantes con el error `-32020` especificado. Valida `Origin`, enlaza los servidores de desarrollo local al loopback, autentica a los clientes remotos y trata una respuesta SSE con ámbito de solicitud cerrada como una cancelación.

```mermaid
flowchart LR
  R[API de registro] --> J[server.json]
  J --> C[Cliente MCP]
  C --> D[server/discover]
  C --> L[tools/list]
  C --> G[Compuerta de autorización y políticas]
  G --> RO[Réplicas MCP de solo lectura]
  G --> RW[Réplicas MCP con cambios de estado]
  RO --> A[Sumidero de auditoría]
  RW --> H[Registro de aprobaciones]
  RW --> A
```

```figure
cf-mcp-gate
```

## Autorización y política

Los metadatos de transporte no son autorización. Valida la autorización en cada llamada.

Para servidores remotos:

1. Descubre los metadatos de recurso protegido.
2. Selecciona el servidor de autorización para ese recurso.
3. Prefiere los Client ID Metadata Documents para el registro de clientes. Trata el Dynamic Client Registration como soporte de compatibilidad.
4. Envía el indicador de recurso durante la autorización.
5. Valida un valor `iss` devuelto contra el servidor de autorización registrado para el flujo.
6. Indexa las credenciales de cliente por emisor. Nunca reutilices datos de registro entre emisores.
7. Valida en el servidor MCP el emisor, la audiencia o el recurso, la expiración y los alcances del token.
8. Aplica una segunda decisión de política a la herramienta y los argumentos concretos.

Las anotaciones de herramientas como `readOnlyHint` y `destructiveHint` ayudan a los clientes a presentar el riesgo. No son controles de autorización fiables.

### La aprobación es un registro, no un alcance mágico

Una llamada que modifica estado necesita un registro de aprobación vinculado al actor, la herramienta, los argumentos normalizados o su digest, el entorno de destino, la expiración y la política de uso único o repetido. Un mensaje de chat, por sí solo, no es prueba de aprobación.

El modelo Python calcula el hash de un JSON canónico con claves ordenadas y luego vincula ese digest con el subject del token, el nombre de la herramienta, la URL del servidor y la expiración. Reproducir el registro tras cambiar aunque sea un argumento falla antes de que se ejecute el handler. La aprobación es evidencia separada, no un alcance añadido al token de acceso.

Mantén las herramientas de alto riesgo en una superficie revisable por separado cuando eso reduzca materialmente el radio de impacto. La separación solo es útil si las credenciales, la política, la identidad de despliegue y los controles de auditoría también están separados.

## Constrúyelo

### 1. Modela los metadatos de publicación

Crea `server.json` y valida su esquema. Incluye un nombre estable dentro del espacio de nombres autenticado para el publicador, más la versión, la descripción, los metadatos oficiales `repository` o `packages` cuando aplique, y un transporte remoto o stdio. Guarda los secretos como entradas declaradas de variables de entorno, nunca como valores literales.

### 2. Implementa el descubrimiento en vivo

Implementa `server/discover` antes de cualquier RPC de funcionalidad. Anuncia las versiones de protocolo compatibles, las capacidades, las extensiones y la identidad del servidor. Añade un caso de rechazo de versión usando `-32022`.

### 3. Implementa el sobre sin estado

Exige versión de protocolo y capacidades de cliente en cada solicitud. Devuelve `resultType` e identidad del servidor en cada resultado. Elimina el estado de inicialización, las cachés de capacidades con ámbito de conexión y los identificadores de sesión.

### 4. Construye la superficie de herramientas

Comienza con dos herramientas de solo lectura y una herramienta que modifica estado. Dale a cada una un JSON Schema acotado, una descripción precisa, una forma de resultado determinística y anotaciones honestas. Añade esquemas de salida cuando los clientes dependan de resultados estructurados.

### 5. Añade listado consciente de la caché

Devuelve las herramientas en orden estable con `ttlMs` y `cacheScope`. Ejercita por separado la expiración de la caché y el comportamiento de las notificaciones de cambio de lista.

### 6. Añade autorización y política

Valida emisor, audiencia, expiración y alcance. Ejecuta una decisión de política para cada llamada a herramienta. Vincula las aprobaciones a acciones de alto riesgo exactas. Rechaza aprobaciones ausentes o vencidas antes de ejecutar un handler.

### 7. Separa la validación del Registry y la validación en ejecución

Valida el registro estático `server.json` y luego sondea el endpoint remoto con `server/discover`. Informa desviaciones cuando el remoto publicado, la identidad, la versión o las capacidades requeridas discrepan del proceso en vivo.

### 8. Añade evidencia de auditoría

Registra actor, emisor, recurso, herramienta, decisión de política, identificador de solicitud, contexto de trazas, latencia y resultado. Redacta o calcula el digest de los argumentos y resultados sensibles antes de la persistencia. Mantén el sink de auditoría fuera del contexto visible para el modelo.

### 9. Ejercita el escalado horizontal

Coloca dos réplicas sin estado detrás de un balanceador de carga. Envía al menos 100 solicitudes concurrentes. Demuestra que la corrección no depende de la afinidad. Si una herramienta necesita estado entre llamadas, emite un handle opaco explícito y guárdalo en un sistema durable compartido.

### 10. Cruza el cable real

Ejecuta comprobaciones de conformidad contra el binario real del servidor. Captura encabezados de solicitud y cuerpos JSON, no solo objetos del SDK. Ejercita versión incorrecta, encabezados discordantes, alcance faltante, audiencia incorrecta, argumentos malformados, fallo del handler, cancelación y expiración de caché.

## Paquete de evidencia requerido

Una entrega está incompleta hasta que contiene las cinco clases de evidencia:

| Evidencia | Prueba mínima | Lección de origen |
|---|---|---|
| Cable | Encabezados crudos y cuerpos JSON-RPC redactados para casos dorados y negativos, incluidos fallo de tipo de metadatos, encabezados discordantes, versión no soportada, `resultType` ausente o desconocido, notificación sin respuesta y coincidencia del ID de respuesta | [Lección 31](../../../13-tools-and-protocols/31-mcp-conformance-versioning-and-operations/docs/en.md) |
| Proxy | El mismo caso estable ejecutado directamente y a través del intermediario desplegado, con estados y digests de cuerpo de ingress, origin y egress; demuestra que los errores de protocolo no se colapsan en respuestas 500 genéricas y que el streaming no se almacena en búfer | [Lecciones 29](../../../13-tools-and-protocols/29-mcp-reliability-cancellation-and-flow-control/docs/en.md) y [31](../../../13-tools-and-protocols/31-mcp-conformance-versioning-and-operations/docs/en.md) |
| Admisión | Espacio de nombres del publicador verificado, digest inmutable del registro del Registry, procedencia del artefacto o del remoto, observación en vivo de identidad y capacidades de `server/discover`, pin de descriptor, estado actual del Registry y evento del libro de admisión | [Lección 30](../../../13-tools-and-protocols/30-mcp-registry-supply-chain-and-drift/docs/en.md) |
| Reintento | Una carrera entre cancelación y completado, timeout explícito, reintento seguro de lectura, clave de idempotencia de mutación, reobtención tras reconexión y prueba de que la cancelación de una solicitud no puede convertirse silenciosamente en cancelación de una tarea durable | [Lección 29](../../../13-tools-and-protocols/29-mcp-reliability-cancellation-and-flow-control/docs/en.md) |
| Reversión | Versión anterior exacta, digests de admisión y de artefacto, pin de descriptor, estado del Registry activo, ventana de salud actual, resultado de la restauración de rutas y evidencia de decisión redactada | [Lecciones 30](../../../13-tools-and-protocols/30-mcp-registry-supply-chain-and-drift/docs/en.md) y [31](../../../13-tools-and-protocols/31-mcp-conformance-versioning-and-operations/docs/en.md) |

Guarda un digest del paquete redactado junto con el release. Si falta alguna clase, retén el release. No infieras el comportamiento del proxy desde un dispatcher en proceso, la admisión desde la presencia en el Registry, la seguridad de reintentos desde un nuevo id JSON-RPC, ni la preparación de reversión desde “el despliegue anterior.”

## Modelos de referencia locales

El modelo Python demuestra metadatos del Registry, validación del espacio de nombres DNS inverso del publicador, comprobaciones de identidad de publicación a ejecución, descubrimiento en vivo, listado determinístico de herramientas, metadatos por solicitud, comprobaciones de emisor confiable, audiencia, expiración y alcance, aprobaciones vinculadas a acciones, un validador parcial del Registry documentado, política y auditoría sin abrir un socket de red:

```bash
cd phases/19-capstone-projects/13-mcp-server-with-registry
python3 code/main.py
npx tsx code/main.ts
python3 -m unittest discover -s code/tests -v
```

El proyecto TypeScript expone la forma JSON-RPC sin estado sobre stdio sin un SDK de MCP. Su ruta `tools/call` aplica los mismos esquemas de entrada acotados anunciados por `tools/list`; los argumentos inválidos para una herramienta conocida devuelven un resultado completo con `isError: true` sin invocar el executor:

```bash
cd phases/19-capstone-projects/13-mcp-server-with-registry/code/ts
npm install
npm run typecheck
npm test
npm run demo
```

Estos modelos prueban la lógica de los contratos a nivel local. No prueban encabezados HTTP, el intercambio OAuth, la publicación en el Registry, la integración con OPA, el balanceo de carga ni la recepción en el collector.

## Ejemplo en el cable

```http
POST /mcp HTTP/1.1
Host: mcp.internal.example.com
Content-Type: application/json
Accept: application/json, text/event-stream
MCP-Protocol-Version: 2026-07-28
Mcp-Method: tools/call
Mcp-Name: postgres.readonly
Authorization: Bearer REDACTED

{
  "jsonrpc": "2.0",
  "id": 42,
  "method": "tools/call",
  "params": {
    "name": "postgres.readonly",
    "arguments": {"sql": "SELECT 1"},
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientCapabilities": {},
      "io.modelcontextprotocol/clientInfo": {
        "name": "internal-platform-client",
        "version": "1.0.0"
      }
    }
  }
}
```

## Entrégalo

Entrega un repositorio que contenga:

- un `server.json` válido según el esquema;
- superficies de servidor de solo lectura y de modificación de estado;
- `server/discover`, `tools/list` determinístico y `tools/call` controlado por política;
- un despliegue Streamable HTTP con dos réplicas intercambiables;
- integración de autorización y aprobación;
- un publicador del Registry o un adaptador de una API de Registry privada;
- definiciones de política y registros de aprobación vinculados a acciones;
- salida de auditoría redactada y propagación de trazas;
- evidencia de fallos en el cable y en el proxy;
- evidencia de admisión, reintento, salud y reversión, con un digest del paquete redactado.

| Peso | Criterio | Evidencia |
|---:|---|---|
| 25 | Corrección de protocolo | Metadatos de solicitud sin estado, descubrimiento, resultados, encabezados y casos negativos |
| 20 | Autorización | Casos de emisor, audiencia, expiración, alcance y aprobación vinculada a acciones |
| 15 | Integridad del Registry | `server.json` válido, registro de publicación, sondeo de descubrimiento en vivo e informe de desviación |
| 15 | Política y seguridad | Casos de permitir, denegar, malformado, aprobación vencida y datos sensibles |
| 15 | Escala y fiabilidad | Dos réplicas, sin dependencia de afinidad, cancelación, timeout y recuperación |
| 10 | Auditabilidad | Auditoría del lado del receptor redactada y evidencia de trazas |

## Ejercicios

1. Cambia la URL remota publicada dejando sin cambios el servidor en vivo. Haz que la validación del Registry informe la desviación exacta.
2. Envía `tools/list` dos veces con entradas idénticas y demuestra un orden de herramientas estable a nivel de bytes. Luego expira `ttlMs` y refresca.
3. Envía un cuerpo válido con un valor diferente en el encabezado `MCP-Protocol-Version`. Devuelve `-32020` y no invoques la política ni la herramienta.
4. Emite un token para el servidor de solo lectura y preséntalo al servidor que modifica estado. Demuestra que la validación de audiencia falla antes de que se ejecute el handler.
5. Vincula una aprobación a un digest de argumentos normalizado. Cambia un campo y demuestra que la aprobación no se puede reproducir de nuevo.
6. Enruta llamadas consecutivas a réplicas alternantes. Reemplaza la memoria oculta del proceso por un handle compartido explícito donde el flujo de trabajo necesite persistencia.
7. Rompe una conexión SSE con ámbito de solicitud y reintenta con un nuevo ID de solicitud JSON-RPC. Verifica que no se use ninguna ruta de recuperación de `Last-Event-ID`.

## Términos clave

| Término | Lo que la gente dice | Lo que realmente significa |
|---|---|---|
| MCP sin estado | "Sin estado en ningún lado" | Sin sesión de protocolo; el estado entre llamadas es explícito y gestionado por el servidor |
| `server.json` | "El manifiesto de herramientas" | Metadatos del Registry para nombrado, empaquetado, configuración y transportes |
| `server/discover` | "El handshake" | Un RPC normal y obligatorio para versiones y capacidades en vivo, no un inicializador de sesión |
| Alcance de caché | "¿Puedo cachearlo?" | Si un resultado cacheable es seguro para reutilización compartida o privada |
| Decisión de política | "El token lo permite" | Una decisión separada sobre actor, herramienta, destino, argumentos y contexto |
| Registro de aprobación | "Un humano hizo clic en sí" | Evidencia vinculada a un actor y una acción con consecuencias bajo una política de expiración |
| Handle explícito | "Un ID de sesión" | Datos ordinarios de aplicación para estado con nombre gestionado por el servidor, no estado de conexión de protocolo |

## Lecturas adicionales

- [Cambios clave de MCP 2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28/changelog)
- [Streamable HTTP](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http)
- [Descubrimiento de servidores](https://modelcontextprotocol.io/specification/2026-07-28/server/discover)
- [Autorización MCP](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization)
- [Requisitos de server.json del Registry oficial](https://github.com/modelcontextprotocol/registry/blob/main/docs/reference/server-json/official-registry-requirements.md)
- [Contrato OpenAPI del Registry oficial](https://registry.modelcontextprotocol.io/openapi.yaml)