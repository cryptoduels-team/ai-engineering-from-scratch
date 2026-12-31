# Mide la calibración de confianza

Etapa 3 de 4. Lee los [requisitos previos del proyecto](../../../README.md) antes de empezar; esta etapa se apoya en los contratos anteriores.

## Qué cambia

Un modelo que se equivoca con un 99 por ciento de confianza es más peligroso para un enrutador automático que un modelo que admite su incertidumbre. El error de calibración esperado agrupa las predicciones por confianza y compara la confianza promedio con la corrección real.

ECE depende de la elección de bins y del conteo de muestras. Informa cada bin no vacío, su tamaño y su brecha. Una muestra diminuta o un ECE aparentemente bajo no establecen probabilidades calibradas en tareas nuevas.

## Resuelve un caso concreto

Cuatro predicciones con confianza 0.9 contienen tres respuestas correctas. Su exactitud observada es 0.75 y la brecha de su único bin es 0.15. Un segundo bin con una respuesta incorrecta y segura debe ponderarse por una muestra, no igual que el bin de cuatro muestras.

```figure
pj-local-model-eval-harness-3
```

Cambia las entradas del laboratorio y calcula el resultado antes de leer sus métricas. La figura calcula a partir de esas entradas; las pruebas de implementación de abajo siguen siendo la fuente de evidencia de finalización.

## Implementa el contrato

Implementa `calibration` según el contrato indicado.

Usa el [contrato de API pública](../../../API.md) y las firmas tipadas del starter. Devuelve valores desde las funciones centrales y deja que el driver provisto se encargue de la entrada de archivos, el análisis de argumentos y la presentación.

Coloca la confianza 1.0 en el bin final con min(index,bins-1). Informa los conteos de bins no vacíos junto al ECE para que el promedio no pueda ocultar evidencia diminuta.

## Verifica y examina el resultado

Desde la raíz del repositorio, inicializa una vez con `python3 scripts/project_test.py local-model-eval-harness --init learning-artifacts/local-model-eval-harness`. Después evalúa de forma acumulativa:

```bash
python3 scripts/project_test.py local-model-eval-harness --stage 3 --path learning-artifacts/local-model-eval-harness --strict
```

Un espacio de trabajo nuevo debe fallar hasta que implementes el contrato. Cuando todas las etapas estén completas, ejecuta tu artefacto real con la muestra provista:

```bash
cd learning-artifacts/local-model-eval-harness
python3 cli.py samples/input.json --output scorecard.json --html reliability.html
```

## Investiga en qué condiciones falla

Divide los mismos registros en cinco y en diez bins. Explica por qué cambia el ECE aunque las respuestas del modelo no cambiaron.




## Referencias

[Referencia técnica principal](https://docs.python.org/3/library/statistics.html)
