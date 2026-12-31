# Códecs neuronales de audio — EnCodec, SNAC, Mimi, DAC y la división semántico-acústica

> La generación de audio en 2026 consiste casi por completo en tokens. EnCodec, SNAC, Mimi y DAC convierten formas de onda continuas en secuencias discretas que un transformer puede predecir. La división de tokens semántico vs. acústico — el primer codebook como semántico, el resto como acústicos — es el cambio arquitectónico más importante para el audio desde el Transformer.

**Tipo:** Aprender
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 6 · 02 (Espectrogramas), Fase 10 · 11 (Cuantización), Fase 5 · 19 (Tokenización de subpalabras)
**Tiempo:** ~60 minutos

## El problema

Los modelos de lenguaje trabajan sobre tokens discretos. El audio es continuo. Si quieres un modelo de tipo LLM para voz / música — MusicGen, Moshi, Sesame CSM, VibeVoice, Orpheus — primero necesitas un **códec de audio neuronal**: un codificador entrenado que discretiza el audio en un vocabulario pequeño de tokens, y un decodificador correspondiente que reconstruye la forma de onda.

Han surgido dos familias:

1. **Códecs centrados en la reconstrucción** — EnCodec, DAC. Optimizan la calidad perceptual del audio. Sus tokens son "acústicos" — capturan todo, incluida la identidad del hablante, el timbre y el ruido de fondo.
2. **Códecs centrados en la semántica** — Mimi (Kyutai), SpeechTokenizer. Fuerzan al primer codebook a codificar contenido lingüístico / fonético (a menudo mediante destilación desde WavLM). Los codebooks posteriores son detalle acústico.

La idea clave de 2024-2026: **un códec puramente reconstructivo produce voz borrosa cuando intentas generar a partir de texto.** El LLM sobre tokens del códec tiene que aprender tanto la estructura del lenguaje COMO la estructura acústica en el mismo codebook, lo cual no escala. Separarlas — codebook semántico 0, codebooks acústicos 1-N — es lo que hace que Moshi y Sesame CSM funcionen.

## El concepto

![Cuatro códecs: EnCodec, DAC, SNAC multiescala y Mimi con información semántica y acústica](../assets/codec-comparison.svg)

### El truco central: Cuantización Vectorial Residual (RVQ)

En lugar de un único codebook grande (que necesitaría millones de códigos para buena calidad), todos los códecs de audio modernos usan **RVQ**: una cascada de codebooks pequeños. El primer codebook cuantiza la salida del codificador; el segundo cuantiza el residuo; etc. Cada codebook tiene 1024 códigos. 8 codebooks = vocabulario efectivo de $1024^8 = 10^{24}$.

En tiempo de inferencia, el decodificador suma todos los códigos elegidos por frame para reconstruir.

### Los cuatro códecs que importan en 2026

**EnCodec (Meta, 2022).** La línea base. Codificador-decodificador sobre la forma de onda, cuello de botella RVQ. 24 kHz, hasta 32 codebooks posibles, 4 codebooks por defecto @ 1.5 kbps. Usa la arquitectura `1D conv + transformer + 1D conv`. Usado por MusicGen.

**DAC (Descript, 2023).** RVQ con codebooks normalizados en L2, funciones de activación periódicas y pérdidas mejoradas. La mayor fidelidad de reconstrucción de cualquier códec abierto — a veces indistinguible de la voz original con 12 codebooks. Banda completa a 44.1 kHz.

**SNAC (Hubert Siuzdak, 2024).** RVQ multi-escala — los codebooks gruesos operan a un frame rate más bajo que los finos. En la práctica, modela el audio jerárquicamente: un "sketch" grueso a ~12 Hz más detalle a 50 Hz. Usado por Orpheus-3B porque la estructura jerárquica se mapea bien a la generación basada en LM.

**Mimi (Kyutai, 2024).** El que cambia las reglas en 2026. Frame rate de 12.5 Hz (extremadamente bajo), 8 codebooks @ 4.4 kbps. El codebook 0 está **destilado desde WavLM** — entrenado para predecir las características de contenido del habla de WavLM. Los codebooks 1-7 son residuos acústicos. Esta división es la que impulsa a Moshi (Lección 15) y a Sesame CSM.

### Los frame rates importan para el modelado de lenguaje

Frame rate más bajo = secuencia más corta = LM más rápido.

| Códec | Frame rate | 1 s = N frames | Útil para |
|-------|-----------|----------------|---------|
| EnCodec-24k | 75 Hz | 75 | música, audio general |
| DAC-44.1k | 86 Hz | 86 | música de alta fidelidad |
| SNAC-24k (grueso) | ~12 Hz | 12 | eficiente para AR-LM |
| Mimi | 12.5 Hz | 12.5 | habla en streaming |

A 12.5 Hz, un enunciado de 10 segundos son solo 125 frames de códec — un transformer puede predecirlos fácilmente.

### Tokens semánticos vs. acústicos

```
frame_t → [semantic_token_t, acoustic_token_0_t, acoustic_token_1_t, ..., acoustic_token_6_t]
```

- **Token semántico (codebook 0 en Mimi).** Codifica lo que se dijo — fonemas, palabras, contenido. Destilado desde WavLM mediante una pérdida de predicción auxiliar.
- **Tokens acústicos (codebooks 1-7).** Codifican timbre, identidad del hablante, prosodia, ruido de fondo y detalle fino.

Un LM AR predice primero el token semántico (condicionado al texto) y luego predice los tokens acústicos (condicionados a lo semántico + una referencia del hablante). Esta factorización es la razón por la que el TTS moderno puede clonar voces zero-shot: el modelo semántico se encarga del contenido; el modelo acústico, del timbre.

### Calidad de reconstrucción en 2026 (bits por segundo; menor bitrate es mejor)

| Códec | Bitrate | PESQ | ViSQOL |
|-------|---------|------|--------|
| Opus-20kbps | 20 kbps | 4.0 | 4.3 |
| EnCodec-6kbps | 6 kbps | 3.2 | 3.8 |
| DAC-6kbps | 6 kbps | 3.5 | 4.0 |
| SNAC-3kbps | 3 kbps | 3.3 | 3.8 |
| Mimi-4.4kbps | 4.4 kbps | 3.1 | 3.7 |

Los códecs tradicionales como Opus siguen ganando por bit en calidad perceptual. Los códecs neuronales ganan en **tokens discretos** (que Opus no produce) y en **calidad de modelo generativo** (lo que el LM puede hacer con esos tokens).

```figure
rvq-codec-cascade
```

## Constrúyelo

### Paso 1: codificar con EnCodec

```python
from encodec import EncodecModel
import torch

model = EncodecModel.encodec_model_24khz()
model.set_target_bandwidth(6.0)  # kbps

wav = torch.randn(1, 1, 24000)
with torch.no_grad():
    encoded = model.encode(wav)
codes, scale = encoded[0]
# codes: (1, n_codebooks, n_frames), dtype=int64
```

`n_codebooks=8` a 6 kbps. Cada código va de 0 a 1023 (10 bits).

### Paso 2: decodificar y medir la reconstrucción

```python
with torch.no_grad():
    wav_recon = model.decode([(codes, scale)])

from torchaudio.functional import compute_deltas
import torch.nn.functional as F

mse = F.mse_loss(wav_recon[:, :, :wav.shape[-1]], wav).item()
```

### Paso 3: la división semántico-acústica (estilo Mimi)

```python
from moshi.models import loaders
mimi = loaders.get_mimi()

with torch.no_grad():
    codes = mimi.encode(wav)  # forma (1, 8, frames@12.5Hz)

semantic = codes[:, 0]
acoustic = codes[:, 1:]
```

El codebook semántico 0 está alineado con WavLM. Puedes entrenar un transformer de texto a semántica — un vocabulario mucho más pequeño que ir directamente a audio. Después, un decodificador independiente de acústica a forma de onda se condiciona con una referencia del hablante.

### Paso 4: por qué funciona un LM AR sobre tokens de códec

Para un clip de voz de 10 s con Mimi a 12.5 Hz × 8 codebooks:

```math
N_{\text{tokens}} = 10 \times 12.5 \times 8 = 1000 \text{ tokens}
```

1000 tokens es un contexto trivial para un transformer. Un transformer de 256M de parámetros puede generar 10 segundos de voz en milisegundos en una GPU moderna.

## Úsalo

Mapea problema → códec:

| Tarea | Códec |
|------|-------|
| Generación general de música | EnCodec-24k |
| Reconstrucción de máxima fidelidad | DAC-44.1k |
| LM AR sobre voz (TTS) | SNAC o Mimi |
| Voz full-duplex en streaming | Mimi (12.5 Hz) |
| Biblioteca de efectos de sonido con texto | EnCodec + condicionamiento T5 |
| Edición de audio de grano fino | DAC + inpainting |

Regla general: **si construyes un modelo generativo, empieza con Mimi o SNAC. Si construyes un pipeline de compresión, usa Opus.**

## Errores comunes

- **Demasiados codebooks.** Añadir codebooks aumenta la fidelidad linealmente, pero la longitud de secuencia del LM también crece linealmente. Detente en 8-12.
- **Desajuste de frame rate.** Entrenar un LM con Mimi a 12.5 Hz y luego hacer un ajuste fino con EnCodec a 50 Hz falla en silencio.
- **Asumir que todos los codebooks son iguales.** En Mimi, el codebook 0 lleva el contenido; perderlo destruye la inteligibilidad. Perder el codebook 7 apenas se nota.
- **Usar la calidad de reconstrucción como única métrica.** Un códec puede tener una reconstrucción excelente pero ser inútil para generación basada en LM si la estructura semántica es mala.

## Lánzalo

Guarda como `outputs/skill-codec-picker.md`. Elige un códec para una tarea generativa o de compresión concreta.

## Ejercicios

1. **Fácil.** Ejecuta `code/main.py`. Implementa un cuantizador escalar + residual de juguete y mide el error de reconstrucción a medida que añades codebooks.
2. **Medio.** Instala `encodec` y compara 1, 4, 8, 32 codebooks en un clip de voz reservado. Grafica PESQ o MSE frente al bitrate.
3. **Difícil.** Carga Mimi. Codifica un clip. Reemplaza el codebook 0 con enteros aleatorios; decodifica. Luego reemplaza el codebook 7 de la misma forma. Compara las dos corrupciones — la corrupción del codebook 0 debería destruir la inteligibilidad; la del codebook 7 apenas debería cambiar nada.

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|-----------------|-----------------------|
| RVQ | Cuantización residual | Cascada de codebooks pequeños; cada uno cuantiza el residuo anterior. |
| Frame rate | Velocidad del códec | Cuántos frames de tokens por segundo. Menor = LM más rápido. |
| Semantic codebook | Codebook 0 (Mimi) | Codebook destilado de características SSL; codifica contenido. |
| Acoustic codebooks | Todo lo demás | Timbre, prosodia, ruido, detalle fino. |
| PESQ / ViSQOL | Calidad perceptual | Métricas objetivas que se correlacionan con el MOS. |
| EnCodec | Códec de Meta | La línea base RVQ; usado por MusicGen. |
| Mimi | Códec de Kyutai | Frame rate de 12.5 Hz; división semántico-acústica; impulsa Moshi. |

## Lecturas adicionales

- [Défossez et al. (2023). EnCodec](https://arxiv.org/abs/2210.13438) — la línea base RVQ.
- [Kumar et al. (2023). Descript Audio Codec (DAC)](https://arxiv.org/abs/2306.06546) — el de mayor fidelidad entre los abiertos.
- [Siuzdak (2024). SNAC](https://arxiv.org/abs/2410.14411) — RVQ multi-escala.
- [Kyutai (2024). Códec Mimi](https://kyutai.org/codec-explainer) — división semántico-acústica, destilación desde WavLM.
- [Borsos et al. (2023). AudioLM](https://arxiv.org/abs/2209.03143) — el paradigma semántico/acústico de dos etapas.
- [Zeghidour et al. (2021). SoundStream](https://arxiv.org/abs/2107.03312) — el códec RVQ original con soporte de streaming.