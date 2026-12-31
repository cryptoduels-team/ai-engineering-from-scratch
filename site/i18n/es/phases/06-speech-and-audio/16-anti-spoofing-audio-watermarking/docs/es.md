# Antispoofing de voz y marcas de agua de audio — ASVspoof 5, AudioSeal, WaveVerify

> La clonación de voz llegó a producción más rápido que las defensas. Los sistemas de voz en producción en 2026 necesitan dos cosas: un detector (AASIST, RawNet2) que clasifique habla real frente a habla falsa, y una marca de agua (AudioSeal) que sobreviva a la compresión y a la edición. Lanza ambos, o no lanzes la clonación de voz.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 6 · 06 (Reconocimiento de hablante), Fase 6 · 08 (Clonación de voz)
**Tiempo:** ~75 minutos

## El problema

Tres defensas relacionadas:

1. **Antispoofing / detección de deepfakes.** Dado un clip de audio, ¿es sintético o real? Los benchmarks ASVspoof (ASVspoof 2019 → 2021 → 5) son el estándar de oro.
2. **Marca de agua de audio.** Incrustar en el audio generado una señal imperceptible que un detector pueda extraer después. AudioSeal (Meta) y WavMark son las opciones abiertas.
3. **Procedencia autenticada.** Firma criptográfica de los archivos de audio + metadatos. C2PA / Content Authenticity Initiative.

La detección cubre a los adversarios que no cooperan. Las marcas de agua cubren el cumplimiento normativo — el audio generado por IA debería ser identificable como tal. Ambas son necesarias en 2026.

## El concepto

![Tres capas de defensa: detección de suplantaciones, marcas de agua y procedencia](../assets/spoofing-watermark.svg)

### ASVspoof 5 — el benchmark 2024-2025

El mayor cambio respecto a las ediciones anteriores:

- **Datos de crowdsourcing** (no limpios de estudio) — condiciones realistas.
- **~2000 hablantes** (frente a ~100 antes).
- **32 algoritmos de ataque.** TTS + conversión de voz + perturbación adversarial.
- **Dos tracks.** Detección independiente de contramedidas (CM); ASV robusto a spoofing (SASV) para sistemas biométricos.

Estado del arte en ASVspoof 5: ~7.23% de EER. En el anterior ASVspoof 2019 LA: 0.42% de EER. Despliegue en el mundo real: espera un 5-10% de EER en clips in-the-wild.

### AASIST y RawNet2 — familias de modelos de detección

**AASIST** (2021, actualizado hasta 2026). Atención de grafos sobre características espectrales. Actual SOTA en la tarea de contramedidas de ASVspoof 5.

**RawNet2.** Front-end convolucional sobre la forma de onda cruda + backbone TDNN. Un baseline más simple; sigue siendo competitivo con ajuste fino.

**NeXt-TDNN + características SSL.** Variante de 2025: estilo ECAPA + características de WavLM + focal loss. Alcanza el 0.42% de EER en ASVspoof 2019 LA.

### AudioSeal — la marca de agua por defecto de 2024

El **AudioSeal** de Meta (ene. 2024, v0.2 dic. 2024). Aspectos clave del diseño:

- **Localizado.** Detecta la marca de agua por frame con resolución de muestra de 16 kHz (1/16000 s).
- **Generador + detector entrenados conjuntamente.** El generador aprende a incrustar una señal inaudible; el detector aprende a encontrarla mediante augmentations.
- **Robusta.** Sobrevive a compresión MP3 / AAC, EQ, cambios de velocidad ±10%, mezcla de ruido +10 dB SNR.
- **Rápida.** El detector corre a 485× tiempo real; 1000× más rápido que WavMark.
- **Capacidad.** Carga útil de 16 bits (puede codificar ID de modelo, marca de tiempo de generación, ID de usuario) incrustable en cada enunciado.

### WavMark

El baseline abierto anterior a AudioSeal. Red neuronal invertible, 32 bits/seg. Problemas:

- La sincronización por fuerza bruta es lenta.
- Se puede eliminar con ruido gaussiano o compresión MP3.
- No es apto para tiempo real.

### WaveVerify (julio de 2025)

Aborda las debilidades de AudioSeal — concretamente las manipulaciones temporales (inversión, velocidad). Usa un generador basado en FiLM + un detector Mixture-of-Experts. Competitivo con AudioSeal en los ataques estándar; maneja ediciones temporales.

### La brecha que explotan los adversarios

De AudioMarkBench: "bajo pitch shift, todas las marcas de agua muestran una Bit Recovery Accuracy inferior a 0.6, lo que indica una eliminación casi completa." **El pitch shift es el ataque universal.** Ninguna marca de agua de 2026 es totalmente robusta ante modificaciones agresivas del tono. Por eso necesitas detección (AASIST) junto con la marca de agua.

### C2PA / Content Authenticity Initiative

No es una técnica de ML — es un formato de manifiesto. Los archivos de audio llevan metadatos firmados criptográficamente sobre herramienta de creación, autor y fecha. Audobox / Seamless lo usan. Útil para la procedencia; no hace nada si un actor malintencionado recodifica y elimina los metadatos.

```figure
v4-audio-watermark
```

## Constrúyelo

### Paso 1: un detector simple de características espectrales (de juguete)

```python
def spectral_rolloff(spec, percentile=0.85):
    cum = 0
    total = sum(spec)
    if total == 0:
        return 0
    threshold = total * percentile
    for k, v in enumerate(spec):
        cum += v
        if cum >= threshold:
            return k
    return len(spec) - 1

def is_suspicious(audio):
    spec = magnitude_spectrum(audio)
    rolloff = spectral_rolloff(spec)
    return rolloff / len(spec) > 0.92
```

El habla sintética suele tener una energía en altas frecuencias inusualmente plana. Los detectores de producción usan AASIST, no esto. Pero la intuición se sostiene.

### Paso 2: incrustación y detección con AudioSeal

```python
from audioseal import AudioSeal
import torch

generator = AudioSeal.load_generator("audioseal_wm_16bits")
detector = AudioSeal.load_detector("audioseal_detector_16bits")

audio = load_wav("generated.wav", sr=16000)[None, None, :]
payload = torch.tensor([[1, 0, 1, 1, 0, 1, 0, 0, 1, 1, 0, 1, 0, 1, 1, 0]])
watermark = generator.get_watermark(audio, sample_rate=16000, message=payload)
watermarked = audio + watermark

result, decoded_payload = detector.detect_watermark(watermarked, sample_rate=16000)
# resultado: float en [0, 1], probabilidad de que haya una marca de agua
# decoded_payload: 16 bits; match against embedded payload
```

### Paso 3: evaluación — EER

```python
def eer(real_scores, fake_scores):
    thresholds = sorted(set(real_scores + fake_scores))
    best = (1.0, 0.0)
    for t in thresholds:
        far = sum(1 for s in fake_scores if s >= t) / len(fake_scores)
        frr = sum(1 for s in real_scores if s < t) / len(real_scores)
        if abs(far - frr) < best[0]:
            best = (abs(far - frr), (far + frr) / 2)
    return best[1]
```

### Paso 4: la integración en producción

```python
def safe_tts(text, voice, clone_reference=None):
    if clone_reference is not None:
        verify_consent(user_id, clone_reference)
    audio = tts_model.synthesize(text, voice)
    audio_with_wm = audioseal_embed(audio, payload=build_payload(user_id, model_id))
    manifest = c2pa_sign(audio_with_wm, user_id, timestamp=now())
    return audio_with_wm, manifest
```

Cada generación se entrega con: (1) marca de agua, (2) manifiesto firmado, (3) registro de auditoría conforme a la política de retención.

## Úsalo

| Caso de uso | Defensa |
|----------|---------|
| Despliegue de TTS / clonación de voz | Incrustación de AudioSeal en cada salida (innegociable) |
| Desbloqueo biométrico por voz | Ensemble AASIST + ECAPA; desafío de liveness |
| Detección de fraude en call centers | AASIST sobre una muestra del 20% de las llamadas entrantes |
| Autenticidad de podcasts | Firma C2PA en la subida, AudioSeal si es generado por IA |
| Investigación / entrenamiento de detectores | Conjuntos train/dev/eval de ASVspoof 5 |

## Errores comunes

- **Marca de agua sin que el detector se ejecute nunca.** No tiene sentido. Incluye el detector en tu CI.
- **Detección sin calibración.** AASIST entrenado en ASVspoof LA sobreajusta; la precisión en el mundo real cae. Calibra en tu dominio.
- **Brecha del pitch shift.** Un pitch shift agresivo elimina la mayoría de las marcas de agua. Ten un fallback de detección.
- **Eliminación de metadatos y resubida (strip-and-rehost).** C2PA se elude trivialmente recodificando. Añade siempre a la vez la defensa criptográfica y la perceptual (marca de agua).
- **Liveness como detección.** Pedir al usuario que diga una frase aleatoria. Evita los ataques de replay pero no la clonación en tiempo real.

## Ponlo en producción

Guarda como `outputs/skill-spoof-defender.md`. Elige el modelo de detección, la marca de agua, el manifiesto de procedencia y el playbook operativo para un despliegue de generación de voz.

## Ejercicios

1. **Fácil.** Ejecuta `code/main.py`. Detector de juguete + incrustación/detección de marca de agua de juguete sobre audio sintético.
2. **Medio.** Instala `audioseal`, incrusta una carga útil de 16 bits en una salida de TTS y vuelve a decodificar. Corrompe el audio con ruido y mide la Bit Recovery Accuracy.
3. **Difícil.** Haz un ajuste fino de un RawNet2 o de un AASIST en ASVspoof 2019 LA. Mide el EER. Prueba sobre un conjunto held-out de clips generados con F5-TTS — observa cómo se degrada la detección OOD.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|-----------------|-----------------------|
| ASVspoof | El benchmark | Reto bienal; 2024 = ASVspoof 5. |
| CM (contramedida) | Detector | Clasificador: habla real frente a sintética / convertida. |
| SASV | Verificación de hablante + CM | Detección biométrica + detección de spoofing integradas. |
| AudioSeal | Marca de agua de Meta | Localizada, carga útil de 16 bits, 485× más rápido que WavMark. |
| Bit Recovery Accuracy | Supervivencia de la marca de agua | Fracción de los bits de la carga útil recuperados tras el ataque. |
| C2PA | Manifiesto de procedencia | Metadatos criptográficos sobre creación / autoría. |
| AASIST | Familia de detectores | SOTA de antispoofing basado en atención de grafos. |

## Lecturas adicionales

- [Todisco et al. (2024). ASVspoof 5](https://dl.acm.org/doi/10.1016/j.csl.2025.101825) — el benchmark actual.
- [Defossez et al. (2024). AudioSeal](https://arxiv.org/abs/2401.17264) — la marca de agua por defecto.
- [Chen et al. (2025). WaveVerify](https://arxiv.org/abs/2507.21150) — detector MoE para ataques temporales.
- [Jung et al. (2022). AASIST](https://arxiv.org/abs/2110.01200) — el backbone de detección SOTA.
- [AudioMarkBench (2024)](https://proceedings.neurips.cc/paper_files/paper/2024/file/5d9b7775296a641a1913ab6b4425d5e8-Paper-Datasets_and_Benchmarks_Track.pdf) — evaluación de robustez.
- [Especificación C2PA](https://spec.c2pa.org/specifications/specifications/2.4/index.html) — formato de manifiesto de procedencia.