---
name: skill-freeze-inspector
description: Reporta qué parámetros son entrenables, qué capas BatchNorm están en modo eval y si el optimizador está consumiendo realmente los parámetros entrenables
version: 1.0.0
phase: 4
lesson: 5
tags: [computer-vision, transfer-learning, debugging, pytorch]
---

# Inspector de congelación

Los errores de aprendizaje por transferencia se esconden en tres sitios: parámetros que deberían estar congelados y no lo están, parámetros que deberían ser entrenables y no lo son, y optimizadores construidos antes de que cambiara el estado de congelación. Esta skill muestra los tres en una sola pasada.

## Cuándo usarla

- Justo después de establecer `requires_grad` en un subconjunto de parámetros.
- Antes del primer paso de entrenamiento de una ejecución de ajuste fino.
- Después de llamar a `freeze_bn_stats` o a cualquier helper que cambie el modo de BN.
- Cuando la exactitud de validación está atascada en valores aleatorios y sospechas que nada se está entrenando.

## Entradas

- `model`: un `nn.Module` de PyTorch.
- `optimizer`: el optimizador que se usará para el entrenamiento.
- Opcional `expected_frozen_prefixes`: lista de prefijos de nombres de parámetros que deberían estar congelados (p. ej., `["conv1", "bn1", "layer1"]`).

## Pasos

1. **Recorre los parámetros.** Para cada `(name, param)`:
   - registra `requires_grad`
   - registra `shape` y `numel`

2. **Recorre los módulos.** Para cada módulo:
   - si es BatchNorm, registra si está en modo eval y si sus parámetros afines son entrenables.

3. **Inspecciona el optimizador.** Para cada grupo de parámetros:
   - aplana sus `params` en un conjunto de `id(p)`.
   - compáralo con el conjunto de todos los `id(p)` de los parámetros donde `requires_grad == True`.

4. **Detecta los cuatro modos de fallo:**
   - `leaked_train`: un parámetro tiene `requires_grad=True` pero no aparece en el optimizador (el gradiente se calcula pero nunca se aplica).
   - `ghost_train`: un parámetro aparece en el optimizador pero tiene `requires_grad=False` (el estado del optimizador se desperdicia; también puede causar errores si luego vuelves a activar requires_grad).
   - `bn_mismatch`: ya sea (a) una capa BN está en modo train (acumula estadísticas en ejecución) mientras sus parámetros afines (`weight`, `bias`) están congelados, o (b) una capa BN está en modo eval (estadísticas congeladas) mientras sus parámetros afines son entrenables. Ambos estados son inconsistentes y casi siempre son un error.
   - `expected_vs_actual`: algún prefijo listado en `expected_frozen_prefixes` todavía tiene un parámetro entrenable.

## Informe

```
[freeze-inspector]
  model trainable params: <N>
  model frozen params:    <N>
  batchnorm layers in eval mode: <count>
  batchnorm layers in train mode: <count>

[optimizer coverage]
  trainable params fed to optimizer: <M> of <N>
  leaked_train: <list of names> (trainable but not in optimizer)
  ghost_train:  <list of names> (in optimizer but frozen)

[bn audit]
  mismatched layers: <list of names>

[expectations]
  expected_frozen_prefixes: <...>
  violating params:         <list>

[verdict]
  ok | <one-line summary of the most severe issue>
```

## Reglas

- Reporta solo nombres de parámetros; nunca imprimas los pesos en sí.
- Ordena alfabéticamente por nombre de parámetro cada lista.
- Si la cobertura del optimizador es del 100% y no hay desajustes, devuelve `ok` y detente.
- Para `leaked_train`, recomienda siempre reconstruir el optimizador después de que cambió el estado de congelación.
- Para `ghost_train`, recomienda eliminar el grupo de parámetros o establecer `requires_grad=True` si la intención era entrenarlo.
