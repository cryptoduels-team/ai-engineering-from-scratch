# Currículo de certificación de MCPA

> Aprende el criterio que mide el examen construyendo el protocolo que el examen describe.

**Estado:** vista previa local
**Versión de la guía:** 1.0
**Fecha de vigencia de la guía:** septiembre de 2026
**Última verificación:** 2026-09-24

Este currículo gratuito te prepara para el examen Model Context Protocol Associate
(MCPA) de la Agentic AI Foundation, impartido a través de Linux Foundation
Training and Certification:

| Examen | Credencial | Nivel | Tiempo | Precio | Ruta principal |
|------|------------|-------|------|-----|-----------:|
| MCPA | Model Context Protocol Associate | Principiante | 90 min | $250 | 34 lecciones |

El examen se supervisa en línea, es de opción múltiple, está alineado a la
especificación de Model Context Protocol con fecha 2026-07-28, es válido por dos
años, incluye un reintento y tiene una ventana de elegibilidad de doce meses. El
número oficial de ítems y la puntuación aprobatoria no están publicados, así que
los tres exámenes de práctica de 60 preguntas de este currículo son conjuntos de
práctica originales, no la longitud oficial, y los porcentajes de práctica no
pueden predecir un resultado oficial. La página de MCPA indica 90 minutos; el
anuncio de lanzamiento indica 120 minutos. Confirma el precio, el formato, la
duración y la elegibilidad vigentes en la página oficial antes de agendar, porque
los detalles del programa pueden cambiar. Cada hecho del examen y su fecha de
consulta está registrado en
[research/source-verification-ledger.md](research/source-verification-ledger.md).

## Aprende desde GitHub con un tutor de IA

Este currículo está nativo de IA. Claude Code, Codex, ChatGPT, Cursor u otro
agente puede enseñar la ruta, ejecutar el laboratorio incluido en el repositorio,
revisar el artefacto que construyas, administrar el cuestionario de la lección y
retomar desde el progreso guardado.

Empieza con la [guía del aprendiz en GitHub](GETTING_STARTED.md) o instala la
skill portable del tutor de certificación en
[../../skills/mcpa-certification/SKILL.md](../../skills/mcpa-certification/SKILL.md):

```bash
npx skills add rohitg00/ai-engineering-from-scratch
```

Después pide a tu agente que ejecute:

```text
/mcpa-certification
```

Una sesión local de Claude Code descubre la misma skill en `.claude/skills/`
después de clonar el repositorio. Los entornos sin soporte de comandos con barra
pueden leer `GETTING_STARTED.md` y la skill del tutor directamente. El progreso
del aprendiz vive en `MCPA-CERTIFICATION.md`; el trabajo del aprendiz vive en
`learning-artifacts/mcpa/`. Los archivos `outputs/` incluidos en el repositorio
siguen siendo artefactos de referencia y nunca se sobrescriben. Este currículo vive
fuera del proceso de generación de libros EPUB/PDF y no se convierte en libros.

## Qué construyes

Una ruta, construida desde los primeros principios, que ensambla un intercambio
MCP funcional:

```mermaid
flowchart LR
    F["Fundamentos\nespecificación, JSON-RPC, núcleo sin estado"] --> A["Arquitectura\ntopología, descubrimiento, esquemas"]
    A --> I["Interacciones\nprimitivas, multi round-trip, errores, tareas"]
    I --> S["Seguridad\nzonas de confianza, OAuth, consentimiento, auditoría"]
    S --> U["Casos de uso\nroles, extensiones, apps, registro"]
    U --> C["Proyecto final\nun intercambio del 2026-07-28, de punta a punta"]
```

Cada lección incluye una simulación ejecutable de MCP con biblioteca estándar, una
suite de pruebas, un cuestionario de lección y un artefacto reutilizable. Todas
las lecciones enseñan la revisión sin estado de 2026-07-28 como vigente, y
`scripts/check_mcpa_wire.py` revisa la transcripción de cada laboratorio para
comprobar esa forma de conexión. Los hechos del protocolo, sus fuentes primarias y
los conflictos de fuentes resueltos durante la redacción están en
[research/mcp-2026-07-28-brief.md](research/mcp-2026-07-28-brief.md). La ruta
incluye un diagnóstico de 30 preguntas y tres exámenes de práctica completos
originales, cada uno con un énfasis distinto, cuya mezcla de preguntas sigue los
pesos publicados del itinerario dentro de un redondeo práctico. No imitan ni
reproducen preguntas reales del examen.

El itinerario de MCPA tiene cinco dominios:

| Dominio | Peso |
|--------|-------:|
| Fundamentos de MCP | 16% |
| Arquitectura y componentes | 14% |
| Interacciones y ejecución | 26% |
| Seguridad y gobernanza | 24% |
| Casos de uso y ecosistema | 20% |

## Índice de lecciones en GitHub

El tutor lee el archivo de la ruta para obtener el orden del itinerario. Este
índice completo permite además navegar directamente por cada lección desde GitHub.

| # | Lección |
|---:|--------|
| 00 | [Cómo distribuir el tiempo de estudio según el temario del MCPA](lessons/00-mcp-exam-strategy/) |
| 01 | [Leer la especificación de MCP](lessons/01-reading-the-specification/) |
| 02 | [El problema de integración que MCP resuelve](lessons/02-the-integration-problem/) |
| 03 | [La estructura de los mensajes JSON-RPC](lessons/03-json-rpc-and-meta/) |
| 04 | [El núcleo sin estado de MCP](lessons/04-the-stateless-core/) |
| 05 | [Distinguir un servidor MCP moderno de uno antiguo](lessons/05-protocol-eras-and-compatibility/) |
| 06 | [Hosts, clientes y servidores: la topología de procesos de MCP](lessons/06-hosts-clients-and-servers/) |
| 07 | [Descubrir un servidor y negociar lo que puede hacer](lessons/07-discovery-and-capability-negotiation/) |
| 08 | [El contrato dentro de una definición de herramienta](lessons/08-tool-schemas-and-structured-content/) |
| 09 | [Cómo revisar el manifiesto de un servidor](lessons/09-reading-server-manifests/) |
| 10 | [El flujo de interacción con el modelo](lessons/10-model-interaction-flow/) |
| 11 | [Herramientas: cómo invocar acciones e interpretar los resultados](lessons/11-the-tools-primitive/) |
| 12 | [Recursos: contenido direccionable para un servidor sin estado](lessons/12-the-resources-primitive/) |
| 13 | [Plantillas de prompts y sugerencias para completar argumentos](lessons/13-prompts-and-completion/) |
| 14 | [Solicitudes de varias rondas y petición de datos al usuario](lessons/14-multi-round-trip-requests-and-elicitation/) |
| 15 | [Roots, Sampling y Logging: funciones obsoletas, no eliminadas](lessons/15-deprecated-client-features/) |
| 16 | [El flujo de suscripciones: notificaciones, progreso y cancelación](lessons/16-notifications-and-subscriptions/) |
| 17 | [El ciclo de vida de la invocación de herramientas](lessons/17-tool-invocation-lifecycle/) |
| 18 | [Dos formas en que puede fallar una solicitud](lessons/18-error-handling/) |
| 19 | [Los transportes y el contrato de encabezados HTTP](lessons/19-transports-and-http-headers/) |
| 20 | [Vigencia de la caché y paginación por cursor](lessons/20-caching-and-pagination/) |
| 21 | [Trabajo de larga duración y la extensión de tareas](lessons/21-long-running-work-and-tasks/) |
| 22 | [Zonas de confianza en un intercambio MCP](lessons/22-trust-boundaries/) |
| 23 | [Autorizar el acceso a un servidor MCP](lessons/23-oauth-authorization/) |
| 24 | [Demostrar la identidad de un cliente a un servidor de autorización](lessons/24-client-registration-and-identity/) |
| 25 | [Consentimiento y mínimo privilegio](lessons/25-consent-and-least-privilege/) |
| 26 | [Controles de riesgo y seguridad para llamadas a herramientas MCP](lessons/26-risk-and-safety-controls/) |
| 27 | [Cómo vincular la auditoría y la observabilidad con un identificador de traza](lessons/27-auditability-and-observability/) |
| 28 | [Cada requisito MUST necesita un responsable](lessons/28-roles-and-adoption/) |
| 29 | [Cómo adaptar MCP a las necesidades de la tarea](lessons/29-operational-use-cases/) |
| 30 | [El marco de extensiones](lessons/30-the-extensions-framework/) |
| 31 | [Interfaces interactivas dentro de la conversación](lessons/31-mcp-apps/) |
| 32 | [Cómo localizar un servidor, dirigirle solicitudes y evaluar su fiabilidad](lessons/32-registry-gateways-and-sdk-tiers/) |
| 33 | [Cómo interpretar un intercambio MCP de principio a fin](lessons/33-mcpa-capstone-readiness/) |

## Sin afiliación

Este es un currículo comunitario independiente. No está afiliado a la Agentic AI
Foundation ni a la Linux Foundation, ni respaldado, patrocinado ni autorizado por
ellas. No contiene preguntas reales del examen. La página oficial del examen y las
políticas vigentes del programa tienen siempre prioridad.
