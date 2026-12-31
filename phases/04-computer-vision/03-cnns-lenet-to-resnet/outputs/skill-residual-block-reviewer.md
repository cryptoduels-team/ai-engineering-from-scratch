---
name: skill-residual-block-reviewer
description: Revisa un bloque residual de PyTorch en busca de corrección de conexiones skip, colocación de BN, orden de activaciones y alineación de formas
version: 1.0.0
phase: 4
lesson: 3
tags: [computer-vision, resnet, code-review, pytorch]
---

# Revisor de bloques residuales

Revisor enfocado para cualquier `nn.Module` de PyTorch que afirme implementar un bloque residual. Detecta los cuatro errores que causan casi toda reescritura de ResNet rota.

## Cuándo usarla

- Alguien escribió un BasicBlock o Bottleneck personalizado y la pérdida es NaN o la exactitud está atascada.
- Portas un bloque de un framework a otro y quieres verificar la equivalencia.
- Revisas un PR que cambia las entrañas de ResNet (pre-activación, squeeze-excite, antialiasing).
- Un modelo funciona bien con entradas del tamaño de CIFAR pero falla con la resolución de ImageNet porque el atajo es incorrecto.

## Entradas

- Una definición de clase de PyTorch, ya sea como texto fuente o como ruta importable.
- Opcional `variant`: `basic` | `bottleneck` | `preact` | `seblock`.

## Cuatro comprobaciones

### 1. Alineación de formas del atajo

Para cualquier bloque con `stride != 1` o `in_channels != out_channels`, la ruta del atajo **debe** ser un módulo que iguale la forma: normalmente una conv 1x1 más BN. Un `nn.Identity()` desnudo en ese caso es un error de desajuste de forma garantizado en la pasada hacia adelante.

Diagnóstico:
```
[shortcut]
  detected:  nn.Identity | 1x1 Conv + BN | 1x1 Conv + BN + ReLU | other
  required:  shape-matching Conv if (stride != 1 or in_c != out_c) else Identity
  verdict:   ok | wrong | unnecessarily heavy
```

### 2. Colocación de BN respecto a la suma

La suma `out + shortcut(x)` debe ocurrir **antes** del ReLU final (post-activación, ResNet original) o bien el ReLU final debe estar ausente por completo (ResNet v2 con pre-activación). Un bloque que aplica ReLU en la rama principal y luego suma un atajo sin procesar produce un rango de activación asimétrico que perjudica el entrenamiento.

Diagnóstico:
```
[activation order]
  pattern:  post-act (conv-BN-ReLU-conv-BN-add-ReLU) | pre-act (BN-ReLU-conv-BN-ReLU-conv-add) | other
  verdict:  ok | suspect
```

### 3. Sesgo en las capas de convolución

Las conv seguidas inmediatamente de BatchNorm deben tener `bias=False`. La beta de BN ya parametriza el sesgo, así que un sesgo extra en la conv desperdicia parámetros y puede frenar la convergencia.

Diagnóstico:
```
[bias]
  convs with BN and bias=True: <count>
  recommended fix: set bias=False on those layers
```

### 4. ReLU in-place y autograd

`nn.ReLU(inplace=True)` sobre el tensor que se sumará al atajo sobrescribe valores que aún pueden ser necesarios para la suma residual. Marca cualquier `inplace=True` que no vaya seguido, antes de la suma, de una capa que produzca un tensor nuevo.

Diagnóstico:
```
[in-place]
  risky inplace ops: <list>
  fix: inplace=False before the residual add
```

## Informe

```
[block-review]
  variant:       basic | bottleneck | preact | se | other
  shortcut:      ok | wrong | heavy
  activation:    ok | suspect
  bias-bn:       ok | <N> convs need bias=False
  in-place:      ok | <N> risky ops
  summary:       one sentence
```

## Reglas

- No reescribas el bloque. Solo informa.
- Si el bloque es correcto, di `ok` en todas partes y detente. Sin sugerencias.
- Si hay varios errores, enuméralos en el orden anterior (primero el atajo, porque es la causa más común de fallos).
- Nunca marques como incorrecta una variante deliberada de pre-activación o squeeze-excite cuando el usuario la haya especificado.
