# API pública

Todas las funciones viven en `main.py`. Las entradas inválidas lanzan `ValueError` salvo que se indique otra cosa. Los fallos de la CLI salen con código distinto de cero; las entradas de origen se conservan.

### `snapshot`

```python
def snapshot(source):
```

Lee un archivo SQLite existente mediante una conexión de solo lectura y lo respalda en memoria. Devuelve definiciones de esquema, recuentos de filas por tabla, hashes SHA-256 del contenido de las filas independientes del orden y secuencias AUTOINCREMENT. El origen nunca se abre en modo escritura.

### `rehearse`

```python
def rehearse(source, migration):
```

Aplica SQL solo a un respaldo en memoria. Devuelve {before,after,schema_diff,error,applied}; after registra incluso los scripts aplicados parcialmente cuando ocurre un error. Se deniegan ATTACH, DETACH, PRAGMA, la creación de tablas virtuales y las funciones de archivo o extensión; las sentencias largas se interrumpen tras un plazo de progreso de dos segundos. Esto es una política de SQLite, no aislamiento del sistema operativo.

### `test_rollback`

```python
def test_rollback(source, migration, rollback):
```

Reaplica la migración y la reversión declarada sobre un respaldo desechable. Devuelve la evidencia de la migración más {rollback_error,restored,reversible}. restored es la instantánea posterior a la reversión; reversible exige scripts directos y de reversión exitosos e igualdad exacta de esquema, contenido de filas y secuencias respecto de before. No se inventa SQL de reversión automática.

### `receipt`

```python
def receipt(source, migration, rollback, invariants):
```

Devuelve el ensayo con schema_version=1, invariant_results y release_ready. invariants es [{table,min_rows?,max_rows?,same_rows?,preserve_data?}]. Las tablas faltantes fallan. preserve_data compara hashes completos de filas, pensado para tablas cuyo esquema no cambia. La preparación para el lanzamiento exige todos los invariantes, SQL directo exitoso y una reversión exacta demostrada; esta es evidencia para una decisión humana de lanzamiento.

## Archivos e integración

La entrada JSON contiene database (ruta relativa al JSON), el SQL de migración, el SQL de reversión y los invariantes. Sin database, la demostración crea un fixture SQLite creado para el curso dentro de la carpeta de salida. Las salidas son rehearsal.json, schema-diff.json y review.html. Una puerta de lanzamiento consume rehearsal.json y exige release_ready=true, conservando la evidencia individual de cada invariante y de la reversión para revisión humana.
