---
id: tts-voice-cloning
title: Text-to-Speech, Voice Cloning and Codecs
code: TV
subtitle: Text to phonemes to mel to waveform, clone with consent and a watermark, and tokenize audio with RVQ codecs.
hue: 320
sources: phases/06-speech-and-audio/07-text-to-speech, phases/06-speech-and-audio/08-voice-cloning-conversion, phases/06-speech-and-audio/13-neural-audio-codecs
source_hash: 0c206b955d3a0633
---

## Pipeline de TTS y clonación
type: architecture
from: phases/06-speech-and-audio/07-text-to-speech/docs/en.md, phases/06-speech-and-audio/08-voice-cloning-conversion/docs/en.md

```arch
node | text | 1,1 | Text | normalize first | client
node | g2p | 2,1 | Phonemizer | espeak, G2P fallback | process
node | ac | 3,1 | Acoustic model | text to mel, 80 channels | model
node | voc | 4,1 | Vocoder | HiFi-GAN, mel to waveform | model
node | ref | 2,2 | Reference clip | 5 s plus its transcript | store
node | spk | 3,2 | Speaker encoder | speaker embedding | model
node | wm | 4,2 | Watermark | ~32 bits of payload | process
edge | text | g2p |
edge | g2p | ac | phonemes
edge | ac | voc | mel
edge | ref | spk |
edge | spk | ac | embedding
edge | voc | wm | waveform
```

## Tareas en código
type: task-table
from: phases/06-speech-and-audio/07-text-to-speech/docs/en.md, phases/06-speech-and-audio/08-voice-cloning-conversion/docs/en.md, phases/06-speech-and-audio/13-neural-audio-codecs/docs/en.md, phases/06-speech-and-audio/13-neural-audio-codecs/code/main.py
span: 2

| Tarea | Código |
|---|---|
| Fonemizar | `phonemize("Hello world", language="en-us", backend="espeak")` |
| Kokoro en CPU | `KPipeline(lang_code="a")`, luego `tts(text, voice="af_bella")` |
| Clonación zero-shot | `F5TTS().infer(ref_file=<wav>, ref_text=<text>, gen_text=<text>)` |
| Voice conversion | `vc.convert(source=<wav>, target_pool=[<wav>, <wav>])` |
| Incrustar un watermark | `sc.embed(wav, sr=24000, message=payload)` |
| EnCodec a 6 kbps | `model.set_target_bandwidth(6.0)` |
| Split semántico de Mimi | `semantic = codes[:, 0]`, `acoustic = codes[:, 1:]` |
| RVQ de juguete | `rvq_encode(values, codebook_size=8, n_codebooks=4)` |

## Clonar y watermarked
type: annotated-code
lang: python
from: phases/06-speech-and-audio/08-voice-cloning-conversion/docs/en.md, phases/06-speech-and-audio/07-text-to-speech/docs/en.md

```python
from f5_tts.api import F5TTS
tts = F5TTS()
wav = tts.infer(ref_file="my_voice_5s.wav",                    # 5 s reference
    ref_text="The quick brown fox jumps over the lazy dog.",    # must match exactly
    gen_text="Please remind me to water the plants.")
sc = SilentCipher(model="2024-06-01")
payload = b"consent_id:abc123;ts:1745353200"
watermarked = sc.embed(wav, sr=24000, message=payload)  # ~32 bits
detected = sc.detect(watermarked, sr=24000)             # payload bytes
```

## Codificar con un codec
type: annotated-code
lang: python
from: phases/06-speech-and-audio/13-neural-audio-codecs/docs/en.md

```python
model = EncodecModel.encodec_model_24khz()
model.set_target_bandwidth(6.0)            # kbps, 8 codebooks
with torch.no_grad():
    encoded = model.encode(wav)
codes, scale = encoded[0]                  # (1, n_codebooks, n_frames)
wav_recon = model.decode([(codes, scale)])
mimi = loaders.get_mimi()                  # from moshi.models
codes = mimi.encode(wav)                   # (1, 8, frames@12.5Hz)
semantic = codes[:, 0]                     # content, WavLM-aligned
acoustic = codes[:, 1:]                    # timbre, prosody, noise
```

## Gate de consentimiento
type: flow
from: phases/06-speech-and-audio/08-voice-cloning-conversion/docs/en.md

1. **Gate**: `verify_signature(consent_record)` debe pasar. Si no, "Signed consent required".
2. **Speaker**: `consent_record["speaker_id"]` debe igualar a `hash_speaker(ref_audio)`.
3. **Clone**: `tts.infer(ref_file=ref_audio, gen_text=text)`.
4. **Mark**: `watermark(wav, payload=consent_record["id"])`.
5. **Log**: guarda el registro de consentimiento en un log a prueba de manipulación.

## Fórmulas y números
type: concepts
from: phases/06-speech-and-audio/13-neural-audio-codecs/docs/en.md, phases/06-speech-and-audio/13-neural-audio-codecs/code/main.py, phases/06-speech-and-audio/07-text-to-speech/docs/en.md, phases/06-speech-and-audio/07-text-to-speech/code/main.py

- **RVQ**: el codebook 1 cuantiza la salida del encoder. Cada siguiente cuantiza el residual.
- **Decode**: el decoder suma los códigos elegidos por frame.
- **Vocabulario**: 8 codebooks de 1024 códigos dan $1024^8 = 10^{24}$.
- **Tokens del LM**: $10 \times 12.5 \times 8 = 1000$ tokens para 10 s de Mimi.
- **Bits de RVQ de juguete**: 8 códigos son 3 bits. Bits por frame es 3 por codebook.
- **Hop mel**: 12.5 ms a 24 kHz son 300 muestras.
- **HiFi-GAN**: los rates de upsample 8, 8, 2, 2 dan 256x, de rate mel a rate de audio.

## Números de codec
type: defaults
from: phases/06-speech-and-audio/13-neural-audio-codecs/docs/en.md, phases/06-speech-and-audio/07-text-to-speech/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| Frame rate de EnCodec-24k | 75 Hz | Default 4 codebooks @ 1.5 kbps |
| Frame rate de DAC-44.1k | 86 Hz | Fidelidad máxima, banda completa |
| Rate coarse de SNAC-24k | ~12 Hz | El detalle a 50 Hz |
| Frame rate de Mimi | 12.5 Hz | 8 codebooks @ 4.4 kbps |
| Códigos por codebook | 1024 | Cada código es 0-1023 |
| Conteo de codebooks | 8-12 | Más añade fidelidad y longitud de secuencia |
| Salida de Kokoro | 24 kHz | Re-muestrea para consumidores de 16 kHz |

## Modelos
type: concepts
from: phases/06-speech-and-audio/07-text-to-speech/docs/en.md, phases/06-speech-and-audio/08-voice-cloning-conversion/docs/en.md, phases/06-speech-and-audio/13-neural-audio-codecs/docs/en.md

- **Tacotron 2**: seq2seq autorregresivo. Lento, inestable en texto largo.
- **FastSpeech 2**: predictor de duración, 1 pasada, 10× más rápido que Tacotron.
- **VITS**: encoder, flow duration y HiFi-GAN, entrenado end-to-end. 25M.
- **F5-TTS**: transformer de difusión con flow matching. Clona desde 5 s. 335M.
- **Kokoro**: 82M, corre en CPU, solo inglés.
- **KNN-VC**: cambia cada frame fuente WavLM por su frame más cercano del pool target.
- **Mimi**: el codebook 0 se destila de WavLM. Los codebooks 1-7 son acústicos.

## Abreviaturas
type: glossary
from: phases/06-speech-and-audio/07-text-to-speech/docs/en.md, phases/06-speech-and-audio/08-voice-cloning-conversion/docs/en.md, phases/06-speech-and-audio/13-neural-audio-codecs/docs/en.md

- **TTS**: Text-to-Speech. Frontend de texto, modelo acústico, vocoder.
- **VC**: Voice conversion. La voz de A reescrita con la voz de B.
- **PPG**: Phonetic posteriorgram. Posteriors de ASR por frame como contenido.
- **RVQ**: Residual Vector Quantization. Una cascada de codebooks pequeños.
- **SECS**: coseno del speaker embedding. Sobre 0.70 es indistinguible para la mayoría de oyentes.
- **UTMOS**: predictor MOS sin referencia. El ground truth puntúa 4.08.
- **CMOS**: Comparative MOS. Una preferencia A contra B.
- **PESQ / ViSQOL**: métricas objetivas que correlacionan con MOS.

## Solución de problemas
type: troubleshooting
from: phases/06-speech-and-audio/07-text-to-speech/docs/en.md, phases/06-speech-and-audio/08-voice-cloning-conversion/docs/en.md, phases/06-speech-and-audio/13-neural-audio-codecs/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| "Dr." se lee como "Drive" | Sin normalizador de texto | Normaliza antes del fonemizador |
| Nombre propio mal pronunciado | Token OOV | Envía un modelo G2P de fallback |
| La salida rebasa ±1.0 | Desajuste de escala mel | `np.clip(wav, -1, 1)` |
| Aliasing aguas abajo | Kokoro 24 kHz en un pipeline de 16 kHz | Re-muestrea |
| Se rompe la alineación del clon | El texto de referencia difiere del audio | Cásalo exactamente, con puntuación incluida |
| Eco en el clon | Referencia reverberante | Graba seco, micrófono pegado |
| El clon francés conserva el acento | Fuga de idioma | XTTS o VALL-E X |
| El LM falla en silencio | Mimi 12.5 Hz, luego EnCodec 50 Hz | Mantén un solo frame rate |

## Cuándo usar X
type: tips
from: phases/06-speech-and-audio/07-text-to-speech/docs/en.md, phases/06-speech-and-audio/08-voice-cloning-conversion/docs/en.md, phases/06-speech-and-audio/13-neural-audio-codecs/docs/en.md

- Inglés en tiempo real en CPU: Kokoro.
- Clonar desde una referencia de 5 s: F5-TTS u OpenVoice v2.
- Reescribir voz hacia una voz objetivo: KNN-VC o Diff-HierVC.
- Modelo generativo sobre audio: empieza con Mimi o SNAC.
- Pipeline de compresión: usa Opus. Gana por bit.
- Reconstrucción de máxima fidelidad: DAC-44.1k.
- Cada clon: un watermark y un registro de consentimiento.

## Preguntas
type: qa
from: phases/06-speech-and-audio/13-neural-audio-codecs/docs/en.md, phases/06-speech-and-audio/08-voice-cloning-conversion/docs/en.md

- **¿Por qué separar tokens semánticos y acústicos?** Los tokens de pura reconstrucción dan voz borrosa desde texto.
- **¿Por qué RVQ y no un solo codebook?** Un codebook grande necesita millones de códigos.
- **¿Qué codebook de Mimi importa?** El 0. Perderlo destruye la inteligibilidad.
- **¿Clonación o conversión?** La clonación toma texto. La conversión toma voz fuente.
- **¿Fine-tune few-shot?** 5-30 minutos de la voz objetivo, LoRA por una hora.