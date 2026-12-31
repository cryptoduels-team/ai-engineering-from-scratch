# Audita la cobertura del catálogo a través de las páginas del protocolo

Etapa 4 de 5. Lee los [requisitos previos del proyecto](../../../README.md) antes de empezar; esta etapa se apoya en los contratos anteriores.

## Qué cambia

Trata la paginación como un contrato visible para el cliente. Recorre cada página a través del manejador y registra los nombres duplicados entre páginas. Un tope finito de páginas detecta los bucles involuntarios de cursor. Esta auditoría valida el inventario del protocolo, mientras que el cliente tipado final ejercitará la frontera separada del proceso del sistema operativo.

## Resuelve un caso concreto

Un tamaño de página de 32 herramientas sobre 250 herramientas exige ocho páginas: siete páginas completas y una última de 26. Conserva los nombres vistos entre páginas para que repetir la página 1 con un cursor nuevo no pueda pasar por cobertura.

```figure
pj-mcp-at-scale-4
```

Cambia las entradas del laboratorio y calcula el resultado antes de leer sus métricas. La figura calcula a partir de esas entradas; las pruebas de implementación de abajo siguen siendo la fuente de evidencia de completitud.

## Implementa el contrato

Implementa `audit.py`: `audit_catalog`. Este artefacto es la etapa 4 de MCP Server With 250 Tools. Consume entradas explícitas y devuelve un resultado inspeccionable que la etapa siguiente puede usar.

Usa el [contrato de API pública](../../../API.md) y las firmas tipadas del starter. Devuelve los valores desde las funciones del núcleo y deja que el controlador suministrado se ocupe de la entrada de archivos, del análisis de argumentos y de la presentación.

Recorre la paginación a través de handle en lugar de llamar directamente a catalog. Una auditoría sobre arrays internos no puede detectar un fallo de cursor en la capa de transporte.

## Verifica y examina el resultado

Desde la raíz del repositorio, inicializa una vez con `python3 scripts/project_test.py mcp-at-scale --init learning-artifacts/mcp-at-scale`. Después califica de forma acumulativa:

```bash
python3 scripts/project_test.py mcp-at-scale --stage 4 --path learning-artifacts/mcp-at-scale --strict
```

Un espacio de trabajo recién creado debe fallar hasta que implementes el contrato. Cuando hayas completado todas las etapas, ejecuta tu artefacto real con la muestra suministrada:

```bash
cd learning-artifacts/mcp-at-scale
python3 cli.py samples/inventory.json --query "pods count" --max-chars 500
```

## Investiga en qué condiciones falla

Devuelve a propósito el mismo cursor dos veces en un doble de prueba. Acota el bucle de páginas y expón la página repetida en lugar de continuar indefinidamente.




## Referencias

[Referencia 1](https://modelcontextprotocol.io/specification/2025-06-18/server/tools)
[Referencia 2](https://www.jsonrpc.org/specification)
