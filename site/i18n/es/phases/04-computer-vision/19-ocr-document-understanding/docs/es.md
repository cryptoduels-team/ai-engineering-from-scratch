# OCR y comprensión de documentos

> El OCR es un pipeline de tres etapas — detectar las cajas de texto, reconocer los caracteres y luego disponerlos en el layout. Cada sistema OCR moderno reordena estas etapas o las fusiona.

**Tipo:** Aprender + Usar
**Lenguajes:** Python
**Prerrequisitos:** Fase 4 Lección 06 (Detección), Fase 7 Lección 02 (Autoatención)
**Tiempo:** ~45 minutos

## Objetivos de aprendizaje

- Trazar el pipeline OCR clásico (detectar -> reconocer -> layout) y las alternativas modernas end-to-end (Donut, Qwen-VL-OCR)
- Implementar la pérdida CTC (Connectionist Temporal Classification) para el entrenamiento OCR de secuencia a secuencia
- Usar PaddleOCR o EasyOCR para el análisis de documentos en producción sin entrenamiento
- Distinguir OCR, análisis de layout y comprensión de documentos — y elegir la herramienta adecuada para cada tarea

## El problema

Las imágenes llenas de texto están por todas partes: recibos, facturas, documentos de identidad, libros escaneados, formularios, pizarras, carteles, capturas de pantalla. Extraer datos estructurados de ellas — no solo los caracteres, sino "este es el importe total" — es uno de los problemas de visión aplicada de mayor valor.

El campo se divide en tres niveles de habilidades:

1. **OCR propiamente dicho**: convertir píxeles en texto.
2. **Análisis de layout**: agrupar la salida del OCR en regiones (título, cuerpo, tabla, cabecera).
3. **Comprensión de documentos**: extraer campos estructurados ("invoice_total = $42.50") del layout.

Cada nivel tiene enfoques clásicos y modernos, y la distancia entre "quiero texto a partir de una imagen" y "necesito el importe total de este recibo" es mayor de lo que la mayoría de los equipos se dan cuenta.

## El concepto

### El pipeline clásico

```mermaid
flowchart LR
    IMG["Imagen"] --> DET["Detección de texto<br/>(DB, EAST, CRAFT)"]
    DET --> BOX["Cajas delimitadoras<br/>de palabras/líneas"]
    BOX --> CROP["Recortar cada región"]
    CROP --> REC["Reconocimiento<br/>(CRNN + CTC)"]
    REC --> TXT["Cadenas de texto"]
    TXT --> LAY["Ordenamiento<br/>del layout"]
    LAY --> OUT["Texto en orden de lectura"]

    style DET fill:#dbeafe,stroke:#2563eb
    style REC fill:#fef3c7,stroke:#d97706
    style OUT fill:#dcfce7,stroke:#16a34a
```

- **Detección de texto** produce cuadriláteros por línea o por palabra.
- **Reconocimiento** recorta cada región a una altura fija y ejecuta un CNN + BiLSTM + CTC para producir una secuencia de caracteres.
- **Layout** reconstruye el orden de lectura (de arriba a abajo, de izquierda a derecha para el latín; distinto para árabe y japonés).

### CTC en un párrafo

El reconocimiento OCR produce una secuencia de longitud variable a partir de un mapa de características de longitud fija. CTC (Graves et al., 2006) permite entrenar esto sin alineación a nivel de carácter. El modelo emite una distribución sobre (vocabulario + blank) en cada paso temporal; la pérdida CTC marginaliza sobre todas las alineaciones que se reducen al texto objetivo tras fusionar repeticiones y eliminar los blanks.

```
salida cruda: "h h h _ _ e e l l _ l l o _ _"
tras fusionar repeticiones y quitar espacios en blanco: "hello"
```

CTC es la razón por la que CRNN funcionó en 2015 y sigue entrenando la mayoría de los modelos OCR de producción en 2026.

### Modelos end-to-end modernos

- **Donut** (Kim et al., 2022) — un encoder ViT + un decoder de texto; lee una imagen y emite JSON directamente. Sin detector de texto, sin módulo de layout.
- **TrOCR** — ViT + decoder Transformer para OCR a nivel de línea.
- **Qwen-VL-OCR / InternVL** — modelos completos de visión y lenguaje afinados para tareas de OCR; la mejor precisión en 2026 en documentos complejos.
- **PaddleOCR** — pipeline clásico DB + CRNN en un paquete de producción maduro; sigue siendo el caballo de batalla de código abierto.

Los modelos end-to-end necesitan más datos y cómputo, pero evitan la acumulación de errores de los pipelines de varias etapas.

### Análisis de layout

Para documentos estructurados, ejecuta un modelo de layout (LayoutLMv3, o un detector entrenado en el dataset DocLayNet) que etiquete cada región: Title, Paragraph, Figure, Table, Footnote. El orden de lectura se convierte entonces en "iterar por las regiones en orden de layout, concatenar".

Para formularios, usa modelos de **extracción clave-valor** (Donut para documentos visualmente ricos, LayoutLMv3 para escaneos sencillos). Toman imagen + texto detectado + posiciones y predicen pares clave-valor estructurados.

### Métricas de evaluación

- **Tasa de error de caracteres (CER)** — distancia de Levenshtein / longitud de la referencia. Menor es mejor. Objetivo en producción: < 2% en escaneos limpios.
- **Tasa de error de palabras (WER)** — lo mismo a nivel de palabra.
- **F1 en campos estructurados** — para tareas clave-valor; mide si `{invoice_total: 42.50}` aparece correctamente.
- **Distancia de edición sobre JSON** — para el análisis de documentos end-to-end; el paper de Donut introdujo la distancia de edición de árboles normalizada.

```figure
cv3-ctc-collapse
```

## Constrúyelo

### Paso 1: pérdida CTC + decodificador greedy

```python
import torch
import torch.nn as nn
import torch.nn.functional as F


def ctc_loss(log_probs, targets, input_lengths, target_lengths, blank=0):
    """
    log_probs:      (T, N, C) log-softmax over vocab including blank at index 0
    targets:        (N, S) int targets (no blanks)
    input_lengths:  (N,) per-sample time steps used
    target_lengths: (N,) per-sample target length
    """
    return F.ctc_loss(log_probs, targets, input_lengths, target_lengths,
                      blank=blank, reduction="mean", zero_infinity=True)


def greedy_ctc_decode(log_probs, blank=0):
    """
    log_probs: (T, N, C) log-softmax
    returns: list of index sequences (blanks removed, repeats merged)
    """
    preds = log_probs.argmax(dim=-1).transpose(0, 1).cpu().tolist()
    out = []
    for seq in preds:
        decoded = []
        prev = None
        for idx in seq:
            if idx != prev and idx != blank:
                decoded.append(idx)
            prev = idx
        out.append(decoded)
    return out
```

`F.ctc_loss` usa la implementación eficiente de CuDNN cuando está disponible. El decodificador greedy es más simple que una búsqueda por haz (beam search) y por lo general queda a menos de 1% de CER de ella.

### Paso 2: reconocedor Tiny CRNN

CNN + BiLSTM mínimos para OCR a nivel de línea.

```python
class TinyCRNN(nn.Module):
    def __init__(self, vocab_size=40, hidden=128, feat=32):
        super().__init__()
        self.cnn = nn.Sequential(
            nn.Conv2d(1, feat, 3, 1, 1), nn.BatchNorm2d(feat), nn.ReLU(inplace=True),
            nn.MaxPool2d(2),
            nn.Conv2d(feat, feat * 2, 3, 1, 1), nn.BatchNorm2d(feat * 2), nn.ReLU(inplace=True),
            nn.MaxPool2d(2),
            nn.Conv2d(feat * 2, feat * 4, 3, 1, 1), nn.BatchNorm2d(feat * 4), nn.ReLU(inplace=True),
            nn.MaxPool2d((2, 1)),
            nn.Conv2d(feat * 4, feat * 4, 3, 1, 1), nn.BatchNorm2d(feat * 4), nn.ReLU(inplace=True),
            nn.MaxPool2d((2, 1)),
        )
        self.rnn = nn.LSTM(feat * 4, hidden, bidirectional=True, batch_first=True)
        self.head = nn.Linear(hidden * 2, vocab_size)

    def forward(self, x):
        # x: (N, 1, H, W)
        f = self.cnn(x)                # (N, C, H', W')
        f = f.mean(dim=2).transpose(1, 2)  # (N, W', C)
        h, _ = self.rnn(f)
        return F.log_softmax(self.head(h).transpose(0, 1), dim=-1)  # (W', N, vocab)
```

Entrada de altura fija (el CNN reduce la altura a 1 con max-pooling). El ancho es la dimensión temporal para CTC.

### Paso 3: OCR sintético

Genera cadenas en negro sobre blanco para una prueba de humo end-to-end. Cada carácter se convierte en una columna de seis barras que deletrean su índice de vocabulario en binario. La imagen debe transportar la identidad del carácter: si todos los caracteres fueran el mismo recuadro en blanco, el modelo no podría distinguir `a` de `x`, y la pérdida se estancaría.

```python
import numpy as np

GLYPHS = "0123456789abcdefghijklmnopqrstuvwxyz"

def synthetic_line(text, height=32, char_width=16):
    W = char_width * len(text)
    img = np.ones((height, W), dtype=np.float32)
    for i, c in enumerate(text):
        x = i * char_width
        code = GLYPHS.find(c) + 1
        for bit in range(6):
            if code >> bit & 1:
                y = 4 + 4 * bit
                img[y:y + 3, x + 2:x + char_width - 2] = 0.0
    return img


def build_batch(strings, vocab):
    H = 32
    W = 16 * max(len(s) for s in strings)
    imgs = np.ones((len(strings), 1, H, W), dtype=np.float32)
    target_lengths = []
    targets = []
    for i, s in enumerate(strings):
        imgs[i, 0, :, :16 * len(s)] = synthetic_line(s)
        ids = [vocab.index(c) for c in s]
        targets.extend(ids)
        target_lengths.append(len(ids))
    return torch.from_numpy(imgs), torch.tensor(targets), torch.tensor(target_lengths)


vocab = ["_"] + list("0123456789abcdefghijklmnopqrstuvwxyz")
imgs, targets, lengths = build_batch(["hello", "world"], vocab)
print(f"images: {imgs.shape}   targets: {targets.shape}   lengths: {lengths.tolist()}")
```

Un dataset OCR real añade tipografías, ruido, rotación, desenfoque y color. El pipeline anterior es idéntico.

### Paso 4: esbozo del entrenamiento

```python
model = TinyCRNN(vocab_size=len(vocab))
opt = torch.optim.Adam(model.parameters(), lr=1e-3)

for step in range(400):
    strings = ["abc" + str(step % 10)] * 4 + ["xyz" + str((step + 1) % 10)] * 4
    imgs, targets, target_lens = build_batch(strings, vocab)
    log_probs = model(imgs)  # (W', 8, vocab)
    input_lens = torch.full((8,), log_probs.size(0), dtype=torch.long)
    loss = ctc_loss(log_probs, targets, input_lens, target_lens, blank=0)
    opt.zero_grad(); loss.backward(); opt.step()
```

La pérdida debería bajar de doble dígito a alrededor de 0.3 en menos de 400 pasos con estos datos sintéticos triviales. `code/main.py` ejecuta el mismo bucle sobre su propio conjunto de cadenas y luego decodifica tres cadenas de prueba.

## Úsalo

Tres caminos de producción:

- **PaddleOCR** — maduro, rápido, multilingüe. Uso en una línea: `paddleocr.PaddleOCR(lang="en").ocr(image_path)`.
- **EasyOCR** — nativo de Python, multilingüe, con backbone PyTorch.
- **Tesseract** — clásico; sigue siendo útil para documentos escaneados antiguos cuando los modelos fallan.

Para el análisis de documentos end-to-end, usa Donut o un VLM:

```python
from transformers import DonutProcessor, VisionEncoderDecoderModel

processor = DonutProcessor.from_pretrained("naver-clova-ix/donut-base-finetuned-cord-v2")
model = VisionEncoderDecoderModel.from_pretrained("naver-clova-ix/donut-base-finetuned-cord-v2")
```

Para recibos, facturas y formularios con estructura repetible, afina Donut (ajuste fino). Para documentos arbitrarios u OCR con razonamiento, un VLM como Qwen-VL-OCR es el estándar actual.

## Ponlo en producción

Esta lección produce:

- `outputs/prompt-ocr-stack-picker.md` — un prompt que elige Tesseract / PaddleOCR / Donut / VLM-OCR según el tipo de documento, el idioma y la estructura.
- `outputs/skill-ctc-decoder.md` — una skill que escribe decodificadores CTC greedy y de beam search desde cero, incluida la normalización de longitud.

## Ejercicios

1. **(Fácil)** Entrena el TinyCRNN sobre cadenas numéricas aleatorias de 5 dígitos durante 500 pasos. Reporta el CER sobre un conjunto held-out.
2. **(Media)** Reemplaza la decodificación greedy por beam search (beam_width=5). Reporta el delta de CER. ¿En qué entradas gana el beam search?
3. **(Difícil)** Usa PaddleOCR sobre un conjunto de 20 recibos, extrae las líneas de ítems y calcula el F1 contra una ground truth etiquetada a mano para los pares {item_name, price}.

## Términos clave

| Término | Lo que la gente dice | Lo que realmente significa |
|---------|----------------------|----------------------------|
| OCR | "Texto a partir de píxeles" | Convertir regiones de la imagen en secuencias de caracteres |
| CTC | "Pérdida sin alineación" | Pérdida que entrena un modelo de secuencia sin etiquetas por paso temporal; marginaliza sobre las alineaciones |
| CRNN | "El modelo OCR clásico" | Extractor de características conv + BiLSTM + CTC; el baseline de 2015 que sigue usándose en producción |
| Donut | "OCR end-to-end" | Encoder ViT + decoder de texto; emite JSON directamente desde la imagen |
| Análisis de layout | "Encontrar regiones" | Detectar y etiquetar las regiones Title/Table/Figure/Paragraph de un documento |
| Orden de lectura | "Secuencia de texto" | Ordenación de las regiones reconocidas en una frase; trivial para el latín, no trivial para layouts mixtos |
| CER / WER | "Tasas de error" | Distancia de Levenshtein / longitud de la referencia a nivel de carácter o de palabra |
| VLM-OCR | "El LLM que lee" | Un modelo de visión y lenguaje entrenado o guiado por prompts para tareas de OCR; el SOTA actual en documentos complejos |

## Lecturas adicionales

- [CRNN (Shi et al., 2015)](https://arxiv.org/abs/1507.05717) — la arquitectura original CNN+RNN+CTC
- [CTC (Graves et al., 2006)](https://www.cs.toronto.edu/~graves/icml_2006.pdf) — el paper original de CTC; denso y repleto de ideas algorítmicas
- [Donut (Kim et al., 2022)](https://arxiv.org/abs/2111.15664) — Transformer de comprensión de documentos sin OCR
- [PaddleOCR](https://github.com/PaddlePaddle/PaddleOCR) — el stack de OCR de producción de código abierto