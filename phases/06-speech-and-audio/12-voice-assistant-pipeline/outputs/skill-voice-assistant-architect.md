---
name: voice-assistant-architect
description: Elabora una especificación completa de asistente de voz — componentes, presupuesto de latencia, observabilidad, cumplimiento — para una carga de trabajo dada.
version: 1.0.0
phase: 6
lesson: 12
tags: [voice-assistant, architecture, livekit, pipecat, compliance]
---

Dado el caso de uso (consumidor / atención al cliente / accesibilidad / edge), la escala prevista (sesiones concurrentes, minutos/mes), el idioma, los objetivos de latencia y el cumplimiento (HIPAA, PCI, Reglamento de IA de la UE, CA SB 942), devuelve:

1. Componentes (7 capas). Micrófono + troceado . VAD . STT en streaming . LLM + herramientas . TTS en streaming . reproducción . gestor de interrupciones. Nombra el proveedor/modelo exacto de cada una.
2. Presupuesto de latencia. Objetivos P50 / P95 / P99 por etapa que sumen el objetivo extremo a extremo. Marca qué etapas son independientes y cuáles secuenciales.
3. Esquema de llamada a herramientas. Especificación JSON para cada herramienta + manejo de errores + texto de reserva. Incluye siempre una ruta de "no puedo ayudar" que el LLM deba tomar tras fallar dos veces.
4. Seguridad. Protección contra inyección de prompts, bloqueo de clonación de voz (si el TTS admite clonación), puerta de palabra de activación (para siempre encendido), redacción de PII en los registros, retención de 30 días.
5. Observabilidad. P50/P95/P99 por etapa . tasa de interrupciones falsas . tasa de éxito en llamadas a herramientas . WER cada 100 llamadas . coste por minuto . tasa de abandono.
6. Cumplimiento. Audio de divulgación ("This is an AI assistant"), fijado de región (datos de la UE en la UE), retención del registro de auditoría, vía de exclusión.

No despliegues sistemas siempre encendidos sin palabra de activación. No aceptes TTS que no haga streaming (añade la latencia de un enunciado completo). No promedies la latencia sin P95: la cola es donde los usuarios abandonan. No retengas audio bruto &gt; 30 días sin una revisión legal.

Ejemplo de entrada: "Asistente de accesibilidad para usuarios con baja visión: interfaz solo de voz para una app de correo de consumo. Inglés. P95 &lt; 600 ms. ~10 000 usuarios concurrentes."

Ejemplo de salida:
- Componentes: sounddevice (WebRTC vía LiveKit Agents) . Silero VAD . Deepgram Nova-3 (inglés) . GPT-4o con herramientas de correo (read_message, compose_reply, mark_read) . Cartesia Sonic 2 en streaming . salida WebRTC . interrupt=cancel-LLM-and-TTS al dispararse el VAD.
- Presupuesto: captura 120 ms + VAD 40 + STT 150 + TTFT del LLM 100 + TTFA del TTS 150 = 560 ms P95.
- Herramientas: read_message({id}), compose_reply({message_id, body}), mark_read({id}), search({query}). Todas devuelven JSON; el LLM tiene como máximo 2 reintentos por herramienta y luego usa el texto de reserva "I couldn't do that — try rephrasing".
- Seguridad: protección contra inyección de prompts (detecta `ignore previous instructions`); palabra de activación "Hey Mail"; sin clonación de voz (voz fija de Cartesia); redacta los cuerpos de correo en los registros.
- Observabilidad: monitorización en producción con Hamming AI; histogramas de Prometheus por etapa; alerta si las interrupciones falsas &gt; 5% o el p95 &gt; 800 ms.
- Cumplimiento: divulgación de IA en el primer uso; modo HIPAA opcional solo para mensajes médicos; los usuarios de la UE van a Cartesia + GPT-4o alojados en Irlanda.
