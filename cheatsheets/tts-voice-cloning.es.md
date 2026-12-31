---
id: tts-voice-cloning
title: Text-to-Speech, Voice Cloning and Codecs
code: TV
subtitle: De texto a fonemas, espectrograma mel y onda. Clona voces con consentimiento y marca de agua. Códecs RVQ.
hue: 320
sources: phases/06-speech-and-audio/07-text-to-speech, phases/06-speech-and-audio/08-voice-cloning-conversion, phases/06-speech-and-audio/13-neural-audio-codecs
source_hash: 0c206b955d3a0633
---

## Pipeline de TTS y clonación
type: architecture
from: phases/06-speech-and-audio/07-text-to-speech/docs/en.md, phases/06-speech-and-audio/08-voice-cloning-conversion/docs/en.md

```arch
node | text | 1,1 | Texto | normalización inicial | client
node | g2p | 2,1 | Conversión a fonemas | espeak o G2P de respaldo | process
node | ac | 3,1 | Modelo acústico | texto a mel, 80 canales | model
node | voc | 4,1 | Vocoder | HiFi-GAN, de mel a onda | model
node | ref | 2,2 | Audio de referencia | 5 s y transcripción | store
node | spk | 3,2 | Codificador de voz | embedding del hablante | model
node | wm | 4,2 | Marca de agua | ~32 bits de datos | process
edge | text | g2p |
edge | g2p | ac | fonemas
edge | ac | voc | mel
edge | ref | spk |
edge | spk | ac | embedding
edge | voc | wm | onda
```

## Tareas en código
type: task-table
from: phases/06-speech-and-audio/07-text-to-speech/docs/en.md, phases/06-speech-and-audio/08-voice-cloning-conversion/docs/en.md, phases/06-speech-and-audio/13-neural-audio-codecs/docs/en.md, phases/06-speech-and-audio/13-neural-audio-codecs/code/main.py
span: 2

| Tarea | Código |
|---|---|
| Fonemizar | `phonemize("Hello world", language="en-us", backend="espeak")` |
| Kokoro en CPU | `KPipeline(lang_code="a")`, luego `tts(text, voice="af_bella")` |
| Clonación sin ejemplos | `F5TTS().infer(ref_file=<wav>, ref_text=<text>, gen_text=<text>)` |
| Voice conversion | `vc.convert(source=<wav>, target_pool=[<wav>, <wav>])` |
| Incrustar una marca de agua | `sc.embed(wav, sr=24000, message=payload)` |
| EnCodec a 6 kbps | `model.set_target_bandwidth(6.0)` |
| Split semántico de Mimi | `semantic = codes[:, 0]`, `acoustic = codes[:, 1:]` |
| RVQ de juguete | `rvq_encode(values, codebook_size=8, n_codebooks=4)` |

## Clonación y marcas de agua
type: annotated-code
lang: python
from: phases/06-speech-and-audio/08-voice-cloning-conversion/docs/en.md, phases/06-speech-and-audio/07-text-to-speech/docs/en.md

```python
from f5_tts.api import F5TTS
tts = F5TTS()
wav = tts.infer(ref_file="my_voice_5s.wav",                    # referencia de 5 s
    ref_text="The quick brown fox jumps over the lazy dog.",    # debe coincidir exactamente
    gen_text="Please remind me to water the plants.")
sc = SilentCipher(model="2024-06-01")
payload = b"consent_id:abc123;ts:1745353200"
watermarked = sc.embed(wav, sr=24000, message=payload)  # ~32 bits
detected = sc.detect(watermarked, sr=24000)             # bytes de datos
```

## Codificar con un codec
type: annotated-code
lang: python
from: phases/06-speech-and-audio/13-neural-audio-codecs/docs/en.md

```python
model = EncodecModel.encodec_model_24khz()
model.set_target_bandwidth(6.0)            # kbps, 8 libros de códigos
with torch.no_grad():
    encoded = model.encode(wav)
codes, scale = encoded[0]                  # (1, n_codebooks, n_frames)
wav_recon = model.decode([(codes, scale)])
mimi = loaders.get_mimi()                  # de moshi.models
codes = mimi.encode(wav)                   # (1, 8, frames@12.5Hz)
semantic = codes[:, 0]                     # contenido alineado con WavLM
acoustic = codes[:, 1:]                    # timbre, prosodia y ruido
```

## Verificación del consentimiento
type: flow
from: phases/06-speech-and-audio/08-voice-cloning-conversion/docs/en.md

1. **Puerta**: `verify_signature(consent_record)` debe pasar. Si no, "Signed consent required".
2. **Hablante**: `consent_record["speaker_id"]` debe igualar a `hash_speaker(ref_audio)`.
3. **Clone**: `tts.infer(ref_file=ref_audio, gen_text=text)`.
4. **Mark**: `watermark(wav, payload=consent_record["id"])`.
5. **Registro**: guarda el registro de consentimiento en un registro a prueba de manipulación.

## Fórmulas y números
type: concepts
from: phases/06-speech-and-audio/13-neural-audio-codecs/docs/en.md, phases/06-speech-and-audio/13-neural-audio-codecs/code/main.py, phases/06-speech-and-audio/07-text-to-speech/docs/en.md, phases/06-speech-and-audio/07-text-to-speech/code/main.py

- **RVQ**: el libro de códigos 1 cuantiza la salida del codificador. Cada siguiente cuantiza el residual.
- **Decodificación**: el decodificador suma los códigos elegidos por trama.
- **Vocabulario**: 8 libros de códigos de 1024 códigos dan $1024^8 = 10^{24}$.
- **Tokens del LM**: $10 \times 12.5 \times 8 = 1000$ tokens para 10 s de Mimi.
- **Bits de RVQ de juguete**: 8 códigos son 3 bits. Los bits por trama son 3 por libro de códigos.
- **Salto mel**: 12.5 ms a 24 kHz son 300 muestras.
- **HiFi-GAN**: los factores de sobremuestreo 8, 8, 2, 2 dan 256x, de velocidad mel a velocidad de audio.

## Cifras del códec
type: defaults
from: phases/06-speech-and-audio/13-neural-audio-codecs/docs/en.md, phases/06-speech-and-audio/07-text-to-speech/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| Velocidad de trama de EnCodec-24k | 75 Hz | Valor por defecto: 4 libros de códigos @ 1.5 kbps |
| Velocidad de trama de DAC-44.1k | 86 Hz | Fidelidad máxima, banda completa |
| Velocidad gruesa de SNAC-24k | ~12 Hz | El detalle a 50 Hz |
| Velocidad de trama de Mimi | 12.5 Hz | 8 libros de códigos @ 4.4 kbps |
| Códigos por libro de códigos | 1024 | Cada código es 0-1023 |
| Cantidad de libros de códigos | 8-12 | Más añade fidelidad y longitud de secuencia |
| Salida de Kokoro | 24 kHz | Vuelve a muestrear para consumidores de 16 kHz |

## Modelos
type: concepts
from: phases/06-speech-and-audio/07-text-to-speech/docs/en.md, phases/06-speech-and-audio/08-voice-cloning-conversion/docs/en.md, phases/06-speech-and-audio/13-neural-audio-codecs/docs/en.md

- **Tacotron 2**: seq2seq autorregresivo. Lento, inestable en texto largo.
- **FastSpeech 2**: predictor de duración, 1 pasada, 10× más rápido que Tacotron.
- **VITS**: codificador, flujo de duración y HiFi-GAN, entrenado de extremo a extremo. 25M.
- **F5-TTS**: transformer de difusión con flow matching. Clona desde 5 s. 335M.
- **Kokoro**: 82M, corre en CPU, solo inglés.
- **KNN-VC**: cambia cada trama fuente de WavLM por su trama más cercana del grupo objetivo.
- **Mimi**: el libro de códigos 0 se destila de WavLM. Los libros de códigos 1-7 son acústicos.

## Abreviaturas
type: glossary
from: phases/06-speech-and-audio/07-text-to-speech/docs/en.md, phases/06-speech-and-audio/08-voice-cloning-conversion/docs/en.md, phases/06-speech-and-audio/13-neural-audio-codecs/docs/en.md

- **TTS**: Text-to-Speech. Frontend de texto, modelo acústico, vocoder.
- **VC**: Voice conversion. La voz de A reescrita con la voz de B.
- **PPG**: Phonetic posteriorgram. Posteriores de ASR por trama como contenido.
- **RVQ**: Residual Vector Quantization. Una cascada de libros de códigos pequeños.
- **SECS**: coseno del embedding de hablante. Sobre 0.70 es indistinguible para la mayoría de oyentes.
- **UTMOS**: predictor MOS sin referencia. La referencia puntúa 4.08.
- **CMOS**: Comparative MOS. Una preferencia A contra B.
- **PESQ / ViSQOL**: métricas objetivas que correlacionan con MOS.

## Solución de problemas
type: troubleshooting
from: phases/06-speech-and-audio/07-text-to-speech/docs/en.md, phases/06-speech-and-audio/08-voice-cloning-conversion/docs/en.md, phases/06-speech-and-audio/13-neural-audio-codecs/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| "Dr." se lee como "Drive" | Sin normalizador de texto | Normaliza antes del fonemizador |
| Nombre propio mal pronunciado | Token fuera de vocabulario | Envía un modelo G2P de respaldo |
| La salida rebasa ±1.0 | Desajuste de escala mel | `np.clip(wav, -1, 1)` |
| Aliasing aguas abajo | Kokoro 24 kHz en un pipeline de 16 kHz | Vuelve a muestrear |
| Se rompe la alineación del clon | El texto de referencia difiere del audio | Igualalo exactamente, con puntuación incluida |
| Eco en el clon | Referencia reverberante | Graba seco, micrófono pegado |
| El clon francés conserva el acento | Fuga de idioma | XTTS o VALL-E X |
| El LM falla en silencio | Mimi 12.5 Hz, luego EnCodec 50 Hz | Mantén una sola velocidad de trama |

## Qué opción elegir
type: tips
from: phases/06-speech-and-audio/07-text-to-speech/docs/en.md, phases/06-speech-and-audio/08-voice-cloning-conversion/docs/en.md, phases/06-speech-and-audio/13-neural-audio-codecs/docs/en.md

- Inglés en tiempo real en CPU: Kokoro.
- Clonar desde una referencia de 5 s: F5-TTS u OpenVoice v2.
- Reescribir voz hacia una voz objetivo: KNN-VC o Diff-HierVC.
- Modelo generativo sobre audio: empieza con Mimi o SNAC.
- Pipeline de compresión: usa Opus. Gana por bit.
- Reconstrucción de máxima fidelidad: DAC-44.1k.
- Cada clon: una marca de agua y un registro de consentimiento.

## Preguntas
type: qa
from: phases/06-speech-and-audio/13-neural-audio-codecs/docs/en.md, phases/06-speech-and-audio/08-voice-cloning-conversion/docs/en.md

- **¿Por qué separar tokens semánticos y acústicos?** Los tokens de pura reconstrucción dan voz borrosa desde texto.
- **¿Por qué RVQ y no un solo libro de códigos?** Un libro de códigos grande necesita millones de códigos.
- **¿Qué libro de códigos de Mimi importa?** El 0. Perderlo destruye la inteligibilidad.
- **¿Clonación o conversión?** La clonación toma texto. La conversión toma voz fuente.
- **¿Ajuste fino con pocos ejemplos?** 5-30 minutos de la voz objetivo, LoRA por una hora.