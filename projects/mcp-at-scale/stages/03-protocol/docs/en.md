# Implementa JSON-RPC inicializado sobre stdio

Etapa 3 de 5. Lee los [requisitos previos del proyecto](../../../README.md) antes de empezar; esta etapa se apoya en los contratos anteriores.

## Qué cambia

El protocolo tiene un ciclo de vida: negocia una versión, recibe la notificación initialized y después lista o llama herramientas. Las notificaciones no tienen respuesta. Separa los errores de transporte de los errores de ejecución de herramientas, conserva el id de la petición y pagina el catálogo en lugar de devolver los 250 esquemas de una vez.

## Resuelve un caso concreto

initialize con id1 devuelve una versión y unas capacidades. notifications/initialized no tiene id y no emite ninguna línea. tools/call con id2 devuelve después id2 con contenido o con un error de protocolo. Contar las líneas de entrada como respuestas esperadas te dejaría colgado.

```figure
pj-mcp-at-scale-3
```

Cambia las entradas del laboratorio y calcula el resultado antes de leer sus métricas. La figura calcula a partir de esas entradas; las pruebas de implementación de abajo siguen siendo la fuente de evidencia de completitud.

## Implementa el contrato

Implementa `protocol.py`: `handle`, `serve`. Este artefacto es la etapa 3 de MCP Server With 250 Tools. Consume entradas explícitas y devuelve un resultado inspeccionable que la etapa siguiente puede usar.

Usa el [contrato de API pública](../../../API.md) y las firmas tipadas del starter. Devuelve los valores desde las funciones del núcleo y deja que el controlador suministrado se ocupe de la entrada de archivos, del análisis de argumentos y de la presentación.

Mantén separados el estado negociado y el estado inicializado. La CLI suministra un catálogo acotado para servir; la herramienta catalog_search llama a la misma función discover probada en la etapa 2.

## Verifica y examina el resultado

Desde la raíz del repositorio, inicializa una vez con `python3 scripts/project_test.py mcp-at-scale --init learning-artifacts/mcp-at-scale`. Después califica de forma acumulativa:

```bash
python3 scripts/project_test.py mcp-at-scale --stage 3 --path learning-artifacts/mcp-at-scale --strict
```

Un espacio de trabajo recién creado debe fallar hasta que implementes el contrato. Cuando hayas completado todas las etapas, ejecuta tu artefacto real con la muestra suministrada:

```bash
cd learning-artifacts/mcp-at-scale
python3 cli.py samples/inventory.json --query "pods count" --max-chars 500
```

## Investiga en qué condiciones falla

Llama a una herramienta antes de la inicialización, completa después el ciclo de vida y llama a pods_count contra el inventario de la muestra. Compara el error de protocolo -32002 con un resultado de texto correcto "2".




## Referencias

[Referencia 1](https://modelcontextprotocol.io/specification/2025-06-18/server/tools)
[Referencia 2](https://www.jsonrpc.org/specification)
