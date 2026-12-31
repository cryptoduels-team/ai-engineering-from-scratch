# Verifica y combina hallazgos

Etapa 3 de 4. Lee los [requisitos previos del proyecto](../../../README.md) antes de empezar; esta etapa se apoya en los contratos anteriores.

## Qué cambia

Exige una ubicación existente en una línea añadida y una subcadena exacta no vacía del código fuente para cada candidato. Rechaza archivos inventados, ubicaciones en líneas eliminadas, citas vacías y valores de gravedad no válidos. Combina los hallazgos por archivo, línea y regla; conserva la gravedad más fuerte cuando los revisores discrepan. La verificación de cita establece respaldo de ubicación, no la verdad de una afirmación de seguridad, que todavía necesita revisión.

El límite de esta etapa es `verify, merge`. Mantén intacto el comportamiento de las etapas anteriores: el evaluador final ejecuta todas las etapas contra el mismo espacio de trabajo.

## Resuelve un caso concreto

Una sugerencia de modelo cita el archivo correcto pero entrecomilla una línea eliminada. Ese texto está ausente de la evidencia de líneas añadidas y debe rechazarse. Dos informes respaldados para la misma tupla (file,line,rule) se combinan usando la gravedad más fuerte.

```figure
pj-pr-review-reporter-3
```

Cambia las entradas del laboratorio y calcula el resultado antes de leer sus métricas. La figura calcula a partir de esas entradas; las pruebas de la implementación de abajo siguen siendo la fuente de evidencia de finalización.

## Implementa el contrato

Implementa `verify, merge` en tu espacio de trabajo `main.ts`. Lee los tipos exportados en la referencia solo después de intentar el contrato. Conserva los nombres públicos del esqueleto para que las pruebas puedan llamar a tu implementación. Devuelve valores estructurados en lugar de imprimir dentro de la función central; la CLI imprime el resultado final.

Usa el [contrato de API pública](../../../API.md) y las firmas tipadas del esqueleto. Devuelve valores desde las funciones centrales y deja que el controlador provisto se encargue de la entrada de archivos, el análisis de argumentos y la presentación.

Separa las colecciones aceptadas y rechazadas para que depurar una revisión no exija confiar en cada sugerencia. Trata el JSON provisto como dato desconocido: exige un arreglo exterior y después rechaza nulos, arreglos y entradas que no sean objetos antes de acceder a los campos. Exige los campos de texto file, quote, rule y message, una línea entera positiva, una gravedad admitida y una cita, regla y mensaje no vacíos tras recortar. Conserva las entradas mal formadas en `rejected`; las vecinas válidas deben llegar igualmente al renderizado y a la exportación SARIF.

## Verifica y examina el resultado

Desde la raíz del repositorio, inicializa una vez con `python3 scripts/project_test.py pr-review-reporter --init learning-artifacts/pr-review-reporter`. Después evalúa de forma acumulativa:

```bash
python3 scripts/project_test.py pr-review-reporter --stage 3 --path learning-artifacts/pr-review-reporter --strict
```

Un espacio de trabajo nuevo debería fallar hasta que implementes el contrato. Cuando hayas completado todas las etapas, ejecuta tu artefacto real con la muestra provista:

```bash
cd learning-artifacts/pr-review-reporter
node cli.ts --diff samples/change.diff --output review.json --html review.html --sarif review.sarif
```

## Investiga en qué condiciones falla

Cambia solo el número de línea de un candidato válido. Confirma que una cita idéntica en otra parte no mueve el hallazgo en silencio.




## Referencias

[Git diff format](https://git-scm.com/docs/diff-format)
[Python subprocess and JSON](https://docs.python.org/3/library/json.html)
