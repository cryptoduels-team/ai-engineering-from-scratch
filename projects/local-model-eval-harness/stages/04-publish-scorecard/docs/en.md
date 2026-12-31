# Publica exactitud y latencia juntas

Etapa 4 de 4. Lee los [requisitos previos del proyecto](../../../README.md) antes de empezar; esta etapa se apoya en los contratos anteriores.

## Qué cambia

La calidad y la latencia miden compensaciones distintas. Usa percentiles de rango más cercano para que la definición sea reproducible en muestras pequeñas. Informa p50 y p95 junto a exactitud, cobertura, calibración y número de predicciones medidas.

La demostración incluida usa latencias grabadas explícitamente sintéticas, no afirmaciones de tiempo sobre ningún modelo local. Sustituye estas por mediciones reales antes de tomar una decisión de rendimiento.

## Resuelve un caso concreto

Las latencias [80,100,120,300,900] tienen p95 de rango más cercano en ceil(.95*5)=5, así que p95=900. El manifiesto de la grabación conserva la revisión del modelo, la revisión del prompt, el hardware y el método de confianza junto a este número.

```figure
pj-local-model-eval-harness-4
```

Cambia las entradas del laboratorio y calcula el resultado antes de leer sus métricas. La figura calcula a partir de esas entradas; las pruebas de implementación de abajo siguen siendo la fuente de evidencia de finalización.

## Implementa el contrato

Implementa `scorecard` según el contrato indicado.

Usa el [contrato de API pública](../../../API.md) y las firmas tipadas del starter. Devuelve valores desde las funciones centrales y deja que el driver provisto se encargue de la entrada de archivos, el análisis de argumentos y la presentación.

record.py envía solo el prompt al endpoint del modelo; las etiquetas esperadas permanecen locales. Usa un reloj monótono alrededor de la solicitud real y pasa la grabación resultante a cli.py.

## Verifica y examina el resultado

Desde la raíz del repositorio, inicializa una vez con `python3 scripts/project_test.py local-model-eval-harness --init learning-artifacts/local-model-eval-harness`. Después evalúa de forma acumulativa:

```bash
python3 scripts/project_test.py local-model-eval-harness --stage 4 --path learning-artifacts/local-model-eval-harness --strict
```

Un espacio de trabajo nuevo debe fallar hasta que implementes el contrato. Cuando todas las etapas estén completas, ejecuta tu artefacto real con la muestra provista:

```bash
cd learning-artifacts/local-model-eval-harness
python3 cli.py samples/input.json --output scorecard.json --html reliability.html
```

## Investiga en qué condiciones falla

Compara dos grabaciones con etiquetas distintas. La CLI debe rechazar la comparación aunque ambos conjuntos de datos tengan el mismo número de casos.

La confianza informada es autoinforme del modelo salvo que tu adaptador defina otro método. El ECE varía con los bins y el conteo de muestras. No se descarga ni se inicia ningún modelo, y la muestra no es un benchmark de hardware.


## Referencias

[Referencia técnica principal](https://docs.python.org/3/library/statistics.html)
