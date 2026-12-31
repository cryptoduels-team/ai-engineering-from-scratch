# Recursos y prompts de MCP: contexto direccionable para servidores sin estado

> Las herramientas realizan operaciones. Los recursos exponen contenido direccionable. Los prompts empaquetan plantillas de mensajes seleccionadas por el usuario. Un buen servidor MCP mantiene esos contratos separados y predecibles.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 13, Lección 07 (Construcción de un servidor MCP), Fase 13, Lección 09 (Transportes MCP)
**Tiempo:** ~60 minutos

## Objetivos de aprendizaje

- Elegir entre herramientas, recursos y prompts según la intención de quien los consume.
- Anunciar la superficie de recursos y prompts mediante el `server/discover` obligatorio.
- Construir resultados deterministas de `resources/list` y `prompts/list`.
- Aplicar `ttlMs` y `cacheScope` sin filtrar datos específicos del usuario.
- Devolver el error JSON-RPC `-32602` ante una URI de recurso inválida o desconocida.
- Abrir un flujo de respuesta POST de `subscriptions/listen` y correlacionar cada evento por ID de suscripción.
- Tratar el contenido de los recursos y las plantillas de prompts como salida de servidor no confiable.

## Empieza por el consumidor

La forma más sencilla de usar mal MCP es empezar por el código de implementación. Una consulta a una base de datos se convierte en una herramienta porque las funciones resultan familiares. Un flujo de trabajo reutilizable se convierte en un recurso porque está almacenado en un archivo. Un prompt se convierte en una política oculta porque el host puede inyectarlo.

Empieza por quién elige y qué espera obtener.

| Primitiva | Intención principal | Quién elige | Resultado típico |
|---|---|---|---|
| Herramienta | Realizar una operación | El modelo o la aplicación | Resultado de acción estructurado |
| Recurso | Leer contenido en una URI | El host, la aplicación o el usuario | Contenido en texto o binario |
| Prompt | Iniciar un flujo de mensajes reutilizable | El usuario mediante la UI del host | Uno o más mensajes de prompt |

Una nota en `notes://note-1` es un recurso porque es contenido direccionable. `delete_note` es una herramienta porque cambia el estado. `review_note` es un prompt porque un usuario elige un flujo de revisión preparado.

No expongas una misma operación como las tres primitivas solo para parecer completo. Cada superficie adicional requiere descubrimiento, autorización, caché, manejo de errores, pruebas y documentación.

## El sobre sin estado de 2026-07-28

Esta lección se centra en la revisión del protocolo MCP `2026-07-28`. En este perfil no hay saludo de inicialización ni sesión de protocolo. Cada solicitud lleva su versión de protocolo y sus capacidades de cliente en claves reservadas `_meta`.

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "resources/list",
  "params": {
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientInfo": {
        "name": "course-client",
        "version": "1.0.0"
      },
      "io.modelcontextprotocol/clientCapabilities": {}
    }
  }
}
```

Un servidor debe implementar `server/discover`. Su resultado anuncia las versiones admitidas, las capacidades de recursos y prompts, la identidad de la implementación y las sugerencias de caché. Un cliente puede llamar a otro método directamente, pero el descubrimiento le ofrece una única instantánea estable antes de construir una UI.

```json
{
  "resultType": "complete",
  "supportedVersions": ["2026-07-28"],
  "capabilities": {
    "resources": {"listChanged": true, "subscribe": true},
    "prompts": {"listChanged": true}
  },
  "ttlMs": 3600000,
  "cacheScope": "public"
}
```

Un resultado normal declara `"resultType": "complete"`. El `_meta` de la respuesta identifica la implementación que atiende mediante `io.modelcontextprotocol/serverInfo`. Esta información es útil para diagnóstico. No es una identidad de autenticación. Una solicitud que lleva una revisión no admitida devuelve `-32022` con tanto la revisión solicitada como las revisiones admitidas del servidor.

El contrato sin estado cambia tus instintos de diseño. Un listado no puede depender de una llamada previa en una misma conexión. La autorización puede cambiar el conjunto visible porque las credenciales son entrada de la solicitud, pero el historial de conexión no debe hacerlo.

## Los recursos son contratos URI estables

Un recurso es contenido identificado por una URI. Diseña la URI antes del manejador.

Propiedades deseables de una URI:

- Suficientemente estable para guardarla en marcadores o pasarla entre solicitudes.
- Con un espacio de nombres ligado al dominio del servidor.
- Independiente de un ID de proceso o de una conexión.
- Validada antes de acceder al almacenamiento.
- Autorizada en cada lectura.

`notes://note-1` es mejor que `note-1` porque su espacio de nombres es explícito. Un servidor de archivos puede usar URI `file://`, pero aun así debe comprobar los límites de directorio configurados después de resolver enlaces simbólicos y segmentos relativos.

`resources/list` devuelve los recursos visibles para el llamador en ese momento. Ordena por una clave estable, como la URI. Un orden determinista evita fallos de caché ruidosos, instantáneas cambiantes y UIs del host que saltan entre actualizaciones.

```json
{
  "resultType": "complete",
  "resources": [
    {
      "uri": "notes://note-1",
      "name": "Architecture decision",
      "description": "Why the service uses a stateless boundary",
      "mimeType": "text/markdown"
    }
  ],
  "ttlMs": 300000,
  "cacheScope": "public",
  "_meta": {
    "io.modelcontextprotocol/serverInfo": {
      "name": "notes-server",
      "version": "2.0.0"
    }
  }
}
```

`resources/read` devuelve uno o más elementos de contenido. Una URI desconocida no es una lectura vacía con éxito. La especificación vigente de Resources asigna las URI de recurso inválidas o desconocidas a los parámetros inválidos de JSON-RPC, código `-32602`.

```json
{
  "jsonrpc": "2.0",
  "id": 2,
  "error": {
    "code": -32602,
    "message": "Unknown or invalid resource URI",
    "data": {
      "uri": "notes://missing"
    }
  }
}
```

Esa distinción permite al cliente separar la ausencia de un documento vacío válido. También evita el repliegue accidental hacia una búsqueda más amplia.

### Plantillas de recursos

Una plantilla de recursos describe una familia de URI parametrizadas. Úsala cuando enumerar cada elemento concreto sería costoso o ilimitado. Por ejemplo, `notes://projects/{project}/decisions/{decision}` indica a un cliente cómo formar una dirección válida sin devolver cada decisión.

Una plantilla no debilita la validación. Analiza las variables, aplica la autorización, exige límites de longitud y de caracteres, y construye consultas al almacenamiento con parámetros tipados. Nunca concatenes un fragmento arbitrario al final de una URI en una ruta del sistema de archivos ni en una sentencia de base de datos.

### El contenido no es una instrucción confiable

El texto de un recurso puede contener prompt injection, secretos, comandos engañosos o marcado malformado. El host debería preservar la procedencia y tratar el contenido del recurso como datos. El servidor debería limitar el tamaño del contenido, devolver un tipo MIME preciso, ocultar los campos a los que quien llama no puede acceder y evitar devolver registros no relacionados.

## Los prompts son plantillas controladas por el usuario

Los prompts de MCP están diseñados para una selección explícita del usuario. Un host puede presentarlos como comandos de barra diagonal, elementos de menú o botones de flujo de trabajo. El protocolo no exige una UI concreta.

`prompts/list` debería ser determinista para la misma autorización de la solicitud. Cada prompt necesita un nombre estable, una descripción útil y declaraciones de argumentos que permitan al host recopilar la entrada antes de `prompts/get`.

```json
{
  "resultType": "complete",
  "prompts": [
    {
      "name": "review_note",
      "title": "Review a note",
      "description": "Review one note for a named concern",
      "arguments": [
        {
          "name": "uri",
          "description": "The note resource URI",
          "required": true
        }
      ]
    }
  ],
  "ttlMs": 600000,
  "cacheScope": "public"
}
```

`prompts/get` resuelve los argumentos en mensajes. No reemplaza las instrucciones de sistema del host. El host decide cómo entran los mensajes devueltos en el contexto del modelo y mantiene su propia política confiable con mayor prioridad.

Valida los argumentos del prompt en el límite del servidor. Una URI de prompt debería pasar la misma comprobación de autorización que una lectura directa de un recurso. No conviertas un prompt en un canal lateral que eluda el acceso a los recursos.

## Las sugerencias de caché son parte de la corrección

`ttlMs` indica a un cliente durante cuánto tiempo puede reutilizarse un resultado. `cacheScope` describe quién puede compartir ese valor en caché.

| Alcance | Significado | Uso típico |
|---|---|---|
| `public` | Puede reutilizarse entre usuarios cuando la autorización lo permite | Catálogo público de prompts |
| `private` | Vinculado al usuario solicitante o al contexto de credenciales | Contenido de notas de un usuario |

Elige el TTL a partir de la tasa de cambio de los datos y del daño de la obsolescencia. Cinco minutos pueden ser adecuados para un catálogo público de prompts. La lectura de una nota privada puede usar un minuto.

MCP define solo `public` y `private` como valores `cacheScope`. Para un resultado que contenga secretos o que cambie rápidamente, devuelve `cacheScope: "private"` con `ttlMs: 0` y luego aplica cualquier regla no-store más estricta en la política de caché del host. `no-store` por sí mismo no es un valor `cacheScope` de MCP.

Las sugerencias de caché nunca reemplazan la autorización. Una clave de caché debe incluir toda dimensión de la solicitud que cambie la visibilidad, incluidos el tenant, el usuario, el alcance, la configuración regional y el cursor de paginación. Si una caché compartida no puede expresar esas dimensiones de forma segura, usa `private` con un TTL de cero y una política no-store a nivel de host.

## Las suscripciones usan un flujo de respuesta abierto por el cliente

El patrón de suscripción moderno reemplaza al anterior RPC `resources/subscribe` y al viejo endpoint de eventos HTTP GET.

El cliente envía `subscriptions/listen` como una solicitud JSON-RPC normal. Con Streamable HTTP, es un POST cuya respuesta permanece abierta como un flujo SSE. El objeto `notifications` es una lista de permitidos. Un servidor no debe entregar tipos de notificación que no fueron solicitados.

```json
{
  "jsonrpc": "2.0",
  "id": 17,
  "method": "subscriptions/listen",
  "params": {
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientCapabilities": {},
      "io.modelcontextprotocol/clientInfo": {
        "name": "course-client",
        "version": "1.0.0"
      }
    },
    "notifications": {
      "resourcesListChanged": true,
      "promptsListChanged": true,
      "resourceSubscriptions": [
        "notes://note-1"
      ]
    }
  }
}
```

El ID de la solicitud es el ID de la suscripción. Antes de cualquier evento solicitado, el servidor envía `notifications/subscriptions/acknowledged`. Su filtro contiene solo el subconjunto que el servidor aceptó.

```json
{
  "jsonrpc": "2.0",
  "method": "notifications/subscriptions/acknowledged",
  "params": {
    "_meta": {
      "io.modelcontextprotocol/subscriptionId": 17
    },
    "notifications": {
      "resourcesListChanged": true,
      "resourceSubscriptions": [
        "notes://note-1"
      ]
    }
  }
}
```

Cada evento posterior en ese flujo lleva los mismos metadatos.

```json
{
  "jsonrpc": "2.0",
  "method": "notifications/resources/updated",
  "params": {
    "_meta": {
      "io.modelcontextprotocol/subscriptionId": 17
    },
    "uri": "notes://note-1"
  }
}
```

La notificación indica que el recurso cambió. El cliente lo lee de nuevo mediante `resources/read`, sujeto a la autorización vigente. No asume que el evento contenga el nuevo documento.

Varias suscripciones pueden compartir un canal stdio. El ID de suscripción permite al cliente demultiplexarlas. Sobre HTTP, cerrar el flujo de respuesta cancela la suscripción. Un servidor que termina el flujo de manera elegante devuelve una respuesta final `resultType: "complete"` correlacionada con la solicitud original.

No uses un flujo de suscripción como una sesión de protocolo. Una lectura posterior sigue siendo una solicitud completa que puede llegar a cualquier instancia en buen estado del servidor.

```figure
t3-primitive-sort
```

## Laboratorio interactivo

Usa la figura para clasificar cinco capacidades de un rastreador de proyectos: detalles de incidencia, crear incidencia, plantilla de revisión de sprint, política del proyecto y cerrar incidencia. Después decide qué listados pueden almacenarse en caché de forma pública, qué lecturas deben permanecer privadas y qué recursos merecen notificaciones de actualización.

Para cada clasificación, indica quién elige. Si el modelo realiza una acción, usa una herramienta. Si un host lee contenido direccionado por URI, usa un recurso. Si el usuario inicia un flujo de mensajes preparado, usa un prompt.

## Laboratorio de práctica

Ejecuta el simulador desde la raíz del repositorio:

```bash
cd phases/13-tools-and-protocols/10-mcp-resources-and-prompts/code
python3 main.py
npx tsx main.ts
python3 -m unittest discover tests -v
```

Inspecciona la transcripción en este orden:

1. Confirma que `server/discover` anuncia la revisión actual y ambas capacidades.
2. Confirma que ambos resultados de listado están ordenados y usan `resultType: "complete"`.
3. Confirma que los resultados de listado y de lectura llevan sugerencias de caché intencionales.
4. Cambia la URI de lectura a `notes://missing` y observa `-32602`.
5. Confirma que el acuse de recibo de la suscripción precede al evento del recurso.
6. Confirma que tanto el evento como el cierre elegante llevan el ID de suscripción `5`.

El modelo en Python no abre una conexión HTTP real. Representa los mensajes que un SDK debe colocar en el flujo de respuesta con ámbito de solicitud. Usa un SDK oficial para el enmarcado y el transporte en producción.

## Artefacto entregado

`outputs/skill-primitive-splitter.md` es una revisión de diseño reutilizable para la selección de primitivas de MCP. Ahora comprueba el descubrimiento determinista, el alcance de la caché, el comportamiento ante URI inválidas y los filtros de suscripción modernos.

La lección también incluye `assets/primitive-split.svg`, una versión estática del límite de primitivas y suscripciones para estudio sin conexión.

## Verifícalo

```bash
cd phases/13-tools-and-protocols/10-mcp-resources-and-prompts/code
python3 main.py
npx tsx main.ts
python3 -m unittest discover tests -v
```

Resultado esperado: el programa principal imprime una transcripción en JSON y el comando de pruebas informa de al menos doce pruebas superadas.

## Conexión con el proyecto final

Usa este contrato cuando tu servidor del proyecto final exponga conocimiento direccionable junto a las acciones. Incluye una instantánea determinista del catálogo, una lectura de recurso autorizada, una resolución de prompt, un caso de URI inválida y una transcripción de suscripción.

Tu evidencia debe mostrar que ningún listado depende del historial de conexión y que un evento de suscripción nunca otorga acceso al recurso subyacente.

## Ejercicios

1. Añade una plantilla de recursos `notes://projects/{project}/notes/{id}` y valida ambas variables.
2. Añade paginación a `resources/list` preservando el orden determinista.
3. Cambia un recurso a `cacheScope: "private"` con `ttlMs: 0`, añade una política no-store a nivel de host y explica la amenaza que justifica ambos controles.
4. Añade una suscripción a los cambios del listado de prompts y demuestra que no se envía ningún evento cuando el filtro omite `promptsListChanged`.
5. Crea dos suscripciones simultáneas y demuestra que cada evento lleva el ID de solicitud correcto.
6. Añade un sujeto de autorización al manejador de lectura y demuestra que una entrada de caché no puede cruzar entre sujetos.

## Términos clave

- **Recurso:** contenido direccionado por URI expuesto por un servidor MCP.
- **Prompt:** plantilla de mensajes controlada por el usuario y expuesta por un servidor MCP.
- **Listado determinista:** resultado de descubrimiento con una composición y un orden estables para las mismas entradas de solicitud.
- **`ttlMs`:** duración de frescura de la caché en milisegundos.
- **`cacheScope`:** límite de compartición de un resultado en caché.
- **`subscriptions/listen`:** solicitud de larga duración cuyo flujo de respuesta entrega notificaciones filtradas explícitamente.
- **ID de suscripción:** el ID de la solicitud de escucha original, repetido en los metadatos de la notificación.
- **Parámetros inválidos:** error JSON-RPC `-32602`, usado ante una URI de recurso inválida o desconocida.
- **Versión de protocolo no admitida:** error JSON-RPC `-32022`, que incluye las revisiones `supported` y `requested`.
- **`server/discover`:** método obligatorio del servidor que devuelve las revisiones admitidas, las capacidades, la identidad y las sugerencias de caché opcionales.

## Lecturas adicionales

- [MCP 2026-07-28 Resources](https://modelcontextprotocol.io/specification/2026-07-28/server/resources)
- [MCP 2026-07-28 Prompts](https://modelcontextprotocol.io/specification/2026-07-28/server/prompts)
- [MCP 2026-07-28 Subscriptions](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/subscriptions)
- [MCP 2026-07-28 Caching](https://modelcontextprotocol.io/specification/2026-07-28/server/utilities/caching)