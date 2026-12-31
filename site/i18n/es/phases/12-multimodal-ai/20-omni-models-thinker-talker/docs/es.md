# Modelos Omni: Qwen2.5-Omni y la división Thinker-Talker

> La demo de producto de GPT-4o en mayo de 2024 fue disruptiva no por el modelo subyacente sino por la forma del producto — una interfaz de voz donde tú hablas, el modelo ve lo que ve la cámara y responde en menos de 250ms. El ecosistema abierto dedicó el resto de 2024 y 2025 a competir por alcanzar esa superficie de producto. Qwen2.5-Omni (marzo de 2025) es el diseño abierto de referencia: un Thinker (transformador grande generador de texto) más un Talker (transformador paralelo generador de habla), enlazados mediante tokens de habla en streaming. Mini-Omni lo simplificó, Moshi igualó su latencia, GLM-4-Voice lo extendió al chino. Esta lección estudia la arquitectura Thinker-Talker y el presupuesto de latencia que hace que el diálogo en tiempo real con streaming funcione.

**Tipo:** Construir
**Lenguajes:** Python (stdlib, simulador de latencia de pipeline de streaming + bucle VAD), TypeScript
**Prerrequisitos:** Fase 12 · 19 (audio-LLMs), Fase 12 · 16 (any-to-any)
**Tiempo:** ~180 minutos

## Objetivos de aprendizaje

- Dividir el pipeline de inferencia en Thinker (razonamiento de texto) y Talker (síntesis de habla) y explicar por qué funciona el streaming paralelo.
- Calcular el presupuesto de time-to-first-audio-byte (TTFAB) para una interacción conversacional, componente por componente.
- Describir la codificación de posiciones alineada en el tiempo de TMRoPE entre visión, audio y texto dentro del Thinker.
- Nombrar los dos patrones conversacionales en tiempo real, half-duplex y full-duplex, y explicar cómo el turn-taking por VAD dirige el traspaso half-duplex.

## El problema

Un asistente de voz en tiempo real tiene que hacer mucho, y rápido:

1. Escuchar al usuario. Tokenización de habla en tiempo real, detección de actividad de voz (VAD) para saber cuándo terminó de hablar.
2. Opcionalmente ver. Entrada de cámara a 2-4 FPS, transmitida al Thinker junto con el audio.
3. Pensar. Componer una respuesta condicionada en el historial de la conversación.
4. Hablar. Sintetizar tokens de audio, decodificar a forma de onda, transmitir a los altavoces del usuario.

Cada paso añade latencia. La sensación conversacional exige un round-trip total < 500ms — por debajo de eso, el usuario deja de notar el retraso. GPT-4o afirma ~250ms. Moshi ~160ms. Qwen2.5-Omni ~350-500ms.

Cada componente necesita hacer streaming. Nada puede ser "procesar todo en batch y luego decodificar".

## El concepto

### Thinker y Talker

La descomposición de Qwen2.5-Omni:

- Thinker: un transformador generador de texto de 7B-80B. Consume tokens intercalados de texto + imagen + audio. Emite tokens de texto que representan qué decir.
- Talker: un transformador generador de habla más pequeño (200M-1B). Consume los tokens de salida de texto del Thinker más tokens recientes de contexto de habla. Emite tokens de habla discretos (índices residual-VQ).
- Decodificador de habla: un decodificador de forma de onda en streaming (SNAC, familia MoVQGAN) que convierte tokens de habla en muestras de audio en tiempo real.

La separación importa. El Thinker tiene que ser grande para un buen razonamiento. El Talker puede ser pequeño porque su trabajo es local — convertir texto en tokens de habla. Un Talker más grande no es más expresivo; es más lento.

Ejecutando ambos en paralelo:

1. El Thinker emite el token de texto $t_i$.
2. El Talker consume $t_i$ (vía streaming) y emite los tokens de habla $s_i, s_{i+1}, \ldots, s_{i+k}$.
3. El decodificador de habla consume los tokens de habla a medida que llegan y emite muestras de audio.
4. Para cuando el Thinker está en el token de texto $t_{i+3}$, el Talker ya transmitió por streaming el audio correspondiente a $t_0, \ldots, t_{i+2}$.

### TMRoPE — posiciones multimodales alineadas en el tiempo

El Thinker necesita integrar fotogramas de imagen (que llegan a, digamos, 4 FPS), fotogramas de audio (que llegan a 50 fotogramas/segundo) y texto del historial de la conversación. Un orden de secuencia ingenuo (todas las imágenes, luego todo el audio, luego el texto) pierde la alineación temporal.

TMRoPE asigna marcas de tiempo absolutas a cada token. Token de visión en t=2.3s. Token de audio en t=2.32s. Token de texto del usuario "detente" en t=2.35s. RoPE rota la atención por marca de tiempo; el modelo los ve como temporalmente concurrentes.

Esta es la infraestructura que hace funcionar "saludó con la mano mientras decía hola" — el modelo ve el fotograma de video y el audio en el mismo momento conceptual.

### Síntesis de habla en streaming

Los tokens de habla deben hacer streaming. Mini-Omni (Xie & Wu, 2024) introdujo el principio "language models can hear, talk while thinking in streaming": los tokens de salida del Thinker y los tokens de salida del Talker se intercalan en la misma secuencia. El Talker arranca en cuanto el Thinker confirma el siguiente token de texto. Sin límites de batch.

Moshi (Défossez et al., octubre de 2024) es la implementación abierta más rápida. 160ms de TTFAB en una sola A100. Arquitectura: un único transformador de 7B que emite tokens de texto y de habla en posiciones alternadas, con un "monólogo interno" que separa el flujo de pensamiento del flujo de habla. Esto es efectivamente Thinker + Talker fusionados en un solo modelo, con un entrenamiento cuidadoso.

### VAD y turn-taking

La detección de actividad de voz se ejecuta del lado de la entrada. Dos patrones:

- Half-duplex: el usuario habla, el modelo escucha. El modelo habla, el usuario escucha. Traspaso claro mediante detección de silencio con VAD (~200ms).
- Full-duplex: ambos pueden hablar simultáneamente. El modelo puede hacer backchannel ("ajá") o interrumpir. Mucho más difícil. Moshi lo soporta.

Qwen2.5-Omni soporta half-duplex por defecto, con turn-taking mediante umbral de silencio. El full-duplex requiere manejo a nivel de aplicación.

### Qwen3-Omni (noviembre de 2025)

El sucesor. Thinker Qwen3-80B, Talker más grande, TMRoPE-v2 mejorado. Latencia cercana a los 250ms de GPT-4o. Pesos abiertos. Benchmarks en OmniBench competitivos con Gemini 2.0 Live.

### Presupuesto de latencia en producción

Para una interacción de streaming típica:

- Micrófono -> tokens de audio: 40-80ms.
- Prefill (prompt + historial): 100-200ms a 7B, mucho más a 70B.
- Primer token de texto del Thinker: 40ms.
- El Talker procesa el primer token de texto: 20ms.
- Primeros tokens de habla confirmados: 40ms.
- Decodificación residual-VQ: 30ms.
- Decodificación de la forma de onda de habla: 50-80ms.

TTFAB total: 320-490ms a 7B, 600-900ms a 70B. La calidad de frontera normalmente significa 70B+; de ahí la brecha de latencia en la frontera.

### Cálculo de la tasa de tokens

Con habla a 16kHz y 50 Hz de tokens de habla base, necesitas 50 tokens de habla por segundo de salida. El Talker debe emitir ≥50 tok/s para mantener el ritmo. Con un rendimiento típico de LLM de 30-80 tok/s en una H100, un Talker pequeño (200-300M) es lo bastante rápido; un Talker de 7B se quedaría atrás.

Por esto existen modelos Talker pequeños dedicados en lugar de "simplemente usar el modelo principal".

```figure
l5-thinker-talker
```

## Úsalo

`code/main.py`:

- Simula un pipeline Thinker-Talker con tasas de emisión de tokens ficticias.
- Calcula el TTFAB para tamaños de modelo y tasas de muestreo de micrófono configurables.
- Demuestra el turn-taking half-duplex con umbral de silencio VAD.

## Publícalo

Esta lección produce `outputs/skill-omni-streaming-budget.md`. Dado el TTFAB objetivo y el conjunto de características de un producto de voz en tiempo real (entrada de visión, bilingüe, full-duplex), elige Qwen2.5-Omni, Qwen3-Omni, Moshi o Mini-Omni y dimensiona el Thinker/Talker.

## Ejercicios

1. Tu TTFAB objetivo es 300ms. Con un Thinker de 7B y un Talker de 300M, detalla la latencia de cada componente.

2. Qwen2.5-Omni usa TMRoPE. Describe qué ve el modelo para un prompt en el que el usuario empieza a hablar en t=1s y la cámara capta un gesto en t=1.2s.

3. El soporte de full-duplex requiere que el modelo emita audio mientras escucha. Propón un formato de datos de entrenamiento que enseñe esto.

4. Lee la Sección 4 del paper de Moshi. Describe la separación del "monólogo interno" y por qué evita la división Thinker-Talker.

5. Calcula el presupuesto de rendimiento: ¿qué tan rápido debe emitir tokens un Talker para mantener el ritmo con habla a 16kHz y 50 tokens por segundo en la capa base?

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|-----------------|------------------------|
| Thinker | "Cerebro de razonamiento" | Transformador grande generador de texto que produce qué decir |
| Talker | "Boca generadora de habla" | Transformador pequeño que produce tokens de habla discretos a partir del texto del Thinker |
| TTFAB | "Presupuesto de latencia" | Time-to-first-audio-byte: desde el final de la habla del usuario hasta la primera muestra de audio que sale |
| TMRoPE | "RoPE alineado en el tiempo" | Codificación de posiciones que usa marcas de tiempo absolutas entre visión, audio y texto |
| Half-duplex | "Turn-taking" | El usuario y el modelo se alternan; el silencio detectado por VAD indica que el usuario terminó |
| Full-duplex | "Simultáneo" | El modelo puede hablar y escuchar al mismo tiempo; con capacidad de backchannel |
| Monólogo interno | "Separación de Moshi" | Diseño de un solo modelo en el que el flujo de pensamiento y el flujo de habla se intercalan |

## Lecturas adicionales

- [Xu et al. — Qwen2.5-Omni (arXiv:2503.20215)](https://arxiv.org/abs/2503.20215)
- [Qwen Team — Qwen3-Omni (arXiv:2509.17765)](https://arxiv.org/html/2509.17765v1)
- [Xie & Wu — Mini-Omni (arXiv:2408.16725)](https://arxiv.org/abs/2408.16725)
- [Défossez et al. — Moshi (arXiv:2410.00037)](https://arxiv.org/abs/2410.00037)
- [Zeng et al. — GLM-4-Voice (arXiv:2412.02612)](https://arxiv.org/abs/2412.02612)