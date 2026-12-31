# Mapa de paridad con Anthropic Academy oficial

> Paridad significa que cada objetivo de aprendizaje relevante para la certificación tiene una explicación local, un ejercicio de decisión, un artefacto y una ruta de verificación. No significa copiar el catálogo de Academy.

**Verificado:** 2026-08-09

## Panorama de la preparación oficial

Las páginas de preparación vigentes para socios describen:

- Associate Foundations: ocho módulos, 389 minutos indicados.
- Developer Foundations: cinco módulos, 774 minutos indicados.
- Architect Foundations: un paquete de siete cursos existentes de Academy.
- Architect Professional: cinco módulos, 733 minutos indicados.

Estos totales son una foto del catálogo con fecha, no la duración del examen ni un
tiempo de estudio obligatorio. Academy puede añadir, retirar o reorganizar cursos
sin cambiar una guía pública de examen.

Fuentes: [ruta de preparación Associate](https://anthropic-partners.skilljar.com/path/claude-certified-associate-foundations),
[ruta de preparación Developer](https://anthropic-partners.skilljar.com/path/claude-certified-developer-foundations),
[paquete de preparación Architect Foundations](https://anthropic-partners.skilljar.com/page/claude-certified-architect-foundations-prep-courses) y
[ruta de preparación Architect Professional](https://anthropic-partners.skilljar.com/path/claude-certified-architect-professional).

## Mapa de superficies de aprendizaje

| Superficie oficial de Academy | Objetivo relevante para la certificación | Cobertura local |
|---|---|---|
| [AI Fluency: Framework and Foundations](https://anthropic.skilljar.com/ai-fluency-framework-foundations) | Delegation, Description, Discernment y Diligence | Las lecciones 00, 05, 06 y 07 convierten las 4D en un plan de estudio, un diagnóstico de capacidades, un mapa de controles y un traspaso humano |
| [AI Capabilities and Limitations](https://anthropic.skilljar.com/ai-capabilities-and-limitations) | Diagnosticar la predicción del siguiente token, el conocimiento, la memoria de trabajo y la direccionalidad | Las lecciones 04 y 05 aportan decisiones de contexto y un diagnóstico de fallos de cuatro propiedades validado |
| [Claude 101](https://anthropic.skilljar.com/claude-101) | Superficies de producto de Claude, Projects, conocimiento, conectores, investigación y flujos cotidianos seguros | Lecciones 01, 04 y 07 más el proyecto final de Associate |
| [Product Foundations](https://anthropic-partners.skilljar.com/product-foundations) | Elegir Claude directo, Amazon Bedrock, Google Vertex AI o Microsoft Foundry según los requisitos de negocio y de control | El ADR de despliegue de la lección 01; las lecciones 22, 23 y 25 amplían las decisiones de adquisición, arquitectura, identidad y límites de datos |
| [Claude Platform 101](https://anthropic.skilljar.com/claude-platform-101) | Bucle Messages sin procesar, SDK Tool Runner, herramientas propias, agentes gestionados, flujos de eventos, espacios de trabajo y controles de gasto | Las lecciones 08, 10, 12, 13 y 26 aportan ejercicios sin conexión de máquina de estados, superficie de ejecución, seguridad y operación |
| [Building with the Claude API](https://anthropic.skilljar.com/claude-with-the-anthropic-api) | Ciclo de vida de la API, streaming, herramientas, salidas estructuradas, caché, lotes, RAG, evaluaciones, Computer Use y agentes | Lecciones 08 a 14, 20, 24 y 26; las lecciones de fase existentes aportan profundidad de RAG y evaluación desde cero |
| [Introduction to MCP](https://anthropic.skilljar.com/introduction-to-model-context-protocol) | Clientes, servidores, herramientas, recursos, prompts, transporte, MIME y limpieza | Laboratorio de contrato de la lección 11 más las construcciones de servidor MCP y de cliente de la fase 13 |
| [MCP Advanced Topics](https://anthropic.skilljar.com/model-context-protocol-advanced-topics) | Sampling, roots, notificaciones, JSON-RPC, Streamable HTTP, sesiones y escalado | Laboratorio de decisión y despliegue de la lección 11 más las construcciones de sampling y roots/elicitation de la fase 13 |
| [Claude Code 101](https://anthropic.skilljar.com/claude-code-101) | Permisos, Plan Mode, recuperación de contexto, CLAUDE.md, subagentes, Skills, MCP y hooks | Lecciones 15 y 19 más la lección existente de modos de permiso de Claude Code |
| [Claude Code in Action](https://anthropic.skilljar.com/claude-code-in-action) | Compactación, retroceso, objetivos y bucles, worktrees, automatización sin interfaz, revisión, rutinas y distribución | Paquetes operativos y validadores de CI de las lecciones 15 y 19 |
| [Introduction to Agent Skills](https://anthropic.skilljar.com/introduction-to-agent-skills) | Escribir SKILL.md, activar mediante descripciones, restringir herramientas, empaquetar scripts, distribuir y depurar | La lección 19 incluye y valida una Skill real de varios archivos; el tutor del repositorio demuestra la distribución portable |
| [Introduction to Subagents](https://anthropic.skilljar.com/introduction-to-subagents) | Contexto aislado, herramientas restringidas, informes estructurados, obstáculos, límites de tiempo y límites de delegación | Lecciones 16, 17 y 19 |
| [Introduction to Claude Cowork](https://anthropic.skilljar.com/introduction-to-claude-cowork) | Bucle de tareas guiado, contexto permanente, Skills/plugins, flujos de archivos y dirección responsable | Solo cobertura breve del panorama de producto y de la selección de flujos; no se eleva a objetivo de examen público |
| Claude en Amazon Bedrock y Google Vertex AI | Despliegue y operaciones específicos del proveedor | La lección 01 enseña la decisión de arquitectura; los recorridos por las consolas de los proveedores siguen siendo material complementario oficial opcional |

## Qué añade la paridad local

Cada lección mapeada debe hacer más que mencionar el objetivo oficial:

1. Explicar el mecanismo y su límite de fallo.
2. Permitir que el aprendiz manipule un escenario o una decisión.
3. Producir un artefacto propiedad del aprendiz.
4. Ejecutar un validador o simulador determinista.
5. Comprobar la transferencia mediante preguntas originales y un proyecto final por rol.

En una lección conceptual, la superficie ejecutable califica la política, el modelo
de amenaza, el ADR, el flujo de aprobación o el paquete de evidencia. Nunca añade
código falso de proveedor para que la lección parezca técnica.

## Ausencia deliberada de paridad

- El currículo no copia la narración, las diapositivas, los ejercicios ni la redacción de cuestionarios de Academy.
- No conserva un total fijo de cursos de Academy.
- No convierte la habilitación comercial para socios en un requisito técnico del examen.
- No exige Pydantic en este repositorio que prioriza la biblioteca estándar; la lección 09 enseña cómo su rol de validación se corresponde con el contrato subyacente.
- No duplica tutoriales de consolas de proveedores cuando el itinerario público exige una decisión de arquitectura y no la navegación por una consola.
- No pasa las lecciones de certificación por el proceso de generación de libros, porque el estado del tutor, los laboratorios, las figuras y las evaluaciones son superficies de aprendizaje necesarias.
