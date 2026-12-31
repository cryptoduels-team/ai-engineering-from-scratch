# Valida registros de predicciones

Etapa 1 de 4. Lee los [requisitos previos del proyecto](../../../README.md) antes de empezar; esta etapa se apoya en los contratos anteriores.

## Qué cambia

Un registro de predicción es evidencia: id, answer, confidence y latencia medida. Exige ids únicos y números finitos. De lo contrario, NaN puede colarse en las comparaciones y convertir un fallo en un informe aparentemente válido.

El harness consume grabaciones para que cada prueba de métrica corra sin un modelo. Para evaluar un modelo local real, graba sus respuestas con el mismo contrato y conserva el entorno de ejecución junto al JSON resultante.

## Resuelve un caso concreto

Dos registros con idcase-a vuelven ambigua la unión con las etiquetas, así que la validación los rechaza aunque sus respuestas coincidan. La confianza debe ser finita y estar dentro de 0..1; NaN debe fallar antes de cualquier comparación o promedio.

```figure
pj-local-model-eval-harness-1
```

Cambia las entradas del laboratorio y calcula el resultado antes de leer sus métricas. La figura calcula a partir de esas entradas; las pruebas de implementación de abajo siguen siendo la fuente de evidencia de finalización.

## Implementa el contrato

Implementa `validate` según el contrato indicado.

Usa el [contrato de API pública](../../../API.md) y las firmas tipadas del starter. Devuelve valores desde las funciones centrales y deja que el driver provisto se encargue de la entrada de archivos, el análisis de argumentos y la presentación.

Un booleano es una subclase de entero en Python pero no es una medida de latencia. Conserva answer, confidence, latency e id juntos para que las métricas posteriores no se alineen por accidente según la posición en el arreglo.

## Verifica y examina el resultado

Desde la raíz del repositorio, inicializa una vez con `python3 scripts/project_test.py local-model-eval-harness --init learning-artifacts/local-model-eval-harness`. Después evalúa de forma acumulativa:

```bash
python3 scripts/project_test.py local-model-eval-harness --stage 1 --path learning-artifacts/local-model-eval-harness --strict
```

Un espacio de trabajo nuevo debe fallar hasta que implementes el contrato. Cuando todas las etapas estén completas, ejecuta tu artefacto real con la muestra provista:

```bash
cd learning-artifacts/local-model-eval-harness
python3 cli.py samples/input.json --output scorecard.json --html reliability.html
```

## Investiga en qué condiciones falla

Reordena las filas de predicción y demuestra que la puntuación no cambia. Luego duplica un id y confirma que la ejecución falla en lugar de contarlo dos veces.




## Referencias

[Referencia técnica principal](https://docs.python.org/3/library/statistics.html)
