# Contrato de autoría de proyectos

Cada proyecto enseña un artefacto útil mediante cuatro a ocho etapas incrementales. Cada etapa agrega un comportamiento distinto, explica un ejemplo concreto y pone a prueba la implementación del aprendiz. Las soluciones de referencia y las demostraciones se ejecutan sin conexión usando bibliotecas estándar. Un simulador de políticas debe identificarse como simulador; nunca afirme que ofrece aislamiento del sistema operativo.

## Proyectos planificados

Mantén las ideas aún no implementadas en `projects/roadmap.json`, bajo `planned`. Asigna a cada una un `id`, `title`, `level`, `languages`, `source`, `tagline`, `summary`, un `output` concreto, cuatro `milestones` propuestos e IDs de `prerequisiteProjects`. Agrega `distinctFrom` y `firstDemo` para explicar su enfoque didáctico independiente. Un plan inicial puede no tener proyecto prerrequisito. Los enlaces de prerrequisitos planificados deben resolverse y no deben formar ciclos.

Mantén los resúmenes legibles de [ROADMAP.md](ROADMAP.md) alineados con esos metadatos. Usa `status: "planned"`; no crees implementaciones de referencia vacías ni afirmes que están completados. Cuando un proyecto real cumpla el contrato de preparación, su manifiesto de listo reemplaza a la tarjeta planificada en el catálogo compilado.

## Archivos y metadatos

`projects/<id>/project.json` es dueño de los metadatos del catálogo. `id` coincide con el directorio y usa palabras en minúscula separadas por guiones. Los campos obligatorios son `title`, `tagline`, `summary`, `level` (1 a 5), `hours`, `languages`, `status` (`draft` o `ready`), `source` (`core` o `community`) y un arreglo `stages` no vacío. Los IDs de etapa son únicos. README, solución, documentación de cada etapa, pruebas y archivos iniciales deben existir antes de aceptar `ready`. Los proyectos en borrador nunca aparecen como listos.

```json
{
  "id": "example-project",
  "title": "Example Project",
  "tagline": "A concrete useful artifact.",
  "summary": "What you build and how you verify it.",
  "level": 2,
  "hours": 8,
  "languages": ["Python", "TypeScript"],
  "status": "draft",
  "source": "community",
  "author": {"name": "Your Name", "github": "your-handle"},
  "demo": {"command": ["python3", "demo.py"], "cwd": "solution"},
  "stages": [
    {
      "id": "01-first-stage",
      "title": "First stage",
      "summary": "One specific new capability.",
      "hours": 2,
      "difficulty": "starter",
      "concepts": ["input validation"],
      "language": "python",
      "timeout": 60
    }
  ]
}
```

Cada etapa vive en `stages/<stage-id>/`, con `docs/en.md`, `starter/` y `tests/`. La implementación de referencia acumulativa vive en `solution/`. Las rutas de los archivos iniciales son relativas al espacio de trabajo del aprendiz. La inicialización copia todos los archivos regulares, incluidos `.rs`, `.ts`, `.go`, fixtures y archivos de módulo. Conserva los archivos existentes salvo que se indique `--force` de forma explícita. Evita repetir archivos fuente en evolución en los starters posteriores: el andamiaje debe acumularse sin sobrescribir el trabajo del aprendiz.

## Ejecutores de calificación

Cada etapa declara `language`: `python`, `typescript`, `rust` o `go`. Las etapas mixtas usan `language: "rust+python"` más `runners: [{"language":"rust"},{"language":"python"}]`. El calificador establece `PROJECT_WORKSPACE`, `PROJECT_ROOT` y `PROJECT_STAGE` con rutas absolutas para cada ejecutor, y antepone el espacio de trabajo a `PYTHONPATH`.

- Python descubre `tests/test_*.py` con `unittest`. Importa el paquete del aprendiz de la forma habitual.
- TypeScript usa Node 22.18 o posterior, `--experimental-strip-types` y `node --test` con `tests/*.test.ts` o `tests/*.test.mjs`. Importa el archivo del aprendiz con `pathToFileURL(path.join(process.env.PROJECT_WORKSPACE, 'main.ts'))`. Usa sintaxis de TypeScript borrable.
- Rust compila cada `tests/*.rs` por separado con `rustc --edition 2021 --test` y luego ejecuta el binario. Importa el código del aprendiz con `include!(concat!(env!("PROJECT_WORKSPACE"), "/main.rs"));`, normalmente dentro de un módulo. No se requiere dependencia de Cargo.
- Go copia el espacio de trabajo y los `tests/*.go` de la etapa a un directorio temporal y ejecuta `go test -json ./...`. Incluye `go.mod` para espacios de trabajo modulares; sin él, el ejecutor usa `GO111MODULE=off`. Las rutas de pruebas de la etapa relativas a `tests/` se conservan en el espacio de trabajo temporal.

Un ejecutor único explícito es un arreglo de argv: `"runner": ["node", "--experimental-strip-types", "--test", "{tests}/stage.test.ts"]`. Varios ejecutores usan `"runners": [{"language":"python","argv":["python3","-m","unittest","discover","-s","{tests}"]}]`. Las sustituciones admitidas son `{workspace}`, `{project}`, `{stage}` y `{tests}`. Los comandos se ejecutan sin shell. Los ejecutores personalizados deben emitir el resumen estándar del runner de pruebas del lenguaje seleccionado; un código de salida cero sin pruebas es un fallo.

`requires: ["rustc"]` opcional enumera los prerrequisitos ejecutables. La configuración del ejecutor hereda `requires` y `timeout` de la etapa (en segundos, positivo, máximo 600). Las herramientas ausentes producen `skip`; la calificación normal puede continuar con código de salida cero, pero `--strict` hace que cualquier omisión haga fallar el comando. Las omisiones a nivel de prueba siempre impiden obtener evidencia de finalización. Los tiempos de espera agotados y las pruebas fallidas hacen fallar el comando. La detección de herramientas, los recuentos de pruebas, las pruebas omitidas y el estado de cada ejecutor se escriben en el informe.

## Comandos y evidencia de finalización

```bash
python3 scripts/project_test.py example-project --init /tmp/example-work
python3 scripts/project_test.py example-project --stage 2 --path /tmp/example-work
python3 scripts/project_test.py example-project --all --solution --strict
python3 scripts/project_test.py --all --solution --strict
python3 scripts/project_test.py example-project --all --path /tmp/example-work --strict --report /tmp/example-result.json
```

`--stage N` verifica las etapas 1 a N; `--only` verifica solo la etapa seleccionada. `--all` sin proyecto verifica todos los proyectos publicados como listos. Un informe JSON tiene `schemaVersion: 1`, `generatedAt`, `projects` y un `certificateEligible` agregado. Cada proyecto contiene `id`, `title`, `mode`, `manifestHash`, `selectedStages`, `stages`, `allStagesPassed` y `certificateEligible`. Cada etapa contiene `id`, `number`, `language`, `status` (`pass`, `fail` o `skip`), `tests`, `skippedTests`, `durationMs`, `reason` y `runners`.

Un aprendiz es elegible solo cuando todas las etapas declaradas se ejecutaron y pasaron al menos una prueba sin ninguna prueba omitida. Las ejecuciones de la solución de referencia, los runtimes ausentes, las selecciones parciales y las etapas fallidas nunca otorgan un certificado. Esta es evidencia local y autodeclarada, no una identidad criptográfica ni un sistema antifraude.

## Documentación, figuras y demostraciones

Cada lección explica qué construyes, por qué importa, un ejemplo resuelto, los contratos exactos de las funciones, los comandos de prueba, los casos de fallo y las extensiones. Incluye un mecanismo registrado en un cercado `figure`. Usa un proveedor de figuras SVG original en `site/figures/projects/<id>.js`, que llama a `window.AIFSProjectFigures.register('pj-<id>-1', {title, steps: [{label, detail}], caption})`. Cada figura debe explicar el mecanismo específico de la etapa y sus transiciones de estado. Da a los aprendices entradas editables y valores intermedios calculados; una fila de cajas que solo cambia su etiqueta resaltada no basta.

Agrega un `lab` al registro para un mecanismo calculado:

```javascript
lab: {
  controls: [
    {key: 'events', label: 'Completed events', type: 'range', value: 3, min: 0, max: 10, step: 1}
  ],
  calculate(values, stepIndex) {
    return {
      summary: values.events + ' receipts remain available for inspection.',
      metrics: [{label: 'Receipts', value: values.events}],
      bars: [{label: 'Completed events', value: values.events, max: 10}]
    };
  }
}
```

Los controles admiten `range`, `number`, `text`, `select` y `checkbox`. Las opciones de `select` contienen `value` y `label`. Los cálculos también pueden devolver `columns` y `rows` para una tabla de evidencia. El runtime compartido valida las entradas numéricas finitas, escapa el texto mostrado, preserva el foco y ofrece reinicio. Usa cálculos específicos del dominio que concuerden con el contrato enseñado. Los proveedores SVG personalizados existentes pueden llamar a `window.AIFSProjectFigures.mountLab(host, lab)` sin reemplazar su animación.

El campo opcional `figure` de la etapa identifica un mecanismo registrado. El compilador también extrae figuras de la documentación y emite `figures` y `figureScripts`. Los IDs de figura desconocidos hacen fallar una compilación de listo. Los metadatos de demostración usan un `command` de argv y un `cwd` relativo al proyecto, habitualmente `solution`. Los campos opcionales `path`, `poster` o `video` remiten a archivos dentro del proyecto. Las demostraciones terminan y muestran salida real. Se rechazan el recorrido de rutas y las escapes por enlaces simbólicos.

## Comprobaciones de publicación

Escribe al menos cinco pruebas significativas por etapa: entradas ordinarias, límites, entradas mal formadas y un caso de fallo o adversarial. Mantén un caso reservado separado de los fixtures de demostración. Prueba contratos observables, no copias del algoritmo de referencia. Todos los lenguajes anunciados deben ejercitar código real de implementación. Cita especificaciones y documentación oficiales vigentes para los protocolos, con prosa de lección original y código original.

Exige un comando documentado que acepte la entrada propia del aprendiz y componga las funciones enseñadas. Una demostración con valores fijos no basta para establecer una herramienta reutilizable. Nombra el esquema de salida, el comando de integración y el alcance de cualquier adaptador en vivo. Confirma que un artefacto exportado puede consumirse en su paso siguiente previsto, incluidos archivos de aprobación o progreso descargados desde una interfaz HTML.

Las pruebas de etapa deben depender solo del comportamiento ya enseñado o del andamiaje provisto explícitamente. Mantén firmas de función precisas en los starters, explica cada prerrequisito oculto y muestra una entrada resuelta completa con sus valores intermedios. Un principiante debería poder localizar un fallo sin adivinar la forma de retorno prevista.

Ejecuta la solución con `--all --solution --strict`, inicializa un espacio de trabajo nuevo y confirma que su primera etapa falla con claridad. Ejecuta `node --test site/test_projects_data.js site/test_project_certificates.js` y `node site/build-projects.js --strict` antes de la revisión. Inspecciona la página servida en Chromium a anchos de escritorio y móvil, en ambos temas. Comprueba que los controles cambian la salida calculada y que las grabaciones coinciden con los comandos actuales. Las grabaciones de salida HTML deben mostrar la interfaz generada real y sus interacciones con la evidencia. El archivo generado `site/projects-data.js` no se confirma en el repositorio. Las contribuciones de la comunidad conservan su atribución de autoría y se revisan mediante una solicitud de extracción.

## Comparaciones opcionales con frameworks

Una etapa puede agregar una comparación opcional con un SDK sin hacer que el núcleo offline dependa de un framework:

```json
{
  "runners": [
    {"language": "python"},
    {
      "language": "python",
      "optional": true,
      "requires": ["python:google.adk"],
      "argv": ["{python}", "-m", "unittest", "discover", "-s", "{stage}/tests-framework", "-p", "test_framework.py"]
    }
  ]
}
```

`{python}` usa el intérprete actual del calificador. Las declaraciones de dependencias aceptan nombres de ejecutables, `python:module.name` y `node:package-name`. Las sondas de Python y Node resuelven las ubicaciones de los paquetes sin importar la dependencia. Los paquetes ausentes producen `skip` con una sugerencia de instalación; los autores documentan por separado las versiones de dependencias fijadas y admitidas, porque los nombres de importación y los nombres de distribución pueden diferir.

Ejecuta `--optional` para incluir estos ejecutores. `--optional --strict` falla ante una dependencia ausente. La evidencia de finalización por defecto cubre solo el núcleo offline obligatorio; no afirma dominio del framework. Si se seleccionan ejecutores opcionales, sus fallos u omisiones también impiden la finalización. Mantén las pruebas opcionales del instructor en `tests-framework/` de la etapa, separadas de las `tests/` del núcleo, e importa el código de implementación del aprendiz desde `PROJECT_WORKSPACE`.
