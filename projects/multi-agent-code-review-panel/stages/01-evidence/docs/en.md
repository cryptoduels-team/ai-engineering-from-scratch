# Valida la evidencia de quien revisa

Etapa 1 de 4. Lee los [requisitos previos del proyecto](../../../README.md) antes de empezar; esta etapa se apoya en los contratos anteriores.

## Qué cambia

Exige un archivo presente en la instantánea provista, una línea positiva contada desde uno, una cita exacta no vacía, un id de regla estable y una gravedad de uno a tres. La validación de la evidencia es compartida por todos los revisores. Protege la frontera de agregación frente a ubicaciones inventadas, pero el acuerdo y el texto citado todavía no demuestran que un hallazgo sea correcto.

El límite de esta etapa es `validateFinding`. Mantén intacto el comportamiento de las etapas anteriores: el evaluador final ejecuta todas las etapas contra el mismo espacio de trabajo.

## Resuelve un caso concreto

Un revisor afirma que la línea 99 de run.ts contiene eval(input), pero la instantánea provista tiene tres líneas. Recházalo antes de contar el respaldo, aunque un segundo revisor repita la misma ubicación inventada.

```figure
pj-multi-agent-code-review-panel-1
```

Cambia las entradas del laboratorio y calcula el resultado antes de leer sus métricas. La figura calcula a partir de esas entradas; las pruebas de la implementación de abajo siguen siendo la fuente de evidencia de finalización.

## Implementa el contrato

Implementa `validateFinding` en tu espacio de trabajo `main.ts`. Lee los tipos exportados en la referencia solo después de intentar el contrato. Conserva los nombres públicos del esqueleto para que las pruebas puedan llamar a tu implementación. Devuelve valores estructurados en lugar de imprimir dentro de la función central; la CLI imprime el resultado final.

Usa el [contrato de API pública](../../../API.md) y las firmas tipadas del esqueleto. Devuelve valores desde las funciones centrales y deja que el controlador provisto se encargue de la entrada de archivos, el análisis de argumentos y la presentación.

Usa una búsqueda de archivo por propiedad propia y una conversión de línea contada desde uno. Una cita exacta no vacía respalda solo la ubicación; no demuestra la gravedad ni la afirmación causal.

## Verifica y examina el resultado

Desde la raíz del repositorio, inicializa una vez con `python3 scripts/project_test.py multi-agent-code-review-panel --init learning-artifacts/multi-agent-code-review-panel`. Después evalúa de forma acumulativa:

```bash
python3 scripts/project_test.py multi-agent-code-review-panel --stage 1 --path learning-artifacts/multi-agent-code-review-panel --strict
```

Un espacio de trabajo nuevo debería fallar hasta que implementes el contrato. Cuando hayas completado todas las etapas, ejecuta tu artefacto real con la muestra provista:

```bash
cd learning-artifacts/multi-agent-code-review-panel
node cli.ts --input samples/review.json --output panel.json --html panel.html
```

## Investiga en qué condiciones falla

Pasa un hallazgo externo registrado por la CLI contra una instantánea del código que haya cambiado. Debe fallar la misma verificación de cita que los revisores locales.




## Referencias

[AbortController in Node](https://nodejs.org/api/globals.html#class-abortcontroller)
[Node test runner](https://nodejs.org/api/test.html)
