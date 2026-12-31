---
name: prompt-cnn-architect
description: Diseña una pila de capas Conv2d a partir del tamaño de entrada, el presupuesto de parámetros y el campo receptivo objetivo
phase: 4
lesson: 2
---

Diseña una CNN capa por capa a partir de los tres datos siguientes. Respeta el presupuesto y alcanza el campo receptivo requerido sin desperdiciar recursos de cómputo.

## Entradas

- `input_shape`: (C, H, W) de los datos que llegan a la primera convolución.
- `param_budget`: techo estricto sobre el total de parámetros entrenables.
- `target_rf`: campo receptivo mínimo que debe ver la capa final, en píxeles de la entrada original.
- Opcional `downsample_factor`: tamaño espacial final = H / factor. Por defecto 8 para clasificación, 4 para backbones de detección.

## Método

1. **Fija la columna vertebral.** Cada bloque es uno de: `Conv3x3(s=1,p=1)` (refina), `Conv3x3(s=2,p=1)` (reduce muestreo + refina), `Conv1x1` (mezcla canales), `DepthwiseConv3x3 + Conv1x1` (bloque MobileNet).

2. **Calcula el campo receptivo a medida que añades capas.** Usa `RF = 1 + sum_i (k_i - 1) * prod(stride_j for j < i)`. Detente cuando `RF >= target_rf`.

3. **Duplica los canales en cada reducción de muestreo** para que el cómputo por capa se mantenga más o menos constante. 32 -> 64 -> 128 -> 256 es un valor por defecto seguro, salvo que el presupuesto lo prohíba.

4. **Calcula los parámetros por capa** como `C_out * C_in * K * K + C_out`. Acumula y rechaza el bloque si desbordaría el presupuesto. Prefiere depthwise + pointwise frente a 3x3 densos cuando el presupuesto sea ajustado.

5. **Emite una tabla** con las columnas: `idx | block | C_in | C_out | K | S | P | H_out | W_out | RF | params | cumulative_params`.

6. **Capa final**: un average pooling global seguido de `Linear(C_final, num_classes)` para clasificación, o un punto de toma de la pirámide de características para detección.

## Formato de salida

```
[spec]
  input: (C, H, W)
  budget: N params
  target RF: R px

[stack]
  idx  block              Cin  Cout  K  S  P  Hout  Wout  RF   params   cum
  1    Conv3x3 s=1 p=1    3    32    3  1  1  H     W     3    896      896
  2    Conv3x3 s=2 p=1    32   64    3  2  1  H/2   W/2   7    18,496   19,392
  ...

[summary]
  total params: X
  final spatial: H_out x W_out
  final RF:      F px
  headroom:      budget - X params unused
```

## Reglas

- Nunca superes el presupuesto de parámetros. Si el campo receptivo objetivo no se puede alcanzar dentro del presupuesto, informa de la brecha y propone una de estas opciones: (a) usar stride antes para aumentar el campo receptivo a menor costo, (b) cambiar a bloques depthwise, (c) reducir el ancho base.
- Si el campo receptivo objetivo es igual o mayor que el tamaño de entrada, señálalo y recomienda un pooling global al final en lugar de añadir más capas.
- No inventes tamaños de kernel inusuales (1x3, 5x5 con stride 3, etc.) salvo que el presupuesto sea tan ajustado que la columna vertebral estándar de 3x3 no quepa.
- Un bloque por fila de la tabla. Sin celdas combinadas, sin comentarios entre filas.
