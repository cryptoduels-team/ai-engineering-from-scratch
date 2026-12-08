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

Antes de un training run largo te piden elegir la learning rate pico para un schedule de warmup y cosine. Escribe el sweep que entrena un modelo pequeño con semilla en cada rate candidata, decide cuáles corridas divergieron, elige la mejor rate estable y reporta la rate más pequeña que divergió. Enuncia qué significa "divergió" en código.

## Respuesta corta

Corre el mismo training loop con semilla una vez por rate candidata y registra la loss final y el historial de loss. Una corrida divergió cuando su loss final no es finita o cuando la loss creció a lo largo de la corrida, no solo cuando se volvió NaN. La mejor rate es la loss final más baja entre las corridas estables, con la rate menor en caso de empate, y la rate divergente más pequeña se reporta como el techo, porque acota qué tan alto puede llegar el pico.

## Respuesta completa

### Por qué el pico primero

El consejo de la lección del schedule es barrer el pico antes que nada, porque el pico es la perilla más sensible y su óptimo escala débilmente con el tamaño del modelo. Un sweep en un modelo pequeño es un buen prior para el run largo. La fracción de warmup y el piso importan menos y vienen después.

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

Cada corrida usa la misma semilla para que la única diferencia entre corridas sea la rate. Los resultados están indexados por rate, y el filtro de divergencia corre antes de cualquier argmin, porque una loss final NaN compara como ni mayor ni menor y de otro modo sería seleccionada. Cuando todas las corridas divergieron, `best_lr` devuelve `None` y la grilla debe bajar.

### Qué significa divergió

Una loss que termina finita pero por encima de donde empezó también es una divergencia. Una corrida puede subir durante todo el sweep y aun así devolver un número. Testear solo por valores no finitos marca esa corrida como estable y el sweep entonces recomienda una rate que explotará el run largo después de que termine el warmup.

### Leyendo el resultado

El schedule alcanza el pico al final del warmup y decae hacia el piso. Un pico justo por debajo de la rate divergente más pequeña es agresivo; un pico con margen por debajo de ella sobrevive las normas de gradiente ruidosas de los primeros pasos. Registra la norma del gradiente junto a la rate en la corrida elegida: un warmup bien ajustado muestra la norma subiendo con la rate y estabilizándose, y un pico demasiado alto muestra una norma que permanece alta después del warmup.

## Preguntas de seguimiento

- **Nivel 3:** Dos rates dan la misma loss final. ¿Cuál eliges? Expected: la menor; tiene más margen hasta el techo de divergencia.
- **Nivel 3:** ¿Por qué la práctica compara la rate divergente más pequeña con dos veces la curvatura sobre el pico de la loss? Expected: para una loss cuadrática, gradient descent es estable solo por debajo de ese límite, así que el techo medido debería caer cerca de él y una discrepancia apunta a un bug en el sweep.
- **Nivel 4:** El warmup se fija como un conteo absoluto de pasos. ¿Por qué entonces el sweep en un run corto engaña al largo? Expected: el mismo conteo es una fracción mucho menor de un run largo, así que el run largo se sienta en el pico casi de inmediato; fija el warmup como fracción del total de pasos.

## Respuestas equivocadas

- "Elige la rate con la loss más baja entre todas las corridas." Un NaN o una corrida al alza deben filtrarse primero, de lo contrario el argmin puede devolver una rate divergente.
- "Una corrida divergió solo si la loss es NaN o infinita." Una loss finita que creció a lo largo de la corrida es una divergencia que el run largo también mostrará.
- "Barre primero la longitud del warmup ya que protege el inicio." El pico es la perilla más sensible; la fracción de warmup se ajusta después de él.

## Enseñado en

La [lección del schedule cosine](../../../phases/19-capstone-projects/44-cosine-lr-warmup/) dice que barren el pico primero y registren la norma del gradiente junto a la rate, y el [lab de sweep de learning rate](../../../practice/lab-learning-rate-sweep/) implementa el sweep con su regla de divergencia.