# Construye un catálogo de 250 herramientas de solo lectura

Etapa 1 de 5. Lee los [requisitos previos del proyecto](../../../README.md) antes de empezar; esta etapa se apoya en los contratos anteriores.

## Qué cambia

Crea cinco operaciones de lectura acotadas para cada uno de los 50 tipos de recurso. Los nombres y los esquemas son estables; la ejecución lee un inventario inyectado en lugar de conectarse a un clúster. El esquema de una herramienta define las claves y los valores aceptados exactos, así que un argumento desconocido nunca llega por accidente a un manejador.

## Resuelve un caso concreto

Cincuenta familias de recursos por cinco operaciones producen 250 herramientas didácticas, pero todas comparten un mismo mecanismo de inventario local. Un inventario que solo contiene pods expone cinco herramientas de recursos útiles; el servidor compuesto añade catalog_search como sexta.

```figure
pj-mcp-at-scale-1
```

Cambia las entradas del laboratorio y calcula el resultado antes de leer sus métricas. La figura calcula a partir de esas entradas; las pruebas de implementación de abajo siguen siendo la fuente de evidencia de completitud.

## Implementa el contrato

Implementa `registry.py`: `catalog`, `execute`. Este artefacto es la etapa 1 de MCP Server With 250 Tools. Consume entradas explícitas y devuelve un resultado inspeccionable que la etapa siguiente puede usar.

Usa el [contrato de API pública](../../../API.md) y las firmas tipadas del starter. Devuelve los valores desde las funciones del núcleo y deja que el controlador suministrado se ocupe de la entrada de archivos, del análisis de argumentos y de la presentación.

Mantén separados el nombre público, la descripción y el inputSchema respecto de los metadatos internos de recurso y operación. Valida las claves exactas de los argumentos antes de consultar el inventario.

## Verifica y examina el resultado

Desde la raíz del repositorio, inicializa una vez con `python3 scripts/project_test.py mcp-at-scale --init learning-artifacts/mcp-at-scale`. Después califica de forma acumulativa:

```bash
python3 scripts/project_test.py mcp-at-scale --stage 1 --path learning-artifacts/mcp-at-scale --strict
```

Un espacio de trabajo recién creado debe fallar hasta que implementes el contrato. Cuando hayas completado todas las etapas, ejecuta tu artefacto real con la muestra suministrada:

```bash
cd learning-artifacts/mcp-at-scale
python3 cli.py samples/inventory.json --query "pods count" --max-chars 500
```

## Investiga en qué condiciones falla

Pasa {query:"worker",extra:true} a pods_search. Debe fallar en lugar de ignorar en silencio una instrucción que no reconoce.




## Referencias

[Referencia 1](https://modelcontextprotocol.io/specification/2025-06-18/server/tools)
[Referencia 2](https://www.jsonrpc.org/specification)
