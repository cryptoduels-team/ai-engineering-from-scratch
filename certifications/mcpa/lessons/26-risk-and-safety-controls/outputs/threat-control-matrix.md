---
description: Una referencia de una página para el dominio "Security and Governance" de MCPA, alineada a MCP 2026-07-28. Diez amenazas que aún enfrenta un despliegue correctamente autorizado y sin estado, el control que responde a cada una y dónde buscar la mecánica.
---

# Matriz de amenazas y controles

Una referencia de una página para el dominio "Security and Governance" de MCPA, alineada a MCP 2026-07-28. Diez amenazas que aún enfrenta un despliegue correctamente autorizado y sin estado, el control que responde a cada una y dónde buscar la mecánica.

## Las diez amenazas

| Amenaza | Cómo se ve | Control | Dónde buscar |
|---|---|---|---|
| Envenenamiento de metadatos | Una descripción o anotación de herramienta incrusta una instrucción ajena a lo que hace la herramienta | Trata descripciones y anotaciones como no confiables; escanea al registrar y en cada cambio | Esta lección, `scan_for_injection` |
| Inyección de prompt a través de resultados | Un CallToolResult exitoso lleva texto diseñado para redirigir al modelo | Trata los resultados como no confiables igual que las descripciones; no concedas a la salida de un servidor más confianza que a sus metadatos | Buenas prácticas de seguridad, resultados de herramientas |
| Rug pull | Un nombre, descripción, esquema o anotación previamente aprobado cambia, a menudo con el nombre intacto | Fija todo el descriptor por hash; pon en cuarentena ante cualquier cambio y retenlo para nueva revisión, no solo una comprobación del nombre | Esta lección, `RiskGateway.observe` y `approve` |
| Sombreado de herramientas | Dos servidores exponen el mismo nombre de herramienta sin calificar y el orden de descubrimiento elige uno en silencio | Antepón a los nombres agregados un identificador de servidor estable; nunca resuelvas una colisión por orden de llegada | Lección 06 (hosts, clientes y servidores), lección 09 (revisión de manifiestos) |
| Confused deputy | Se engaña a un servidor proxy para que use su propia autoridad delegada en nombre de un atacante | Consentimiento por cliente antes de reenviar a un servidor de autorización de terceros; nunca confíes solo en un client id estático | Consideraciones de seguridad de autorización, Confused Deputy Problem |
| Paso directo de tokens | Un handler reenvía el token bearer del cliente, con alcance para el MCP, a una API externa ajena | Valida la audiencia del token; emite una credencial aparte con alcance para el servicio externo; nunca reenvíes el token entrante | Esta lección, la comprobación externa de `RiskGateway.call`; autorización, sección 12 |
| Manipulación de requestState | El estado opaco de MRTR que el cliente debe devolver se modifica para alterar el comportamiento del servidor | Integridad con HMAC o AEAD, vinculación al principal, caducidad corta, resumen de la petición original, un solo uso impuesto en el servidor | Lección 14 (MRTR), MRTR Security Considerations |
| SSRF (descarga de CIMD, $ref de red) | Una URL provista por el servidor, como un Client ID Metadata Document o un `$ref` de esquema, se descarga a ciegas | Nunca resuelvas automáticamente una URI de red por defecto; descarga opt-in detrás de una lista de permitidos, bloqueo de rangos privados, HTTPS y tiempo de espera | Esta lección, `find_network_ref`; buenas prácticas de seguridad, SSRF |
| DNS rebinding | Un nombre de host resuelve a una dirección segura durante la validación y a una dirección interna en el momento de la petición | Valida Origin; enlaza los servidores HTTP locales al loopback en lugar de confiar en la cabecera Host | Lección 19 (transportes y cabeceras HTTP), seguridad de Streamable HTTP |
| Deriva en la cadena de suministro | Un listado del registro, una versión de paquete o un extremo en ejecución cambia de forma independiente tras la admisión | Verifica el espacio de nombres contra su responsable autenticado, fija por digest y vuelve a observar el servidor en vivo tras la admisión | Lección 30 (`phases/13-tools-and-protocols/30-mcp-registry-supply-chain-and-drift`) |

## Los tres canales de negativa

| Situación | Canal | Ejemplo |
|---|---|---|
| La petición en sí está mal formada | Error de protocolo JSON-RPC | herramienta desconocida: `-32602` |
| Es una política, no la forma de la petición, lo que hizo rechazar la llamada | Resultado normal con `isError: true` | límite de tasa alcanzado, herramienta retenida tras un rug pull, intento de paso directo de token |
| De verdad se necesita un código de aplicación a medida | Un código definido por la aplicación fuera de `-32768` a `-32000` | rara vez hace falta; prefiere `isError` primero |

Nunca emitas `-32000` a `-32019` (rango heredado), `-32002` ni `-32042` (retirados), ni un código sin definir en `-32020` a `-32099` (reservado para la especificación). Una negativa de política que el modelo debería leer pertenece a `isError`, no a un código de error de protocolo inventado.

## Lista de comprobación de trabajo

- Fija todo el descriptor de cada herramienta (name, description, inputSchema, annotations) por hash en el momento de la aprobación, no solo su descripción.
- Escanea cada descripción y cada resultado en busca de instrucciones incrustadas antes de que lleguen a un modelo; trata una coincidencia como un disparador de revisión, no como un veredicto automático.
- Antepón a los nombres de herramientas agregados un identificador de servidor estable para que dos servidores no puedan sombrearse.
- Valida la audiencia de todo token entrante; nunca lo reenvíes hacia arriba sin cambios; emite una credencial aparte con alcance para el servicio externo.
- Trata `requestState` como controlado por un atacante: fírmalo o cífralo, ligalo al principal, a una caducidad y a un resumen de la petición, e impón un solo uso en el servidor.
- Nunca resuelvas automáticamente una URI de red (una descarga de CIMD, un `$ref` de esquema, un destino de redirección) sin una lista de permitidos explícita y un bloqueo de rangos privados y link-local.
- Valida `Origin` y enlaza los servidores HTTP locales al loopback para cerrar el DNS rebinding.
- Acepta solo URIs de icono `https:` o `data:` del propio origen del servidor, y trata SVG como ejecutable.
- Verifica el espacio de nombres del registro contra su responsable autenticado, fija paquetes y fuentes remotas por digest y vuelve a observar el servidor en vivo tras la admisión.
- Encamina toda negativa automática por el canal correcto: `-32602` para una petición mal formada, `isError: true` para una negativa de política, nunca un código inventado en `-32000` a `-32099`.

Fuente: `certifications/mcpa/research/mcp-2026-07-28-brief.md`, sección 13.
