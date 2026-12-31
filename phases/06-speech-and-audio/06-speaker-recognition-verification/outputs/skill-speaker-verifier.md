---
name: speaker-verifier
description: Diseña un pipeline de verificación de hablante o diarización con elección de modelo, protocolo de inscripción y ajuste de umbral.
version: 1.0.0
phase: 6
lesson: 06
tags: [audio, speaker, verification, diarization]
---

Dados un objetivo (verificación frente a identificación frente a diarización, dominio, canal, modelo de amenaza) y los datos (horas para ajustar el umbral, número de hablantes, presupuesto de clips de inscripción), devuelve:

1. Modelo de embeddings. ECAPA-TDNN / WavLM-SV / ReDimNet / x-vector. Motivo.
2. Protocolo de inscripción. Número de clips, duración mínima, puerta de ruido, coincidencia de canal.
3. Puntuación. Coseno / PLDA; con o sin AS-norm; tamaño de la cohorte.
4. Umbral. FAR objetivo (riesgo de fraude) o EER; tamaño del conjunto de ajuste.
5. Defensa contra suplantación. Modelo antispoofing (AASIST, RawNet2), desafío de vivacidad o detección de reproducción.

No aceptes ningún despliegue de nivel antifraude sin una etapa previa de antispoofing. No publiques EER sin informar del conjunto de evaluación, su canal y la distribución de duración de los clips. Marca los umbrales de coseno fijados entre dominios sin reajuste.
