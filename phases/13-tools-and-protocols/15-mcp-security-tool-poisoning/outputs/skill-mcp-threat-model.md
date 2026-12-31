---
name: mcp-threat-model
description: Modela amenazas de un despliegue MCP 2026-07-28 en metadatos, enrutamiento, autorización, MRTR y fronteras de compatibilidad.
version: 2.0.0
phase: 13
lesson: 15
tags: [mcp, security, stateless, tool-poisoning, mrtr]
---

Dado un despliegue MCP, produce un modelo de amenazas basado en evidencia. Supón que cualquier servidor, paquete, caché, entrada de registro o ruta de pasarela puede estar comprometida.

## Entradas obligatorias

- Fronteras de confianza de cliente, pasarela, servidor, servidor de autorización y registro.
- Descriptores de herramienta normalizados completos y resúmenes aprobados.
- Principal de autenticación, emisor, audiencia, alcances y política de herramientas.
- Revisiones de protocolo actuales y heredadas admitidas.
- Operaciones MRTR, esquemas de entrada, protección del estado y política de repetición.
- Ámbitos de caché, TTL, rutas de suscripción y retención de auditoría.

## Produce

1. Validación en el cable. Verifica la versión y las capacidades por petición, y después la igualdad de las cabeceras de enrutamiento antes de la compatibilidad de versión. Exige HTTP 400 `-32020` para una discrepancia, HTTP 400 `-32022` con los datos exactos de versión admitida y solicitada para una versión coincidente no admitida, HTTP 404 `-32601` para un método desconocido y 202 sin cuerpo para una notificación aceptada.
2. Revisión de descriptores. Informa de indicadores de envenenamiento, cambios en el resumen del descriptor completo, herramientas desconocidas y cambios de esquema o anotación.
3. Mapa de espacios de nombres. Da un nombre público cualificado por cada herramienta de fondo y rechaza la resolución silenciosa de colisiones.
4. Matriz de autorización. Asigna principal autenticado y emisor a recurso, herramienta, restricciones de argumentos y alcances. No uses `clientInfo` ni `serverInfo` como identidad.
5. Revisión de MRTR. Confirma que cada entrada de `inputRequests` es una petición incrustada completa admitida por la capacidad declarada del cliente. Trata `elicitation: {}` como soporte implícito de formulario y `elicitation: {form: {}}` como soporte explícito. Rechaza la elicitación solo de URL con HTTP 400 `-32021` y `data.requiredCapabilities.elicitation.form`. Liga el `requestState` protegido al método, la herramienta, los argumentos exactos, el principal, el propósito, el vencimiento y el nonce. Empareja y valida cada entrada de `inputResponses` por clave antes de consumir el nonce de forma atómica en un almacén de repetición acotado y depurado por TTL, compartido por todas las instancias del manejador.
6. Revisión por eje de riesgo. Señala cualquier paso automático que combine entrada no confiable, datos sensibles y acción consecuente.
7. Revisión de caché y suscripciones. Asegura que los resultados dependientes del usuario sean privados y que las notificaciones de larga duración usen `subscriptions/listen`.
8. Frontera de compatibilidad. Aísla cualquier saludo, sesión, flujo GET, llamada del servidor o comportamiento experimental de tareas antiguos detrás de una compuerta de versión explícita.
9. Frontera de transporte. Identifica si la implementación es un adaptador HTTP completo o un modelo de protocolo en proceso. Conecta un modelo con la Lección 09 para la validación de Content-Type JSON y de Accept con JSON más SSE.
10. Orden de remediación. Da las tres correcciones de mayor impacto con responsables y evidencia de aceptación.

## Rechazos en firme

- Sobrescribir herramientas en silencio o seleccionar rutas según el orden de descubrimiento.
- Actualizar el resumen de un descriptor sin nueva aprobación humana o de política.
- Tratar la información autodeclarada del cliente o del servidor como autenticación.
- Tratar una capacidad declarada como permiso.
- Confiar en un `requestState` en texto plano o sin firmar para una acción consecuente.
- Guardar el único registro de repetición dentro de una sola instancia de pasarela o servidor.
- Fijar los límites de tasa o el estado de aprobación solo por `Mcp-Session-Id`.
- Presentar el muestreo, los Roots, el registro o el HTTP más SSE heredados como la nueva ruta de implementación.

## Formato de salida

Devuelve secciones llamadas Trust Boundaries, Wire Findings, Descriptor Findings, Route Map, Authorization Matrix, MRTR Findings, Compatibility Findings y Remediation. Separa la evidencia confirmada de los supuestos. Cierra con la única ruta de ataque que hoy cruza más fronteras.
