# Proyectos

Construye herramientas útiles de ingeniería de IA desde cero, una etapa probada a la vez. El catálogo cubre 104 proyectos en Python, Rust, TypeScript y Go: 79 listos para construir y 25 en la [hoja de ruta](ROADMAP.md).

Cada proyecto listo incluye una implementación de referencia funcional, un starter para el aprendiz, pruebas acumulativas por etapa, diagramas de mecanismo, explicaciones y GIF grabados de ejecución y salida. Las pruebas del núcleo usan fixtures locales y no requieren credenciales de modelos. Las comparaciones opcionales con frameworks usan SDK reales con modelos falsos deterministas. Los proyectos planificados tienen resultados propuestos e hitos de aprendizaje; sus implementaciones y pruebas de finalización están por venir.

## Empezar

```bash
python3 scripts/project_test.py semantic-notes-search --list
python3 scripts/project_test.py semantic-notes-search --init my-semantic-notes-search
python3 scripts/project_test.py semantic-notes-search --stage 1 --path my-semantic-notes-search
```

Usa Python 3.12+, Node 22.18+ para TypeScript, rustc con la edición 2021 y Go 1.23+. Instala solo los conjuntos de herramientas que exijan las insignias de lenguaje del proyecto. La solución de referencia es un artefacto del instructor:

```bash
python3 scripts/project_test.py research-report-agent --all --solution --strict
python3 scripts/project_test.py --all --solution --strict --report project-results.json
```

El sitio se compila con `node site/build-projects.js --strict`. Agrupa las lecciones de proyecto y las grabaciones para alojamiento estático, de modo que las ramas de vista previa no dependen de archivos no publicados de main en GitHub.

## Aprender con un agente

En Claude Code, usa `/build-project <id>`. En Codex u otro host compatible, pídele que use la habilidad `build-project` para el proyecto seleccionado. El tutor enseña una etapa a la vez: predecir, construir, probar, reflexionar. Guarda las notas de aprendizaje en tu propio `PROJECTS-LEARNING.md`.

## Evidencia de finalización

```bash
python3 scripts/project_test.py semantic-notes-search --all --strict --path my-semantic-notes-search --report completion.json
```

Importa `completion.json` en la página del proyecto y escribe tu nombre para descargar un certificado HTML imprimible. Cada etapa debe aprobarse con pruebas distintas de cero y sin omisiones. Las soluciones de referencia, las ejecuciones parciales y los manifiestos desactualizados no califican. El certificado es un registro local autoatestado de curso comunitario, no una credencial supervisada ni de proveedor. La verificación opcional con SDK es independiente de la finalización del núcleo.

## Catálogo de proyectos listos

| Proyecto | Nivel | Lenguajes | Etapas | Estimación |
|---|---|---|---|---|
| [Bookmark Path Organizer](bookmark-path-organizer/) | 1 | TypeScript | 4 | ~8h |
| [CSV Repair Workbench](csv-repair-workbench/) | 1 | Python | 4 | ~8h |
| [Dataset Split Auditor](dataset-split-auditor/) | 1 | Python | 4 | ~8h |
| [Download Folder Sort Desk](download-folder-sort-desk/) | 1 | Python | 4 | ~8h |
| [Glossary Hovercard Publisher](glossary-hovercard-publisher/) | 1 | TypeScript | 4 | ~8h |
| [JSON Schema Output Guard](json-schema-output-guard/) | 1 | TypeScript | 4 | ~8h |
| [Prompt Regression Tester](prompt-regression-tester/) | 1 | Python | 4 | ~8h |
| [Semantic Notes Search](semantic-notes-search/) | 1 | Python | 4 | ~8h |
| [SKILL.md Validator and Loader](skill-validator/) | 1 | Rust | 4 | ~8h |
| [Tiny Coding Agent](tiny-coding-agent/) | 1 | Python | 4 | ~8h |
| [Token Counter and Cost Meter](token-counter-and-cost-meter/) | 1 | Rust | 4 | ~8h |
| [Vocabulary Autocomplete Pad](vocabulary-autocomplete-pad/) | 1 | TypeScript | 4 | ~8h |
| [API Tutorial Runner](api-tutorial-runner/) | 2 | TypeScript | 4 | ~8h |
| [Calendar Focus Planner](calendar-focus-planner/) | 2 | TypeScript | 4 | ~8h |
| [Catalog Record Linker](catalog-record-linker/) | 2 | Python | 4 | ~8h |
| [Changelog Writer From Git](changelog-writer-from-git/) | 2 | Go | 4 | ~8h |
| [Chart Storyboard Builder](chart-storyboard-builder/) | 2 | Python | 4 | ~8h |
| [Configuration Drift Explainer](configuration-drift-explainer/) | 2 | Go | 4 | ~8h |
| [CSV Question Workbench](csv-sql-question-workbench/) | 2 | Python | 4 | ~8h |
| [Dataset Contract Gate](dataset-contract-gate/) | 2 | Python | 4 | ~8h |
| [Diagram Reading Companion](diagram-reading-companion/) | 2 | TypeScript | 4 | ~8h |
| [Document Extraction Review Desk](document-extraction-desk/) | 2 | Python | 4 | ~8h |
| [Document QA With Citations and LangChain](doc-qa-with-citations/) | 2 | Python | 4 | ~8h |
| [Feedback Theme Board](feedback-theme-board/) | 2 | TypeScript | 4 | ~8h |
| [Field Notes Map Builder](field-notes-map-builder/) | 2 | TypeScript | 4 | ~8h |
| [Inbox Triage Desk](inbox-triage-desk/) | 2 | Python | 4 | ~8h |
| [Incident Postmortem Writer](postmortem-writer/) | 2 | Go | 4 | ~8h |
| [Infrastructure Plan Explainer](infrastructure-plan-explainer/) | 2 | Python | 4 | ~8h |
| [Local Model Evaluation Harness](local-model-eval-harness/) | 2 | Python | 4 | ~8h |
| [Log Volume Reduction Lab](log-volume-reduction-lab/) | 2 | Rust, Python | 4 | ~8h |
| [Meeting Notes to Actions](meeting-notes-to-actions/) | 2 | Python | 4 | ~8h |
| [Plain Language Rewrite Desk](plain-language-rewrite-desk/) | 2 | TypeScript | 4 | ~8h |
| [PR Review Reporter](pr-review-reporter/) | 2 | Python, TypeScript | 4 | ~8h |
| [Research Report Agent](research-report-agent/) | 2 | Rust, Python, TypeScript | 7 | ~20h |
| [Retrieval Evaluation Lab](retrieval-evaluation-lab/) | 2 | Python | 4 | ~8h |
| [Sensitive Text Redaction Gate](sensitive-text-redaction-gate/) | 2 | Python | 4 | ~8h |
| [Service Ownership Navigator](service-ownership-navigator/) | 2 | TypeScript | 4 | ~8h |
| [Skill Router](skill-router/) | 2 | TypeScript | 4 | ~8h |
| [Source-Grounded Study Coach](source-grounded-study-coach/) | 2 | TypeScript | 4 | ~8h |
| [Subtitle Localization Desk](subtitle-localization-desk/) | 2 | Python | 4 | ~8h |
| [UI String Localization Workbench](ui-string-localization-workbench/) | 2 | TypeScript | 4 | ~8h |
| [Workshop Materials Planner](workshop-materials-planner/) | 2 | Python | 4 | ~8h |
| [Agent Budget Planner](agent-budget-planner/) | 3 | Python | 4 | ~8h |
| [Agent Trace Debugger](agent-trace-debugger/) | 3 | TypeScript | 4 | ~8h |
| [Binary Inspector](binary-inspector/) | 3 | Python | 6 | ~10h |
| [Community Learning Path Finder](community-learning-path-finder/) | 3 | Python | 4 | ~8h |
| [Cross-Agent Skill Installer](skill-installer/) | 3 | TypeScript | 4 | ~8h |
| [Database Migration Rehearsal](database-migration-rehearsal/) | 3 | Python | 4 | ~8h |
| [Decision Tradeoff Explorer](decision-tradeoff-explorer/) | 3 | TypeScript | 4 | ~8h |
| [Harness Bench](harness-bench/) | 3 | Go | 4 | ~8h |
| [Kubernetes Event Storyboard](kubernetes-event-storyboard/) | 3 | Go, TypeScript | 4 | ~8h |
| [LLM Gateway With Fallbacks](llm-gateway-with-fallbacks/) | 3 | Go | 4 | ~8h |
| [Multi-Agent Code Review Panel](multi-agent-code-review-panel/) | 3 | TypeScript | 4 | ~8h |
| [Persistent Memory Server](memory-server/) | 3 | TypeScript, Rust | 4 | ~8h |
| [RAG Freshness Pipeline](rag-freshness-pipeline/) | 3 | Python | 4 | ~8h |
| [Report Judge](report-judge/) | 3 | Python | 4 | ~8h |
| [Retry Storm Lab](retry-storm-lab/) | 3 | Go, TypeScript | 4 | ~8h |
| [Self-Correcting Workflow Hooks](workflow-hooks/) | 3 | TypeScript | 4 | ~8h |
| [Skill Supply-Chain Scanner](skill-scanner/) | 3 | Rust | 4 | ~8h |
| [Streaming Answer Recovery](streaming-answer-recovery/) | 3 | TypeScript, Go | 4 | ~8h |
| [Support Agent With Google ADK](support-agent-with-google-adk/) | 3 | Python | 4 | ~8h |
| [Typed Workflow Agent with Mastra](typed-workflow-agent-with-mastra/) | 3 | TypeScript | 4 | ~8h |
| [Tool Contract Migration Checker](tool-contract-migration-checker/) | 3 | Python | 4 | ~8h |
| [Visual Evidence Library](visual-evidence-library/) | 3 | Python | 4 | ~8h |
| [Voice Note Transcriber Pipeline](voice-note-transcriber-pipeline/) | 3 | Python | 4 | ~8h |
| [Web Change Brief](web-change-brief/) | 3 | Go | 4 | ~8h |
| [Cloud Agent With AWS Strands](cloud-agent-with-aws-strands/) | 4 | Python | 4 | ~8h |
| [Desktop Control Backend](desktop-control/) | 4 | Rust | 4 | ~8h |
| [Durable Agent Jobs](durable-agent-jobs/) | 4 | Go | 4 | ~8h |
| [Hedged Request Lab](hedged-request-lab/) | 4 | Go | 4 | ~8h |
| [MCP Tool Discovery Workbench](mcp-at-scale/) | 4 | Python, TypeScript | 5 | ~10h |
| [Sandbox Policy Planner](sandbox-ladder/) | 4 | Rust | 4 | ~8h |
| [Signed Webhook Inbox](signed-webhook-inbox/) | 4 | Go | 4 | ~8h |
| [Streaming Agent Shell in Rust](rust-agent-shell/) | 4 | Rust | 4 | ~8h |
| [Tool Call Firewall](tool-call-firewall/) | 4 | Rust | 4 | ~8h |
| [Browser Agent](browser-agent/) | 5 | TypeScript, Python | 4 | ~8h |
| [Distributed Eval Farm Coordinator](distributed-eval-farm/) | 5 | Go | 4 | ~8h |
| [Mini Decompiler](mini-decompiler/) | 5 | Python | 8 | ~18h |
| [Self-Improving Skill Loop](self-improving-skill-loop/) | 5 | Python | 4 | ~8h |

## Hoja de ruta

Los [25 proyectos planificados](ROADMAP.md) amplían los cinco niveles con aplicaciones prácticas, flujos de datos y multimodalidad, herramientas para desarrolladores, DevOps y sistemas de agentes. Cada resumen nombra su entregable, prerrequisitos, primera demostración y cuatro hitos propuestos. El sitio web marca estas tarjetas como planificadas; no cuentan para etapas completadas ni certificados.

## Construir una aplicación que puedas usar

La ruta de aplicaciones incluye CSV Question Workbench, Document Extraction Review Desk, Calendar Focus Planner, Feedback Theme Board, Inbox Triage Desk, Source-Grounded Study Coach, Visual Evidence Library y Web Change Brief. Cada una acepta tu propia entrada y exporta un artefacto revisable como HTML, JSON, iCalendar o borradores de correo no enviados.

Empieza con los prerrequisitos indicados, ejecuta un fixture, cambia una entrada y predice el resultado. Luego implementa las etapas en tu propio espacio de trabajo. Las figuras de mecanismo editables muestran valores intermedios; las pruebas aprobadas y los límites explícitos hacen que el artefacto sea más fácil de integrar para otro desarrollador. La popularidad es un resultado que se mide después del lanzamiento, no una garantía asociada a una lección.

## Comparaciones con frameworks

Document QA usa LangChain para divisores e interfaces de modelo. El enrutamiento de soporte usa Google ADK para transferencias reales entre especialistas. El proyecto de inspección en la nube usa AWS Strands con un modelo local y mantiene las llamadas a la nube como opción explícita. Los flujos tipados comparan el ejecutor construido a mano con Mastra. El uso de frameworks se limita a esos trabajos concretos; las implementaciones con biblioteca estándar siguen siendo visibles.

Los cuatro proyectos con frameworks documentan su configuración de dependencias y usan `--optional --strict`. Los módulos ausentes producen una omisión con sugerencia de instalación; el modo estricto falla. Las pruebas con modelos falsos verifican la integración con el SDK, no el comportamiento de un proveedor en vivo.

## Alcance y evidencia

El [informe de validación local](VALIDATION.md) registra las 26 implementaciones de la hoja de ruta, dos proyectos adicionales, escenarios manuales y límites de verificación.

Los fixtures publicados son revisables, no secretos. Las puntuaciones de evaluación describen esos fixtures y no establecen rendimiento en producción. El proyecto de sandbox planifica políticas; no ofrece aislamiento del sistema operativo. El control de escritorio verifica su backend de fixtures y mantiene explícito el acceso nativo. El proyecto de navegador incluye un adaptador de navegador real además de fixtures deterministas. El procesamiento de voz incluye segmentación PCM real y un adaptador de reconocimiento HTTP multipart; el fixture hablado offline usa una transcripción de referencia suministrada explícitamente.

## Contribuir

Lee [AUTHORING.md](AUTHORING.md) y [SUBMITTING.md](SUBMITTING.md). Copia [_template/](_template/), escribe un artefacto útil original y agrega etapas que prueben el código del aprendiz.
