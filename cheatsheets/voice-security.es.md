---
id: voice-security
title: Speaker Verification, Spoofing and Watermarks
code: SV
subtitle: Enroll, score and threshold speakers, detect spoofed audio, and mark every generation with a watermark and C2PA.
hue: 0
sources: phases/06-speech-and-audio/06-speaker-recognition-verification, phases/06-speech-and-audio/16-anti-spoofing-audio-watermarking, phases/18-ethics-safety-alignment/23-watermarking-synthid-stable-signature-c2pa
source_hash: 724639f70381c5ae
---

## Verificar y marcar
type: architecture
from: phases/06-speech-and-audio/06-speaker-recognition-verification/docs/en.md, phases/06-speech-and-audio/16-anti-spoofing-audio-watermarking/docs/en.md

```arch
node | test | 1,1 | Test utterance | 3 s or more | client
node | cm | 2,1 | Countermeasure | AASIST or RawNet2 | model
node | emb | 3,1 | Speaker encoder | ECAPA-TDNN, 192-d | model
node | score | 4,1 | Cosine score | threshold from a dev set | process
node | gen | 1,2 | TTS output | every generation | model
node | wm | 2,2 | AudioSeal | 16-bit payload | process
node | c2pa | 3,2 | C2PA manifest | signed metadata | store
node | enr | 4,2 | Enrollment | 3 to 5 clean clips, mean | store
edge | test | cm | real or fake
edge | cm | emb | real
edge | emb | score |
edge | enr | score | anchor
edge | gen | wm |
edge | wm | c2pa | sign
```

## Tareas en código
type: task-table
from: phases/06-speech-and-audio/06-speaker-recognition-verification/docs/en.md, phases/06-speech-and-audio/16-anti-spoofing-audio-watermarking/docs/en.md, phases/18-ethics-safety-alignment/23-watermarking-synthid-stable-signature-c2pa/code/main.py
span: 2

| Tarea | Código |
|---|---|
| Verificar un hablante | `verify(enroll, test, threshold=0.75)` |
| EER y su threshold | `eer(same_scores, diff_scores)` |
| Diarizar una reunión | `Pipeline.from_pretrained("pyannote/speaker-diarization-3.1")` |
| Cargar el generador de watermark | `AudioSeal.load_generator("audioseal_wm_16bits")` |
| Detectar un watermark | `detector.detect_watermark(watermarked, sample_rate=16000)` |
| Feature de spoof de juguete | `spectral_rolloff(spec, percentile=0.85)` |
| Watermark de texto de juguete | `watermarked_sample(n, seed_prefix, bias=0.9)` |
| Z-score del green-token | `detect(tokens)` |

## Verificar con ECAPA
type: annotated-code
lang: python
from: phases/06-speech-and-audio/06-speaker-recognition-verification/docs/en.md

```python
from speechbrain.pretrained import EncoderClassifier
clf = EncoderClassifier.from_hparams(source="speechbrain/spkrec-ecapa-voxceleb")
enroll = torch.stack([clf.encode_batch(load(x))           # 3-5 clean samples
                      for x in enrollment_clips]).mean(0)  # average them
score = clf.similarity(enroll, clf.encode_batch(load("test.wav"))).item()
verdict = score > 0.25                                     # tune on your data
```

## Incrustar y detectar AudioSeal
type: annotated-code
lang: python
from: phases/06-speech-and-audio/16-anti-spoofing-audio-watermarking/docs/en.md

```python
generator = AudioSeal.load_generator("audioseal_wm_16bits")
detector = AudioSeal.load_detector("audioseal_detector_16bits")
audio = load_wav("generated.wav", sr=16000)[None, None, :]
payload = torch.tensor([[1, 0, 1, 1, 0, 1, 0, 0, 1, 1, 0, 1, 0, 1, 1, 0]])
watermark = generator.get_watermark(audio, sample_rate=16000, message=payload)
watermarked = audio + watermark
result, decoded_payload = detector.detect_watermark(watermarked, sample_rate=16000)
```

## Enviar una generación
type: flow
from: phases/06-speech-and-audio/16-anti-spoofing-audio-watermarking/docs/en.md

1. **Consent**: con referencia de clon, llama primero `verify_consent(user_id, clone_reference)`.
2. **Sintetizar**: `tts_model.synthesize(text, voice)`.
3. **Watermark**: `audioseal_embed(audio, payload=build_payload(user_id, model_id))`.
4. **Sign**: `c2pa_sign(audio_with_wm, user_id, timestamp=now())` da el manifest.
5. **Log**: conserva un audit log conforme a la política de retención.
6. **Check**: corre el detector en tu CI.

## Fórmulas
type: concepts
from: phases/06-speech-and-audio/06-speaker-recognition-verification/docs/en.md, phases/18-ethics-safety-alignment/23-watermarking-synthid-stable-signature-c2pa/docs/en.md, phases/18-ethics-safety-alignment/23-watermarking-synthid-stable-signature-c2pa/code/main.py, phases/06-speech-and-audio/16-anti-spoofing-audio-watermarking/docs/en.md

- **EER**: el threshold donde la False Accept Rate iguala a la False Reject Rate.
- **AAM-softmax**: $\cos(\theta + m)$ para la clase correcta. Típico $m = 0.2$, $s = 30$.
- **Verificación**: 1:1. Identificación: 1:N. Open-set: hablantes sin enrolar en el set de test.
- **Green list**: hashea los K tokens previos, suma $\delta$ a los logits verdes.
- **Z-score**: (conteo verde - esperado) / $\sqrt{n p (1 - p)}$, con $p = 0.5$.
- **Bit Recovery Accuracy**: fracción de bits del payload recuperados tras un ataque.

## Familias de watermarks
type: concepts
from: phases/06-speech-and-audio/16-anti-spoofing-audio-watermarking/docs/en.md, phases/18-ethics-safety-alignment/23-watermarking-synthid-stable-signature-c2pa/docs/en.md

- **AudioSeal**: localizado, por frame. Sobrevive a MP3, AAC, EQ, velocidad ±10%, ruido de +10 dB SNR.
- **WavMark**: 32 bits/segundo. Ruido gaussiano o compresión MP3 lo elimina.
- **WaveVerify**: generador FiLM, detector Mixture-of-Experts. Maneja inversión y velocidad.
- **Stable Signature**: decoder de imagen fine-tuneado. El fine-tuning del decoder lo elimina.
- **SynthID-text**: muestreo next-token sesgado. La paráfrasis lo destruye.
- **Pitch shift**: Bit Recovery Accuracy por debajo de 0.6 para todos los watermarks.

## Números
type: defaults
from: phases/06-speech-and-audio/06-speaker-recognition-verification/docs/en.md, phases/06-speech-and-audio/16-anti-spoofing-audio-watermarking/docs/en.md, phases/18-ethics-safety-alignment/23-watermarking-synthid-stable-signature-c2pa/code/main.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| Embedding ECAPA | 192-d | WavLM-large es 256-d |
| Threshold de ECAPA | 0.25 | Típico de SpeechBrain, ajústalo |
| Muestras de enrollment | 3-5 | Muestras limpias, promediadas |
| ECAPA en VoxCeleb1-O | 0.87% | EER, 15 M parámetros |
| ASVspoof 5 SOTA | ~7.23% | EER. En el wild espera 5-10% |
| Payload de AudioSeal | 16-bit | Por frame a 16 kHz |
| Detector de AudioSeal | 485× realtime | 1000× más rápido que WavMark |
| z del watermark de texto | 4 | z >= 4 es evidencia muy fuerte |

## Abreviaturas
type: glossary
from: phases/06-speech-and-audio/06-speaker-recognition-verification/docs/en.md, phases/06-speech-and-audio/16-anti-spoofing-audio-watermarking/docs/en.md, phases/18-ethics-safety-alignment/23-watermarking-synthid-stable-signature-c2pa/docs/en.md

- **ECAPA-TDNN**: conv 1D, squeeze-excitation, attention pooling a 192-d.
- **PLDA**: Probabilistic LDA. Scoring de likelihood-ratio sobre el coseno.
- **AS-norm**: normaliza cada score contra una cohorte de impostores.
- **CM**: countermeasure. Voz real o sintética.
- **SASV**: verificación de hablante más CM en un sistema biométrico único.
- **AASIST**: graph attention sobre features espectrales. SOTA de anti-spoofing.
- **C2PA**: metadata de procedencia firmada criptográficamente y a prueba de manipulación.
- **SynthID**: watermark para texto, imagen, audio y video.

## Solución de problemas
type: troubleshooting
from: phases/06-speech-and-audio/06-speaker-recognition-verification/docs/en.md, phases/06-speech-and-audio/16-anti-spoofing-audio-watermarking/docs/en.md, phases/18-ethics-safety-alignment/23-watermarking-synthid-stable-signature-c2pa/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| El EER sube en llamadas telefónicas | Entrenado con video web de VoxCeleb | Evalúa en el canal target |
| El EER degrada bruscamente | Audio de test de menos de 3 segundos | Consigue audio de test más largo |
| El anchor falla para un hablante | Enrollment ruidoso de uno | Promedia 3 o más muestras limpias |
| La magnitud domina el score | Embeddings sin normalizar | Normaliza L2 primero |
| El detector falla en el mundo real | AASIST hace overfit a ASVspoof LA | Calibra en tu dominio |
| El watermark desaparece tras una edición | Pitch shift agresivo | Mantén un fallback de detección |
| Falta el manifest al re-subir | Metadata strippada y re-encode | Añade también un watermark |
| El watermark de texto desaparece | Paráfrasis | No dependas de él solo |

## Cuándo usar X
type: tips
from: phases/06-speech-and-audio/06-speaker-recognition-verification/docs/en.md, phases/06-speech-and-audio/16-anti-spoofing-audio-watermarking/docs/en.md

- 1:1 de set cerrado en el edge: ECAPA-TDNN más un threshold de coseno.
- Open-set en la nube: WavLM-SV más AS-norm.
- Reuniones y podcasts: `pyannote/speaker-diarization-3.1`.
- Enviar TTS o clonar: AudioSeal en cada salida.
- Desbloqueo de voz: ensemble de AASIST y ECAPA más un challenge de liveness.
- Fraude de call-center: AASIST sobre una muestra del 20% de las llamadas.

## Preguntas
type: qa
from: phases/06-speech-and-audio/16-anti-spoofing-audio-watermarking/docs/en.md, phases/18-ethics-safety-alignment/23-watermarking-synthid-stable-signature-c2pa/docs/en.md, phases/06-speech-and-audio/06-speaker-recognition-verification/docs/en.md

- **¿Watermark o detector?** Ambos. El pitch shift elimina la mayoría de watermarks.
- **¿Una frase de liveness detiene los clones?** Detiene el replay, no la clonación en tiempo real.
- **¿Sin señal de SynthID significa real?** No. Otros modelos no la añaden.
- **¿Por qué C2PA y un watermark?** La metadata es rica pero se puede stripear. Los watermarks persisten pero llevan bits.
- **¿Qué reportas con el EER?** El EER y el threshold en el EER.