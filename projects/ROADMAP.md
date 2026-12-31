# Hoja de ruta de proyectos

El catálogo contiene **104 proyectos: 79 listos para construir y 25 planificados**. Los planes de abajo describen trabajo futuro; aún no tienen etapas ejecutables, pruebas de finalización ni certificados.

Los manifiestos de los proyectos listos son dueños de los metadatos de implementación; `roadmap.json` es dueño de los planes restantes. Estos resúmenes dan a cada plan un entregable concreto, una ruta de inicio por proyectos existentes y cuatro hitos propuestos. Los hitos pueden ampliarse a cuatro u ocho etapas probadas durante la implementación. No se promete ninguna fecha de entrega.

| Nivel | Listos | Planificados | Total |
|---|---:|---:|---:|
| 1. Inicial | 12 | 1 | 13 |
| 2. Constructor | 30 | 2 | 32 |
| 3. Ingeniero | 24 | 6 | 30 |
| 4. Sistemas | 9 | 12 | 21 |
| 5. Frontera | 4 | 4 | 8 |

## Orden de construcción

Empieza por un proyecto de tu nivel y completa sus prerrequisitos enlazados. Los enlaces indican si un prerrequisito está listo o también planificado. Los planes iniciales sin prerrequisito de proyecto suponen familiaridad básica con el lenguaje elegido. Toda implementación futura debe producir primero un resultado útil sobre un fixture local creado para el curso, luego explicar un fallo visible y por último agregar una exportación o un adaptador reutilizable. Las comprobaciones de SDK externos y proveedores siguen siendo explícitas.

Cada resumen define su propia tarea y su límite de aceptación. Durante la implementación, agrega fixtures originales, un caso reservado, explicaciones con fuentes, una figura de mecanismo editable y una grabación de la salida real. Los enlaces de referencia describen protocolos y formatos, no son evidencia de que la herramienta planificada ya esté implementada.

## Nivel 1: Inicial

<a id="photo-burst-contact-sheet"></a>

### Photo Burst Contact Sheet

Ayuda a un creador a revisar tomas repetidas calculando huellas de píxeles simples y una medida de nitidez inspeccionable. Agrupa los candidatos duplicados, conserva la elección final del fotógrafo y exporta una hoja de contactos más un manifiesto de selección para un editor.

**Enfoque distinto:** Visual Evidence Library busca regiones de texto suministradas; este proyecto compara píxeles reales de imagen para la selección de fotos.

**Primera demostración a construir:** Agrupa imágenes originales de escenas geométricas con variaciones de desenfoque, recorte y exposición, dejando aparte una escena diferente.

**Lenguajes:** Python

**Entregable:** Hojas de contactos en HTML y PNG, explicaciones de similitud y selections.json

**Se apoya en:** Ninguno; empieza con los conceptos básicos del lenguaje seleccionado.

Hitos propuestos:

1. Decodificar imágenes y preservar las dimensiones de origen
2. Calcular huellas de píxeles y medidas de nitidez
3. Agrupar tomas similares para la selección manual
4. Exportar una hoja de contactos y un manifiesto de selección del editor

## Nivel 2: Constructor

<a id="dependency-upgrade-impact-map"></a>

### Dependency Upgrade Impact Map

Ayuda a un mantenedor a revisar una actualización usando firmas de API de antes y después suministradas y un analizador acotado de código fuente. Asigna los símbolos cambiados a sus sitios reales de llamada, distingue las incompatibilidades confirmadas de los usos sin resolver y emite una lista de pruebas dirigida. Un modelo opcional puede explicar la evidencia, pero no puede inventar API eliminadas.

**Enfoque distinto:** PR Review Reporter revisa las líneas cambiadas; este proyecto conecta los contratos nuevos y antiguos de las dependencias con los sitios de llamada en todo el repositorio.

**Primera demostración a construir:** Cambia la firma de una biblioteca creada para el curso e identifica dos llamadores afectados más una llamada dinámica sin resolver.

**Lenguajes:** Python, TypeScript

**Entregable:** Grafo de impacto en los sitios de llamada, hallazgos SARIF y lista de pruebas dirigida

**Se apoya en:** [PR Review Reporter](pr-review-reporter/)

Hitos propuestos:

1. Leer contratos de API antiguos y nuevos suministrados
2. Indexar las formas de importación y de sitio de llamada admitidas
3. Enlazar las firmas cambiadas con el código afectado
4. Exportar hallazgos con los casos sin resolver visibles

<a id="gesture-shortcut-pad"></a>

### Gesture Shortcut Pad

Ayuda a un presentador o educador a controlar una aplicación local de práctica con unos pocos gestos grabados por uno mismo. Normaliza los trazos del puntero, los compara con un algoritmo explícito de distancia entre secuencias, expone las coincidencias inciertas y exporta un perfil de gestos portátil más una pequeña demostración de integración en el navegador.

**Enfoque distinto:** Desktop Control ejecuta acciones por coordenadas; este proyecto aprende etiquetas a partir de gestos del puntero y las integra en una aplicación local.

**Primera demostración a construir:** Dibuja tres clases originales de gestos para navegar una presentación de diapositivas ficticia e inspecciona un trazo ambiguo.

**Lenguajes:** TypeScript

**Entregable:** Un pad de gestos interactivo, gesture-profile.json y eventos de etiqueta para otra aplicación del navegador

**Se apoya en:** Ninguno; empieza con los conceptos básicos del lenguaje seleccionado.

Hitos propuestos:

1. Capturar y normalizar trazos originales del puntero
2. Comparar trazos con una función de distancia inspeccionable
3. Revisar coincidencias inciertas y agregar mejores ejemplos
4. Exportar el perfil de gestos y demostrar la integración en la aplicación

## Nivel 3: Ingeniero

<a id="ci-failure-reproducer"></a>

### CI Failure Reproducer

Ayuda a un contribuyente a reproducir un trabajo fallido a partir de un registro de flujo de trabajo exportado, la identidad del commit y un entorno declarado. Identifica el primer comando que falla, distingue los fallos de infraestructura de los fallos de pruebas y produce una receta local de reproducción en lista de permitidos. Conserva las líneas originales del registro junto a cada instrucción generada.

**Enfoque distinto:** Tiny Coding Agent aplica parches a un espacio de trabajo local; este proyecto recupera el entorno y los pasos mínimos de reproducción de un trabajo de CI fallido.

**Primera demostración a construir:** Reduce un trabajo fallido creado para el curso a una reproducción local de tres pasos, conservando las líneas originales del fallo.

**Lenguajes:** Python, TypeScript

**Entregable:** Manifiesto de reproducción, CLI de reproducción sin shell e informe HTML del fallo

**Se apoya en:** [Tiny Coding Agent](tiny-coding-agent/), [PR Review Reporter](pr-review-reporter/)

Hitos propuestos:

1. Normalizar los pasos del trabajo y los rangos de líneas de origen
2. Separar el fallo inicial del ruido posterior
3. Construir una receta de reproducción explícita
4. Ejecutar un comando local aprobado y comparar la evidencia

Referencias principales: [Referencia 1](https://docs.github.com/en/actions/how-tos/monitor-workflows/use-workflow-run-logs).

<a id="label-adjudication-desk"></a>

### Label Adjudication Desk

Ayuda a un equipo pequeño a crear etiquetas de evaluación útiles sin reemplazar en silencio el desacuerdo por un voto de mayoría. Importa registros etiquetados de forma independiente, oculta la identidad de los anotadores durante la revisión, agrupa los desacuerdos y registra una decisión final explícita con su evidencia. Exporta una página local de revisión y JSONL versionado que conserva tanto las etiquetas originales como el historial de adjudicación.

**Enfoque distinto:** Dataset Split Auditor comprueba la separación de conjuntos de datos y Feedback Theme Board agrupa comentarios; este proyecto produce etiquetas de referencia humanas y responsabilizables para evaluaciones.

**Primera demostración a construir:** Revisa tres desacuerdos en un conjunto de anotaciones creado para el curso y exporta tanto las decisiones aceptadas como un caso sin resolver.

**Lenguajes:** Python, TypeScript

**Entregable:** Interfaz local de adjudicación, informe de acuerdo y JSONL etiquetado que preserva la procedencia

**Se apoya en:** [Dataset Split Auditor](dataset-split-auditor/), [Feedback Theme Board](feedback-theme-board/)

Hitos propuestos:

1. Importar etiquetas independientes y preservar la procedencia del registro
2. Medir el acuerdo y construir una cola de revisión a ciegas
3. Registrar decisiones de adjudicación respaldadas por evidencia
4. Exportar etiquetas versionadas con los casos sin resolver visibles

**Límite de alcance:** Conserva los juicios sin resolver y los recuentos de acuerdo sin procesar. El acuerdo entre anotadores mide la consistencia, no la verdad objetiva de una etiqueta.

<a id="lost-item-match-desk"></a>

### Lost Item Match Desk

Ayuda a un recinto comunitario a emparejar descripciones de objetos perdidos con objetos encontrados fotografiados. Combina características textuales explícitas, descriptores simples de color de imagen y propuestas opcionales de visión revisadas; luego exporta un mostrador HTML de pares candidatos y un archivo de decisiones para los registros existentes del recinto.

**Enfoque distinto:** Catalog Record Linker concilia registros estructurados; este proyecto enseña emparejamiento multimodal de candidatos con evidencia textual y de imagen separadas.

**Primera demostración a construir:** Compara fotos originales de dos botellas similares y un paraguas con descripciones creadas para el curso y deja sin resolver una botella ambigua.

**Lenguajes:** Python

**Entregable:** Un mostrador HTML de revisión de pares de objetos, explicaciones de características y match-decisions.json

**Se apoya en:** [Catalog Record Linker](catalog-record-linker/), [Photo Burst Contact Sheet](#photo-burst-contact-sheet) (planificado)

Hitos propuestos:

1. Importar descripciones de objetos, fotos e identificadores de recepción
2. Calcular características de texto e imagen de forma independiente
3. Clasificar pares candidatos y revisar la evidencia contradictoria
4. Exportar las decisiones de emparejamiento con sus registros de origen

<a id="presentation-rehearsal-coach"></a>

### Presentation Rehearsal Coach

Ayuda a un orador a mejorar un ensayo alineando el texto suministrado de las diapositivas con segmentos cronometrados de la transcripción. Calcula señales explícitas de ritmo y cobertura de temas, muestra las frases de origen detrás de los objetivos de práctica sugeridos y exporta un informe HTML diapositiva a diapositiva con un archivo de comparación de ensayos reutilizable.

**Enfoque distinto:** Meeting Notes to Actions extrae compromisos; este proyecto alinea la exposición del orador con el material visual planificado y apoya el ensayo deliberado.

**Primera demostración a construir:** Compara dos ensayos originales de tres diapositivas e identifica una definición omitida con sus rangos de transcripción de apoyo.

**Lenguajes:** Python

**Entregable:** Un informe HTML de ensayo enlazado a las diapositivas, coverage.json y una comparación entre dos ensayos

**Se apoya en:** [Voice Note Transcriber Pipeline](voice-note-transcriber-pipeline/), [Semantic Notes Search](semantic-notes-search/)

Hitos propuestos:

1. Importar el texto de las diapositivas y los segmentos cronometrados del ensayo
2. Alinear los segmentos hablados con las diapositivas candidatas
3. Medir el ritmo y revisar las aparentes lagunas de cobertura
4. Exportar un informe de ensayo y comparar un segundo intento

<a id="semantic-cache-correctness-lab"></a>

### Semantic Cache Correctness Lab

Construye una caché de respuestas opcional que vincula las entradas a inquilino, modelo, revisión de la fuente y caducidad. Compara el emparejamiento exacto y el semántico de candidatos usando preguntas cercanas creadas para el curso, incluidas las que cambian números y negación. Exporta un adaptador HTTP local y un informe de falsos positivos; la similitud por sí sola no debe autorizar la reutilización entre usuarios.

**Enfoque distinto:** RAG Freshness Pipeline versiona el contenido de las fuentes; este proyecto decide si una respuesta anterior puede reutilizarse para una consulta nueva bajo restricciones de identidad y vigencia.

**Primera demostración a construir:** Muestra un acierto de caché para una paráfrasis y un fallo cuando la pregunta cambia un número crítico o el inquilino.

**Lenguajes:** Go, Python

**Entregable:** Adaptador de caché local e informe de falsos positivos, latencia e invalidación

**Se apoya en:** [Semantic Notes Search](semantic-notes-search/), [RAG Freshness Pipeline](rag-freshness-pipeline/)

Hitos propuestos:

1. Definir los límites de identidad, vigencia y privacidad
2. Implementar la búsqueda exacta y la invalidación
3. Evaluar candidatos semánticos frente a pares adversariales
4. Exportar un adaptador HTTP acotado y evidencia de reutilización

Referencias principales: [Referencia 1](https://www.rfc-editor.org/rfc/rfc9111.html).

<a id="video-highlight-storyboard"></a>

### Video Highlight Storyboard

Ayuda a un creador de tutoriales a armar extractos cortos de un video suministrado, muestras de fotogramas y una transcripción cronometrada. Combina los cambios visibles de plano con puntuaciones de temas de la transcripción, conserva los rangos exactos de tiempo de origen y exporta un guion gráfico reproducible y un JSON de decisiones de edición para un editor de video.

**Enfoque distinto:** Voice Note Transcriber Pipeline crea subtítulos; este proyecto combina el tiempo visual y el de la transcripción para seleccionar una secuencia de video editable.

**Primera demostración a construir:** Selecciona una introducción y una demostración breves de un tutorial original de origami sin cortar una frase por la mitad.

**Lenguajes:** Python

**Entregable:** Un guion gráfico HTML cronometrado, miniaturas seleccionadas y edit-decisions.json

**Se apoya en:** [Voice Note Transcriber Pipeline](voice-note-transcriber-pipeline/), [Photo Burst Contact Sheet](#photo-burst-contact-sheet) (planificado)

Hitos propuestos:

1. Alinear los metadatos del video, las muestras de fotogramas y el tiempo de la transcripción
2. Generar candidatos de límite de plano y de tema
3. Revisar las selecciones de clips bajo un presupuesto de duración
4. Exportar el guion gráfico y los rangos de tiempo para el editor

## Nivel 4: Sistemas

<a id="a2a-task-handoff-workbench"></a>

### A2A Task Handoff Workbench

Ayuda a los equipos a conectar agentes que exponen capacidades y ciclos de vida de tareas distintos. Lee Agent Cards, elige un enlace mutuamente admitido y ejecuta un traspaso que incluye una solicitud de más información, una cancelación y un artefacto final. Exporta un par cliente-servidor local y un recibo reproducible que muestra cada transición de estado y el dueño de cada artefacto.

**Enfoque distinto:** Multi-Agent Code Review Panel coordina revisores locales para un solo propósito; este proyecto prueba el intercambio de tareas entre participantes independientes del protocolo.

**Primera demostración a construir:** Haz que dos agentes locales armen un resumen de taller creado para el curso, se detengan por una entrada faltante e intercambien el artefacto final.

**Lenguajes:** Python, TypeScript

**Entregable:** Dos endpoints locales de agente, cliente de traspaso y paquete reproducible de tareas y artefactos

**Se apoya en:** [Typed Workflow Agent with Mastra](typed-workflow-agent-with-mastra/), [Agent Trace Debugger](agent-trace-debugger/)

Hitos propuestos:

1. Leer Agent Cards y seleccionar las interfaces admitidas
2. Crear una tarea y preservar la identidad de los mensajes
3. Gestionar solicitudes de entrada y cancelaciones
4. Intercambiar artefactos y reproducir el traspaso completo

**Límite de alcance:** Selecciona y fija la revisión del protocolo A2A, el enlace y las versiones del SDK en el momento de la implementación. Verifica su compatibilidad de cable y sus declaraciones de capacidad con endpoints locales reales antes de afirmar soporte; las extensiones opcionales siguen siendo explícitas.

Referencias principales: [Referencia 1](https://a2a-protocol.org/latest/specification/).

<a id="abstention-calibration-workbench"></a>

### Abstention Calibration Workbench

Ayuda a los equipos a definir una regla defendible de aceptar o diferir para una tarea acotada. Ajusta un umbral de puntuación sobre registros de desarrollo etiquetados con costos de error explícitos, congela esa política y evalúa el riesgo y la cobertura reservados en distintas franjas. Exporta un archivo de política de decisión y una auditoría que muestra cuántas solicitudes necesitan revisión humana.

**Enfoque distinto:** Local Model Evaluation Harness informa sobre el rendimiento y la calibración del modelo; este proyecto convierte puntuaciones en una política operativa de diferimiento con una fase separada de selección de umbral.

**Primera demostración a construir:** Ajusta un umbral de diferimiento sobre una partición de desarrollo creada para el curso, congélalo y revela su cobertura distinta en la partición reservada.

**Lenguajes:** Python

**Entregable:** Política JSON congelada de aceptar o diferir, curvas de riesgo y cobertura y auditoría de franjas reservadas

**Se apoya en:** [Dataset Split Auditor](dataset-split-auditor/), [Local Model Evaluation Harness](local-model-eval-harness/)

Hitos propuestos:

1. Validar registros separados de desarrollo y reserva
2. Ajustar umbrales bajo costos de error declarados
3. Congelar y evaluar la política en las franjas reservadas
4. Exportar un adaptador de decisiones y una estimación del volumen de revisión

**Límite de alcance:** Las puntuaciones de entrada no son automáticamente probabilidades. Informa resultados empíricos e incertidumbre sin prometer un límite de error para todo el despliegue a partir de un conjunto de datos pequeño.

<a id="artifact-provenance-gate"></a>

### Artifact Provenance Gate

Ayuda a un mantenedor a inspeccionar un plugin de agente o un artefacto de lanzamiento descargado antes de integrarlo. Verifica el resumen del sujeto y la firma de la atestación, evalúa las identidades declaradas del constructor y de las fuentes contra una política explícita y conserva el motivo de cada rechazo. Exporta una puerta de CI con fixtures firmados creados para el curso y un adaptador de verificador externo verificado por separado.

**Enfoque distinto:** Cross-Agent Skill Installer escribe un paquete de habilidades local; este proyecto comprueba el origen del artefacto y la evidencia de compilación antes de aceptar un paquete o binario de un proceso de compilación externo.

**Primera demostración a construir:** Verifica un artefacto firmado creado para el curso, luego cambia un byte y rechaza por separado una firma de un constructor no confiable.

**Lenguajes:** Go, Python

**Entregable:** CLI de verificación de artefactos, archivo de política de confianza y JSON de decisión de procedencia

**Se apoya en:** [Cross-Agent Skill Installer](skill-installer/), [SKILL.md Validator and Loader](skill-validator/)

Hitos propuestos:

1. Vincular los bytes del artefacto con el sujeto de la atestación
2. Verificar firmas contra una raíz de confianza explícita
3. Evaluar las políticas de constructor y de material de origen
4. Exportar una puerta de CI con fixtures de rechazo reproducibles

**Límite de alcance:** Fija los formatos de atestación admitidos y las versiones del verificador. La verificación de procedencia establece determinadas afirmaciones de origen, no la seguridad del contenido ni una certificación SLSA automática.

Referencias principales: [Referencia 1](https://slsa.dev/spec/v1.2/provenance).

<a id="context-compaction-verifier"></a>

### Context Compaction Verifier

Ayuda a los desarrolladores de agentes a evitar perder una restricción del usuario durante una sesión larga. Registra hechos y restricciones explícitos con localizadores de origen, crea un contexto comprimido extractivo y prueba resúmenes candidatos contra un contrato de retención declarado. Exporta un middleware de compactación que conserva la instantánea anterior cuando desaparece la evidencia requerida.

**Enfoque distinto:** Persistent Memory Server almacena registros persistentes; este proyecto valida un paso de compresión de la sesión activa contra restricciones explícitas antes de reemplazar el contexto de trabajo.

**Primera demostración a construir:** Comprime una sesión creada para el curso cuyo formato de salida requerido es fácil de omitir y restaura la instantánea anterior cuando esa restricción desaparece.

**Lenguajes:** Python, Rust

**Entregable:** Middleware de compactación, recibo de retención de restricciones e instantáneas de contexto restaurables

**Se apoya en:** [Persistent Memory Server](memory-server/), [Token Counter and Cost Meter](token-counter-and-cost-meter/)

Hitos propuestos:

1. Construir un registro de hechos y restricciones enlazado a las fuentes
2. Crear una instantánea de contexto extractiva y acotada
3. Comprobar la retención y los casos de contradicción creados para el curso
4. Confirmar o restaurar el contexto con un recibo de auditoría

**Límite de alcance:** La línea base verifica restricciones estructuradas explícitas y relaciones léxicas creadas para el curso. Los resúmenes opcionales con modelo requieren una evaluación aparte y no convierten estas comprobaciones en una prueba general de equivalencia semántica.

<a id="local-inference-capacity-planner"></a>

### Local Inference Capacity Planner

Ayuda a un equipo a elegir un límite de concurrencia para su propio endpoint de modelos. Reproduce un calendario de llegadas creado para el curso, registra la espera en cola por separado del tiempo de servicio y compara los percentiles observados y los tiempos de espera agotados en ejecuciones acotadas. Exporta una curva de capacidad y un límite operativo editable basados en solicitudes medidas, no en tablas de consulta por nombre de modelo.

**Enfoque distinto:** Local Model Evaluation Harness puntúa salidas; este proyecto mide el comportamiento de las colas bajo calendarios de llegada y concurrencia controlados.

**Primera demostración a construir:** Reproduce las mismas llegadas creadas para el curso con tres límites de concurrencia y compara la espera en cola con la latencia de servicio.

**Lenguajes:** Python, Go

**Entregable:** Manifiesto de reproducción de carga, curva de capacidad y recibo medido del límite operativo

**Se apoya en:** [Local Model Evaluation Harness](local-model-eval-harness/), [Agent Budget Planner](agent-budget-planner/)

Hitos propuestos:

1. Definir un calendario de llegadas y límites de recursos
2. Medir el tiempo de cola y el de servicio por separado
3. Comparar ajustes de concurrencia sobre la misma carga de trabajo
4. Exportar una decisión de capacidad reproducible

<a id="mcp-protocol-compatibility-doctor"></a>

### MCP Compatibility Doctor

Ayuda a un autor de integraciones a diagnosticar un cliente que se conecta pero no puede usar correctamente un servidor. Ejecuta sondas de negociación, correlación de solicitudes y capacidades creadas para el curso a través de un adaptador de transporte acotado. Exporta una matriz de compatibilidad y la transcripción de cable más pequeña que explica un fallo, con las credenciales eliminadas.

**Enfoque distinto:** MCP Tool Discovery Workbench enseña a servir y descubrir un inventario de herramientas; este proyecto diagnostica desacuerdos entre clientes y servidores implementados de forma independiente.

**Primera demostración a construir:** Conecta dos participantes locales creados para el curso cuyas capacidades declaradas no coinciden y exporta el primer intercambio que falla.

**Lenguajes:** TypeScript, Python

**Entregable:** CLI de sondas de protocolo, JSON de compatibilidad y transcripción de reproducción censurada

**Se apoya en:** [MCP Tool Discovery Workbench](mcp-at-scale/), [Agent Trace Debugger](agent-trace-debugger/)

Hitos propuestos:

1. Registrar la inicialización y las capacidades negociadas
2. Sondear las operaciones admitidas y la correlación de solicitudes
3. Reducir un intercambio fallido a los mensajes necesarios
4. Exportar un recibo de compatibilidad cliente-servidor

**Límite de alcance:** Fija la revisión de la especificación MCP seleccionada y el transporte durante la implementación; valida las sondas contra esa revisión e informa explícitamente las capacidades no admitidas. Las sondas planificadas no son una certificación de conformidad universal.

Referencias principales: [Referencia 1](https://modelcontextprotocol.io/specification/2025-11-25/basic/lifecycle).

<a id="metamorphic-evaluation-workbench"></a>

### Metamorphic Evaluation Workbench

Ayuda a los evaluadores a detectar comportamiento inconsistente entre entradas relacionadas. Crea transformaciones como conversión de unidades, reordenamiento de registros y formato equivalente, define la relación de salida que cada una debe preservar y reduce los ejemplos que la violan. Exporta un ejecutor de evaluaciones basado en propiedades y paquetes de fallo pequeños que CI pueda consumir.

**Enfoque distinto:** Prompt Regression Tester compara casos conocidos entre revisiones de un prompt; este proyecto genera entradas relacionadas y comprueba invariantes del dominio entre sus salidas.

**Primera demostración a construir:** Reordena una tabla creada para el curso, cambia la notación equivalente de unidades y aísla la transformación que viola el contrato de respuesta.

**Lenguajes:** Python, TypeScript

**Entregable:** Ejecutor de transformaciones y propiedades, JSON del contraejemplo minimizado y resultados para CI

**Se apoya en:** [Prompt Regression Tester](prompt-regression-tester/), [JSON Schema Output Guard](json-schema-output-guard/)

Hitos propuestos:

1. Definir transformaciones de entrada y relaciones esperadas
2. Ejecutar casos emparejados con la procedencia de la respuesta registrada
3. Comprobar las relaciones y reducir las violaciones
4. Exportar fallos de propiedades reproducibles para CI

**Límite de alcance:** Las relaciones son supuestos creados para una tarea particular. Aprobarlas no establece calidad general del modelo, y los adaptadores estocásticos deben conservar evidencia de ejecuciones repetidas.

<a id="oauth-resource-boundary-lab"></a>

### OAuth Resource Boundary Lab

Ayuda a los desarrolladores a integrar autorización delegada sin aceptar un token destinado a otro servicio. Construye fixtures locales de autorización y de recursos, sigue el descubrimiento de metadatos, vincula la autorización con el recurso solicitado y comprueba la audiencia y el alcance en el servidor. Exporta un middleware de validación reutilizable y una explicación censurada de las solicitudes rechazadas.

**Enfoque distinto:** Tool Call Firewall comprueba una acción de herramienta propuesta; este proyecto establece qué recurso y qué permisos autoriza realmente una credencial delegada.

**Primera demostración a construir:** Usa un token emitido localmente contra dos recursos ficticios y explica por qué el segundo recurso lo rechaza.

**Lenguajes:** Go, TypeScript

**Entregable:** Fixture local de autorización, middleware de servidor de recursos y transcripción de la decisión de autorización

**Se apoya en:** [MCP Tool Discovery Workbench](mcp-at-scale/), [Tool Call Firewall](tool-call-firewall/)

Hitos propuestos:

1. Modelar las identidades del cliente, del emisor y del recurso
2. Descubrir metadatos y vincular un flujo de autorización con clave de prueba
3. Rechazar audiencias incorrectas y alcances insuficientes
4. Integrar el middleware y exportar decisiones censuradas

**Límite de alcance:** Fija la revisión de autorización de MCP y los requisitos subyacentes de OAuth antes de escribir código. Usa un emisor local por defecto y verifica por separado cualquier adaptador de proveedor de identidad externo; no describas material de borrador de OAuth 2.1 como un RFC finalizado.

Referencias principales: [Referencia 1](https://modelcontextprotocol.io/specification/2025-11-25/basic/authorization), [Referencia 2](https://www.rfc-editor.org/info/rfc8707/).

<a id="outbound-request-policy-proxy"></a>

### Outbound Request Policy Proxy

Ayuda a los desarrolladores a limitar una herramienta de descarga que sigue URL suministradas por documentos no confiables. Evalúa el esquema, el host, la dirección resuelta y cada redirección; luego conecta con el destino validado bajo límites explícitos de tamaño y tiempo. Exporta un adaptador de salida local y casos de loopback que revelan errores de redirección y de política de direcciones.

**Enfoque distinto:** LLM Gateway With Fallbacks selecciona proveedores configurados; este proyecto limita los destinos de red para operaciones arbitrarias de descarga por URL, incluidas las transiciones por redirección.

**Primera demostración a construir:** Sigue una cadena local de redirecciones creada para el curso cuyo destino final viola la política de direcciones declarada e inspecciona el salto bloqueado.

**Lenguajes:** Go

**Entregable:** Adaptador HTTP consciente de políticas, recibos de decisión de destino y fixtures locales adversariales

**Se apoya en:** [LLM Gateway With Fallbacks](llm-gateway-with-fallbacks/), [Tool Call Firewall](tool-call-firewall/)

Hitos propuestos:

1. Analizar destinos y definir políticas de direcciones
2. Vincular las decisiones de resolución con las conexiones reales
3. Revalidar redirecciones y acotar las respuestas
4. Exportar un adaptador y reproducir solicitudes denegadas

**Límite de alcance:** Documenta los supuestos admitidos sobre DNS, proxy y red. Un adaptador a nivel de proceso no es un sandbox del sistema operativo ni una garantía sobre el tráfico que lo elude.

<a id="release-canary-decision-lab"></a>

### Release Canary Decision Lab

Ayuda a un equipo a decidir si un cambio de comportamiento de un agente está listo para una exposición mayor. Asigna cohortes estables de solicitudes, compara ventanas de error y latencia del candidato y de la referencia, y distingue la evidencia insuficiente de una puerta fallida. Exporta recibos de decisión reproducibles y un adaptador local en modo sombra que ejercita la política sin desplegar nada.

**Enfoque distinto:** Harness Bench compara políticas sobre un conjunto de datos fijo; este proyecto estudia decisiones de lanzamiento secuenciales, la asignación de cohortes y la evidencia acumulada en el tiempo.

**Primera demostración a construir:** Reproduce solicitudes de referencia y de candidato creadas para el curso en ventanas que primero carecen de evidencia y luego disparan una decisión explícita de detención.

**Lenguajes:** Python, Go

**Entregable:** Ejecutor de políticas canario, adaptador local en modo sombra y recibos de detener, continuar o evidencia insuficiente

**Se apoya en:** [Harness Bench](harness-bench/), [Agent Trace Debugger](agent-trace-debugger/)

Hitos propuestos:

1. Asignar cohortes estables y definir señales de lanzamiento
2. Acumular ventanas comparables de referencia y de candidato
3. Aplicar reglas de muestra mínima y de detención
4. Reproducir las decisiones a través de un adaptador local en modo sombra

**Límite de alcance:** Exporta solo recomendaciones. Declara los supuestos estadísticos elegidos y no interpretes una ventana pequeña aprobada como seguridad universal del lanzamiento.

<a id="secret-injection-sidecar"></a>

### Secret Injection Sidecar

Ayuda a los desarrolladores a mantener las credenciales de servicio fuera de los argumentos de herramientas visibles al modelo y de las trazas habituales. Construye un intermediario local que resuelve manejadores opacos, vincula cada manejador a un destino y a una operación e inserta credenciales del entorno en el límite de la red. Prueba marcadores de credencial replicados y exporta recibos de decisión con filtrado acotado de respuestas.

**Enfoque distinto:** Tool Call Firewall autoriza acciones, mientras que este proyecto elimina las credenciales sin procesar de la interfaz visible para el agente y prueba los límites observables del intermediario.

**Primera demostración a construir:** Llama a un fixture local con un manejador opaco y demuestra que su marcador exacto de credencial replicada está ausente de la traza devuelta.

**Lenguajes:** Rust, Python

**Entregable:** Intermediario local de credenciales, adaptador de cliente basado en manejadores y recibos censurados de solicitudes

**Se apoya en:** [Tool Call Firewall](tool-call-firewall/), [Streaming Agent Shell in Rust](rust-agent-shell/)

Hitos propuestos:

1. Definir manejadores opacos y concesiones vinculadas al destino
2. Insertar credenciales dentro del límite del intermediario
3. Ejercitar fixtures de censura de respuestas y trazas
4. Integrar un cliente que use solo manejadores

**Límite de alcance:** Usa secretos del entorno y servicios de prueba en loopback. El filtrado por marcador exacto demuestra una propiedad acotada y no garantiza que un servicio ascendente arbitrario nunca filtre un secreto transformado.

<a id="tenant-fairness-scheduler"></a>

### Tenant Fairness Scheduler

Ayuda a los desarrolladores de plataformas a compartir un grupo finito de workers entre inquilinos con tamaños de trabajo distintos. Implementa planificación por déficit ponderado, admisión acotada y envejecimiento; luego compara las distribuciones de espera por inquilino ante ráfagas creadas para el curso. Exporta un adaptador de cola y recibos de carga que hacen visibles la inanición y la capacidad sin usar.

**Enfoque distinto:** Agent Budget Planner contabiliza el uso y los plazos suministrados por el llamador; este proyecto decide qué inquilino recibe la siguiente ranura compartida de ejecución y mide la equidad.

**Primera demostración a construir:** Reproduce una ráfaga de un inquilino ficticio mientras un segundo envía trabajos pequeños y luego compara sus esperas bajo dos políticas de cola.

**Lenguajes:** Rust, Python

**Entregable:** Adaptador de cola justa, CLI de reproducción de carga e informe de espera y rendimiento por inquilino

**Se apoya en:** [Durable Agent Jobs](durable-agent-jobs/), [Agent Budget Planner](agent-budget-planner/)

Hitos propuestos:

1. Representar colas de inquilinos y costos declarados de los trabajos
2. Implementar planificación por déficit ponderado
3. Acotar la admisión y detectar la inanición
4. Comparar la equidad en cargas de ráfaga reproducidas

**Límite de alcance:** Define la equidad contra unidades de servicio declaradas o medidas y expón los errores de las estimaciones de costo. El adaptador local no afirma consenso distribuido.

## Nivel 5: Frontera

<a id="agent-resource-deadlock-lab"></a>

### Agent Resource Deadlock Lab

Ayuda a los desarrolladores a coordinar agentes que necesitan varios recursos exclusivos, como una sesión de navegador y un espacio de trabajo. Construye grafos de espera, explora planificaciones acotadas y compara la adquisición ordenada con políticas de tiempo de espera y liberación. Exporta trazas de interbloqueo y un adaptador de coordinador de recursos con recibos explícitos de adquisición.

**Enfoque distinto:** Durable Agent Jobs coordina concesiones de cola; este proyecto estudia la espera circular cuando las tareas retienen varios recursos escasos mientras solicitan otros.

**Primera demostración a construir:** Reproduce dos agentes locales que adquieren un navegador y un espacio de trabajo en orden opuesto y luego demuestra una planificación que termina.

**Lenguajes:** Rust, TypeScript

**Entregable:** Explorador acotado de planificaciones, trazas reproducibles de interbloqueo y adaptador de coordinador de recursos

**Se apoya en:** [Durable Agent Jobs](durable-agent-jobs/), [Multi-Agent Code Review Panel](multi-agent-code-review-panel/)

Hitos propuestos:

1. Modelar la propiedad de recursos y las aristas de espera
2. Explorar intercalaciones acotadas y detectar ciclos
3. Comparar políticas de ordenación y de liberación por tiempo de espera
4. Exportar un coordinador y evidencia reproducible de interbloqueo

**Límite de alcance:** Un explorador acotado demuestra solo las planificaciones que examina realmente. Define explícitamente la semántica de los recursos y distingue el interbloqueo del trabajo lento, la inanición y la propiedad caída.

<a id="judge-bias-calibration-lab"></a>

### Judge Bias Calibration Lab

Ayuda a los evaluadores a decidir si un juez automático de pares es útil para su tarea. Oculta las identidades de los candidatos, intercambia las posiciones de las respuestas, ejecuta contrafactuales de longitud creados para el curso y compara las decisiones con anclas humanas reservadas. Exporta desgloses de desacuerdo y sesgo más una rúbrica versionada y un recibo de configuración del juez.

**Enfoque distinto:** Report Judge comprueba la evidencia del informe y el respaldo de las citas; este proyecto evalúa la fiabilidad y los sesgos del propio evaluador.

**Primera demostración a construir:** Intercambia las posiciones de dos respuestas creadas para el curso y expone un juez registrado que cambia de preferencia sin evidencia nueva.

**Lenguajes:** Python, TypeScript

**Entregable:** Ejecutor de juicio por pares, tarjeta de puntuación de sesgo y paquete versionado de rúbrica y configuración

**Se apoya en:** [Report Judge](report-judge/), [Dataset Split Auditor](dataset-split-auditor/), [Local Model Evaluation Harness](local-model-eval-harness/)

Hitos propuestos:

1. Crear pares a ciegas y anclas humanas separadas
2. Ejecutar intercambios de posición y contrafactuales de longitud
3. Medir el desacuerdo y el sesgo por franja
4. Exportar una rúbrica con evidencia de validación reservada

**Límite de alcance:** Las respuestas registradas del juez forman la línea base offline. Cualquier juez con modelo en vivo debe conservar su recibo de modelo y configuración, y los hallazgos de calibración se aplican solo a la distribución de tareas probada.

<a id="trajectory-counterexample-minimizer"></a>

### Trajectory Counterexample Minimizer

Ayuda a los desarrolladores de agentes a diagnosticar fallos que dependen del orden de las acciones. Expresa reglas temporales acotadas, como que una aprobación preceda a un efecto, comprueba trazas de eventos y elimina eventos irrelevantes preservando las dependencias causales declaradas. Exporta un paquete mínimo de reproducción con la regla violada y las identidades exactas de los eventos.

**Enfoque distinto:** Agent Trace Debugger explica los tiempos de ejecución; este proyecto comprueba propiedades del orden de los eventos y reduce automáticamente una trayectoria fallida.

**Primera demostración a construir:** Reduce una ejecución creada para el curso de veinte eventos a los eventos de aprobación y efecto que reproducen una violación de aprobación obsoleta.

**Lenguajes:** Rust, Python

**Entregable:** Comprobador temporal de trazas, reductor que preserva dependencias y paquete mínimo de reproducción

**Se apoya en:** [Agent Trace Debugger](agent-trace-debugger/), [Tool Call Firewall](tool-call-firewall/)

Hitos propuestos:

1. Normalizar los eventos y las dependencias causales declaradas
2. Comprobar reglas temporales acotadas
3. Minimizar los fallos sin romper los prerrequisitos
4. Exportar la violación reproducible más pequeña

**Límite de alcance:** La preservación causal depende de las dependencias registradas y del lenguaje de reglas admitido. Una traza mínima es relativa al reductor elegido y al oráculo de reproducción, no una prueba de minimalidad global.

<a id="transactional-workspace-patch-broker"></a>

### Transactional Workspace Patch Broker

Ayuda a los agentes de programación concurrentes a evitar sobrescribir los archivos de otros a mitad de un cambio de varios archivos. Vincula un paquete de parches con hashes de contenido, lo aplica a un espacio de trabajo privado y versionado, ejecuta las comprobaciones declaradas y publica cambiando un único puntero del espacio de trabajo. Exporta una API de transacciones con evidencia de conflictos y un diario de reversión explícito.

**Enfoque distinto:** Tiny Coding Agent enseña un bucle de programación; este proyecto hace explícitas la publicación y los conflictos cuando varios agentes producen cambios solapados en varios archivos.

**Primera demostración a construir:** Haz que dos workers locales propongan ediciones solapadas y muestra una publicación completa junto al conflicto de revisión del otro worker.

**Lenguajes:** Rust, TypeScript

**Entregable:** API de transacciones del espacio de trabajo, paquete de parches revisable y diario de conflictos y reversión

**Se apoya en:** [Tiny Coding Agent](tiny-coding-agent/), [Sandbox Policy Planner](sandbox-ladder/)

Hitos propuestos:

1. Vincular un parche de varios archivos con su revisión de entrada
2. Preparar las ediciones en un espacio de trabajo privado y versionado
3. Rechazar conflictos y ejecutar la validación declarada
4. Publicar un puntero del espacio de trabajo y registrar la reversión

**Límite de alcance:** La atomicidad se aplica al puntero versionado del espacio de trabajo y a los lectores que lo respetan. No afirmes que las escrituras arbitrarias de varios archivos en una copia de trabajo existente sean atómicas.
