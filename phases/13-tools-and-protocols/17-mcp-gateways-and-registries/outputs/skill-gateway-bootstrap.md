---
name: gateway-bootstrap
description: Diseña una pasarela MCP 2026-07-28 sin estado con admisión de registro, política, enrutamiento y fronteras de compatibilidad.
version: 2.0.0
phase: 13
lesson: 17
tags: [mcp, gateway, stateless, registry, rbac, subscriptions, tasks]
---

Dados los clientes, los fondos, los requisitos de autorización y las restricciones de cumplimiento, produce un diseño de pasarela.

## Entradas obligatorias

- URI del recurso de la pasarela pública, revisiones de protocolo admitidas y transporte.
- Principal autenticado y modelo de roles.
- Extremos de fondo, emisores, recursos, registros del registro, evidencia del publicador y descriptores aprobados.
- Visibilidad de herramientas, política de argumentos, clases de coste y sensibilidad de los datos.
- Requisitos de transmisión, notificación de cambios, MRTR y Tasks.
- Requisitos de auditoría, retención, traza y redacción.

## Produce

1. Entrada sin estado. Un único extremo POST, versión y capacidades por petición, cabeceras de método y nombre coincidentes, JSON o SSE con alcance de petición y 405 para GET y DELETE modernos. Valida la igualdad de las cabeceras antes de la compatibilidad de versión. Especifica HTTP 400 `-32020`, HTTP 400 `-32022` con los datos exactos de versión admitida y solicitada, HTTP 404 `-32601`, la serialización opcional de los datos de error y el tratamiento de las notificaciones 202 sin cuerpo.
2. Plan de descubrimiento. Implementa `server/discover` de la pasarela, descubre cada fondo, expón solo intersecciones de capacidades seguras de extremo a extremo e incluye el `resultType`, `ttlMs`, `cacheScope` y los metadatos de identidad del servidor actuales.
3. Tabla de admisión. Valida la forma de publicación `server.json` del Registro oficial y el nombre al estilo `com.example/*` por separado de la admisión de seguridad. Para cada fondo, cruza el registro con el espacio de nombres verificado del publicador externo, la fuente de procedencia, el extremo, la política de versión, el resumen del descriptor, el emisor, el recurso, la aprobación y el estado de vencimiento.
4. Mapa de espacios de nombres. Da a cada herramienta de fondo un nombre público cualificado estable y conserva un `inputSchema` válido de raíz objeto en cada descriptor de `tools/list`. Rechaza la resolución de colisiones por orden.
5. Matriz de autorización. Asigna principal y rol a herramienta pública, recurso, argumentos y alcances. Mantén separadas y ligadas al emisor las credenciales externas y las del fondo.
6. Contrato de reenvío. Construye una petición nueva y autocontenida hacia el fondo, anuncia solo las capacidades del cliente mediadas, valida el resultado del fondo y conserva la correlación de trazas.
7. Plan de caché. Haz privados el descubrimiento y los listados dependientes del principal. Fija TTL acotados y el comportamiento de invalidación.
8. Política de tasa y auditoría. Clasifica los límites por principal, emisor, recurso, herramienta, clase de coste y tiempo. Redacta las credenciales y los argumentos sensibles innecesarios.
9. Enrutamiento de interacción. Describe el SSE con alcance de petición, el acuse y el comportamiento de reconexión de `subscriptions/listen`, el reenvío del estado MRTR idéntico byte a byte y el enrutamiento de Tasks por id de tarea en `Mcp-Name`.
10. Adaptador de transporte. Si la pasarela recibe peticiones y cabeceras ya parseadas, etiquétala como modelo de protocolo en proceso y conéctala con la Lección 09 para exigir Content-Type JSON y Accept con JSON más SSE.
11. Adaptador de compatibilidad. Aparta la inicialización antigua, los ids de sesión, los flujos GET, las suscripciones a recursos y los métodos experimentales de tareas del núcleo moderno de la pasarela.

## Rechazos en firme

- Presentar la afinidad de sesión, los almacenes de sesión o la reescritura de ids de sesión como necesarios para 2026-07-28.
- Confiar en la presencia en el registro o en un nombre de presentación sin evidencia de admisión.
- Colisiones silenciosas de herramientas o actualizaciones del descriptor fijado sin nueva aprobación.
- Reutilizar el token bearer externo en un fondo, o un token de fondo en otro emisor o recurso.
- Cachear públicamente una lista filtrada por principal.
- Un flujo de eventos GET moderno independiente, la repetición por Last-Event-ID o un método de suscripción a recursos.
- Comportamiento nuevo de `tasks/list` o `tasks/result`.
- Límites de tasa fijados solo por una sesión de protocolo retirada.
- Verificación de seguridad inventada dentro de `server.json` en lugar de admisión verificada y estado de procedencia separados.
- Descriptores de herramienta con espacio de nombres que omitan `inputSchema`.

## Formato de salida

Devuelve secciones llamadas Ingress, Discovery, Admission, Namespace Map, Authorization, Forwarding, Cache, Rate Limits, Audit, Interactions y Legacy Adapter. Cierra con la única ruta que exige la prueba de aceptación más exigente.
