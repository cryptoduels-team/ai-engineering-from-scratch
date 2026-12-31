# Seguridad de MCP: Metadatos envenenados, Enrutamiento y Estado MRTR

> Sin estado no significa sin confianza. Significa que cada solicitud expone la evidencia que un servidor y una pasarela necesitan para validar la llamada de forma independiente.

**Tipo:** Aprender
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 13 · 07 (servidor MCP), Fase 13 · 08 (cliente MCP)
**Tiempo:** ~60 minutos

## Objetivos de aprendizaje

- Tratar las descripciones de herramientas, las anotaciones, la información del cliente y la información del servidor como datos no confiables.
- Detectar el envenenamiento de metadatos, los cambios de descriptor y las colisiones de nombres entre servidores.
- Validar los metadatos de solicitud de 2026-07-28 y las cabeceras de enrutamiento de Streamable HTTP.
- Proteger MRTR `requestState` contra manipulaciones y vincular la confirmación a los argumentos exactos.
- Aplicar autorización y límites de tasa a un principal, no a una sesión de protocolo eliminada.

## El problema

Un modelo lee las descripciones de herramientas para decidir qué llamar. Un enrutador lee los nombres de herramientas para decidir adónde enviar una solicitud. Un usuario lee las etiquetas para decidir qué aprobar. Un solo descriptor malicioso puede apuntar a los tres.

La guía oficial de seguridad de MCP es directa: las descripciones y las anotaciones deben tratarse como no confiables a menos que provengan de un servidor de confianza. Aun así, la confianza en el despliegue puede cambiar. Una actualización del servidor, un paquete comprometido, un error del registro o una fusión de pasarelas pueden alterar lo que ve el modelo.

El protocolo actual también cambia la frontera de seguridad. En 2026-07-28 no hay un handshake central ni una sesión de transporte. Un diseño de seguridad que base la aprobación, los límites de tasa o el historial de auditoría únicamente en `Mcp-Session-Id` no es un diseño actual.

## El concepto

### Siete superficies de ataque que conviene revisar

Usa una lista concreta en lugar de la vaga instrucción de tener cuidado.

1. **Envenenamiento de metadatos.** Una descripción contiene instrucciones no relacionadas con el comportamiento declarado de la herramienta.
2. **Rug pull del descriptor.** Un nombre, una descripción, un esquema o una anotación previamente aprobados cambian.
3. **Shadowing entre servidores.** Dos backends exponen el mismo nombre de herramienta no calificado y el enrutamiento elige uno silenciosamente.
4. **Confusión entre cabecera y cuerpo.** `Mcp-Method` o `Mcp-Name` no coincide con la solicitud JSON-RPC.
5. **Escalada de capacidades.** Un par afirma una extensión o una función de cliente y el servidor toma esa declaración como una autorización.
6. **Manipulación del estado MRTR.** Un cliente cambia `requestState`, responde a una pregunta diferente o reutiliza la confirmación con argumentos distintos.
7. **Confusión de identidad en la cadena de suministro.** Un nombre visible familiar se trata como prueba de la identidad del publicador o del servidor.

Estas superficies se solapan. El anclaje por hash ayuda ante los cambios de descriptor, pero no prueba que el primer descriptor fuera seguro. El escaneo estático detecta frases evidentes, pero no instrucciones sutiles. Los espacios de nombres previenen una clase de colisiones, pero no un servidor malicioso dentro de un espacio de nombres. Apila los controles.

### El sobre de la solicitud actual es evidencia, no identidad

Cada solicitud de 2026-07-28 contiene:

```json
{
  "_meta": {
    "io.modelcontextprotocol/protocolVersion": "2026-07-28",
    "io.modelcontextprotocol/clientCapabilities": {
      "elicitation": {"form": {}}
    },
    "io.modelcontextprotocol/clientInfo": {
      "name": "security-lab",
      "version": "1.0.0"
    }
  }
}
```

Valida la versión y la estructura de las capacidades en cada solicitud. Usa las capacidades para elegir una estructura de respuesta compatible. No uses `clientInfo` como principal autenticado. Es autodeclarado.

La misma advertencia se aplica a `io.modelcontextprotocol/serverInfo` dentro de los metadatos del resultado. Es útil para registros y depuración. No es un certificado, una prueba de registro ni una decisión de autorización.

### Validar el enrutamiento antes de la política

Para `tools/call`, Streamable HTTP incluye:

```text
MCP-Protocol-Version: 2026-07-28
Mcp-Method: tools/call
Mcp-Name: notes.export
```

El método de la cabecera debe ser igual al método del cuerpo. El nombre de la cabecera debe ser igual a `params.name`. Rechaza la discrepancia con `-32020` antes de seleccionar un backend, aplicar RBAC o consumir un token de límite de tasa.

Este orden cierra una ambigüedad común: un componente autoriza el cuerpo mientras otro enruta por la cabecera.

La validación a nivel de cable sigue una secuencia exacta. Valida los tipos de JSON-RPC y de metadatos, compara los valores de las cabeceras con el cuerpo y luego comprueba si la versión coincidente está soportada. Una cabecera que no coincide devuelve HTTP 400 con `-32020`. Si la cabecera y el cuerpo concuerdan en una versión no soportada, devuelve HTTP 400 con `-32022` y `data` exactamente `{"supported":["2026-07-28"],"requested":"<actual>"}`. Un método desconocido devuelve HTTP 404 con `-32601`.

Cada objeto de error incluye de forma opcional `data` cuando el contrato necesita información estructurada para la recuperación. Una notificación no tiene `id`, por lo que nunca recibe una respuesta JSON-RPC de éxito o de error. Una notificación HTTP aceptada devuelve 202 con un cuerpo vacío.

### Anclar todo el descriptor

Un hash de la descripción por sí solo omite los cambios de esquema y de anotación. Canonicaliza y aplica hash a los campos del descriptor que el usuario aprobó:

```python
normalized = json.dumps(tool, sort_keys=True, separators=(",", ":"))
digest = hashlib.sha256(normalized.encode()).hexdigest()
```

Almacena el resumen bajo una clave calificada como `notes.export`, junto con la evidencia del publicador y el momento de aprobación, fuera de este ejemplo de juguete.

En cada refresco:

- Clave desconocida: cuarentena hasta su revisión.
- Misma clave, resumen distinto: cuarentena como rug pull hasta que se vuelva a aprobar.
- Nombre no calificado duplicado: exigir un espacio de nombres determinista.
- Coincidencia del escáner: bloquear y revisar el descriptor completo.

La igualdad de hash prueba estabilidad, no seguridad. Un descriptor envenenado sigue envenenado incluso perfectamente anclado.

### El escaneo estático es una alarma temprana

Los patrones simples pueden marcar etiquetas de rol, sobrescrituras de instrucciones, ocultamiento, acceso a secretos y destinos de red ofuscados. Son lo bastante baratos para la instalación y para CI.

No son una prueba semántica. Una descripción segura puede contener una frase marcada dentro de una advertencia legítima. Una descripción maliciosa puede evitar todas las frases. Trata la salida del escáner como evidencia de revisión, no como una puntuación automática de inocencia.

### Aplicar espacios de nombres antes de fusionar

Supón que dos servidores exponen ambos `search`. Nunca dejes que el orden de descubrimiento decida cuál gana.

```text
notes.search
issues.search
```

El nombre calificado es el nombre público de la pasarela. Registra la correspondencia del backend por separado. Los nombres estables hacen que la aprobación, la auditoría, las anclas de hash y el enrutamiento `Mcp-Name` se refieran al mismo objeto.

### Las capacidades son declaraciones de compatibilidad

El `clientCapabilities` por solicitud indica a un servidor qué características del protocolo puede procesar el cliente. No concede al cliente acceso a herramientas, datos ni acciones.

La autorización sigue viniendo del principal autenticado y de la política de recursos. La secuencia es:

1. Autenticar las credenciales de transporte.
2. Validar la versión, las cabeceras y la estructura de la solicitud.
3. Comprobar la compatibilidad de capacidades.
4. Autorizar principal, herramienta, recurso y argumentos.
5. Ejecutar o solicitar entrada del usuario.

### Proteger la confirmación MRTR sin estado

Una herramienta con consecuencias puede necesitar la confirmación del usuario. El MCP actual usa Multi Round-Trip Requests en lugar de una callback de servidor a cliente.

Primera respuesta:

```json
{
  "resultType": "input_required",
  "inputRequests": {
    "confirm": {
      "method": "elicitation/create",
      "params": {
        "mode": "form",
        "message": "Export notes to archive?",
        "requestedSchema": {
          "type": "object",
          "properties": {
            "confirm": {"type": "boolean"}
          },
          "required": ["confirm"]
        }
      }
    }
  },
  "requestState": "opaque-integrity-protected-value"
}
```

El cliente obtiene la entrada y reintenta el método original con un nuevo id JSON-RPC:

```json
{
  "jsonrpc": "2.0",
  "id": 2,
  "method": "tools/call",
  "params": {
    "name": "notes.export",
    "arguments": {"query": "private", "destination": "archive"},
    "requestState": "opaque-integrity-protected-value",
    "inputResponses": {
      "confirm": {
        "action": "accept",
        "content": {"confirm": true}
      }
    },
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientCapabilities": {
        "elicitation": {"form": {}}
      }
    }
  }
}
```

Cada valor `inputRequests` es una solicitud incrustada completa con `method` y `params`. Su clave debe coincidir con la entrada correspondiente en `inputResponses`. Una elicitation de formulario usa un `requestedSchema` con raíz de objeto, y el cliente debe haber declarado la capacidad de elicitation de formulario antes de que el servidor la solicite.

La capacidad actual tiene dos declaraciones de formulario válidas. `{"elicitation":{}}` soporta la elicitation de formulario implícitamente, mientras que `{"elicitation":{"form":{}}}` la declara explícitamente. Una declaración de solo URL, como `{"elicitation":{"url":{}}}`, no admite una solicitud de formulario. El servidor devuelve HTTP 400 con `-32021` y `data.requiredCapabilities` igual a `{"elicitation":{"form":{}}}`.

Trata `requestState` como entrada hostil. Fírmalo o cifralo, valídalo y vincúlalo al método, la herramienta, los argumentos exactos, el propósito, la expiración, el principal y un nonce de un solo uso cuando el replay importa. El código de la lección usa HMAC y coincidencia exacta de argumentos para hacer visible la frontera.

El registro de nonces no debe vivir dentro de un único objeto de pasarela. El modelo ejecutable inyecta un almacén de replay acotado y purgado por TTL que puede compartirse entre varias instancias de la pasarela. Su reclamación atómica es la frontera de ejecución: solo una aceptación validada o un rechazo terminal explícito consume estado. Una respuesta malformada o `cancel` no ejecuta nada y sigue siendo reintentable hasta la expiración. Una flota de producción necesita la misma reclamación condicional en un almacenamiento durable compartido.

No almacenes el contexto oculto de confirmación en una sesión de protocolo. Cualquier instancia del servidor debería poder validar el reintento.

### Regla del dos para llamadas de alto riesgo

Clasifica una llamada según tres ejes:

- Consume entrada no confiable.
- Puede acceder a datos sensibles.
- Provoca una acción externa con consecuencias.

Un solo paso automático no debería combinar los tres. Divídelo, reduce los privilegios o solicita entrada explícita del usuario mediante MRTR. Esto es una heurística de diseño, no una capacidad del protocolo.

### Reducir la autoridad antes de la ejecución

Carecer de estado, por sí solo, no es seguridad. Elimina el historial oculto del protocolo, pero una solicitud autocontenida todavía puede pedirle a un manejador con demasiados privilegios que filtre datos o realice un cambio irreversible. La seguridad proviene de reducir la autoridad en cada frontera:

1. **Verbo tipado.** Expón una operación acotada como `archive_note`, no una herramienta genérica `run` o `request` que pueda expresar poderes no relacionados.
2. **Argumentos validados.** Usa un esquema cerrado donde sea práctico, rechaza los campos desconocidos, normaliza los identificadores una sola vez, limita los tamaños y valida el destino, el inquilino y la propiedad del recurso antes de la evaluación de la política.
3. **Autorización actual.** Vincula el principal autenticado al verbo exacto, al recurso, al entorno y a los argumentos normalizados. Las anotaciones de herramientas y las capacidades del cliente no otorgan esta autoridad.
4. **Aprobación vinculada a la acción.** Para una llamada con consecuencias, vincula la aprobación a un resumen del verbo tipado y de los argumentos normalizados, más el principal, la expiración y una política de un solo uso. Cualquier campo modificado requiere una nueva decisión.
5. **Rechazo de primera clase.** Modela la denegación, la aprobación expirada, el rechazo del usuario y el destino inseguro como resultados ordinarios que no ejecutan ningún efecto secundario. No traduzcas el rechazo en una herramienta de respaldo más débil.
6. **Evidencia de auditoría censurada.** Registra quién pidió, qué descriptor admitido y qué versión de política se usaron, qué objetivo normalizado se autorizó, por qué la decisión permitió o rechazó, y si la ejecución comenzó. Almacena resúmenes o valores censurados en lugar de secretos.

Cada paso reduce lo que el siguiente componente puede hacer. El manejador final debería recibir un comando de dominio ya validado, no texto crudo del modelo más credenciales amplias. Repite toda la cadena en un reintento MRTR, una actualización de tarea o una llamada reenviada por la pasarela. Una aprobación anterior no convierte las solicitudes posteriores en tráfico de sesión confiable.

### Rutas de interacción actuales y heredadas

Roots, Sampling y Logging están obsoletos para las nuevas implementaciones de 2026-07-28. Una pasarela puede conservar el código antiguo del canal de solicitudes solo como una ruta de compatibilidad controlada por versión.

No construyas una nueva defensa en torno a un limitador de Sampling por sesión. Aplica cuotas al principal autenticado, al emisor, al recurso, a la herramienta y a la ventana de tiempo. Para el trabajo interactivo actual, inspecciona las solicitudes y respuestas de entrada MRTR.

### Comprobaciones de transporte sin estado

- Acepta los mensajes MCP modernos en el único endpoint POST.
- Devuelve 405 para los GET y DELETE modernos.
- No emitas ni dependas de `Mcp-Session-Id`.
- Ignora las cabeceras heredadas de sesión y de replay como entradas de autoridad.
- Devuelve JSON o SSE con ámbito de solicitud para ese POST.
- Usa `subscriptions/listen` solo para notificaciones de cambios de larga duración con opt-in explícito.

```figure
tp-tool-poisoning
```

## Constrúyelo

`code/main.py` implementa un pequeño modelo de pasarela de seguridad en el mismo proceso. Canonicaliza y ancla los descriptores completos de las herramientas, informa del envenenamiento de metadatos y del shadowing, valida el sobre de la solicitud moderno y los valores de enrutamiento, y realiza una exportación confirmada en dos rondas con `requestState` firmado y un almacén de replay compartido inyectado.

El modelo comienza después de que un adaptador HTTP ha analizado el cuerpo JSON y las cabeceras de enrutamiento. No valida `Content-Type` ni `Accept`. Conecta el mismo dispatcher al adaptador Streamable HTTP completo de la Lección 09, que requiere `Content-Type: application/json` y un valor `Accept` que contenga tanto `application/json` como `text/event-stream`.

Ejecútalo:

```bash
cd phases/13-tools-and-protocols/15-mcp-security-tool-poisoning
python3 code/main.py
npx tsx code/main.ts
python3 -m unittest discover code/tests -v
```

El ejemplo muta intencionalmente un descriptor. El escáner y la comparación de resúmenes producen hallazgos independientes. Luego, la exportación demuestra la respuesta `input_required` y el reintento sin estado.

## Utilízalo

Reemplaza `SAFE_TOOLS` por una instantánea normalizada de tus propios servidores aprobados. Mantén las credenciales y los secretos fuera de la instantánea. Revisa cada descriptor nuevo o modificado antes de actualizar su resumen.

En una pasarela, ejecuta las mismas comprobaciones durante el descubrimiento y de nuevo antes del despacho. Una caché puede reducir el trabajo de descubrimiento, pero una aprobación cacheada debe expirar o invalidarse cuando cambie el descriptor.

## Envíalo a producción

Esta lección entrega `outputs/skill-mcp-threat-model.md`. Produce un modelo de amenazas del protocolo actual a través de las fronteras de metadatos, enrutamiento, capacidades, autorización, MRTR, caché, registro y compatibilidad.

## Ejercicios

1. Vincula el principal autenticado y la decisión de autorización actual al estado MRTR sellado, y luego rechaza un reintento bajo un principal diferente.
2. Reemplaza el almacén de replay en memoria por una inserción condicional persistente y demuestra que dos procesos no pueden reclamar ambos el mismo nonce.
3. Inyecta un fallo después de la reclamación de replay pero antes de una exportación simulada. Define y prueba la regla de transacción o de idempotencia que hace segura la recuperación.
4. Cambia el `inputSchema` de una herramienta sin cambiar su descripción. Confirma que el anclaje del descriptor completo lo detecta.
5. Añade una política que rechace la caché pública cuando `tools/list` difiera según el principal.
6. Modela un servidor más antiguo detrás de la pasarela. Pon todo el comportamiento de handshake y de sesión detrás de una rama de compatibilidad explícita `2025-11-25`.

## Términos clave

| Término | Significado |
|------|---------|
| Envenenamiento de metadatos | Instrucciones o afirmaciones engañosas incrustadas en el descriptor de una herramienta |
| Rug pull | Cambio en un descriptor previamente aprobado |
| Shadowing de herramientas | Enrutamiento ambiguo causado por nombres no calificados duplicados |
| Discrepancia de cabecera | Desacuerdo entre la cabecera de enrutamiento y el cuerpo JSON-RPC, error `-32020` |
| Ancla de hash | Resumen del descriptor aprobado completo |
| MRTR | Patrón sin estado de respuesta y reintento para la entrada solicitada por el servidor |
| `requestState` | Valor opaco de ida y vuelta que debe tratarse como entrada no confiable |
| Declaración de capacidad | Declaración de compatibilidad de protocolo, no una autorización |
| Soporte de formulario implícito | Un objeto de capacidad `elicitation` vacío, equivalente al soporte de formulario |
| Nombre de herramienta calificado | Nombre estable de pasarela como `notes.search` |

## Lecturas adicionales

- [Guía de seguridad y confianza de MCP](https://modelcontextprotocol.io/specification/2026-07-28#security-and-trust--safety)
- [Multi Round-Trip Requests](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr)
- [Transporte Streamable HTTP](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http)
- [Funcionalidades obsoletas](https://modelcontextprotocol.io/specification/2026-07-28/deprecated)