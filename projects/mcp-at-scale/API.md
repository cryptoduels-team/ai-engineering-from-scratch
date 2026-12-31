# Contrato público de implementación

Ejecuta `python3 cli.py /absolute/inventory.json --serve` como servidor stdio. tools/call catalog_search recibe query, max_chars y k; la respuesta devuelve los esquemas públicos seleccionados y su recuento de caracteres.

El transporte stdio implementa el subconjunto documentado de inicialización/tools de 2025-06-18 y 2025-11-25. No es una afirmación de conformidad completa con el MCP actual. Las lecturas de inventario son grabaciones locales; el número de herramientas generado no son 250 integraciones distintas.

### audit.py

```python
def audit_catalog(inventory=None)
```

### discovery.py

```python
def discover(tools, query, max_chars=1500, k=5)
```

### protocol.py

```python
def handle(request, state, inventory)
def serve(lines, output, inventory, tools=None)
```

### registry.py

```python
def catalog()
def execute(tool, arguments, inventory)
```

### client.ts

```typescript
export function exchange(server: string, requests: Request[], timeout = 3000): Promise<Response[]>
```

Las interfaces de registro y de clase se proveen en el espacio de trabajo inicial. Los métodos lanzan excepciones a propósito hasta que se implementen.

Las pruebas de etapa especifican resultados ordinarios y entradas rechazadas. No reemplaces las importaciones del aprendiz por importaciones de referencia. La etapa final también ejecuta el controlador de entrada provisto contra tu implementación acumulativa.
