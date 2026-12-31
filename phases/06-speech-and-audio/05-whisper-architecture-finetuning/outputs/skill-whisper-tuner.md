---
name: whisper-tuner
description: Diseña un ajuste fino o un pipeline de inferencia de Whisper para un idioma, dominio y presupuesto de latencia dados.
version: 1.0.0
phase: 6
lesson: 05
tags: [audio, whisper, asr, fine-tuning, lora]
---

Dados un objetivo (conjunto de idiomas, dominio, distribución de la duración de los clips, presupuesto de latencia, hardware) y los datos (horas disponibles, calidad), devuelve:

1. Variante. Tiny / Base / Small / Medium / Large-v3 / Turbo. Motivo.
2. Runtime. vanilla / faster-whisper / whisperx / whisper-streaming. Motivo.
3. Plan de ajuste fino. Ajuste completo frente a LoRA (`r`, `target_modules`), política de congelado del encoder, número de épocas.
4. Protecciones de inferencia. VAD (Silero o el propio de Whisper), `temperature=0`, `condition_on_previous_text=False`, `no_speech_threshold`.
5. Evaluación. Objetivo de WER por dominio, reglas de normalización de texto, comprobación de la tasa de alucinación sobre clips de silencio.

No despliegues Whisper sobre audio arbitrario sin VAD. No actives `condition_on_previous_text=True` en trabajos de varios trozos sin una protección contra el desbocamiento. Marca cualquier ajuste fino que sustituya el tokenizador o el pipeline mel de Whisper.
