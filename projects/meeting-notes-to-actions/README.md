# Notas de reunión a acciones

Una bandeja de compromisos vinculada al origen cuya exportación exige una decisión de revisión explícita.

Python 3.10+; análisis orientado a líneas, diccionarios, fechas ISO, escapado y archivos JSON. El núcleo usa la biblioteca estándar. El calificador revisa el espacio de trabajo que elijas; nunca completa el comportamiento que falta a partir de la solución de referencia.

## Construye y ejecuta tu versión

Desde la raíz del repositorio, inicializa una sola vez. Un espacio de trabajo nuevo falla a propósito.

```bash
python3 scripts/project_test.py meeting-notes-to-actions --init learning-artifacts/meeting-notes-to-actions
python3 scripts/project_test.py meeting-notes-to-actions --stage 1 --path learning-artifacts/meeting-notes-to-actions --strict
```

Implementa cada etapa y después ejecuta el calificador acumulativo y el controlador de entrada incluido:

```bash
python3 scripts/project_test.py meeting-notes-to-actions --all --path learning-artifacts/meeting-notes-to-actions --strict
cd learning-artifacts/meeting-notes-to-actions
python3 cli.py samples/notes.txt --today 2026-09-29 --output actions.json --html actions.html --csv approved.csv
```

El controlador y las muestras sin conexión son andamiaje ya provisto. Sus importaciones resuelven contra tu implementación. Los tipos públicos de entrada y las firmas de las funciones viven en el espacio de trabajo inicial y en el [contrato de API](API.md).

## Inspecciona la referencia por separado

Desde la raíz del repositorio:

```bash
python3 scripts/project_test.py meeting-notes-to-actions --all --solution --strict
cd projects/meeting-notes-to-actions/solution
python3 cli.py samples/notes.txt --today 2026-09-29 --output actions.json --html actions.html --csv approved.csv
```

## Observa el cambio

La primera ejecución propone tres compromisos y exporta cero filas aprobadas. Revisa actions.html, elige decisiones y descarga decisions.json; vuelve a ejecutar con --decisions decisions.json para exportar solo las acciones completas aprobadas.

Edita una copia de la muestra y vuelve a ejecutar el comando. Conserva la entrada junto a la salida para que otra persona pueda reproducir el resultado; las muestras provistas son datos didácticos creados para este proyecto.

## Integración y límites

Usa el recibo actions.json con schema_version1, ids de acción estables y las líneas de origen originales. Las columnas del CSV son id, owner, due y task, y contienen solo las acciones aprobadas.

Las líneas ACTION son candidatos autoritativos; NAME will TASK by YYYY-MM-DD es una gramática de propuesta conservadora. Las sugerencias sin estructura fuera de esas gramáticas quedan sin asignar. La revisión HTML no publica tareas ni envía mensajes.

## Etapas

1. [Analiza registros de acción explícitos con procedencia de línea](stages/01-parse-lines/docs/en.md)
2. [Valida responsables y fechas de calendario](stages/02-validate-commitments/docs/en.md)
3. [Deduplica compromisos exactos sin perder citas](stages/03-deduplicate-actions/docs/en.md)
4. [Publica una lista de verificación HTML escapada y un resumen](stages/04-publish-checklist/docs/en.md)


## Referencias principales

[Referencia del mecanismo y de la API](https://docs.python.org/3/library/datetime.html)
