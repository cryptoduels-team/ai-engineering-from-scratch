# Reportero de revisiones de PR

Un artefacto local de revisión de parches que conserva la evidencia de líneas de Git y puede entrar en CI como SARIF.

Node 22.18+, Python 3 y Git solo para el modo --repo; contadores de diferencias unificadas, JSON, citas exactas de origen y escapado HTML. El núcleo usa la biblioteca estándar. El calificador revisa el espacio de trabajo que elijas; nunca completa el comportamiento que falta a partir de la solución de referencia.

## Construye y ejecuta tu versión

Desde la raíz del repositorio, inicializa una sola vez. Un espacio de trabajo nuevo falla a propósito.

```bash
python3 scripts/project_test.py pr-review-reporter --init learning-artifacts/pr-review-reporter
python3 scripts/project_test.py pr-review-reporter --stage 1 --path learning-artifacts/pr-review-reporter --strict
```

Implementa cada etapa y después ejecuta el calificador acumulativo y el controlador de entrada incluido:

```bash
python3 scripts/project_test.py pr-review-reporter --all --path learning-artifacts/pr-review-reporter --strict
cd learning-artifacts/pr-review-reporter
node cli.ts --diff samples/change.diff --output review.json --html review.html --sarif review.sarif
```

El controlador y las muestras sin conexión son andamiaje ya provisto. Sus importaciones resuelven contra tu implementación. Los tipos públicos de entrada y las firmas de las funciones viven en el espacio de trabajo inicial y en el [contrato de API](API.md).

## Inspecciona la referencia por separado

Desde la raíz del repositorio:

```bash
python3 scripts/project_test.py pr-review-reporter --all --solution --strict
cd projects/pr-review-reporter/solution
node cli.ts --diff samples/change.diff --output review.json --html review.html --sarif review.sarif
```

## Observa el cambio

El parche de muestra añade eval(input) en la línea 2 del archivo nuevo y un comentario en la línea 3. El informe conserva un candidato anclado, suprime el comentario y escribe ubicaciones JSON, HTML y SARIF coincidentes.

Edita una copia de la muestra y vuelve a ejecutar el comando. Conserva la entrada junto a la salida para que otra persona pueda reproducir el resultado; las muestras provistas son datos didácticos creados para este proyecto.

## Integración y límites

Usa --diff - para stdin, --repo /path --base REF --head REF para una diferencia de Git de solo lectura, o --candidates recorded-findings.json para validar los hallazgos de otro revisor contra el parche suministrado.

Cuatro detectores léxicos son candidatos de revisión reducidos, no un veredicto de explotación. Las diferencias binarias y combinadas quedan fuera del alcance. Las rutas de Git entrecomilladas se decodifican antes de validar el recorrido y el anclaje. No se publica ningún comentario remoto de PR.

## Etapas

1. [Recupera los números de línea del archivo nuevo](stages/01-diff-lines/docs/en.md)
2. [Genera candidatos de revisión reducidos](stages/02-inspect/docs/en.md)
3. [Verifica y fusiona hallazgos](stages/03-anchors/docs/en.md)
4. [Publica un informe local escapado](stages/04-report/docs/en.md)


## Referencias principales

[Formato de diferencias de Git](https://git-scm.com/docs/diff-format)
[Subproceso de Python y JSON](https://docs.python.org/3/library/json.html)

## Alimenta el panel

El Panel de revisión de código con múltiples agentes acepta este informe mediante --pr-report. Su adaptador conserva file, line y rule, convierte la severidad en un voto numérico y retiene diff_sha256. Suministra al panel la instantánea coincidente del código fuente del archivo nuevo; una instantánea desactualizada debería rechazar la cita importada.
