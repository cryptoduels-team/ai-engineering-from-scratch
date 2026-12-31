# Speech-to-Speech en streaming — Moshi, Hibiki y diálogo full-duplex

> 2024-2026 redefinió la IA de voz. Moshi ofrece un único modelo que escucha y habla simultáneamente con 200 ms de latencia. Hibiki hace traducción speech-to-speech fragmento a fragmento. Ambos abandonan el pipeline ASR → LLM → TTS por una arquitectura unificada full-duplex sobre tokens del códec Mimi. Este es el nuevo diseño de referencia.

**Tipo:** Aprender
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 6 · 13 (Códecs de audio neuronales), Fase 6 · 11 (Audio en tiempo real), Fase 7 · 05 (Transformer completo)
**Tiempo:** ~75 minutos

## El problema

Todo agente de voz construido a partir de las Lecciones 11 + 12 tiene un suelo de latencia fundamental de unos 300-500 ms: el VAD se dispara, el STT procesa, el LLM razona, el TTS genera. Cada etapa tiene su propia latencia mínima. Puedes afinar y paralelizar, pero la forma del pipeline te limita.

Moshi (Kyutai, 2024-2026) plantea una pregunta diferente: ¿y si no hubiera pipeline? ¿Y si un único modelo tomara audio de entrada y emitiera audio de salida directamente, de forma continua, con el texto como "monólogo interior" intermedio en lugar de una etapa obligatoria?

La respuesta es **speech-to-speech full-duplex**. Latencia teórica de 160 ms (80 ms de frame de Mimi + 80 ms de retardo acústico). Latencia práctica de 200 ms en una única GPU L4. Es la mitad de lo que consigue el mejor agente de voz con pipeline de su clase.

## El concepto

![Arquitectura de Moshi: dos flujos paralelos de Mimi y texto del monólogo interno](../assets/moshi-hibiki.svg)

### La arquitectura de Moshi

**Entradas.** Dos flujos del códec Mimi, ambos a 12,5 Hz × 8 codebooks:

- Flujo 1: audio del usuario (codificado con Mimi, llega constantemente)
- Flujo 2: el propio audio de Moshi (generado por Moshi)

**El transformer.** Un Temporal Transformer de 7B parámetros procesa ambos flujos y un flujo de texto de "monólogo interior". En cada paso de 80 ms:

1. Consume los últimos tokens Mimi del usuario (8 codebooks).
2. Consume los tokens Mimi de Moshi más recientes (8 codebooks, tal como se van produciendo).
3. Genera el siguiente token de texto de Moshi (monólogo interior).
4. Genera los siguientes tokens Mimi de Moshi (8 codebooks mediante un pequeño Depth Transformer).

Los tres flujos — audio del usuario, audio de Moshi, texto de Moshi — corren en paralelo. Moshi puede oír al usuario mientras habla; puede interrumpirse a sí mismo cuando el usuario interrumpe; puede hacer back-channel ("mhm") sin cortar su enunciado principal.

**El depth transformer.** Dentro de un frame, los 8 codebooks no se predicen en paralelo — presentan dependencias entre codebooks. Un pequeño "depth transformer" de 2 capas los predice secuencialmente dentro de los 80 ms. Esta es la factorización estándar para los LMs de códec AR (también usada por VALL-E, VibeVoice).

### Por qué ayuda el texto del monólogo interior

Sin texto explícito, el modelo tiene que modelar el lenguaje implícitamente dentro de su flujo acústico. La idea de Moshi: obligarlo a emitir tokens de texto junto al audio. El flujo de texto es, en esencia, la transcripción de lo que Moshi está diciendo. Esto mejora la coherencia semántica, facilita sustituir la cabeza del modelo de lenguaje y te da transcripciones gratis.

### Hibiki: traducción speech-to-speech en streaming

La misma arquitectura, entrenada con pares de traducción. Audio de entrada en el idioma fuente, audio de salida en el idioma objetivo, de forma continua. Hibiki-Zero (febrero de 2026) elimina la necesidad de datos de entrenamiento alineados a nivel de palabra — usa datos a nivel de oración + aprendizaje por refuerzo GRPO para optimizar la latencia.

Cuatro pares de idiomas soportados inicialmente; puede adaptarse a un nuevo idioma con ≈1000 horas.

### El stack Kyutai más amplio (2026)

- **Moshi** — diálogo full-duplex (francés primero, inglés bien soportado)
- **Hibiki / Hibiki-Zero** — traducción de voz simultánea
- **Kyutai STT** — ASR en streaming (500 ms o 2,5 s de look-ahead)
- **Kyutai Pocket TTS** — TTS de 100M parámetros que corre en CPU (enero de 2026)
- **Unmute** — pipeline completo que combina todo esto en servidores públicos

Rendimiento en una GPU L40S: 64 sesiones concurrentes a 3× en tiempo real.

### Sesame CSM — el primo

Sesame CSM (2025) usa una idea similar — un backbone Llama-3 con una cabeza de códec Mimi. Pero CSM es unidireccional (toma contexto + texto, produce voz) en lugar de full-duplex. Es el mejor TTS de "voice presence" del mercado; no es exactamente lo mismo que la capacidad full-duplex de Moshi.

### Cifras de rendimiento de 2026

| Modelo | Latencia | Caso de uso | Licencia |
|-------|---------|----------|---------|
| Moshi | 200 ms (L4) | diálogo full-duplex en inglés / francés | CC-BY 4.0 |
| Hibiki | framerate de 12,5 Hz | traducción en streaming francés ↔ inglés | CC-BY 4.0 |
| Hibiki-Zero | igual | 5 pares de idiomas, sin datos alineados | CC-BY 4.0 |
| Sesame CSM-1B | 200 ms TTFA | TTS condicionado al contexto | Apache-2.0 |
| GPT-4o Realtime | ~300 ms | cerrado, API de OpenAI | comercial |
| Gemini 2.5 Live | ~350 ms | cerrado, API de Google | comercial |

```figure
sp-fullduplex
```

## Constrúyelo

### Paso 1: la interfaz

Moshi expone un servidor WebSocket que recibe fragmentos de 80 ms de audio codificado con Mimi y devuelve fragmentos de 80 ms de audio codificado con Mimi. En ambos sentidos. Constantemente.

```python
import asyncio
import websockets
from moshi.client_utils import encode_audio_mimi, decode_audio_mimi

async def moshi_chat():
    async with websockets.connect("ws://localhost:8998/api/chat") as ws:
        mic_task = asyncio.create_task(stream_mic_to(ws))
        spk_task = asyncio.create_task(stream_from_to_speaker(ws))
        await asyncio.gather(mic_task, spk_task)
```

### Paso 2: el bucle full-duplex

```python
async def stream_mic_to(ws):
    async for chunk_80ms in mic_stream_at_12_5_hz():
        mimi_tokens = encode_audio_mimi(chunk_80ms)
        await ws.send(serialize(mimi_tokens))

async def stream_from_to_speaker(ws):
    async for msg in ws:
        mimi_tokens, text_token = deserialize(msg)
        audio = decode_audio_mimi(mimi_tokens)
        await play(audio)
```

Ambas direcciones corren simultáneamente. asyncio de Python o futures de Rust son el transporte estándar.

### Paso 3: el objetivo de entrenamiento (conceptual)

Para cada frame de 80 ms `t`:

- Entrada: `user_mimi[0..t]`, `moshi_mimi[0..t-1]`, `moshi_text[0..t-1]`
- Predicción: `moshi_text[t]`, luego `moshi_mimi[t, codebook_0..7]`

El texto se predice antes que el audio (monólogo interior); el audio se predice de forma secuencial por codebook dentro del depth transformer.

### Paso 4: dónde gana Moshi y dónde no

Moshi gana:

- Menos de 250 ms de extremo a extremo en hardware barato.
- Back-channeling e interrupciones naturales.
- Sin código de pegamento de pipeline.

Moshi no gana:

- Tool calling (no está entrenado para ello; necesitas una ruta LLM separada).
- Razonamiento largo (Moshi es un modelo de diálogo de ~8B, no Claude/GPT-4).
- Precisión factual en temas de nicho.
- La mayoría de los casos de uso empresariales en producción (en 2026 siguen usando pipelines).

## Úsalo

| Situación | Elección |
|-----------|------|
| Compañero de voz con la latencia más baja | Moshi |
| Llamada con traducción en directo | Hibiki |
| Demo de voz / investigación | Moshi, CSM |
| Agente empresarial con herramientas | Pipeline (Lección 12), no Moshi |
| TTS con voz personalizada en contexto | Sesame CSM |
| Speech-to-speech en cualquier idioma | GPT-4o Realtime o Gemini 2.5 Live (comercial) |

## Errores comunes

- **Tool calling limitado.** Moshi es un modelo de diálogo, no un framework de agentes. Combínalo con el pipeline para las herramientas.
- **Condicionamiento a una voz específica.** Moshi usa una única persona entrenada; la clonación requiere un entrenamiento aparte.
- **Cobertura de idiomas.** Francés + inglés es excelente; el resto, limitado. Hibiki-Zero ayuda, pero aun así necesitas datos de entrenamiento.
- **Coste de recursos.** Una sesión completa de Moshi ocupa un slot de GPU; no es un patrón de despliegue multiinquilino barato.

## Lánzalo

Guarda como `outputs/skill-duplex-pipeline.md`. Para una carga de trabajo de agente de voz, elige arquitectura pipeline vs full-duplex y justifica la elección.

## Ejercicios

1. **Fácil.** Ejecuta `code/main.py`. Simula de forma simbólica la arquitectura de dos flujos + monólogo interior.
2. **Medio.** Descarga Moshi desde HuggingFace, arranca el servidor y prueba una conversación. Mide la latencia de reloj (wall-clock) desde el final del habla del usuario hasta el inicio de la respuesta de Moshi.
3. **Difícil.** Toma tu agente de pipeline de la Lección 12 y compara la latencia P50 vs Moshi en 20 enunciados de prueba emparejados. Redacta un informe sobre cuándo gana el pipeline arquitectónicamente de todos modos.

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|-----------------|-----------------------|
| Full-duplex | Escuchar y hablar a la vez | Dos flujos de audio activos simultáneamente en el mismo modelo. |
| Monólogo interior | El flujo de texto del modelo | Moshi emite tokens de texto junto a su salida de audio. |
| Depth transformer | Predictor entre codebooks | Transformer pequeño que predice los 8 codebooks dentro de un frame de 80 ms. |
| Mimi | El códec de Kyutai | 12,5 Hz × 8 codebooks; semántico+acústico; es el motor de Moshi. |
| Streaming S2S | Audio → audio en directo | Traducción/diálogo fragmento a fragmento, sin etapas de pipeline. |
| Back-channeling | Reacciones tipo "mhm" | Moshi puede emitir pequeñas confirmaciones sin romper su turno. |

## Lecturas adicionales

- [Défossez et al. (2024). Moshi — speech-text foundation model](https://arxiv.org/html/2410.00037v2) — el paper.
- [Kyutai Labs (2026). Hibiki-Zero](https://arxiv.org/abs/2602.12345) — traducción en streaming sin datos alineados.
- [Sesame (2025). Crossing the uncanny valley of voice](https://www.sesame.com/research/crossing_the_uncanny_valley_of_voice) — la spec de CSM.
- [Kyutai — repositorio de Moshi](https://github.com/kyutai-labs/moshi) — instalación + servidor.
- [OpenAI — Realtime API](https://platform.openai.com/docs/guides/realtime) — el competidor comercial cerrado.
- [Kyutai — Delayed Streams Modeling](https://github.com/kyutai-labs/delayed-streams-modeling) — el framework STT/TTS que hay por debajo.