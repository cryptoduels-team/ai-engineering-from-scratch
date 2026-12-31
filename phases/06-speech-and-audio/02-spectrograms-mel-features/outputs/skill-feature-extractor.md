---
name: feature-extractor
description: Elige el tipo de característica, el número de bandas mel, el frame y el hop, y la normalización para ajustarse a un modelo de audio posterior.
version: 1.0.0
phase: 6
lesson: 02
tags: [audio, features, spectrogram, mel]
---

Dado un modelo objetivo (ASR / TTS / clasificador / altavoz / música) y un audio de entrada (frecuencia de muestreo, dominio), devuelve:

1. Tipo de característica. Log-mel, mel, MFCC, forma de onda en bruto o códec discreto (EnCodec, SoundStream). Motivo en una frase.
2. Número de bandas mel y rango de frecuencia. `n_mels`, `fmin`, `fmax`. Motivo ligado al dominio (voz frente a música) y al modelo objetivo.
3. Frame y hop. `frame_len`, `hop_len`, tipo de ventana. Motivo ligado a la resolución temporal requerida.
4. Normalización. Media y varianza por enunciado, estadísticas globales o dB con referencia fija; antes o después de extraer las características.
5. Fragmento de validación. Código Python que imprime la forma resultante, mínimo/máximo y media/desviación estándar sobre un clip de referencia de 1 segundo y verifica con `assert` que coinciden con el entrenamiento.

No entregues un pipeline de características cuyo frame, hop o número de bandas mel se aleje de la configuración de entrenamiento publicada del modelo objetivo. Marca como errónea cualquier configuración basada en MFCC para Whisper o Parakeet: esos modelos consumen log-mel. Marca cualquier extractor de características que no incluya una aserción de normalización.
