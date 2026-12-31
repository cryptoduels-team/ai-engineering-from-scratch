# API pública

Todas las funciones viven en `main.py`. Las entradas inválidas lanzan `ValueError` salvo que se indique otra cosa. Los fallos de la CLI salen con código distinto de cero; las entradas fuente se conservan.

### `profile`

```python
def profile(text):
```

Analiza texto CSV y devuelve `{columns, rows, profile}`; `profile` asocia cada columna con `{missing, unique}`. Rechaza encabezados vacíos o duplicados y filas con distinto número de columnas. Conserva las celdas exactamente.

### `propose`

```python
def propose(table, aliases=None, date_columns=None):
```

Devuelve una receta con `schema_version=1` y reglas ordenadas de trim, alias y fecha. `aliases` asocia cada columna con un mapeo de ortografía recortada exacta a ortografía canónica. Las fechas aceptan ISO o DD/MM/YYYY sin ambigüedad; las fechas ambiguas quedan pendientes de revisión.

### `preview`

```python
def preview(table, recipe):
```

Devuelve `{rows,changes,pending,fingerprint}`; los números de fila son filas de datos CSV que empiezan en 1. `changes` nombra `row,column,before,after`; las fechas ambiguas o inválidas permanecen sin cambios y aparecen en `pending`. Nunca modifica la entrada.

### `repair`

```python
def repair(table, recipe, decisions=None):
```

Devuelve `{csv,recipe,changes,pending,fingerprint}`. El parámetro opcional `{fingerprint,cells:[{row,column,value}]}` resuelve solo las celdas pendientes y rechaza huellas obsoletas, ediciones duplicadas y fechas de reemplazo que no sean ISO. Las celdas sin resolver conservan su valor original.

## Archivos e integración

La entrada JSON contiene el texto csv, los alias y las `date_columns`. Las salidas son cleaned.csv, recipe.json, receipt.json y review.html. Descarga decisions.json desde el HTML, agrega entradas `{row,column,value}` en `cells` y ejecuta el mismo comando con `--decisions decisions.json`. Repite la receta exportada sobre otra tabla compatible con `--recipe recipe.json`. Lee cleaned.csv con `csv.DictReader` como consumidor posterior.
