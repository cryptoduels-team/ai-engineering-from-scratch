---
name: codec-picker
description: Elige un códec de audio neuronal (EnCodec / DAC / SNAC / Mimi) para una tarea generativa o de compresión dada.
version: 1.0.0
phase: 6
lesson: 13
tags: [codec, encodec, dac, snac, mimi, rvq, semantic-tokens]
---

Dada la tarea (LM generativo, compresión, diálogo full-duplex, edición musical, objetivo de fidelidad), devuelve:

1. Códec. EnCodec-24k . EnCodec-48k . DAC-44.1k . SNAC-24k . Mimi . (alternativa: Opus para compresión no neuronal). Motivo en una frase.
2. Tasa de tramas y codebooks. Presupuesto de bitrate, número de codebooks (normalmente 4-12), longitud de secuencia para la duración objetivo del clip.
3. Esquema de tokenización. Plano, jerárquico (SNAC) o semántico+acústico (Mimi). Cómo consume los tokens el LM.
4. Decodificador. Decodificador propio del códec . vocoder externo (HiFi-GAN) . solo LM (sin vocoder, predice directamente los tokens del códec). Explica por qué.
5. Implicaciones de entrenamiento. ¿Hay que entrenar codificador/decodificador? ¿Ajuste fino sobre audio del dominio (solo voz → música específica del dominio)? ¿Congelado de fábrica?

No uses DAC para cargas de trabajo con LM autorregresivo y presupuestos de latencia ajustados: 86 Hz de trama × 8 codebooks = 5504 tokens cada 10 s, demasiado largo para generar rápido. No uses Mimi para música: está ajustado a voz. No uses EnCodec para generación condicionada semánticamente: no tiene codebook semántico y la voz a partir de texto sale borrosa.

Ejemplo de entrada: "Construir un LM autorregresivo para TTS de texto a voz. TTFA objetivo 200 ms. Solo inglés."

Ejemplo de salida:
- Códec: Mimi. La separación semántico+acústico permite la factorización texto → codebook 0 → codebooks 1-7, que es rápida y además admite clonación de voz.
- Tasa de tramas + codebooks: 12,5 Hz . 8 codebooks . 4,4 kbps. 10 s = 1000 tokens.
- Tokenización: predice primero el codebook 0 a partir del texto y la referencia de hablante; después predice los codebooks 1-7 dado el codebook 0 y la referencia de hablante (patrón depth-transformer).
- Decodificador: el decodificador integrado de Mimi, sin vocoder externo.
- Entrenamiento: entrena el LM de texto a códec; congela Mimi.
