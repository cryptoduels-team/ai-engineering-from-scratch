---
id: legacy-probe-fail-closed
title: When an old server is really old
card: protocols
kind: design
level: 3
roles: [agentic-ai-engineer, forward-deployed-ai-engineer]
rounds: [system-design, design-review]
tags: [mcp, client, stdio, legacy, discovery, fail-closed]
minutes: 12
lessons: [phases/13-tools-and-protocols/08-building-an-mcp-client]
manuals: []
practice: []
cheatsheet: [mcp-client-transports]
related: [protocols/stateless-request-metadata, protocols/post-only-streamable-http]
updated: 2026-11-03
---

Tu host de agente lanza varios servidores MCP sobre stdio. Uno está actualizado. Uno es un servidor de archivo viejo que entiende solo `initialize`. Uno está actualizado pero tarda en arrancar. Un compañero propone una regla simple: envía `server/discover`, y ante cualquier error o timeout envía `initialize`. Diseña el arranque de manera que el servidor lento nunca sea degradado y el servidor de archivo aún funcione.

## Respuesta corta

Trata una señal ambigua como ambigua. Un tiempo de espera, un cierre de conexión, una respuesta vacía o un error no reconocido no identifican una era, así que el cliente falla cerrado a menos que ese peer exacto esté configurado con `allow_legacy=True`. Un error moderno reconocido como `-32022` prueba que el servidor está actualizado y prohíbe `initialize`. Para el peer de archivo en el allowlist, envía un `initialize` bajo un deadline impuesto por el transporte y selecciona la era legacy solo después de un resultado positivo estructuralmente válido.

## Respuesta completa

### Tres clases de resultado para el probe

| Resultado de `server/discover` | Significado | Siguiente paso |
|---|---|---|
| un `DiscoverResult` | servidor actual | escoge la versión mutuamente soportada más alta y continúa con metadata por solicitud |
| un error moderno reconocido | servidor actual | corrige la solicitud o reintenta una versión anunciada; nunca envíes `initialize` |
| una señal ambigua | desconocido | falla cerrado, a menos que este peer fijado permita un probe legacy acotado |

Los errores modernos reconocidos son `-32020` HeaderMismatch, `-32021` MissingRequiredClientCapability y `-32022` UnsupportedProtocolVersion. Se quedan modernos incluso cuando el peer está en el allowlist legacy, porque un servidor que habla el vocabulario de errores moderno sería degradado por `initialize`.

`-32601` no es evidencia legacy positiva. Solo hace a un peer en el allowlist explícitamente elegible para un probe, y lo mismo hacen un tiempo de espera, un cierre de conexión o una respuesta vacía.

### El allowlist es intención, no evidencia

```python
client.add_server("archive", archive_transport, allow_legacy=True)
```

Liga la elección al comando o endpoint configurado. Un wildcard dejaría que un servidor arbitrario optara por semántica más débil. Un peer sin el flag falla tras un resultado ambiguo y nunca recibe `initialize`.

### Evidencia legacy positiva

El único `initialize` corre bajo `legacy_probe_timeout_ms`, que un adaptador real debe imponer. El cliente entonces exige todo lo siguiente:

- una respuesta JSON-RPC `2.0` con el identificador de solicitud que coincide;
- exactamente un `result` y ningún `error`;
- un `protocolVersion` en el conjunto de revisiones legacy configurado del cliente;
- un `capabilities` con valor de objeto;
- un objeto `serverInfo` con `name` y `version` strings no vacíos.

En cualquier otro caso, el interlocutor queda en estado `unknown` y no está disponible. Solo tras superar todos los controles, el cliente envía `notifications/initialized` y usa el formato anterior de solicitudes mientras dure esa conexión.

### Después de que la era se escoge

Almacena en caché la era por peer de transporte y no sondees antes de cada llamada. Cuando el transporte reinicia o el punto de acceso cambia, descarta el cache y negocia de nuevo. Luego llama `tools/list`, ordena el resultado antes de fusionar, y aplica una política de colisión declarada: prefija duplicados posteriores como `<server>/<tool>` o rechaza el duplicado con ambos nombres de peer en el error. Nunca sobreescribas en silencio.

### Por qué el servidor lento sobrevive

Su primer probe hace timeout, lo que es una señal ambigua. No está en el allowlist, así que el cliente lo marca no disponible en vez de enviar `initialize`. Un reintento posterior de `server/discover` tiene éxito y el peer se une como servidor actual con la era correcta.

## Preguntas de seguimiento

- **Nivel 3:** El peer de archivo en el allowlist responde `-32022` al discovery. ¿Qué era? Esperado: actual; un error moderno reconocido prohíbe el probe legacy, así que escoge desde `data.supported` y reintenta con un id de solicitud nuevo.
- **Nivel 3:** El probe `initialize` hace timeout. ¿En qué estado queda el peer? Esperado: `unknown` y no disponible; no se selecciona ninguna era y `notifications/initialized` nunca se envía.
- **Nivel 4:** Un servidor legacy acepta `tools/list` antes de la inicialización. ¿Por qué eso hace discovery-first más seguro en stdio? Esperado: el éxito ambiguo escondería la era; `server/discover` crea una frontera de era limpia antes de cualquier operación.
- **Nivel 4:** El proceso de archivo se cae y reinicia. ¿Reusas la era legacy almacenada en caché? Esperado: no; descarta el cache peer-era, vuelve a descubrir, vuelve a listar, reabre las suscripciones, y reintenta solo operaciones seguras con ids nuevos.

## Respuestas incorrectas

- "Cualquier error del discovery significa que el servidor es viejo." Una solicitud mal formada, un servidor sobrecargado, un proceso muerto y un servidor viejo pueden producir todos el mismo tiempo de espera o cierre.
- "Envía `initialize` primero; un servidor actual lo rechazará." Enviar `initialize` a un servidor actual es una degradación y nunca debe ser el camino predeterminado.
- "Un error method-not-found prueba que el servidor es legacy." Solo hace a un peer en el allowlist elegible para un probe acotado; la evidencia positiva es un resultado `initialize` válido.

## Enseñado en

La [lección del cliente](../../../phases/13-tools-and-protocols/08-building-an-mcp-client/) define los resultados del probe, el allowlist y la lista de comprobación de evidencia positiva.