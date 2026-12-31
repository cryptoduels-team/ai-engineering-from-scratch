# Currículo de certificación de Claude

> Aprende el criterio que hay detrás de las respuestas construyendo los sistemas que describen los exámenes.

**Estado:** vista previa local
**Versión de la guía:** 1.0
**Fecha de vigencia de la guía:** julio de 2026
**Última verificación:** 2026-08-09

Este currículo gratuito cubre:

| Examen | Credencial | Ítems | Tiempo | Precio | Ruta principal |
|------|------------|------:|-----:|----:|-----------:|
| CCAO-F | Claude Certified Associate - Foundations | 60 | 120 min | $99 | 9 lecciones |
| CCDV-F | Claude Certified Developer - Foundations | 53 | 120 min | $125 | 15 lecciones |
| CCAR-F | Claude Certified Architect - Foundations | 60 | 120 min | $125 | 21 lecciones |
| CCAR-P | Claude Certified Architect - Professional | 63 | 120 min | $175 | 25 lecciones |

Las cuatro guías usan una puntuación aprobatoria escalada de 720 en una escala de
100 a 1.000 y declaran una vigencia de credencial de 12 meses. Confirma los datos
en la guía oficial antes de inscribirte, porque los detalles del programa pueden
cambiar.

Según se verificó el 9 de agosto de 2026, la inscripción oficial al examen está
limitada a personas de organizaciones de Claude Partner Network y exige un correo
de una empresa asociada reconocida. Este currículo sigue abierto para todos,
incluidos los aprendices que quieren las habilidades sin presentar un examen.
Consulta las
[preguntas frecuentes de certificación](https://anthropic-partners.skilljar.com/page/faq-certifications)
vigentes antes de pagar o agendar, porque la elegibilidad puede cambiar.

## Aprende desde GitHub con un tutor de IA

Este currículo está nativo de IA. Claude Code, Codex, ChatGPT, Cursor u otro
agente puede enseñar la ruta paso a paso, ejecutar el laboratorio incluido en el
repositorio, revisar el artefacto que construyas, administrar el cuestionario de
la lección y retomar desde el progreso guardado.

Empieza con la [guía del aprendiz en GitHub](GETTING_STARTED.md) o instala la
[skill portable del tutor de certificación](../../skills/claude-certification/SKILL.md):

```bash
npx skills add rohitg00/ai-engineering-from-scratch
```

Después pide a tu agente que ejecute:

```text
/claude-certification
```

Una sesión local de Claude Code descubre la misma skill en `.claude/skills/`
después de clonar el repositorio. Los entornos sin soporte de comandos con barra
pueden leer `GETTING_STARTED.md` y la skill del tutor directamente. El progreso
del aprendiz vive en `CLAUDE-CERTIFICATION.md`; el trabajo del aprendiz vive en
`learning-artifacts/claude/`. Los archivos `outputs/` incluidos en el repositorio
siguen siendo artefactos de referencia y nunca se sobrescriben.

## Qué construyes

Las rutas comparten los fundamentos y después se separan según el rol:

```mermaid
flowchart LR
    S["Fundamentos compartidos\nmodelos, prompts, contexto, validación"] --> A["Associate\nflujo de trabajo de conocimiento verificado"]
    S --> D["Developer\naplicación segura con uso de herramientas"]
    D --> F["Architect Foundations\npaquete de arquitectura de escenario"]
    F --> P["Architect Professional\npropuesta de sistema en producción"]
```

- Associate: un flujo de trabajo de conocimiento gobernado, con evidencia y escalamiento.
- Developer: una aplicación de Claude con protocolos primero, herramientas, pruebas, seguridad y evaluación.
- Architect Foundations: un registro de decisión de arquitectura, un modelo de amenaza, un evaluador, un plan de contexto y un manual de recuperación ante fallos.
- Architect Professional: un paquete de arquitectura completo del descubrimiento a las operaciones, con RAG, integración, evaluación, gobernanza, acuerdos de nivel de servicio y propiedad.

Cada ruta incluye un diagnóstico breve y un examen de práctica completo original
con el mismo número de ítems que su guía pública. La mezcla de preguntas sigue
los pesos del itinerario dentro de un redondeo práctico. No imita ni reproduce
preguntas reales.

## Índice de lecciones en GitHub

El tutor lee el archivo de cada ruta seleccionada para obtener el orden del
itinerario. Este índice completo permite además navegar directamente por cada
lección compartida desde GitHub.

| # | Lección |
|---:|--------|
| 00 | [Estudia las decisiones, no el vocabulario](lessons/00-certification-strategy/) |
| 01 | [Elige el producto más sencillo que permita realizar la tarea](lessons/01-claude-product-and-model-landscape/) |
| 02 | [Reserva los modelos más capaces para las tareas donde un error cuesta más](lessons/02-model-selection-and-token-economics/) |
| 03 | [Convierte una petición en un contrato comprobable](lessons/03-prompting-and-task-decomposition/) |
| 04 | [Decide dónde incluir cada dato en el contexto](lessons/04-context-knowledge-memory-and-caching/) |
| 05 | [Valida la afirmación, no la confianza](lessons/05-output-evaluation-and-validation/) |
| 06 | [Distingue lo que el modelo puede hacer de lo que tiene permiso para hacer](lessons/06-governance-safety-and-responsible-use/) |
| 07 | [Diseña el traspaso de responsabilidades antes de automatizar](lessons/07-workflow-design-and-human-handoffs/) |
| 08 | [La API Messages funciona como una máquina de estados](lessons/08-messages-api-and-application-lifecycle/) |
| 09 | [Por qué debes validar las salidas estructuradas](lessons/09-structured-output-and-defensive-parsing/) |
| 10 | [Cómo controlar la delegación en un bucle de herramientas](lessons/10-tool-use-and-agentic-loops/) |
| 11 | [Cómo separar las capacidades del entorno anfitrión con MCP](lessons/11-mcp-server-design-and-integration/) |
| 12 | [El Agent SDK proporciona un entorno de ejecución, no permisos](lessons/12-claude-agent-sdk-and-hooks/) |
| 13 | [La seguridad vive fuera del prompt](lessons/13-application-security-and-secrets/) |
| 14 | [Cómo evaluar el comportamiento de un agente con pruebas verificables](lessons/14-evals-testing-debugging-and-observability/) |
| 15 | [Claude Code escala mediante restricciones compartidas](lessons/15-claude-code-for-development-teams/) |
| 16 | [Orquestación y delegación multiagente](lessons/16-multi-agent-orchestration-and-delegation/) |
| 17 | [Sesiones, subagentes y contexto del Agent SDK](lessons/17-agent-sdk-sessions-subagents-and-context/) |
| 18 | [Contratos de herramientas, errores y descubrimiento progresivo](lessons/18-tool-contracts-errors-and-progressive-discovery/) |
| 19 | [Memoria, reglas, habilidades e integración continua en Claude Code](lessons/19-claude-code-memory-rules-skills-and-ci/) |
| 20 | [Extracción fiable, procesamiento por lotes y revisión independiente](lessons/20-reliable-extraction-batch-and-reviewers/) |
| 21 | [Cómo observar el uso de contextos largos](lessons/21-long-context-reliability-provenance-and-escalation/) |
| 22 | [Análisis de necesidades del negocio, requisitos y acuerdos de nivel de servicio](lessons/22-business-discovery-requirements-and-slas/) |
| 23 | [Arquitectura de extremo a extremo: cómo equilibrar costos y beneficios](lessons/23-end-to-end-architecture-and-value-tradeoffs/) |
| 24 | [RAG, recuperación y flujos de datos](lessons/24-rag-retrieval-and-data-pipelines/) |
| 25 | [Protocolos de integración, identidad y mínimo privilegio](lessons/25-integration-protocols-identity-and-least-privilege/) |
| 26 | [Observabilidad, latencia y costo en producción](lessons/26-production-observability-latency-and-cost/) |
| 27 | [Gobernanza empresarial, cumplimiento y revisión humana](lessons/27-enterprise-governance-compliance-and-hitl/) |
| 28 | [Comunicación con las partes interesadas, registros de decisiones (ADR) y responsabilidades](lessons/28-stakeholder-communication-adrs-and-lifecycle/) |
| 29 | [Entrega el trabajo de una semana, no un prompt perfecto](lessons/29-associate-workflow-capstone/) |
| 30 | [Entrega una aplicación basada en Claude y defiende tus decisiones](lessons/30-developer-application-capstone/) |
| 31 | [Defiende una arquitectura en seis contextos](lessons/31-architect-foundations-scenario-capstone/) |
| 32 | [Proyecto final de arquitectura para Architect Professional](lessons/32-architect-professional-system-capstone/) |

## Vista previa local

Desde la raíz del repositorio:

```bash
node site/build.js
python3 scripts/audit_certifications.py
python3 -m http.server 4173 --bind 127.0.0.1
```

Después abre:

```text
http://127.0.0.1:4173/site/certifications.html
```

El servidor debe iniciarse en la raíz del repositorio para que el visor de
lecciones siga pudiendo leer los archivos locales aún no publicados.

El currículo de certificación se publica a través de GitHub y del sitio web. Está
intencionalmente fuera del proceso de generación de libros EPUB/PDF porque el estado
del tutor, los laboratorios ejecutables, las evaluaciones y los mecanismos
interactivos son parte del curso.

<!-- Cadenas en español fijadas por scripts/audit_certifications.py (C008 por
     «N lecciones» y C080 por «fuera del proceso de generación de libros EPUB/PDF»). -->

## Rastro de investigación

- [Revisión de mecánicas exactas de CCAR-F](references/ccar-f-exact-mechanics.md)
- [Mapa de paridad con Anthropic Academy oficial](research/official-academy-parity.md)
- [Mapa del itinerario oficial](research/official-blueprint-map.md)
- [Registro de verificación de fuentes](research/source-verification-ledger.md)
- [Revisión de fuentes de YouTube](research/youtube-source-review.md)
- [Señal reciente de la comunidad](research/recent-community-signal.md)

## Independencia e integridad del examen

Este es un currículo comunitario independiente. No está afiliado a Anthropic ni
respaldado, patrocinado ni autorizado por Anthropic. Los nombres de Claude y de
las certificaciones identifican al programa que se estudia.

El currículo usa objetivos públicos y escenarios originales. No usa contenido
confidencial del examen. Si presentas un examen, cumple sus reglas de
confidencialidad y conducta de candidatos.
