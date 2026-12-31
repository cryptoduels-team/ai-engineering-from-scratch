# Mesa de trabajo de preguntas sobre CSV

Haz una pregunta a un CSV, inspecciona el SQL ejecutado y conserva un recibo de respuesta reproducible de solo lectura.

Terminas con una tabla de resultados HTML autónoma y un recibo JSON que contiene el SQL exacto y la huella del origen.

## Ejecuta la herramienta terminada

Desde la raíz del repositorio:

```bash
cd projects/csv-sql-question-workbench/solution
python3 cli.py sample.csv --question "sum units by region" --output output/report.html
```

La muestra está creada para este proyecto. Sustituye tu propia entrada por la misma CLI. No hace falta clave de modelo para la línea base. Consulta la ayuda del comando antes de habilitar un adaptador externo opcional.

## Constrúyelo tú mismo

Empieza con [configuración del entorno](../../phases/00-setup-and-tooling/01-dev-environment/docs/en.md) y [gestión de datos](../../phases/00-setup-and-tooling/09-data-management/docs/en.md). Deberías poder leer un objeto JSON, llamar a una función, ejecutar un comando de terminal e interpretar una prueba que falla antes de empezar.

```bash
python3 scripts/project_test.py csv-sql-question-workbench --init my-csv-sql-question-workbench
python3 scripts/project_test.py csv-sql-question-workbench --stage 1 --path my-csv-sql-question-workbench --strict
python3 scripts/project_test.py csv-sql-question-workbench --all --path my-csv-sql-question-workbench --strict --report completion.json
```

El espacio de trabajo nuevo falla a propósito hasta que implementes las funciones. La CLI, los archivos de entrada y los tipos públicos se proveen para que completar no exija copiar un punto de entrada de referencia. Recorre las etapas en orden:

1. [Importa una tabla sin tapar errores con suposiciones](stages/01-import-table/docs/en.md)
2. [Traduce una pregunta pequeña en un plan inspeccionable](stages/02-plan-question/docs/en.md)
3. [Ejecuta una propuesta dentro de un límite de solo lectura](stages/03-enforce-read-boundary/docs/en.md)
4. [Publica una respuesta que otro desarrollador pueda reproducir](stages/04-publish-receipt/docs/en.md)

## Reutiliza el artefacto

La CLI y las funciones importables consumen archivos locales ordinarios y devuelven salida estructurada. Conserva la identidad de la entrada y los metadatos explícitos de fallo al integrar con otro programa. La salida HTML no tiene scripts de terceros y se puede compartir tras inspeccionar los datos de origen incluidos.

## Verificación y alcance

```bash
python3 scripts/project_test.py csv-sql-question-workbench --all --solution --strict
```

El planificador sin conexión acepta una gramática de preguntas explícita y pequeña. El modelo real opcional propone SQL pero recibe solo el esquema y la pregunta. La autorización de SQLite sigue controlando la ejecución. La procedencia a nivel de código fuente no implica linaje inferido por fila de resultado.

El calificador valida los contratos deterministas suministrados. Un certificado de aprendiz es un registro de finalización autoinformado; no afirma verificación con proveedores en vivo ni certificación profesional. Lee el recibo JSON y prueba al menos una entrada nueva antes de tratar la herramienta como integrada.

Referencia principal: [callbacks de autorización de SQLite](https://www.sqlite.org/c3ref/set_authorizer.html).
