---
id: asr-whisper
title: Speech Recognition and Whisper
code: SR
subtitle: Decode CTC, run and tune Whisper, gate with VAD, and ship a WAV to captions pipeline.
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
| Decode CTC greedy | `ctc_greedy(frame_probs)` |
| Decode CTC con beam | `ctc_beam(frame_probs, beam_width=8)` |
| Word error rate | `wer(ref, hyp)` |
| Planear chunks para un clip de 10 min | `chunk_schedule(600.0, chunk_s=30.0, stride_s=5.0)` |
| Máquina de estados de fin de turn | `TurnDetector(silence_hangover_ms=500, min_speech_ms=250)` |
| LoRA sobre attention | `LoraConfig(r=16, lora_alpha=32, target_modules=["q_proj", "v_proj"])` |

## Whisper por dentro
type: architecture
from: phases/07-transformers-deep-dive/10-audio-transformers-whisper/docs/en.md, phases/06-speech-and-audio/05-whisper-architecture-finetuning/docs/en.md

```arch
node | audio | 1,1 | Audio | 16 kHz, pad or clip to 30 s | client
node | mel | 2,1 | Log-mel | 80 mels x 3000 frames | process
node | stem | 3,1 | Conv stem | kernel 3, stride 2 | process
node | enc | 4,1 | Encoder | 1500 timesteps | model
node | prompt | 3,2 | Task tokens | language, task, timestamps | store
node | dec | 4,2 | Decoder | causal self-attn + cross-attn | model
node | text | 2,2 | BPE tokens | 51,865-token vocab | client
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
    language="en",                     # stops LID drift
    task="transcribe",                 # or <|translate|> to English
    temperature=0.0,                   # no sampling fallback
    condition_on_previous_text=False)  # prevents runaway repetition
print(result["text"])
for seg in result["segments"]:         # start, end, text per segment
    print(seg["start"], seg["end"], seg["text"])
```

## Runtimes más rápidos y VAD
type: annotated-code
lang: python
from: phases/07-transformers-deep-dive/10-audio-transformers-whisper/docs/en.md, phases/06-speech-and-audio/05-whisper-architecture-finetuning/docs/en.md, phases/06-speech-and-audio/14-voice-activity-detection-turn-taking/docs/en.md
span: 2

```python
from faster_whisper import WhisperModel
model = WhisperModel("large-v3-turbo", compute_type="int8_float16")  # 4x faster
segments, info = model.transcribe("meeting.wav", vad_filter=True)    # VAD gate
from silero_vad import load_silero_vad, get_speech_timestamps
vad = load_silero_vad()
segments = get_speech_timestamps(audio, vad, sampling_rate=16000, threshold=0.5,
    min_speech_duration_ms=250, min_silence_duration_ms=500, speech_pad_ms=300)
```

## Formulations de ASR
type: concepts
from: phases/06-speech-and-audio/04-speech-recognition-asr/docs/en.md, phases/06-speech-and-audio/05-whisper-architecture-finetuning/docs/en.md, phases/07-transformers-deep-dive/10-audio-transformers-whisper/docs/en.md

- **CTC**: tokens por frame más un blank. Sin LM interna. Rápida.
- **CTC greedy**: colapsa repeticiones, quita blanks. `a a _ _ a b b _ c` da `a a b c`.
- **RNN-T**: predictor más joiner. Streamable, con LM interna.
- **Attention enc-dec**: mejor calidad offline. No puede streamear sin ingeniería.
- **WER**: $(S + D + I) / N$. Sobre 20% es inutilizable. Bajo 5% es paridad humana.
- **Turbo**: decoder de 4 capas (desde 32). 8× más rápido, <1% de golpe de WER.
- **Prompt**: `<|startoftranscript|>` `<|en|>` `<|transcribe|>` o `<|translate|>`, y luego `<|notimestamps|>`.

## Valores por defecto
type: defaults
from: phases/06-speech-and-audio/05-whisper-architecture-finetuning/docs/en.md, phases/06-speech-and-audio/14-voice-activity-detection-turn-taking/docs/en.md, projects/voice-note-transcriber-pipeline/solution/pipeline.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `temperature` | 0.0 | Salta la cadena de fallback |
| `condition_on_previous_text` | False | Detiene la cascada de alucinación |
| `no_speech_threshold` | 0.6 | Detección de silencio |
| `threshold` de Silero | 0.5 | 0.3 es sensible |
| `min_speech_duration_ms` | 250 | Rechaza tos y ruido de silla |
| Hangover de silencio | 500-800 ms | Más corto interrumpe, más largo se siente lento |
| Buffer de pre-roll | 300-500 ms | Conserva la primera palabra |

## Corre el proyecto
type: annotated-code
lang: bash
from: projects/voice-note-transcriber-pipeline/README.md
span: 2

```bash
python3 scripts/project_test.py voice-note-transcriber-pipeline --init my-voice-pipeline
python3 scripts/project_test.py voice-note-transcriber-pipeline --all --solution --strict
cd projects/voice-note-transcriber-pipeline/solution
python3 pipeline.py --input fixtures/repair-note.wav --transcript-file fixtures/reference.json --out voice-output
ffmpeg -i YOUR_NOTE.m4a -ac 1 -ar 16000 -c:a pcm_s16le YOUR_NOTE.wav  # mono 16-bit PCM
python3 pipeline.py --input YOUR_NOTE.wav --endpoint <url> --model YOUR_MODEL --out voice-output
```

## Pipeline del proyecto
type: flow
from: projects/voice-note-transcriber-pipeline/solution/pcm.py, projects/voice-note-transcriber-pipeline/solution/activity.py, projects/voice-note-transcriber-pipeline/solution/transcribe.py, projects/voice-note-transcriber-pipeline/solution/provider.py, projects/voice-note-transcriber-pipeline/solution/captions.py, projects/voice-note-transcriber-pipeline/solution/pipeline.py

1. **decode_wav**: mono, 16-bit, sin compresión. Las muestras se dividen entre 32768.
2. **activity**: solo con `--segment`. RMS por frame de `frame_ms=20`, `threshold=0.02`, fusiona huecos de `gap_ms=40`, descarta tramos bajo `min_ms=40`.
3. **transcribe**: `encode_wav` cada tramo. Reintenta un `TimeoutError` hasta `retries=1`. Cada fila guarda `audio_sha256` y `attempts`.
4. **http_recognizer**: campos multipart `model` y `file`. Límite de respuesta 1 MB. Timeout 30 s.
5. **captions**: header `WEBVTT`. Tiempos de cue `stamp()` como hh:mm:ss.mmm. Los solapes fallan.
6. **export_transcript**: escribe transcript.json, captions.vtt, audio.wav e index.html.

## Flags del proyecto
type: command-table
from: projects/voice-note-transcriber-pipeline/solution/pipeline.py, projects/voice-note-transcriber-pipeline/README.md

| Comando | Qué hace |
|---|---|
| `--input <wav>` | WAV mono 16-bit PCM, máx 20 MB |
| `--out <dir>` | Carpeta de output, default `voice-output` |
| `--transcript-file <json>` | Texto de referencia offline ligado al SHA256 del audio |
| `--endpoint <url>` | Sube el WAV a un endpoint audio/transcriptions |
| `--segment` | Split por actividad RMS antes del reconocimiento |
| `--review-file <json>` | Re-renderiza un transcript.json editado |

## Solución de problemas
type: troubleshooting
from: phases/06-speech-and-audio/04-speech-recognition-asr/docs/en.md, phases/06-speech-and-audio/05-whisper-architecture-finetuning/docs/en.md, phases/06-speech-and-audio/14-voice-activity-detection-turn-taking/docs/en.md, projects/voice-note-transcriber-pipeline/solution/pcm.py, projects/voice-note-transcriber-pipeline/solution/provider.py, projects/voice-note-transcriber-pipeline/README.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| "Thanks for watching!" sobre silencio | Sin VAD | Gate de VAD antes de llamar a Whisper |
| Un clip ruidoso sale en japonés | Drift del LID automático | Fuerza `language="en"` |
| Un error se repite en ventanas posteriores | Cascada del texto previo | `condition_on_previous_text=False` |
| Texto en el padding de un clip de 2 s | Pad a 30 s | `pad=False` o gate de VAD |
| Output casi aleatorio | mels de librosa, stats incorrectas | `whisper.audio.log_mel_spectrogram` |
| El agente corta al usuario | Hangover muy corto | Hangover de 500-800 ms, endpoint semántico |
| "16-bit mono PCM required" | Input estéreo o comprimido | Convierte con `ffmpeg -ac 1 -ar 16000` |
| "Remote endpoints require HTTPS" | HTTP a un host remoto | Usa HTTPS. HTTP solo para loopback |

## Preguntas
type: qa
from: phases/06-speech-and-audio/04-speech-recognition-asr/docs/en.md, phases/06-speech-and-audio/05-whisper-architecture-finetuning/docs/en.md, phases/06-speech-and-audio/14-voice-activity-detection-turn-taking/docs/en.md

- **¿Cuándo congelar el encoder?** Con menos de 10 horas de datos. Ajusta solo el decoder.
- **¿Cuántos datos para fine-tune?** De 10 a 100 horas de audio del dominio objetivo con transcripciones.
- **¿Por qué beam sobre greedy en CTC?** El beam search permite fusión con LM. CTC no tiene LM interna.
- **¿Qué es el flush trick?** Al final del speech, haz flush del STT. Un buffer de 500 ms termina en ~125 ms.
- **¿VAD por energía en producción?** No. Dispara con cualquier ruido sobre -40 dBFS.