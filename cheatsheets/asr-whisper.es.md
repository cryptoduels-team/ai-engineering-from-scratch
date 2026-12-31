---
id: asr-whisper
title: Speech Recognition and Whisper
code: SR
subtitle: Decodifica con CTC, ajusta Whisper, valida con VAD y genera subtítulos a partir de un archivo WAV.
hue: 265
sources: phases/06-speech-and-audio/04-speech-recognition-asr, phases/06-speech-and-audio/05-whisper-architecture-finetuning, phases/07-transformers-deep-dive/10-audio-transformers-whisper, phases/06-speech-and-audio/14-voice-activity-detection-turn-taking, projects/voice-note-transcriber-pipeline
source_hash: 778a930fb3a9e490
---

## Tareas en código
type: task-table
from: phases/06-speech-and-audio/04-speech-recognition-asr/code/main.py, phases/06-speech-and-audio/04-speech-recognition-asr/docs/en.md, phases/06-speech-and-audio/05-whisper-architecture-finetuning/code/main.py, phases/06-speech-and-audio/05-whisper-architecture-finetuning/docs/en.md, phases/07-transformers-deep-dive/10-audio-transformers-whisper/code/main.py, phases/06-speech-and-audio/14-voice-activity-detection-turn-taking/code/main.py
span: 2

| Tarea | Código |
|---|---|
| Decodificación voraz con CTC | `ctc_greedy(frame_probs)` |
| Búsqueda en haz con CTC | `ctc_beam(frame_probs, beam_width=8)` |
| Tasa de error por palabra | `wer(ref, hyp)` |
| Divide un audio de 10 min | `chunk_schedule(600.0, chunk_s=30.0, stride_s=5.0)` |
| Detecta el fin de turno por estados | `TurnDetector(silence_hangover_ms=500, min_speech_ms=250)` |
| Aplica LoRA a la atención | `LoraConfig(r=16, lora_alpha=32, target_modules=["q_proj", "v_proj"])` |

## Whisper por dentro
type: architecture
from: phases/07-transformers-deep-dive/10-audio-transformers-whisper/docs/en.md, phases/06-speech-and-audio/05-whisper-architecture-finetuning/docs/en.md

```arch
node | audio | 1,1 | Audio | 16 kHz, rellena o recorta a 30 s | client
node | mel | 2,1 | Log-mel | 80 mels x 3000 tramas | process
node | stem | 3,1 | Tallo convolucional | kernel 3, stride 2 | process
node | enc | 4,1 | Codificador | 1500 pasos de tiempo | model
node | prompt | 3,2 | Tokens de tarea | idioma, tarea, marcas de tiempo | store
node | dec | 4,2 | Decodificador | self-attn causal + cross-attn | model
node | text | 2,2 | Tokens BPE | vocabulario de 51.865 tokens | client
edge | audio | mel |
edge | mel | stem |
edge | stem | enc | 1500
edge | enc | dec | cross-attn
edge | prompt | dec | prefix
edge | dec | text |
```

## Transcribe con Whisper
type: annotated-code
lang: python
from: phases/06-speech-and-audio/05-whisper-architecture-finetuning/docs/en.md

```python
import whisper
model = whisper.load_model("large-v3-turbo")
result = model.transcribe("clip.wav",
    language="en",                     # evita cambios en el idioma detectado
    task="transcribe",                 # o <|translate|> para traducir al inglés
    temperature=0.0,                   # sin muestreo de respaldo
    condition_on_previous_text=False)  # evita repeticiones sin fin
print(result["text"])
for seg in result["segments"]:         # inicio, fin y texto de cada segmento
    print(seg["start"], seg["end"], seg["text"])
```

## Motores rápidos y detección de voz
type: annotated-code
lang: python
from: phases/07-transformers-deep-dive/10-audio-transformers-whisper/docs/en.md, phases/06-speech-and-audio/05-whisper-architecture-finetuning/docs/en.md, phases/06-speech-and-audio/14-voice-activity-detection-turn-taking/docs/en.md
span: 2

```python
from faster_whisper import WhisperModel
model = WhisperModel("large-v3-turbo", compute_type="int8_float16")  # 4 veces más rápido
segments, info = model.transcribe("meeting.wav", vad_filter=True)    # filtro de actividad vocal
from silero_vad import load_silero_vad, get_speech_timestamps
vad = load_silero_vad()
segments = get_speech_timestamps(audio, vad, sampling_rate=16000, threshold=0.5,
    min_speech_duration_ms=250, min_silence_duration_ms=500, speech_pad_ms=300)
```

## Formulaciones de ASR
type: concepts
from: phases/06-speech-and-audio/04-speech-recognition-asr/docs/en.md, phases/06-speech-and-audio/05-whisper-architecture-finetuning/docs/en.md, phases/07-transformers-deep-dive/10-audio-transformers-whisper/docs/en.md

- **CTC**: predice tokens o un símbolo vacío por trama. Es rápido y no incluye un modelo de lenguaje.
- **CTC voraz**: agrupa repeticiones y elimina los símbolos vacíos. `a a _ _ a b b _ c` da `a a b c`.
- **RNN-T**: combina predictor y red de unión. Admite audio continuo e incorpora un modelo de lenguaje.
- **Codificador y decodificador con atención**: alta calidad sin conexión. Exige adaptaciones para audio en directo.
- **WER**: $(S + D + I) / N$. Sobre 20% es inutilizable. Bajo 5% es paridad humana.
- **Turbo**: reduce el decodificador de 32 a 4 capas. Es 8× más rápido y la WER aumenta menos del 1%.
- **Prompt**: `<|startoftranscript|>` `<|en|>` `<|transcribe|>` o `<|translate|>`, y luego `<|notimestamps|>`.

## Valores por defecto
type: defaults
from: phases/06-speech-and-audio/05-whisper-architecture-finetuning/docs/en.md, phases/06-speech-and-audio/14-voice-activity-detection-turn-taking/docs/en.md, projects/voice-note-transcriber-pipeline/solution/pipeline.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `temperature` | 0.0 | Omite las alternativas de respaldo |
| `condition_on_previous_text` | False | Detiene la cascada de alucinación |
| `no_speech_threshold` | 0.6 | Detección de silencio |
| `threshold` de Silero | 0.5 | 0.3 es sensible |
| `min_speech_duration_ms` | 250 | Rechaza tos y ruido de silla |
| Espera tras el silencio | 500-800 ms | Si es breve, interrumpe. Si es larga, retrasa la respuesta |
| Búfer de audio previo | 300-500 ms | Conserva la primera palabra |

## Ejecuta el proyecto
type: annotated-code
lang: bash
from: projects/voice-note-transcriber-pipeline/README.md
span: 2

```bash
python3 scripts/project_test.py voice-note-transcriber-pipeline --init my-voice-pipeline
python3 scripts/project_test.py voice-note-transcriber-pipeline --all --solution --strict
cd projects/voice-note-transcriber-pipeline/solution
python3 pipeline.py --input fixtures/repair-note.wav --transcript-file fixtures/reference.json --out voice-output
ffmpeg -i YOUR_NOTE.m4a -ac 1 -ar 16000 -c:a pcm_s16le YOUR_NOTE.wav  # PCM mono de 16 bits
python3 pipeline.py --input YOUR_NOTE.wav --endpoint <url> --model YOUR_MODEL --out voice-output
```

## Pipeline del proyecto
type: flow
from: projects/voice-note-transcriber-pipeline/solution/pcm.py, projects/voice-note-transcriber-pipeline/solution/activity.py, projects/voice-note-transcriber-pipeline/solution/transcribe.py, projects/voice-note-transcriber-pipeline/solution/provider.py, projects/voice-note-transcriber-pipeline/solution/captions.py, projects/voice-note-transcriber-pipeline/solution/pipeline.py

1. **decode_wav**: audio mono de 16 bits sin comprimir. Divide las muestras entre 32768.
2. **activity**: solo con `--segment`. RMS por trama de `frame_ms=20`, `threshold=0.02`. Une pausas de `gap_ms=40` y descarta tramos menores que `min_ms=40`.
3. **transcribe**: `encode_wav` cada tramo. Reintenta un `TimeoutError` hasta `retries=1`. Cada fila guarda `audio_sha256` y `attempts`.
4. **http_recognizer**: campos multipart `model` y `file`. Respuesta de hasta 1 MB y plazo de 30 s.
5. **captions**: cabecera `WEBVTT`. Tiempos de subtítulos `stamp()` en hh:mm:ss.mmm. Rechaza solapamientos.
6. **export_transcript**: escribe transcript.json, captions.vtt, audio.wav e index.html.

## Opciones del proyecto
type: command-table
from: projects/voice-note-transcriber-pipeline/solution/pipeline.py, projects/voice-note-transcriber-pipeline/README.md

| Comando | Qué hace |
|---|---|
| `--input <wav>` | WAV mono PCM de 16 bits, hasta 20 MB |
| `--out <dir>` | Carpeta de salida, por defecto `voice-output` |
| `--transcript-file <json>` | Texto de referencia local vinculado al SHA256 del audio |
| `--endpoint <url>` | Envía el WAV a audio/transcriptions |
| `--segment` | Segmenta por actividad RMS antes del reconocimiento |
| `--review-file <json>` | Regenera la vista del archivo transcript.json editado |

## Solución de problemas
type: troubleshooting
from: phases/06-speech-and-audio/04-speech-recognition-asr/docs/en.md, phases/06-speech-and-audio/05-whisper-architecture-finetuning/docs/en.md, phases/06-speech-and-audio/14-voice-activity-detection-turn-taking/docs/en.md, projects/voice-note-transcriber-pipeline/solution/pcm.py, projects/voice-note-transcriber-pipeline/solution/provider.py, projects/voice-note-transcriber-pipeline/README.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| "Thanks for watching!" durante un silencio | Sin VAD | Aplica VAD antes de usar Whisper |
| Un audio ruidoso se transcribe en japonés | Idioma mal detectado | Fuerza `language="en"` |
| Un error se repite en ventanas posteriores | Cascada del texto previo | `condition_on_previous_text=False` |
| Texto en el relleno de un audio de 2 s | Relleno hasta 30 s | `pad=False` o filtro VAD |
| Salida casi aleatoria | Estadísticas mel incorrectas de librosa | `whisper.audio.log_mel_spectrogram` |
| El agente interrumpe | Espera muy corta | Espera 500-800 ms y detecta el fin por significado |
| "16-bit mono PCM required" | Entrada estéreo o comprimida | Convierte con `ffmpeg -ac 1 -ar 16000` |
| "Remote endpoints require HTTPS" | HTTP remoto | Usa HTTPS. Reserva HTTP para la interfaz local |

## Preguntas
type: qa
from: phases/06-speech-and-audio/04-speech-recognition-asr/docs/en.md, phases/06-speech-and-audio/05-whisper-architecture-finetuning/docs/en.md, phases/06-speech-and-audio/14-voice-activity-detection-turn-taking/docs/en.md

- **¿Cuándo congelar el codificador?** Con menos de 10 horas de datos. Ajusta solo el decodificador.
- **¿Cuántos datos requiere el ajuste fino?** De 10 a 100 horas de audio transcrito del ámbito de interés.
- **¿Por qué usar búsqueda en haz con CTC?** Permite combinar las predicciones con un modelo de lenguaje externo.
- **¿Cómo vaciar el búfer?** Al terminar el habla, fuerza el procesamiento del audio pendiente. Un búfer de 500 ms tarda ~125 ms.
- **¿VAD por energía en producción?** No. Dispara con cualquier ruido sobre -40 dBFS.