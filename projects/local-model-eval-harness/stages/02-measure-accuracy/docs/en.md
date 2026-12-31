# Mide exactitud de respuesta exacta normalizada

Etapa 2 de 4. Lee los [requisitos previos del proyecto](../../../README.md) antes de empezar; esta etapa se apoya en los contratos anteriores.

## Qué cambia

La coincidencia de respuesta exacta es adecuada para salidas restringidas como etiquetas y respuestas de referencia cortas. Normaliza solo mayúsculas y espacios en blanco; no elimines hechos ni puntuación para inflar una puntuación.

Exige una predicción por cada ítem etiquetado y rechaza ids desconocidos. Las predicciones faltantes cuentan como incorrectas en el denominador. La métrica de cobertura revela cuánto del conjunto de datos se intentó realmente.

## Resuelve un caso concreto

Con diez etiquetas, seis predicciones correctas, dos predicciones erróneas y dos predicciones faltantes, la exactitud es 6/10 y la cobertura es 8/10. Dividir entre ocho premiaría a un sistema por evitar los casos difíciles.

```figure
pj-local-model-eval-harness-2
```

Cambia las entradas del laboratorio y calcula el resultado antes de leer sus métricas. La figura calcula a partir de esas entradas; las pruebas de implementación de abajo siguen siendo la fuente de evidencia de finalización.

## Implementa el contrato

Implementa `accuracy` según el contrato indicado.

Usa el [contrato de API pública](../../../API.md) y las firmas tipadas del starter. Devuelve valores desde las funciones centrales y deja que el driver provisto se encargue de la entrada de archivos, el análisis de argumentos y la presentación.

Normaliza solo mayúsculas y espacios en blanco repetidos para esta tarea. Conserva intactos la puntuación y los hechos. Rechaza los ids de predicción ausentes del mapa de etiquetas esperadas.

## Verifica y examina el resultado

Desde la raíz del repositorio, inicializa una vez con `python3 scripts/project_test.py local-model-eval-harness --init learning-artifacts/local-model-eval-harness`. Después evalúa de forma acumulativa:

```bash
python3 scripts/project_test.py local-model-eval-harness --stage 2 --path learning-artifacts/local-model-eval-harness --strict
```

Un espacio de trabajo nuevo debe fallar hasta que implementes el contrato. Cuando todas las etapas estén completas, ejecuta tu artefacto real con la muestra provista:

```bash
cd learning-artifacts/local-model-eval-harness
python3 cli.py samples/input.json --output scorecard.json --html reliability.html
```

## Investiga en qué condiciones falla

Registra solo una respuesta fácil y correcta de un conjunto de diez casos. Predice exactitud 0.1 y cobertura 0.1 antes de ejecutar el evaluador.




## Referencias

[Referencia técnica principal](https://docs.python.org/3/library/statistics.html)
