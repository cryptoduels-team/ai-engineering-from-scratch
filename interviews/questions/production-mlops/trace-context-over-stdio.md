---
id: trace-context-over-stdio
title: One trace across HTTP and stdio tool servers
card: production-mlops
kind: design
level: 3
roles: [ai-evaluation-reliability-engineer, inference-engineer]
rounds: [system-design, debugging]
tags: [tracing, mcp, traceparent, propagation]
minutes: 12
lessons: [phases/13-tools-and-protocols/20-opentelemetry-genai]
manuals: []
practice: []
cheatsheet: [genai-observability]
related: [production-mlops/span-kind-client-or-internal, production-mlops/read-this-span]
updated: 2026-11-03
---

Tu agente usa tres tool servers por el protocolo MCP. Dos de ellos hablan streamable HTTP, y uno corre como un subprocess local por stdio. Diseña cómo un solo trace id llega a los tres, y di qué tiene que hacer cada servidor cuando llega.

## Respuesta corta

Para los servidores HTTP, inyecta el encabezado W3C `traceparent` en cada solicitud, como cualquier cliente HTTP traseado. El transporte stdio no tiene headers, así que pon el mismo valor en el campo `_meta` de cada solicitud JSON-RPC hasta que el protocolo añada un campo estándar para ello. Cada servidor lee el valor, abre su propio span como hijo de ese contexto, escribe el trace id en sus registros, y pasa el contexto adelante si llama a algo más.

## Respuesta completa

### Por qué esto vale el trabajo

La lección abre con un reporte de producción: el agente a veces responde en 3 segundos y a veces en 30. Los registros muestran las llamadas al modelo y nada más. La causa fue un tool server que se colgó durante su arranque en frío, y nada corto de un trace end-to-end podía mostrarlo.

### Los servidores HTTP

Streamable HTTP lleva headers estándar. El cliente inyecta `traceparent`, y el servidor arranca un span bajo ese padre. Del lado del cliente la llamada es un span CLIENT bajo el span `execute_tool`. Del lado del servidor el trabajo es un hijo del mismo trace. La brecha entre los dos es el tiempo de transporte.

### El servidor stdio

Stdio no lleva headers HTTP. El roadmap del protocolo discute un campo `_meta.traceparent` en llamadas JSON-RPC. Hasta que se lance, incluye el valor de `traceparent` en `_meta` en cada solicitud tú mismo, y haz que el servidor lo lea desde allí. El servidor registra el trace id para que una línea de log y un span se puedan unir después.

### Qué hace cada servidor con el contexto

1. Analiza el contexto desde la cabecera o desde `_meta`.
2. Arranca un span como hijo de ese contexto, no un trace nuevo.
3. Escribe el trace id en cada línea de log de la solicitud.
4. Propaga el contexto a lo que llame a su vez.

### Qué puedes ver después

Un solo waterfall: el paso del agente, la llamada a tool, el trabajo del servidor. Un cuelgue aparece como un span de servidor largo bajo un span de cliente largo. Al lado de los spans, emite el histograma de duración de ejecución de herramientas por herramienta, que responde las preguntas del dashboard sin un trace.

## Preguntas de seguimiento

- **Nivel 3:** Un servidor ignora el campo `_meta`. ¿Qué ves en el trace? Esperado: el trabajo del servidor aparece como un trace separado o en absoluto, y el span del cliente muestra la duración pero no dónde fue el tiempo.
- **Nivel 3:** ¿Qué span registra el cuelgue, el span del cliente o el del servidor? Esperado: ambos. El span del cliente muestra la espera desde el lado del agente, el span del servidor muestra lo que hizo el servidor, y la brecha entre los dos es el transporte.
- **Nivel 4:** Otro equipo opera un tool server. ¿Qué les pides que se comprometan a hacer? Esperado: aceptar el contexto desde las cabeceras o `_meta`, continuar el trace en vez de arrancar uno, registrar el trace id, y exportar spans a un backend que ambos equipos puedan leer.

## Respuestas incorrectas

- "Loguea un request id y une los logs después." Un identificador de solicitud no tiene estructura de padre-hijo ni timing. Un trace tiene ambos.
- "El servidor stdio es local, así que no necesita tracing." El cuelgue en la lección fue en el arranque en frío de un servidor local. Local no significa rápido.
- "Pon el trace id en el prompt para que el modelo lo lleve." El modelo no es un transporte, y un valor cambiante en el prompt además rompe el prefix cache.

## Enseñado en

La [lección de OpenTelemetry GenAI](../../../phases/13-tools-and-protocols/20-opentelemetry-genai/) cubre la propagación a través de los transportes MCP y la métrica de duración de tools.