# Mesa de trabajo de descubrimiento de herramientas MCP

Un servidor de inventario MCP acotado que descubre esquemas dentro de un presupuesto de contexto medido.

Python 3.10+, Node 22.18+, diccionarios, ids de solicitud JSON-RPC, stdin/stdout y procesos hijos. El núcleo usa la biblioteca estándar. El calificador revisa el espacio de trabajo que elijas; nunca completa el comportamiento que falta a partir de la solución de referencia.

## Construye y ejecuta tu versión

Desde la raíz del repositorio, inicializa una sola vez. Un espacio de trabajo nuevo falla a propósito.

```bash
python3 scripts/project_test.py mcp-at-scale --init learning-artifacts/mcp-at-scale
python3 scripts/project_test.py mcp-at-scale --stage 1 --path learning-artifacts/mcp-at-scale --strict
```

Implementa cada etapa y después ejecuta el calificador acumulativo y el controlador de entrada incluido:

```bash
python3 scripts/project_test.py mcp-at-scale --all --path learning-artifacts/mcp-at-scale --strict
cd learning-artifacts/mcp-at-scale
python3 cli.py samples/inventory.json --query "pods count" --max-chars 500
```

El controlador y las muestras sin conexión son andamiaje ya provisto. Sus importaciones resuelven contra tu implementación. Los tipos públicos de entrada y las firmas de las funciones viven en el espacio de trabajo inicial y en el [contrato de API](API.md).

## Inspecciona la referencia por separado

Desde la raíz del repositorio:

```bash
python3 scripts/project_test.py mcp-at-scale --all --solution --strict
cd projects/mcp-at-scale/solution
python3 cli.py samples/inventory.json --query "pods count" --max-chars 500
```

## Observa el cambio

El archivo suministra tres familias de recursos y expone quince herramientas de lectura más catalog_search. La búsqueda devuelve el esquema que mejor coincide dentro del presupuesto exacto del arreglo tools serializado. El registro didáctico exhaustivo sigue teniendo 250 herramientas.

Edita una copia de la muestra y vuelve a ejecutar el comando. Conserva la entrada junto a la salida para que otra persona pueda reproducir el resultado; las muestras provistas son datos didácticos creados para este proyecto.

## Integración y límites

Ejecuta `python3 cli.py /absolute/inventory.json --serve` como servidor stdio. tools/call catalog_search recibe query, max_chars y k; la respuesta devuelve los esquemas públicos seleccionados y su conteo de caracteres.

El transporte stdio implementa el subconjunto documentado de inicialización y herramientas de 2025-06-18 y 2025-11-25. No es una afirmación de conformidad completa con el MCP actual. Las lecturas de inventario son grabaciones locales; el conteo de herramientas generado no son 250 integraciones distintas.

## Etapas

1. [Construye un catálogo de 250 herramientas de solo lectura](stages/01-registry/docs/en.md)
2. [Selecciona herramientas bajo un presupuesto de contexto explícito](stages/02-discovery/docs/en.md)
3. [Implementa JSON-RPC inicializado sobre stdio](stages/03-protocol/docs/en.md)
4. [Audita la cobertura del catálogo mediante páginas del protocolo](stages/04-audit/docs/en.md)
5. [Ejercita el cable real con un cliente tipado](stages/05-typed-client/docs/en.md)


## Referencias principales

- [Especificación de herramientas de MCP](https://modelcontextprotocol.io/specification/2025-06-18/server/tools)
- [Especificación de JSON-RPC 2.0](https://www.jsonrpc.org/specification)

## Verificación opcional con el cliente MCP estándar

La pista opcional usa `mcp==2.1.1`, el cliente oficial de Python instalado, contra el proceso stdio real de este proyecto. Negocia el contrato heredado de herramientas declarado para 2025-11-25. Esto no establece soporte para cada función más nueva del protocolo.

```bash
python3 -m venv .venv-mcp
.venv-mcp/bin/python -m pip install -r projects/mcp-at-scale/requirements-framework.txt
.venv-mcp/bin/python scripts/project_test.py mcp-at-scale --all --solution --optional --strict
```

Usa `--path learning-artifacts/mcp-at-scale` para ejecutar el mismo cliente contra tu implementación. La pista predeterminada sigue usando solo la biblioteca estándar; los paquetes opcionales faltantes producen SKIP, lo que falla la calificación opcional estricta.

## Importa un contrato REST pequeño

`rest_adapter.py` importa operaciones GET de OpenAPI 3 con operationId único y parámetros primitivos de ruta y consulta. Las formas de parámetro no admitidas fallan explícitamente; las operaciones de escritura se excluyen. Cada operación importada conserva el SHA-256 de la especificación de origen canónica.

```bash
python3 cli.py samples/api-recordings.json --openapi samples/api.json --query "incident" --max-chars 800
python3 cli.py samples/api-recordings.json --openapi samples/api.json --serve
```

Llama a incident_get con {"id":"checkout-1"}. La grabación creada debe coincidir con los argumentos suministrados; un id distinto se rechaza en lugar de recibir una respuesta enlatada engañosa. `--base-url http://127.0.0.1:PORT` habilita explícitamente GET reales contra tu fixture de loopback. Se rechazan las redirecciones y los endpoints que no son de loopback, las solicitudes expiran a los cinco segundos y los bytes de respuesta se limitan a un megabyte. Este importador reducido no promete cobertura completa de OpenAPI.
