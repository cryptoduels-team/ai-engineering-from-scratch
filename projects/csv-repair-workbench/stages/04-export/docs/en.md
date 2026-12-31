# Exporta una receta de reparación reutilizable y la tabla limpia

Etapa 4 de 4. Repite la receta y valida las decisiones humanas sobre las celdas.

## Construye el mecanismo

Una decisión para la fila 2 con `date=2026-04-03` se acepta solo para la entrada y la huella de receta correspondientes. Cada edición aceptada entra en el registro de cambios.

```figure
pj-csv-repair-workbench-4
```

Cambia los controles, predice el resultado intermedio y compáralo con la evidencia calculada. La visual explica esta etapa; el calificador ejecuta tus funciones de Python.

## Contrato exacto

La entrada JSON contiene el texto csv, los alias y las `date_columns`. Las salidas son cleaned.csv, recipe.json, receipt.json y review.html. Descarga decisions.json desde el HTML, agrega entradas `{row,column,value}` en `cells` y ejecuta el mismo comando con `--decisions decisions.json`. Repite la receta exportada sobre otra tabla compatible con `--recipe recipe.json`. Lee cleaned.csv con `csv.DictReader` como consumidor posterior.

Lee [API.md](../../../API.md), incluidos los campos de retorno y el comportamiento ante fallos. El primer espacio de trabajo inicial provee la E/S de archivos y la presentación HTML; implementa las funciones de dominio en `main.py`. Mantén pasando las funciones anteriores porque las etapas posteriores las componen.

## Verifícalo

```bash
python3 scripts/project_test.py csv-repair-workbench --stage 4 --path learning-artifacts/csv-repair-workbench --strict
```

Las pruebas de etapa incluyen entradas reservadas independientes de la demo, casos límite, datos mal formados y un caso adversario. Inspecciona la aserción que falla antes de cambiar una regla.

## Límite de fallo y extensión

Solo se reconocen fechas con barra y fechas ISO. Las revisiones resuelven las celdas de fecha pendientes; no se presume inferencia de idioma ni semántica.

Después de las cuatro etapas, ejecuta `python3 cli.py samples/input.json --output my-output` dentro de tu espacio de trabajo de aprendizaje. Reemplaza la ruta de la muestra por tu propio documento JSON, inspecciona los archivos y entrega el artefacto exportado al consumidor descrito en el README del proyecto.
