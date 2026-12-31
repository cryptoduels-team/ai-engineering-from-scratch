# Mapa del itinerario oficial de certificación de Claude

> Notas de referencia para quienes mantienen el currículo. Vuelve a verificar antes de cada publicación.

**Verificado:** 2026-08-09
**Versión de la guía del examen:** 1.0
**Vigencia:** julio de 2026

## Guías oficiales

- [Guía del examen CCAO-F](https://everpath-course-content.s3-accelerate.amazonaws.com/instructor%2F6nizmqk8tpzpfjvt6qmmav7rh%2Fpublic%2F1783542847%2FClaude+Certified+Associate+%E2%80%93+Foundations+Exam+Guide.pdf)
- [Guía del examen CCDV-F](https://everpath-course-content.s3-accelerate.amazonaws.com/instructor%2F6nizmqk8tpzpfjvt6qmmav7rh%2Fpublic%2F1783542875%2FClaude+Certified+Developer+%E2%80%93+Foundations+Exam+Guide.pdf)
- [Guía del examen CCAR-F](https://everpath-course-content.s3-accelerate.amazonaws.com/instructor%2F6nizmqk8tpzpfjvt6qmmav7rh%2Fpublic%2F1783542750%2FClaude+Certified+Architect+%E2%80%93+Foundations+Exam+Guide.pdf)
- [Guía del examen CCAR-P](https://everpath-course-content.s3-accelerate.amazonaws.com/instructor%2F6nizmqk8tpzpfjvt6qmmav7rh%2Fpublic%2F1783542810%2FClaude+Certified+Architect+%E2%80%93+Professional+Exam+Guide.pdf)

## Estrategia de cobertura

El repositorio ya tiene fundamentos sólidos en prompting, salida estructurada,
ingeniería de contexto, evaluación, agentes, diseño de herramientas, MCP,
seguridad, RAG, observabilidad y operaciones de producción. La sección de
certificación hace tres cosas que el currículo de fases no debe hacer:

1. Enmarca cada tema como una decisión de itinerario bajo restricciones al estilo del examen.
2. Cubre las lagunas específicas de producto, API, configuración y ciclo de vida de Claude.
3. Ensambla proyectos finales por rol y evaluaciones ponderadas.

Las lagunas más importantes que se encontraron en el curso existente fueron:

- Chat de Claude, investigación, Projects, Artifacts y mantenimiento del conocimiento del proyecto.
- Una máquina de estados coherente de Messages API, con bloques de contenido, razones de detención, continuaciones de herramientas, streaming, pensamiento, caché y compromisos de lotes.
- Precedencia de configuración de Claude Code, Rules, Skills, Commands, Agents, memoria, ejecución sin interfaz y flujos de CI.
- Descubrimiento de negocio, comunicación con partes interesadas, defensa de la arquitectura, traspaso de implementación y propiedad operativa.

Una segunda pasada contra el catálogo vigente de Anthropic Academy añadió
profundidad de superficies de producto sin cambiar el itinerario público:

- Decisiones de despliegue entre Claude directo, Amazon Bedrock, Google Vertex AI y Microsoft Foundry.
- Patrones de acceso por SDK, REST, streaming, asíncrono, multimodal, Files API, Tool Runner y agentes gestionados.
- Sampling, roots, notificaciones, Inspector, Streamable HTTP y decisiones de despliegue con estado frente a sin estado en MCP avanzado.
- Controles operativos vigentes de Claude Code, autoría real de Skills, contratos de subagentes y distribución en equipos.
- Un diagnóstico de cuatro propiedades para la predicción del siguiente token, el conocimiento, la memoria de trabajo y la direccionalidad.

## Profundizaciones existentes

Úsalas en lugar de duplicar su enseñanza desde cero:

| Capacidad | Rutas de lecciones existentes |
|------------|-----------------------|
| Prompting y razonamiento con pocos ejemplos | `phases/11-llm-engineering/01-prompt-engineering`, `phases/11-llm-engineering/02-few-shot-cot` |
| Salidas estructuradas | `phases/11-llm-engineering/03-structured-outputs`, `phases/13-tools-and-protocols/04-structured-output` |
| Contexto y caché | `phases/11-llm-engineering/05-context-engineering`, `phases/11-llm-engineering/11-caching-cost`, `phases/11-llm-engineering/15-prompt-caching` |
| Evaluación | `phases/11-llm-engineering/10-evaluation`, `phases/14-agent-engineering/30-eval-driven-agent-development` |
| Bucles de agente y orquestación | `phases/14-agent-engineering/01-the-agent-loop`, `phases/14-agent-engineering/12-anthropic-workflow-patterns`, `phases/14-agent-engineering/28-orchestration-patterns` |
| Claude Agent SDK | `phases/14-agent-engineering/17-claude-agent-sdk` |
| Diseño de herramientas y MCP | `phases/13-tools-and-protocols/01-the-tool-interface`, `phases/13-tools-and-protocols/05-tool-schema-design`, `phases/13-tools-and-protocols/06-mcp-fundamentals`, `phases/13-tools-and-protocols/07-building-an-mcp-server`, `phases/13-tools-and-protocols/11-mcp-sampling`, `phases/13-tools-and-protocols/12-mcp-roots-and-elicitation` |
| Seguridad y aprobaciones | `phases/14-agent-engineering/27-prompt-injection-defense`, `phases/15-autonomous-systems/10-claude-code-permission-modes`, `phases/17-infrastructure-and-production/25-security-secrets-audit` |
| RAG y recuperación | `phases/11-llm-engineering/06-rag`, `phases/11-llm-engineering/07-advanced-rag`, `phases/19-capstone-projects/65-hybrid-retrieval-bm25-dense` |
| Observabilidad y operaciones | `phases/17-infrastructure-and-production/13-llm-observability`, `phases/17-infrastructure-and-production/23-sre-for-ai`, `phases/17-infrastructure-and-production/27-finops-llms` |

## Énfasis por ruta

### CCAO-F

El dominio de mayor peso es evaluación y validación de salidas, con 21 por
ciento. Por eso la ruta dedica más tiempo a la verificación factual, las
comprobaciones de sesgo, el encaje con la audiencia, los formatos adecuados y la
revisión humana que a la sintaxis de prompts.

### CCDV-F

Aplicaciones e integración representa 33,1 por ciento. La ruta prioriza el
protocolo: estado de Messages API, límites de la aplicación, comportamiento de
SDK y REST, higiene de sesiones, configuración, herramientas y aislamiento de
fallos en producción.

### CCAR-F

El examen se organiza en torno a escenarios realistas. La ruta enseña un método
de decisión repetible en los seis contextos públicos de escenario, con el mayor
tiempo dedicado a Arquitectura y orquestación de agentes, con 27 por ciento.

### CCAR-P

Integración es el dominio individual más grande, con 19 por ciento, pero
Professional es un examen de ciclo de vida completo. El curso conecta
descubrimiento, arquitectura, prompting, RAG, evaluación, seguridad, comunicación
con partes interesadas, habilitación de Claude Code y propiedad operativa en
lugar de tratarlos como hechos aislados.
