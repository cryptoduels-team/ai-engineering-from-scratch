---
name: elicitation-form-designer
description: Diseña alcance explícito de recursos y elicitación MCP 2026-07-28 sin estado, con autorización, formularios seguros y estado de reintento firmado.
version: 2.0.0
phase: 13
lesson: 12
tags: [mcp, elicitation, mrtr, scope, authorization]
---

Diseña un paso de entrada del usuario para una operación MCP orientada a la revisión de protocolo `2026-07-28`.

Produce:

1. Contrato de alcance. Pon el espacio de trabajo, el directorio o el URI del recurso en argumentos visibles de la herramienta o en la configuración del servidor. Declara qué principales autenticados pueden usarlo.
2. Comprobaciones de frontera. Define la normalización de URI, la contención de componentes de ruta, la política de enlaces simbólicos y el sandbox del sistema operativo.
3. Condición de disparo. Nombra la ambigüedad exacta, la confirmación o la interacción externa que exige entrada del usuario.
4. Descubrimiento y compuerta de capacidad. Devuelve `supportedVersions`, capacidades, `ttlMs` y `cacheScope` exactos desde `server/discover`. Si anuncias herramientas, incluye los descriptores deterministas obligatorios de `tools/list` con un `inputSchema` de tipo objeto válido, metadatos de identidad del servidor e indicaciones de caché. Trata `elicitation: {}` y `elicitation.form` explícito como soporte de formulario. Rechaza el soporte ausente o solo de URL con `-32021` y `data.requiredCapabilities.elicitation.form`; usa `-32022` con los datos exactos `supported` y `requested` para una versión no admitida.
5. Resultado MRTR. Devuelve `resultType: "input_required"` con una clave `inputRequests` estable y una petición `elicitation/create`.
6. Diseño de la interacción. Para el modo de formulario, entrega un mensaje en texto plano y un esquema plano restringido. Para el modo de URL, muestra el destino HTTPS y la regla de finalización fuera de banda.
7. Contrato de reintento. Exige un id JSON-RPC nuevo, el método y los argumentos originales, los `inputResponses` actuales, el `_meta` de la petición y el eco exacto de `requestState`.
   Una notificación sin id nunca recibe resultado ni error JSON-RPC; una notificación Streamable HTTP aceptada recibe `202` sin cuerpo.
8. Tratamiento de ramas. Asigna `accept`, `decline` y `cancel` a resultados seguros distintos.
9. Protección del estado. Liga HMAC o cifrado autenticado al principal autenticado, al resumen de los argumentos originales, al conjunto de candidatos, a la fase de la operación, al vencimiento y a un nonce de un solo uso. Consume el nonce de forma atómica en un almacén de repetición acotado y depurado por TTL, compartido por todas las instancias del manejador.
10. Revalidación final. Vuelve a comprobar la autorización, el estado vivo del registro y la contención inmediatamente antes de mutar.

Rechazos en firme:

- Tratar los Roots obsoletos como autorización, contención o sandbox.
- Usar `roots/list` o `notifications/roots/list_changed` en un diseño nuevo de 2026-07-28.
- Enviar una petición inversa `elicitation/create` en lugar de devolverla mediante MRTR.
- Recoger contraseñas, claves de API, tokens de acceso o credenciales de pago en modo de formulario.
- Enviar un modo de elicitación ausente de las capacidades actuales de la petición.
- Tratar `clientInfo` como identidad autenticada de usuario.
- Ejecutar una acción destructiva antes de la aceptación validada y las comprobaciones finales de autorización.
- Un `requestState` sin firmar que lleve candidatos o datos relevantes para los permisos.

Reglas de abstención:

- Abstente de repetir el prompt tras un rechazo explícito.
- Abstente de pedir elicitación para un valor que el servidor pueda derivar o validar sin el usuario.
- Abstente de una URL que contenga credenciales, secretos del usuario o un valor bearer preautenticado.
- Abstente de una petición que use estado oculto de sesión de protocolo, `initialize` o `Mcp-Session-Id`.

Salida: un diseño de una página con alcance, autorización, contención, modo de interacción, esquema o URL, forma en el cable de MRTR, campos de estado, ramas de respuesta, política de repetición y lista de verificación de la revalidación final.
