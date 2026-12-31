# API pública

Todas las funciones viven en `main.py`. Las entradas inválidas lanzan `ValueError` salvo que se indique otra cosa. Los fallos de la CLI salen con código distinto de cero; las entradas de origen se conservan.

### `catalog`

```python
def catalog(resources):
```

Valida y copia como máximo 18 recursos {id,title,minutes,goals:[str],prerequisites:[id]}. Los IDs son únicos; minutes es un entero positivo. Se rechazan los ciclos entre recursos conocidos. Los IDs de prerrequisito faltantes quedan explícitos para las comprobaciones posteriores de viabilidad.

### `path_for`

```python
def path_for(index, target, completed=None):
```

Devuelve {target,steps,missing,minutes,feasible}, con los prerrequisitos antes del objetivo y los IDs completados excluidos de steps. completed puede satisfacer un prerrequisito fuera del catálogo. Los objetivos desconocidos se reportan como faltantes en lugar de fabricar recursos.

### `rank_paths`

```python
def rank_paths(index, goals, budget, completed=None):
```

Devuelve {best,alternatives,unmet_prerequisites}. La búsqueda exacta combina rutas cerradas bajo prerrequisitos para los objetivos solicitados; ordena por más objetivos distintos cubiertos, luego por menos minutos y luego por IDs. El presupuesto es un entero no negativo. best incluye steps, minutes, covered y uncovered; los recursos completados aportan objetivos sin consumir presupuesto. Conserva las tres mejores alternativas distintas.

### `export_path`

```python
def export_path(index, goals, budget, completed=None, decisions=None):
```

Devuelve schema_version=1 {fingerprint,path,alternatives,unmet_prerequisites,remaining_minutes}. Las entradas de path contienen los campos originales del recurso, los motivos seleccionados y el estado de completado. La revisión {fingerprint,completed:[selected IDs]} puede marcar progreso solo cuando todos los prerrequisitos están completados previamente o se incluyen. La huella vincula catálogo, objetivos, presupuesto y finalización previa.

## Archivos e integración

La entrada JSON contiene resources, goals, budget e IDs completados opcionales. Las salidas son learning-map.html, path.json y unmet-prerequisites.json. Edita el JSON de progreso del HTML y descarga decisions.json, luego vuelve a ejecutar con --decisions decisions.json. Una plataforma de cursos importa las entradas de path de path.json en el orden del arreglo, conservando los campos id, prerequisites, minutes y completed.
