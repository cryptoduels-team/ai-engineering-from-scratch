# API pública

Todas las funciones viven en `main.py`. Las entradas inválidas lanzan `ValueError` salvo que se indique otra cosa. Los fallos de la CLI salen con código distinto de cero; las entradas de origen se conservan.

### `parse_table`

```python
def parse_table(text, roles):
```

Devuelve {rows,roles,missing}; roles exige las cadenas group, value y unit que nombran columnas del CSV y una unidad de presentación. Las filas conservan los valores sin procesar más group y number (float o None para celdas vacías). Rechaza encabezados duplicados, filas con distinto número de columnas, grupos vacíos y números no finitos.

### `aggregate`

```python
def aggregate(table, reducer='sum', periods=None, grammar='bar'):
```

Devuelve la especificación del gráfico {schema_version,grammar,reducer,unit,points,axis,source_rows,missing_values}. Reductores: sum, mean y count (valores no vacíos). Los periodos únicos suministrados definen el orden y exponen los grupos ausentes como null. Rechaza los grupos observados omitidos. El eje siempre incluye cero.

### `annotate`

```python
def annotate(spec, requests):
```

Devuelve una copia de la especificación con anotaciones [{group,value,text}]. Las solicitudes {group,text} deben identificar un punto no ausente; el texto generado agrega el valor trazado exacto y la unidad. Rechaza grupos duplicados o desconocidos.

### `render_svg`

```python
def render_svg(spec):
```

Renderiza un SVG independiente y accesible con title, desc, línea base explícita en cero, valores, unidad y etiquetas de puntos ausentes. Los gráficos de líneas se cortan en los puntos ausentes. Todo texto suministrado se escapa para XML; sin JavaScript ni recursos externos.

## Archivos e integración

La entrada JSON contiene csv, roles, periods opcionales y charts [{grammar,reducer,annotations}]. Las salidas son chart-N.svg, chart-specs.json y storyboard.html. El consumidor carga chart-specs.json, selecciona cada entrada de charts y llama a render_svg(spec); esto reproduce el visual portátil sin el CSV de origen.
