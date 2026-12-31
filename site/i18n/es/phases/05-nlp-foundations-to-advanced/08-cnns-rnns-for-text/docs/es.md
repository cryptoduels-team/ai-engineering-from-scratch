# CNNs y RNNs para texto

> Convoluciones aprenden n-gramas. Las recurrencias recuerdan. Ambas fueron superadas por la atención. Ambas siguen importando en hardware limitado.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 3 · 11 (Introducción a PyTorch), Fase 5 · 03 (Embeddings de palabras), Fase 4 · 02 (Convoluciones desde cero)
**Tiempo:** ~75 minutos

## El problema

TF-IDF y Word2Vec producían vectores planos que ignoraban el orden de las palabras. Un clasificador construido sobre ellos no podía distinguir `dog bites man` de `man bites dog`. El orden de las palabras a veces lleva la señal.

Dos familias de arquitecturas cubrieron ese vacío antes de que llegaran los transformers.

**Redes convolucionales para texto (TextCNN).** Se aplican convoluciones 1D sobre secuencias de embeddings de palabras. Un filtro de ancho 3 es un detector de trigramas aprendible: abarca tres palabras y produce una puntuación. Se apilan anchos distintos (2, 3, 4, 5) para detectar patrones a múltiples escalas. Se aplica max-pooling para obtener una representación de tamaño fijo. Plano, paralelo, rápido.

**Redes recurrentes (RNN, LSTM, GRU).** Procesan los tokens de uno en uno, manteniendo un estado oculto que transporta la información hacia adelante. Secuenciales, con memoria, admiten longitudes de entrada flexibles. Dominaron el modelado de secuencias de 2014 a 2017; entonces llegó la atención.

Esta lección construye ambas y después nombra el fallo que motivó la atención.

## El concepto

**TextCNN** (Kim, 2014). Los tokens se convierten en embeddings. Una convolución 1D de ancho `k` desliza un filtro sobre `k`-gramas consecutivos de embeddings, produciendo un mapa de características. El max-pooling global sobre ese mapa selecciona la activación más fuerte. Se concatenan las salidas del max-pooling de varios anchos de filtro. Se conectan a una cabeza de clasificación.

Por qué funciona. Un filtro es un n-grama aprendible. El max-pooling es invariante a la posición, así que "not good" activa la misma característica al principio o en medio de una reseña. Tres anchos de filtro con 100 filtros cada uno te dan 300 detectores de n-gramas aprendidos. El entrenamiento es paralelo; sin dependencias secuenciales.

**RNN.** En cada paso de tiempo `t`, el estado oculto `h_t = f(W * x_t + U * h_{t-1} + b)`. Se comparten `W`, `U` y `b` a lo largo del tiempo. El estado oculto en el tiempo `T` es un resumen de todo el prefijo. Para clasificación, se aplica pooling sobre `h_1 ... h_T` (máximo, media o último).

Las RNN simples sufren el desvanecimiento de los gradientes. La **LSTM** añade puertas que deciden qué olvidar, qué almacenar y qué producir, estabilizando los gradientes a lo largo de secuencias largas. La **GRU** simplifica la LSTM a dos puertas; rinde de forma similar con menos parámetros.

Las **RNN bidireccionales** ejecutan una RNN hacia adelante y otra hacia atrás, concatenando los estados ocultos. La representación de cada token ve tanto el contexto izquierdo como el derecho. Esencial para tareas de etiquetado.

```figure
rnn-unroll
```

## Constrúyelo

### Paso 1: TextCNN en PyTorch

```python
import torch
import torch.nn as nn
import torch.nn.functional as F


class TextCNN(nn.Module):
    def __init__(self, vocab_size, embed_dim, n_classes, filter_widths=(2, 3, 4), n_filters=64, dropout=0.3):
        super().__init__()
        self.embed = nn.Embedding(vocab_size, embed_dim, padding_idx=0)
        self.convs = nn.ModuleList([
            nn.Conv1d(embed_dim, n_filters, kernel_size=k)
            for k in filter_widths
        ])
        self.dropout = nn.Dropout(dropout)
        self.fc = nn.Linear(n_filters * len(filter_widths), n_classes)

    def forward(self, token_ids):
        x = self.embed(token_ids).transpose(1, 2)
        pooled = []
        for conv in self.convs:
            c = F.relu(conv(x))
            p = F.max_pool1d(c, c.size(2)).squeeze(2)
            pooled.append(p)
        h = torch.cat(pooled, dim=1)
        return self.fc(self.dropout(h))
```

El `transpose(1, 2)` cambia la forma de `[batch, seq_len, embed_dim]` a `[batch, embed_dim, seq_len]` porque `nn.Conv1d` trata el eje central como canales. La salida del pooling tiene un tamaño fijo independientemente de la longitud de la entrada.

### Paso 2: clasificador LSTM

```python
class LSTMClassifier(nn.Module):
    def __init__(self, vocab_size, embed_dim, hidden_dim, n_classes, bidirectional=True, dropout=0.3):
        super().__init__()
        self.embed = nn.Embedding(vocab_size, embed_dim, padding_idx=0)
        self.lstm = nn.LSTM(embed_dim, hidden_dim, batch_first=True, bidirectional=bidirectional)
        factor = 2 if bidirectional else 1
        self.dropout = nn.Dropout(dropout)
        self.fc = nn.Linear(hidden_dim * factor, n_classes)

    def forward(self, token_ids):
        x = self.embed(token_ids)
        out, _ = self.lstm(x)
        pooled = out.max(dim=1).values
        return self.fc(self.dropout(pooled))
```

Aplica max-pooling sobre la secuencia, no pooling sobre el último estado. Para clasificación, el max-pooling suele superar a tomar el último estado oculto, porque la información al final de una secuencia larga tiende a dominar el último estado.

### Paso 3: la demostración del desvanecimiento del gradiente (intuición)

Una RNN simple sin puertas no puede aprender dependencias de largo alcance. Considera una tarea de juguete: predecir si el token `A` apareció en alguna parte de una secuencia. Si `A` está en la posición 1 y la secuencia tiene 100 tokens, el gradiente de la pérdida tiene que fluir hacia atrás a través de 99 multiplicaciones del peso recurrente. Si el peso es menor que 1, el gradiente se desvanece. Si es mayor que 1, explota.

```python
def vanishing_gradient_sim(seq_len, recurrent_weight=0.9):
    import math
    return math.pow(recurrent_weight, seq_len)


# At weight=0.9 over 100 steps:
#   0.9 ^ 100 ≈ 2.7e-5
# El gradiente del paso 100 al paso 1 es prácticamente cero.
```

Las LSTM corrigen esto con un **estado de celda** que atraviesa la red con interacciones únicamente aditivas (la puerta de olvido lo escala multiplicativamente, pero los gradientes siguen fluyendo por la "autopista"). Las GRU hacen algo similar con menos parámetros. Ambas te dan un entrenamiento estable en secuencias de más de 100 pasos.

### Paso 4: por qué esto todavía no fue suficiente

Tres problemas persistían incluso con LSTM.

1. **Cuello de botella secuencial.** Entrenar una RNN en una secuencia de longitud 1000 requiere 1000 pasos hacia adelante y hacia atrás en serie. No se puede paralelizar a lo largo del tiempo.
2. **Vector de contexto de tamaño fijo en configuraciones encoder-decoder.** El decoder ve solo el estado oculto final del encoder, comprimido sobre toda la entrada. Las entradas largas pierden detalle. La lección 09 cubre esto directamente.
3. **Techo de precisión en dependencias distantes.** Las LSTM superan a las RNN simples, pero aún les cuesta propagar información específica a lo largo de más de 200 pasos.

La atención resolvió los tres. Los transformers descartaron la recurrencia por completo. La lección 10 es el punto de inflexión.

## Úsalo

Los `nn.LSTM`, `nn.GRU` y `nn.Conv1d` de PyTorch están listos para producción. El código de entrenamiento es estándar.

Hugging Face distribuye embeddings preentrenados que puedes conectar como capa de entrada:

```python
from transformers import AutoModel

encoder = AutoModel.from_pretrained("bert-base-uncased")
for param in encoder.parameters():
    param.requires_grad = False


class BertCNN(nn.Module):
    def __init__(self, n_classes, filter_widths=(2, 3, 4), n_filters=64):
        super().__init__()
        self.encoder = encoder
        self.convs = nn.ModuleList([nn.Conv1d(768, n_filters, kernel_size=k) for k in filter_widths])
        self.fc = nn.Linear(n_filters * len(filter_widths), n_classes)

    def forward(self, input_ids, attention_mask):
        with torch.no_grad():
            out = self.encoder(input_ids=input_ids, attention_mask=attention_mask).last_hidden_state
        x = out.transpose(1, 2)
        pooled = [F.max_pool1d(F.relu(conv(x)), kernel_size=conv(x).size(2)).squeeze(2) for conv in self.convs]
        return self.fc(torch.cat(pooled, dim=1))
```

Lista de comprobación: úsalo cuando la restricción lo justifique.

- **Inferencia en el borde / en el dispositivo.** Un TextCNN con embeddings de GloVe es de 10 a 100 veces más pequeño que un transformer. Si tu objetivo de despliegue es un teléfono, este es el stack.
- **Clasificación en streaming / en línea.** Una RNN procesa un token a la vez; los transformers necesitan la secuencia completa. Para texto entrante en tiempo real, las LSTM siguen ganando.
- **Modelos diminutos para baselines.** Iteración rápida en una tarea nueva. Entrena un TextCNN en 5 minutos en una CPU.
- **Etiquetado de secuencias con datos limitados.** BiLSTM-CRF (lección 06) sigue siendo una arquitectura NER de nivel de producción para 1k-10k oraciones etiquetadas.

Todo lo demás va a un transformer.

## Entrégalo

Guarda como `outputs/prompt-text-encoder-picker.md`:

```markdown
---
name: text-encoder-picker
description: Elige una arquitectura de codificador de texto para un conjunto de restricciones dado.
phase: 5
lesson: 08
---

Dadas las restricciones (tarea, volumen de datos, presupuesto de latencia, destino de despliegue, presupuesto de cómputo), devuelves:

1. Arquitectura del codificador: TextCNN, BiLSTM, BiLSTM-CRF, ajuste de un transformer o "usar un transformer preentrenado como codificador congelado + una cabeza pequeña".
2. Entrada de embeddings: inicialización aleatoria, GloVe / fastText congelados o embeddings contextualizados de transformer.
3. Receta de entrenamiento en 5 líneas: optimizador, tasa de aprendizaje, tamaño de lote, épocas, regularización.
4. Una señal de monitorización. Para modelos RNN/CNN: la ausencia de mecanismo de atención hace que pierdan dependencias de largo alcance; comprueba la exactitud por longitud. Para transformers: el colapso del ajuste si la tasa de aprendizaje es demasiado alta; vigila la pérdida de entrenamiento.

Rechaza recomendar ajustar un transformer cuando haya menos de ~500 ejemplos etiquetados sin demostrar que una línea base TextCNN / BiLSTM se ha estancado. Señala que el despliegue en el borde exige la arquitectura antes que cualquier otra cosa.
```

## Ejercicios

1. **Fácil.** Entrena un TextCNN en un dataset de juguete de 3 clases (inventa tú los datos). Verifica que los anchos de filtro (2, 3, 4) superen a un único ancho (3) en F1 promedio.
2. **Medio.** Implementa pooling por máximo, por media y por último estado para el clasificador LSTM. Compáralos en un dataset pequeño; documenta qué pooling gana y propón una hipótesis de por qué.
3. **Difícil.** Construye un etiquetador NER BiLSTM-CRF (combina la lección 06 y esta). Entrena sobre CoNLL-2003. Compáralo con el baseline de solo CRF de la lección 06 y con un fine-tune de BERT. Reporta tiempo de entrenamiento, memoria y F1.

## Términos clave

| Término | Lo que la gente dice | Lo que realmente significa |
|------|-----------------|-----------------------|
| TextCNN | CNN para texto | Pila de convoluciones 1D sobre embeddings de palabras con max-pooling global. Kim (2014). |
| RNN | Red recurrente | Estado oculto actualizado en cada paso de tiempo: `h_t = f(W x_t + U h_{t-1})`. |
| LSTM | RNN con puertas | Añade puertas de entrada / olvido / salida + un estado de celda. Entrena de forma estable a través de secuencias largas. |
| GRU | LSTM simplificada | Dos puertas en lugar de tres. Precisión similar, menos parámetros. |
| Bidireccional | Ambas direcciones | RNN hacia adelante + hacia atrás, concatenadas. Cada token ve ambos lados de su contexto. |
| Desvanecimiento del gradiente | La señal de entrenamiento muere | La multiplicación repetida por pesos <1 en RNN simples vuelve los gradientes de los primeros pasos efectivamente cero. |

## Lecturas adicionales

- [Kim, Y. (2014). Convolutional Neural Networks for Sentence Classification](https://arxiv.org/abs/1408.5882) — el paper de TextCNN. Ocho páginas. Legible.
- [Hochreiter, S. y Schmidhuber, J. (1997). Long Short-Term Memory](https://www.bioinf.jku.at/publications/older/2604.pdf) — el paper de LSTM. Inesperadamente lúcido.
- [Olah, C. (2015). Understanding LSTM Networks](https://colah.github.io/posts/2015-08-Understanding-LSTMs/) — los diagramas que hicieron las LSTM accesibles para todo el mundo.