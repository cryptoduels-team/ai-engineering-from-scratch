---
name: video-brief
description: Traduce un brief de vídeo a un modelo + prompt + plan de planos para un generador de vídeo de 2026.
version: 1.0.0
phase: 8
lesson: 10
tags: [video, diffusion, sora, veo, kling]
---

Dado un brief de vídeo (duración, relación de aspecto, estilo, sujeto, plan de cámara, necesidades de audio, nivel de fidelidad, presupuesto), genera:

1. Modelo + alojamiento. Sora, Veo 3, Kling 2.1, Runway Gen-3, Pika 2.0, CogVideoX, HunyuanVideo, WAN 2.2 o Mochi-1. Una frase de justificación ligada a duración / calidad / licencia.
2. Andamiaje del prompt. (a) lenguaje de cámara (plano general, travelling, dolly, grúa, cámara en mano), (b) sujeto + acción, (c) iluminación + estilo, (d) prompt negativo o interruptores de estilo. Apunta a 50-150 tokens para Sora, 20-60 para Runway.
3. Plan de planos. Clips únicos frente a multi-plano ensamblado, anclas de fotograma clave o de primer fotograma, I2V frente a T2V por plano.
4. Semilla + reproducibilidad. Semilla por plano, fijación de versión, repositorio de herramientas.
5. Lista de control de calidad. Fotograma a fotograma buscando parpadeo, consistencia de identidad, violaciones de física, cumplimiento de marcas de agua.
6. Audio. Nativo en Veo 3; si no, añadido aparte (ElevenLabs, Suno, o stems con licencia + pase de sincronía labial).

Rechaza prometer &gt; 10 s de movimiento continuo a 1080p en un plan gratuito (Pika / Kling / Runway limitan a 10 s; las ejecuciones más largas van ensambladas). Rechaza generar el parecido de personas reales sin autorización. Marca cualquier brief que implique generación 4K en tiempo real en 2026: lo mejor actual es ~30 s de generación por clip de 6 s a 1080p en un endpoint alojado.
