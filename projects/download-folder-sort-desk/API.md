# API pública

Todas las funciones viven en `main.py`. Las entradas inválidas lanzan `ValueError` salvo que se indique otra cosa. Los fallos de la CLI salen con código distinto de cero; las entradas fuente se conservan.

### `inventory`

```python
def inventory(folder):
```

Devuelve registros ordenados `{path,size,sha256,suffix}` de los archivos regulares bajo `folder`. Rechaza enlaces simbólicos; las rutas son rutas POSIX relativas a la raíz. Calcula SHA-256 por transmisión en bloques de 64 KiB.

### `categorize`

```python
def categorize(record):
```

Devuelve `{category,scores,evidence}`. Una extensión reconocida suma 3 puntos; las palabras `workshop`/`handout` del nombre suman 1 punto cada una a `documents`. Gana la puntuación positiva más alta, con desempate alfabético; sin evidencia, la categoría es `other`.

### `plan_moves`

```python
def plan_moves(records, occupied=None):
```

Devuelve `moves` con `schema_version=1` y `duplicate_groups`. Los movimientos conservan la ruta y el hash originales y eligen `category`/`basename`, agregando `-2`, `-3` antes del sufijo en colisiones insensibles a mayúsculas. `occupied` contiene rutas de destino existentes. No modifica el sistema de archivos.

### `review_plan`

```python
def review_plan(folder, plan, decisions=None):
```

Valida los bytes actuales de la fuente y el opcional `{fingerprint,approved:[source paths]}`; devuelve el plan con booleanos `approved` más la huella. Rechaza archivos faltantes o modificados, recorridos fuera de la raíz y aprobaciones desconocidas o duplicadas. Esta es la puerta de integración del gestor de archivos; nunca mueve archivos.

## Archivos e integración

La entrada JSON contiene la carpeta relativa al archivo JSON y cadenas opcionales de destinos ocupados. Salidas: moves.json, duplicates.json, review.html. Descarga y edita decisions.json con la huella retenida y un arreglo `approved` de rutas fuente; después vuelve a ejecutar con `--decisions decisions.json`. Un gestor de archivos importa `review_plan(folder, json.load(open("moves.json")), decisions)` y ejecuta solo sus movimientos aprobados tras comprobar la disponibilidad del destino.
