---
name: duplex-pipeline
description: Elige arquitectura full-duplex (Moshi) frente a pipeline (VAD + STT + LLM + TTS) para una carga de trabajo de agente de voz.
version: 1.0.0
phase: 6
lesson: 15
tags: [moshi, hibiki, full-duplex, voice-agent, streaming]
---

Dada la carga de trabajo (objetivo de latencia, necesidad de llamadas a herramientas, cobertura de idiomas, presupuesto de hardware, nube frente a edge), devuelve:

1. Arquitectura. Full-duplex (Moshi / GPT-4o Realtime / Gemini Live) frente a pipeline (LiveKit + STT + LLM + TTS, Lección 12). Motivo en una frase.
2. Modelo. Moshi . Hibiki . Hibiki-Zero . Sesame CSM . GPT-4o Realtime . Gemini 2.5 Live . pipeline tradicional. Motivo.
3. Escala. Coste de GPU por sesión (Moshi ocupa una ranura), sesiones concurrentes máximas, impacto del arranque en frío.
4. Vía de llamada a herramientas. Si hace falta: pipeline híbrido (duplex + LLM externo para llamadas a herramientas) o pipeline puro. Explica el compromiso.
5. Cobertura de idiomas. Los modelos full-duplex tienen soporte limitado de idiomas; los pipelines heredan la capacidad multilingüe del LLM.

No uses una arquitectura solo full-duplex para agentes empresariales que necesiten llamadas a herramientas o recuperación: Moshi es un modelo de diálogo, no un framework de agentes. No uses un pipeline puro para agentes conversacionales por debajo de 250 ms: las etapas se acumulan. No uses Moshi para &gt; 4 sesiones concurrentes por GPU: entra en contención.

Ejemplo de entrada: "Acompañante de voz para aprender idiomas: práctica de fluidez conversacional. Inglés + francés. &lt; 250 ms de respuesta. 10 000 usuarios activos diarios."

Ejemplo de salida:
- Arquitectura: full-duplex (Moshi). El requisito de menos de 250 ms y la práctica de fluidez conversacional encajan con las fortalezas de Moshi.
- Modelo: Moshi. EN y FR bien soportados. Licencia CC-BY 4.0.
- Escala: una GPU L4 por cada 4-6 sesiones concurrentes → ~1500 GPU en pico para 10 000 DAU con un 10% de concurrencia. Prevé un modo ligero en dispositivo con Kyutai Pocket TTS + Whisper local para la ruta callada.
- Llamadas a herramientas: mínimas («mostrar pista de gramática» y «traducir esta frase» pueden enviarse a un pequeño LLM auxiliar); la mayor parte de la interacción es diálogo abierto, donde Moshi destaca.
- Cobertura de idiomas: EN + FR (nativo); ES / DE / JP mediante adaptación con Hibiki-Zero (hacen falta 1000 h de audio por cada idioma nuevo).
