---
id: voice-security
title: Speaker Verification, Spoofing and Watermarks
code: SV
subtitle: Verifica hablantes con un umbral de similitud, detecta suplantaciones y añade marcas de agua y datos C2PA al audio.
hue: 0
sources: phases/06-speech-and-audio/06-speaker-recognition-verification, phases/06-speech-and-audio/16-anti-spoofing-audio-watermarking, phases/18-ethics-safety-alignment/23-watermarking-synthid-stable-signature-c2pa
source_hash: 724639f70381c5ae
---

## Verificar y marcar
type: architecture
from: phases/06-speech-and-audio/06-speaker-recognition-verification/docs/en.md, phases/06-speech-and-audio/16-anti-spoofing-audio-watermarking/docs/en.md

```arch
node | test | 1,1 | Muestra de prueba | 3 s o más | client
node | cm | 2,1 | Contramedida | AASIST o RawNet2 | model
node | emb | 3,1 | Codificador de voz | ECAPA-TDNN, 192-d | model
node | score | 4,1 | Similitud coseno | umbral de validación | process
node | gen | 1,2 | Salida TTS | cada generación | model
node | wm | 2,2 | AudioSeal | carga útil de 16 bits | process
node | c2pa | 3,2 | Manifiesto C2PA | metadatos firmados | store
node | enr | 4,2 | Registro | media de 3 a 5 audios limpios | store
edge | test | cm | real o falsa
edge | cm | emb | real
edge | emb | score |
edge | enr | score | referencia
edge | gen | wm |
edge | wm | c2pa | firma
```

## Tareas en código
type: task-table
from: phases/06-speech-and-audio/06-speaker-recognition-verification/docs/en.md, phases/06-speech-and-audio/16-anti-spoofing-audio-watermarking/docs/en.md, phases/18-ethics-safety-alignment/23-watermarking-synthid-stable-signature-c2pa/code/main.py
span: 2

| Tarea | Código |
|---|---|
| Verificar un hablante | `verify(enroll, test, threshold=0.75)` |
| EER y su umbral | `eer(same_scores, diff_scores)` |
| Diarizar una reunión | `Pipeline.from_pretrained("pyannote/speaker-diarization-3.1")` |
| Cargar el generador de marca de agua | `AudioSeal.load_generator("audioseal_wm_16bits")` |
| Detectar una marca de agua | `detector.detect_watermark(watermarked, sample_rate=16000)` |
| Característica de suplantación de juguete | `spectral_rolloff(spec, percentile=0.85)` |
| Marca de agua de texto de juguete | `watermarked_sample(n, seed_prefix, bias=0.9)` |
| Puntuación Z del token verde | `detect(tokens)` |

## Verificar con ECAPA
type: annotated-code
lang: python
from: phases/06-speech-and-audio/06-speaker-recognition-verification/docs/en.md

```python
from speechbrain.pretrained import EncoderClassifier
clf = EncoderClassifier.from_hparams(source="speechbrain/spkrec-ecapa-voxceleb")
enroll = torch.stack([clf.encode_batch(load(x))           # 3-5 muestras limpias
                      for x in enrollment_clips]).mean(0)  # promediarlas
score = clf.similarity(enroll, clf.encode_batch(load("test.wav"))).item()
verdict = score > 0.25                                     # ajústalo con tus datos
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

1. **Consentimiento**: con referencia de clon, llama primero `verify_consent(user_id, clone_reference)`.
2. **Sintetizar**: `tts_model.synthesize(text, voice)`.
3. **Marca de agua**: `audioseal_embed(audio, payload=build_payload(user_id, model_id))`.
4. **Firmar**: `c2pa_sign(audio_with_wm, user_id, timestamp=now())` da el manifiesto.
5. **Registro**: conserva un registro de auditoría conforme a la política de retención.
6. **Comprobar**: ejecuta el detector en tu CI.

## Fórmulas
type: concepts
from: phases/06-speech-and-audio/06-speaker-recognition-verification/docs/en.md, phases/18-ethics-safety-alignment/23-watermarking-synthid-stable-signature-c2pa/docs/en.md, phases/18-ethics-safety-alignment/23-watermarking-synthid-stable-signature-c2pa/code/main.py, phases/06-speech-and-audio/16-anti-spoofing-audio-watermarking/docs/en.md

- **EER**: el umbral donde la tasa de falsa aceptación iguala a la de falso rechazo.
- **AAM-softmax**: $\cos(\theta + m)$ para la clase correcta. Típico $m = 0.2$, $s = 30$.
- **Verificación**: 1:1. Identificación: 1:N. Conjunto abierto: hablantes no registrados en el conjunto de prueba.
- **Lista verde**: aplica hash a los K tokens previos y suma $\delta$ a los logits verdes.
- **Puntuación Z**: (conteo verde - esperado) / $\sqrt{n p (1 - p)}$, con $p = 0.5$.
- **Exactitud de recuperación de bits**: fracción de bits de la carga útil recuperados tras un ataque.

## Tipos de marcas de agua
type: concepts
from: phases/06-speech-and-audio/16-anti-spoofing-audio-watermarking/docs/en.md, phases/18-ethics-safety-alignment/23-watermarking-synthid-stable-signature-c2pa/docs/en.md

- **AudioSeal**: localizado, por fotograma. Sobrevive a MP3, AAC, EQ, velocidad ±10%, ruido de +10 dB SNR.
- **WavMark**: 32 bits/segundo. Ruido gaussiano o compresión MP3 lo elimina.
- **WaveVerify**: generador FiLM, detector de mezcla de expertos. Maneja inversión y velocidad.
- **Stable Signature**: decodificador de imagen ajustado. El ajuste fino del decodificador lo elimina.
- **SynthID-text**: muestreo sesgado del siguiente token. La paráfrasis lo destruye.
- **Cambio de tono**: exactitud de recuperación de bits por debajo de 0.6 para todas las marcas de agua.

## Números
type: defaults
from: phases/06-speech-and-audio/06-speaker-recognition-verification/docs/en.md, phases/06-speech-and-audio/16-anti-spoofing-audio-watermarking/docs/en.md, phases/18-ethics-safety-alignment/23-watermarking-synthid-stable-signature-c2pa/code/main.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| Embedding ECAPA | 192-d | WavLM-large es 256-d |
| Umbral de ECAPA | 0.25 | Típico de SpeechBrain, ajústalo |
| Muestras de registro | 3-5 | Muestras limpias, promediadas |
| ECAPA en VoxCeleb1-O | 0.87% | EER, 15 M parámetros |
| ASVspoof 5 estado del arte | ~7.23% | EER. En el mundo real espera 5-10% |
| Carga útil de AudioSeal | 16-bit | Por fotograma a 16 kHz |
| Detector de AudioSeal | 485× tiempo real | 1000× más rápido que WavMark |
| z de la marca de agua de texto | 4 | z >= 4 es evidencia muy fuerte |

## Abreviaturas
type: glossary
from: phases/06-speech-and-audio/06-speaker-recognition-verification/docs/en.md, phases/06-speech-and-audio/16-anti-spoofing-audio-watermarking/docs/en.md, phases/18-ethics-safety-alignment/23-watermarking-synthid-stable-signature-c2pa/docs/en.md

- **ECAPA-TDNN**: conv 1D, excitación por compresión, pooling de atención a 192-d.
- **PLDA**: LDA probabilístico. Puntuación de razón de verosimilitud sobre el coseno.
- **AS-norm**: normaliza cada puntuación contra una cohorte de impostores.
- **CM**: contramedida. Voz real o sintética.
- **SASV**: verificación de hablante más CM en un sistema biométrico único.
- **AASIST**: atención sobre grafos de características espectrales. Estado del arte en antisuplantación.
- **C2PA**: metadatos de procedencia firmados criptográficamente y a prueba de manipulación.
- **SynthID**: marca de agua para texto, imagen, audio y vídeo.

## Solución de problemas
type: troubleshooting
from: phases/06-speech-and-audio/06-speaker-recognition-verification/docs/en.md, phases/06-speech-and-audio/16-anti-spoofing-audio-watermarking/docs/en.md, phases/18-ethics-safety-alignment/23-watermarking-synthid-stable-signature-c2pa/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| El EER sube en llamadas telefónicas | Entrenado con vídeo web de VoxCeleb | Evalúa en el canal objetivo |
| El EER degrada bruscamente | Audio de prueba de menos de 3 segundos | Consigue audio de prueba más largo |
| El anclaje falla para un hablante | Registro ruidoso de uno | Promedia 3 o más muestras limpias |
| La magnitud domina la puntuación | Embeddings sin normalizar | Normaliza L2 primero |
| El detector falla en el mundo real | AASIST se sobreajusta a ASVspoof LA | Calibra en tu dominio |
| La marca de agua desaparece tras una edición | Cambio de tono agresivo | Mantén un respaldo de detección |
| Falta el manifiesto al volver a subir | Metadatos eliminados y recodificados | Añade también una marca de agua |
| La marca de agua de texto desaparece | Paráfrasis | No dependas solo de ella |

## Qué opción elegir
type: tips
from: phases/06-speech-and-audio/06-speaker-recognition-verification/docs/en.md, phases/06-speech-and-audio/16-anti-spoofing-audio-watermarking/docs/en.md

- 1:1 de conjunto cerrado en el edge: ECAPA-TDNN más un umbral de coseno.
- Open-set en la nube: WavLM-SV más AS-norm.
- Reuniones y podcasts: `pyannote/speaker-diarization-3.1`.
- Enviar TTS o clonar: AudioSeal en cada salida.
- Desbloqueo de voz: conjunto de AASIST y ECAPA más un reto de presencia real.
- Fraude en centros de llamadas: AASIST sobre una muestra del 20% de las llamadas.

## Preguntas
type: qa
from: phases/06-speech-and-audio/16-anti-spoofing-audio-watermarking/docs/en.md, phases/18-ethics-safety-alignment/23-watermarking-synthid-stable-signature-c2pa/docs/en.md, phases/06-speech-and-audio/06-speaker-recognition-verification/docs/en.md

- **¿Marca de agua o detector?** Ambos. El cambio de tono elimina la mayoría de las marcas de agua.
- **¿Una frase de presencia real detiene los clones?** Detiene la reproducción, no la clonación en tiempo real.
- **¿Sin señal de SynthID significa real?** No. Otros modelos no la añaden.
- **¿Por qué C2PA y una marca de agua?** Los metadatos son ricos pero se pueden eliminar. Las marcas de agua persisten pero llevan bits.
- **¿Qué informas con el EER?** El EER y el umbral en el EER.