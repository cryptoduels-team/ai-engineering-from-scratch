# API pública

Todas las funciones viven en `main.py`. Las entradas inválidas lanzan `ValueError` salvo que se indique otra cosa. Los fallos de la CLI salen con código distinto de cero; las entradas fuente se conservan.

### `load_plan`

```python
def load_plan(document):
```

Valida el formato Terraform JSON versión mayor 1 y devuelve {format_version,resources,configuration} saneado. Los ID de recurso combinan la dirección y la clave deposed opcional. Conserva solo before/after enmascarados y las acciones; omite variables, estado previo y todos los demás campos crudos potencialmente secretos.

### `classify`

```python
def classify(actions):
```

Devuelve create, update, delete, replace, read, no-op o forget para las secuencias de acción exactas admitidas. Ambos órdenes create/delete son reemplazos. Las secuencias desconocidas lanzan ValueError.

### `impact_graph`

```python
def impact_graph(plan):
```

Devuelve {nodes,edges,unresolved}. Un nodo es {id,address,action}; una arista {from,to,reference} significa que from depende de to. Resuelve referencias de expresión y depends_on por el prefijo de dirección de recurso más largo, incluidas las referencias estáticas a instancias contadas. Conserva las referencias de recurso sin resolver; ignora las raíces var/local/path/count/each/terraform.

### `explain`

```python
def explain(plan):
```

Devuelve schema_version=1 {graph,resources,markdown}. Markdown lista direcciones exactas con anclas locales estables y datos de código escapados. Las aristas del grafo son dependencias declaradas, no una predicción del orden de ejecución del proveedor ni de la indisponibilidad transitiva.

## Archivos e integración

Pasa el Terraform JSON guardado directamente: terraform show -json saved.plan > input.json, luego python3 cli.py input.json --output review. Salidas: change-brief.md, resource-impact.json, review.html. El consumidor posterior carga resource-impact.json y sigue graph.edges de from/to hacia resources por id. No se necesita el binario de Terraform ni credenciales de proveedor para explicar un archivo JSON existente.
