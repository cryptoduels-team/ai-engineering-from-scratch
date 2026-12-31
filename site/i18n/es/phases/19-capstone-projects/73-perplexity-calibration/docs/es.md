# Perplejidad y calibración

> Si tu modelo dice estar un 90 por ciento seguro en mil respuestas y acierta seiscientas, no está bien calibrado. La calibración es la mitad de una evaluación confiable. La otra mitad es la perplejidad, que te dice si el modelo considera siquiera plausible el texto retenido.

**Tipo:** Construir
**Lenguajes:** Python
**Prerrequisitos:** Fundamentos de Fase 19 Track B, lecciones 70 y 71
**Tiempo:** ~90 min

## Objetivos de aprendizaje

- Calcular la perplejidad a nivel de token sobre un corpus retenido a partir de las log-probabilidades negativas por token que suministra el adaptador del modelo.
- Calcular el error de calibración esperado (ECE) de un clasificador o de una evaluación de opciones múltiples a partir de probabilidades predichas agrupadas en bins.
- Calcular la puntuación de Brier (error cuadrático medio frente al indicador de acierto) y explicar cuándo hace lo que el ECE no hace.
- Construir los datos del diagrama de fiabilidad necesarios para trazar una curva de confianza frente a exactitud.
- Integrar los tres en el harness de evaluación para que el runner pueda adjuntar los números `perplexity`, `ece` y `brier` a un informe del modelo.

```figure
cd-reliability-diagram
```

## Qué te dice la perplejidad

La perplejidad es la media exponenciada de la log-verosimilitud negativa por token. Cuanto más baja, mejor. Una perplejidad de uno significa que el modelo asigna probabilidad uno a cada token real. Una perplejidad igual al tamaño del vocabulario significa que el modelo es uniforme y no aprendió nada. Los números reales quedan en medio: un modelo base fuerte de 2026 sobre WikiText-103 se sitúa entre ocho y doce. Uno malo sobre el mismo texto se sitúa por encima de cincuenta.

El harness no calcula las log-probabilidades por sí mismo. Estas provienen del adaptador del modelo. El harness agrega: toma una lista de log-probabilidades por token, una lista de conteos de tokens por secuencia y devuelve la perplejidad del corpus.

```python
def perplexity(neg_log_probs, token_counts):
    total_nll = sum(neg_log_probs)
    total_tokens = sum(token_counts)
    return math.exp(total_nll / total_tokens)
```

La implementación gestiona los casos límite de cero tokens y verifica mediante aserciones que las log-probabilidades negativas son no negativas. Un error común es olvidar la negación: un adaptador que devuelve `log p` en lugar de `-log p` produce una perplejidad inferior a uno, lo cual es imposible. La función lo detecta como una violación del contrato.

## Qué mide el ECE

El error de calibración esperado agrupa las predicciones por su confianza en un número fijo de bins y después mide la brecha media entre confianza y exactitud en los bins, ponderada por el tamaño de cada bin.

```mermaid
flowchart TD
    A[N predicciones con confianza p y acierto y] --> B[agrupar por p en M bins]
    B --> C[para cada bin calcular confianza media y exactitud media]
    C --> D[brecha = abs conf media - exactitud media]
    D --> E[ponderado por tamaño del bin / N]
    E --> F[ECE = suma de brechas ponderadas]
```

La formulación estándar usa diez bins de igual anchura sobre `[0, 1]`. La implementación admite cualquier número entero positivo. Exponemos un parámetro `bins` para que el runner pueda elegir entre la convención de publicación (10) y la convención de comparación (15).

El ECE está sesgado por el número de bins y por el tamaño de la muestra. Con diez bins y cien predicciones, no se puede distinguir un ECE de 0.02 del ruido aleatorio. La implementación devuelve el número de bins poblados junto con el ECE, para que el runner pueda negarse a reportar un único número cuando hay demasiadas pocas muestras.

## Qué hace la puntuación de Brier que el ECE no hace

El ECE solo considera la brecha media de cada bin. Toma la brecha absoluta por bin, así que las brechas de bins distintos no se cancelan. Dentro de un bin sí pueden: si algunas predicciones de un bin están sobreconfiadas y otras subconfiadas, las medias del bin pueden coincidir y ese bin aporta casi nada al ECE, mientras que cada predicción está mal calibrada. La puntuación de Brier mide el error cuadrático frente al resultado real por predicción, así que penaliza directamente la dispersión.

Para resultados binarios, la puntuación de Brier es `mean((p_i - y_i)^2)`. Se descompone en fiabilidad, resolución e incertidumbre. Calculamos la puntuación y la descomposición. El runner reporta el escalar pero registra la descomposición para el dashboard.

```python
def brier(p, y):
    return float(np.mean((p - y) ** 2))
```

## Datos del diagrama de fiabilidad

Un diagrama de fiabilidad representa la confianza predicha frente a la exactitud empírica en cada bin. La diagonal es la calibración perfecta. La función devuelve tres arrays: la confianza media por bin, la exactitud media por bin y el conteo por bin. El código de trazado vive aguas abajo; esta lección se detiene en la forma de los datos.

```mermaid
flowchart LR
    A[predicciones, confianzas] --> B[bordes de bins 0 a 1]
    B --> C[confianza media por bin]
    B --> D[exactitud media por bin]
    B --> E[conteo por bin]
    C --> R[tripleta de datos de fiabilidad]
    D --> R
    E --> R
```

La tupla devuelta es lo que una capa llamante necesita para dibujar el gráfico o calcular una variante de ECE personalizada (ECE adaptativo, ECE de barrido, etc.). Devolvemos arrays de numpy para que el código aguas abajo no tenga que hacer la conversión.

## Fuentes de confianza

El harness no asume que la confianza provenga del softmax. Acepta cualquier número en `[0, 1]` por predicción. Para las tareas de opciones múltiples la confianza natural es `softmax over option log-likelihoods`. Para texto libre la confianza natural es la probabilidad autoinformada del modelo o la exponencial de la log-verosimilitud media. La evaluación solo consume el número. De dónde viene es trabajo del adaptador.

## Casos límite

- Todas las predicciones incorrectas: el ECE es la confianza media, la puntuación de Brier es alta y la perplejidad es lo que el modelo piense del texto.
- Todas las predicciones correctas con alta confianza: ECE cercano a cero, Brier cercano a cero.
- Predictor perfectamente incierto en p=0.5: cada predicción cae en un único bin, así que el ECE es `|0.5 - accuracy|`. La puntuación de Brier es exactamente 0.25, porque `(0.5 - y)^2 = 0.25` tanto si `y` es 0 como si es 1.
- Entrada vacía: ECE, Brier y fiabilidad devuelven `0.0` (o arrays rellenos de ceros). La perplejidad devuelve `NaN` para el caso de cero tokens. Ninguna de estas rutas emite una advertencia; el runner inspecciona los valores y decide si reportar u omitir.

Estos casos están incorporados en los tests. Un modelo real sobre un benchmark real no los alcanzará, pero un adaptador con errores o una muestra muy pequeña sí, y el runner no debería fallar.

## Despacho

La calibración no es una métrica por tarea como F1. Es un informe por modelo. El runner acumula los pares `(confidence, correct)` a lo largo de toda la evaluación y calcula ECE, Brier y los datos de fiabilidad una sola vez. La perplejidad se calcula sobre un corpus de texto retenido, separada de la puntuación tarea a tarea.

La interfaz es:

```python
report = CalibrationReport.from_predictions(confidences, correct)
report.ece          # float
report.brier        # float
report.reliability  # tuple of three numpy arrays
report.populated_bins  # int
```

`PerplexityResult.from_token_nll(neg_log_probs, token_counts)` devuelve la perplejidad y la log-verosimilitud negativa media por token.

## Lo que esta lección no hace

No llama a un modelo. No implementa softmax. No estima la confianza a partir de los tokens de salida; eso es trabajo del adaptador. No hace escalado por temperatura ni Platt scaling; esas son correcciones a posteriori que viven en otra lección. El objetivo de esta lección es que los tres números (perplejidad, ECE, Brier) sean confiables y reproducibles.

## Cómo leer el código

`main.py` define `perplexity`, `expected_calibration_error`, `brier_score`, `reliability_diagram` y las dataclasses `CalibrationReport` / `PerplexityResult`. La demo se ejecuta sobre predicciones sintéticas donde se conoce la respuesta correcta: un modelo bien calibrado, uno sobreconfiado y uno subconfiado. Los tests en `code/tests/test_calibration.py` fijan cada caso límite, además de valores de referencia para los predictores sintéticos.

Lee `main.py` de arriba a abajo. El orden de las funciones va de lo escalar a lo vectorial y al informe. Cada función tiene un docstring breve con la matemática y el contrato.

## Para profundizar

La calibración es el eje más ignorado en la evaluación publicada. La mayoría de los leaderboards reportan un único número de exactitud y lo dan por terminado. Un modelo que gana en exactitud pero pierde en Brier es un despliegue en producción peor que un modelo que puntúa unos puntos menos en exactitud pero reporta su incertidumbre de manera confiable. Una vez que tengas la infraestructura de calibración en marcha, añade el escalado por temperatura sobre una porción de validación retenida, recalcula el ECE y observa cómo se reduce la brecha. Eso es una lección aparte, pero la base vive aquí.