# API pública

Todas las funciones viven en `main.py`. Las entradas inválidas lanzan `ValueError` salvo que se indique otra cosa. Los fallos de la CLI salen con código distinto de cero; las entradas de origen se conservan.

### `import_catalog`

```python
def import_catalog(text, source):
```

Analiza CSV que exige un id y un título no vacíos y únicos, y campos opcionales de creador y adicionales. Devuelve registros con las claves source y source_id; conserva los campos originales. Rechaza filas con distinto número de columnas, encabezados duplicados y nombres de origen vacíos.

### `candidates`

```python
def candidates(left, right, threshold=0.25):
```

Devuelve pares candidatos en orden descendente {left,right,score,title_score,creator_score}; el Jaccard de títulos aporta 0.8 y el de creadores 0.2. Incluye puntuaciones >= threshold; usa los IDs de origen para desempatar. El umbral debe ser finito en [0,1].

### `reconcile`

```python
def reconcile(left, right, decisions):
```

Devuelve entidades fusionadas con sus orígenes (registros originales completos), campos y conflictos sin resolver. Las decisiones son [{left,right,match:bool,values:{field:chosen string}}]. Exige enlaces aceptados uno a uno, IDs conocidos y decisiones de par únicas. Los registros sin coincidencia quedan separados.

### `export_catalog`

```python
def export_catalog(left, right, review=None):
```

Devuelve schema_version=1 {fingerprint,entities,crosswalk,ready}; crosswalk es un CSV con source_id,entity_id. La revisión opcional {fingerprint,pairs:[decisions]} está vinculada a los registros de origen. ready significa que toda fusión aceptada tiene resueltos sus conflictos de campos, no que se revisara cada candidato.

## Archivos e integración

La entrada tiene left_csv, right_csv y un threshold opcional. Las salidas son crosswalk.csv, merged-catalog.json, review.html. Descarga decisions.json, agrega entradas {left,right,match,values} en pairs y luego pasa --decisions decisions.json. Una huella rechaza las revisiones correspondientes a entradas de origen distintas.
