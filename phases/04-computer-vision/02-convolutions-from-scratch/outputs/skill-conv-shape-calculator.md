---
name: skill-conv-shape-calculator
description: Recorre una especificación de CNN capa por capa y reporta la forma de salida, el campo receptivo y el número de parámetros de cada bloque
version: 1.0.0
phase: 4
lesson: 2
tags: [computer-vision, cnn, architecture, debugging]
---

# Calculadora de formas de convolución

Ayudante determinista para planificar o depurar una CNN. Dada una forma de entrada y una lista de especificaciones de capas, traza formas, campos receptivos y conteos de parámetros sin ejecutar el modelo.

## Cuándo usarla

- Diseñas una CNN nueva y quieres verificar que cada reducción de muestreo cae en un tamaño limpio.
- Lees un paper y trasladas su tabla de arquitectura a código.
- Un backbone preentrenado falla con un desajuste de forma en la cabeza clasificadora y necesitas saber qué capa cambió el tamaño espacial.
- Comparas dos backbones en eficiencia de parámetros antes de entrenar ninguno.

## Entradas

- `input_shape`: `(C, H, W)`.
- `layers`: lista ordenada de diccionarios de capa. Cada uno admite:
  - `{type: "conv", c_out, k, s, p, groups=1, bias=true}`
  - `{type: "pool", mode: "max"|"avg", k, s, p=0}`
  - `{type: "adaptive_pool", out_h, out_w}`
  - `{type: "flatten"}`
  - `{type: "linear", out_features, bias=true}`

## Pasos

1. **Inicializa el trazado** con `(C, H, W)`, campo receptivo `1`, stride efectivo `1`, parámetros acumulados `0`.

2. **Para cada capa**, actualiza en este orden:
   - Calcula `C_out` (conv/linear), o arrastra `C_in` (pool).
   - Calcula la salida espacial con `(H + 2P - K) / S + 1` para conv y pool, `out_h/out_w` para adaptive pool, `(1, 1)` para la salida de flatten `(C * H * W, 1, 1)` antes de linear, y escalar `1x1` para linear.
   - Actualiza el campo receptivo y el stride efectivo:
     - Conv/pool: `RF_new = RF_old + (K - 1) * effective_stride`, `effective_stride *= S`.
     - Adaptive pool: trátalo como un pool con `S = H_in / out_h` efectivo (redondea hacia abajo). `RF_new = RF_old + (H_in - 1) * effective_stride_old`; `effective_stride *= S`. Ten en cuenta que el campo receptivo del adaptive pool equivale a toda la extensión espacial previa.
     - Flatten / linear: el campo receptivo y el stride efectivo dejan de tener sentido; congélalos en los valores anteriores al flatten y omítelos en las filas siguientes.
   - Calcula los parámetros:
     - Conv: `C_out * (C_in / groups) * K * K + (C_out if bias else 0)`.
     - Linear: `out_features * in_features + (out_features if bias else 0)`.
     - Pool y flatten: 0.

3. **Detecta problemas** y señálalos:
   - Tamaño de salida no entero (stride/padding desalineados).
   - `H_out <= 0` antes del final de la pila.
   - Campo receptivo mayor que el tamaño de entrada (posible cómputo desperdiciado a partir de ese punto).
   - Saltos repentinos de 10x en los parámetros por capa, que sugieren un plan de canales equivocado.

4. **Informe** como una única tabla:

```
idx  layer                C_in  C_out  K  S  P  H_out  W_out  RF    params     cum_params
1    conv 3x3 s=1 p=1     3     32     3  1  1  224    224    3     896        896
2    conv 3x3 s=2 p=1     32    64     3  2  1  112    112    7     18,496     19,392
3    pool max 2x2         64    64     2  2  0  56     56     11    0          19,392
...
```

5. **Línea de resumen**: `(C, H, W)` final, campo receptivo final, total de parámetros, advertencias.

## Reglas

- Devuelve siempre enteros para los tamaños espaciales. Si la fórmula produce un no entero, márcalo como error y no apliques floor silenciosamente.
- Cuando `groups > 1`, verifica `C_in % groups == 0` y `C_out % groups == 0`; en caso contrario, error.
- Para conv depthwise (`groups == C_in`), etiquétala en la columna `layer` para que quien lee vea por qué los parámetros son pocos.
- Si el usuario proporciona capas BatchNorm o de activación, ignóralas a efectos de forma pero arrastra sus parámetros (`2 * C` por BatchNorm).
- Nunca adivines valores por defecto para campos ausentes. Exige `k`, `s`, `p` en toda conv y pool.
