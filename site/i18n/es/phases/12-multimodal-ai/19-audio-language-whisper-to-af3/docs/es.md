# Modelos de audio-lenguaje: el arco de Whisper a Audio Flamingo 3

> Whisper (Radford et al., diciembre de 2022) resolvió el reconocimiento de voz — 680k horas de voz multilingüe con supervisión débil, un transformer encoder-decoder simple, un benchmark que hizo que cada lanzamiento ASR posterior lo citara. Pero reconocer no es razonar. Preguntar "qué instrumentos hay en esta grabación" o "qué emoción expresa quien habla" o "qué pasó en el minuto 3" requiere comprensión de audio, no transcripción. Qwen-Audio, SALMONN, LTU y el Audio Flamingo 3 de NVIDIA (AF3, julio de 2025) construyeron progresivamente esa pila: conservar encoders de la clase Whisper, acoplar Q-formers, entrenar con datos de instrucciones audio-texto, añadir razonamiento chain-of-thought. Esta lección recorre ese arco.

**Tipo:** Construir
**Lenguajes:** Python (stdlib, espectrograma log-Mel + esqueleto de Q-former de audio), TypeScript
**Prerrequisitos:** Fase 6 (Voz y Audio), Fase 12 · 03 (Q-Former)
**Tiempo:** ~180 minutos

## Objetivos de aprendizaje

- Calcular un espectrograma log-Mel a partir de una forma de onda: ventaneado, FFT, bancos de filtros, transformación logarítmica.
- Comparar opciones de encoder: encoder de Whisper, BEATs, híbrido AF-Whisper. Cuándo gana cada uno.
- Construir un Q-former de audio: N consultas aprendibles con atención cruzada sobre parches del espectrograma.
- Explicar entrenamiento en cascada (primero Whisper, luego LLM) frente a end-to-end para audio-LLM: por qué end-to-end escala mejor para razonar.

## El problema

El reconocimiento de voz quedó resuelto con Whisper. El OCR de audio es un commodity. Pero lo "commodity" se detiene en la transcripción. Si el modelo no puede razonar sobre lo que escuchó — los tiempos, los hablantes, la emoción, la estructura de la música, los sonidos ambientales — la transcripción por sí sola no puede impulsar funcionalidades de producto.

Tres rutas obvias:

1. Cascada: Whisper transcribe, el LLM razona sobre la transcripción. Funciona en escenarios de solo habla. Falla con música, audio ambiental, solapamiento de múltiples hablantes y emoción.

2. Audio-LLM end-to-end: un encoder de audio introduce tokens de audio directamente en un LLM, sin pasar por la transcripción. Preserva la información acústica (emoción, hablante, entorno). Requiere nuevos datos de entrenamiento.

3. Híbrido: encoder de audio + decodificador de texto que puede tanto transcribir como razonar. Qwen-Audio y Audio Flamingo eligen esta ruta.

## El concepto

### Espectrograma log-Mel: la característica de entrada

Todo encoder de audio parte de la misma característica: un espectrograma log-Mel.

1. Remuestrear a 16 kHz.
2. Transformada de Fourier de tiempo corto con ventanas de 25 ms y hop de 10 ms.
3. Tomar la magnitud del resultado de la FFT.
4. Aplicar bancos de filtros Mel (típicamente 80 filtros log-espaciados entre 0 y 8000 Hz) para comprimir a la frecuencia perceptual.
5. Comprimir logarítmicamente $(\log(1 + x))$ para el rango dinámico.

Resultado: un arreglo 2D de forma (T, 80), donde T es el número de marcos temporales. Para un clip de 30 segundos a una tasa de marcos de 100 Hz: (3000, 80).

### El encoder de Whisper

El encoder de Whisper es un transformer estilo ViT de 12 capas que procesa el espectrograma log-Mel como una secuencia de marcos temporales. Salida: un vector de estado oculto por marco temporal.

Para ASR, el decoder de Whisper es un transformer con atención cruzada que genera tokens de texto condicionados en la salida del encoder. Un encoder-decoder estándar.

Para ALMs (audio-LLMs), se quiere la salida del encoder como entrada de un LLM distinto. El patrón: encoder de Whisper congelado, Q-former entrenable, LLM congelado o afinado.

### BEATs y encoders específicos de audio

Whisper se entrenó con datos dominados por habla. Es más débil para música y audio ambiental.

BEATs (Chen et al., 2022) es un transformer autosupervisado entrenado en AudioSet. Captura música y sonidos ambientales mejor que Whisper con el mismo número de parámetros.

AF-Whisper (el encoder de Audio Flamingo 3): se parte del encoder Whisper-large-v3 y se sigue entrenándolo con habla, sonido y música juntos, de modo que un solo encoder porta tanto la señal lingüística como la acústica. Sistemas anteriores como SALMONN lograron la misma cobertura concatenando características de Whisper y de BEATs.

### El Q-former de audio

Mismo patrón que el Q-former visual de BLIP-2. Un número fijo de consultas aprendibles (a menudo 32 o 64) hace atención cruzada sobre los marcos de salida del encoder de audio. Las consultas se convierten en tokens de audio que consume el LLM.

Etapa de entrenamiento de alineación: solo el Q-former, con pérdidas contrastivas + de captioning sobre pares audio-texto (AudioCaps, Clotho). Etapa de instrucciones: end-to-end, se descongela el LLM, se entrena con datos de instrucciones.

### El arco — SALMONN, Qwen-Audio, AF3

SALMONN (Tang et al., 2023): Whisper + BEATs + Q-former + LLaMA. El primer audio-LLM abierto con una capacidad de razonamiento seria. Los benchmarks en MMAU muestran ~0.55 compuesto.

Qwen-Audio (Chu et al., 2023): arquitectura similar, entrenado con un dataset más rico, afinado para diálogo de varios turnos. MMAU ~0.60.

LTU — Listen, Think, Understand (Gong et al., 2023): datos de razonamiento explícitos, con foco en chain-of-thought sobre clips de audio. Más pequeño pero más enfocado.

Audio Flamingo 3 (Goel et al., julio de 2025): el SOTA abierto actual. Backbone de LLM de 7B (Qwen2.5-7B), un encoder de audio AF-Whisper construido a partir de Whisper-large-v3, pequeñas capas adaptadoras hacia el LLM, entrenamiento con más de 1M de pares de instrucciones audio-texto. MMAU 0.72, iguala la frontera propietaria en algunas subtareas.

AF3 también introduce chain-of-thought a demanda para audio: el modelo puede emitir opcionalmente tokens de pensamiento ("déjame identificar primero los instrumentos: ...") antes de la respuesta final. La precisión en tareas de razonamiento complejas sube 3-5 puntos cuando el thinking está activado.

### Cascada frente a end-to-end

Pipeline en cascada:

1. Whisper transcribe el audio → texto.
2. El LLM razona sobre el texto.

Funciona perfectamente para "resume este podcast". Falla para:
- "¿Cuál es el estado de ánimo de esta canción?" — el ánimo está en el sonido, no en las palabras.
- "¿Quién habla, Alice o Bob?" — requiere identificación del hablante.
- "¿En qué segundo ocurre la explosión?" — el anclaje temporal se pierde en el texto.
- "¿Es audio real o generado?" — la detección de deepfakes necesita características acústicas.

End-to-end preserva la señal acústica. Qwen-Audio y AF3 manejan música, entorno y emoción de forma nativa.

### Receta de producción 2026

Para un producto nuevo de comprensión de audio:

- Cascada si: la transcripción es el objetivo, sin música, sin inferencia de emoción.
- Familia AF3 / Qwen-Audio si: música, emoción, múltiples hablantes o razonamiento complejo sobre audio.

La cascada es más barata y simple. End-to-end es más capaz.

### MMAU — el benchmark de razonamiento de audio

MMAU (Massive Multimodal Audio Understanding) es el benchmark de razonamiento de audio de 2024-2025:

- 10 000 pares de QA audio-texto que abarcan habla, música y sonidos ambientales.
- Cubre clasificación, razonamiento temporal, razonamiento causal y QA abierto.
- Prueba lo que los pipelines en cascada sistemáticamente pasan por alto.

SOTA abierto (AF3) en 0.72; frontera propietaria ~0.78 (Gemini 2.5 Pro, Claude Opus 4.7). La brecha es menor que la delta abierto-cerrado de VideoMME, lo que indica que los audio-LLMs están madurando.

```figure
audio-text-ctc
```

## Úselo

`code/main.py`:

- Implementa el cálculo del espectrograma log-Mel en stdlib: ventaneado, DFT ingenua, banco de filtros Mel.
- Esqueleto de Q-former de audio: dados los marcos de salida del encoder, calcula Q, K, V, la atención y emite N tokens.
- Comparación cascada-vs-end-to-end en una tarea de juguete.

## Póngalo en producción

Esta lección produce `outputs/skill-audio-llm-pipeline-picker.md`. Dada una tarea de audio (transcripción, etiquetado de música, inferencia de emoción, diarización de múltiples hablantes, clasificación de entorno), elige cascada, AF3 end-to-end o un híbrido.

## Ejercicios

1. Calcule la dimensión del espectrograma log-Mel para un clip de 30 segundos a 16 kHz, ventana de 25 ms, hop de 10 ms y 80 bandas de Mel. ¿Cómo cambia esto a 48 kHz?

2. ¿Por qué Whisper rinde por debajo en música? ¿Qué características de audio captura BEATs que Whisper no?

3. Q-former de audio con 64 consultas frente a 32: ¿a partir de qué complejidad de tarea compensan las 64? ¿Para qué ahorra cómputo usar 32?

4. Lea la Sección 4 de AF3 sobre el thinking a demanda. Proponga tres tareas de audio donde el chain-of-thought ayuda más.

5. Implemente un pipeline de diarización mínimo usando la salida de AF3. ¿Cómo se indican los cambios de hablante?

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|-----------------|------------------------|
| Espectrograma log-Mel | "features de Mel" | Arreglo 2D (tiempo, frecuencia) de valores log-magnitud tras los bancos de filtros Mel |
| Q-former de audio | "Audio Perceiver" | Cuello de botella por atención cruzada que va de la salida del encoder de audio a consultas de longitud fija que alimentan el LLM |
| En cascada | "ASR-then-LLM" | Pipeline donde Whisper transcribe y un LLM de texto razona; pierde la información acústica |
| End-to-end | "Audio-LLM" | Las características de audio entran directamente al LLM vía Q-former; preserva la señal acústica |
| BEATs | "Encoder de AudioSet" | Transformer SSL entrenado en AudioSet; fuerte en música + sonidos ambientales |
| MMAU | "Bench de razonamiento de audio" | 10k pares QA entre habla, música y entorno; estándar de evaluación de 2024 |
| Thinking a demanda | "Audio CoT" | El modelo puede emitir opcionalmente tokens de razonamiento antes de la respuesta final; sube la precisión 3-5 puntos |

## Lecturas adicionales

- [Radford et al. — Whisper (arXiv:2212.04356)](https://arxiv.org/abs/2212.04356)
- [Chu et al. — Qwen-Audio (arXiv:2311.07919)](https://arxiv.org/abs/2311.07919)
- [Goel et al. — Audio Flamingo 3 (arXiv:2507.08128)](https://arxiv.org/abs/2507.08128)
- [Tang et al. — SALMONN (arXiv:2310.13289)](https://arxiv.org/abs/2310.13289)
- [Gong et al. — LTU (arXiv:2305.10790)](https://arxiv.org/abs/2305.10790)