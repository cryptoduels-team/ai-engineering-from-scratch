# Agentes de voz: Pipecat y LiveKit

> Los agentes de voz son una categoría de producción de primer nivel en 2026. Pipecat te ofrece un pipeline en Python basado en frames (VAD → STT → LLM → TTS → transporte). LiveKit Agents conecta modelos de IA con los usuarios a través de WebRTC. Los objetivos de latencia en producción se sitúan en 450–600ms de extremo a extremo para los stacks premium.

**Tipo:** Aprender
**Lenguajes:** Python (stdlib), TypeScript
**Prerrequisitos:** Fase 14 · 01 (Agent Loop), Fase 14 · 12 (Workflow Patterns)
**Tiempo:** ~60 minutos

## Objetivos de aprendizaje

- Describir el pipeline basado en frames de Pipecat: DOWNSTREAM (fuente→sumidero) y UPSTREAM (control).
- Nombrar las etapas canónicas del pipeline de voz y los transportes que soporta Pipecat.
- Explicar las dos clases de agentes de voz de LiveKit Agents (MultimodalAgent, VoicePipelineAgent) y cuándo conviene cada una.
- Resumir las expectativas de latencia de producción de 2026 y cómo determinan las decisiones de arquitectura.

## El problema

Los agentes de voz no son un bucle de texto con TTS añadido por encima. Los presupuestos de latencia son brutales (~600ms), el audio parcial es la norma, la detección de turnos es un modelo, y los transportes van desde la telefonía SIP hasta WebRTC. O construyes un pipeline basado en frames (Pipecat) o te apoyas en una plataforma (LiveKit).

## El concepto

### Pipecat (pipecat-ai/pipecat)

- Framework de pipeline basado en frames para Python.
- Cadena `Frame` → `FrameProcessor`.
- Dos direcciones de flujo:
  - **DOWNSTREAM** — fuente → sumidero (audio de entrada, salida de TTS).
  - **UPSTREAM** — retroalimentación y control (cancelación, métricas, barge-in).
- `PipelineTask` gestiona el ciclo de vida con eventos (`on_pipeline_started`, `on_pipeline_finished`, `on_idle_timeout`) y observers para métricas/tracing/RTVI.

Pipeline típico:

```
VAD (Silero) → STT → LLM (context alternates user/assistant) → TTS → transport
```

Transportes: Daily, LiveKit, SmallWebRTCTransport, FastAPI WebSocket, WhatsApp.

Pipecat Flows añade conversaciones estructuradas (máquinas de estados). Pipecat Cloud es el runtime gestionado.

### LiveKit Agents (livekit/agents)

- Conecta modelos de IA con los usuarios a través de WebRTC.
- Conceptos clave: `Agent`, `AgentSession`, `entrypoint`, `AgentServer`.
- Dos clases de agentes de voz:
  - **MultimodalAgent** — audio directo vía OpenAI Realtime o equivalente.
  - **VoicePipelineAgent** — cascada STT → LLM → TTS; ofrece control a nivel de texto.
- Detección de turnos semántica mediante un modelo transformer.
- Integración nativa con MCP.
- Telefonía vía SIP.
- 50+ modelos sin claves de API vía LiveKit Inference; 200+ más vía plugins.

### Plataformas comerciales

Vapi (~450–600ms sobre un stack premium optimizado) y Retell (~600ms de extremo a extremo en 180 llamadas de prueba) se construyen a partir de estas bases. Elige una plataforma cuando quieras un stack de voz gestionado sin un equipo de WebRTC.

### Dónde falla este patrón

- **Sin manejo de barge-in.** El usuario interrumpe; el agente sigue hablando. Requiere frames de cancelación UPSTREAM en Pipecat, o su equivalente en LiveKit.
- **Confianza del STT ignorada.** Transcripciones de baja confianza se pasan al LLM como si fueran el evangelio. Aplica un umbral de confianza o solicita confirmación.
- **Corte del TTS a mitad de frase.** Cuando el pipeline cancela a mitad de la emisión, el TTS necesita saberlo o el audio se corta.
- **Presupuesto de latencia ignorado.** Cada componente añade 50–200ms. Suma tu cadena antes de pasar a producción.

### Latencias típicas en 2026

- VAD: 20–60ms
- STT parcial: 100–250ms
- Primer token del LLM: 150–400ms
- Primer audio del TTS: 100–200ms
- RTT del transporte: 30–80ms

450–600ms de extremo a extremo es premium. 800–1200ms es lo habitual. Cualquier valor > 1500ms parece roto.

```figure
voice-pipeline
```

## Constrúyelo

`code/main.py` es un pipeline de juguete basado en frames con:

- `Frame` tipos (audio, transcript, text, tts_audio, control).
- Interfaz `Processor` con `process(frame)`.
- Un pipeline de cinco etapas (VAD → STT → LLM → TTS → transporte) como processors implementados con scripts.
- Un frame de cancelación UPSTREAM para demostrar el barge-in.

Ejecútalo:

```
python3 code/main.py
npx tsx code/main.ts
```

La traza muestra el flujo normal y una cancelación por barge-in que detiene el TTS a mitad de la emisión.

## Utilízalo

- **Pipecat** para control total — processors personalizados, enfoque Python-first, proveedores conectables.
- **LiveKit Agents** para despliegues WebRTC-first y telefonía.
- **Vapi / Retell** para agentes de voz alojados sin un equipo de WebRTC.
- **OpenAI Realtime / Gemini Live** para audio directo de entrada/salida (MultimodalAgent).

## Lánzalo

`outputs/skill-voice-pipeline.md` genera una plantilla de pipeline de voz al estilo de Pipecat, con VAD + STT + LLM + TTS + transporte y manejo de barge-in.

## Ejercicios

1. Añade un observer de métricas a tu pipeline de juguete: cuenta los frames por etapa y por segundo. ¿Dónde se acumula la latencia?
2. Implementa STT con filtro de confianza: por debajo del umbral, pide "¿puedes repetirlo?"
3. Añade detección de turnos semántica: regla simple — si la transcripción termina en "?", es fin de turno.
4. Lee la documentación de transportes de Pipecat. Sustituye el transporte basado en stdlib por la configuración de SmallWebRTCTransport (stub).
5. Mide OpenAI Realtime frente a una cascada STT+LLM+TTS con la misma consulta. ¿Qué coste de latencia implica el control a nivel de texto?

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|----------------|------------------------|
| Frame | "Evento" | Unidad de datos tipada del pipeline (audio, transcript, text, control) |
| Processor | "Etapa del pipeline" | Manejador con process(frame) |
| DOWNSTREAM | "Flujo hacia adelante" | De la fuente al sumidero: entra audio, sale voz |
| UPSTREAM | "Flujo de retorno" | Control: cancelación, métricas, barge-in |
| VAD | "Detección de actividad de voz" | Detecta cuándo está hablando el usuario |
| Semantic turn detection | "Fin de turno inteligente" | Decisión, basada en un modelo, de que el usuario ha terminado |
| MultimodalAgent | "Agente de audio directo" | Entra audio, sale audio; sin texto en medio |
| VoicePipelineAgent | "Agente en cascada" | STT + LLM + TTS; control a nivel de texto |

## Lecturas adicionales

- [Documentación de Pipecat](https://docs.pipecat.ai/getting-started/introduction) — pipeline basado en frames, processors, transportes
- [Documentación de LiveKit Agents](https://docs.livekit.io/agents/) — WebRTC + primitivas de voz
- [Vapi](https://vapi.ai/) — plataforma de voz gestionada
- [Retell AI](https://www.retellai.com/) — voz gestionada, con latencias medidas en benchmarks