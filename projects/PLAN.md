# Plan de la sección de proyectos reales

La sección de Proyectos conecta los mecanismos individuales del curso con artefactos útiles. Es un catálogo con etapas propio, con el mismo lenguaje visual, figuras SVG interactivas, flujo de tutor con agentes y verificación explícita que usa el resto del curso.

## Contrato de entrega

Cada proyecto listo tiene de cuatro a ocho etapas ordenadas, una implementación de referencia real, starters deliberadamente incompletos, pruebas deterministas contra el espacio de trabajo del aprendiz, explicaciones originales, una figura de mecanismo por etapa y demostraciones grabadas de ejecución y salida. La validación de preparación comprueba rutas de archivos, identidad de etapa, registro de figuras y medios. El calificador ejecuta de forma independiente los conjuntos de herramientas reales de cada lenguaje; una suite vacía nunca es un aprobado.

Python se encarga del análisis sintáctico, la coordinación con modelos y la evaluación. Rust se encarga de analizadores acotados, bucles de búsqueda, herramientas de políticas e interfaces de terminal. TypeScript se encarga de contratos tipados, artefactos para navegador e interfaces de flujo de trabajo. Go se encarga de workers concurrentes, pasarelas, colas y herramientas orientadas a la red. Los proyectos de varios lenguajes usan contratos explícitos de proceso o JSON.

## Escalera de cinco niveles

1. Inicial: una herramienta útil de entrada y salida y sus contratos básicos.
2. Constructor: un flujo que combina varios mecanismos.
3. Ingeniero: estado, presupuestos, reintentos y resultados medidos.
4. Sistemas: límites de protocolo, concurrencia, políticas de herramientas y control de procesos.
5. Frontera: comparaciones reproducibles, evaluación distribuida, control del navegador y diagnóstico de trazas.

Los proyectos son artefactos de aprendizaje acotados, no afirmaciones de completitud de producción. Las estimaciones reflejan las etapas suministradas; el endurecimiento para producción y las integraciones en vivo son trabajo aparte.

## Catálogo de proyectos listos

| Proyecto | Nivel | Lenguajes | Etapas | Estimación |
|---|---|---|---|---|
| [Dataset Split Auditor](dataset-split-auditor/) | 1 | Python | 4 | ~8h |
| [JSON Schema Output Guard](json-schema-output-guard/) | 1 | TypeScript | 4 | ~8h |
| [Prompt Regression Tester](prompt-regression-tester/) | 1 | Python | 4 | ~8h |
| [Semantic Notes Search](semantic-notes-search/) | 1 | Python | 4 | ~8h |
| [SKILL.md Validator and Loader](skill-validator/) | 1 | Rust | 4 | ~8h |
| [Tiny Coding Agent](tiny-coding-agent/) | 1 | Python | 4 | ~8h |
| [Token Counter and Cost Meter](token-counter-and-cost-meter/) | 1 | Rust | 4 | ~8h |
| [Calendar Focus Planner](calendar-focus-planner/) | 2 | TypeScript | 4 | ~8h |
| [Changelog Writer From Git](changelog-writer-from-git/) | 2 | Go | 4 | ~8h |
| [CSV Question Workbench](csv-sql-question-workbench/) | 2 | Python | 4 | ~8h |
| [Document Extraction Review Desk](document-extraction-desk/) | 2 | Python | 4 | ~8h |
| [Document QA With Citations and LangChain](doc-qa-with-citations/) | 2 | Python | 4 | ~8h |
| [Feedback Theme Board](feedback-theme-board/) | 2 | TypeScript | 4 | ~8h |
| [Inbox Triage Desk](inbox-triage-desk/) | 2 | Python | 4 | ~8h |
| [Incident Postmortem Writer](postmortem-writer/) | 2 | Go | 4 | ~8h |
| [Local Model Evaluation Harness](local-model-eval-harness/) | 2 | Python | 4 | ~8h |
| [Meeting Notes to Actions](meeting-notes-to-actions/) | 2 | Python | 4 | ~8h |
| [PR Review Reporter](pr-review-reporter/) | 2 | Python, TypeScript | 4 | ~8h |
| [Research Report Agent](research-report-agent/) | 2 | Rust, Python, TypeScript | 7 | ~20h |
| [Retrieval Evaluation Lab](retrieval-evaluation-lab/) | 2 | Python | 4 | ~8h |
| [Skill Router](skill-router/) | 2 | TypeScript | 4 | ~8h |
| [Source-Grounded Study Coach](source-grounded-study-coach/) | 2 | TypeScript | 4 | ~8h |
| [Agent Budget Planner](agent-budget-planner/) | 3 | Python | 4 | ~8h |
| [Agent Trace Debugger](agent-trace-debugger/) | 3 | TypeScript | 4 | ~8h |
| [Cross-Agent Skill Installer](skill-installer/) | 3 | TypeScript | 4 | ~8h |
| [Harness Bench](harness-bench/) | 3 | Go | 4 | ~8h |
| [LLM Gateway With Fallbacks](llm-gateway-with-fallbacks/) | 3 | Go | 4 | ~8h |
| [Multi-Agent Code Review Panel](multi-agent-code-review-panel/) | 3 | TypeScript | 4 | ~8h |
| [Persistent Memory Server](memory-server/) | 3 | TypeScript, Rust | 4 | ~8h |
| [RAG Freshness Pipeline](rag-freshness-pipeline/) | 3 | Python | 4 | ~8h |
| [Report Judge](report-judge/) | 3 | Python | 4 | ~8h |
| [Self-Correcting Workflow Hooks](workflow-hooks/) | 3 | TypeScript | 4 | ~8h |
| [Skill Supply-Chain Scanner](skill-scanner/) | 3 | Rust | 4 | ~8h |
| [Support Agent With Google ADK](support-agent-with-google-adk/) | 3 | Python | 4 | ~8h |
| [Typed Workflow Agent with Mastra](typed-workflow-agent-with-mastra/) | 3 | TypeScript | 4 | ~8h |
| [Visual Evidence Library](visual-evidence-library/) | 3 | Python | 4 | ~8h |
| [Voice Note Transcriber Pipeline](voice-note-transcriber-pipeline/) | 3 | Python | 4 | ~8h |
| [Web Change Brief](web-change-brief/) | 3 | Go | 4 | ~8h |
| [Cloud Agent With AWS Strands](cloud-agent-with-aws-strands/) | 4 | Python | 4 | ~8h |
| [Desktop Control Backend](desktop-control/) | 4 | Rust | 4 | ~8h |
| [Durable Agent Jobs](durable-agent-jobs/) | 4 | Go | 4 | ~8h |
| [MCP Tool Discovery Workbench](mcp-at-scale/) | 4 | Python, TypeScript | 5 | ~10h |
| [Sandbox Policy Planner](sandbox-ladder/) | 4 | Rust | 4 | ~8h |
| [Streaming Agent Shell in Rust](rust-agent-shell/) | 4 | Rust | 4 | ~8h |
| [Tool Call Firewall](tool-call-firewall/) | 4 | Rust | 4 | ~8h |
| [Browser Agent](browser-agent/) | 5 | TypeScript, Python | 4 | ~8h |
| [Distributed Eval Farm Coordinator](distributed-eval-farm/) | 5 | Go | 4 | ~8h |
| [Self-Improving Skill Loop](self-improving-skill-loop/) | 5 | Python | 4 | ~8h |

## Ampliación planificada

El catálogo tiene ahora 100 entradas: 48 proyectos listos y 52 proyectos planificados en los mismos cinco niveles. [ROADMAP.md](ROADMAP.md) contiene el resultado útil de cada proyecto planificado, la ruta de prerrequisitos, el concepto original de la primera demostración y cuatro hitos propuestos. `roadmap.json` suministra las tarjetas planificadas del sitio web. Los planes pasan a estar listos solo después de satisfacer el contrato de implementación, lección, pruebas, figuras y grabaciones.

## Piloto de Research Report Agent

El piloto tiene siete etapas y tres lenguajes. Rust implementa la búsqueda BM25 detrás de JSON delimitado por saltos de línea. Python extrae tramos exactos de texto Unicode, planifica facetas, redacta afirmaciones citadas, verifica evidencia, aplica presupuestos y calcula métricas de evaluación. TypeScript valida el contrato del informe y renderiza un informe HTML interactivo con citas al pasar el cursor o al enfocar y una traza de ejecución expandible.

Su calificador central incluye pruebas nativas de Rust y TypeScript, además de una suite de regresión de inyección de prompts y límites de caché. Los recibos de evaluación incluyen el conjunto de datos suministrado y componentes de puntuación explícitos; sus puntuaciones describen ese fixture, no la precisión en producción sobre datos no vistos. Las grabaciones de demostración muestran la inicialización y el fallo del starter, las pruebas de referencia aprobadas y la inspección real en el navegador de la evidencia del informe.

## Finalización y contribuciones de la comunidad

Las casillas de progreso son notas autodeclaradas del navegador. Los certificados exigen un informe completo del aprendiz en modo estricto que coincida con el manifiesto del proyecto, y siguen etiquetados claramente como evidencia local de la comunidad. La finalización del núcleo no implica las comprobaciones opcionales con SDK. Los contribuyentes conservan la atribución de autoría; los proyectos de la comunidad usan la misma puerta de preparación y el mismo contrato de calificación.

## Verificación y despliegue

La compilación compartida agrupa la documentación y los medios dentro de la salida del sitio. La CI valida manifiestos, contratos de calificación, certificados y cada etapa de referencia. La verificación en navegador cubre escritorio y móvil, tema claro y oscuro, navegación entre etapas, montaje de figuras, grabaciones e importación de certificados. Una solicitud de extracción con la funcionalidad es el límite de la revisión; el despliegue y la fusión siguen siendo acciones separadas.

## Originalidad y referencias

Todas las implementaciones y los ejercicios son originales. Cita papers primarios, documentación oficial de API y estándares cuando expliquen el mecanismo. No se usa ningún repositorio de currículo externo como modelo. Los nombres de frameworks aparecen solo cuando una integración solicitada está implementada y probada de verdad.
