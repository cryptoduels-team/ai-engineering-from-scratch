# Entrada de modelo MCP: migración de Sampling y MRTR sin estado

> MCP 2026-07-28 declara obsoleto Sampling para los nuevos diseños y elimina el canal de solicitudes de servidor a cliente. Si un flujo existente todavía necesita el modelo del cliente, el servidor devuelve un resultado `input_required` y el cliente reintenta la solicitud original con la salida del modelo. El bucle de razonamiento pasa a ser explícito, acotado y sin estado en la capa de protocolo.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 13 · 07 (servidor MCP), Fase 13 · 10 (recursos y prompts)
**Tiempo:** ~75 minutos

## Objetivos de aprendizaje

- Explicar por qué Sampling queda obsoleto en MCP 2026-07-28 y elegir la integración directa del modelo como opción predeterminada para servidores nuevos.
- Implementar un flujo de compatibilidad que transporte `sampling/createMessage` mediante Multi Round-Trip Requests (MRTR).
- Incluir la revisión del protocolo y las capacidades del cliente en cada objeto `_meta` de solicitud.
- Devolver `resultType: "input_required"` y reintentar el método original con un id JSON-RPC nuevo.
- Proteger la integridad de `requestState` y vincularlo al principal, al método, a los argumentos y a la caducidad.
- Acotar los bucles asistidos por el modelo con comprobaciones de capacidades, aprobación, validación de respuestas y un límite de rondas.

## La decisión antes del protocolo

Una herramienta como `summarize_repo` necesita dos tipos de trabajo:

1. Trabajo determinista: listar archivos, leer los archivos permitidos, validar rutas y ensamblar el contenido.
2. Trabajo del modelo: elegir los archivos representativos y sintetizar el resumen.

Ahora tienes dos arquitecturas válidas.

### Servidor nuevo: integrarse directamente con un proveedor de modelos

Esta es la opción predeterminada actual. El servidor controla la selección del modelo, las credenciales, los presupuestos, los reintentos y la observabilidad. Devuelve un único resultado `tools/call` ordinario al cliente MCP.

Elige esta opción cuando el servidor sea ya un servicio alojado o cuando un comportamiento del modelo predecible importe más que usar el modelo del host.

### Flujo de Sampling existente: migrarlo a MRTR

Sampling sigue existiendo durante su ventana de obsolescencia. Un servidor orientado a 2026-07-28 no puede enviar de vuelta al cliente una solicitud `sampling/createMessage` en vivo. En su lugar, incrusta esa solicitud en un `InputRequiredResult`.

Elige esta ruta de compatibilidad solo cuando usar el modelo y las credenciales del cliente sea un requisito real del producto. Deja documentado un plan de eliminación, porque las implementaciones nuevas no deben adoptar un Sampling obsoleto.

## El contrato sin estado

El protocolo de julio de 2026 no tiene intercambio `initialize`, ni `notifications/initialized`, ni `Mcp-Session-Id`. Cada solicitud transporta la información que antes residía en el handshake:

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "summarize_repo",
    "arguments": {"audience": "developer"},
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientCapabilities": {"sampling": {}},
      "io.modelcontextprotocol/clientInfo": {
        "name": "lesson-client",
        "version": "1.0.0"
      }
    }
  }
}
```

El servidor valida la revisión en cada solicitud. Una versión ausente o que no es string constituye invalid params, `-32602`. Un string no soportado devuelve `-32022` con los datos exactos `{"supported":["2026-07-28"],"requested":"<client version>"}`. Una capacidad de Sampling ausente devuelve `-32021` con `data.requiredCapabilities` establecido en `{"sampling":{}}`.

Un sobre sin `id` JSON-RPC es una notificación. El receptor puede procesarla, pero no emite ni una respuesta de éxito ni una de error. Un adaptador Streamable HTTP devuelve `202 Accepted` sin cuerpo para una notificación aceptada.

El servidor también implementa `server/discover` con la clave exacta `supportedVersions`, capabilities, `ttlMs` y `cacheScope`, para que un cliente pueda conocer y almacenar en caché el contrato del servidor antes de llamar a una herramienta. Como el discovery anuncia `tools`, el servidor también implementa el obligatorio `tools/list`. Su descriptor determinista `summarize_repo` incluye un objeto válido `inputSchema`, `resultType: "complete"`, metadatos de identidad del servidor y pistas de caché públicas.

Todo resultado moderno correcto tiene un discriminador:

- `resultType: "complete"` significa que la operación terminó.
- `resultType: "input_required"` significa que el cliente debe cumplir las solicitudes incrustadas y reintentar.
- Las extensiones pueden definir tipos de resultado adicionales. La extensión Tasks añade `"task"` en la Lección 13.

## Una ronda de MRTR

El servidor no puede llamar al cliente mientras gestiona la solicitud. En su lugar, devuelve este resultado:

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "result": {
    "resultType": "input_required",
    "inputRequests": {
      "pick_files": {
        "method": "sampling/createMessage",
        "params": {
          "messages": [
            {
              "role": "user",
              "content": {
                "type": "text",
                "text": "Choose three representative files and return a JSON array."
              }
            }
          ],
          "systemPrompt": "Return only the requested value.",
          "modelPreferences": {
            "costPriority": 0.8,
            "intelligencePriority": 0.2
          },
          "maxTokens": 400
        }
      }
    },
    "requestState": "opaque-integrity-protected-value"
  }
}
```

El cliente verifica que soporta Sampling, aplica sus políticas de aprobación y de modelo, y obtiene una respuesta del modelo. Luego envía una nueva solicitud con un id JSON-RPC diferente:

```json
{
  "jsonrpc": "2.0",
  "id": 2,
  "method": "tools/call",
  "params": {
    "name": "summarize_repo",
    "arguments": {"audience": "developer"},
    "inputResponses": {
      "pick_files": {
        "role": "assistant",
        "content": {
          "type": "text",
          "text": "[\"README.md\", \"server.py\", \"docs/intro.md\"]"
        },
        "model": "host-model",
        "stopReason": "endTurn"
      }
    },
    "requestState": "opaque-integrity-protected-value",
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientCapabilities": {"sampling": {}}
    }
  }
}
```

El reintento no es una continuación de una sesión de protocolo. Es una nueva solicitud que repite el método y los argumentos originales, añade únicamente el `inputResponses` de la ronda actual y devuelve `requestState` byte por byte.

MRTR solo está permitido en `tools/call`, `prompts/get` y `resources/read`. Un servidor no debe devolver `input_required` desde métodos no relacionados.

## Estado multi-ronda

Esta lección necesita dos llamadas al modelo:

1. `pick_files` devuelve un array JSON.
2. `summary` devuelve el texto final.

Cada reintento transporta solo las respuestas de esa ronda. El servidor coloca, por lo tanto, la fase y los datos intermedios validados en el siguiente `requestState`.

Trata ese valor como controlado por un atacante. Firmar un nombre de fase en bruto no es suficiente. Vincula el estado a:

- el principal autenticado, no un `clientInfo` autodeclarado;
- el método de origen;
- un digest de los argumentos originales;
- una caducidad breve;
- la fase actual y los valores intermedios validados.

Usa HMAC cuando no se requiera confidencialidad. Usa cifrado autenticado cuando el cliente no deba leer el estado. Rechaza una firma inválida, un valor caducado, un principal cambiado o argumentos modificados con `-32602`.

El cliente no debe analizar ni modificar `requestState`. Su única tarea es devolver la cadena exacta en el reintento.

## Las preferencias del modelo son pistas

`costPriority`, `speedPriority` y `intelligencePriority` son preferencias independientes. No son una distribución de probabilidad y no necesitan sumar uno. El cliente puede ignorarlas porque es el cliente el que posee la política de modelos.

Mantén `includeContext` en `"none"` si mantienes un flujo de Sampling heredado. Los demás modos de contexto aumentan el riesgo de fuga de información y están, a su vez, obsoletos. Pasa el mínimo de contexto explícito en la solicitud.

## Invariantes de seguridad

El cliente es el límite de confianza para las solicitudes de Sampling incrustadas.

- Muestra al usuario lo que el servidor le pide al modelo hacer cuando la política requiere aprobación.
- Limita las rondas de MRTR. De lo contrario, un servidor malicioso puede crear un bucle de gasto de modelo.
- Valida cada respuesta de sampling antes de usarla como nombre de archivo, URL o entrada de una herramienta.
- Limita los bytes y los tokens por ronda.
- Rechaza una solicitud de entrada que no esté declarada en las capacidades actuales del cliente.
- Mantén la salida del modelo fuera de las decisiones de autorización.
- Registra en el log el método de origen y la clave de la solicitud de entrada, sin registrar el contenido sensible del prompt.

`clientInfo` y `serverInfo` son metadatos de visualización y diagnóstico. Nunca uses ninguno de los dos como identidad autenticada.

```figure
t3-sampling-flip
```

## Constrúyelo

`code/main.py` implementa el flujo completo de dos rondas sin paquetes de terceros:

- `server/discover` devuelve `supportedVersions`, anuncia soporte de herramientas y devuelve pistas de caché.
- `tools/list` devuelve un descriptor `summarize_repo` determinista y cacheable con un esquema de entrada de objeto.
- `tools/call` valida los metadatos por solicitud.
- El primer resultado incrusta `sampling/createMessage` para la selección de archivos.
- El primer reintento valida el resultado del modelo e incrusta una segunda solicitud.
- El `requestState` protegido con HMAC transporta la fase entre solicitudes independientes.
- El resultado final usa `resultType: "complete"`.

El modelo de host simulado hace que el ejemplo sea determinista. Al conectar un host real, reemplaza solo `fake_host_model`. La máquina de estados del lado del servidor debe seguir siendo determinista y comprobable.

## Úsalo

Desde la raíz del repositorio:

```bash
cd phases/13-tools-and-protocols/11-mcp-sampling/code
python3 main.py
npx tsx main.ts
python3 -m unittest discover tests -v
```

Puntos de control esperados:

- Discovery devuelve un resultado completo con `ttlMs` y `cacheScope`.
- El discovery de herramientas devuelve el mismo descriptor ordenado con `resultType`, identidad del servidor y pistas de caché.
- Las capacidades ausentes y las versiones no soportadas usan los datos de error exactos `-32021` y `-32022`.
- Una notificación sin id no produce ninguna respuesta JSON-RPC.
- Los ids de solicitud son `[1, 2, 3]`, lo que demuestra que cada ronda de MRTR es independiente.
- Los dos primeros resultados son `input_required`.
- El resultado final es `complete` y contiene los archivos seleccionados más el resumen.
- Cambiar los argumentos originales en un reintento hace fallar la comprobación del estado de la solicitud.

## Publícalo

`outputs/skill-sampling-loop-designer.md` es ahora un planificador de migración. Primero decide si Sampling debe eliminarse en favor de la integración directa del modelo. Si se requiere compatibilidad, produce las rondas de MRTR, la vinculación de estado, la puerta de capacidades, el presupuesto, la validación y el plan de eliminación.

## Ejercicios

1. Cambia la respuesta de selección de archivos a JSON inválido y confirma que el servidor devuelve `-32602` en lugar de confiar en la salida del modelo.
2. Cambia `audience` entre la primera llamada y el reintento. Explica por qué el estado sellado bloquea la reutilización entre solicitudes.
3. Añade una tercera ronda que pida al host criticar el resumen. Transporta el resumen anterior dentro del estado firmado y limita todo el flujo a tres rondas.
4. Elimina Sampling reemplazando el callback falso del host por un adaptador de modelo propiedad del servidor. Enumera qué responsabilidades de aprobación, facturación y observabilidad se trasladan al servidor.
5. Añade una prueba de caducidad usando un valor de estado cuyo plazo haya vencido un segundo antes.

## Términos clave

| Término | Significado en 2026-07-28 |
|------|------------------------|
| Sampling | Característica obsoleta que pide una completación al modelo del cliente |
| MRTR | Patrón de reintento sin estado para entradas del cliente requeridas durante una solicitud |
| `InputRequiredResult` | Resultado con `resultType: "input_required"` |
| `inputRequests` | Mapa asignado por el servidor de solicitudes incrustadas de elicitation, sampling o roots |
| `inputResponses` | Resultados del cliente de la ronda actual, con claves como `inputRequests` |
| `requestState` | Estado opaco del servidor que el cliente devuelve exactamente igual y el servidor verifica |
| `resultType` | Discriminador obligatorio para los resultados modernos de MCP |
| Integración directa del modelo | Reemplazo recomendado para servidores nuevos que necesitan inferencia de modelos |
| Puerta de capacidades | Regla que impide enviar una solicitud incrustada que el cliente no anunció |
| Presupuesto de bucle | Máximo de rondas, tokens, bytes, tiempo y gasto permitidos para la operación |

## Compatibilidad heredada

Un cliente limitado a 2025-11-25 todavía puede usar el flujo antiguo de `sampling/createMessage` iniciado por el servidor a través de una conexión en vivo. Mantén ese comportamiento únicamente en un adaptador específico de versión. No conviertas la ruta con sesión en la arquitectura de un servidor 2026-07-28.

Los SDK oficiales pueden traducir los manejadores modernos de `input_required` para pares más antiguos. Ese shim es un límite de compatibilidad, no un permiso para añadir nueva lógica dependiente de sesiones.

## Lecturas adicionales

- [Multi Round-Trip Requests de MCP 2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr)
- [Changelog de MCP 2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28/changelog)
- [Obsolescencia de Sampling en MCP](https://modelcontextprotocol.io/seps/2577-deprecate-roots-sampling-and-logging)
- [Discovery de servidores MCP 2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28/server/discover)