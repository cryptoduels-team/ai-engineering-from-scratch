# Genera candidatos de revisión acotados

Etapa 2 de 4. Lee los [requisitos previos del proyecto](../../../README.md) antes de empezar; esta etapa se apoya en los contratos anteriores.

## Qué cambia

Construye detectores estáticos explícitos para eval dinámico, ejecución de shell, validación TLS desactivada y manejadores catch vacíos. Inspecciona solo las líneas añadidas. Estos patrones producen candidatos de revisión, no una prueba de comportamiento explotable. Mantener estables los ids de regla hace posible la deduplicación cuando un revisor de modelo posterior informa de la misma inquietud.

El límite de esta etapa es `inspect`. Mantén intacto el comportamiento de las etapas anteriores: el evaluador final ejecuta todas las etapas contra el mismo espacio de trabajo.

## Resuelve un caso concreto

El parche añade eval(input) y un comentario que dice // eval(input) is dangerous. La línea con aspecto ejecutable emite un candidato de eval dinámico; el comentario inicial se suprime.

```figure
pj-pr-review-reporter-2
```

Cambia las entradas del laboratorio y calcula el resultado antes de leer sus métricas. La figura calcula a partir de esas entradas; las pruebas de la implementación de abajo siguen siendo la fuente de evidencia de finalización.

## Implementa el contrato

Implementa `inspect` en tu espacio de trabajo `main.ts`. Lee los tipos exportados en la referencia solo después de intentar el contrato. Conserva los nombres públicos del esqueleto para que las pruebas puedan llamar a tu implementación. Devuelve valores estructurados en lugar de imprimir dentro de la función central; la CLI imprime el resultado final.

Usa el [contrato de API pública](../../../API.md) y las firmas tipadas del esqueleto. Devuelve valores desde las funciones centrales y deja que el controlador provisto se encargue de la entrada de archivos, el análisis de argumentos y la presentación.

Los ids de regla estables permiten que otro revisor informe de la misma inquietud sin crear hallazgos duplicados. Estas expresiones regulares siguen sin un AST y pueden malinterpretar cadenas o construcciones multilínea; nombra esa limitación en cada informe.

## Verifica y examina el resultado

Desde la raíz del repositorio, inicializa una vez con `python3 scripts/project_test.py pr-review-reporter --init learning-artifacts/pr-review-reporter`. Después evalúa de forma acumulativa:

```bash
python3 scripts/project_test.py pr-review-reporter --stage 2 --path learning-artifacts/pr-review-reporter --strict
```

Un espacio de trabajo nuevo debería fallar hasta que implementes el contrato. Cuando hayas completado todas las etapas, ejecuta tu artefacto real con la muestra provista:

```bash
cd learning-artifacts/pr-review-reporter
node cli.ts --diff samples/change.diff --output review.json --html review.html --sarif review.sarif
```

## Investiga en qué condiciones falla

Prueba un literal de cadena que contenga eval(. Decide si añadir análisis de estado léxico o dejar el caso como candidato documentado que requiere revisión.




## Referencias

[Git diff format](https://git-scm.com/docs/diff-format)
[Python subprocess and JSON](https://docs.python.org/3/library/json.html)
