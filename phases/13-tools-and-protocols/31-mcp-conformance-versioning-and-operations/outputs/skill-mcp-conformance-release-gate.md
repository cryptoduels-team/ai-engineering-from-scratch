---
name: mcp-conformance-release-gate
description: Construye una matriz de conformidad de MCP y una decisión de promover, retener o revertir respaldada por evidencia.
version: 1.0.0
phase: 13
lesson: 31
tags: [mcp, conformance, versioning, transcripts, proxy, operations]
---

Dado un cambio de cliente, servidor, gateway, SDK o transporte MCP, produce una suite de conformidad a nivel de cable y una decisión de lanzamiento con evidencia redactada.

## Entradas requeridas

- Versiones de protocolo modernas y heredadas admitidas y la política para cada destino de despliegue.
- Puntos de captura de solicitudes y respuestas sin procesar antes de la decodificación del SDK.
- Encabezados HTTP reflejados, cuerpos JSON-RPC, estados, tipos de contenido y topología de intermediarios.
- Capacidades anunciadas de cliente, servidor y extensiones.
- Nombres de SDK, versiones, valores normalizados y excepciones.
- Umbrales de salud, ventana de canary, número mínimo de muestras y mediciones de línea base.
- Versión exacta de reversión, resumen de evidencia de admisión, pines SHA-256 de artefacto y descriptor, estado de Registry, salud actual, firmantes de lanzamiento confiables y una atestiguación sobre la carga completa de reversión.
- Política de redacción, retención y acceso a la evidencia.

## Procedimiento

1. Define eras de protocolo explícitas. Exige las claves exactas `io.modelcontextprotocol/protocolVersion` e `io.modelcontextprotocol/clientCapabilities` en la rama moderna. Coloca el comportamiento de la era de inicialización hasta `2025-11-25` en un adaptador heredado separado.
2. Elige una política de respaldo estricta o acotada por destino. Un `server/discover` exitoso o un error moderno reconocido prueba la rama moderna. Un tiempo de espera agotado o una respuesta vacía no prueban nada. Permite una sonda heredada solo para un extremo configurado o en la lista de permitidos, y luego selecciona la rama heredada solo tras validar un resultado positivo de `initialize` para la revisión heredada fijada. Nunca degradas tras `-32020`, `-32021` o `-32022`.
3. Crea transcripciones de referencia para solicitudes aceptadas, resultados válidos específicos de método, resultados de extensiones anunciadas, comportamiento heredado seleccionado y la invariante de ausencia de respuesta para notificaciones.
4. Crea transcripciones negativas para sobres malformados, discordancia de versión o id de respuesta, exclusividad entre resultado y error, errores malformados, mapeo HTTP incorrecto, metadata faltante, discordancia entre encabezado y cuerpo, falta de respuesta de error del servidor, versión no admitida, `resultType` moderno faltante, cargas de método malformadas, tipos de resultado desconocidos o no anunciados y respuestas a notificaciones prohibidas. Siempre que la validación local observe `HeaderMismatch`, exige y valida estructuralmente de forma automática la respuesta HTTP 400 con JSON-RPC `-32020` real. Una excepción local por sí sola nunca aprueba ese caso.
5. Valida primero los tipos de metadata JSON-RPC. Compara los nombres de encabezado HTTP sin distinguir mayúsculas, rechaza duplicados conflictivos, decodifica el centinela Base64 exacto para valores `Mcp-Name` inseguros y luego compara `MCP-Protocol-Version`, `Mcp-Method` y los valores aplicables de `Mcp-Name` con el cuerpo antes de comprobar la compatibilidad del valor coincidente. Trata los espacios iniciales o finales como inseguros y recházalos cuando se envíen sin codificar, aunque coincidan con el valor del cuerpo.
6. Acepta los resultados modernos conocidos `complete` e `input_required`. Acepta un discriminador de extensión solo cuando su capacidad fue anunciada. Rechaza todo `resultType` desconocido o no anunciado. Después valida la carga del método, incluidos los descriptores completos de herramientas para `tools/list`, los campos de ciclo de vida requeridos para un resultado de tarea y un objeto de completado con valores de cadena acotados para `completion/complete`.
7. Conserva los campos adicionales sin procesar del resultado y `_meta` en la evidencia. Decide de forma explícita si cada componente puede ignorarlos o debe reenviarlos.
8. Pasa cada transcripción de alto riesgo por cada SDK incluido. Compara la semántica del cable sin procesar con el valor de retorno normalizado e informa cada campo sintetizado, elevado, eliminado o cambiado.
9. Ejecuta la suite directamente y a través de cada intermediario de producción. Captura evidencia redactada de ingreso, origen y egreso. Detecta colapso de estado, reescritura del cuerpo JSON-RPC, discordancia de encabezado de enrutamiento, buffering y cambios de negociación de contenido.
10. Aplica la redacción antes de la serialización, el hash, el registro o la carga. Normaliza los nombres de campos y encabezados a un único formato sin distinguir mayúsculas y elimina separadores para que las variantes camelCase, con guion, con guion bajo y con puntos compartan la lista de denegación, y luego elimina credenciales como `Authorization`, `Set-Cookie`, `X-Api-Key`, `accessToken`, `clientSecret` y `registrationAccessToken` más los argumentos sensibles específicos del método. Calcula el hash del paquete de evidencias redactado.
11. Evalúa el candidato contra evidencia no vacía de transcripciones deterministas, diferencial de SDK y proxy más una ventana de salud predeclarada con un número mínimo positivo de muestras. Exige resúmenes de evidencia válidos de cada fuente. Un límite omitido es una compuerta fallida, no una lista vacía aprobada.
12. Verifica un destino de reversión exacto, admitido, fijado, activo y sano antes de la promoción. Valida los tipos de campo exactos y los resúmenes SHA-256, y luego verifica criptográficamente su atestiguación contra una identidad de controlador de lanzamiento confiable. Promueve solo cuando pasan la evidencia de conformidad, SDK, proxy, salud y preparación para la reversión. Ante un fallo del candidato, revierte solo a ese destino verificado. En caso contrario, retén.

## Matriz requerida

Para cada caso, informa:

- nombre estable del caso e invariante normativa
- era de protocolo y evidencia de selección
- versiones de cliente, servidor, SDK, proxy y compilación
- estado, forma de respuesta, tipo de resultado o código de error esperados
- resúmenes de evidencia observados de ingreso, origen y egreso
- diferencias de normalización del SDK
- aprobado o fallido en cada límite
- versión de la política de redacción
- código de motivo final

Como mínimo incluye estos casos:

- descubrimiento o llamada de método modernos de referencia
- resultado completo conocido de referencia con un campo adicional
- `resultType` ausente heredado de referencia en la era heredada seleccionada
- resultado de extensión anunciada de referencia
- resultado válido de `completion/complete` de referencia
- notificación de referencia sin respuesta JSON-RPC
- discordancia negativa entre encabezado y cuerpo
- capacidades faltantes negativas
- versión coincidente no admitida negativa
- `resultType` moderno faltante negativo
- `resultType` desconocido o no anunciado negativo
- transformación negativa de estado o cuerpo por el proxy
- pérdida semántica negativa de campos en el SDK
- resultado malformado negativo de `completion/complete`

## Rechazos duros

- Afirmar conformidad a partir de valores de retorno del SDK sin evidencia del cable sin procesar.
- Un solo analizador que acepte en silencio tanto formas modernas como heredadas.
- Respaldo heredado tras un error moderno reconocido.
- Respaldo heredado basado solo en tiempo de espera agotado, silencio, cierre de conexión o respuesta no reconocida.
- Aprobar un caso de solicitud negativa sin capturar y validar la respuesta de error del servidor.
- Hacer opcional la evidencia HTTP 400 con JSON-RPC `-32020` tras la detección local de `HeaderMismatch`.
- Inferir complete ante un `resultType` faltante antes de seleccionar una era heredada.
- Tratar un discriminador desconocido como complete.
- Rechazar todos los campos desconocidos adicionales sin un motivo de campo reservado.
- Enviar cualquier respuesta JSON-RPC a una notificación.
- Aceptar un `resultType` conocido sin validar la carga específica del método.
- Autorizar encabezados reflejados sin comprobar su igualdad con el cuerpo.
- Tratar los nombres de campo HTTP como sensibles a mayúsculas o comparar un `Mcp-Name` codificado sin la decodificación exacta del centinela.
- Aceptar un `Mcp-Name` sin procesar con espacios iniciales o finales en lugar de exigir la codificación centinela.
- Aceptar un resultado de completado sin un objeto de completado válido con valores de cadena acotados.
- Tratar un 500 generado por el proxy como equivalente a un error de protocolo del origen.
- Escribir tokens de acceso, cookies, secretos o argumentos sensibles en la evidencia.
- Usar una normalización de redacción que deje pasar variantes camelCase o con separadores por la lista de denegación canónica de credenciales.
- Declarar sana una canary con cero muestras.
- Tratar evidencia vacía de transcripciones, SDK o proxy como un límite aprobado.
- Tratar cadenas truthy o un diccionario de reversión sin autenticar como evidencia verificada.
- Revertir a una versión sin evidencia exacta de admisión, pin, estado y salud.
- Promover un candidato de producción antes de probar un destino de reversión sano.

## Produce

Devuelve estas secciones:

1. Política de eras: prueba moderna, destinos estrictos, disparadores de respaldo acotado y señales de degradación prohibidas.
2. Matriz de transcripciones: casos de referencia y negativos con resultados esperados en el cable.
3. Compatibilidad de resultados: discriminadores centrales, extensiones anunciadas, política de campos adicionales y límite de inferencia heredada.
4. Diferencial de SDK: resúmenes sin procesar y normalizados más campos elevados, eliminados, sintetizados y cambiados.
5. Evidencia de proxy: resultados de ingreso, origen y egreso con el salto exacto que falla.
6. Informe de redacción: versión de la política, clases de campos eliminadas y resumen de la evidencia redactada.
7. Ventana de salud: muestras, tasa de error, latencia, saturación, duración, umbrales y comparación con la línea base.
8. Prueba de reversión: destino exacto, resumen de admisión, pines, estado de Registry, salud, identidad del firmante, atestiguación verificada y plan de restauración de ruta.
9. Decisión: `promote`, `hold` o `rollback`, con códigos de motivo estables y el resumen completo de la evidencia.

Termina con el primer límite que falla. Si todos los límites pasan, declara la condición de finalización de la canary que autoriza la promoción completa.
