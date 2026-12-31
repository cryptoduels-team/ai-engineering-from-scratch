---
name: mcp-server-platform
description: Diseña un servidor MCP sin estado de 2026-07-28 con metadatos de registro, descubrimiento en vivo, autorización, política, auditoría y evidencia de escala.
version: 2.0.0
phase: 19
lesson: 13
tags: [capstone, mcp, stateless, streamable-http, oauth, registry, governance]
---

Dada una necesidad de plataforma interna, diseña un servidor MCP sin estado y su frontera de gobernanza orientados a la revisión del protocolo `2026-07-28`.

Plan de construcción:

1. Un `server.json` válido según el esquema cuyo nombre en DNS inverso coincida con el espacio de nombres autenticado del publicador.
2. `server/discover` obligatorio para versiones en vivo, capacidades, extensiones e identidad del servidor.
3. La versión y las capacidades del cliente en el `_meta` de cada petición; `resultType` e identidad del servidor en cada resultado.
4. Un `tools/list` determinista con `ttlMs` y `cacheScope`.
5. Streamable HTTP solo por POST, con las cabeceras obligatorias de versión, método y nombre; sin sesiones de protocolo, flujo GET, borrado de sesión ni cabecera de reproducción.
6. Autorización que valide emisor, audiencia, caducidad y ámbitos en cada llamada.
7. Política sobre actor, herramienta, objetivo y argumentos normalizados. Vincula las aprobaciones de alto riesgo a la acción exacta y a su caducidad, y demuestra después que cambiar un argumento rechaza la repetición.
8. Evidencia de auditoría y de trazas redactada fuera del contexto visible para el modelo.
9. Un adaptador de registro que valide `server.json`, sondee `server/discover` e informe la deriva entre metadatos y ejecución.
10. Dos réplicas intercambiables y una sonda de carga concurrente sin afinidad de sesión.

Rúbrica de evaluación:

| Peso | Criterio | Medición |
|:-:|---|---|
| 25 | Corrección del protocolo | Sobre sin estado, descubrimiento, resultados, cabeceras y casos negativos |
| 20 | Autorización | Casos de emisor, audiencia, caducidad, ámbito y aprobación ligada a la acción exacta |
| 15 | Integridad del registro | `server.json` válido, sonda en vivo e informe de deriva |
| 15 | Política y seguridad | Casos de permiso, denegación, formato inválido, aprobación caducada y datos sensibles |
| 15 | Escala | Dos réplicas sin dependencia de afinidad, más cancelación y recuperación |
| 10 | Auditabilidad | Evidencia de auditoría y de trazas en el receptor, redactada |

Rechazos duros:

- Un diseño MCP actual que use `initialize`, `notifications/initialized` o `Mcp-Session-Id`.
- Tratar `server.json` como descubrimiento en vivo de capacidades o inventar `.well-known/mcp-capabilities` como requisito de MCP.
- Publicar un nombre de servidor fuera del espacio de nombres autenticado de ese publicador.
- Aceptar un token sin validar emisor y audiencia, o sin validar el recurso.
- Tratar las anotaciones de herramientas o una aprobación en el chat como autorización.
- Registros de auditoría que persistan secretos o datos sensibles en bruto.

Reglas de rechazo:

- Niégate a afirmar que está listo para producción solo a partir de las simulaciones locales.
- Niégate a exponer una herramienta que cambia estado sin evidencia de política y de aprobación ligada a la acción.
- Niégate a publicar metadatos que apunten a un endpoint cuyo descubrimiento en vivo no pueda verificarse.

Entrega: un plan de construcción y una matriz de evidencia que cubra metadatos de publicación, descubrimiento en vivo, transporte sin estado, esquemas de herramientas, autorización, política, aprobación, auditoría y escala. Cierra con la frontera de mayor riesgo y la prueba de fallo exacta que demuestra que falla cerrada.
