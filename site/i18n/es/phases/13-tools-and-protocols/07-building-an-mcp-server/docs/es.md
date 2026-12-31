# Construir un servidor MCP: Python y TypeScript sin estado

> Un servidor MCP moderno no recuerda un apretón de manos. Valida los metadatos en cada solicitud, ejecuta un handler y devuelve un resultado tipado.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 13, lección 06
**Tiempo:** ~85 minutos

## Objetivos de aprendizaje

- Implementar `server/discover` obligatorio para MCP `2026-07-28`.
- Validar la versión del protocolo y las capacidades del cliente en cada solicitud.
- Exponer tools, resources y prompts con un orden de listado determinista.
- Devolver `resultType`, identidad del servidor e indicaciones de caché en los resultados correctos.
- Servir el mismo contrato sin estado sobre stdio con delimitación por newline en Python y TypeScript.

## El problema

Un servidor que almacena las capacidades del cliente después del primer mensaje es fácil de construir y difícil de operar. El mismo proceso puede atender clientes secuenciales. Una solicitud remota puede caer en un worker distinto. Una declaración de capacidades desactualizada puede filtrar comportamiento a través de límites de autorización.

MCP `2026-07-28` resuelve la parte protocolaria de ese problema haciendo que cada solicitud sea autodescriptiva. Tu aplicación todavía puede guardar notas duraderas, trabajos o identificadores de estado explícitos. Lo que no puede guardar es estado oculto del protocolo que cambie cómo se decodifica una solicitud posterior.

Esta lección construye un servidor de notas dos veces. Las versiones en Python y TypeScript usan únicamente sus bibliotecas estándar para el núcleo del protocolo. Ambas exponen los mismos métodos y aplican el mismo contrato de transporte.

## El concepto

### El bucle de dispatch moderno

```text
read one JSON-RPC line
parse the envelope
if it is a notification, do not respond
validate params._meta for this request
route by method
envuelve el éxito con resultType y serverInfo
write one JSON-RPC response line
forget request-scoped metadata
```

Tres reglas de stdio siguen importando:

- Escribe solo mensajes JSON-RPC en stdout. Envía los diagnóstios a stderr.
- Delimita los mensajes con un newline y hace flush de cada respuesta.
- Termina de inmediato cuando stdin alcanza EOF.

La vida del proceso es la vida de un transporte. No es una sesión MCP moderna.

### Validación de solicitudes

Toda solicitud debe tener:

```json
{
  "params": {
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientCapabilities": {},
      "io.modelcontextprotocol/clientInfo": {
        "name": "notes-client",
        "version": "1.0.0"
      }
    }
  }
}
```

Los dos primeros campos son obligatorios. `clientInfo` es recomendable. Valida que la forma de la identidad esté presente, pero no la trates como autenticación.

Si la versión no es compatible, devuelve el código `-32022` con `requested` y `supported`. Los metadatos de solicitud ausentes son parámetros no válidos, código `-32602`. Nunca rellenes campos faltantes a partir de una llamada anterior.

### Descubrimiento obligatorio

Los servidores modernos deben implementar `server/discover`. Un resultado de descubrimiento completo incluye las versiones modernas admitidas, capacidades, instrucciones opcionales, indicaciones de caché e identidad del servidor en el resultado `_meta`:

```json
{
  "resultType": "complete",
  "supportedVersions": ["2026-07-28"],
  "capabilities": {
    "tools": {"listChanged": false},
    "resources": {"listChanged": false, "subscribe": false},
    "prompts": {"listChanged": false}
  },
  "ttlMs": 3600000,
  "cacheScope": "public",
  "_meta": {
    "io.modelcontextprotocol/serverInfo": {
      "name": "notes-server",
      "version": "2.0.0"
    }
  }
}
```

El descubrimiento no desbloquea el servidor. Un cliente puede llamar `tools/list` sin llamar al descubrimiento porque `tools/list` ya transporta los mismos metadatos de la solicitud.

### Tools

`tools/list` devuelve una lista determinista de descriptores de tools. Un orden estable mejora el almacenamiento en caché de las respuestas y mantiene estable el contexto del modelo. El resultado también requiere `ttlMs` y `cacheScope`.

`tools/call` devuelve bloques de contenido y `isError`. Usa un error JSON-RPC cuando el sobre del protocolo o los parámetros del método no son válidos. Usa `isError: true` cuando una invocación válida de tool se ejecuta pero la tool misma falla.

Las anotaciones de tools siguen siendo pistas, no aplicación forzada:

- `readOnlyHint`
- `destructiveHint`
- `idempotentHint`
- `openWorldHint`

El host debería usarlas para confirmación y presentación. El servidor igualmente debe aplicar la autorización real.

### Resources

`resources/list` devuelve descriptores URI estables. `resources/read` devuelve contenidos tipados. Ambos son almacenables en caché en `2026-07-28`, así que ambos incluyen `ttlMs` y `cacheScope`.

Usa `cacheScope: "private"` para datos de notas específicos del usuario. Una caché compartida no debe reutilizar una respuesta privada entre contextos de autorización distintos.

La entrega moderna de cambios no usa `resources/subscribe`. Un cliente abre `subscriptions/listen` y solicita `resourceSubscriptions` o categorías de list-change. La lección 10 construye ese flujo.

### Prompts

`prompts/list` es almacenable en caché y determinista. `prompts/get` renderiza un prompt con nombre con argumentos. El resultado del prompt renderizado está completo, pero no es uno de los resultados de listado o lectura almacenables en caché que requieren indicaciones de caché.

### Todo resultado exitoso está tipado

Los ejemplos usan un envoltorio único para cada éxito:

```python
def complete(payload):
    return {
        "resultType": "complete",
        **payload,
        "_meta": {SERVER_INFO_KEY: SERVER_INFO},
    }
```

Los handlers de listado, lectura y descubrimiento añaden `ttlMs` más `cacheScope`. Centralizar este envoltorio evita que un handler omita silenciosamente campos de resultado modernos.

### Sin solicitudes iniciadas por el servidor

Un servidor moderno puede enviar notificaciones relacionadas con una solicitud del cliente, o notificaciones sobre un `subscriptions/listen` abierto por el cliente. No debe enviar sus propias solicitudes JSON-RPC.

Cuando un handler necesita sampling, elicitation o entrada de roots, devuelve un resultado `input_required`. El cliente satisface las solicitudes de entrada embebidas y reintenta el método original con un nuevo id de solicitud. La lección 11 cubre ese patrón de Multi Round-Trip Request.

### Compatibilidad legacy explícita

Un servidor de doble era también puede implementar el apretón de manos `2025-11-25` en una rama legacy claramente separada. Elige comportamiento moderno cuando están presentes los campos `_meta` modernos requeridos y comportamiento legacy cuando recibe `initialize`.

No hagas pasar una solicitud `2026-07-28` por la ruta del apretón de manos legacy. No estampes campos `resultType` modernos sobre resultados de inicialización legacy. El código de esta lección es deliberadamente solo moderno para que sus invariantes queden visibles.

```figure
t3-dispatch-loop
```

## Úsalo

Ejecuta la demo finita y las pruebas del servidor en Python:

```bash
cd code
python3 main.py --demo
python3 -m unittest discover tests -v
```

Ejecuta el puerto a TypeScript con un runner de TypeScript:

```bash
npx tsx main.ts --demo
```

La demo envía `server/discover`, lista cada primitiva, invoca tools y muestra un error de versión no admitida. Toda solicitud moderna repite los metadatos. Todo éxito incluye la identidad del servidor.

## Lánzalo

Esta lección produce `outputs/skill-mcp-server-scaffolder.md`. Genera un plan de servidor moderno con un contrato de descubrimiento, validación por solicitud, listados deterministas almacenables en caché y un adaptador legacy aislado y opcional.

## Ejercicios

1. Elimina capabilities de una solicitud y demuestra que el servidor no reutiliza la declaración de la solicitud anterior.
2. Invierte el orden de inserción de `TOOLS`, `PROMPTS` y las notas. Confirma que todos los resultados de listado siguen siendo estables.
3. Añade una tool destructiva `notes_delete` y exige una comprobación de autorización dentro del ejecutor. Mantén `destructiveHint` solo como pista de UX.
4. Añade `resources/templates/list` con `ttlMs`, `cacheScope` y orden determinista.
5. Construye un adaptador legacy separado para `2025-11-25`. Añade pruebas que demuestren que una solicitud moderna nunca entra en él.

## Términos clave

| Término | Significado |
|------|---------|
| Servidor sin estado | Atiende cada solicitud a partir de sus propios metadatos, sin memoria de sesión de protocolo |
| `server/discover` | Método moderno obligatorio que anuncia versiones y capacidades |
| Resultado completo | Resultado moderno exitoso con `resultType: "complete"` |
| Resultado almacenable en caché | Resultado de descubrimiento, listado o lectura de resource con `ttlMs` y `cacheScope` |
| Listado determinista | El mismo registro lógico produce el mismo orden de elementos |
| Identidad del servidor | `io.modelcontextprotocol/serverInfo` recomendable en el resultado `_meta` |
| Error de tool | Llamada de tool válida que devuelve contenido con `isError: true` |
| Error de protocolo | Solicitud JSON-RPC o MCP no válida devuelta a través de `error` |

## Lectura adicional

- [MCP Specification 2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28/)
- [MCP Server Discovery](https://modelcontextprotocol.io/specification/2026-07-28/server/discover)
- [MCP Tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools)
- [MCP Resources](https://modelcontextprotocol.io/specification/2026-07-28/server/resources)
- [MCP Prompts](https://modelcontextprotocol.io/specification/2026-07-28/server/prompts)
- [MCP stdio Transport](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/stdio)