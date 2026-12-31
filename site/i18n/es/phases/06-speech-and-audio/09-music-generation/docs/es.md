# Generación de música — MusicGen, Stable Audio, Suno y el terremoto de las licencias

> Generación de música en 2026: Suno v5 y Udio v4 dominan lo comercial; MusicGen, Stable Audio Open y ACE-Step lideran el open-source. El problema técnico está mayormente resuelto. El problema legal (el acuerdo de Warner Music por $500M, el acuerdo con UMG) reconfiguró el campo en 2025-2026.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 6 · 02 (Espectrogramas), Fase 4 · 10 (Modelos de difusión)
**Tiempo:** ~75 minutos

## El problema

Texto → un clip musical de 30 segundos a 4 minutos, con letra, voces y estructura. Tres subproblemas:

1. **Generación instrumental.** Texto como "batería lo-fi hip-hop con teclas cálidas" → audio. MusicGen, Stable Audio, AudioLDM.
2. **Generación de canciones (con voces + letra).** "Canción country sobre noches lluviosas de Texas" → canción completa. Suno, Udio, YuE, ACE-Step.
3. **Condicional / controlable.** Extender un clip existente, regenerar un puente, cambiar de género, separar stems o hacer inpainting. El inpainting + separación de stems de Udio es la función a igualar en 2026.

## El concepto

![Generación musical: modelos de lenguaje con tokens frente a difusión y panorama de modelos de 2026](../assets/music-generation.svg)

### LM de tokens sobre tokens de códec neuronal

El **MusicGen** de Meta (2023, MIT) y muchos derivados: se condiciona con embeddings de texto/melodía, predice de forma autorregresiva tokens de EnCodec (32 kHz, 4 codebooks) y decodifica con EnCodec. De 300M a 3.3B de parámetros. Baseline sólido; le cuesta pasar de 30 segundos.

**ACE-Step** (open-source, XL de 4B liberado en abril de 2026) extiende esto a la generación de canciones completas condicionadas por letra. Lo más parecido a Suno que tiene la comunidad abierta.

### Difusión sobre mels o latentes

**Stable Audio (2023)** y **Stable Audio Open (2024)**: difusión latente sobre audio comprimido. Sobresale en bucles musicales, diseño de sonido y texturas ambientales. No es tan bueno en canciones completas estructuradas.

**AudioLDM / AudioLDM2**: texto a audio mediante difusión latente estilo T2I, generalizada a música, efectos de sonido y habla.

### Híbrido (producción) — Suno, Udio, Lyria

Pesos cerrados. Probablemente un LM de códec autorregresivo + un vocoder basado en difusión con cabezas especializadas para voz / batería / melodía. Suno v5 (2026) es el líder de calidad con ELO 1293. Udio v4 añade inpainting + separación de stems (bajo, batería y voces como descargas separadas).

### Evaluación

- **FAD (Fréchet Audio Distance).** Distancia a nivel de embeddings entre las distribuciones de audio generado y real usando características de VGGish o PANNs. Menor es mejor. MusicGen small: 4.5 de FAD en MusicCaps; SOTA ~3.0.
- **Musicalidad (subjetiva).** Preferencia humana. Suno v5 lidera con ELO 1293.
- **Alineación texto-audio.** Puntuación CLAP entre prompt y salida.
- **Artefactos de musicalidad.** Transiciones fuera de tempo, deriva en las frases vocales, pérdida de estructura más allá de 30 s.

## Mapa de modelos de 2026

| Modelo | Parámetros | Duración | Voces | Licencia |
|-------|--------|--------|--------|---------|
| MusicGen-large | 3.3B | 30 s | no | MIT |
| Stable Audio Open | 1.2B | 47 s | no | Stability no comercial |
| ACE-Step XL (abr 2026) | 4B | &gt; 2 min | sí | Apache-2.0 |
| YuE | 7B | &gt; 2 min | sí, multilingüe | Apache-2.0 |
| Suno v5 (cerrado) | ? | 4 min | sí, ELO 1293 | comercial |
| Udio v4 (cerrado) | ? | 4 min | sí + stems | comercial |
| Google Lyria 3 (cerrado) | ? | tiempo real | sí | comercial |
| MiniMax Music 2.5 | ? | 4 min | sí | API comercial |

## El panorama legal (2025-2026)

- **Acuerdo Warner Music vs Suno.** $500M. WMG ahora tiene supervisión sobre la semejanza con IA, los derechos musicales y las pistas generadas por usuarios en Suno. Acuerdo similar de UMG sobre Udio.
- **EU AI Act** + **California SB 942**: la música generada por IA debe declararse.
- **Riffusion / MusicGen**, bajo MIT, no arrastran cargas de cumplimiento, pero tampoco tienen voces comerciales.

Patrones seguros para producción:

1. Generar solo instrumental (MusicGen, Stable Audio Open, salidas MIT/CC0).
2. Usar APIs comerciales (Suno, Udio, ElevenLabs Music) con licencia por generación.
3. Entrenar sobre un catálogo propio o con licencia (la mayoría de las empresas acaba aquí).
4. Etiquetar las generaciones con marcas de agua + metadatos.

```figure
sp-codec-tokens
```

## Constrúyelo

### Paso 1: generar con MusicGen

```python
from audiocraft.models import MusicGen
import torchaudio

model = MusicGen.get_pretrained("facebook/musicgen-small")
model.set_generation_params(duration=10)
wav = model.generate(["upbeat synthwave with driving drums, 128 BPM"])
torchaudio.save("out.wav", wav[0].cpu(), 32000)
```

Tres tamaños: `small` (300M, rápido), `medium` (1.5B), `large` (3.3B). El pequeño basta para saber si "la idea funciona".

### Paso 2: condicionamiento por melodía

```python
melody, sr = torchaudio.load("humming.wav")
wav = model.generate_with_chroma(
    ["jazz piano cover"],
    melody.squeeze(),
    sr,
)
```

MusicGen-melody toma un cromagrama y conserva la melodía mientras cambia el timbre. Útil para "dame esta melodía como cuarteto de cuerdas".

### Paso 3: evaluación con FAD

```python
from frechet_audio_distance import FrechetAudioDistance
fad = FrechetAudioDistance()

fad.get_fad_score("generated_folder/", "reference_folder/")
```

Calcula la distancia entre embeddings de VGGish. Útil para tests de regresión a nivel de género; no es sustituto de oyentes humanos.

### Paso 4: integración en el flujo de trabajo LLM-música

Combínalo con las ideas de las lecciones 7-8:

```python
prompt = "Write a 30-second jazz loop. Describe the drums, bass, and piano voicing."
description = llm.complete(prompt)
music = musicgen.generate([description], duration=30)
```

## Úsalo

| Objetivo | Stack |
|------|-------|
| Diseño de sonido instrumental | Stable Audio Open |
| Música para juegos / adaptativa | Google Lyria RealTime (cerrado) |
| Canciones completas con voces (comercial) | Suno v5 o Udio v4 con licencia explícita |
| Canciones completas con voces (abierto) | ACE-Step XL o YuE |
| Jingle publicitario corto | MusicGen condicionado por melodía a partir de una referencia tarareada |
| Fondo para videoclips musicales | MusicGen + Stable Video Diffusion |

## Errores que siguen llegando a producción en 2026

- **Prompts de blanqueo de copyright.** "Canción al estilo de Taylor Swift" — los Suno/Udio comerciales ahora filtran esto; los modelos abiertos no. Añade tu propia lista de filtros.
- **Repetición / deriva más allá de 30 s.** Los modelos AR entran en bucle. Haz crossfade de varias generaciones o usa ACE-Step para coherencia estructural.
- **Deriva de tempo.** Los modelos se desvían del BPM. Usa etiquetas de BPM en el prompt y filtra a posteriori con el `beat_track` de librosa.
- **Inteligibilidad vocal.** Suno es excelente; los modelos abiertos suelen ser confusos con las palabras. Si la letra importa, usa una API comercial o haz un ajuste fino.
- **Salida mono.** Los modelos abiertos generan mono o falso estéreo. Mejórala con una reconstrucción estéreo adecuada (ezst, la difusión estéreo de Cartesia).

## Publícalo

Guarda como `outputs/skill-music-designer.md`. Elige modelo, estrategia de licencias, plan de duración / estructura y metadatos de divulgación para un despliegue de generación musical.

## Ejercicios

1. **Fácil.** Ejecuta `code/main.py`. Produce una progresión de acordes "generativa" + patrón de batería en símbolos ASCII — una caricatura de la generación musical. Reprodúcela con cualquier renderizador MIDI si quieres.
2. **Medio.** Instala `audiocraft`, genera clips de 10 segundos con 4 prompts de género usando MusicGen-small y mide el FAD contra un conjunto de géneros de referencia.
3. **Difícil.** Con ACE-Step (o MusicGen-melody), genera tres variaciones de la misma melodía con prompts de timbre distintos. Calcula la similitud CLAP respecto al prompt para verificar la alineación.

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|-----------------|-----------------------|
| FAD | FID de audio | Distancia de Fréchet entre distribuciones de embeddings de real vs generado. |
| Cromagrama | Melodía como alturas | Vector por frame de 12 dimensiones; entrada del condicionamiento por melodía. |
| Stems | Pistas de instrumentos | Bajo / batería / voces / melodía separados como WAV. |
| Inpainting | Regenerar una sección | Enmascarar una ventana temporal; el modelo regenera solo eso. |
| CLAP | CLIP de texto-audio | Embedding audio-texto contrastivo; evalúa la alineación texto-audio. |
| EnCodec | Códec de música | Códec neuronal de Meta usado por MusicGen; 32 kHz, 4 codebooks. |

## Lecturas adicionales

- [Copet et al. (2023). MusicGen](https://arxiv.org/abs/2306.05284) — el benchmark autorregresivo abierto.
- [Evans et al. (2024). Stable Audio Open](https://arxiv.org/abs/2407.14358) — la opción por defecto para diseño de sonido.
- [ACE-Step](https://github.com/ace-step/ACE-Step) — generador abierto de canciones completas de 4B, abril de 2026.
- [Documentación de la plataforma Suno v5](https://suno.com) — el líder comercial en calidad.
- [AudioLDM2](https://arxiv.org/abs/2308.05734) — difusión latente para música + efectos de sonido.
- [Cobertura del acuerdo WMG-Suno](https://www.musicbusinessworldwide.com/warner-music-group-settles-with-suno-strikes-first-of-its-kind-deal-with-ai-song-generator/) — precedente de noviembre de 2025.