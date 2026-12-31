# Mide la precisión y la exhaustividad del panel

Etapa 4 de 4. Lee los [requisitos previos del proyecto](../../../README.md) antes de empezar; esta etapa se apoya en los contratos anteriores.

## Qué cambia

Evalúa ids de hallazgo únicos contra un conjunto esperado. La precisión mide cuántos hallazgos predichos eran esperados; la exhaustividad (recall) mide qué parte del conjunto esperado se encontró. Deduplica ambos conjuntos para que los revisores repetidos no puedan inflar la métrica. Cero predicciones producen precisión cero, no una engañosa puntuación perfecta. Prueba entradas reservadas antes de ajustar el quórum.

El límite de esta etapa es `evaluate`. Mantén intacto el comportamiento de las etapas anteriores: el evaluador final ejecuta todas las etapas contra el mismo espacio de trabajo.

## Resuelve un caso concreto

El revisor local amplio predice tres hallazgos con dos verdaderos positivos, así que precision=2/3. El quórum conserva los dos hallazgos esperados: precision=1 y recall=1 en esta muestra. Un presupuesto de 1 deja sin consenso y con recall 0.

```figure
pj-multi-agent-code-review-panel-4
```

Cambia las entradas del laboratorio y calcula el resultado antes de leer sus métricas. La figura calcula a partir de esas entradas; las pruebas de la implementación de abajo siguen siendo la fuente de evidencia de finalización.

## Implementa el contrato

Implementa `evaluate` en tu espacio de trabajo `main.ts`. Lee los tipos exportados en la referencia solo después de intentar el contrato. Conserva los nombres públicos del esqueleto para que las pruebas puedan llamar a tu implementación. Devuelve valores estructurados en lugar de imprimir dentro de la función central; la CLI imprime el resultado final.

Usa el [contrato de API pública](../../../API.md) y las firmas tipadas del esqueleto. Devuelve valores desde las funciones centrales y deja que el controlador provisto se encargue de la entrada de archivos, el análisis de argumentos y la presentación.

Compara las predicciones individuales y combinadas contra el mismo conjunto esperado. Deduplica ambos conjuntos y conserva la huella de la fuente; las métricas de una instantánea distinta no son evidencia comparable.

## Verifica y examina el resultado

Desde la raíz del repositorio, inicializa una vez con `python3 scripts/project_test.py multi-agent-code-review-panel --init learning-artifacts/multi-agent-code-review-panel`. Después evalúa de forma acumulativa:

```bash
python3 scripts/project_test.py multi-agent-code-review-panel --stage 4 --path learning-artifacts/multi-agent-code-review-panel --strict
```

Un espacio de trabajo nuevo debería fallar hasta que implementes el contrato. Cuando hayas completado todas las etapas, ejecuta tu artefacto real con la muestra provista:

```bash
cd learning-artifacts/multi-agent-code-review-panel
node cli.ts --input samples/review.json --output panel.json --html panel.html
```

## Investiga en qué condiciones falla

Deja fuera un caso que encontró un solo revisor. Mide si el quórum pierde ese verdadero positivo antes de presentar el acuerdo como una mejora.

Los revisores locales son heurísticas estáticas distintas, no LLM independientes. El consenso mide respaldo, no verdad. Los callbacks externos deben respetar AbortSignal; un timeout no puede deshacer un efecto secundario remoto.


## Referencias

[AbortController in Node](https://nodejs.org/api/globals.html#class-abortcontroller)
[Node test runner](https://nodejs.org/api/test.html)
