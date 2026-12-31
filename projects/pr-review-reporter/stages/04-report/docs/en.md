# Publica un informe local que muestre el código como texto

Etapa 4 de 4. Lee los [requisitos previos del proyecto](../../../README.md) antes de empezar; esta etapa se apoya en los contratos anteriores.

## Qué cambia

Renderiza un informe autocontenido con ubicaciones en el código, evidencia citada, gravedad y mensaje. Escapa el texto del código con el mismo cuidado que la prosa: un diff puede contener HTML ejecutable. Mantén la publicación externa fuera de la herramienta. La CLI escribe review.html en local e imprime un resumen legible por máquina para automatización.

El límite de esta etapa es `escapeHTML, render`. Mantén intacto el comportamiento de las etapas anteriores: el evaluador final ejecuta todas las etapas contra el mismo espacio de trabajo.

## Resuelve un caso concreto

La CLI lee un parche provisto, valida los candidatos, combina los duplicados y escribe ubicaciones coincidentes en review.json, review.html y review.sarif. El SHA-256 del diff vincula el informe con los bytes exactos del parche.

```figure
pj-pr-review-reporter-4
```

Cambia las entradas del laboratorio y calcula el resultado antes de leer sus métricas. La figura calcula a partir de esas entradas; las pruebas de la implementación de abajo siguen siendo la fuente de evidencia de finalización.

## Implementa el contrato

Implementa `escapeHTML, render` en tu espacio de trabajo `main.ts`. Lee los tipos exportados en la referencia solo después de intentar el contrato. Conserva los nombres públicos del esqueleto para que las pruebas puedan llamar a tu implementación. Devuelve valores estructurados en lugar de imprimir dentro de la función central; la CLI imprime el resultado final.

Usa el [contrato de API pública](../../../API.md) y las firmas tipadas del esqueleto. Devuelve valores desde las funciones centrales y deja que el controlador provisto se encargue de la entrada de archivos, el análisis de argumentos y la presentación.

Trata los fragmentos de código fuente como HTML no confiable. Usa un arreglo de argumentos para el modo Git y mantén todas las salidas en local; un artefacto de revisión debe poder inspeccionarse antes de publicar nada.

## Verifica y examina el resultado

Desde la raíz del repositorio, inicializa una vez con `python3 scripts/project_test.py pr-review-reporter --init learning-artifacts/pr-review-reporter`. Después evalúa de forma acumulativa:

```bash
python3 scripts/project_test.py pr-review-reporter --stage 4 --path learning-artifacts/pr-review-reporter --strict
```

Un espacio de trabajo nuevo debería fallar hasta que implementes el contrato. Cuando hayas completado todas las etapas, ejecuta tu artefacto real con la muestra provista:

```bash
cd learning-artifacts/pr-review-reporter
node cli.ts --diff samples/change.diff --output review.json --html review.html --sarif review.sarif
```

## Investiga en qué condiciones falla

Crea un parche reservado independiente con un nombre de archivo entrecomillado y TLS desactivado. Verifica su región SARIF region.startLine contra git diff, después cambia el parche y observa cómo cambia la huella.

Los cuatro detectores léxicos son candidatos de revisión acotados, no un veredicto de explotación. Los diffs binarios y combinados quedan fuera de alcance. Las rutas entrecomilladas de Git se decodifican antes de validar el recorrido y el anclaje. No se publica ningún comentario remoto de PR.


## Referencias

[Git diff format](https://git-scm.com/docs/diff-format)
[Python subprocess and JSON](https://docs.python.org/3/library/json.html)
