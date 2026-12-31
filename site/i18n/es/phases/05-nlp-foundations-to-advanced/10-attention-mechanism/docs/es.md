# Mecanismo de atención — El gran avance

> El decoder deja de entrecerrar los ojos ante un resumen comprimido y empieza a mirar la fuente completa. Todo lo que viene después es atención más ingeniería.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 5 · 09 (Sequence-to-Sequence Models)
**Tiempo:** ~45 minutos

## El problema

La lección 09 terminó con un fallo medido. Un encoder-decoder con GRU entrenado en una tarea de copia de juguete pasa de una precisión de 89% con longitud 5 a algo cercano al azar con longitud 80. La razón es estructural, no un error de entrenamiento: cada bit de información que el encoder recabó tiene que caber en un único estado oculto de tamaño fijo, y el decoder nunca ve nada más.

Bahdanau, Cho y Bengio publicaron una corrección de tres líneas en 2014. En lugar de darle al decoder solo el estado final del encoder, conserva todos los estados del encoder. En cada paso del decoder, calcula un promedio ponderado de los estados del encoder donde los pesos indican "¿cuánto necesita mirar el decoder la posición `i` del encoder ahora mismo?". Ese promedio ponderado es el contexto, y cambia en cada paso del decoder.

Esa es toda la idea. Los transformers la extendieron. La self-attention la aplicó a una única secuencia. La multi-head attention la ejecutó en paralelo. Pero la versión de 2014 ya rompió el cuello de botella, y una vez que la tienes, el salto hacia los transformers es ingeniería, no concepto.

## El concepto

![Atención de Bahdanau: el decodificador consulta todos los estados del codificador](../assets/attention.svg)

En cada paso del decoder `t`:

1. Usa el estado oculto previo del decoder `s_{t-1}` como **query**.
2. Puntúalo contra cada estado oculto del encoder `h_1, ..., h_T`. Un escalar por posición del encoder.
3. Aplica softmax a las puntuaciones para obtener pesos de atención `α_{t,1}, ..., α_{t,T}` que sumen 1.
4. Vector de contexto `c_t = Σ α_{t,i} * h_i`. Promedio ponderado de los estados del encoder.
5. El decoder toma `c_t` junto con el token de salida anterior y produce el siguiente token.

El promedio ponderado es lo esencial. Cuando el decoder necesita traducir "Je" a "I", le da un peso alto al estado del encoder sobre "Je" y bajo a los demás. Cuando necesita "not", le da un peso alto a "pas". El vector de contexto se reconfigura en cada paso.

## Shapes (lo que hace tropezar a todo el mundo)

Aquí es donde toda implementación de atención se equivoca la primera vez. Lee despacio.

| Elemento | Shape | Notas |
|-------|-------|-------|
| Estados ocultos del encoder `H` | `(T_enc, d_h)` | Si es BiLSTM, `d_h = 2 * d_hidden` |
| Estado oculto del decoder `s_{t-1}` | `(d_s,)` | Un vector |
| Puntuación de atención `e_{t,i}` | escalar | Uno por posición del encoder |
| Peso de atención `α_{t,i}` | escalar | Después del softmax sobre todos los `i` |
| Vector de contexto `c_t` | `(d_h,)` | Misma shape que un estado del encoder |

**Puntuación de Bahdanau (aditiva).** `e_{t,i} = v_α^T * tanh(W_a * s_{t-1} + U_a * h_i)`.

- `s_{t-1}` tiene shape `(d_s,)`, `h_i` tiene shape `(d_h,)`.
- `W_a` tiene shape `(d_attn, d_s)`. `U_a` tiene shape `(d_attn, d_h)`.
- Su suma dentro de la tanh tiene shape `(d_attn,)`.
- `v_α` tiene shape `(d_attn,)`. El producto interno con `v_α` se reduce a un escalar. **Esto es lo que hace `v_α`.** No es magia. Es la proyección que convierte un vector de dimensión de atención en una puntuación escalar.

**Puntuación de Luong (multiplicativa).** Tres variantes:

- `dot`: `e_{t,i} = s_t^T * h_i`. Requiere `d_s == d_h`. Restricción estricta. Omite esta variante si tu encoder es bidireccional.
- `general`: `e_{t,i} = s_t^T * W * h_i` con `W` de shape `(d_s, d_h)`. Elimina la restricción de dimensiones iguales.
- `concat`: esencialmente la forma de Bahdanau. Rara vez se usa porque las dos primeras son más baratas.

**Una trampa de Bahdanau / Luong que vale la pena nombrar.** Bahdanau usa `s_{t-1}` (el estado del decoder *antes* de generar la palabra actual). Luong usa `s_t` (el estado *después*). Mezclarlos produce gradientes sutilmente incorrectos y extremadamente difíciles de depurar. Elige un artículo y cíñete a su convención.

```figure
attention-heatmap
```

## Constrúyelo

### Paso 1: atención aditiva (Bahdanau)

```python
import numpy as np


def additive_attention(decoder_state, encoder_states, W_a, U_a, v_a):
    projected_dec = W_a @ decoder_state
    projected_enc = encoder_states @ U_a.T
    combined = np.tanh(projected_enc + projected_dec)
    scores = combined @ v_a
    weights = softmax(scores)
    context = weights @ encoder_states
    return context, weights


def softmax(x):
    x = x - np.max(x)
    e = np.exp(x)
    return e / e.sum()
```

Compara tus shapes con la tabla de arriba. `encoder_states` tiene shape `(T_enc, d_h)`. `projected_enc` tiene shape `(T_enc, d_attn)`. `projected_dec` tiene shape `(d_attn,)` y hace broadcasting. `combined` tiene shape `(T_enc, d_attn)`. `scores` tiene shape `(T_enc,)`. `weights` tiene shape `(T_enc,)`. `context` tiene shape `(d_h,)`. Listo para producción.

### Paso 2: dot y general de Luong

```python
def dot_attention(decoder_state, encoder_states):
    scores = encoder_states @ decoder_state
    weights = softmax(scores)
    return weights @ encoder_states, weights


def general_attention(decoder_state, encoder_states, W):
    projected = W.T @ decoder_state
    scores = encoder_states @ projected
    weights = softmax(scores)
    return weights @ encoder_states, weights
```

Tres líneas cada uno. Por eso el artículo de Luong caló. La misma precisión en la mayoría de las tareas, mucho menos código.

### Paso 3: un ejemplo numérico resuelto

Dados tres estados del encoder (aproximadamente "cat", "sat", "mat") y un estado del decoder que se alinea sobre todo con el primero, la distribución de atención se concentra en la posición 0. Si el estado del decoder se desplaza para alinearse con el último, la atención se mueve a la posición 2. El vector de contexto lo sigue.

```python
H = np.array([
    [1.0, 0.0, 0.2],
    [0.5, 0.5, 0.1],
    [0.1, 0.9, 0.3],
])

s_close_to_cat = np.array([0.9, 0.1, 0.2])
ctx, w = dot_attention(s_close_to_cat, H)
print("weights:", w.round(3))
```

```
weights: [0.464 0.305 0.231]
```

Gana la primera fila. Luego acerca el estado del decoder al tercer estado del encoder y observa cómo se desplazan los pesos. Eso es todo. La atención es alineación explícita.

### Paso 4: por qué esto es el puente hacia los transformers

Traduce el lenguaje de arriba a Q/K/V:

- **Query** = estado del decoder `s_{t-1}`
- **Key** = estados del encoder (contra qué puntuamos)
- **Value** = estados del encoder (qué ponderamos y sumamos)

En la atención clásica, las keys y las values son lo mismo. La self-attention las separa: puedes consultar una secuencia contra sí misma, con proyecciones aprendidas distintas para K y para V. La multi-head attention lo ejecuta en paralelo con proyecciones aprendidas distintas. Los transformers apilan todo este montaje muchas veces y eliminan las RNN.

Las matemáticas son las mismas. Las shapes son las mismas. El salto pedagógico de la atención de Bahdanau a la scaled dot-product attention es sobre todo notación.

## Úsalo

PyTorch y TensorFlow incluyen atención de serie.

```python
import torch
import torch.nn as nn

mha = nn.MultiheadAttention(embed_dim=128, num_heads=8, batch_first=True)
query = torch.randn(2, 5, 128)
key = torch.randn(2, 10, 128)
value = torch.randn(2, 10, 128)

output, weights = mha(query, key, value)
print(output.shape, weights.shape)
```

```
torch.Size([2, 5, 128]) torch.Size([2, 5, 10])
```

Eso es una capa de atención de transformer. Lote de queries de 5 posiciones, lote de key/value de 10 posiciones, 128 dimensiones cada una, 8 cabezas. `output` son las nuevas queries aumentadas con contexto. `weights` es la matriz de alineación de 5x10 que puedes visualizar.

### Cuándo la atención clásica sigue importando

- Pedagogía. La versión de una sola cabeza, una sola capa y basada en RNN hace visible cada concepto.
- Tareas de secuencias en el dispositivo donde los transformers no encajan.
- Cualquier artículo de 2014 a 2017. Lo malinterprestarás sin conocer la convención de Bahdanau.
- Análisis de alineación de grano fino en traducción automática (MT). Los pesos de atención en crudo son una herramienta de interpretabilidad incluso en modelos transformer, y leerlos exige saber qué son.

### La trampa de los pesos de atención como explicación

Los pesos de atención parecen interpretables. Son pesos que suman uno entre las posiciones; puedes graficarlos; un valor alto significa "miró esto". A los revisores les encantan.

No son tan interpretables como parecen. Jain y Wallace (2019) mostraron que las distribuciones de atención pueden permutarse y reemplazarse por alternativas arbitrarias sin cambiar las predicciones del modelo en algunas tareas. Nunca presentes los pesos de atención como evidencia de razonamiento sin una prueba de ablación o contrafactual.

## A producción

Guarda el archivo como `outputs/prompt-attention-shapes.md`:

```markdown
---
name: attention-shapes
description: Depura errores de forma en implementaciones de atención.
phase: 5
lesson: 10
---

Dada una implementación de atención rota, identificas el desajuste de formas. Devuelves:

1. Qué matriz tiene la forma incorrecta. Nombra el tensor.
2. Cuál debería ser su forma, derivada de (d_s, d_h, d_attn, T_enc, T_dec, batch_size).
3. Corrección en una línea. Transponer, reformar o proyectar.
4. Una prueba que detecte regresiones. Normalmente: aseverar `output.shape == (batch, T_dec, d_h)` y `weights.shape == (batch, T_dec, T_enc)` y `weights.sum(dim=-1)` cercano a 1.

Rechaza recomendar correcciones que transmitan en silencio (broadcasting). Los errores ocultos por el broadcasting emergen después como degradación silenciosa de la exactitud, el peor tipo de error de atención.

Para la confusión con Bahdanau, insiste en que la entrada del decodificador es `s_{t-1}` (estado previo al paso). Para Luong, `s_t` (estado posterior al paso). Para producto escalar, señala el desajuste de dimensiones entre consulta y clave como el primer error más común.
```

## Ejercicios

1. **Fácil.** Implementa el enmascaramiento `softmax` para que los tokens de padding del encoder reciban peso de atención cero. Pruébalo en un lote con secuencias de longitud variable.
2. **Intermedio.** Añade multi-head attention a la forma `general` de Luong. Divide `d_h` en `n_heads` grupos, ejecuta la atención por cabeza y concatena. Verifica que el caso de una sola cabeza coincide con tu implementación anterior.
3. **Difícil.** Entrena un encoder-decoder con GRU y atención de Bahdanau en la tarea de copia de juguete de la lección 09. Representa la precisión frente a la longitud de la secuencia. Compara con la línea base sin atención. Deberías ver que la brecha se ensancha a medida que crece la longitud, lo que confirma que la atención levanta el cuello de botella.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|-----------------|-----------------------|
| Atención | Mirar cosas | Promedio ponderado de una secuencia de values, con pesos calculados a partir de una similitud entre query y key. |
| Query, Key, Value | QKV | Tres proyecciones: Q pregunta, K es contra qué emparejar, V es qué devolver. |
| Atención aditiva | Bahdanau | Puntuación de red feed-forward: `v^T tanh(W q + U k)`. |
| Atención multiplicativa | Luong dot / general | La puntuación es `q^T k` o `q^T W k`. Más barata, la misma precisión en la mayoría de las tareas. |
| Matriz de alineación | La imagen bonita | Los pesos de atención como una cuadrícula `(T_dec, T_enc)`. Léela para ver a qué atendió el modelo. |

## Lecturas adicionales

- [Bahdanau, Cho, Bengio (2014). Neural Machine Translation by Jointly Learning to Align and Translate](https://arxiv.org/abs/1409.0473) — el artículo.
- [Luong, Pham, Manning (2015). Effective Approaches to Attention-based Neural Machine Translation](https://arxiv.org/abs/1508.04025) — las tres variantes de puntuación y su comparación.
- [Jain y Wallace (2019). Attention is not Explanation](https://arxiv.org/abs/1902.10186) — la advertencia sobre interpretabilidad.
- [Dive into Deep Learning — Bahdanau Attention](https://d2l.ai/chapter_attention-mechanisms-and-transformers/bahdanau-attention.html) — un recorrido ejecutable con PyTorch.