# Selecciona herramientas con un presupuesto de contexto explícito

Etapa 2 de 5. Lee los [requisitos previos del proyecto](../../../README.md) antes de empezar; esta etapa se apoya en los contratos anteriores.

## Qué cambia

Ordena los metadatos antes de enviar herramientas a una ventana de contexto. Cuenta los caracteres reales del JSON compacto de cada esquema seleccionado y detente en el presupuesto explícito. Este es un presupuesto de caracteres, no una estimación de tokens del modelo; mantén las unidades con honestidad. Un desempate estable por nombre hace que el descubrimiento sea reproducible.

## Resuelve un caso concreto

Dos esquemas de longitudes compactas 200 y 220 ocupan 423 caracteres en un array:200+220, dos corchetes y una coma. Sumar las longitudes individuales daría un recuento menor y podría rebasar un presupuesto de 420 caracteres.

```figure
pj-mcp-at-scale-2
```

Cambia las entradas del laboratorio y calcula el resultado antes de leer sus métricas. La figura calcula a partir de esas entradas; las pruebas de implementación de abajo siguen siendo la fuente de evidencia de completitud.

## Implementa el contrato

Implementa `discovery.py`: `discover`. Este artefacto es la etapa 2 de MCP Server With 250 Tools. Consume entradas explícitas y devuelve un resultado inspeccionable que la etapa siguiente puede usar.

Usa el [contrato de API pública](../../../API.md) y las firmas tipadas del starter. Devuelve los valores desde las funciones del núcleo y deja que el controlador suministrado se ocupe de la entrada de archivos, del análisis de argumentos y de la presentación.

Mide la serialización JSON del array de candidatos seleccionados antes de aceptar el siguiente esquema. Ordenar y empaquetar son cosas distintas: un esquema muy bien posicionado pero demasiado grande se puede omitir mientras otro más pequeño y útil todavía cabe.

## Verifica y examina el resultado

Desde la raíz del repositorio, inicializa una vez con `python3 scripts/project_test.py mcp-at-scale --init learning-artifacts/mcp-at-scale`. Después califica de forma acumulativa:

```bash
python3 scripts/project_test.py mcp-at-scale --stage 2 --path learning-artifacts/mcp-at-scale --strict
```

Un espacio de trabajo recién creado debe fallar hasta que implementes el contrato. Cuando hayas completado todas las etapas, ejecuta tu artefacto real con la muestra suministrada:

```bash
cd learning-artifacts/mcp-at-scale
python3 cli.py samples/inventory.json --query "pods count" --max-chars 500
```

## Investiga en qué condiciones falla

Ajusta max_chars exactamente al tamaño de un array con un esquema seleccionado y después a un carácter menos. Verifica el límite sin estimar tokens del modelo.




## Referencias

[Referencia 1](https://modelcontextprotocol.io/specification/2025-06-18/server/tools)
[Referencia 2](https://www.jsonrpc.org/specification)
