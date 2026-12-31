# Autoatención desde cero

> La atención es una tabla de búsqueda en la que cada palabra pregunta «¿quién es importante para mí?» - y aprende la respuesta.

**Tipo:** Construir
**Lenguajes:** Python
**Prerrequisitos:** Fase 3 (Deep Learning Core), Fase 5 Lección 10 (Sequence-to-Sequence)
**Tiempo:** ~90 minutos

## Objetivos de aprendizaje

- Implementar la autoatención por producto punto escalado desde cero usando solo NumPy, incluyendo las proyecciones de consulta/clave/valor y la suma ponderada por softmax
- Construir una capa de atención multi-cabeza que divide las cabezas, calcula la atención en paralelo y concatena los resultados
- Seguir cómo la matriz de atención captura las relaciones entre los tokens y explicar por qué escalar por $\sqrt{d_k}$ evita la saturación del softmax
- Aplicar enmascaramiento causal para convertir la atención bidireccional en atención autorregresiva (estilo decoder)

## El problema

Las RNN procesan las secuencias un token a la vez. Para cuando llegas al token 50, la información del token 1 ha pasado por 50 pasos de compresión. Las dependencias de largo alcance quedan aplastadas en un estado oculto de tamaño fijo - un cuello de botella que ninguna cantidad de compuertas LSTM resuelve por completo.

El paper de Bahdanau de 2014 sobre atención mostró la solución: dejar que el decoder mire hacia atrás en cada posición del encoder y decida cuáles importan para el paso actual. Pero seguía atornillado a una RNN. El paper de 2017 «Attention Is All You Need» planteó una pregunta más incisiva: ¿y si la atención es el *único* mecanismo? Sin recurrencia. Sin convolución. Solo atención.

La autoatención permite que cada posición de una secuencia atienda a todas las demás posiciones en un solo paso paralelo. Eso es lo que hace a los transformers rápidos, escalables y dominantes.

## El concepto

### La analogía de la búsqueda en una base de datos

Piensa en la atención como una búsqueda suave en una base de datos:

```
Traditional database:
  Consulta: "capital of France"  -->  coincidencia exacta  -->  "Paris"

Attention:
  Consulta: "capital of France"  -->  similitud con TODAS las claves  -->  mezcla ponderada de TODOS los valores
```

Cada token genera tres vectores:
- **Query (Q)**: «¿Qué estoy buscando?»
- **Key (K)**: «¿Qué contengo?»
- **Value (V)**: «¿Qué información proporciono si soy seleccionado?»

El producto punto entre una consulta y todas las claves produce las puntuaciones de atención. Una puntuación alta significa «esta clave coincide con mi consulta». Esas puntuaciones ponderan los valores. La salida es una suma ponderada de los valores.

### Cálculo de Q, K, V

Cada embedding de token se proyecta a través de tres matrices de pesos aprendidas:

```
Embeddings de entrada (secuencia de n tokens, cada uno de dim d):

  X = [x1, x2, x3, ..., xn]       shape: (n, d)

Three weight matrices:

  Wq  shape: (d, dk)
  Wk  shape: (d, dk)
  Wv  shape: (d, dv)

Projections:

  Q = X @ Wq    forma: (n, dk)      la consulta de cada token
  K = X @ Wk    forma: (n, dk)      la clave de cada token
  V = X @ Wv    forma: (n, dv)      el valor de cada token
```

Visualmente, para un solo token:

```
             Wq
  x_i ------[*]------> q_i    "What am I looking for?"
       |
       |     Wk
       +----[*]------> k_i    "What do I contain?"
       |
       |     Wv
       +----[*]------> v_i    "What do I offer?"
```

### La matriz de atención

Una vez que tienes Q, K, V para todos los tokens, las puntuaciones de atención forman una matriz:

```
Scores = Q @ K^T    shape: (n, n)

              k1    k2    k3    k4    k5
        +-----+-----+-----+-----+-----+
   q1   | 2.1 | 0.3 | 0.1 | 0.8 | 0.2 |   <- cuánto atiende q1 a cada clave
        +-----+-----+-----+-----+-----+
   q2   | 0.4 | 1.9 | 0.7 | 0.1 | 0.3 |
        +-----+-----+-----+-----+-----+
   q3   | 0.2 | 0.6 | 2.3 | 0.5 | 0.1 |
        +-----+-----+-----+-----+-----+
   q4   | 0.9 | 0.1 | 0.4 | 1.7 | 0.6 |
        +-----+-----+-----+-----+-----+
   q5   | 0.1 | 0.3 | 0.2 | 0.5 | 2.0 |
        +-----+-----+-----+-----+-----+

Cada fila: la atención de un token sobre la secuencia completa
```

Observa cómo, una consulta a la vez, se recorren las claves: cada fila puntúa a todos los tokens, el softmax convierte las puntuaciones en pesos, y el vector de contexto es la mezcla ponderada de los valores.

```figure
attention-matrix
```

### ¿Por qué escalar?

Los productos punto crecen con la dimensión $d_k$. Si $d_k = 64$, los productos punto pueden estar en el rango de las decenas, empujando al softmax a regiones donde los gradientes se desvanecen. La solución: dividir por $\sqrt{d_k}$.

```math
\text{Puntuaciones escaladas} = \frac{Q K^T}{\sqrt{d_k}}
```

Esto mantiene los valores en un rango donde el softmax produce gradientes útiles.

### El softmax convierte las puntuaciones en pesos

El softmax convierte las puntuaciones crudas en una distribución de probabilidad a lo largo de cada fila:

```
Raw scores for q1:   [2.1, 0.3, 0.1, 0.8, 0.2]
                            |
                         softmax
                            |
Attention weights:   [0.52, 0.09, 0.07, 0.14, 0.08]   (sums to ~1.0)
```

Ahora cada token tiene un conjunto de pesos que indican cuánto atender a cada uno de los demás tokens.

### Suma ponderada de los valores

La salida final de cada token es una suma ponderada de todos los vectores de valor:

```
output_i = sum( attention_weight[i][j] * v_j  for all j )

For token 1:
  output_1 = 0.52 * v1 + 0.09 * v2 + 0.07 * v3 + 0.14 * v4 + 0.08 * v5
```

### Pipeline completo

```mermaid
flowchart LR
  X["X (entrada)"] --> Q["Q = X · Wq"]
  X --> K["K = X · Wk"]
  X --> V["V = X · Wv"]
  Q --> S["Q · Kᵀ / √dk"]
  K --> S
  S --> SM["softmax"]
  SM --> WS["suma ponderada"]
  V --> WS
  WS --> O["salida"]
```

La fórmula en una línea:

```math
\text{Attention}(Q, K, V) = \mathop{\mathrm{softmax}}\left( \frac{Q K^T}{\sqrt{d_k}} \right) V
```

```figure
softmax-attention-scaling
```

## Constrúyelo

```figure
iso-machine {"machine":"self-attention"}
```

### Paso 1: Softmax desde cero

El softmax convierte los logits crudos en probabilidades. Resta el máximo por estabilidad numérica.

```python
import numpy as np

def softmax(x):
    shifted = x - np.max(x, axis=-1, keepdims=True)
    exp_x = np.exp(shifted)
    return exp_x / np.sum(exp_x, axis=-1, keepdims=True)

logits = np.array([2.0, 1.0, 0.1])
print(f"logits:  {logits}")
print(f"softmax: {softmax(logits)}")
print(f"sum:     {softmax(logits).sum():.4f}")
```

### Paso 2: Atención por producto punto escalado

La función central. Toma las matrices Q, K, V y devuelve la salida de atención más la matriz de pesos.

```python
def scaled_dot_product_attention(Q, K, V):
    dk = Q.shape[-1]
    scores = Q @ K.T / np.sqrt(dk)
    weights = softmax(scores)
    output = weights @ V
    return output, weights
```

### Paso 3: Clase de autoatención con proyecciones aprendidas

Un módulo completo de autoatención con matrices de pesos Wq, Wk, Wv inicializadas con un escalado tipo Xavier.

```python
class SelfAttention:
    def __init__(self, d_model, dk, dv, seed=42):
        rng = np.random.default_rng(seed)
        scale = np.sqrt(2.0 / (d_model + dk))
        self.Wq = rng.normal(0, scale, (d_model, dk))
        self.Wk = rng.normal(0, scale, (d_model, dk))
        scale_v = np.sqrt(2.0 / (d_model + dv))
        self.Wv = rng.normal(0, scale_v, (d_model, dv))
        self.dk = dk

    def forward(self, X):
        Q = X @ self.Wq
        K = X @ self.Wk
        V = X @ self.Wv
        output, weights = scaled_dot_product_attention(Q, K, V)
        return output, weights
```

### Paso 4: Ejecútalo sobre una frase

Crea embeddings ficticios para una frase y observa los pesos de atención.

```python
sentence = ["The", "cat", "sat", "on", "the", "mat"]
n_tokens = len(sentence)
d_model = 8
dk = 4
dv = 4

rng = np.random.default_rng(42)
X = rng.normal(0, 1, (n_tokens, d_model))

attn = SelfAttention(d_model, dk, dv, seed=42)
output, weights = attn.forward(X)

print("Attention weights (each row: where that token looks):\n")
print(f"{'':>6}", end="")
for token in sentence:
    print(f"{token:>6}", end="")
print()

for i, token in enumerate(sentence):
    print(f"{token:>6}", end="")
    for j in range(n_tokens):
        w = weights[i][j]
        print(f"{w:6.3f}", end="")
    print()
```

### Paso 5: Visualiza la atención con un mapa de calor ASCII

Mapea los pesos de atención a caracteres para una visualización rápida.

```python
def ascii_heatmap(weights, tokens, chars=" ░▒▓█"):
    n = len(tokens)
    print(f"\n{'':>6}", end="")
    for t in tokens:
        print(f"{t:>6}", end="")
    print()

    for i in range(n):
        print(f"{tokens[i]:>6}", end="")
        for j in range(n):
            level = int(weights[i][j] * (len(chars) - 1) / weights.max())
            level = min(level, len(chars) - 1)
            print(f"{'  ' + chars[level] + '   '}", end="")
        print()

ascii_heatmap(weights, sentence)
```

## Úsalo

El `nn.MultiheadAttention` de PyTorch hace exactamente lo que construimos, además de la división en múltiples cabezas y la proyección de salida:

```python
import torch
import torch.nn as nn

d_model = 8
n_heads = 2
seq_len = 6

mha = nn.MultiheadAttention(embed_dim=d_model, num_heads=n_heads, batch_first=True)

X_torch = torch.randn(1, seq_len, d_model)

output, attn_weights = mha(X_torch, X_torch, X_torch)

print(f"Input shape:            {X_torch.shape}")
print(f"Output shape:           {output.shape}")
print(f"Attention weight shape: {attn_weights.shape}")
print(f"\nAttn weights (averaged over heads):")
print(attn_weights[0].detach().numpy().round(3))
```

La diferencia clave: la atención multi-cabeza ejecuta varias funciones de atención en paralelo, cada una con sus propias proyecciones de Q, K, V de tamaño $d_k = d_{\text{model}} / n_{\text{heads}}$, y luego concatena los resultados. Esto permite que el modelo atienda a diferentes tipos de relaciones simultáneamente.

## Entrégalo

Esta lección produce:
- `outputs/prompt-attention-explainer.md` - un prompt para explicar la atención mediante la analogía de la búsqueda en una base de datos

## Ejercicios

1. Modifica `scaled_dot_product_attention` para que acepte una matriz de máscara opcional que fije ciertas posiciones a infinito negativo antes del softmax (así funciona el enmascaramiento causal/de decoder)
2. Implementa la atención multi-cabeza desde cero: divide Q, K, V en `n_heads` fragmentos, ejecuta la atención en cada uno, concatena y proyecta a través de una matriz de pesos final Wo
3. Toma dos frases distintas de la misma longitud, pásalas por la misma instancia de SelfAttention y compara sus patrones de atención. ¿Qué cambia? ¿Qué permanece igual?

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|----------------|----------------------|
| Query (Q) | «El vector de la pregunta» | Una proyección aprendida de la entrada que representa qué información está buscando este token |
| Key (K) | «El vector de etiqueta» | Una proyección aprendida que representa qué información contiene este token, comparada contra las consultas |
| Value (V) | «El vector de contenido» | Una proyección aprendida que transporta la información real que se agrega según las puntuaciones de atención |
| Atención por producto punto escalado | «La fórmula de la atención» | $\mathop{\mathrm{softmax}}(QK^T / \sqrt{d_k}) V$ - el escalado evita la saturación del softmax en dimensiones altas |
| Autoatención | «El token se mira a sí mismo y a los demás» | Atención donde Q, K, V provienen todos de la misma secuencia, permitiendo que cada posición atienda a todas las demás posiciones |
| Pesos de atención | «Cuánto foco» | Una distribución de probabilidad sobre las posiciones, producida por el softmax sobre los productos punto escalados |
| Atención multi-cabeza | «Atención en paralelo» | Ejecutar varias funciones de atención con proyecciones distintas y luego concatenar los resultados para obtener representaciones más ricas |

## Lecturas adicionales

- [Attention Is All You Need (Vaswani et al., 2017)](https://arxiv.org/abs/1706.03762) - el paper original del transformer
- [The Illustrated Transformer (Jay Alammar)](https://jalammar.github.io/illustrated-transformer/) - la mejor explicación visual de la arquitectura completa
- [The Annotated Transformer (Harvard NLP)](https://nlp.seas.harvard.edu/annotated-transformer/) - una implementación en PyTorch línea por línea con explicaciones