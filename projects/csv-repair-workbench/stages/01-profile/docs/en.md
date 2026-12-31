# Perfila columnas y conserva las celdas originales

Etapa 1 de 4. Conserva las celdas fuente exactas mientras cuentas los valores faltantes y distintos.

## Construye el mecanismo

La muestra tiene North Garden, north garden y N. Garden. Conserva su ortografía original y sus números de fila antes de cambiar cualquier cosa.

```figure
pj-csv-repair-workbench-1
```

Cambia los controles, predice el resultado intermedio y compáralo con la evidencia calculada. La visual explica esta etapa; el calificador ejecuta tus funciones de Python.

## Contrato exacto

Implementa `profile(text)`: las filas conservan las cadenas y `profile` cuenta las celdas con solo espacios como faltantes.

Lee [API.md](../../../API.md), incluidos los campos de retorno y el comportamiento ante fallos. El primer espacio de trabajo inicial provee la E/S de archivos y la presentación HTML; implementa las funciones de dominio en `main.py`. Mantén pasando las funciones anteriores porque las etapas posteriores las componen.

## Verifícalo

```bash
python3 scripts/project_test.py csv-repair-workbench --stage 1 --path learning-artifacts/csv-repair-workbench --strict
```

Las pruebas de etapa incluyen entradas reservadas independientes de la demo, casos límite, datos mal formados y un caso adversario. Inspecciona la aserción que falla antes de cambiar una regla.

## Límite de fallo y extensión

Las comas entre comillas pertenecen a una sola celda. Rechaza encabezados duplicados y filas con un ancho distinto.

Después de las cuatro etapas, ejecuta `python3 cli.py samples/input.json --output my-output` dentro de tu espacio de trabajo de aprendizaje. Reemplaza la ruta de la muestra por tu propio documento JSON, inspecciona los archivos y entrega el artefacto exportado al consumidor descrito en el README del proyecto.
