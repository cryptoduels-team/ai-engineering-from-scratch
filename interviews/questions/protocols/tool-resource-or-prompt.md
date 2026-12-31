---
id: tool-resource-or-prompt
title: Pick the MCP primitive by who chooses it
card: protocols
kind: concept
level: 1
roles: [agentic-ai-engineer, ai-developer-relations-engineer, forward-deployed-ai-engineer]
rounds: [screen, ml-breadth]
tags: [mcp, tools, resources, prompts, primitives]
minutes: 6
lessons: [phases/13-tools-and-protocols/10-mcp-resources-and-prompts]
manuals: []
practice: []
cheatsheet: [mcp]
related: [protocols/two-error-layers]
updated: 2026-11-03
---

Un equipo construye un servidor MCP para un gestor de proyectos. Tiene cinco capacidades: mostrar los detalles de un issue, crear un issue, una plantilla de sprint review, el documento de política del proyecto, y cerrar un issue. Un desarrollador propone publicar cada capacidad como herramienta, resource y prompt al mismo tiempo, para que todo cliente la encuentre. ¿Qué primitiva le das a cada capacidad, y por qué no las tres?

## Respuesta corta

Escoge la primitiva desde quién hace la elección. El modelo escoge una herramienta para realizar una operación, así que crear y cerrar son herramientas. Un host o un usuario lee contenido direccionable en una URI, así que los detalles del issue y la política son resources, y un usuario inicia un workflow de mensaje preparado, así que la plantilla de review es un prompt. Cada superficie extra cuesta discovery, autorización, caching, manejo de errores, pruebas y documentación, así que una capacidad recibe una primitiva.

## Respuesta completa

### Tres primitivas, tres elegidores

| Primitiva | Quién elige | Intención | Resultado |
|---|---|---|---|
| Tool | el modelo o la aplicación | realizar una operación | resultado de acción estructurado |
| Resource | el host, la aplicación o el usuario | leer contenido en una URI | contenido de texto o binario |
| Prompt | el usuario, a través de la UI del host | arrancar un workflow de mensaje reusable | uno o más mensajes |

### Las cinco capacidades

- Detalles del issue: contenido con una dirección estable, como `tracker://issues/7`. Un resource.
- Crear issue: cambia estado. Una herramienta.
- Plantilla de sprint review: un usuario la escoge desde un menú o un slash command y llena argumentos. Un prompt.
- Política del proyecto: un documento que el host lee al contexto. Un resource.
- Cerrar issue: cambia estado. Una herramienta.

### Por qué la publicación triple está mal

Una capacidad publicada de tres maneras necesita tres entradas de discovery, tres comprobaciones de autorización, tres políticas de caché, tres rutas de error y tres conjuntos de pruebas. El modelo también ve una herramienta que no debería llamar para contenido que el host lee. Empieza por el consumidor, luego escribe el controlador.

### Reglas de diseño que siguen

- Diseña la URI del resource antes del controlador. Dale namespace al servidor, mantenla independiente de un proceso o una conexión, valídala antes del acceso a storage, y autoriza cada lectura.
- `prompts/get` resuelve argumentos en mensajes. El host decide cómo esos mensajes entran al contexto del modelo y mantiene su propia política por encima de ellos.
- Trata el texto de resources y las plantillas de prompts como salida de servidor no confiable. El host conserva la provenance y trata el contenido como datos.

## Preguntas de seguimiento

- **Nivel 1:** ¿Qué hace una buena URI de resource? Esperado: lo bastante estable para bookmark, con namespace al servidor, independiente de un process id o conexión, validada antes del acceso a storage, y autorizada en cada lectura.
- **Nivel 2:** Un cliente quiere saber cuándo cambia el documento de política. ¿Qué mecanismo usa la revisión actual? Esperado: una solicitud `subscriptions/listen` abierta por el cliente que nombra la URI en `resourceSubscriptions`; el evento dice que el resource cambió, y el cliente lo lee de nuevo con `resources/read`.
- **Nivel 2:** Un cliente pide `resources/read` para una URI que no existe. ¿Devuelves un documento vacío? Esperado: no, devuelve JSON-RPC `-32602`, para que el cliente pueda distinguir ausencia de un documento vacío válido.
- **Nivel 3:** ¿Cuándo publicarías una plantilla de resource en vez de listear cada issue? Esperado: cuando la lista es grande o ilimitada; la plantilla le dice al cliente cómo formar una URI válida, y el servidor aún analiza las variables, autoriza, y usa queries tipadas de storage.

## Respuestas incorrectas

- "Haz que todo sea una tool para que el modelo pueda alcanzarlo." El contenido que lee un host no es una operación. Pierde el contrato de URI, los hints de caché y la superficie controlada por el usuario.
- "Almacena la plantilla como un resource porque vive en un archivo." Dónde se almacenan los datos no decide la primitiva. Un usuario arranca la review, así que es un prompt.
- "Un prompt es política que el host inyecta sin que el usuario lo sepa." Los prompts existen para selección explícita del usuario. La política que el host impone se queda en el host con una prioridad más alta.

## Enseñado en

La [lección de resources y prompts](../../../phases/13-tools-and-protocols/10-mcp-resources-and-prompts/) ordena las tres primitivas por la intención del consumidor y muestra el flow de suscripción.