# Modelos de audio-lenguaje — Qwen2.5-Omni, Audio Flamingo, GPT-4o Audio

> Los modelos de audio-lenguaje de 2026 razonan sobre habla + sonido ambiental + música. Qwen2.5-Omni-7B iguala a GPT-4o Audio en MMAU-Pro. Audio Flamingo Next supera a Gemini 2.5 Pro en LongAudioBench. La brecha entre lo abierto y lo cerrado está esencialmente cerrada — salvo en las tareas multi-audio, donde todos rondan el azar.

**Tipo:** Aprender
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 6 · 04 (ASR), Fase 12 · 03 (Modelos visión-lenguaje), Fase 7 · 10 (Transformers de audio)
**Tiempo:** ~45 minutos

## El problema

Tienes 5 segundos de audio: un perro ladra, alguien grita «¡alto!», y luego silencio. Las preguntas útiles abarcan varios ejes:

- **Transcripción.** «¿Qué se dijo?» — territorio del ASR.
- **Razonamiento semántico.** «¿Está la persona en peligro?» — requiere comprensión conjunta del ladrido + grito + silencio.
- **Razonamiento musical.** «¿Qué instrumentos tocan la melodía?»
- **Recuperación en audio largo.** «¿En qué parte de esta clase de 90 minutos explicó el instructor el descenso de gradiente?»

Un solo modelo que responde todas estas preguntas con un único prompt es un **modelo de audio-lenguaje** (LALM / ALM). Se distinguen del ASR puro: los LALM producen respuestas en lenguaje natural de forma libre, no solo transcripciones.

## El concepto

![Modelo de audio y lenguaje: codificador de audio, proyector y decodificador de un LLM](../assets/alm-architecture.svg)

### La plantilla de tres componentes

Todo LALM de 2026 tiene el mismo esqueleto:

1. **Encoder de audio.** Encoder de Whisper · BEATs · CLAP · WavLM · o un encoder a medida por modelo.
2. **Proyector.** Lineal o MLP que conecta las características del encoder de audio con el espacio de embeddings de tokens del LLM.
3. **LLM.** Decoder basado en Llama / Qwen / Gemma. Recibe tokens de texto y audio intercalados; genera texto.

Entrenamiento:

- **Etapa 1.** Congelar encoder + LLM; entrenar solo el proyector con datos de ASR / captioning.
- **Etapa 2.** Fine-tune completo / LoRA sobre tareas de audio de seguimiento de instrucciones (QA, razonamiento, comprensión musical).
- **Etapa 3 (opcional).** Voice-in / voice-out añade un decoder de habla. Qwen2.5-Omni y AF3-Chat hacen esto.

### El mapa de modelos de 2026

| Modelo | Backbone | Encoder de audio | Modalidad de salida | Acceso |
|-------|----------|---------------|-----------------|--------|
| Qwen2.5-Omni-7B | Qwen2.5-7B | Personalizado + Whisper | texto + habla | Apache-2.0 |
| Qwen3-Omni | Qwen3 | Personalizado | texto + habla | Apache-2.0 |
| Audio Flamingo 3 | Qwen2 | AF-CLAP | texto | NVIDIA no comercial |
| Audio Flamingo Next | Qwen2 | AF-CLAP v2 | texto | NVIDIA no comercial |
| SALMONN | Vicuna | Whisper + BEATs | texto | Apache-2.0 |
| LTU / LTU-AS | Llama | CAV-MAE | texto | Apache-2.0 |
| GAMA | Llama | AST + Q-Former | texto | Apache-2.0 |
| Gemini 2.5 Flash/Pro (cerrado) | Gemini | propietario | texto + habla | API |
| GPT-4o Audio (cerrado) | GPT-4o | propietario | texto + habla | API |

### La realidad de los benchmarks (2026)

**MMAU-Pro.** 1800 pares de QA que cubren habla / sonido / música / mixto. Incluye el subconjunto multi-audio.

| Modelo | Global | Habla | Sonido | Música | Multi-audio |
|-------|---------|--------|-------|-------------|
| Gemini 2.5 Pro | ~60% | 73.4% | 51.9% | 64.9% | ~22% |
| Gemini 2.5 Flash | ~57% | 73.4% | 50.5% | 64.9% | 21.2% |
| GPT-4o Audio | 52.5% | — | — | — | 26.5% |
| Qwen2.5-Omni-7B | 52.2% | 57.4% | 47.6% | 61.5% | ~20% |
| Audio Flamingo 3 | ~54% | — | — | — | — |
| Audio Flamingo Next | SOTA en LongAudioBench | — | — | — | — |

La **columna multi-audio es demoledora para todos.** El azar en una pregunta de opción múltiple con 4 opciones = 25%; la mayoría de los modelos puntúa alrededor de ese valor. A los LALM todavía les cuesta comparar dos clips.

### Dónde son útiles los LALM en 2026

- **Auditoría de cumplimiento de grabaciones de call center.** «¿Mencionó el agente la divulgación obligatoria?»
- **Accesibilidad.** Describir eventos sonoros a usuarios sordos (no solo transcripción).
- **Moderación de contenido.** Detectar lenguaje violento + tono amenazante + contexto de fondo.
- **Capitulado de pódcast / reuniones.** Resumen semántico, no solo turnos de hablante.
- **Análisis de catálogo musical.** «Encuentra todas las pistas con un cambio de tonalidad en la sección B.»

### Dónde NO son (todavía) útiles

- Teoría musical de grano fino (por debajo del nivel de acorde).
- Razonamiento con atribución de hablante sobre conversaciones largas (se degrada pasados 10 minutos).
- Comparación multi-audio (22-26% apenas supera el azar).
- Razonamiento en streaming en tiempo real (la mayoría hace inferencia por lotes offline).

```figure
v4-alm-tokens
```

## Constrúyelo

### Paso 1: consultar Qwen2.5-Omni

```python
from transformers import AutoModelForCausalLM, AutoProcessor

processor = AutoProcessor.from_pretrained("Qwen/Qwen2.5-Omni-7B")
model = AutoModelForCausalLM.from_pretrained("Qwen/Qwen2.5-Omni-7B", torch_dtype="auto")

audio, sr = load_wav("clip.wav", sr=16000)
messages = [{
    "role": "user",
    "content": [
        {"type": "audio", "audio": audio},
        {"type": "text", "text": "What sounds do you hear, and what's happening?"},
    ],
}]
inputs = processor.apply_chat_template(messages, tokenize=True, return_tensors="pt")
output = model.generate(**inputs, max_new_tokens=200)
print(processor.decode(output[0], skip_special_tokens=True))
```

### Paso 2: el patrón del proyector

```python
import torch.nn as nn

class AudioProjector(nn.Module):
    def __init__(self, audio_dim=1280, llm_dim=4096):
        super().__init__()
        self.down = nn.Linear(audio_dim, llm_dim)
        self.act = nn.GELU()
        self.up = nn.Linear(llm_dim, llm_dim)

    def forward(self, audio_features):
        return self.up(self.act(self.down(audio_features)))
```

Eso es todo. El proyector suele ser 1-3 capas lineales. Entrenarlo con pares de ASR (audio → transcripción) es la tarea de pretexto de la Etapa 1.

### Paso 3: benchmarking de MMAU / LongAudioBench

```python
from datasets import load_dataset
mmau = load_dataset("gamma-lab-umd/MMAU-Pro", split="test")
mcq = mmau.filter(lambda item: len(item["choices"] or []) > 1)

correct = 0
for item in mcq:
    answer = call_model(item["audio_path"], item["question"], item["choices"])
    if answer == item["answer"]:
        correct += 1
print(f"Accuracy: {correct / len(mcq):.3f}")
```

`audio_path` apunta al `data.zip` del repositorio del dataset (unos 47 GB), así que descárgalo y descomprímelo antes de calcular puntuaciones. Este bucle de coincidencia exacta es una comprobación de cordura, no el sistema de puntuación del benchmark, por lo que su número no es comparable con los resultados publicados de MMAU-Pro. El evaluador oficial empareja las respuestas de opción múltiple por similitud de embeddings (NV-Embed-v2), califica las respuestas abiertas con un LLM como juez y comprueba las respuestas de seguimiento de instrucciones con reglas de regex: escribe las predicciones en una columna `model_output` y ejecuta `evaluate_mmau_pro_comprehensive.py` del [repositorio de MMAU-Pro](https://github.com/sonalkum/MMAUPro). Reporta cada `category` (habla, sonido, música, multi y el resto) por separado. Los números agregados ocultan dónde falla el modelo.

## Úsalo

| Tarea | Elección para 2026 |
|------|-----------|
| QA de audio de forma libre (abierto) | Qwen2.5-Omni-7B |
| Mejor abierto en audio largo | Audio Flamingo Next |
| Mejor cerrado | Gemini 2.5 Pro |
| Agente voice-in / voice-out | Qwen2.5-Omni o GPT-4o Audio |
| Razonamiento musical | Audio Flamingo 3 o 2 (AF-CLAP especializado en música) |
| Auditoría de call center | Gemini 2.5 Pro vía API, con RAG sobre tus documentos de políticas |

## Errores comunes

- **Confianza excesiva en multi-audio.** Si tu tarea necesita saber «qué clip tiene X», el rendimiento a nivel de azar es real.
- **Degradación en audio largo.** Pasados 10 minutos, la atribución de hablante se rompe en la mayoría de los modelos. Haz primero la diarización (Lección 6) y luego resume.
- **Alucinaciones en el silencio.** El mismo problema estilo Whisper, heredado por los LALM que usan el encoder de Whisper. Filtra con VAD.
- **Selección sesgada de benchmarks.** Las entradas de blog de los proveedores destacan las categorías del mejor caso. Ejecuta tú mismo el subconjunto multi-audio de MMAU-Pro.

## Lánzalo

Guarda como `outputs/skill-alm-picker.md`. Elige LALM + subconjunto de benchmark + modalidad de salida (texto vs habla) para una tarea dada de comprensión de audio.

## Ejercicios

1. **Fácil.** Ejecuta `code/main.py` para ver un patrón de proyector de juguete + un enrutamiento LALM simulado de (embedding de audio, tokens de texto) → tokens de salida.
2. **Medio.** Evalúa Qwen2.5-Omni-7B en 100 ítems de habla de MMAU-Pro. Compara con el número reportado en el paper.
3. **Difícil.** Construye un baseline mínimo de captioning de audio: encoder BEATs + proyector de 2 capas + Llama-3.2-1B congelado. Haz fine-tune solo del proyector en AudioCaps. Compara con SALMONN en Clotho-AQA.

## Términos clave

| Término | Lo que la gente dice | Lo que realmente significa |
|------|-----------------|-----------------------|
| LALM | Audio ChatGPT | Encoder de audio + proyector + decoder LLM. |
| Proyector | Adaptador | MLP pequeño que mapea características de audio al espacio de embeddings del LLM. |
| MMAU | El benchmark | 10k pares de QA de audio en habla, sonido y música. |
| MMAU-Pro | MMAU más difícil | 1800 preguntas multi-audio / con mucho razonamiento. |
| LongAudioBench | Evaluación de audio largo | Clips de varios minutos con consultas semánticas. |
| Voice-in / voice-out | Nativo del habla | El modelo ingiere habla y emite habla sin pasar por texto. |

## Lecturas adicionales

- [Chu et al. (2024). Qwen2-Audio](https://arxiv.org/abs/2407.10759) — arquitectura de referencia.
- [Alibaba (2025). Qwen2.5-Omni](https://huggingface.co/Qwen/Qwen2.5-Omni-7B) — habla de entrada, habla de salida.
- [NVIDIA (2025). Audio Flamingo 3](https://arxiv.org/abs/2507.08128) — el líder abierto en audio largo.
- [NVIDIA (2026). Audio Flamingo Next](https://arxiv.org/abs/2604.10905) — SOTA en LongAudioBench.
- [Tang et al. (2023). SALMONN](https://arxiv.org/abs/2310.13289) — pionero del doble encoder.
- [Leaderboard de MMAU-Pro](https://sonalkum.github.io/mmau-pro/) — clasificaciones en vivo de 2026.