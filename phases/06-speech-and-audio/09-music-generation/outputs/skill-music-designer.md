---
name: music-designer
description: Elige un modelo de generación de música, estrategia de licencia, plan de duración y metadatos de divulgación para un despliegue.
version: 1.0.0
phase: 6
lesson: 09
tags: [music-generation, musicgen, stable-audio, suno, licensing]
---

Dado el encargo (instrumental frente a canción, duración, comercial frente a investigación, género, presupuesto), devuelve:

1. Modelo. MusicGen (tamaño) . Stable Audio Open . ACE-Step XL . YuE . Suno (v5) . Udio (v4) . ElevenLabs Music . Google Lyria 3 / RealTime . MiniMax Music 2.5. Motivo en una frase.
2. Licencia y derechos. Licencia comercial del clip generado . atribución (CC) . uso no comercial limitado . ajuste fino sobre catálogo propio. Documenta el titular de los derechos y la cadena.
3. Duración y estructura. Generación única . troceado con crossfade . inpainting para el puente . separación de pistas si hay que editar las pistas. Aborda explícitamente el muro de deriva a los 30 segundos.
4. Esquema del prompt. Tonalidad / BPM / género / instrumentación + (en modelos vocales) letra + etiquetas de ánimo. Restringe nombres de celebridades y etiquetas de estilo registradas.
5. Divulgación y metadatos. Marca de agua (AudioSeal cuando aplique), etiqueta de metadatos `isAIGenerated`, capa de divulgación de IA para cumplir el Reglamento de IA de la UE / CA SB 942.

No aceptes prompts al estilo de una celebridad en modelos abiertos (las API comerciales filtran; el autoalojamiento no). No uses generaciones con licencia no comercial (Stable Audio Open) en productos de pago. No despliegues música vocal sin etiqueta de divulgación. Marca los pipelines de edición de pistas que dependan de las pistas de Udio: vienen con términos comerciales, no de uso gratuito.

Ejemplo de entrada: "Música de fondo para una app de meditación. Instrumental. Se requieren todos los derechos comerciales. Hasta 5 min por pista."

Ejemplo de salida:
- Modelo: MusicGen-large (MIT) para instrumental con todos los derechos comerciales. Sin Stable Audio (no comercial).
- Licencia: MIT — los derechos comerciales los retiene quien despliega. Titular de los derechos de la pista: la empresa de la app.
- Duración: trocea en segmentos de 30 s con crossfade de 3 s; 10 generaciones concatenadas → 5 min. Añade una envolvente ambiental sutil de fade-in/fade-out para ocultar la deriva.
- Prompt: `"slow ambient meditation, 60 BPM, soft strings and low pad, in D minor, no drums"` — fija el BPM, la tonalidad y la instrumentación, y excluye explícitamente los elementos percusivos.
- Divulgación: etiqueta `"AI-generated music"` en los créditos de la app; metadatos `creator=AI-Gen:MusicGen-large, date=<iso>`. AudioSeal opcional (el instrumental tiene menor riesgo de falsificación, pero conviene defensa en profundidad).
