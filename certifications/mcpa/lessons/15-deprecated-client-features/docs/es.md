# Roots, Sampling y Logging: funciones obsoletas, no eliminadas

> Deprecated en MCP 2026-07-28 no significa desaparecido: roots, sampling y logging siguen respondiendo exactamente como antes, y solo ha empezado un reloj de doce meses.

**Tipo:** Referencia
**Idiomas:** Python
**Prerequisitos:** Lección 14
**Tiempo:** ~45 minutos

## Objetivos de aprendizaje

- Distinguir una funcionalidad Deprecated de una Removed bajo el ciclo de vida de funcionalidades de MCP, incluida la ventana mínima de doce meses y cómo se calcula la eliminación más temprana
- Trazar cómo roots y sampling ahora viajan como peticiones de entrada MRTR, condicionadas a una capacidad de cliente que el llamador debe declarar en esa petición
- Explicar por qué logging se movió a una clave `io.modelcontextprotocol/logLevel` por petición, y cuándo un servidor puede o no puede enviar `notifications/message`
- Enunciar la ruta de migración para cada funcionalidad deprecated: roots, sampling, logging, Dynamic Client Registration, `includeContext` con scope, y HTTP+SSE
- Reconocer el pequeño conjunto de métodos que 2026-07-28 realmente eliminó, como `logging/setLevel` y `notifications/roots/list_changed`, y explicar por qué un núcleo sin estado no pudo conservarlos

## El problema

Un candidato que trate "deprecated" como sinónimo de "desaparecido" perderá una porción previsible de preguntas del MCPA, y uno que lo trate como "andamio permanente, ignorarlo" perderá una porción distinta. MCP 2026-07-28 deprecó de una vez tres funcionalidades completas hacia el cliente, roots, sampling y logging, mientras que, en esa misma revisión, eliminó directamente un conjunto mucho más pequeño y distinto de métodos. Las dos listas no se solapan, y el examen se apoya en ese hueco. Una llamada de herramienta que abre un resultado `input_required` pidiendo `roots/list` o `sampling/createMessage` es tráfico de red 2026-07-28 completamente ordinario hoy, meses o años antes de que cualquiera de las dos funcionalidades pudiera legalmente desaparecer. Una petición que aún intenta `logging/setLevel` recibe un plano "method not found," porque ese mensaje particular dependía de una sesión de alcance de conexión que el núcleo sin estado ya no tiene. Saber en qué cubo cae un nombre, y por qué, es la habilidad real que construye esta lección.

## El concepto

Cada funcionalidad en la especificación MCP se sitúa en exactamente uno de tres estados de ciclo de vida: Active, Deprecated o Removed. Active significa implementarla según su texto normativo, igual que cualquier otra cosa en la revisión actual. Deprecated significa que la funcionalidad sigue plenamente en la especificación y sigue plenamente funcionando, pero una decisión del Core Maintainer la ha programado para su eventual eliminación, y una ruta de migración ya está publicada. Removed significa que la funcionalidad ha desaparecido del borrador de la especificación y está ausente de la siguiente revisión Current, aunque queda documentada en la revisión Final que la llevó por última vez. Una funcionalidad Deprecated lleva una ventana mínima de doce meses, medida desde el lanzamiento de la revisión que primero la marca Deprecated, antes de ser siquiera elegible para eliminación; la fecha real de eliminación es una decisión separada del Core Maintainer tomada después, durante la preparación del lanzamiento, y puede aterrizar mucho después de que la ventana se cierre, o nunca. Roots, Sampling y Logging se volvieron Deprecated en el momento en que salió la revisión 2026-07-28, bajo SEP-2577, así que su eliminación más temprana es la primera revisión de la especificación publicada en o después de 2027-07-28, no esa fecha de calendario exacta y no la siguiente revisión que ocurra en salir.

SEP-2577 agrupó estos tres porque cada uno mostró el mismo patrón: baja adopción real frente a un costo real de implementación. Roots da a un servidor pistas de directorio informativas que nunca está obligado a honrar, y pocos clientes llegaron a implementar la UI del selector. Sampling permite a un servidor tomar prestado el acceso al modelo del cliente, pero hacerlo correctamente necesita revisión human-in-the-loop, lógica de selección de modelo y, desde 2025-11-25, un bucle completo de herramientas, y la adopción se mantuvo escasa de todos modos. Logging duplica infraestructura que ya tiene todo runtime: `stderr` en transportes stdio, OpenTelemetry en todas partes más. Ninguno de los tres toca el modelo de recursos, herramientas o prompts que realmente define MCP, así que deprecarlos estrecha la superficie de implementación sin estrechar para qué sirve el protocolo.

Tanto roots como sampling conservaron su forma exacta en los mensajes; solo cambió el mecanismo de entrega. Antes de 2026-07-28, un servidor enviaba `roots/list` o `sampling/createMessage` directo al cliente como petición iniciada por el servidor en la conexión abierta. El núcleo sin estado eliminó esa conexión por completo, así que ambas peticiones ahora viajan del mismo modo que cualquier otro pedido de servidor a cliente: como una entrada dentro del mapa `inputRequests` de un `InputRequiredResult`, respondida en un reintento que lleva un id JSON-RPC nuevo, el mismo patrón multi round-trip que reemplazó todo empuje de servidor.

```json
{
  "jsonrpc": "2.0",
  "id": 4,
  "result": {
    "resultType": "input_required",
    "inputRequests": {
      "workspace_roots": {"method": "roots/list"},
      "workspace_summary": {
        "method": "sampling/createMessage",
        "params": {
          "messages": [
            {"role": "user", "content": {"type": "text", "text": "Summarize this workspace in one sentence."}}
          ],
          "maxTokens": 100
        }
      }
    },
    "requestState": "summarize-workspace:v1"
  }
}
```

Ninguna de las dos entradas es legal salvo que el cliente haya declarado la capacidad correspondiente, `roots: {}` o `sampling: {}`, en `io.modelcontextprotocol/clientCapabilities` en esa misma petición. Un servidor que la necesite igualmente tiene que rechazar con `-32021` y listar lo que necesitó en `data.requiredCapabilities`, la puerta de capacidad idéntica que gobierna toda otra funcionalidad que un servidor no puede suponer. El cliente responde reintentando la petición original con un id completamente nuevo, `params.inputResponses` indexadas igual que `inputRequests`, y `params.requestState` ecoado de vuelta byte por byte, nunca inventado.

Las peticiones de sampling todavía pueden llevar `includeContext`, pero sus valores `"thisServer"` y `"allServers"` están separadamente deprecados también, un aviso más antiguo plegado en el mismo registro de ciclo de vida bajo un SEP distinto. El campo vale `"none"` por defecto de todas formas, así que el movimiento correcto más simple es omitirlo en vez de recurrir a un valor deprecated a propósito.

Logging se deprecó de manera distinta, porque el nombre de la funcionalidad cubre dos piezas distintas de comportamiento en los mensajes, y solo una sobrevivió. La pieza que sobrevive es la por petición: un cliente añade `io.modelcontextprotocol/logLevel` al `_meta` de una única petición, y el servidor puede responder con `notifications/message` en o por encima de esa severidad, solo en el flujo de respuesta de esa petición, solo antes del resultado final, y nunca en absoluto cuando la clave está ausente de esa petición.

```json
{
  "jsonrpc": "2.0",
  "method": "notifications/message",
  "params": {
    "level": "warning",
    "logger": "diagnostics",
    "data": {"message": "cache subsystem degraded"}
  }
}
```

La pieza que no sobrevivió es la ambiental: un cliente solía enviar `logging/setLevel` una vez, y cada mensaje posterior en esa conexión heredaba el nivel hasta que se cambiara de nuevo. Eso solo tenía sentido cuando una conexión sostenía estado entre peticiones. El núcleo sin estado no tiene nada a lo que colgar un nivel de alcance de conexión, así que `logging/setLevel` no es meramente Deprecated, ha desaparecido: un servidor moderno no tiene handler para él en absoluto y responde `-32601`, Method not found, exactamente como cualquier otro nombre de método no reconocido, no un error de ejecución de herramienta y no `-32602`.

Dos ítems más comparten el registro de deprecados con roots, sampling y logging. Dynamic Client Registration cede ante Client ID Metadata Documents (una lección posterior cubre a fondo la decisión completa de registro). El transporte HTTP+SSE de la primera revisión pública cede ante Streamable HTTP. Ambos siguen la misma regla que todo lo demás aquí: aún especificados, aún legales de encontrar, corriendo sobre el mismo tipo de reloj. La trampa favorita del examen es colapsar toda esa lista en "removed". No lo es. Lo que 2026-07-28 realmente eliminó es una lista corta y distinta: el intercambio inicial `initialize` y `notifications/initialized`, `Mcp-Session-Id` y los endpoints HTTP con alcance de sesión, `ping`, `resources/subscribe`, `logging/setLevel`, `notifications/roots/list_changed`, `Last-Event-ID` y la reanudación de SSE, toda petición iniciada por el servidor fuera de MRTR, `tasks/result` y `tasks/list`, y los campos de elicitation en modo URL ligados a `notifications/elicitation/complete`. Ninguno de esos está en el registro de deprecados, porque una entrada de registro, por definición, describe algo que todavía está ahí para migrar de él.

Una asimetría más merece nombrarse, porque explica por qué `notifications/roots/list_changed` desapareció específicamente mientras roots misma no. Esa notificación le decía a un servidor que los roots expuestos del cliente habían cambiado, un empuje que viajaba de cliente a servidor. MRTR reemplazó todo empuje iniciada por el servidor con un patrón de petición-y-reintento, y el único canal de escucha que 2026-07-28 conservó es `subscriptions/listen`, que un cliente abre hacia un servidor, nunca al revés. Una vez que no quedó canal alguno para que un cliente empuajara algo no solicitado a un servidor, la notificación de cambio no tenía dónde viajar, deprecated o no, así que se fue con el modelo de conexión que la llevaba.

```figure
mcpa-15-deprecation-timeline
```

## Laboratorio interactivo

La figura tiende una línea de tiempo a través de la fecha de lanzamiento de 2026-07-28 y la fecha de eliminación más temprana un año después, con un carril para roots, sampling y logging: una barra sólida de la deprecación hasta hoy, suavizándose en una barra punteada pasada el marcador de eliminación más temprana, porque elegible para eliminación no es lo mismo que programado para eliminación. Debajo, dos columnas cortas contrastan lo que aún responde en los mensajes, `roots/list`, `sampling/createMessage` y un `logLevel` por petición emparejado con `notifications/message`, contra los dos nombres que simplemente desaparecieron, `logging/setLevel` y `notifications/roots/list_changed`. Traza un carril pasada el marcador de eliminación y la barra sigue yendo, porque los Core Maintainers, no un calendario, deciden la fecha real de eliminación.

## Laboratorio de práctica

Abre `code/main.py`. `advise_migrations` es el asesor de migración del brief del lab: dale las capacidades de un servidor y las capacidades de un cliente, y reporta toda funcionalidad deprecated que esté usando cualquiera de los dos, cada una con su SEP, su ruta de migración y su fecha de eliminación más temprana calculada por `add_months` desde la ventana de doce meses. El `Server` detrás de él expone dos herramientas. `summarize_workspace` necesita tanto roots como sampling: un cliente que no declare ninguna recibe `-32021` de inmediato con las capacidades faltantes nombradas; un cliente que declare ambas recibe un resultado `input_required` con entradas `workspace_roots` y `workspace_summary`, las responde, y reintenta con un id nuevo y el `requestState` exacto ecoado de vuelta para un resultado completo. Un reintento que ecoa un `requestState` equivocado es rechazado. `run_diagnostic` no necesita ninguna capacidad en absoluto: llamado sin un nivel de log se mantiene en silencio, llamado con `logLevel: "info"` emite `notifications/message` para sus eventos de info y warning pero se salta el de debug, y llamado con un nivel no reconocido devuelve `-32602`.

```bash
python3 code/main.py
```

Lee el último bloque de salida: un intercambio antiguo envuelto y claramente etiquetado envía `logging/setLevel` al mismísimo servidor y recibe `-32601` de vuelta, method not found, la diferencia concreta entre una funcionalidad que sigue ahí y una que no.

## Artefacto entregado

`outputs/deprecation-migration-guide.md` es una referencia de una página: qué significa Deprecated bajo la política de ciclo de vida, una tabla de las tres funcionalidades de SEP-2577 junto a Dynamic Client Registration y HTTP+SSE, la lista corta de nombres realmente eliminados por 2026-07-28, y la lista más corta de nombres deprecados que aún pasan hoy un verificador de mensajes del protocolo sin envolver.

## Verifícalo

Ejecuta los tests desde el directorio de la lección:

```bash
python3 -m unittest discover code/tests
```

Comprueban las afirmaciones de esta lección: que roots, sampling y logging están cada uno marcados con una ruta de migración y una fecha de eliminación más temprana correctamente calculada, que un conjunto de capacidades sin nada deprecado reporta ningún hallazgo, que `summarize_workspace` rechaza una capacidad no declarada con `-32021` y de otro modo abre un viaje de ida y vuelta MRTR apropiado que un reintento completa con un id nuevo y un `requestState` ecoado, que un `requestState` que no cuadre es rechazado, que `run_diagnostic` se mantiene en silencio sin un nivel de log, emite solo en o por encima de la severidad pedida con uno, rechaza un nivel no reconocido, y que el ejemplo antiguo envuelto muestra a un servidor moderno respondiendo `-32601` a un método verdaderamente eliminado. El verificador de mensajes del protocolo del repositorio también valida la transcripción de la lección contra las reglas de 2026-07-28:

```bash
python3 scripts/check_mcpa_wire.py certifications/mcpa/lessons/15-deprecated-client-features
```

## Conexión con el proyecto final

El intercambio de punta a punta del proyecto final asume que un candidato puede distinguir una funcionalidad Deprecated de una Removed a primera vista: se apoya en MRTR para el consentimiento del mismo modo que esta lección se apoya en él para roots y sampling, y nunca recurre a `initialize` o `logging/setLevel` mientras ensambla su transcripción. El asesor de migración construido aquí es también la forma que un motor de política posterior y un pipeline de auditoría reutilizan ambos: inspecciona un conjunto de capacidades o un registro de mensajes, y reporta lo que necesita cambiar antes de un límite que es una ventana, no una fecha fija.

## Términos clave

| Término | Significado |
|---------|-------------|
| Active | Una funcionalidad completamente especificada y requerida por la revisión actual |
| Deprecated | Una funcionalidad aún especificada y funcionando, con una ruta de migración y una ventana mínima de doce meses antes de que la eliminación sea siquiera posible |
| Removed | Una funcionalidad eliminada del borrador de la especificación y ausente de la siguiente revisión Current |
| Eliminación más temprana | La primera revisión de la especificación publicada en o después de que transcurre la ventana de deprecación de una funcionalidad |
| Roots | Una funcionalidad de cliente deprecada que ofrece pistas de directorio a un servidor, ahora pedida como petición de entrada MRTR |
| Sampling | Una funcionalidad de cliente deprecada que deja a un servidor tomar prestado el acceso al modelo del cliente, ahora pedida como petición de entrada MRTR |
| `io.modelcontextprotocol/logLevel` | La clave `_meta` por petición que opta una única petición a recibir `notifications/message` |
| `notifications/message` | Una notificación de log que un servidor puede enviar solo en el flujo de respuesta de una petición que fijó `logLevel` |
| `logging/setLevel` | Un fijador de nivel de log de alcance de conexión, eliminado, sin lugar en un núcleo sin estado |
| SEP-2577 | La propuesta que deprecó roots, sampling y logging juntos en la revisión 2026-07-28 |

## Lecturas adicionales

- [Roots (deprecado)](https://modelcontextprotocol.io/specification/2026-07-28/client/roots)
- [Sampling (deprecado)](https://modelcontextprotocol.io/specification/2026-07-28/client/sampling)
- [Logging (deprecado)](https://modelcontextprotocol.io/specification/2026-07-28/server/utilities/logging)
- [Registro de funcionalidades deprecadas](https://modelcontextprotocol.io/specification/2026-07-28/deprecated)
- [Ciclo de vida de funcionalidades y política de deprecación](https://modelcontextprotocol.io/community/feature-lifecycle)
- `certifications/mcpa/research/mcp-2026-07-28-brief.md`, secciones 11 y 15
- `phases/13-tools-and-protocols/11-mcp-sampling`, que construye la ruta de migración de sampling a fondo