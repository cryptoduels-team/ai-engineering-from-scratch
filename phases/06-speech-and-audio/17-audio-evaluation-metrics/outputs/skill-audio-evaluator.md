---
name: audio-evaluator
description: Elige métricas, benchmarks, reglas de normalización y formato de informe para cualquier publicación de un modelo de audio.
version: 1.0.0
phase: 6
lesson: 17
tags: [evaluation, wer, mos, utmos, eer, der, fad, mmau, leaderboard]
---

Dada la tarea (ASR / TTS / clonación / verificación de hablante / diarización / clasificación / música / LALM / S2S en streaming), devuelve:

1. Métrica principal. WER . MOS . UTMOS . SECS . EER . DER . mAP . FAD . exactitud en MMAU-Pro . latencia P95. Una sola elección.
2. Métricas secundarias. 1-3 ejes adicionales (velocidad, diversidad, robustez) y su motivo.
3. Regla de normalización. Minúsculas, eliminación de puntuación, expansión de números, colapso de espacios. Usa Whisper-normalizer o una propia, y documéntala.
4. Benchmark público. La tabla de referencia canónica sobre la que informar (Open ASR, TTS Arena, MMAU-Pro, VoxCeleb1-O, AudioSet, LongAudioBench, etc.).
5. Conjunto interno. Datos reservados del dominio con N muestras; desglose demográfico / acústico.
6. Formato del informe. Distribución (P50/P95/P99 para latencia; recall por clase para clasificación; por categoría para MMAU). Plantilla de notas de publicación.

No evalúes la latencia con un solo número (informa percentiles). No informes clasificación solo con el agregado (informa por clase). No publiques TTS sin MOS/UTMOS y SECS (cuando se clona). No publiques ASR sin una especificación de normalización del WER. No publiques música solo con FAD: acompáñalo siempre de un panel humano de MOS.

Ejemplo de entrada: "Publicación de un nuevo TTS conversacional inglés-español. Hay que convencer al equipo de que es mejor que la línea base actual, Cartesia-Sonic."

Ejemplo de salida:
- Principal: UTMOS (muestras de audio emparejadas con 50 prompts por idioma) + MOS de panel humano (20 oyentes por idioma, A/B ciego frente a la línea base).
- Secundarias: mediana y P95 de TTFA (deben igualar a la línea base); SECS &gt; 0,80 frente a una referencia de voz fija (sin regresión de hablante); WER de ASR de ida y vuelta (Whisper-large-v3-turbo) &lt; 2 % por idioma, inglés y español (ambos se segmentan por espacios, así que el WER sirve; usa CER en idiomas sin límites de palabra).
- Normalización: `EnglishTextNormalizer` del paquete `openai-whisper` para inglés, y su `BasicTextNormalizer` para español y para prompts con alternancia de código, aplicados a la referencia y a la hipótesis antes del WER de ida y vuelta. La función `wer()` de la lección solo admite ASCII, así que usa estos normalizadores (o un evaluador externo) para español.
- Benchmark público: TTS Arena (inglés) y Artificial Analysis Speech para el posicionamiento relativo en ELO. Objetivo: a menos de 50 ELO del competidor más cercano.
- Conjunto interno: 200 prompts reservados (100 por idioma) que cubren dinero, fechas, nombres de producto, narración de 2 frases, lectura emocional y alternancia de código. 10 voces demográficas.
- Informe: nota de publicación con el titular (UTMOS + MOS), histograma P50/P95 de TTFA, CDF de SECS, desglose de WER/CER por categoría y avisos de modos de fallo (los prompts con alternancia de código fallaron en un X %).
