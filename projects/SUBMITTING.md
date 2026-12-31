# Enviar un proyecto

Construye un artefacto que alguien pueda usar al terminar el curso. Enséñalo mediante cuatro a ocho etapas y haz que toda la ruta de referencia se ejecute sin conexión y sin claves de API. Consulta [AUTHORING.md](AUTHORING.md) para los contratos exactos de manifiesto, ejecutor, figura, demostración y evidencia de finalización.

## Elige un resultado útil

Los buenos proyectos entregan un generador de informes, un índice de evidencia, un validador de habilidades, un servicio de memoria, una herramienta de flujo de trabajo, un servidor de protocolo o un banco de evaluación. Acota el alcance con honestidad. Un backend de fixtures enseña un protocolo de escritorio; etiquétalo con claridad en lugar de describirlo como una integración con el sistema operativo.

Los proyectos deben usar implementaciones y lecciones originales. Cita documentación oficial, especificaciones y papers de investigación para los hechos técnicos. Evita el raspado de datos personales, la elusión de controles de seguridad o una llamada a un modelo alojado sin ejercicio de ingeniería sustantivo.

## Crea el proyecto

```bash
cp -R projects/_template projects/your-project-id
```

Usa un ID en minúscula y con guiones que coincida con el directorio. Establece `source` en `community` y conserva tu nombre y tu identificador de GitHub en `author`. Mantén `status` como `draft` mientras desarrollas las etapas. El catálogo preserva la autoría y nunca promueve borradores automáticamente.

La plantilla tiene una pequeña etapa de Python para demostrar el contrato. Amplíala a cuatro u ocho etapas y reemplaza el ejemplo con tu propio artefacto. Python, TypeScript, Rust y Go usan ejecutores de biblioteca estándar. Los proyectos mixtos declaran el ejecutor real de cada etapa. Incluye todos los módulos y fixtures que necesite un espacio de trabajo nuevo del aprendiz.

## Enseña y verifica cada etapa

Explica el comportamiento útil, el invariante que lo rige, un ejemplo resuelto, las firmas exactas de las funciones públicas, los errores y un comando que el aprendiz pueda copiar. Cada etapa necesita cinco pruebas significativas, un caso de fallo, un starter que falle con claridad y una figura de mecanismo original registrada. Las pruebas deben cargar el espacio de trabajo del aprendiz, nunca importar en silencio la solución incluida en el repositorio.

Los starters posteriores agregan archivos sin sobrescribir el trabajo anterior. El inicializador conserva los archivos existentes, incluidas las implementaciones del aprendiz, salvo que este pase `--force` de forma explícita. Incluye una prueba o un conjunto de datos reservado, un resultado de evaluación medido y estados finales nombrados para bucles y presupuestos.

## Demuestra el artefacto

Declara un comando argv que termine bajo `demo`, por ejemplo `{"command":["python3","demo.py"],"cwd":"solution"}`. Graba la salida real y confirma el GIF o video junto con su póster en el directorio `media/` del proyecto. Declara esas rutas relativas en `demos`. El sitio agrupa lecciones y grabaciones con su compilación, de modo que una vista previa no dependa de archivos no publicados en main de GitHub.

## Valida y envía

```bash
python3 scripts/project_test.py your-project-id --all --solution --strict
python3 scripts/project_test.py your-project-id --init /tmp/your-project-check
python3 scripts/project_test.py your-project-id --stage 1 --path /tmp/your-project-check
node --test site/test_projects_data.js
node site/build-projects.js --strict
```

La solución de referencia debe aprobar todas las etapas sin pruebas omitidas. El starter nuevo debe fallar con un mensaje de implementación accionable. El modo estricto rechaza runtimes ausentes, suites vacías, pruebas omitidas, figuras ausentes y grabaciones faltantes. No confirmes los archivos generados `site/projects-data.js` ni `site/project-content/`.

Abre una solicitud de extracción desde una rama de funcionalidad. Un mantenedor revisa las lecciones originales, prueba el artefacto de referencia, recorre las primeras etapas como aprendiz y comprueba el proyecto renderizado en el sitio web. Los certificados de finalización usan informes completos de calificación del aprendiz; los resultados de la solución de referencia y las casillas manuales no establecen finalización.
