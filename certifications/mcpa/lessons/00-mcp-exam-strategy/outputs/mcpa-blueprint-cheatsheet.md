---
description: Una referencia de una página para el blueprint del examen MCPA: cinco dominios, sus pesos publicados, sus subcompetencias, los hechos del examen que se mantienen fijos sin importar el dominio que estés estudiando, una lista de distractores de la era legacy y la ruta completa de 34 lecciones.
---

# Hoja de referencia del blueprint MCPA

Una referencia de una página para el blueprint del examen MCPA: cinco dominios,
sus pesos publicados, sus subcompetencias, los hechos del examen que se
mantienen fijos sin importar el dominio que estés estudiando, una lista de
distractores de la era legacy y la ruta completa de 34 lecciones.

## Los cinco dominios y sus pesos

| Dominio | Peso | Subcompetencias (según publicación) |
|--------|--------|----------------------------------|
| MCP Fundamentals | 16% | MCP Purpose and Scope; Core MCP Concepts; Interoperability and Value |
| Architecture and Components | 14% | Schemas and Structured Data; MCP Hosts, Clients and Servers; Model Interaction Flow |
| Interactions and Execution | 26% | Interaction Patterns and Response Handling; Error Handling; Tool Invocation Lifecycle; Protocol Primitives |
| Security and Governance | 24% | Trust Boundaries; Permissions and Consent; Risk and Safety Controls; Auditability and Observability |
| Use Cases and Ecosystem | 20% | Roles, Responsibilities and Adoption; Operational Use Cases; Ecosystem and Portability |

Los pesos suman 100 por ciento. Interactions and Execution y Security and
Governance juntos representan la mitad del blueprint; trátalos como los dos
dominios que más merecen horas de estudio extra y preguntas de práctica extra.

## Convertir el peso en horas

Para un presupuesto de horas de estudio `H`, un dominio con peso `W` por ciento
recibe `H * W / 100` horas. Ejemplo, para un presupuesto de 40 horas:

- MCP Fundamentals (16%): 6.4 horas
- Architecture and Components (14%): 5.6 horas
- Interactions and Execution (26%): 10.4 horas
- Security and Governance (24%): 9.6 horas
- Use Cases and Ecosystem (20%): 8.0 horas

Recalcula esto con tu propio presupuesto de horas usando `allocate_study_hours`
en `code/main.py`.

## Convertir las puntuaciones de práctica en una estimación de preparación

Pondera la precisión de práctica de cada dominio por su proporción en el
blueprint y suma, en vez de promediar los cinco dominios por igual. Un dominio
sin preguntas intentadas todavía cuenta como cero en la estimación, y eso es
deliberado: hace visible un vacío de cobertura en vez de esconderlo. Un nombre de
dominio no reconocido se rechaza en vez de ignorarse en silencio. Recalcula esto
con tus propios recuentos de práctica usando `estimate_readiness` en
`code/main.py`.

## Hechos fijos del examen

- Formato: en línea, con supervisión, de opción múltiple.
- Especificación alineada: Model Context Protocol 2026-07-28.
- Tarifa: 250 USD solo por el examen.
- Validez: 2 años.
- Reintentos: un reintento incluido.
- Duración: la página de certificación indica 90 minutos; el comunicado de
  lanzamiento de la Linux Foundation indica 120 minutos. Este currículo sigue la
  página de certificación y señala el conflicto; vuelve a verificar antes de
  apoyarte en cualquiera de las dos cifras.
- Número de preguntas: no lo publica ninguna de las dos fuentes oficiales.
- Nota de aprobado: no la publica ninguna de las dos fuentes oficiales.

## Leer una pregunta: atrapar el distractor de era legacy

- Un paso de configuración, un handshake o una negociación de versión antes de
  la primera petición real: en 2026-07-28 no existe; cada petición lleva su
  propia versión y capacidades en `_meta`.
- Una sesión o una conexión persistente que recuerda estado entre llamadas: no
  hay sesiones; el estado entre peticiones viaja como un handle explícito,
  emitido por el servidor y devuelto como argumento ordinario.
- `-32601` usado para una herramienta desconocida: el código correcto es
  `-32602`; `-32601` significa que el propio método es desconocido.
- Un error de protocolo informado para un argumento que incumple el esquema: eso
  es un error de ejecución de herramienta, un resultado normal con
  `isError: true`, nunca un error JSON-RPC.
- La tabla completa de trampas vive en
  `certifications/mcpa/research/mcp-2026-07-28-brief.md`, sección 16.

## La ruta de 34 lecciones

| Lección | Dominio(s) |
|--------|-----------|
| 00 mcp-exam-strategy | MCP Fundamentals |
| 01 reading-the-specification | MCP Fundamentals |
| 02 the-integration-problem | MCP Fundamentals |
| 03 json-rpc-and-meta | MCP Fundamentals, Architecture and Components |
| 04 the-stateless-core | MCP Fundamentals |
| 05 protocol-eras-and-compatibility | MCP Fundamentals |
| 06 hosts-clients-and-servers | Architecture and Components |
| 07 discovery-and-capability-negotiation | Architecture and Components |
| 08 tool-schemas-and-structured-content | Architecture and Components |
| 09 reading-server-manifests | Architecture and Components |
| 10 model-interaction-flow | Architecture and Components |
| 11 the-tools-primitive | Interactions and Execution |
| 12 the-resources-primitive | Interactions and Execution |
| 13 prompts-and-completion | Interactions and Execution |
| 14 multi-round-trip-requests-and-elicitation | Interactions and Execution |
| 15 deprecated-client-features | Interactions and Execution |
| 16 notifications-and-subscriptions | Interactions and Execution |
| 17 tool-invocation-lifecycle | Interactions and Execution |
| 18 error-handling | Interactions and Execution |
| 19 transports-and-http-headers | Interactions and Execution, Architecture and Components |
| 20 caching-and-pagination | Interactions and Execution |
| 21 long-running-work-and-tasks | Interactions and Execution |
| 22 trust-boundaries | Security and Governance |
| 23 oauth-authorization | Security and Governance |
| 24 client-registration-and-identity | Security and Governance |
| 25 consent-and-least-privilege | Security and Governance |
| 26 risk-and-safety-controls | Security and Governance |
| 27 auditability-and-observability | Security and Governance |
| 28 roles-and-adoption | Use Cases and Ecosystem |
| 29 operational-use-cases | Use Cases and Ecosystem |
| 30 the-extensions-framework | Use Cases and Ecosystem |
| 31 mcp-apps | Use Cases and Ecosystem |
| 32 registry-gateways-and-sdk-tiers | Use Cases and Ecosystem |
| 33 mcpa-capstone-readiness | All five domains |

Recalcula las secciones de horas y preparación con tus propios números usando
`allocate_study_hours` y `estimate_readiness` en `code/main.py`; consulta la ruta
por programa con `route_for_domain` en el mismo archivo.

Fuente de cada hecho anterior, con fecha de consulta:
`certifications/mcpa/research/source-verification-ledger.md` en este repositorio.
