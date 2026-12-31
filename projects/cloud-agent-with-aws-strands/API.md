# Contrato público de implementación

Importa run(payload, provider). El proveedor recibe solo una operación validada y un recurso de alcance acotado. El modelo opcional de Strands propone un plan; nunca pasa por alto el validador determinista.

El modo por defecto lee la grabación suministrada. --mode aws es un adaptador de AWS CLI opcional para servicios de ECS, CPU de CloudWatch y lecturas de registros acotadas; requiere configuración del llamador, credenciales y permisos de AWS. No se implica ningún despliegue ni verificación en vivo.

### executor.py

```python
def execute(plan, provider, max_steps=5, max_chars=4000)
```

### plan.py

```python
def validate_plan(raw, scope)
```

### retry.py

```python
def request_key(operation, resource)
def cached_read(operation, resource, provider, cache, retries=2)
```

### strands_adapter.py

```python
def parse_model_plan(text, scope)
def run_strands(prompt, reply)
def bedrock_agent(model_id, region)
```

Las pruebas de etapa especifican resultados ordinarios y entradas rechazadas. No sustituyas las importaciones del aprendiz por importaciones de la solución de referencia. La etapa final también ejecuta el controlador de entrada provisto contra tu implementación acumulativa.
