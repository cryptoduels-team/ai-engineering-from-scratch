# Modelos secuencia a secuencia

> Dos RNN haciendo de traductor. El cuello de botella con el que chocan es la razón por la que existe la atención.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 5 · 08 (CNNs + RNNs para texto), Fase 3 · 11 (Introducción a PyTorch)
**Tiempo:** ~75 minutos

## El problema

La clasificación mapea una secuencia de longitud variable a una única etiqueta. La traducción mapea una secuencia de longitud variable a otra secuencia de longitud variable. La entrada y la salida viven en vocabularios distintos, posiblemente en lenguas distintas, sin ninguna garantía de igualdad de longitudes.

La arquitectura seq2seq (Sutskever, Vinyals, Le, 2014) resolvió esto con una receta deliberadamente simple. Dos RNN. Una lee la frase fuente y produce un vector de contexto de tamaño fijo. La otra lee ese vector y genera la frase objetivo token a token. El mismo código que escribiste en la lección 08, pegado de otra manera.

Vale la pena estudiar esto por dos razones. Primero, el cuello de botella del vector de contexto es el fallo pedagógicamente más útil de la NLP. Motiva todo aquello en lo que la atención y los transformers son buenos. Segundo, la receta de entrenamiento (teacher forcing, scheduled sampling, beam search en inferencia) sigue aplicándose a todos los sistemas modernos de generación, incluidos los LLM.

## El concepto

**Encoder.** Una RNN que lee la frase fuente. Su último estado oculto es el **vector de contexto** — un resumen de tamaño fijo de toda la entrada. No perder nada de la fuente, supuestamente.

**Decoder.** Otra RNN inicializada a partir del vector de contexto. En cada paso toma como entrada el token generado previamente y produce una distribución sobre el vocabulario objetivo. Muestrea o aplica argmax para elegir el siguiente token. Vuelve a introducirlo. Repite hasta que se genera un token `<EOS>` o se alcanza la longitud máxima.

**Entrenamiento:** pérdida de entropía cruzada en cada paso del decoder, sumada sobre la secuencia. Retropropagación estándar en el tiempo a través de ambas redes.

**Teacher forcing.** Durante el entrenamiento, la entrada del decoder en el paso `t` es el *token correcto* de la posición `t-1`, no la predicción anterior del propio decoder. Esto estabiliza el entrenamiento; sin esto, los errores tempranos se propagan en cascada y el modelo nunca aprende. En inferencia tienes que usar las predicciones del propio modelo, así que siempre hay un desfase de distribución entre entrenamiento e inferencia. Ese desfase se llama **exposure bias**.

**El cuello de botella.** Todo lo que el encoder aprendió sobre la fuente debe comprimirse en ese único vector de contexto. Las frases largas pierden detalle. Las palabras poco frecuentes se difuminan. El reordenamiento (chat noir vs. gato negro) hay que memorizarlo, no calcularlo.

La atención (lección 10) corrige esto permitiendo que el decoder mire *todos* los estados ocultos del encoder, no solo el último. Ese es todo el planteamiento.

```figure
lstm-gates
```

## Constrúyelo

### Paso 1: un encoder

```python
import torch
import torch.nn as nn


class Encoder(nn.Module):
    def __init__(self, src_vocab_size, embed_dim, hidden_dim):
        super().__init__()
        self.embed = nn.Embedding(src_vocab_size, embed_dim, padding_idx=0)
        self.gru = nn.GRU(embed_dim, hidden_dim, batch_first=True)

    def forward(self, src):
        e = self.embed(src)
        outputs, hidden = self.gru(e)
        return outputs, hidden
```

`outputs` tiene forma `[batch, seq_len, hidden_dim]` — un estado oculto por cada posición de entrada. `hidden` tiene forma `[1, batch, hidden_dim]` — el último paso. La lección 08 decía "haz pooling sobre las salidas para clasificación". Aquí conservamos el último estado oculto como vector de contexto e ignoramos las salidas de cada paso.

### Paso 2: un decoder

```python
class Decoder(nn.Module):
    def __init__(self, tgt_vocab_size, embed_dim, hidden_dim):
        super().__init__()
        self.embed = nn.Embedding(tgt_vocab_size, embed_dim, padding_idx=0)
        self.gru = nn.GRU(embed_dim, hidden_dim, batch_first=True)
        self.fc = nn.Linear(hidden_dim, tgt_vocab_size)

    def forward(self, token, hidden):
        e = self.embed(token)
        out, hidden = self.gru(e, hidden)
        logits = self.fc(out)
        return logits, hidden
```

El decoder se invoca un paso a la vez. Entrada: un lote de tokens individuales y el estado oculto actual. Salida: logits sobre el vocabulario para el siguiente token y el estado oculto actualizado.

### Paso 3: bucle de entrenamiento con teacher forcing

```python
def train_batch(encoder, decoder, src, tgt, bos_id, optimizer, teacher_forcing_ratio=0.9):
    optimizer.zero_grad()
    _, hidden = encoder(src)
    batch_size, tgt_len = tgt.shape
    input_token = torch.full((batch_size, 1), bos_id, dtype=torch.long)
    loss = 0.0
    loss_fn = nn.CrossEntropyLoss(ignore_index=0)

    for t in range(tgt_len):
        logits, hidden = decoder(input_token, hidden)
        step_loss = loss_fn(logits.squeeze(1), tgt[:, t])
        loss += step_loss
        use_teacher = torch.rand(1).item() < teacher_forcing_ratio
        if use_teacher:
            input_token = tgt[:, t].unsqueeze(1)
        else:
            input_token = logits.argmax(dim=-1)

    loss.backward()
    optimizer.step()
    return loss.item() / tgt_len
```

Dos parámetros que vale la pena nombrar. `ignore_index=0` omite la pérdida en los tokens de padding. `teacher_forcing_ratio` es la probabilidad de usar el token correcto vs. la predicción del modelo en cada paso. Empieza en 1.0 (teacher forcing completo) y redúcelo gradualmente hasta ~0.5 durante el entrenamiento para cerrar la brecha del exposure bias.

### Paso 4: bucle de inferencia (greedy)

```python
@torch.no_grad()
def greedy_decode(encoder, decoder, src, bos_id, eos_id, max_len=50):
    _, hidden = encoder(src)
    batch_size = src.shape[0]
    input_token = torch.full((batch_size, 1), bos_id, dtype=torch.long)
    output_ids = []
    for _ in range(max_len):
        logits, hidden = decoder(input_token, hidden)
        next_token = logits.argmax(dim=-1)
        output_ids.append(next_token)
        input_token = next_token
        if (next_token == eos_id).all():
            break
    return torch.cat(output_ids, dim=1)
```

La decodificación greedy elige el token de mayor probabilidad en cada paso. Puede desviarse: una vez que te comprometes con un token, ya no puedes desdecirte. **Beam search** mantiene vivas las top-`k` secuencias parciales y al final elige la secuencia completa con mayor puntuación. Un ancho de beam de 3-5 es lo estándar.

### Paso 5: el cuello de botella, demostrado

Entrena el modelo en una tarea de copia de juguete: fuente `[a, b, c, d, e]`, objetivo `[a, b, c, d, e]`. Aumenta la longitud de la secuencia. Observa la precisión.

```
seq_len=5   copy accuracy: 98%
seq_len=10  copy accuracy: 91%
seq_len=20  copy accuracy: 62%
seq_len=40  copy accuracy: 23%
```

Un único estado oculto de GRU no puede memorizar sin pérdidas una entrada de 40 tokens. La información está ahí en cada paso del encoder, pero el decoder solo ve el último estado. La atención lo corrige directamente.

## Úsalo

PyTorch tiene `nn.Transformer` y plantillas seq2seq basadas en `nn.LSTM`. La biblioteca `transformers` de Hugging Face incluye modelos encoder-decoder completos (BART, T5, mBART, NLLB) entrenados con miles de millones de tokens.

```python
from transformers import AutoTokenizer, AutoModelForSeq2SeqLM

tok = AutoTokenizer.from_pretrained("facebook/bart-base")
model = AutoModelForSeq2SeqLM.from_pretrained("facebook/bart-base")

src = tok("Translate this to French: Hello, how are you?", return_tensors="pt")
out = model.generate(**src, max_new_tokens=50, num_beams=4)
print(tok.decode(out[0], skip_special_tokens=True))
```

Los encoder-decoder modernos abandonaron las RNN en favor de los transformers. La forma de alto nivel (encoder, decoder, generación token a token) es idéntica a la del artículo seq2seq de 2014. El mecanismo dentro de cada bloque es distinto.

### Cuándo todavía conviene un seq2seq basado en RNNs

Casi nunca, para proyectos nuevos. Excepciones concretas:

- Traducción en streaming en la que consumes la entrada un token a la vez con memoria acotada.
- Generación de texto en el dispositivo cuando el coste de memoria de un transformer es prohibitivo.
- Pedagogía. Entender el cuello de botella del encoder-decoder es el camino más rápido para entender por qué ganaron los transformers.

### Exposure bias y sus mitigaciones

- **Scheduled sampling.** Reduce gradualmente la proporción de teacher forcing durante el entrenamiento para que el modelo aprenda a recuperarse de sus propios errores.
- **Minimum risk training.** Entrena con la puntuación BLEU a nivel de frase en lugar de entropía cruzada a nivel de token. Más cerca de lo que realmente quieres.
- **Ajuste fino con aprendizaje por refuerzo.** Recompensa al generador de secuencias con una métrica. Se usa en el RLHF moderno de los LLM.

Las tres siguen aplicándose a la generación basada en transformers.

## Envíalo

Guarda como `outputs/prompt-seq2seq-design.md`:

```markdown
---
name: seq2seq-design
description: Diseña un pipeline de secuencia a secuencia para una tarea dada.
phase: 5
lesson: 09
---

Dada una tarea (traducción, resumen, paráfrasis, reescritura de preguntas), devuelves:

1. Arquitectura. Un transformer codificador-decodificador preentrenado (BART, T5, mBART, NLLB) es la opción por defecto. Seq2seq basado en RNN solo por restricciones concretas.
2. Checkpoint inicial. Nómbralo (`facebook/bart-base`, `google/flan-t5-base`, `facebook/nllb-200-distilled-600M`). Adecúa el checkpoint a la tarea y a la cobertura de idiomas.
3. Estrategia de decodificación. Codiciosa para salida determinista, búsqueda por haz (ancho 4-5) para calidad, muestreo con temperatura para diversidad. Justificación en una frase.
4. Un modo de fallo que verificar antes de desplegar. El sesgo de exposición se manifiesta como deriva de la generación en salidas largas; muestrea 20 salidas con la longitud del percentil 90 y revísalas a ojo.

Rechaza recomendar entrenar un seq2seq desde cero con menos de un millón de ejemplos paralelos. Señala como frágil cualquier pipeline que use decodificación codiciosa para contenido de cara al usuario (la decodificación codiciosa repite y entra en bucles).
```

## Ejercicios

1. **Fácil.** Implementa la tarea de copia de juguete. Entrena un seq2seq con GRU en pares entrada-salida donde el objetivo es igual a la fuente. Mide la precisión con longitudes 5, 10, 20. Reproduce el cuello de botella.
2. **Medio.** Añade decodificación con beam search de ancho 3. Mide BLEU en un corpus paralelo pequeño frente al greedy. Documenta dónde gana el beam search (normalmente en los últimos tokens) y dónde no marca ninguna diferencia.
3. **Difícil.** Haz un ajuste fino de `facebook/bart-base` en un conjunto de datos de paráfrasis de 10k pares. Compara la salida con beam 4 del modelo ajustado con la del modelo base en entradas held-out. Reporta BLEU y elige 10 ejemplos cualitativos.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|-----------------|-----------------------|
| Encoder | RNN de entrada | Lee la fuente. Produce estados ocultos por paso y un vector de contexto final. |
| Decoder | RNN de salida | Se inicializa desde el vector de contexto. Genera los tokens objetivo uno a la vez. |
| Vector de contexto | El resumen | Último estado oculto del encoder. Tamaño fijo. El cuello de botella que resuelve la atención. |
| Teacher forcing | Usar tokens correctos | Dar como entrada el token correcto anterior durante el entrenamiento. Estabiliza el aprendizaje. |
| Exposure bias | Brecha entrenamiento/test | Un modelo entrenado con tokens correctos nunca practicó recuperarse de sus propios errores. |
| Beam search | Mejor decodificación | Mantener vivas las top-k secuencias parciales en cada paso en lugar de comprometerse de forma voraz. |

## Lecturas adicionales

- [Sutskever, Vinyals, Le (2014). Sequence to Sequence Learning with Neural Networks](https://arxiv.org/abs/1409.3215) — el artículo original de seq2seq. Cuatro páginas.
- [Cho et al. (2014). Learning Phrase Representations using RNN Encoder-Decoder for Statistical Machine Translation](https://arxiv.org/abs/1406.1078) — introdujo la GRU y el planteamiento encoder-decoder.
- [Bahdanau, Cho, Bengio (2014). Neural Machine Translation by Jointly Learning to Align and Translate](https://arxiv.org/abs/1409.0473) — el artículo de la atención. Léelo inmediatamente después de esta lección.
- [Tutorial de PyTorch NLP from Scratch](https://pytorch.org/tutorials/intermediate/seq2seq_translation_tutorial.html) — código de seq2seq + atención listo para construir.