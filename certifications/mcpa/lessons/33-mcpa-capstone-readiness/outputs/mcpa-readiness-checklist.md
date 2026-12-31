---
description: Una lista de verificación previa al examen para MCP 2026-07-28, alineada a `certifications/mcpa/tracks/mcpa-f.json`. Los 18 objetivos de los cinco dominios ponderados están listados aquí, cada uno convertido en algo que puedes hacer de verdad, con una referencia a dónde la transcripción de este capstone (`code/main.py`, `docs/en.md`) lo ejerce o a la lección anterior que lo enseñó primero. Repásala una vez justo después de esta lección, y otra vez la víspera del examen.
---

# Lista de comprobación de preparación para MCPA

Una lista de verificación previa al examen para MCP 2026-07-28, alineada a `certifications/mcpa/tracks/mcpa-f.json`. Los 18 objetivos de los cinco dominios ponderados están listados aquí, cada uno convertido en algo que puedes hacer de verdad, con una referencia a dónde la transcripción de este capstone (`code/main.py`, `docs/en.md`) lo ejerce o a la lección anterior que lo enseñó primero. Repásala una vez justo después de esta lección, y otra vez la víspera del examen.

## MCP Fundamentals (16 por ciento)

- [ ] Puedo explicar el problema de integración que MCP estandariza, N por M integraciones personalizadas colapsando a N más M, y lo que el protocolo deja deliberadamente a la aplicación host. Se enseñó primero en la lección 02; este capstone lo da por supuesto como base para cada intercambio que ejecuta.
- [ ] Puedo describir hosts, clientes, servidores, primitivas y el modelo de peticiones JSON-RPC sin estado, incluido por qué ninguna petición puede apoyarse en algo que estableció una anterior. La lección 04 lo construye en profundidad; el servidor de este capstone responde cada llamada desde una petición nueva y autocontenida cada vez.
- [ ] Puedo razonar sobre el versionado del protocolo y por qué un protocolo abierto gana a las integraciones personalizadas por sistema. Se ejerce directamente: la primera llamada de la transcripción usa la versión de protocolo 2025-11-25 y recibe UnsupportedProtocolVersionError antes de que proceda la llamada corregida.
- [ ] Puedo leer la especificación, su historial de revisiones y su ciclo de vida de características lo bastante bien para distinguir comportamiento actual, obsoleto y eliminado. Las lecciones 01, 05 y 15 lo cubren; este capstone nunca usa un método eliminado y trata roots, sampling y logging como obsoletos en lugar de desaparecidos.

## Architecture and Components (14 por ciento)

- [ ] Puedo leer los esquemas y los datos estructurados que definen los mensajes MCP, las definiciones de herramientas, las capacidades y los manifiestos de servidor. Se ejerce directamente: el inputSchema de restart_service es lo que convierte un argumento de entorno faltante en un resultado isError en lugar de un éxito silencioso.
- [ ] Puedo distinguir las responsabilidades de host, cliente y servidor y cómo el descubrimiento y la negociación de capacidades los conectan. Se ejerce directamente: server/discover anuncia la extensión tasks antes de que ningún cliente intente usarla, y cada llamada posterior sigue declarando sus propias capacidades por petición.
- [ ] Puedo trazar el flujo de interacción con el modelo desde una petición del usuario por el host, el modelo, el cliente y el servidor y de vuelta al contexto del modelo. La lección 10 construye el bucle completo; la secuencia de restart_service de este capstone es una pasada concreta por él: petición, comprobación de esquema, consentimiento, resultado.

## Interactions and Execution (26 por ciento)

- [ ] Puedo aplicar los patrones de interacción de petición, notificación, suscripción y MRTR y gestionar cada tipo de resultado. Se ejerce directamente: esta transcripción produce resultados complete, input_required y task, además de notifications/progress, en una sola ejecución.
- [ ] Puedo gestionar errores de protocolo y errores de ejecución de herramienta, incluidos fallos de versión, capacidad, cabecera y validación. Se ejerce directamente: -32022 para versión, -32021 para capacidad, territorio de -32020 cubierto en las comprobaciones de cabeceras de la lección 19, e isError true para un fallo de validación, todo en un solo servidor.
- [ ] Puedo recorrer el ciclo de vida de una invocación de herramienta desde el descubrimiento y la selección hasta la llamada, la entrada del usuario, el progreso, la cancelación y el resultado. Se ejerce directamente: scan_fleet_health lleva el progreso hasta un resultado, restart_service lleva la entrada del usuario mediante MRTR hasta un resultado, y una segunda tarea de diagnóstico se cancela antes de llegar a uno.
- [ ] Puedo identificar las primitivas y utilidades del protocolo: herramientas, recursos, prompts, completado, caché, paginación, transportes y características de cliente obsoletas. La propia transcripción de este capstone cubre herramientas, indicaciones de caché y transportes tanto de estilo stdio como Streamable HTTP; las lecciones 12, 13, 15 y 20 cubren recursos, prompts, completado y paginación con la profundidad que esta lección no repite.

## Security and Governance (24 por ciento)

- [ ] Puedo localizar las fronteras de confianza entre host, cliente, servidor, modelo y las herramientas y el contenido que un servidor expone. La lección 22 nombra la frontera; la puerta OAuth de este capstone sobre acknowledge_incident es esa frontera impuesta en la red.
- [ ] Puedo aplicar autorización basada en OAuth, registro de clientes, alcances y consentimiento para que un usuario apruebe lo que un servidor puede ver y hacer. Se ejerce directamente: un token bearer emitido para la audiencia de otro servidor de recursos se rechaza con 401, y el token correctamente acotado tiene éxito; las lecciones 23 y 24 construyen el flujo completo de autorización y registro que esta llamada da por supuesto.
- [ ] Puedo elegir controles de riesgo y seguridad contra el envenenamiento de herramientas, la inyección, el mal uso de tokens y el acceso demasiado amplio. Se ejerce directamente: restart_service nunca se ejecuta por la sola palabra de un llamador; requiere una capacidad declarada, un requestState firmado y un accept explícito; la lección 26 cubre el catálogo de controles más amplio.
- [ ] Puedo diseñar auditabilidad y observabilidad para que la actividad del protocolo pueda trazarse, atribuirse y revisarse. Se ejerce directamente: un único trace id de W3C enhebra cada salto de esta transcripción, y el registro de auditoría con cadena de hashes anota quién hizo qué y todavía verifica, o nombra la entrada exacta manipulada cuando no lo hace.

## Use Cases and Ecosystem (20 por ciento)

- [ ] Puedo mapear los roles, responsabilidades, gobernanza y patrones de adopción de los equipos que construyen y despliegan MCP. La lección 28 lo cubre en profundidad; la incident-console de este capstone es un caso concreto del servidor de un equipo operativo, no un juguete.
- [ ] Puedo seleccionar casos de uso operativos y las primitivas o extensiones que encajan con cada uno. Se ejerce directamente: un vistazo rápido de solo lectura sigue siendo una llamada simple, un reinicio destructivo recibe consentimiento por MRTR, y un barrido de diagnóstico largo usa la extensión tasks; tres problemas distintos emparejados con tres mecanismos distintos; la lección 29 cataloga más.
- [ ] Puedo razonar sobre la portabilidad del ecosistema entre clientes, servidores, SDK, extensiones, pasarelas y registros. Las lecciones 30 a 32 lo desarrollan; la negociación de extensiones de este capstone, la extensión tasks presente en capabilities y solo usada cuando ambos lados la declaran, es el mecanismo de portabilidad que esas lecciones describen, visto funcionando.

## Revisión de trampas para el examen final

- Una herramienta desconocida es siempre -32602, nunca -32601; -32601 está reservado para un método JSON-RPC que el servidor de verdad no conoce.
- Una llamada a herramienta con esquema inválido es un error de ejecución de herramienta, isError true, nunca un error de protocolo.
- No hay handshake initialize ni sesión en 2026-07-28; cada petición lleva su propia versión de protocolo y sus capacidades.
- Un reintento MRTR usa siempre un id JSON-RPC nuevo y devuelve requestState exactamente; reutilizar el id original es incorrecto.
- Recurso no encontrado y un error de aplicación a medida quedan ambos fuera de -32000 a -32019 y de -32020 a -32099 en un servidor 2026-07-28 conforme.
- Roots, sampling y logging están obsoletos, no eliminados; siguen funcionando, simplemente no son por donde deberían empezar los diseños nuevos.
- Un token emitido para la audiencia de un servidor de recursos nunca debe ser aceptado por otro; el paso directo del token de un llamador hacia un servicio externo está prohibido.
- cacheScope public significa que una respuesta puede compartirse entre usuarios, nunca que sea seguro saltarse el control de acceso.

Fuente: `certifications/mcpa/tracks/mcpa-f.json` para los objetivos por dominio, `certifications/mcpa/research/mcp-2026-07-28-brief.md` para los datos del protocolo, y la propia transcripción `code/main.py` de esta lección para cada línea de "se ejerce directamente" de arriba.
