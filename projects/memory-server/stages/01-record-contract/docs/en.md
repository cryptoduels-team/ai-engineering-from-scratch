# Mantén juntos el texto, el espacio de nombres y la procedencia

Etapa 1 de 4. Lee los [requisitos previos del proyecto](../../../README.md) antes de empezar; esta etapa se apoya en los contratos anteriores.

## Qué cambia

Cada memoria necesita un id acotado, un espacio de nombres, texto y un localizador de origen. Nunca devuelvas una cadena suelta sin su procedencia. El pequeño embedding por hash de características (feature hashing) asigna los términos normalizados a un vector fijo; es una proyección léxica determinista, no un modelo semántico preentrenado. Las colisiones de hash son esperables y explican por qué la evidencia léxica sigue formando parte de la recuperación.

El límite de esta etapa es `validateMemory, embed`.  Mantén intacto el comportamiento de las etapas anteriores: el evaluador final ejecuta todas las etapas contra el mismo espacio de trabajo.

## Resuelve un caso concreto

Una memoria {id:cache-policy,namespace:docs,text:...,source:policies/cache.md:12} mantiene el contenido y la evidencia juntos. El mismo id en namespace:private es un registro distinto.

```figure
pj-memory-server-1
```

Cambia las entradas del laboratorio y calcula el resultado antes de leer sus métricas. La figura calcula a partir de esas entradas; las pruebas de la implementación de abajo siguen siendo la fuente de evidencia de finalización.

## Implementa el contrato

Implementa `validateMemory, embed` en tu espacio de trabajo `main.ts`. Lee los tipos exportados en la referencia solo después de intentar el contrato. Conserva los nombres públicos del esqueleto para que las pruebas puedan llamar a tu implementación. Devuelve valores estructurados en lugar de imprimir dentro de la función central; la CLI imprime el resultado final.

Usa el [contrato de API pública](../../../API.md) y las firmas tipadas del esqueleto. Devuelve valores desde las funciones centrales y deja que el controlador provisto se encargue de la entrada de archivos, el análisis de argumentos y la presentación.

Valida la frontera JSON antes de calcular hashes o escribir. El hash de características asigna los términos a 32 cubetas, así que palabras no relacionadas pueden colisionar; conserva la cobertura léxica para exponer esa limitación.

## Verifica y examina el resultado

Desde la raíz del repositorio, inicializa una vez con `python3 scripts/project_test.py memory-server --init learning-artifacts/memory-server`. Después evalúa de forma acumulativa:

```bash
python3 scripts/project_test.py memory-server --stage 1 --path learning-artifacts/memory-server --strict
```

Un espacio de trabajo nuevo debería fallar hasta que implementes el contrato. Cuando hayas completado todas las etapas, ejecuta tu artefacto real con la muestra provista:

```bash
cd learning-artifacts/memory-server
node cli.ts --data-dir memory-data --put samples/memory.json
node cli.ts --data-dir memory-data --query "cache policy"
node cli.ts --data-dir memory-data --history cache-policy
```

## Investiga en qué condiciones falla

Construye dos espacios de nombres con el mismo texto. Una consulta en docs nunca debe devolver el registro privado.




## Referencias

[MCP tools specification](https://modelcontextprotocol.io/specification/2025-11-25/server/tools)
[Rust standard library](https://doc.rust-lang.org/std/)
[Node HTTP API](https://nodejs.org/api/http.html)
