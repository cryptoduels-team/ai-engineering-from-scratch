# Mesa de revisión de extracción de documentos

Extrae campos estructurados de un documento de texto, inspecciona los tramos exactos de origen y aprueba los valores ambiguos antes de exportar.

Terminas con una mesa de revisión HTML local que descarga decisiones de aprobación vinculadas al origen y un mapa de valores JSON aprobado.

## Ejecuta la herramienta terminada

Desde la raíz del repositorio:

```bash
cd projects/document-extraction-desk/solution
python3 cli.py sample.txt --schema schema.json --output output/review.html
```

La muestra está creada para este proyecto. Sustituye tu propia entrada por la misma CLI. No hace falta clave de modelo para la línea base. Consulta la ayuda del comando antes de habilitar un adaptador externo opcional.

## Constrúyelo tú mismo

Empieza con [configuración del entorno](../../phases/00-setup-and-tooling/01-dev-environment/docs/en.md) y [gestión de datos](../../phases/00-setup-and-tooling/09-data-management/docs/en.md). Deberías poder leer un objeto JSON, llamar a una función, ejecutar un comando de terminal e interpretar una prueba que falla antes de empezar.

```bash
python3 scripts/project_test.py document-extraction-desk --init my-document-extraction-desk
python3 scripts/project_test.py document-extraction-desk --stage 1 --path my-document-extraction-desk --strict
python3 scripts/project_test.py document-extraction-desk --all --path my-document-extraction-desk --strict --report completion.json
```

El espacio de trabajo nuevo falla a propósito hasta que implementes las funciones. La CLI, los archivos de entrada y los tipos públicos se proveen para que completar no exija copiar un punto de entrada de referencia. Recorre las etapas en orden:

1. [Define los campos antes de extraer valores](stages/01-define-fields/docs/en.md)
2. [Extrae candidatos sin perder su evidencia](stages/02-retain-source-spans/docs/en.md)
3. [Ata la aprobación a una versión del documento](stages/03-review-and-approve/docs/en.md)
4. [Muestra la evidencia y exporta los valores revisados](stages/04-export-review-desk/docs/en.md)

## Reutiliza el artefacto

La CLI y las funciones importables consumen archivos locales ordinarios y devuelven salida estructurada. Conserva la identidad de la entrada y los metadatos explícitos de fallo al integrar con otro programa. La salida HTML no tiene scripts de terceros y se puede compartir tras inspeccionar los datos de origen incluidos.

## Verificación y alcance

```bash
python3 scripts/project_test.py document-extraction-desk --all --solution --strict
```

El núcleo consume texto UTF-8 y campos etiquetados explícitamente; no afirma hacer OCR ni análisis de PDF. Los adaptadores externos de OCR o de modelo pueden ofrecer propuestas mediante --proposals, pero se comprueba cada cita y cada desplazamiento. Una procedencia correcta por sí sola no establece el significado correcto del campo.

El calificador valida los contratos deterministas suministrados. Un certificado de aprendiz es un registro de finalización autoinformado; no afirma verificación con proveedores en vivo ni certificación profesional. Lee el recibo JSON y prueba al menos una entrada nueva antes de tratar la herramienta como integrada.

Referencia principal: [desplazamientos de coincidencia de expresiones regulares en Python](https://docs.python.org/3/library/re.html#match-objects).
