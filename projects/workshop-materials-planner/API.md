# API pública

Todas las funciones viven en `main.py`. Las entradas inválidas lanzan `ValueError` salvo que se indique otra cosa. Los fallos de la CLI salen con código distinto de cero; las entradas fuente se conservan.

### `validate`

```python
def validate(document):
```

Devuelve un modelo copiado en profundidad. participants es un entero no negativo; los materiales tienen id,name,kind,quantity,unit únicos y los materiales compartidos necesitan share entero positivo. Los ID de inventario deben existir. Los factores de conversión positivos explícitos mapean de from a to. Rechaza ciclos de conversión inconsistentes.

### `scale`

```python
def scale(model, participants=None):
```

Devuelve [{id,name,kind,unit,groups,required}] usando quantity*participants para consumibles y quantity*ceil(participants/share) para equipo compartido reutilizable. required es una cadena decimal; cero participantes exige cero de ambos tipos.

### `shortages`

```python
def shortages(model, participants=None):
```

Devuelve filas escaladas más available,shortage (cadenas decimales o None) y entradas de inventario sin resolver. Suma el inventario compatible mediante rutas de conversión recíproca explícitas. Cualquier inventario no convertible para un ítem deja la disponibilidad y la escasez desconocidas; nunca infieras silenciosamente densidad o tamaño de paquete.

### `export_plan`

```python
def export_plan(model, counts):
```

Devuelve schema_version=1 {participants,packing,scenarios,csv,uncertain_items}. counts es una lista única de enteros no negativos para comparación. El CSV contiene id,name,required,available,shortage,unit,status; las cantidades desconocidas quedan en blanco con status=review.

## Archivos e integración

La entrada JSON contiene participants, materials, inventory, conversions y counts opcionales de comparación. Salidas: packing-list.csv, shortages.json, planner.html. El control deslizante admite de 0 a 100 participantes; la CLI admite enteros no negativos arbitrarios. Descarga decisions.json para guardar el recuento elegido, vuelve a ejecutar con --decisions decisions.json y luego importa packing-list.csv a una hoja de cálculo con csv.DictReader.
