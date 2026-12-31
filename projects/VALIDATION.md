# Validación local de la ampliación de proyectos

Validado el 2026-10-09 en macOS arm64 con Python 3.12.14, Node 25.6.1, Go 1.26.0 y Rust 1.95.0. Todas las entradas descritas abajo fueron fixtures creados para el curso o entradas de prueba locales independientes. No se requirieron credenciales de modelos.

La [instantánea de validación del 2026-09-29](validation/2026-09-29.md) conserva evidencia anterior del catálogo, de SDK opcionales y de integraciones. Esas comprobaciones históricas son distintas de los resultados actuales de abajo.

## Alcance y resultados

El catálogo inicial tenía 48 proyectos listos y 52 planes. Este cambio implementa 26 de esos planes, exactamente la mitad, y agrega Sensitive Text Redaction Gate y Dataset Contract Gate. El catálogo resultante tiene **76 proyectos listos y 26 planes, 102 en total**.

- El calificador central completo en modo estricto aprobó los 76 proyectos y 308 etapas con 2.049 pruebas y sin omisiones. Una regresión posterior del diseño del glosario agregó una prueba; su ejecución focalizada de 25 pruebas pasó. La cobertura actual es de **2.050 pruebas aprobadas**, incluidas **668 en las 112 etapas nuevas**.
- Las 28 incorporaciones aprobaron su CLI y su demostración documentados, un escenario aparte con entrada propia y un consumidor del artefacto exportado. Los starters nuevos de la etapa uno fallaron como se esperaba. Las 48 demostraciones canónicas preexistentes también terminaron con éxito en copias aisladas con sus fixtures.
- Las 112 figuras nuevas de etapa se montaron en el sitio del curso compilado y cambiaron la salida calculada cuando se ejercitaron sus entradas.
- Las 23 incorporaciones que producen interfaces de navegador se sirvieron localmente y se inspeccionaron a 1280×800 y 390×844, en temas claro y oscuro. Se ejercitaron sus controles y las descargas aplicables. Las cinco restantes producen artefactos de CLI o JSON, que se ejecutaron y consumieron directamente.
- Pasaron las pruebas de datos de proyecto, certificados, runtime de figuras y figuras existentes: 62 pruebas. Las pruebas de copia de proyecto pasaron: 3 pruebas. Pasaron la compilación estricta de proyectos, la compilación del curso, la auditoría de lecciones, la auditoría de certificaciones y las comprobaciones de conteos del README.

Cada proyecto incluye GIF grabados de inicialización y calificación, y de salida, pósters PNG y recibos de grabación en su directorio `media/`. Las grabaciones de salida de navegador capturan la interfaz generada. Los proyectos solo de CLI capturan la salida de los comandos. Las rutas de repositorio y de Python específicas de la máquina en las grabaciones de terminal se normalizan; los resultados y tiempos registrados se conservan.

## Escenarios manuales

Los dos proyectos adicionales son Dataset Contract Gate y Sensitive Text Redaction Gate. Todas las demás filas completan una entrada existente de la hoja de ruta. Los totales de pruebas de abajo cuentan las últimas ejecuciones de etapa aprobadas.

| Proyecto | Lenguajes | Pruebas | Escenario local y evidencia del consumidor |
|---|---|---:|---|
| [API Tutorial Runner](api-tutorial-runner/) | TypeScript | 24 | Ejecutó HTTP real por loopback con aprobado, fallo y omisión, aceptó una corrección del navegador y luego reprodujo un tutorial corregido con entrada propia con los tres pasos aprobados. |
| [Bookmark Path Organizer](bookmark-path-organizer/) | TypeScript | 24 | Importó marcadores anidados independientes; reordenó la ruta de lectura del navegador, guardó el progreso de lectura y consumió ese JSON en una nueva ejecución de CLI. |
| [Catalog Record Linker](catalog-record-linker/) | Python | 20 | Resolvió un conflicto de título y año, conservó un registro sin coincidencia y consumió una tabla cruzada de tres filas en dos entidades que preservan su origen. |
| [Chart Storyboard Builder](chart-storyboard-builder/) | Python | 20 | Conservó un mes ausente y valores negativos; analizó los SVG como XML y reprodujo ambos gráficos desde las especificaciones exportadas. Los gráficos móviles conservan etiquetas legibles dentro de regiones con desplazamiento. |
| [Community Learning Path Finder](community-learning-path-finder/) | Python | 20 | Seleccionó una ruta de prerrequisitos dentro del presupuesto, expuso un prerrequisito faltante y reimportó la finalización para reducir el tiempo restante. |
| [Configuration Drift Explainer](configuration-drift-explainer/) | Go | 21 | Ejecutó configuración por capas a través de la CLI, consumió el informe de deriva y comprobó precedencia, valores ausentes y exportaciones censuradas. |
| [CSV Repair Workbench](csv-repair-workbench/) | Python | 20 | Normalizó etiquetas independientes, revisó una fecha ambigua, analizó el CSV limpio y reprodujo la receta exportada sobre una segunda tabla. |
| [Database Migration Rehearsal](database-migration-rehearsal/) | Python | 20 | Verificó que la base de datos de origen permaneciera idéntica byte a byte; los cambios de índice reversibles pasaron y la corrupción de contenido con igual número de filas falló. |
| [Dataset Contract Gate](dataset-contract-gate/) | Python | 27 | Suministró filas independientes con un booleano en un campo entero e IDs duplicados. La CLI salió con 1; consumidores independientes encontraron una fila aceptada y tres en cuarentena. |
| [Decision Tradeoff Explorer](decision-tradeoff-explorer/) | TypeScript | 28 | Cambió pesos en el navegador, exportó un escenario elegido y consumió el JSON. Pesos finitos extremos e IDs de criterio con nombres de prototipo tienen cobertura de regresión. |
| [Diagram Reading Companion](diagram-reading-companion/) | TypeScript | 25 | Navegó por nodos SVG, editó una explicación, aprobó el orden y reimportó la exportación del navegador. Se comprobaron colisiones de nombres de control en SVG con entrada propia. |
| [Download Folder Sort Desk](download-folder-sort-desk/) | Python | 21 | Los nombres anidados con conflicto de mayúsculas recibieron destinos únicos. Los bytes duplicados siguieron siendo explícitos; cambiar los bytes de origen invalidó una aprobación anterior. |
| [Field Notes Map Builder](field-notes-map-builder/) | TypeScript | 24 | Agrupó coordenadas independientes de línea de fecha usando evidencia de distancia; revisó un grupo en el navegador y consumió GeoJSON sin perder observaciones. |
| [Glossary Hovercard Publisher](glossary-hovercard-publisher/) | TypeScript | 25 | Publicó un glosario independiente, abrió los controles de definición en línea y analizó el JSON de glosario exportado. Las anotaciones en línea conservan la estructura válida de párrafos y énfasis. |
| [Hedged Request Lab](hedged-request-lab/) | Go | 21 | Ejecutó GET de referencia y duplicados retardados contra endpoints reales de loopback; consumió de forma independiente los recibos de latencia y de trabajo del servicio, incluido el trabajo después de la cancelación. |
| [Infrastructure Plan Explainer](infrastructure-plan-explainer/) | Python | 20 | Resolvió referencias anidadas de módulos e instancias, conservó endpoints desconocidos y verificó que los secretos y las variables sin procesar estuvieran ausentes de las exportaciones. |
| [Kubernetes Event Storyboard](kubernetes-event-storyboard/) | Go, TypeScript | 27 | Unió instantáneas de Event y de carga de trabajo por UID, conservó la incertidumbre de revisión, filtró eventos Warning en el navegador y consumió el JSON de contexto censurado. |
| [Log Volume Reduction Lab](log-volume-reduction-lab/) | Rust, Python | 29 | Ejecutó el reductor de Rust compilado sobre registros suministrados y consumió su salida en Python; comprobó la evidencia de error conservada y la contabilidad de bytes y conteos. |
| [Plain Language Rewrite Desk](plain-language-rewrite-desk/) | TypeScript | 24 | Aceptó una propuesta del navegador y conservó otro párrafo original; reimportó las decisiones y consumió Markdown con los hechos registrados preservados. |
| [Retry Storm Lab](retry-storm-lab/) | Go, TypeScript | 26 | Ejercitó la reproducción determinista y HTTP real por loopback. El presupuesto compartido de reintentos limitó 20 clientes a 32 llamadas totales; políticas de CLI separadas expusieron distintos compromisos entre recuperación y carga. |
| [Sensitive Text Redaction Gate](sensitive-text-redaction-gate/) | Python | 30 | Usó JSONL independiente con un correo electrónico, IPv4 con puntuación, literal y Unicode. Se eliminaron tres tramos; los consumidores de JSONL y de recibos no encontraron coincidencias originales en el HTML. |
| [Service Ownership Navigator](service-ownership-navigator/) | TypeScript | 24 | Consultó rutas independientes, expuso evidencia de conflictos de propiedad, filtró el directorio en el navegador y analizó el paquete de traspaso descargado. |
| [Signed Webhook Inbox](signed-webhook-inbox/) | Go | 26 | Usó un productor HMAC independiente en Python contra el receptor, reinició su proceso, verificó el comportamiento ante entregas duplicadas o conflictivas y consumió un recibo de reproducción. La demostración canónica también pasó dos veces. |
| [Streaming Answer Recovery](streaming-answer-recovery/) | TypeScript, Go | 32 | Recuperó un flujo interrumpido del navegador de Caf a Café con cuatro eventos aceptados, reprodujo su traza descargada en Node y comprobó la cancelación explícita. |
| [Subtitle Localization Desk](subtitle-localization-desk/) | Python | 22 | Retuvo el WebVTT hasta la aprobación, aplicó traducciones revisadas e hizo un viaje de ida y vuelta de IDs, tiempos y ajustes de las señales. Se rechaza la inyección de un bloque de señales con solo espacios. |
| [UI String Localization Workbench](ui-string-localization-workbench/) | TypeScript | 24 | Cambió variables de vista previa, aprobó una propuesta válida, rechazó una discrepancia de marcador de posición y reimportó la exportación del navegador en un catálogo de localización de una clave. |
| [Vocabulary Autocomplete Pad](vocabulary-autocomplete-pad/) | TypeScript | 24 | Aceptó una sugerencia real del navegador, exportó su modelo y lo reutilizó en otra entrada de CLI. Un texto independiente comprobó el comportamiento de tokens e historial. |
| [Workshop Materials Planner](workshop-materials-planner/) | Python | 20 | Verificó la conversión de pulgadas a centímetros y una escasez de 23.80 cm; conservó una conversión desconocida. Los cambios de participantes en el navegador se exportaron y los consumió la CLI. |

## Reproducir las comprobaciones

Desde la raíz del repositorio, con los conjuntos de herramientas de lenguaje documentados instalados:

```bash
python3 scripts/project_test.py --all --solution --strict --report project-results.json
node --test site/test_projects_data.js site/test_project_certificates.js site/test_project_figure_runtime.js site/test_dataset_project_figures.js site/test_budget_project_figures.js
node --test site/test_project_copy.js
node site/build.js
node site/build-projects.js --strict
python3 scripts/audit_lessons.py
python3 scripts/audit_certifications.py
python3 scripts/check_readme_counts.py
```

Cada README de proyecto indica su comando con entrada propia y sus nombres de archivo de salida. Sirve el HTML generado por localhost para las comprobaciones en navegador. Los fixtures de HTTP, SSE y webhook necesitan permiso para escuchar en loopback. El calificador raíz no habilita las comparaciones opcionales con frameworks salvo que se soliciten.

## Límites

Estas comprobaciones establecen el comportamiento local del núcleo. No establecen compatibilidad con Windows, el estado de la CI remota, el comportamiento de proveedores de modelos en vivo, una integración real con un clúster de Kubernetes ni capacidad de producción. Los resultados de tiempos describen fixtures locales controlados. Los formatos de firma de webhook y de contrato de conjuntos de datos son contratos didácticos creados explícitamente, no afirmaciones de compatibilidad con un proveedor o una especificación de la industria. El redactor cubre solo sus patrones y literales documentados.

Los informes de la solución de referencia no califican para certificados de aprendiz. La validación local y el despliegue público son cosas distintas: revisa las comprobaciones del PR y la vista previa antes de fusionar.
