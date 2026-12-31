# Clonación y conversión de voz

> La clonación de voz lee tu texto con la voz de otra persona. La conversión de voz transforma tu voz en la de otra persona conservando lo que dijiste. Ambas se apoyan en la misma descomposición: separar la identidad del hablante del contenido.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 6 · 06 (Reconocimiento de hablantes), Fase 6 · 07 (TTS)
**Tiempo:** ~75 minutos

## El problema

En 2026, un clip de audio de 5 segundos basta para producir un clon de alta calidad de la voz de cualquier persona con una GPU de consumo. ElevenLabs, F5-TTS, OpenVoice v2 y VoiceBox ofrecen todos clonación zero-shot o few-shot de serie. La tecnología es una bendición (TTS de accesibilidad, doblaje, voces asistivas) y un arma (llamadas de fraude, deepfakes políticos, robo de propiedad intelectual).

Dos tareas estrechamente relacionadas:

- **Clonación de voz (lado TTS):** texto + voz de referencia de 5 segundos → audio con esa voz.
- **Conversión de voz (lado del habla):** audio de origen (persona A diciendo X) + voz de referencia de la persona B → audio de B diciendo X.

Ambas factorizan una forma de onda en (contenido, hablante, prosodia) y recombinan el contenido de una fuente con el hablante de otra.

Restricción clave bajo la que pones en producción en 2026: **la marca de agua y los controles de consentimiento son legalmente obligatorios en la UE (AI Act, exigible en agosto de 2026) y en California (AB 2905, vigente desde 2025)**. Tu pipeline debe emitir una marca de agua inaudible y rechazar los clones sin consentimiento.

## El concepto

![Clonación y conversión de voz: separación de factores, cambio de hablante y recombinación](../assets/voice-cloning.svg)

**Clonación zero-shot.** Pasa un clip de 5 segundos a un modelo entrenado con miles de hablantes. El codificador de hablante mapea el clip a un embedding de hablante; el decodificador TTS se condiciona sobre ese embedding más el texto.

Lo usan: F5-TTS (2024), YourTTS (2022), XTTS v2 (2024), OpenVoice v2 (2024).

**Ajuste fino few-shot.** Graba de 5 a 30 minutos de la voz objetivo. Haz un ajuste fino LoRA de un modelo base durante una hora. La calidad salta de «aceptable» a «indistinguible». Coqui y ElevenLabs admiten ambos este patrón; la comunidad lo usa con F5-TTS.

**Conversión de voz (VC).** Dos familias:

- **Reconocimiento-síntesis.** Ejecuta un modelo tipo ASR para extraer la representación del contenido (p. ej., posteriores fonéticas suaves, PPGs) y luego resintetiza con el embedding del hablante objetivo. Robusto al idioma y al acento. Lo usan KNN-VC (2023), Diff-HierVC (2023).
- **Desenredo (disentanglement).** Entrena un autoencoder que separa contenido, hablante y prosodia en el espacio latente, en el cuello de botella. Intercambia el embedding del hablante en la inferencia. Menor calidad, pero más rápido. Lo usan AutoVC (2019) y las variantes de VITS-VC.

**Clonación basada en códecs neuronales (2024+).** VALL-E, VALL-E 2, NaturalSpeech 3, VoiceBox — tratan el audio como tokens discretos de SoundStream / EnCodec y entrenan un modelo autorregresivo o de flow-matching de gran escala sobre tokens del códec. Calidad comparable a ElevenLabs en prompts cortos.

### La parte ética, no un añadido

**Marca de agua.** PerTh (Perth) y SilentCipher (2024) incrustan un ID de ~16-32 bits de forma imperceptible en el audio. Sobrevive a la re-codificación, al streaming y a ediciones comunes. Open source listo para producción.

**Controles de consentimiento.** Deben asociar cada salida clonada con un registro de consentimiento verificable. «Yo, Rohit, con fecha 2026-04-22, autorizo esta voz para el propósito X.» Guárdalo en un registro a prueba de manipulaciones.

**Detección.** AASIST, RawNet2 y Wav2Vec2-AASIST se distribuyen como detectores. El desafío ASVspoof 2025 publicó EERs de 0.8–2.3% para detectores de vanguardia frente a salidas de ElevenLabs, VALL-E 2 y Bark.

### Cifras (2026)

| Modelo | ¿Zero-shot? | SECS (sim. al objetivo) | WER (intelig.) | Parámetros |
|-------|-----------|--------------------|--------------|--------|
| F5-TTS | Sí | 0.72 | 2.1% | 335M |
| XTTS v2 | Sí | 0.65 | 3.5% | 470M |
| OpenVoice v2 | Sí | 0.70 | 2.8% | 220M |
| VALL-E 2 | Sí | 0.77 | 2.4% | 370M |
| VoiceBox | Sí | 0.78 | 2.1% | 330M |

Un SECS > 0.70 suele ser indistinguible del objetivo para la mayoría de los oyentes.

```figure
sp-voice-factorize
```

## Constrúyelo

### Paso 1: descomponer con reconocimiento-síntesis (demo solo de código en main.py)

```python
def clone_pipeline(ref_audio, text, target_embedder, tts_model):
    speaker_emb = target_embedder.encode(ref_audio)
    mel = tts_model(text, speaker=speaker_emb)
    return vocoder(mel)
```

Conceptualmente simple; la masa de la implementación está en `tts_model` y en el codificador de hablante.

### Paso 2: clonación zero-shot con F5-TTS

```python
from f5_tts.api import F5TTS
tts = F5TTS()
wav = tts.infer(
    ref_file="rohit_5s.wav",
    ref_text="The quick brown fox jumps over the lazy dog.",
    gen_text="Please add milk and bread to my list.",
)
```

La transcripción de referencia debe coincidir exactamente con el audio; cualquier discrepancia rompe la alineación.

### Paso 3: conversión de voz con KNN-VC

```python
import torch
from knnvc import KNNVC  # modelo de 2023, https://github.com/bshall/knn-vc
vc = KNNVC.load("wavlm-base-plus")
out_wav = vc.convert(source="my_voice.wav", target_pool=["alice_1.wav", "alice_2.wav"])
```

KNN-VC ejecuta WavLM para extraer embeddings por trama del origen y del pool objetivo, y luego reemplaza cada trama de origen con su vecino más cercano en el pool. No paramétrico, funciona con un minuto de voz objetivo.

### Paso 4: incrustar una marca de agua

```python
from silentcipher import SilentCipher
sc = SilentCipher(model="2024-06-01")
payload = b"consent_id:abc123;ts:1745353200"
watermarked = sc.embed(wav, sr=24000, message=payload)
detected = sc.detect(watermarked, sr=24000)   # devuelve los bytes de la carga útil
```

~32 bits de carga útil, detectables tras una re-codificación MP3 y con ruido ligero.

### Paso 5: control de consentimiento

```python
def cloned_inference(text, ref_audio, consent_record):
    assert verify_signature(consent_record), "Signed consent required"
    assert consent_record["speaker_id"] == hash_speaker(ref_audio)
    wav = tts.infer(ref_file=ref_audio, gen_text=text)
    wav = watermark(wav, payload=consent_record["id"])
    return wav
```

## Úsalo

El stack de 2026:

| Situación | Elección |
|-----------|------|
| Clonación zero-shot de 5 s, de código abierto | F5-TTS u OpenVoice v2 |
| Clonación comercial en producción | ElevenLabs Instant Voice Clone v2.5 |
| Conversión de voz (reescritura) | KNN-VC o Diff-HierVC |
| Ajuste fino multi-hablante | StyleTTS 2 + adaptador de hablante |
| Clonación cross-lingual | XTTS v2 o VALL-E X |
| Detección de deepfakes | Wav2Vec2-AASIST |

## Errores comunes

- **Transcripción de referencia desalineada.** F5-TTS y similares exigen que el texto de referencia coincida exactamente con el audio de referencia, puntuación incluida.
- **Referencia con reverberación.** El eco mata el clon. Graba en seco, con micrófono cercano.
- **Desajuste emocional.** Una referencia de entrenamiento «alegre» produce clones alegres de todo. Ajusta la emoción de la referencia al uso objetivo.
- **Fuga de idioma.** Clonar a un hablante de inglés y luego pedirle al modelo que hable francés suele arrastrar el acento de todos modos; usa modelos cross-lingual (XTTS, VALL-E X).
- **Sin marca de agua.** Legalmente inviable en la UE desde agosto de 2026.

## Sácalo a producción

Guarda como `outputs/skill-voice-cloner.md`. Diseña un pipeline de clonación o conversión con control de consentimiento + marca de agua + objetivo de calidad.

## Ejercicios

1. **Fácil.** Ejecuta `code/main.py`. Demuestra el intercambio de embeddings de hablante calculando el coseno entre dos «hablantes» antes y después del intercambio.
2. **Medio.** Usa OpenVoice v2 para clonar tu propia voz. Mide el SECS entre la referencia y el clon. Mide el CER con Whisper.
3. **Difícil.** Aplica la marca de agua de SilentCipher a 20 clones, pásalos por un codificar+decodificar MP3 a 128 kbps y detecta la carga útil. Reporta la precisión de bits.

## Términos clave

| Término | Lo que la gente dice | Lo que realmente significa |
|------|-----------------|-----------------------|
| Clonación zero-shot | Con 5 segundos basta | Modelo preentrenado + embedding de hablante; sin entrenamiento. |
| PPG | Posteriorgrama fonético | Posteriores ASR por trama usadas como representación de contenido independiente del idioma. |
| KNN-VC | Conversión por vecino más cercano | Reemplazar cada trama de origen por la trama más cercana del pool objetivo. |
| TTS de códec neuronal | Estilo VALL-E | Modelo autorregresivo (AR) sobre tokens de EnCodec/SoundStream. |
| Marca de agua | Firma inaudible | Bits incrustados en el audio que sobreviven a la re-codificación. |
| SECS | Fidelidad de clonación | Coseno entre los embeddings de hablante del objetivo y del clon. |
| AASIST | Detector de deepfakes | Modelo anti-spoof; detecta habla sintetizada. |

## Lecturas adicionales

- [Chen et al. (2024). F5-TTS](https://arxiv.org/abs/2410.06885) — clonación zero-shot SOTA de código abierto.
- [Baevski et al. / Microsoft (2023). VALL-E](https://arxiv.org/abs/2301.02111) y [VALL-E 2 (2024)](https://arxiv.org/abs/2406.05370) — TTS de códec neuronal.
- [Qian et al. (2019). AutoVC](https://arxiv.org/abs/1905.05879) — conversión de voz basada en desenredo.
- [Baas, Waubert de Puiseau, Kamper (2023). KNN-VC](https://arxiv.org/abs/2305.18975) — VC basado en recuperación.
- [SilentCipher (2024) — Marcado de agua de audio](https://github.com/sony/silentcipher) — marca de agua de audio de 32 bits lista para producción.
- [Resultados de ASVspoof 2025](https://www.asvspoof.org/) — carrera armamentística entre detectores y sintetizadores, actualizada en 2026.