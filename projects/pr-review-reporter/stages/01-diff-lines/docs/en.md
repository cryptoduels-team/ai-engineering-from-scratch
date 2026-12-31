# Recupera los números de línea del archivo nuevo

Etapa 1 de 4. Lee los [requisitos previos del proyecto](../../../README.md) antes de empezar; esta etapa se apoya en los contratos anteriores.

## Qué cambia

Analiza las cabeceras de hunk en contadores antiguo y nuevo. El contexto consume ambos contadores, las eliminaciones consumen solo el contador antiguo y las adiciones consumen el nuevo mientras producen una ubicación revisable. Rechaza los hunk truncados y las rutas que atraviesen el directorio padre. El analizador es deliberadamente para diffs unificados de texto; los parches binarios y los diffs combinados de fusión quedan fuera del contrato. Conecta Python con TypeScript mediante execFileSync y stdin, nunca con un comando de shell interpolado.

El límite de esta etapa es `parseDiff`. Mantén intacto el comportamiento de las etapas anteriores: el evaluador final ejecuta todas las etapas contra el mismo espacio de trabajo.

## Resuelve un caso concreto

Un hunk empieza en la nueva línea 10, incluye dos filas de contexto, elimina tres filas antiguas y añade eval(input). La adición pertenece a la nueva línea 12: las eliminaciones nunca avanzan el contador del archivo nuevo.

```figure
pj-pr-review-reporter-1
```

Cambia las entradas del laboratorio y calcula el resultado antes de leer sus métricas. La figura calcula a partir de esas entradas; las pruebas de la implementación de abajo siguen siendo la fuente de evidencia de finalización.

## Implementa el contrato

Implementa `parseDiff` en tu espacio de trabajo `main.ts`. Lee los tipos exportados en la referencia solo después de intentar el contrato. Conserva los nombres públicos del esqueleto para que las pruebas puedan llamar a tu implementación. Devuelve valores estructurados en lugar de imprimir dentro de la función central; la CLI imprime el resultado final.

Usa el [contrato de API pública](../../../API.md) y las firmas tipadas del esqueleto. Devuelve valores desde las funciones centrales y deja que el controlador provisto se encargue de la entrada de archivos, el análisis de argumentos y la presentación.

Mientras a un hunk le queden filas, una línea que empiece con +++ sigue siendo contenido añadido, no una cabecera de nombre de archivo. Decodifica las rutas entrecomilladas de Git antes de validar el recorrido.

## Verifica y examina el resultado

Desde la raíz del repositorio, inicializa una vez con `python3 scripts/project_test.py pr-review-reporter --init learning-artifacts/pr-review-reporter`. Después evalúa de forma acumulativa:

```bash
python3 scripts/project_test.py pr-review-reporter --stage 1 --path learning-artifacts/pr-review-reporter --strict
```

Un espacio de trabajo nuevo debería fallar hasta que implementes el contrato. Cuando hayas completado todas las etapas, ejecuta tu artefacto real con la muestra provista:

```bash
cd learning-artifacts/pr-review-reporter
node cli.ts --diff samples/change.diff --output review.json --html review.html --sarif review.sarif
```

## Investiga en qué condiciones falla

Usa un nombre de archivo con un espacio y una línea añadida cuyo código empiece por ++. Ambos deben conservar su evidencia exacta sin confundir los estados del analizador.




## Referencias

[Git diff format](https://git-scm.com/docs/diff-format)
[Python subprocess and JSON](https://docs.python.org/3/library/json.html)
