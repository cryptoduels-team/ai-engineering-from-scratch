# Taller de reparación de CSV

Ayuda a quien trabaja con una hoja de cálculo a reparar etiquetas, fechas y valores faltantes incoherentes mediante una secuencia explícita de transformaciones. Previsualiza cada celda modificada, deja los casos ambiguos para revisión y exporta un CSV limpio con una receta de transformación reutilizable y una comparación en HTML.

La implementación usa Python 3.10+ y la biblioteca estándar. Las muestras son datos didácticos originales. Lee [API.md](API.md) para conocer los contratos exactos de entrada, salida y errores.

## Construye tu versión

```bash
python3 scripts/project_test.py csv-repair-workbench --init learning-artifacts/csv-repair-workbench
python3 scripts/project_test.py csv-repair-workbench --stage 1 --path learning-artifacts/csv-repair-workbench --strict
```

Un espacio de trabajo nuevo falla con claridad hasta que implementes el primer contrato. Las etapas posteriores conservan tu archivo fuente. La CLI y los ayudantes de presentación provistos son andamiaje; todas las decisiones de dominio llaman a tu implementación.

```bash
python3 scripts/project_test.py csv-repair-workbench --all --path learning-artifacts/csv-repair-workbench --strict
cd learning-artifacts/csv-repair-workbench
python3 cli.py samples/input.json --output my-output
```

## Ejecuta la referencia y tu propia entrada

```bash
python3 scripts/project_test.py csv-repair-workbench --all --solution --strict
cd projects/csv-repair-workbench/solution
python3 cli.py samples/input.json --output demo-output
python3 cli.py /absolute/path/to/your-input.json --output your-output
```

La entrada JSON contiene el texto csv, los alias y las `date_columns`. Las salidas son cleaned.csv, recipe.json, receipt.json y review.html. Descarga decisions.json desde el HTML, agrega entradas `{row,column,value}` en `cells` y ejecuta el mismo comando con `--decisions decisions.json`. Repite la receta exportada sobre otra tabla compatible con `--recipe recipe.json`. Lee cleaned.csv con `csv.DictReader` como consumidor posterior.

## Ejemplo resuelto y límites

La muestra tiene North Garden, north garden y N. Garden. Conserva su ortografía original y sus números de fila antes de cambiar cualquier cosa.

Solo se reconocen fechas con barra y fechas ISO. Las revisiones resuelven las celdas de fecha pendientes; no se presume inferencia de idioma ni semántica.

## Etapas

1. [Perfila columnas y conserva las celdas originales](stages/01-profile/docs/en.md)
2. [Propón reglas explícitas de normalización](stages/02-rules/docs/en.md)
3. [Previsualiza cambios y revisa valores ambiguos](stages/03-preview/docs/en.md)
4. [Exporta una receta de reparación reutilizable y la tabla limpia](stages/04-export/docs/en.md)

## Referencias principales

- [Referencia técnica](https://docs.python.org/3/library/)
