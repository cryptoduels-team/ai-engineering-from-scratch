# Probador de regresiones de prompts

Un kit de revisión de cambios de prompt que identifica exactamente qué compromisos con el usuario se rompieron.

Orchard debe devolver JSON y conservar un localizador de fuente. Mantén `format-json` y `source-link` como ids de caso distintos: son promesas separadas para quien llama. La casete calcula el hash de toda la lista de casos, incluidos los prompts y las comprobaciones, antes de comparar ejecuciones.

## Empieza con un espacio de trabajo de aprendizaje

[Salidas estructuradas](../../phases/11-llm-engineering/03-structured-outputs/docs/en.md), [Evaluación de modelos](../../phases/02-ml-fundamentals/09-model-evaluation/docs/en.md). Base del lenguaje: [Estructuras de datos de Python](https://docs.python.org/3/tutorial/datastructures.html).

Usa Python 3.10+ y su biblioteca estándar. Se requiere POSIX donde el proyecto usa bloqueos de archivo o supervisión de grupos de procesos.

```bash
python3 scripts/project_test.py prompt-regression-tester --init learning-artifacts/prompt-regression-tester
python3 scripts/project_test.py prompt-regression-tester --stage 1 --path learning-artifacts/prompt-regression-tester
```

## Ruta de construcción

1. [Valida los casos antes de puntuar](stages/01-validate-cases/docs/en.md)
2. [Puntúa salidas grabadas sin un modelo](stages/02-score-recordings/docs/en.md)
3. [Compara los mismos casos entre revisiones](stages/03-pair-revisions/docs/en.md)
4. [Condiciona las publicaciones a tolerancias explícitas](stages/04-gate-releases/docs/en.md)

## Ejecuta con tus propias entradas

Después de completar las etapas, estos comandos ejecutan el código de tu espacio de trabajo sobre los ejemplos originales de Orchard. Reemplaza las rutas de muestra por tus propios archivos.

```bash
python3 learning-artifacts/prompt-regression-tester/cli.py projects/prompt-regression-tester/examples/cases.json projects/prompt-regression-tester/examples/baseline.json projects/prompt-regression-tester/examples/candidate.json --out prompt-diff.json --markdown prompt-diff.md
```

Para inspeccionar primero la referencia completa, reemplaza `learning-artifacts/prompt-regression-tester` por `projects/prompt-regression-tester/solution` en el mismo comando. Los resultados JSON usan `schema_version: 1`; las rutas y los ejemplos de argumentos son explícitos para que otra herramienta pueda consumirlos.

## Límite de integración

Las grabaciones provistas son fixtures creados para este proyecto. La herramienta compara respuestas grabadas; no llama a un modelo ni establece corrección semántica. Los archivos JSON de casos y respuestas son la interfaz pública. Una puerta bloqueada sale con código 1.

```bash
python3 scripts/project_test.py prompt-regression-tester --all --solution --strict
python3 scripts/project_test.py prompt-regression-tester --all --path learning-artifacts/prompt-regression-tester --strict
```

El primer comando comprueba la referencia. El segundo comprueba tu implementación. Los ejemplos y pruebas publicados son evidencia de regresión, no una certificación de producción ni un benchmark no visto.

## Referencias principales

- [Referencia del mecanismo y de la API](https://docs.python.org/3/library/difflib.html)

Cada grabación vincula casos de prueba estables mediante `case_sha256` y registra el `prompt_template` exacto con `template_sha256`. Las revisiones de plantilla pueden diferir; cambiar las tareas probadas exige grabaciones nuevas. Las respuestas incluidas están marcadas como `authored_fixture`, no como mediciones de proveedor.
