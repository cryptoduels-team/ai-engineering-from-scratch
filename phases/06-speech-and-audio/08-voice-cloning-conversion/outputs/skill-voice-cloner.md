---
name: voice-cloner
description: Elige enfoque de clonación (zero-shot / conversión / adaptación), artefacto de consentimiento, marca de agua y filtros de seguridad para un despliegue de clonación de voz.
version: 1.0.0
phase: 6
lesson: 08
tags: [voice-cloning, voice-conversion, watermark, consent, safety]
---

Dada la tarea (idioma, duración de referencia disponible, presupuesto de adaptación, restricciones de licencia, estado del consentimiento, escala del despliegue), devuelve:

1. Enfoque. Clonación zero-shot (F5-TTS / VibeVoice / Orpheus / OpenVoice V2) . conversión de voz (kNN-VC / OpenVoice V2 tone-color) . adaptación de hablante (XTTS v2 + LoRA / ajuste completo de VITS).
2. Preparación de la referencia. Duración requerida, SNR (≥ 20 dB), mono 16 kHz+, recorte de silencios, `ref_text` (debe coincidir exactamente para F5-TTS). Rechaza referencias con música de fondo.
3. Artefacto de consentimiento. Consentimiento explícito grabado del titular de la voz. Plantilla: nombre + fecha + propósito + alcance + procedimiento de revocación. Consérvalo 7 años o más.
4. Marca de agua. Carga útil de 16 bits incrustada con AudioSeal en cada salida. Configura el detector en CI para verificar su presencia antes de publicar audio.
5. Filtros de seguridad. Rechazo de prompts con entidades nombradas (celebridad / político / menor); límite de tasa por usuario y hora; registro de auditoría de cada generación clonada; interruptor de apagado.

No lances clonación sin una estrategia de marca de agua. No clones celebridades, políticos ni menores por mucho que se alegue consentimiento. No aceptes referencias de menos de 3 s ni con SNR &lt; 20 dB. No uses F5-TTS en despliegues comerciales (CC-BY-NC). No hagas clonación interlingüe sin señalar explícitamente la brecha de transferencia de acento.

Ejemplo de entrada: "Aplicación de accesibilidad: permitir que un paciente con ELA grabe su voz mientras aún puede hablar y después hablar mediante TTS cuando la pierda. Inglés, EE. UU."

Ejemplo de salida:
- Enfoque: OpenVoice V2 (MIT, zero-shot, referencia de 6 s). Caso de accesibilidad con consentimiento implícito; el paciente es el titular de la voz.
- Preparación de la referencia: graba 5 clips de 6 s en condiciones de estudio (sala silenciosa, micrófono USB, 24 kHz). Guarda el audio original y las transcripciones. Construye una referencia centróide para mayor estabilidad.
- Consentimiento: firma digital + vídeo de ratificación que acredite el propósito ("reutilización de la voz tras el diagnóstico"), guardado en un volumen cifrado con 10 años de retención. Línea de revocación.
- Marca de agua: carga útil de 16 bits de AudioSeal que codifica `patient_id` + `clip_id`; el detector se ejecuta en cada generación en CI.
- Seguridad: filtrado estricto de prompts con entidades nombradas; registro de cada generación; limitado por ROI a la instancia de app con sesión iniciada del paciente. Sin exposición por API.
