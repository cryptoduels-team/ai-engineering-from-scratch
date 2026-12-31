---
id: audio-generation-alms
title: Music Generation and Audio-Language Models
code: MG
subtitle: Tokens de códec, MusicGen, codificadores y proyectores de audio, Thinker y Talker, límites de TTFAB y fallos comunes.
hue: 285
sources: phases/06-speech-and-audio/09-music-generation, phases/06-speech-and-audio/10-audio-language-models, phases/08-generative-ai/11-audio-generation, phases/12-multimodal-ai/19-audio-language-whisper-to-af3, phases/12-multimodal-ai/20-omni-models-thinker-talker
source_hash: 453110680f89bafa
---

## Del audio a los tokens del códec
type: architecture
from: phases/08-generative-ai/11-audio-generation/docs/en.md

```arch
node | wave | 1,1 | Forma de onda | 16-48 kHz | client
node | enc | 2,1 | Codificador convolucional | vector por paso de tiempo | process
node | rvq | 3,1 | RVQ | 8 codebooks a 75 Hz | store
node | gen | 3,2 | Generador | token-AR o difusión | model
node | dec | 2,2 | Decodificador de códec | tokens a audio | process
node | out | 1,2 | Audio de salida | |
edge | wave | enc |
edge | enc | rvq | vectores
edge | rvq | gen | índices
edge | gen | dec | tokens nuevos
edge | dec | out |
```

## Números que importan
type: concepts
from: phases/08-generative-ai/11-audio-generation/docs/en.md, phases/06-speech-and-audio/09-music-generation/docs/en.md, phases/12-multimodal-ai/19-audio-language-whisper-to-af3/docs/en.md, phases/12-multimodal-ai/20-omni-models-thinker-talker/docs/en.md

- **Tasa de códec**: 8 codebooks RVQ a 75 Hz dan 600 tokens/segundo.
- **Piso de stream**: a 75 tokens/segundo, genera ≥75 tokens/seg por usuario.
- **Piso del Talker**: los speech tokens de 50 Hz necesitan ≥50 tok/s desde el Talker.
- **Codebook**: 1024 o 2048 entradas es lo típico.
- **Códec de MusicGen**: EnCodec a 32 kHz con 4 codebooks.
- **Forma del log-mel**: 30 s a frame rate 100 Hz dan (3000, 80).
- **Ida y vuelta**: por debajo de 500ms, el usuario deja de notar el retraso.

## Dos familias de generadores
type: concepts
from: phases/08-generative-ai/11-audio-generation/docs/en.md, phases/06-speech-and-audio/09-music-generation/docs/en.md

- **Token-autorregresivo**: un transformer decoder-only sobre tokens RVQ aplanados.
- **Paralelo retardado**: MusicGen emite K streams de codebook con offsets por stream.
- **VALL-E**: speech tokens desde un prompt de texto y una muestra de voz de 3 segundos.
- **Difusión latente**: Stable Audio Open trabaja sobre audio comprimido. Bueno para loops.
- **Flow matching**: Stable Audio 2.5 lo usa sobre latentes continuos de audio.
- **Tendencia**: el flow matching gana en música. Token-AR domina el speech.

## MusicGen, melodía y FAD
type: annotated-code
lang: python
from: phases/06-speech-and-audio/09-music-generation/docs/en.md

```python
from audiocraft.models import MusicGen
model = MusicGen.get_pretrained("facebook/musicgen-small")  # 300M, rápido
model.set_generation_params(duration=10)  # segundos de audio
wav = model.generate(["upbeat synthwave with driving drums, 128 BPM"])
torchaudio.save("out.wav", wav[0].cpu(), 32000)  # salida a 32 kHz
melody, sr = torchaudio.load("humming.wav")
wav = model.generate_with_chroma(  # conserva la melodía y cambia el timbre
    ["jazz piano cover"], melody.squeeze(), sr)
from frechet_audio_distance import FrechetAudioDistance
fad = FrechetAudioDistance()  # distancia entre embeddings de VGGish
fad.get_fad_score("generated_folder/", "reference_folder/")  # cuanto menor, mejor
```

## Plantilla de modelo de audio y lenguaje
type: flow
from: phases/06-speech-and-audio/10-audio-language-models/docs/en.md

1. **Codificador de audio**: el codificador de Whisper, BEATs, CLAP o WavLM produce características.
2. **Proyector**: una capa lineal o un MLP mapea las características al espacio de embedding del LLM.
3. **LLM**: un decoder lee texto y tokens de audio intercalados y escribe texto.
4. **Etapa 1**: congela codificador y LLM. Entrena el proyector con datos de ASR o descripción de audio.
5. **Etapa 2**: ajuste fino completo o LoRA en tareas de audio con instrucciones.
6. **Etapa 3**: opcional. Agrega un decoder de habla para voz que entra y voz que sale.

## Proyector y Q-former de audio
type: annotated-code
lang: python
from: phases/06-speech-and-audio/10-audio-language-models/docs/en.md, phases/12-multimodal-ai/19-audio-language-whisper-to-af3/code/main.py

```python
class AudioProjector(nn.Module):
    def __init__(self, audio_dim=1280, llm_dim=4096):
        super().__init__()
        self.down = nn.Linear(audio_dim, llm_dim)  # ajusta el audio al ancho del LLM
        self.act = nn.GELU()
        self.up = nn.Linear(llm_dim, llm_dim)
    def forward(self, audio_features):
        return self.up(self.act(self.down(audio_features)))
qf = QFormer(n_queries=8, hidden=20)  # N=8 consultas
tokens = qf.forward(frames)  # entran 99 tramas y salen 8 tokens
```

## Configuración de log-mel y del codificador
type: defaults
from: phases/12-multimodal-ai/19-audio-language-whisper-to-af3/docs/en.md, phases/12-multimodal-ai/19-audio-language-whisper-to-af3/code/main.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| Frecuencia de muestreo | 16 kHz | Remuestrea primero |
| Ventana | 25ms | `win_ms: int = 25` |
| Salto | 10ms | `hop_ms: int = 10` |
| Filtros mel | 80 | 0-8000 Hz |
| Compresión log | `math.log(1 + x)` | Rango dinámico |
| Consultas del Q-former | 32 o 64 | AF3 usa 64 |
| Codificador de Whisper | 12 capas | Congelado en el patrón ALM |

## Thinker y Talker
type: architecture
from: phases/12-multimodal-ai/20-omni-models-thinker-talker/docs/en.md

```arch
node | mic | 1,1 | Micrófono y VAD | tokens de habla | client
node | think | 2,1 | Thinker | 7B-80B, TMRoPE | model
node | talk | 3,1 | Talker | 200M-1B | model
node | dec | 3,2 | Decodificador de habla | SNAC, MoVQGAN | process
node | spk | 2,2 | Altavoces | muestras de audio | client
edge | mic | think | tokens de audio
edge | think | talk | tokens de texto
edge | talk | dec | índices RVQ
edge | dec | spk | stream
```

## Presupuesto de TTFAB para 7B
type: defaults
from: phases/12-multimodal-ai/20-omni-models-thinker-talker/docs/en.md, phases/12-multimodal-ai/20-omni-models-thinker-talker/code/main.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| Mic a tokens de audio | 40-80ms | Streams |
| Prefill | 100-200ms | Mucho más a 70B |
| Primer token de texto del Thinker | 40ms | Crece con el tamaño del Thinker |
| Talker sobre el primer token de texto | 20ms | Al menos 15ms en el modelo de la lección |
| Primeros tokens de habla confirmados | 40ms | Antes del decode residual-VQ |
| Decode residual-VQ | 30ms | `rvq_decode = 30` |
| Decode de forma de onda del habla | 50-80ms | `wave_decode = 70` |
| TTFAB total | 320-490ms | 600-900ms a 70B |

## Solución de problemas
type: troubleshooting
from: phases/06-speech-and-audio/09-music-generation/docs/en.md, phases/06-speech-and-audio/10-audio-language-models/docs/en.md, phases/08-generative-ai/11-audio-generation/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| La música hace loop pasados 30 s | Los modelos AR loopean | Crossfade, o usa ACE-Step |
| El tempo se sale del BPM | Los modelos vagan | Tags de BPM, `beat_track` de librosa |
| Palabras cantadas borrosas | Los modelos abiertos son débiles en letras | API comercial o ajuste fino |
| Alucinaciones sobre silencio | Problema del codificador de Whisper | Compuerta de VAD |
| Hablantes mezclados pasados 10 minutos | Degradación en audio largo | Diariza primero, luego resume |
| Multi-audio cerca de 25% | Nivel de azar puro | No confíes en tareas de "which clip" |
| Se propagan errores de la capa 1 del RVQ | Acumulación de error RVQ | Temperatura 0 en capas superiores |
| Artefactos en las uniones de clips | Bordes de crossfade | Solapamiento y suma cuidadosos |

## Tareas en código
type: task-table
span: 2
from: phases/06-speech-and-audio/10-audio-language-models/docs/en.md, phases/06-speech-and-audio/10-audio-language-models/code/main.py, phases/12-multimodal-ai/19-audio-language-whisper-to-af3/code/main.py, phases/12-multimodal-ai/20-omni-models-thinker-talker/code/main.py, phases/08-generative-ai/11-audio-generation/code/main.py, phases/08-generative-ai/11-audio-generation/docs/en.md

| Tarea | Código |
|---|---|
| Carga el processor del ALM | `AutoProcessor.from_pretrained("Qwen/Qwen2.5-Omni-7B")` |
| Genera una respuesta | `model.generate(**inputs, max_new_tokens=200)` |
| Carga MMAU-Pro | `load_dataset("gamma-lab-umd/MMAU-Pro", split="test")` |
| Puntúa MMAU-Pro oficialmente | `evaluate_mmau_pro_comprehensive.py` |
| Corta el audio en tramas | `window_frames(wave, 16000, 25, 10)` |
| Lista las partes del TTFAB | `ttfab(cfg)` |
| Muestrea tokens de códec | `generate(counts, style, start, length, rng, temperature=1.0)` |

## Preguntas y respuestas
type: qa
from: phases/12-multimodal-ai/19-audio-language-whisper-to-af3/docs/en.md, phases/12-multimodal-ai/20-omni-models-thinker-talker/docs/en.md

- **¿Cuándo basta una cascada?** La transcripción es el objetivo, sin música y sin emoción.
- **¿Cuándo necesito extremo a extremo?** Música, emoción, varios hablantes o razonamiento de audio complejo.
- **¿Qué pierde una cascada?** Ánimo, identidad del hablante, sincronía y señales de deepfake.
- **¿Por qué un Talker pequeño?** Un Talker de 7B se queda atrás del piso de 50 tok/s.
- **¿Por qué TMRoPE?** Le da un timestamp absoluto a cada token. Visión, audio y texto se alinean.
- **¿Mitad o dúplex completo?** Qwen2.5-Omni es half-duplex por defecto. Moshi soporta full-duplex.

## Consejos
type: tips
from: phases/06-speech-and-audio/09-music-generation/docs/en.md, phases/06-speech-and-audio/10-audio-language-models/docs/en.md, phases/08-generative-ai/11-audio-generation/docs/en.md

- Para publicar con seguridad, genera solo instrumental.
- Etiqueta cada generación con watermarks y metadata.
- Reporta cada `category` de MMAU-Pro por separado.
- Revisa el códec primero. Limita la calidad de salida. DAC es el mejor abierto hoy.
- Para clonación de voz, agrega detección de abuso y listas de opt-out.