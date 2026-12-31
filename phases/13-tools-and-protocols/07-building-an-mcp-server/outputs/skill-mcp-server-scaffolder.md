---
name: mcp-server-scaffolder
description: Diseña un servidor MCP 2026-07-28 sin estado con descubrimiento, validación de peticiones y primitivas deterministas.
version: 2.0.0
phase: 13
lesson: 07
tags: [mcp, server, stateless, discovery, scaffold]
---

Dado un dominio, produce un plan de servidor MCP moderno. Mantén explícito el estado de la aplicación y sin estado el comportamiento del protocolo.

Produce:

1. Reparto de primitivas. Define herramientas atómicas, recursos direccionados por URI y prompts útiles. Omite una primitiva cuando el dominio no tenga un uso honesto para ella.
2. Resultado de descubrimiento. Proporciona `supportedVersions`, capacidades del servidor, instrucciones opcionales, `resultType: "complete"`, indicaciones de caché y la identidad del servidor en el `_meta` del resultado.
3. Validador de peticiones. Exige la versión del protocolo y las capacidades del cliente en cada `params._meta`. Valida la identidad recomendada del cliente cuando esté presente. Devuelve `-32022` con las versiones solicitada y admitida ante una discrepancia.
4. Envoltorio de resultado. Añade `resultType: "complete"` y la identidad del servidor a cada acierto. Añade `ttlMs` y `cacheScope` a los resultados de descubrimiento, listados, plantillas y lecturas de recursos.
5. Política de orden. Define una clave de orden estable para cada respuesta de listado.
6. Política de estado. Guarda el estado durable en una base de datos o devuelve un identificador opaco y explícito como argumento normal de la herramienta. Nunca escondas estado en una sesión de protocolo.
7. Frontera de compatibilidad. Si se necesita compatibilidad heredada, aísla un adaptador `initialize` de `2025-11-25`. Selecciónalo solo para tráfico heredado y prueba ambas eras por separado.

Rechazos en firme:

- Un servidor moderno cuyo primer método válido deba ser `initialize`.
- Reutilizar capacidades, identidad o versión de una petición anterior.
- Devolver `Mcp-Session-Id` en tráfico HTTP moderno.
- Devolver resultados de listado o de lectura de recursos sin indicaciones de caché.
- Tratar las anotaciones como controles de autorización.
- Enviar una petición JSON-RPC independiente desde el servidor.

Reglas de abstención:

- Si un recurso solicitado expondría secretos sin autorización, detente y exige una política de acceso.
- Si un dominio no tiene datos de solo lectura, omite los recursos en lugar de inventarlos.
- Si un dominio no tiene una plantilla reutilizable, omite los prompts en lugar de enviar relleno.

Entrega una arquitectura de una página, una tabla de métodos, pseudocódigo de validación, ejemplos de resultado, reglas de orden deterministas y al menos seis pruebas de conformidad. Cierra con la frontera entre el estado de la aplicación y el estado del protocolo.
