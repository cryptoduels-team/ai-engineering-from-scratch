# Texto a voz (TTS) — De Tacotron a F5 y Kokoro

> ASR invierte la voz en texto; TTS invierte el texto en voz. El stack de 2026 tiene tres partes: texto → tokens, tokens → mel, mel → forma de onda. Cada parte tiene un modelo predeterminado que cabe en un portátil.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 6 · 02 (Espectrogramas y Mel), Fase 5 · 09 (Seq2Seq), Fase 7 · 05 (Transformer completo)
**Tiempo:** ~75 minutos

## El problema

Tienes una cadena: "Please remind me to water the plants at 6 pm." Necesitas un clip de audio de 3 segundos que suene natural, tenga la prosodia correcta (pausas, énfasis), pronuncie "plants" con la vocal correcta y corra en menos de 300 ms en una CPU para un asistente de voz en vivo. También necesitas cambiar de voz, manejar entradas con cambio de código ("remind me at 6 pm, daijoubu?") y no quedar en ridículo con los nombres.

Los pipelines TTS modernos se ven así:

1. **Frontend de texto.** Normaliza el texto (fechas, números, correos), conviértelo en fonemas o tokens de subpalabras y predice los rasgos de prosodia.
2. **Modelo acústico.** Texto → espectrograma mel. Tacotron 2 (2017), FastSpeech 2 (2020), VITS (2021), F5-TTS (2024), Kokoro (2024).
3. **Vocoder.** Mel → forma de onda. WaveNet (2016), WaveRNN, HiFi-GAN (2020), BigVGAN (2022), vocoders de códecs neuronales en 2024+.

En 2026 la división acústico + vocoder se difumina con los modelos de difusión y flow-matching extremo a extremo. Pero el modelo mental de las tres partes sigue siendo válido para depurar.

## El concepto

![Comparación de Tacotron, FastSpeech, VITS y F5/Kokoro](../assets/tts.svg)

**Tacotron 2 (2017).** Seq2seq: embedding de caracteres → codificador BiLSTM → location-sensitive attention → decodificador LSTM autorregresivo que emite tramas mel. Lento (AR), inestable con texto largo. Todavía se cita como baseline.

**FastSpeech 2 (2020).** No autorregresivo. El predictor de duración produce cuántas tramas mel recibe cada fonema. Una sola pasada, 10× más rápido que Tacotron. Pierde algo de naturalidad (alineación monótona), pero se usa en todas partes.

**VITS (2021).** Entrena conjuntamente, de extremo a extremo y con inferencia variacional, el codificador + la duración basada en flujos + el vocoder HiFi-GAN. Alta calidad, un solo modelo. TTS de código abierto dominante de 2022 a 2024. Variantes: YourTTS (multihablante, zero-shot), XTTS v2 (2024, Coqui).

**F5-TTS (2024).** Transformer de difusión sobre flow matching. Prosodia natural, clonación de voz zero-shot con 5 segundos de audio de referencia. Cabeza de los rankings de TTS de código abierto en 2026. 335M de parámetros.

**Kokoro (2024).** Pequeño (82M), funciona en CPU, TTS en inglés líder en su clase para uso en tiempo real. Vocabulario cerrado, solo inglés, apache-2.0.

**OpenAI TTS-1-HD, ElevenLabs v2.5, Google Chirp-3.** Estado del arte comercial. Las etiquetas de emoción de ElevenLabs v2.5 ("[whispered]", "[laughing]") y las voces de personaje dominan la producción de audiolibros en 2026.

### Evolución de los vocoders

| Época | Vocoder | Latencia | Calidad |
|-----|---------|---------|---------|
| 2016 | WaveNet | solo offline | SOTA al lanzarse |
| 2018 | WaveRNN | ~tiempo real | buena |
| 2020 | HiFi-GAN | 100× tiempo real | casi humana |
| 2022 | BigVGAN | 50× tiempo real | generaliza entre hablantes/idiomas |
| 2024 | SNAC, DAC (códecs neuronales) | integrados con modelos AR | tokens discretos, eficientes en bits |

Para 2026, la mayoría de los modelos "TTS" son extremo a extremo, del texto a la forma de onda; el espectrograma mel es una representación interna.

### Evaluación

- **MOS (Mean Opinion Score).** Escala de 1–5, obtenida por crowdsourcing. Sigue siendo el estándar de oro; dolorosamente lento.
- **CMOS (Comparative MOS).** Preferencia A-vs-B. Intervalos de confianza más estrechos por anotación.
- **UTMOS, DNSMOS.** Predictores neuronales de MOS sin referencia. Se usan para rankings.
- **CER (Character Error Rate) vía ASR.** Pasa la salida del TTS por Whisper y calcula el CER contra el texto de entrada. Proxy de inteligibilidad.
- **SECS (Speaker Embedding Cosine Similarity).** Calidad de la clonación de voz.

Cifras de 2026 en LibriTTS test-clean:

| Modelo | UTMOS | CER (vía Whisper) | Tamaño |
|-------|-------|-------------------|------|
| Ground truth | 4.08 | 1.2% | — |
| F5-TTS | 3.95 | 2.1% | 335M |
| XTTS v2 | 3.81 | 3.5% | 470M |
| VITS | 3.62 | 3.1% | 25M |
| Kokoro v0.19 | 3.87 | 1.8% | 82M |
| Parler-TTS Large | 3.76 | 2.8% | 2.3B |

```figure
sp-tts-stack
```

## Constrúyelo

### Paso 1: fonemizar la entrada

```python
from phonemizer import phonemize
ph = phonemize("Hello world", language="en-us", backend="espeak")
# 'həloʊ wɜːld'
```

Los fonemas son el puente universal. Evita darle texto crudo a cualquier modelo de calidad inferior a la de VITS.

### Paso 2: ejecutar Kokoro (predeterminado de CPU en 2026)

```python
from kokoro import KPipeline
tts = KPipeline(lang_code="a")  # "a" = American English
audio, sr = tts("Please remind me to water the plants at 6 pm.", voice="af_bella")
# audio: float32 tensor, sr=24000
```

Corre offline, en un solo archivo, 82M de parámetros.

### Paso 3: ejecutar F5-TTS con clonación de voz

```python
from f5_tts.api import F5TTS
tts = F5TTS()
wav = tts.infer(
    ref_file="my_voice_5s.wav",
    ref_text="The quick brown fox jumps over the lazy dog.",
    gen_text="Please remind me to water the plants.",
)
```

Pasa un clip de referencia de 5 segundos + su transcripción; F5 clona la prosodia y el timbre.

### Paso 4: vocoder HiFi-GAN desde cero

Demasiado grande para caber en un script de tutorial, pero la forma es la siguiente:

```python
class HiFiGAN(nn.Module):
    def __init__(self, mel_channels=80, upsample_rates=[8, 8, 2, 2]):
        super().__init__()
        # 4 bloques de sobremuestreo; factor total de 256x para pasar de la tasa de tramas mel a la de muestras de audio
        ...
    def forward(self, mel):
        return self.blocks(mel)  # -> waveform
```

Entrenamiento: adversarial (discriminador sobre ventanas cortas) + pérdida de reconstrucción del espectrograma mel + pérdida de feature matching. Está comoditizado — usa checkpoints preentrenados del repo `hifi-gan` o nvidia-NeMo.

### Paso 5: el pipeline completo (pseudocódigo)

```python
text = "Please remind me at 6 pm."
phones = phonemize(text)
mel = acoustic_model(phones, speaker=alice)      # [T, 80]
wav = vocoder(mel)                                # [T * 256]
soundfile.write("out.wav", wav, 24000)
```

## Úsalo

El stack de 2026:

| Situación | Elección |
|-----------|------|
| Asistente de voz en inglés en tiempo real | Kokoro (CPU) o XTTS v2 (GPU) |
| Clonación de voz con una referencia de 5 s | F5-TTS |
| Voces de personaje comerciales | ElevenLabs v2.5 |
| Narración de audiolibros | ElevenLabs v2.5 o XTTS v2 + fine-tune |
| Idioma con pocos recursos | Entrena VITS con 5–20 h de datos del idioma objetivo |
| Etiquetas expresivas / de emoción | ElevenLabs v2.5 o fine-tune de StyleTTS 2 |

Líder de código abierto a fecha de 2026: **F5-TTS para calidad, Kokoro para eficiencia**. No recurras a Tacotron a menos que seas historiador.

## Errores comunes

- **Sin normalizador de texto.** ¿"Dr. Smith" se lee como "Doctor" o como "Drive"? ¿"2026" como "twenty twenty six" o como "two zero two six"? Normaliza ANTES del fonemizador.
- **Nombres propios OOV.** ¿"Ghumare" → "ghyu-mair"? Incluye un modelo de fallback grafema-a-fonema para tokens desconocidos.
- **Clipping.** La salida del vocoder rara vez sufre clipping, pero un desajuste de escala del mel en inferencia puede superar ±1.0. Siempre `np.clip(wav, -1, 1)`.
- **Desajuste de frecuencia de muestreo.** Kokoro emite 24 kHz; tu pipeline posterior espera 16 kHz → remuestrea o tendrás aliasing.

## Desplégalo

Guarda como `outputs/skill-tts-designer.md`. Diseña un pipeline TTS para una voz, una latencia y un idioma objetivo dados.

## Ejercicios

1. **Fácil.** Ejecuta `code/main.py`. Construye un diccionario de fonemas a partir de un vocabulario de juguete, estima la duración por fonema e imprime un falso esquema de "mel".
2. **Intermedio.** Instala Kokoro y sintetiza la misma frase con la voz `af_bella` y con la voz `am_adam`. Compara las duraciones del audio y la calidad subjetiva.
3. **Difícil.** Graba un clip de referencia de 5 segundos con tu propia voz. Usa F5-TTS para clonarlo. Reporta el SECS entre la referencia y la salida clonada.

## Términos clave

| Término | Lo que dice la gente | Lo que en realidad significa |
|------|-----------------|-----------------------|
| Fonema | Unidad de sonido | Clase abstracta de sonido; 39 en inglés (ARPABet). |
| Predictor de duración | Cuánto dura cada fonema | Salida de un modelo no AR; tramas enteras por fonema. |
| Vocoder | Mel → forma de onda | Red neuronal que mapea el mel-spec a muestras crudas. |
| HiFi-GAN | Vocoder estándar | Basado en GAN; dominante 2020–2024. |
| MOS | Calidad subjetiva | Puntuación media de opinión de 1–5 dada por evaluadores humanos. |
| SECS | Métrica de clonación de voz | Similitud de coseno entre el speaker embedding objetivo y el de salida. |
| F5-TTS | SOTA de código abierto de 2024 | Difusión con flow matching; clonación zero-shot. |
| Kokoro | Líder en CPU para inglés | Modelo de 82M de parámetros, Apache 2.0. |

## Lecturas adicionales

- [Shen et al. (2017). Tacotron 2](https://arxiv.org/abs/1712.05884) — el baseline seq2seq.
- [Kim, Kong, Son (2021). VITS](https://arxiv.org/abs/2106.06103) — extremo a extremo, basado en flujos.
- [Chen et al. (2024). F5-TTS](https://arxiv.org/abs/2410.06885) — el SOTA de código abierto actual.
- [Kong, Kim, Bae (2020). HiFi-GAN](https://arxiv.org/abs/2010.05646) — el vocoder que sigue vigente en 2026.
- [Kokoro-82M en HuggingFace](https://huggingface.co/hexgrad/Kokoro-82M) — TTS en inglés apto para CPU de 2024.