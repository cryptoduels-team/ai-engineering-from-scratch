# Registro de verificación de fuentes de MCPA

Cada hecho del examen en este currículo se mapea a una fuente oficial con la fecha
en que se consultó. Los hechos del protocolo se mapean a la especificación MCP.
Las lecciones y las preguntas son originales. Si una fuente cambia, actualiza el
hecho y la fecha aquí.

## Fuentes

- **PAGE**: MCPA certification page, https://training.linuxfoundation.org/certification/model-context-protocol-associate-mcpa/ (consultada el 2026-09-24; última modificación de la página el 2026-09-16).
- **PRESS**: MCPA launch announcement, https://www.linuxfoundation.org/press/agentic-ai-foundation-launches-mcpa-certification-to-validate-mcp-expertise (Linux Foundation, 14 de septiembre de 2026).
- **SPEC**: Model Context Protocol specification 2026-07-28, https://modelcontextprotocol.io/specification/2026-07-28.

## Hechos verificados del examen

| Hecho | Valor | Fuente | Notas |
|------|-------|--------|-------|
| Credencial | Model Context Protocol Associate (MCPA) | PAGE, PRESS | Primera certificación oficial de MCP; la primera de la Agentic AI Foundation. |
| Proveedor | Agentic AI Foundation, a través de Linux Foundation Training and Certification | PAGE, PRESS | Neutral respecto de proveedores. |
| Nivel | Principiante / fundamental | PAGE | "Experience Level: Beginner". |
| Formato | En línea, supervisado, de opción múltiple | PAGE, PRESS | |
| Límite de tiempo | 90 minutos | PAGE | La página PAGE dice "Duration of Exam 90 minutes". El anuncio PRESS dice 120 minutos. Este currículo usa el valor de 90 de la página de certificación y señala la discrepancia. Vuelve a verificar antes de confiar en uno u otro. |
| Precio | 250 USD, solo examen | PAGE | El paquete con la suscripción anual THRIVE-ONE cuesta 495 USD. |
| Vigencia | 2 años | PAGE | |
| Elegibilidad del examen | 12 meses | PAGE | |
| Reintentos | Incluye un reintento | PAGE | |
| Especificación alineada | MCP 2026-07-28 | PAGE, PRESS, SPEC | El examen está alineado a la versión más reciente de MCP. |
| Número de ítems | No publicado | PAGE | La página oficial no indica un conteo de ítems. El examen de práctica completo de este currículo usa 60 preguntas como tamaño de práctica, no como cifra oficial. |
| Puntuación aprobatoria | No publicada | PAGE | No se publica ninguna puntuación escalada ni puntuación de corte. |
| Requisitos previos | Ninguno obligatorio; se enumeran experiencias recomendadas | PAGE | JSON-RPC, API de LLM, patrones de agentes, nociones básicas de seguridad y lectura de manifiestos MCP. |

## Dominios y pesos verificados

Fuente: PAGE (Domains and Competencies), corroborada por PRESS.

| Dominio | Peso | Subcompetencias (según se publican) |
|--------|--------|---------------------------------|
| Fundamentos de MCP | 16% | MCP Purpose and Scope; Core MCP Concepts; Interoperability and Value |
| Arquitectura y componentes | 14% | Schemas and Structured Data; MCP Hosts, Clients and Servers; Model Interaction Flow |
| Interacciones y ejecución | 26% | Interaction Patterns and Response Handling; Error Handling; Tool Invocation Lifecycle; Protocol Primitives |
| Seguridad y gobernanza | 24% | Trust Boundaries; Permissions and Consent; Risk and Safety Controls; Auditability and Observability |
| Casos de uso y ecosistema | 20% | Roles, Responsibilities and Adoption; Operational Use Cases; Ecosystem and Portability |

Los pesos suman 100 por ciento. Los objetivos de dominio en `tracks/mcpa-f.json`
son objetivos de aprendizaje originales derivados de estos nombres publicados de
subcompetencias y de la especificación MCP 2026-07-28; no son objetivos de examen
copiados.
