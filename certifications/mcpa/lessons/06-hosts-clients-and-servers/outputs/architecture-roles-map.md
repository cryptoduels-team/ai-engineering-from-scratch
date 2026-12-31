---
description: Una referencia de una página para el dominio "Architecture and Components" de MCPA, alineada a MCP 2026-07-28.
---

# Mapa de roles de la arquitectura

Una referencia de una página para el dominio "Architecture and Components" de
MCPA, alineada a MCP 2026-07-28.

## Los tres participantes

| Rol | Qué es | Responsable de |
|------|------------|------------------|
| Host | El proceso de aplicación en el que trabaja el usuario (un asistente de chat, un IDE, un pipeline por lotes) | Crear y gestionar clientes, aplicar seguridad y consentimiento, agregar contexto entre servidores, coordinar el modelo |
| Client | Un objeto que el host crea, uno por conexión de servidor | Adjuntar versión de protocolo y capacidades a cada petición, mantener aislados los datos de un servidor respecto de otro |
| Server | Un programa separado que expone contexto y capacidades | Implementar herramientas, recursos, prompts y completion; declarar sus propias capacidades; nunca ver la conversación completa |

Regla que mantener: un cliente, una conexión, un servidor. Un host con cinco
servidores conectados ejecuta cinco clientes, nunca un cliente que atiende cinco
conversaciones a la vez.

## Servidores locales frente a remotos

| | Servidor local | Servidor remoto |
|---|---|---|
| Transporte | stdio (subproceso, JSON-RPC delimitado por saltos de línea) | Streamable HTTP (un POST por mensaje, SSE opcional) |
| Frontera que carga la confianza | Frontera de proceso, misma máquina | Frontera de red, un origen separado |
| Recuento típico de clientes | Normalmente un cliente durante la vida del proceso | A menudo muchos clientes en muchas instancias del host |
| Credenciales | Se leen del entorno; las implementaciones stdio no deberían ejecutar el flujo OAuth | Token bearer de un flujo OAuth 2.1 es la ruta recomendada |

## Características de servidor frente a características de cliente

| Característica | Lado | Quién la controla | Estado en 2026-07-28 |
|---|---|---|---|
| Tools | Servidor | Modelo | Active |
| Resources | Servidor | Aplicación | Active |
| Prompts | Servidor | Usuario | Active |
| Completion | Servidor | Aplicación (autocompletado de argumentos) | Active |
| Elicitation | Cliente | Usuario, mediante un round trip MRTR | Active |
| Sampling | Cliente | El usuario aprueba, el cliente media | Deprecated, migrar a llamar directamente a las API del proveedor de LLM |
| Roots | Cliente | Host, solo como consejo | Deprecated, migrar a parámetros de herramienta, URIs de recurso o configuración del servidor |

## Lista de verificación de agregación para un host con muchos servidores

1. Descubre cada servidor conectado de forma independiente con `server/discover`;
   nunca supongas que las capacidades de un servidor se aplican a otro.
2. Construye el registro de herramientas con `tools/list` solo para los servidores
   que declararon de verdad una capacidad `tools`.
3. Clavea cada entrada del registro, y cada decisión de enrutamiento, por el
   identificador de conexión que el propio host asignó al conectar, como una clave
   de configuración o un índice de ranura. Nunca uses `serverInfo.name` como clave:
   es autodeclarado y dos servidores escritos de forma independiente pueden
   informar del mismo nombre.
4. Mantén los nombres de herramienta únicos dentro de un servidor, pero espera
   colisiones entre servidores. Ante una colisión, conserva el nombre del primer
   servidor como la entrada canónica y sin calificar, y expón cada colisión
   posterior como `<server-id>/<tool-name>`.
5. Enruta una llamada buscando su entrada en el registro y enviando después
   `tools/call` a la única conexión que la posee. El servidor receptor sigue
   aplicando sus propios errores (herramienta desconocida es `-32602`, un
   argumento inválido es un error de ejecución de herramienta) con independencia
   de cómo lo haya agregado el host.
6. Trata las herramientas, los recursos y los prompts de un servidor como aislados
   de los de cualquier otro servidor. El host es la única parte que ve a través de
   todos ellos.

## Recuerda para el examen

- Un host incrusta un cliente por servidor; un cliente nunca sirve a dos
  servidores.
- Las herramientas las controla el modelo, los recursos los impulsa la aplicación,
  los prompts los controla el usuario.
- Sampling y roots están obsoletos en 2026-07-28, no eliminados; ambos siguen
  siendo funcionales.
- `serverInfo.name` es para visualización y registro, nunca para identidad o
  enrutamiento.

Fuente: `certifications/mcpa/research/mcp-2026-07-28-brief.md`, secciones 4, 6 y 10.
