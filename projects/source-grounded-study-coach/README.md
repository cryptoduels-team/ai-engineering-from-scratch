# Entrenador de estudio basado en fuentes

Construye preguntas de práctica con evidencia de origen y un calendario de repaso visible.

Construyes una página de práctica autónoma con revelación de respuestas y progress.json con tarjetas pendientes y estado de calendario reproducible. Entradas: un mazo JSON con pasajes de origen, preguntas creadas para este proyecto, respuestas aceptadas y desplazamientos de evidencia, más eventos de intento con fecha.

## Antes de empezar

Node.js 22.18 o posterior. El núcleo requerido usa la biblioteca estándar y se ejecuta sin conexión. TypeScript usa un conjunto de tipos de datos explícitos para la validación del mazo, el procesamiento de eventos y una vista HTML de práctica portable.

- Escribe funciones, arreglos y tipos de objeto en TypeScript.
- Lee JSON de archivos locales y maneja los errores lanzados.
- Entiende que hacer coincidir una cadena de respuesta no establece comprensión semántica.

## Constrúyelo

```bash
python3 scripts/project_test.py source-grounded-study-coach --init my-source-grounded-study-coach
python3 scripts/project_test.py source-grounded-study-coach --stage 1 --path my-source-grounded-study-coach
python3 scripts/project_test.py source-grounded-study-coach --all --solution --strict
```

El primer comando crea un espacio de trabajo incompleto a propósito. Las etapas posteriores extienden el mismo archivo fuente; sus pruebas incluyen entradas reservadas nuevas. Las aprobaciones de la solución de referencia verifican los ejemplos y no otorgan un certificado de aprendiz.

## Úsalo

```bash
cd projects/source-grounded-study-coach/solution
node --experimental-strip-types main.ts --deck ./fixtures/deck.json --attempts ./fixtures/attempts.json --initial-date 2026-09-01 --date 2026-09-03 --out ./study-output
```

Abre localmente el index.html resultante. Escribe una respuesta, revela su evidencia y selecciona Check and record my answer. Descarga el JSON de intentos para conservar la respuesta escrita real junto con los eventos previos. Volver a registrar una tarjeta actualiza un intento nuevo en esa sesión de página; recargar antes de descargar lo descarta. El navegador muestra la fecha de próximo repaso de inmediato con la misma política determinista.

Vuelve a ejecutar el planificador con el archivo descargado:

```bash
node --experimental-strip-types main.ts --deck ./fixtures/deck.json --attempts ./attempts.json --initial-date 2026-09-01 --date 2026-09-03 --out ./next-study-output
```

Usa la fecha de revisión seleccionada en la página para --date. Todo el procesamiento del navegador permanece local. Copia el HTML y el JSON a tu propio flujo de trabajo, o importa las funciones nombradas desde main. La demostración incluida ejecuta la misma implementación sobre fixtures originales:

```bash
node --experimental-strip-types demo.ts
```

## Etapas

1. [Da a cada respuesta una ubicación de origen](stages/01-ground-the-deck/docs/en.md)
2. [Devuelve retroalimentación que muestra su fuente](stages/02-grade-with-evidence/docs/en.md)
3. [Reproduce los intentos en un calendario visible](stages/03-schedule-review/docs/en.md)
4. [Haz que la lectura sirva como página de práctica](stages/04-export-practice/docs/en.md)

## Qué establece el resultado

El núcleo usa preguntas creadas para este proyecto y coincidencia exacta de respuestas normalizadas. No juzga ensayos arbitrarios ni infiere comprensión. Los intervalos de repaso son una política didáctica determinista, no una afirmación de resultados de aprendizaje validada empíricamente. Los desplazamientos del origen usan unidades de código UTF-16 de JavaScript.

Opcional: añade --provider-url http://127.0.0.1:1234/v1/chat/completions --model YOUR_MODEL. STUDY_MODEL_API_KEY suministra la autenticación si hace falta. El endpoint recibe el primer pasaje de origen y debe devolver una cita textual y una respuesta. La propuesta se escribe por separado en card-proposal.json para revisión y nunca se añade en silencio al mazo.

Las pruebas de proveedor usan respuestas controladas o HTTP de loopback. Verifican los contratos de solicitud y respuesta, no la calidad de un modelo ni la disponibilidad de un servicio en vivo. Ninguna conexión de cuenta, mensaje saliente, tarea recurrente ni despliegue en la nube se configura en este proyecto.

## Hazlo tuyo

Sustituye los fixtures creados para este proyecto por una exportación pequeña de tu flujo de trabajo y escribe el resultado esperado antes de ejecutarlo. Conserva un segundo conjunto de ejemplos para la evaluación. Una demostración útil de antes y después debe mostrar la entrada, la evidencia intermedia inspeccionable y la salida portable; no debe sustituir un resultado medido por una afirmación de popularidad.

## Referencia principal

[Documentación oficial de la API](https://nodejs.org/api/typescript.html). Todo el código del proyecto, la prosa de la lección y los fixtures son originales.
