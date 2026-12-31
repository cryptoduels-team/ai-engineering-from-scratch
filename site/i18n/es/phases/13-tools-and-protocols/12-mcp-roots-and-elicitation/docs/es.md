# Alcance explícito y elicitation sin estado

> Roots quedaron obsoletos en MCP 2026-07-28 y nunca fueron un sandbox de seguridad. Ponga el alcance en argumentos de herramienta visibles o en URIs de recursos, autorícelo en el servidor y use MRTR cuando una herramienta realmente necesite entrada del usuario. El usuario ve la decisión, el modelo ve el identificador, y cualquier instancia del servidor puede procesar el reintento.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 13 · 07 (servidor MCP), Fase 13 · 11 (MRTR sin estado)
**Tiempo:** ~60 minutos

## Objetivos de aprendizaje

- Reemplazar Roots obsoletos con parámetros de workspace explícitos, URIs de recursos o configuración del servidor.
- Separar las sugerencias de alcance de la autorización, la contención de rutas y el sandboxing del sistema operativo.
- Entregar `elicitation/create` en modo formulario mediante un resultado MRTR `input_required`.
- Anunciar el soporte de elicitation en las capacidades por petición del cliente y rechazar los modos no soportados.
- Validar `accept`, `decline` y `cancel` como resultados distintos.
- Vincular la confirmación destructiva a un principal autenticado, los argumentos originales, el conjunto de candidatos y la caducidad.

## Dos problemas que parecen similares

Una herramienta de notas recibe esta petición: "Borra el informe TPS antiguo."

El servidor debe responder dos preguntas distintas.

1. ¿Qué workspace puede tocar esta operación?
2. ¿A cuál de las tres notas coincidentes se refería el usuario?

La primera es alcance y autorización. La segunda es desambiguación interactiva. Mezclarlas conduce a diseños peligrosos, como tratar una carpeta proporcionada por el cliente como prueba de que quien llama puede borrar todo su contenido.

## Roots son una superficie de migración

Las revisiones anteriores de MCP permitían a un cliente anunciar Roots y notificar a un servidor cuando la lista cambiaba. Roots eran una guía informativa. No restringían lo que el proceso del servidor podía leer, no autorizaban a quien llamaba y no creaban un sandbox del sistema operativo.

MCP 2026-07-28 declara obsoletos `roots/list` y `notifications/roots/list_changed` en diseños nuevos. Prefiera uno de estos reemplazos explícitos:

- Un argumento de herramienta `workspaceUri` o `directory` cuando el alcance varía por llamada.
- Un URI de recurso cuando la operación ya apunta a un recurso.
- Configuración del servidor cuando un despliegue posee un único workspace fijo.
- Un sandbox de proceso o un sistema de archivos enjaulado cuando el código debe ser técnicamente incapaz de escapar.

Si una integración 2026-07-28 existente todavía necesita `roots/list` durante la ventana de obsolescencia, el servidor lo incrusta en `inputRequests` de MRTR. No debe enviar una petición inversa en vivo. Eso es un adaptador de migración; los manejadores nuevos deben aceptar alcance explícito en su lugar.

El modelo puede ver y repetir un identificador explícito. El alcance oculto en la sesión de transporte es más difícil de inspeccionar, reproducir, auditar y enrutar.

### La regla de tres capas

Un URI explícito todavía no se autoriza a sí mismo. Aplique las tres capas:

1. **Autorización:** ¿Se le permite a este principal autenticado usar este workspace?
2. **Contención:** ¿El URI de objetivo normalizado permanece dentro del límite del workspace autorizado?
3. **Sandbox:** ¿Puede el sistema operativo, aun así, impedir que un servidor comprometido escape?

El servidor ejecutable mantiene una lista de permitidos de URIs de workspace autorizados, normaliza rutas con codificación porcentual, comprueba un límite real de componentes de ruta y vuelve a comprobar la contención inmediatamente antes del borrado.

Las comprobaciones ingenuas por prefijo de cadena son incorrectas:

```text
allowed:   file:///work/notes
attacker:  file:///work/notes-evil/secret.md
traversal: file:///work/notes/%2e%2e/private.md
```

Ambas rutas hostiles empiezan con una cadena engañosa. Normalice primero y luego compare los componentes de ruta. Un servidor de sistema de archivos en producción también debe defenderse contra condiciones de carrera de enlaces simbólicos y contra semánticas de ruta específicas de cada plataforma.

## La elicitation sigue existiendo, pero cambió su entrega

La elicitation es la función actual del cliente para recopilar entrada del usuario durante `tools/call`, `prompts/get` o `resources/read`. El nombre del método sigue siendo `elicitation/create`. Lo que cambió es la dirección del flujo en el cable.

Un servidor 2026-07-28 no envía una petición JSON-RPC inversa. Devuelve un `InputRequiredResult`:

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "result": {
    "resultType": "input_required",
    "inputRequests": {
      "delete_choice": {
        "method": "elicitation/create",
        "params": {
          "mode": "form",
          "message": "Choose one matching note and confirm deletion.",
          "requestedSchema": {
            "type": "object",
            "properties": {
              "note_id": {
                "type": "string",
                "enum": ["note-3", "note-7", "note-14"]
              },
              "confirm": {"type": "boolean"}
            },
            "required": ["note_id", "confirm"]
          }
        }
      }
    },
    "requestState": "integrity-protected-delete-state"
  }
}
```

El host renderiza el formulario. El usuario puede aceptarlo, rechazarlo explícitamente o descartarlo. El cliente después reintenta el `tools/call` original con un id nuevo:

```json
{
  "jsonrpc": "2.0",
  "id": 2,
  "method": "tools/call",
  "params": {
    "name": "notes_delete",
    "arguments": {
      "workspaceUri": "file:///Users/alice/Documents/Notes",
      "title": "TPS report"
    },
    "inputResponses": {
      "delete_choice": {
        "action": "accept",
        "content": {"note_id": "note-14", "confirm": true}
      }
    },
    "requestState": "integrity-protected-delete-state",
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientCapabilities": {
        "elicitation": {"form": {}}
      }
    }
  }
}
```

No hay ninguna sesión de protocolo entre las dos llamadas. El servidor verifica el estado devuelto, valida la respuesta contra el esquema esperado, comprueba que la nota seleccionada estaba en el conjunto de candidatos firmado, reautoriza el workspace, vuelve a comprobar la contención y entonces borra.

## La negociación de capacidades es por petición

Un cliente que soporta elicitation en modo formulario declara:

```json
{
  "io.modelcontextprotocol/clientCapabilities": {
    "elicitation": {"form": {}}
  }
}
```

Una capacidad de elicitation vacía, `"elicitation": {}`, sigue siendo equivalente a soporte solo de formulario por compatibilidad. La declaración explícita `"elicitation": {"form": {}}` también soporta el modo formulario. Una declaración solo de URL, `"elicitation": {"url": {}}`, no. El servidor no debe incrustar un modo ausente en las capacidades de la petición actual, incluso si una petición anterior lo anunció.

Cada petición también lleva `io.modelcontextprotocol/protocolVersion`. Una versión ausente o que no es una cadena devuelve `-32602`. Una cadena no soportada devuelve `-32022` con los datos exactos `supported` y `requested`. La ausencia de soporte de elicitation o el soporte solo de URL devuelven `-32021` con `data.requiredCapabilities` establecido en `{"elicitation":{"form":{}}}`.

Un sobre sin `id` de JSON-RPC es una notificación. Procésela sin emitir una respuesta JSON-RPC de éxito o de error. En Streamable HTTP, una notificación aceptada recibe `202 Accepted` sin cuerpo.

`clientInfo` debería incluirse para diagnóstico, pero se autorreporta y no puede identificar al usuario para la autorización.

El servidor implementa `server/discover` y devuelve `supportedVersions`, capacidades, `ttlMs` y `cacheScope` con `resultType: "complete"`. No anuncia Roots en este diseño moderno. Como anuncia herramientas, también implementa el obligatorio `tools/list`. Ese resultado devuelve el descriptor `notes_delete` determinista, un objeto `inputSchema` válido, metadatos de identidad del servidor y pistas de caché públicas.

## Modo formulario

El modo formulario usa un JSON Schema restringido diseñado para diálogos utilizables. La raíz es un objeto y sus propiedades son campos primitivos planos o arrays de enum soportados. Los objetos profundamente anidados y los esquemas de documento de propósito general no tienen cabida en un diálogo de confirmación.

Use el modo formulario para:

- elegir uno de varios candidatos;
- confirmar una operación destructiva;
- recopilar preferencias no sensibles;
- reunir un pequeño número de valores que el usuario, no el modelo, debe decidir.

No use el modo formulario para contraseñas, claves de API, tokens de acceso ni credenciales de pago. Esos secretos pasarían por el cliente MCP y podrían llegar a los logs o al contexto del modelo.

El servidor valida de nuevo el contenido devuelto. La validación del formulario en el cliente mejora la UX, pero no crea confianza.

## Modo URL

El modo URL envía una URL web segura para una interacción fuera de banda:

```json
{
  "method": "elicitation/create",
  "params": {
    "mode": "url",
    "message": "Connect the report service to continue.",
    "url": "https://mcp.example.com/connect/report-service"
  }
}
```

Úselo cuando información sensible deba ir directamente a un flujo web controlado por el servidor, como una autorización de terceros. El cliente muestra el destino completo y obtiene el consentimiento antes de abrirlo. No debe hacer prefetch de la URL.

Una respuesta `accept` significa que el usuario aceptó abrir la URL. No prueba que el flujo externo se haya completado. Al reintentar, el servidor comprueba su propio estado y completa o devuelve otro resultado `input_required`.

La elicitation por URL no es un reemplazo de la autorización entre el cliente MCP y el servidor MCP. Es para una interacción externa que el servidor MCP necesita realizar en nombre del usuario. El servidor debe vincular al usuario del navegador con el mismo principal autenticado que inició la operación MCP.

## Ramas de respuesta

Trate las acciones como decisiones de producto, no como alias:

| Acción | Significado | Comportamiento seguro del servidor |
|--------|---------|----------------------|
| `accept` | El usuario envió la interacción | Validar el contenido y continuar |
| `decline` | El usuario se negó explícitamente | Devolver un resultado de negación completo, sin error |
| `cancel` | El usuario descartó o no pudo finalizar | Detenerse de forma segura y permitir un reintento posterior |

Nunca interprete el contenido ausente como consentimiento. Nunca convierta una negación en un bucle repetido de peticiones.

## Proteger el estado MRTR destructivo

La lista de candidatos no puede vivir solo en un prompt o en un valor Base64 sin firmar. Un cliente controla todo lo que devuelve.

La lección firma una carga útil de estado que contiene:

- principal autenticado;
- método de origen;
- digest de `workspaceUri` y `title`;
- ids de notas permitidas mostradas en el formulario;
- fase de la operación;
- caducidad breve.

Antes de la mutación, el servidor también comprueba el registro actual de la nota. Esto detecta condiciones de carrera de borrado y un objetivo movido fuera del workspace después de que se mostró el formulario.

Para una acción financiera puntual o irreversible, HMAC por sí solo no evita que un estado válido se reproduzca (replay) dentro de su caducidad. Almacene y consuma un nonce exactamente una vez en un almacén antirreplay compartido por cada instancia del manejador. La lección inyecta un almacén acotado con poda por TTL y mantiene su reclamación atómica mientras realiza el borrado en memoria. Una base de datos de producción debería acoplar la reclamación del nonce y la mutación en una sola transacción o en un límite equivalente de escritura condicional.

Valide la interacción antes de reclamar el nonce. Una respuesta malformada o `cancel` no realiza ninguna mutación y deja el estado reintentable hasta la caducidad. Un `decline` explícito es terminal, así que la lección consume el nonce sin borrar nada.

```figure
t3-roots-boundary
```

## Constrúyalo

`code/main.py` demuestra una herramienta `notes_delete` moderna:

- `tools/list` devuelve un descriptor determinista y almacenable en caché con el esquema requerido de workspace y título.
- El alcance es un argumento explícito `workspaceUri`.
- La configuración del servidor autoriza ese workspace para el principal de la lección.
- La normalización de URIs rechaza la confusión de prefijos y el traversal codificado.
- Cada borrado destructivo requiere elicitation en modo formulario.
- La elicitation viaja dentro de `resultType: "input_required"`.
- `requestState` firmado vincula la lista exacta de candidatos y los argumentos originales.
- Un almacén antirreplay inyectado rechaza el mismo estado aceptado o rechazado entre instancias del servidor.
- El reintento usa un id de petición nuevo y devuelve `resultType: "complete"`.

El almacén de datos está en memoria para que el comportamiento del protocolo sea fácil de inspeccionar. Las reglas de seguridad siguen siendo las mismas con una base de datos.

## Úselo

Desde la raíz del repositorio:

```bash
cd phases/13-tools-and-protocols/12-mcp-roots-and-elicitation/code
python3 main.py
npx tsx main.ts
python3 -m unittest discover tests -v
```

Puntos de comprobación esperados:

- El descubrimiento anuncia herramientas sin Roots.
- El descubrimiento de herramientas devuelve `notes_delete` con `resultType`, identidad del servidor y pistas de caché.
- El id de petición `1` devuelve el formulario en `inputRequests.delete_choice`.
- El id de petición `2` repite el estado firmado y completa el borrado.
- Una ruta de prefijo y una ruta de traversal codificado fallan ambas la contención.
- Un título cambiado no puede reutilizar el estado de confirmación original.
- Una negación deja la nota sin cambios.
- Dos objetos de servidor que comparten el estado de notas y el almacén antirreplay no pueden ejecutar ambos una misma confirmación.
- Las declaraciones de formulario vacías y explícitas funcionan, mientras que el soporte solo de URL devuelve los requisitos exactos de formulario `-32021`.
- Los fallos de versión no soportada usan la forma de datos exacta `-32022`.
- Una notificación sin id no produce ninguna respuesta JSON-RPC.

## Póngalo en producción

`outputs/skill-elicitation-form-designer.md` diseña el alcance explícito, las comprobaciones de autorización, el formulario MRTR, las ramas de respuesta y la vinculación de estado. Se niega a tratar los Roots obsoletos como un sandbox o a recopilar secretos mediante el modo formulario.

## Ejercicios

1. Reemplace el almacén antirreplay en memoria por SQLite. Use una transacción para reclamar el nonce y borrar la nota, y después demuestre que dos procesos no pueden hacer commit ambos.
2. Añada negociación de capacidades `url` y un flujo de preparación fuera de banda. Mantenga las credenciales de terceros fuera de `inputResponses`.
3. Reemplace el mapa de notas en memoria por una base de datos SQLite temporal. Compruebe de nuevo la autorización y la contención dentro de la transacción de mutación.
4. Añada una política de enlaces simbólicos para una implementación real de sistema de archivos. Explique por qué la contención léxica de URI por sí sola no puede detener un escape de symlink.
5. Diseñe un adaptador 2025-11-25 que traduzca la salida del manejador MRTR moderno a elicitation heredada iniciada por el servidor. Manténgalo aislado del manejador actual.

## Términos clave

| Término | Significado en 2026-07-28 |
|------|------------------------|
| Roots | Pistas informativas de workspace obsoletas, no autorización ni sandboxing |
| Alcance explícito | Identificador de workspace, directorio o recurso visible en los argumentos de la petición |
| Contención | Comprobación de componentes de ruta normalizados que mantiene un objetivo dentro de un límite |
| Elicitation | Función del cliente para obtener entrada del usuario durante una operación MCP |
| Modo formulario | Entrada de usuario estructurada en banda usando un esquema plano restringido |
| Modo URL | Interacción fuera de banda para flujos de trabajo sensibles o externos |
| MRTR | Resultado input-required sin estado seguido de un reintento nuevo |
| `requestState` | Estado opaco devuelto exactamente igual y cuya integridad comprueba el servidor |
| Decline | Negación explícita del usuario |
| Cancel | Descarte o interacción incompleta sin aprobación |

## Compatibilidad heredada

Para un peer anclado a 2025-11-25, `roots/list`, `notifications/roots/list_changed` y `elicitation/create` iniciado en vivo por el servidor pueden seguir existiendo. Etiquete ese adaptador como heredado. No permita que una lista de Roots heredada eluda la autorización del servidor y no arrastre suposiciones de sesión de protocolo al manejador moderno.

## Lecturas adicionales

- [Elicitation de MCP 2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28/client/elicitation)
- [Multi Round-Trip Requests de MCP 2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr)
- [Desuso de Roots en MCP 2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28/client/roots)
- [Descubrimiento de servidores en MCP 2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28/server/discover)