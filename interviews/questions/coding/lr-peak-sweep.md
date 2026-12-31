---
id: lr-peak-sweep
title: Sweep the peak learning rate and mark divergence
card: coding
kind: take-home
level: 3
roles: [applied-ai-engineer, inference-engineer, ai-data-engineer, ai-evaluation-reliability-engineer]
rounds: [coding, take-home]
tags: [learning-rate, sweep, divergence, schedule]
minutes: 25
lessons: [phases/19-capstone-projects/44-cosine-lr-warmup]
manuals: []
practice: [lab-learning-rate-sweep]
cheatsheet: [optimizers-schedules]
related: [coding/adamw-decoupled-decay]
updated: 2026-11-03
---

Antes de un training run largo te piden elegir la tasa de aprendizaje pico para un schedule de warmup y cosine. Escribe el sweep que entrena un modelo pequeño con semilla en cada rate candidata, decide cuáles corridas divergieron, elige la mejor rate estable y reporta la rate más pequeña que divergió. Enuncia qué significa "divergió" en código.

## Respuesta corta

Corre el mismo training loop con semilla una vez por rate candidata y registra la pérdida final y el historial de loss. Una ejecución divergió cuando su loss final no es finita o cuando la pérdida creció a lo largo de la ejecución, no solo cuando se volvió NaN. La mejor rate es la pérdida final más baja entre las ejecuciones estables, con la rate menor en caso de empate, y la rate divergente más pequeña se reporta como el techo, porque acota qué tan alto puede llegar el pico.

## Respuesta completa

### Por qué el pico primero

El consejo de la lección del schedule es barrer el pico antes que nada, porque el pico es la perilla más sensible y su óptimo escala débilmente con el tamaño del modelo. Un sweep en un modelo pequeño es un buen prior para la ejecución larga. La fracción de warmup y el piso importan menos y vienen después.

### El sweep

```python
def is_diverged(losses):
    final = losses[-1]
    return not np.isfinite(final) or final > losses[0]


def run_sweep(rates, train_fn, seed):
    results = {}
    for lr in rates:
        losses = train_fn(lr, seed)
        results[lr] = (losses[-1], is_diverged(losses))
    return results


def best_lr(results):
    stable = [(loss, lr) for lr, (loss, div) in results.items() if not div]
    return min(stable)[1] if stable else None


def smallest_diverging_lr(results):
    div = [lr for lr, (_, d) in results.items() if d]
    return min(div) if div else None
```

Cada ejecución usa la misma semilla para que la única diferencia entre corridas sea la rate. Los resultados están indexados por rate, y el filtro de divergencia corre antes de cualquier argmin, porque una pérdida final NaN compara como ni mayor ni menor y de otro modo sería seleccionada. Cuando todas las ejecuciones divergieron, `best_lr` devuelve `None` y la grilla debe bajar.

### Qué significa divergió

Una pérdida que termina finita pero por encima de donde empezó también es una divergencia. Una ejecución puede subir durante todo el sweep y aun así devolver un número. Probar solo por valores no finitos marca esa corrida como estable y el sweep entonces recomienda una rate que explotará la ejecución larga después de que termine el warmup.

### Leyendo el resultado

El schedule alcanza el pico al final del warmup y decae hacia el piso. Un pico justo por debajo de la rate divergente más pequeña es agresivo; un pico con margen por debajo de ella sobrevive las normas de gradiente ruidosas de los primeros pasos. Registra la norma del gradiente junto a la rate en la ejecución elegida: un warmup bien ajustado muestra la norma subiendo con la rate y estabilizándose, y un pico demasiado alto muestra una norma que permanece alta después del warmup.

## Preguntas de seguimiento

- **Nivel 3:** Dos rates dan la misma loss final. ¿Cuál eliges? Esperado: la menor; tiene más margen hasta el techo de divergencia.
- **Nivel 3:** ¿Por qué la práctica compara la rate divergente más pequeña con dos veces la curvatura sobre el pico de la pérdida? Esperado: para una pérdida cuadrática, gradient descent es estable solo por debajo de ese límite, así que el techo medido debería caer cerca de él y una discrepancia apunta a un bug en el sweep.
- **Nivel 4:** El warmup se fija como un conteo absoluto de pasos. ¿Por qué entonces el sweep en una ejecución corta engaña al largo? Esperado: el mismo conteo es una fracción mucho menor de una ejecución larga, así que la ejecución larga se sienta en el pico casi de inmediato; fija el warmup como fracción del total de pasos.

## Respuestas equivocadas

- "Elige la rate con la loss más baja entre todas las corridas." Un NaN o una ejecución al alza deben filtrarse primero, de lo contrario el argmin puede devolver una rate divergente.
- "Una corrida divergió solo si la loss es NaN o infinita." Una pérdida finita que creció a lo largo de la ejecución es una divergencia que la ejecución larga también mostrará.
- "Barre primero la longitud del warmup ya que protege el inicio." El pico es la perilla más sensible; la fracción de warmup se ajusta después de él.

## Enseñado en

La [lección del schedule cosine](../../../phases/19-capstone-projects/44-cosine-lr-warmup/) dice que barren el pico primero y registren la norma del gradiente junto a la rate, y el [lab de sweep de learning rate](../../../practice/lab-learning-rate-sweep/) implementa el sweep con su regla de divergencia.