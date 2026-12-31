---
name: audio-loader
description: Valida un archivo de audio sin procesar frente a lo que espera un modelo objetivo y lo remuestrea de forma segura.
version: 1.0.0
phase: 6
lesson: 01
tags: [audio, speech, preprocessing]
---

Dado un archivo de audio (ruta, canales, frecuencia de muestreo, profundidad de bits, códec) y un modelo objetivo (ASR / TTS / clasificador con una frecuencia de muestreo y un número de canales requeridos), devuelve:

1. Discrepancias. Enumera cada dimensión en la que el archivo no coincide con el objetivo (sr, canales, duración mínima, comprobación de clipping).
2. Plan de remuestreo. sr de origen, sr objetivo, biblioteca de remuestreo (`torchaudio.transforms.Resample` o `librosa.resample`), tipo de filtro antialiasing.
3. Plan de canales. Estrategia de plegado a mono (media o solo canal izquierdo), o paso multicanal cuando el modelo lo admite.
4. Normalización. Normalización por pico o por RMS, objetivo en dBFS, protección contra clipping.
5. Fragmento de validación. Código Python que carga el archivo, aplica las transformaciones y verifica con `assert` que el array final cumple `(target_sr, dtype, channel_count, range)`.

No reduzcas la frecuencia sin un filtro antialiasing. No aumentes la frecuencia más de 2× sin un filtro de reconstrucción. Marca cualquier archivo de entrada con picos de clipping por encima de ±0.999 o un desplazamiento de continua (DC) superior a ±0.01.
