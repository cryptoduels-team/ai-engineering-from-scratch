# Generación de audio

> El audio es una señal 1-D a 16-48 kHz. Un clip de cinco segundos son 80-240k muestras. Ningún transformer atiende directamente a esa secuencia. La solución para todos los modelos de audio en producción en 2026 es la misma: un codec neuronal (Encodec, SoundStream, DAC) comprime el audio en tokens discretos a 50-75 Hz, y un transformer o un modelo de difusión genera los tokens.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 6 · 02 (Características de audio), Fase 6 · 04 (ASR), Fase 8 · 06 (DDPM)
**Tiempo:** ~45 minutos

## El problema

Tres tareas de generación de audio:

1. **Texto a voz.** Dado un texto, producir habla. El habla limpia es de banda estrecha y tiene una estructura fonética marcada — bien resuelto por un transformer sobre tokens. VALL-E (Microsoft), NaturalSpeech 3, ElevenLabs, OpenAI TTS.
2. **Generación de música.** Dado un prompt (texto, melodía, progresión de acordes, género), producir música. Distribución mucho más amplia. MusicGen (Meta), Stable Audio 2.5, Suno v4, Udio, Riffusion.
3. **Efectos de audio / diseño sonoro.** Dado un prompt, producir sonido ambiental o Foley. AudioGen, AudioLDM 2, Stable Audio Open.

Las tres se ejecutan sobre el mismo sustrato: codec de audio neuronal + generador token-AR o de difusión.

## El concepto

![Generación de audio mediante tokens de códec y un transformer o mediante difusión](../assets/audio-generation.svg)

### Codecs de audio neuronales

Encodec (Meta, 2022), SoundStream (Google, 2021), Descript Audio Codec (DAC, 2023). Un codificador convolucional comprime la forma de onda en un vector por paso de tiempo; la cuantización vectorial residual (RVQ) convierte cada vector en una cascada de K índices de codebook. El decodificador invierte el proceso. Audio de 24 kHz a 2 kbps usando 8 codebooks RVQ a 75 Hz = 600 tokens/seg.

```
waveform (16000 samples/sec)
    └─ encoder conv ─┐
                     ├─ RVQ layer 1 → indices at 75 Hz
                     ├─ RVQ layer 2 → indices at 75 Hz
                     ├─ ...
                     └─ RVQ layer 8
```

### Dos paradigmas generativos por encima

**Token-autorregresivo.** Se aplanan los tokens RVQ en una secuencia y se ejecuta un transformer decoder-only. MusicGen usa "delayed parallel" para emitir K flujos de codebook en paralelo con desfases por flujo. VALL-E genera tokens de habla a partir de un prompt de texto + una muestra de voz de 3 segundos.

**Difusión latente.** Se empaquetan los tokens del codec como latentes continuos o se modelan con difusión categórica. Stable Audio 2.5 usa flow matching sobre latentes de audio continuos. AudioLDM 2 usa difusión text-to-mel-to-audio.

La tendencia de 2024-2026: flow matching está ganando en música (inferencia más rápida, muestras más limpias), mientras que token-AR sigue dominando el habla porque es naturalmente causal y funciona bien en streaming.

## Panorama de producción

| Sistema | Tarea | Backbone | Latencia |
|--------|------|----------|---------|
| ElevenLabs V3 | TTS | Token-AR + vocoder neuronal | ~300 ms primer token |
| OpenAI GPT-4o audio | Voz full-duplex | AR multimodal de extremo a extremo | ~200 ms |
| NaturalSpeech 3 | TTS | Flow matching latente | Sin streaming |
| Stable Audio 2.5 | Música / SFX | DiT + flow matching sobre latentes de audio | ~10 s para un clip de 1 minuto |
| Suno v4 | Canciones completas | No revelado; se sospecha token-AR | ~30 s por canción |
| Udio v1.5 | Canciones completas | No revelado | ~30 s por canción |
| MusicGen 3.3B | Música | Token-AR sobre Encodec 32kHz | Tiempo real |
| AudioCraft 2 | Música + SFX | Flow matching | ~5 s para un clip de 5 s |
| Riffusion v2 | Música | Difusión de espectrograma | ~10 s |

```figure
score-matching
```

## Constrúyelo

`code/main.py` simula la idea central: entrenar un transformer diminuto de siguiente token sobre secuencias sintéticas de "tokens de audio" generadas a partir de dos "estilos" distintos (tokens bajos y altos alternados para el estilo A, una rampa monótona para el estilo B). Condiciona en el estilo y muestrea.

### Paso 1: tokens de audio sintéticos

```python
def make_tokens(style, length, vocab_size, rng):
    if style == 0:  # "speech-like": alternating
        return [i % vocab_size for i in range(length)]
    # "music-like": ramp
    return [(i * 3) % vocab_size for i in range(length)]
```

### Paso 2: entrenar un predictor de tokens diminuto

Un predictor tipo bigrama condicionado al estilo. Lo importante es el patrón: tokens del codec → entrenamiento con cross-entropy → muestreo autorregresivo.

### Paso 3: muestreo condicional

Dado el token de estilo y un token inicial, muestrear el siguiente token de la distribución predicha. Continuar durante 20-40 tokens.

## Problemas frecuentes

- **La calidad del codec limita la calidad de la salida.** Si el codec no puede representar un sonido con fidelidad, ninguna calidad del generador lo compensa. DAC es actualmente el mejor en abierto.
- **Acumulación de errores en RVQ.** Cada capa RVQ modela el residual de la anterior. Los errores de la capa 1 se propagan. Muestrear con temperatura 0 en las capas superiores ayuda.
- **Estructura musical.** 30 segundos de tokens son más de 20k tokens a 75 Hz. Duro para los transformers. MusicGen usa ventana deslizante + continuación del prompt; Stable Audio usa clips más cortos + crossfading.
- **Artefactos en los bordes.** El crossfading entre clips generados requiere un overlap-add cuidadoso.
- **Apetito de datos limpios.** Los generadores de música necesitan decenas de miles de horas de música con licencia. La demanda de la RIAA contra Suno / Udio (2024) sacó esto a la luz.
- **Ética de la clonación de voz.** Una muestra de 3 segundos más un prompt de texto bastan para que VALL-E / XTTS / ElevenLabs clonen una voz. Todo modelo en producción necesita detección de abusos + listas de opt-out.

## Úsalo

| Tarea | Stack 2026 |
|------|------------|
| TTS comercial | ElevenLabs, OpenAI TTS o Azure Neural |
| Clonación de voz (consentimiento verificado) | XTTS v2 (abierto) o ElevenLabs Pro |
| Música de fondo, rápida | API de Stable Audio 2.5, Suno o Udio |
| Música con letra | Suno v4 o Udio v1.5 |
| Efectos de sonido / Foley | AudioCraft 2, ElevenLabs SFX o Stable Audio Open |
| Agente de voz en tiempo real | GPT-4o realtime o Gemini Live |
| Investigación musical con pesos abiertos | MusicGen 3.3B, Stable Audio Open 1.0, AudioLDM 2 |
| Doblaje / traducción | HeyGen, ElevenLabs Dubbing |

## Llévalo a producción

Guarda `outputs/skill-audio-brief.md`. La Skill toma un brief de audio (tarea, duración, estilo, voz, licencia) y produce: modelo + hosting, formato de prompt (etiquetas de género, descriptores de estilo, marcadores estructurales), cadena codec + generador + vocoder, protocolo de seed y plan de evaluación (MOS / puntuación CLAP / CER para TTS / A/B con usuarios).

## Ejercicios

1. **Fácil.** Ejecuta `code/main.py` y fija el estilo explícitamente. Verifica que las secuencias generadas coincidan con el patrón del estilo.
2. **Medio.** Añade la decodificación delayed parallel: simula 2 flujos de tokens que deben mantenerse desfasados 1 paso. Entrena un predictor conjunto.
3. **Difícil.** Usa HuggingFace transformers para ejecutar MusicGen-small en local. Genera un clip de 10 segundos con tres prompts distintos; haz una prueba A/B de adherencia al estilo.

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|-----------------|-----------------------|
| Codec | "Compresión neuronal" | Codificador / decodificador para audio; la salida típica son tokens a 50-75 Hz. |
| RVQ | "VQ residual" | Cascada de K cuantizadores; cada uno modela el residual del anterior. |
| Token | "Un símbolo del codec" | Índice discreto en un codebook; típicamente 1024 o 2048. |
| Delayed parallel | "Codebooks con desfase" | Emitir K flujos de tokens con desfases escalonados para reducir la longitud de la secuencia. |
| Flow matching | "La victoria de 2024 para el audio" | Alternativa a la difusión con trayectorias más rectas; muestreo más rápido. |
| Prompt de voz | "Muestra de 3 segundos" | Speaker embedding o prefijo de tokens que dirige la voz clonada. |
| Espectrograma de Mel | "El gráfico" | Espectrograma perceptual de magnitud logarítmica; lo usan muchos sistemas TTS. |
| Vocoder | "De Mel a onda" | Componente neuronal que convierte espectrogramas de Mel de nuevo en audio. |

## Nota de producción: el audio es un problema de streaming

El audio es la única modalidad de salida que los usuarios esperan recibir *a medida que se genera*, no todo de golpe. En términos de producción, esto significa que el TPOT importa (Time Per Output Token), porque la velocidad de escucha del usuario es el rendimiento objetivo — no su velocidad de lectura. Para audio de 16 kHz tokenizado a ~75 tokens/segundo (Encodec), el servidor debe generar ≥75 tokens/seg por usuario para que la reproducción sea fluida.

Dos consecuencias arquitectónicas:

- **Los modelos de audio con flow matching no pueden hacer streaming trivialmente.** Stable Audio 2.5 y AudioCraft 2 renderizan una longitud de clip fija en una sola pasada. Para hacer streaming, se divide el clip en fragmentos y se solapan los bordes — piensa en difusión con ventana deslizante — añadiendo 100-300 ms de sobrecarga de latencia frente a un modelo AR de codec.

Si el producto es "chat de voz en vivo" o "continuación de música en tiempo real", elige la vía AR de codec. Si es "renderizar un clip de 30 segundos al enviar", flow-matching gana en calidad y latencia total.

## Lecturas adicionales

- [Défossez et al. (2022). Encodec: High Fidelity Neural Audio Compression](https://arxiv.org/abs/2210.13438) — el codec de referencia.
- [Zeghidour et al. (2021). SoundStream](https://arxiv.org/abs/2107.03312) — el primer codec de audio neuronal ampliamente adoptado.
- [Kumar et al. (2023). High-Fidelity Audio Compression with Improved RVQGAN (DAC)](https://arxiv.org/abs/2306.06546) — DAC.
- [Wang et al. (2023). Neural Codec Language Models are Zero-Shot Text to Speech Synthesizers (VALL-E)](https://arxiv.org/abs/2301.02111) — VALL-E.
- [Copet et al. (2023). Simple and Controllable Music Generation (MusicGen)](https://arxiv.org/abs/2306.05284) — MusicGen.
- [Liu et al. (2023). AudioLDM 2: Learning Holistic Audio Generation with Self-supervised Pretraining](https://arxiv.org/abs/2308.05734) — AudioLDM 2.
- [Stability AI (2025). Stable Audio 2.5](https://stability.ai/news-updates/stability-ai-introduces-stable-audio-25-the-first-audio-model-built-for-enterprise-sound-production-at-scale) — text-to-music de 2025 con flow matching.