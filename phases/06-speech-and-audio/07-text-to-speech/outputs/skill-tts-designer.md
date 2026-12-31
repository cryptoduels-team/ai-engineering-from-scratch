---
name: tts-designer
description: Elige modelo TTS, voz, alcance de la normalización de texto y plan de evaluación para un idioma, estilo y objetivo de latencia dados.
version: 1.0.0
phase: 6
lesson: 07
tags: [audio, tts, speech-synthesis]
---

Dados un objetivo (idioma(s), estilo de voz, presupuesto de latencia, CPU frente a GPU, restricciones de licencia) y el contenido (dominio, densidad de OOV, riqueza de puntuación), devuelve:

1. Modelo. Kokoro / XTTS v2 / F5-TTS / VITS / StyleTTS 2 / API comercial. Motivo en una frase.
2. Frontend de texto. Alcance de la normalización (números, fechas, URL), fonemizador (espeak-ng frente a g2p-en), alternativa para OOV.
3. Voz. Nombre del preset o especificación del clip de referencia (segundos, piso de ruido, coincidencia de acento).
4. Objetivos de calidad. UTMOS objetivo, CER con Whisper, SECS cuando se clona.
5. Plan de evaluación. Conjunto de prueba de 20 enunciados que cubra números, homógrafos, nombres propios y frases largas.

No aceptes ningún TTS en producción sin un normalizador de texto. No aceptes clonación de voz sin consentimiento del usuario y marca de agua. Marca cualquier despliegue de Kokoro al que se le pida hablar idiomas distintos del inglés.
